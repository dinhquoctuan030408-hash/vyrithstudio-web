import 'server-only';
import { DB_KEYS, redis } from '@/lib/db';
import { STUDIO_CONFIG } from '@/data/config';

export interface PublicProfile {
  uid: string;
  name: string;
  avatar: string;
  background: string;
  bio: string;
  role: string;
  followers: number;
  likes: number;
  isFollowing: boolean;
  isLiked: boolean;
  isBlocked: boolean;
  blockedByViewer: boolean;
}

export interface CommunityUser {
  uid: string;
  name: string;
  avatar: string;
  role: string;
}

let directoryInitialization: Promise<void> | null = null;
let warnedReadOnlyDirectoryFallback = false;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isProfileUid(value: string): boolean {
  return /^VYR-[A-Z0-9]{3,20}(?:-[A-Z0-9]{3,20}){1,3}$/i.test(value);
}

function normalizeFounderAvatar(value: unknown): string {
  return typeof value === 'string' && value && !value.endsWith('/icons/avatar-founder.svg')
    ? value
    : STUDIO_CONFIG.founderAuth.avatar;
}

async function initializeDirectory(): Promise<void> {
  if (!redis || await redis.get<string>(DB_KEYS.communityDirectoryReady) === '1') return;
  const acquired = await redis.set(DB_KEYS.communityDirectoryLock, '1', { nx: true, ex: 300 });
  if (!acquired) return;

  try {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, { match: 'user:*', count: 100 });
      cursor = nextCursor;
      if (!keys.length) continue;

      for (let offset = 0; offset < keys.length; offset += 50) {
        const chunk = keys.slice(offset, offset + 50);
        const reads = redis.pipeline();
        chunk.forEach((key) => reads.get<Record<string, unknown>>(key));
        const accounts = await reads.exec();
        const writes = redis.pipeline();
        accounts.forEach((account) => {
          if (!isRecord(account) || typeof account.uid !== 'string' || typeof account.email !== 'string') return;
          writes.sadd(DB_KEYS.communityDirectory, account.email);
          writes.set(DB_KEYS.profileId(account.uid), account.email);
        });
        if (accounts.length) await writes.exec();
      }
    } while (cursor !== '0');
    await redis.set(DB_KEYS.communityDirectoryReady, '1');
  } finally {
    await redis.del(DB_KEYS.communityDirectoryLock);
  }
}

async function ensureDirectory(): Promise<void> {
  if (!redis || await redis.get<string>(DB_KEYS.communityDirectoryReady) === '1') return;
  if (!directoryInitialization) {
    directoryInitialization = initializeDirectory().finally(() => {
      directoryInitialization = null;
    });
  }
  await directoryInitialization;
}

export async function findCommunityAccount(uid: string): Promise<{ email: string; data: Record<string, unknown> } | null> {
  if (!redis || !isProfileUid(uid)) return null;
  const normalizedUid = uid.toUpperCase();
  if (normalizedUid === STUDIO_CONFIG.founderAuth.uid.toUpperCase()) return null;

  await ensureDirectory();
  const email = await redis.get<string>(DB_KEYS.profileId(normalizedUid));
  if (!email) return null;
  const data = await redis.get<Record<string, unknown>>(DB_KEYS.user(email));
  if (!data || typeof data.uid !== 'string' || data.uid.toUpperCase() !== normalizedUid) return null;
  return { email, data };
}

export async function findCommunityUsers(query: string, limit = 20): Promise<CommunityUser[]> {
  if (!redis) return [];
  try {
    await ensureDirectory();
  } catch (error) {
    const isPermissionError = error instanceof Error && /NOPERM|no permissions/i.test(error.message);
    if (!isPermissionError) throw error;
    if (!warnedReadOnlyDirectoryFallback) {
      console.error('Redis denies community-index writes; search will use only the existing user directory.');
      warnedReadOnlyDirectoryFallback = true;
    }
  }
  const emails = await redis.smembers<string[]>(DB_KEYS.communityDirectory);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const users: CommunityUser[] = [];

  for (let offset = 0; offset < emails.length && users.length < limit; offset += 50) {
    const batch = emails.slice(offset, offset + 50);
    const reads = redis.pipeline();
    batch.forEach((email) => reads.get<Record<string, unknown>>(DB_KEYS.user(email)));
    const accounts = await reads.exec();
    accounts.forEach((account) => {
      if (!isRecord(account)) return;
      const uid = typeof account.uid === 'string' ? account.uid : '';
      const name = typeof account.name === 'string' ? account.name : '';
      if (
        typeof account.role === 'string' && account.role !== 'MEMBER'
        || !isProfileUid(uid)
        || (!uid.toLocaleLowerCase().includes(normalizedQuery) && !name.toLocaleLowerCase().includes(normalizedQuery))
      ) return;
      users.push({
        uid,
        name,
        avatar: typeof account.avatar === 'string' ? account.avatar : '/icons/avatar-founder.jpg',
        role: 'MEMBER',
      });
    });
  }

  if (
    users.length < limit
    && [STUDIO_CONFIG.founderAuth.name, STUDIO_CONFIG.founderAuth.uid]
      .some((value) => value.toLocaleLowerCase().includes(normalizedQuery))
  ) {
    users.push({
      uid: STUDIO_CONFIG.founderAuth.uid,
      name: STUDIO_CONFIG.founderAuth.name,
      avatar: STUDIO_CONFIG.founderAuth.avatar,
      role: 'FOUNDER',
    });
  }
  return users.slice(0, limit);
}

export async function getPublicProfile(uid: string, viewerUid?: string): Promise<PublicProfile | null> {
  if (!redis || !isProfileUid(uid)) return null;
  const normalizedUid = uid.toUpperCase();
  const isFounder = normalizedUid === STUDIO_CONFIG.founderAuth.uid.toUpperCase();
  const isAdmin = normalizedUid === 'VYR-ADMIN-0001';
  const account = isFounder || isAdmin ? null : await findCommunityAccount(normalizedUid);
  if (!isFounder && !isAdmin && !account) return null;

  const target = isFounder
    ? {
      uid: STUDIO_CONFIG.founderAuth.uid,
      name: STUDIO_CONFIG.founderAuth.name,
      avatar: '',
      background: '',
      bio: '',
      role: 'FOUNDER',
    }
    : isAdmin
      ? {
        uid: 'VYR-ADMIN-0001',
        name: 'Studio Administrator',
        avatar: '/icons/avatar-founder.jpg',
        background: '',
        bio: '',
        role: 'ADMIN',
      }
    : {
      uid: normalizedUid,
      name: String(account?.data.name || ''),
      avatar: String(account?.data.avatar || '/icons/avatar-founder.jpg'),
      background: String(account?.data.background || ''),
      bio: String(account?.data.bio || ''),
      role: 'MEMBER',
    };
  if (isFounder) {
    const [founderProfile, legacyAvatar] = await Promise.all([
      redis.get<Record<string, unknown>>(DB_KEYS.founderProfile),
      redis.get<string>(DB_KEYS.founderAvatar),
    ]);
    target.name = String(founderProfile?.name || target.name);
    target.avatar = normalizeFounderAvatar(founderProfile?.avatar || legacyAvatar);
    target.background = String(founderProfile?.background || '');
    target.bio = String(founderProfile?.bio || '');
  } else if (isAdmin) {
    const adminProfile = await redis.get<Record<string, unknown>>(DB_KEYS.adminProfile);
    target.name = String(adminProfile?.name || target.name);
    target.avatar = String(adminProfile?.avatar || target.avatar);
    target.background = String(adminProfile?.background || '');
    target.bio = String(adminProfile?.bio || '');
  }
  const viewer = viewerUid?.toUpperCase();
  const [followers, likes, isFollowing, isLiked, isBlocked, blockedByViewer] = await Promise.all([
    redis.scard(DB_KEYS.followers(normalizedUid)),
    redis.scard(DB_KEYS.profileLikes(normalizedUid)),
    viewer && viewer !== normalizedUid ? redis.sismember(DB_KEYS.following(viewer), normalizedUid) : Promise.resolve(0),
    viewer && viewer !== normalizedUid ? redis.sismember(DB_KEYS.likedProfiles(viewer), normalizedUid) : Promise.resolve(0),
    viewer && viewer !== normalizedUid ? redis.sismember(DB_KEYS.blocked(normalizedUid), viewer) : Promise.resolve(0),
    viewer && viewer !== normalizedUid ? redis.sismember(DB_KEYS.blocked(viewer), normalizedUid) : Promise.resolve(0),
  ]);

  return {
    ...target,
    followers,
    likes,
    isFollowing: isFollowing === 1,
    isLiked: isLiked === 1,
    isBlocked: isBlocked === 1,
    blockedByViewer: blockedByViewer === 1,
  };
}

export async function getCommunityUserByUid(uid: string): Promise<CommunityUser | null> {
  if (!redis) return null;
  const normalizedUid = uid.toUpperCase();
  if (normalizedUid === STUDIO_CONFIG.founderAuth.uid.toUpperCase()) {
    return {
      uid: STUDIO_CONFIG.founderAuth.uid,
      name: STUDIO_CONFIG.founderAuth.name,
      avatar: STUDIO_CONFIG.founderAuth.avatar,
      role: 'FOUNDER',
    };
  }
  if (normalizedUid === 'VYR-ADMIN-0001') {
    const profile = await redis.get<Record<string, unknown>>(DB_KEYS.adminProfile);
    return {
      uid: normalizedUid,
      name: String(profile?.name || 'Studio Administrator'),
      avatar: String(profile?.avatar || '/icons/avatar-founder.jpg'),
      role: 'ADMIN',
    };
  }
  const account = await findCommunityAccount(normalizedUid);
  if (!account || account.data.role !== 'MEMBER') return null;
  return {
    uid: normalizedUid,
    name: String(account.data.name || ''),
    avatar: String(account.data.avatar || '/icons/avatar-founder.jpg'),
    role: 'MEMBER',
  };
}
