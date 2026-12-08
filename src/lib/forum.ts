import 'server-only';
import { randomUUID } from 'node:crypto';
import { DB_KEYS, redis } from '@/lib/db';
import type { ForumCommentRecord, ForumCommentView, ForumPostContent, ForumPostRecord, ForumPostView, ForumReport, ForumReactionView, ForumSearchField } from '@/lib/forumTypes';

export const FORUM_POST_ID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const FORUM_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢'] as const;
export const MAX_FORUM_REQUEST_BYTES = 5 * 1024 * 1024;
export const MAX_FORUM_IMAGE_BYTES = 3 * 1024 * 1024;

export function isForumPostId(value: string): boolean {
  return FORUM_POST_ID_PATTERN.test(value);
}

export function isForumCommentId(value: string): boolean {
  return FORUM_POST_ID_PATTERN.test(value);
}

function forumImageAssetId(postId: string, imageUrl: string): string | null {
  const prefix = `/api/community/forum/${postId}/images/`;
  if (!imageUrl.startsWith(prefix)) return null;
  const assetId = imageUrl.slice(prefix.length);
  return isForumPostId(assetId) ? assetId : null;
}

function embeddedImageBytes(value: string): number {
  const match = /^data:image\/(?:png|jpeg|gif|webp);base64,([a-z0-9+/]+=*)$/i.exec(value);
  if (!match) return 0;
  const encoded = match[1];
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(encoded.length * 3 / 4) - padding);
}

export async function persistForumImages(postId: string, images: string[]): Promise<string[]> {
  const store = redis;
  if (!store) throw new Error('Forum storage is unavailable.');
  const prepared = await Promise.all(images.map(async (image) => {
    if (/^data:image\//i.test(image)) return { image, data: image, existingAssetId: null as string | null };
    const existingAssetId = forumImageAssetId(postId, image);
    if (image.startsWith('/api/community/forum/') && !existingAssetId) throw new Error('Forum image attachment is invalid.');
    if (!existingAssetId) return { image, data: null, existingAssetId: null };
    const data = await store.get<string>(DB_KEYS.forumPostImage(postId, existingAssetId));
    if (!data) throw new Error('An attached image is no longer available.');
    return { image, data, existingAssetId };
  }));
  const uploadedBytes = prepared.reduce((total, item) => total + embeddedImageBytes(item.data || ''), 0);
  if (uploadedBytes > MAX_FORUM_IMAGE_BYTES) throw new Error('Keep the combined size of uploaded images at or below 3 MB.');

  return Promise.all(prepared.map(async (item) => {
    if (!item.data || item.existingAssetId) return item.image;
    const assetId = randomUUID();
    await store.set(DB_KEYS.forumPostImage(postId, assetId), item.data);
    return `/api/community/forum/${postId}/images/${assetId}`;
  }));
}

export async function removeForumImageAssets(postId: string, images: string[]): Promise<void> {
  if (!redis) return;
  const assetIds = [...new Set(images.flatMap((image) => {
    const assetId = forumImageAssetId(postId, image);
    return assetId ? [assetId] : [];
  }))];
  if (assetIds.length) await redis.del(...assetIds.map((assetId) => DB_KEYS.forumPostImage(postId, assetId)));
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validatePostContent(value: unknown): ForumPostContent | null {
  if (!isRecord(value)) return null;
  const title = typeof value.title === 'string' ? value.title.trim() : '';
  const body = typeof value.body === 'string' ? value.body.trim() : '';
  const images = Array.isArray(value.images) ? value.images : [];
  const inputTags = value.tags === undefined ? [] : Array.isArray(value.tags) ? value.tags : null;
  if (!title || title.length > 160 || !body || body.length > 10_000 || images.length > 4 || !inputTags || inputTags.length > 8) return null;
  const tags = [...new Set(inputTags.flatMap((tag) => typeof tag === 'string' && tag.trim() && tag.trim().length <= 32 ? [tag.trim()] : []))];
  if (tags.length !== inputTags.length) return null;

  let uploadedImageBytes = 0;
  const safeImages: string[] = [];
  for (const image of images) {
    if (typeof image !== 'string' || image.length > 5 * 1024 * 1024) return null;
    if (image.startsWith('/') && !image.startsWith('//') && image.length <= 2048) {
      safeImages.push(image);
      continue;
    }
    if (/^https:\/\//i.test(image) && image.length <= 2048) {
      safeImages.push(image);
      continue;
    }
    const dataImage = /^data:image\/(?:png|jpeg|gif|webp);base64,([a-z0-9+/]+=*)$/i.exec(image);
    if (!dataImage) return null;
    const encoded = dataImage[1];
    const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0;
    uploadedImageBytes += Math.max(0, Math.floor(encoded.length * 3 / 4) - padding);
    if (uploadedImageBytes > MAX_FORUM_IMAGE_BYTES) return null;
    safeImages.push(image);
  }

  return { title, body, images: safeImages, tags };
}

export async function getForumPost(postId: string): Promise<ForumPostRecord | null> {
  if (!redis || !isForumPostId(postId)) return null;
  const value = await redis.get<ForumPostRecord>(DB_KEYS.forumPost(postId));
  if (!isRecord(value) || value.id !== postId || typeof value.authorUid !== 'string') return null;
  if (!['pending', 'published', 'rejected'].includes(String(value.status))) return null;
  return value as ForumPostRecord;
}

export async function getForumComment(commentId: string): Promise<ForumCommentRecord | null> {
  if (!redis || !isForumCommentId(commentId)) return null;
  const value = await redis.get<ForumCommentRecord>(DB_KEYS.forumComment(commentId));
  if (!isRecord(value) || value.id !== commentId || typeof value.postId !== 'string' || typeof value.authorUid !== 'string') return null;
  return value as ForumCommentRecord;
}

function createCommentReactions(reactionMap: Record<string, string> | null, viewerUid?: string): ForumReactionView[] {
  const reactionsByEmoji = new Map<string, number>();
  Object.entries(reactionMap || {}).forEach(([uid, emoji]) => {
    if ((FORUM_REACTION_EMOJIS as readonly string[]).includes(emoji)) reactionsByEmoji.set(emoji, (reactionsByEmoji.get(emoji) || 0) + 1);
  });
  return [...reactionsByEmoji.entries()].map(([emoji, count]) => ({
    emoji,
    count,
    reactedByViewer: Boolean(viewerUid && reactionMap?.[viewerUid.toUpperCase()] === emoji),
  }));
}

export async function getForumCommentViews(comments: ForumCommentRecord[], viewerUid?: string, includeReplies = true): Promise<ForumCommentView[]> {
  if (!redis) throw new Error('Forum storage is unavailable.');
  if (!comments.length) return [];

  const rootData = redis.pipeline();
  comments.forEach((comment) => {
    rootData.hgetall<Record<string, string>>(DB_KEYS.forumCommentReactions(comment.id));
    rootData.lrange<string>(DB_KEYS.forumCommentReplies(comment.id), 0, 19);
  });
  const rootResults = await rootData.exec();
  const reactionMaps: Array<Record<string, string> | null> = [];
  const replyIdsByComment = new Map<string, string[]>();
  comments.forEach((comment, index) => {
    reactionMaps[index] = rootResults[index * 2] as Record<string, string> | null;
    replyIdsByComment.set(comment.id, includeReplies && !comment.parentId
      ? (rootResults[index * 2 + 1] as string[] || [])
      : []);
  });

  const allReplyIds = [...new Set([...replyIdsByComment.values()].flat())];
  const parentByReplyId = new Map<string, ForumCommentRecord>();
  comments.forEach((comment) => (replyIdsByComment.get(comment.id) || []).forEach((replyId) => parentByReplyId.set(replyId, comment)));
  const replyRead = redis.pipeline();
  allReplyIds.forEach((replyId) => replyRead.get<ForumCommentRecord>(DB_KEYS.forumComment(replyId)));
  const replyRecords = allReplyIds.length ? await replyRead.exec() : [];
  const replyById = new Map<string, ForumCommentRecord>();
  replyRecords.forEach((reply, index) => {
    const parent = parentByReplyId.get(allReplyIds[index]);
    if (isRecord(reply) && typeof reply.id === 'string' && parent && reply.postId === parent.postId && reply.parentId === parent.id) {
      replyById.set(reply.id, reply as unknown as ForumCommentRecord);
    }
  });

  const safeReplies = allReplyIds.flatMap((replyId) => {
    const reply = replyById.get(replyId);
    return reply ? [reply] : [];
  });
  const replyReactionRead = redis.pipeline();
  safeReplies.forEach((reply) => replyReactionRead.hgetall<Record<string, string>>(DB_KEYS.forumCommentReactions(reply.id)));
  const replyReactionMaps = safeReplies.length ? await replyReactionRead.exec() : [];
  const replyViewById = new Map<string, ForumCommentView>(safeReplies.map((reply, index): [string, ForumCommentView] => [reply.id, {
    ...reply,
    reactions: createCommentReactions(replyReactionMaps[index] as Record<string, string> | null, viewerUid),
    replies: [],
  }]));

  return comments.map((comment, index) => ({
    ...comment,
    reactions: createCommentReactions(reactionMaps[index], viewerUid),
    replies: (replyIdsByComment.get(comment.id) || []).flatMap((replyId) => {
      const reply = replyViewById.get(replyId);
      return reply ? [reply] : [];
    }),
  }));
}

export async function getForumCommentView(comment: ForumCommentRecord, viewerUid?: string, includeReplies = true): Promise<ForumCommentView> {
  const [view] = await getForumCommentViews([comment], viewerUid, includeReplies);
  return view;
}

function createForumPostView(
  post: ForumPostRecord,
  stats: { likeCount: number; likedByViewer: boolean; commentCount: number; reportCount?: number },
  showPendingRevision = false,
  viewerUid?: string,
): ForumPostView {
  const content = showPendingRevision && post.pendingRevision ? post.pendingRevision : post;
  return {
    id: post.id,
    authorUid: post.authorUid,
    authorName: post.authorName,
    authorAvatar: post.authorAvatar,
    title: content.title,
    body: content.body,
    images: content.images,
    tags: content.tags || post.tags || [],
    status: post.status,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    editedAt: post.editedAt,
    publishedAt: post.publishedAt,
    pinned: post.pinned,
    pendingEdit: Boolean(post.pendingRevision),
    ...(post.showcaseProject ? { showcaseProject: post.showcaseProject } : {}),
    ...(viewerUid?.toUpperCase() === post.authorUid.toUpperCase() && post.moderationNote ? { moderationNote: post.moderationNote } : {}),
    likeCount: stats.likeCount,
    likedByViewer: stats.likedByViewer,
    commentCount: stats.commentCount,
    ...(stats.reportCount === undefined ? {} : { reportCount: stats.reportCount }),
  };
}

async function getForumPostViews(
  posts: ForumPostRecord[],
  viewerUid?: string,
  includeReportCount = false,
  showPendingRevision = false,
): Promise<ForumPostView[]> {
  if (!redis) throw new Error('Forum storage is unavailable.');
  if (!posts.length) return [];

  // Batch per-post counters in a single Redis round trip instead of four
  // independent requests for every card on the feed.
  const pipeline = redis.pipeline();
  posts.forEach((post) => {
    pipeline.scard(DB_KEYS.forumPostLikes(post.id));
    if (viewerUid) pipeline.sismember(DB_KEYS.forumPostLikes(post.id), viewerUid);
    pipeline.get<number>(DB_KEYS.forumPostCommentCount(post.id));
    if (includeReportCount) pipeline.scard(DB_KEYS.forumPostReporters(post.id));
  });
  const results = await pipeline.exec();
  let resultIndex = 0;
  return posts.map((post) => {
    const likeCount = Number(results[resultIndex++]) || 0;
    const likedByViewer = viewerUid ? Number(results[resultIndex++]) === 1 : false;
    const commentCount = Number(results[resultIndex++]) || 0;
    const reportCount = includeReportCount ? Number(results[resultIndex++]) || 0 : undefined;
    return createForumPostView(post, { likeCount, likedByViewer, commentCount, reportCount }, showPendingRevision, viewerUid);
  });
}

export async function getForumPostView(
  post: ForumPostRecord,
  viewerUid?: string,
  includeReportCount = false,
  showPendingRevision = false,
): Promise<ForumPostView> {
  const [view] = await getForumPostViews([post], viewerUid, includeReportCount, showPendingRevision);
  return view;
}

async function readIndexedPosts(
  key: string,
  viewerUid?: string,
  includeNonPublished = false,
  limit = 50,
  includeReportCount = false,
  showPendingRevision = false,
  start = 0,
): Promise<ForumPostView[]> {
  if (!redis) return [];
  const ids = await redis.lrange<string>(key, Math.max(0, start), Math.max(0, start) + Math.max(0, limit - 1));
  if (!ids.length) return [];
  const pipeline = redis.pipeline();
  ids.forEach((id) => pipeline.get<ForumPostRecord>(DB_KEYS.forumPost(id)));
  const records = await pipeline.exec();
  const visible = records.filter((post): post is ForumPostRecord => {
    if (!isRecord(post) || typeof post.id !== 'string') return false;
    return includeNonPublished
      ? ['pending', 'published', 'rejected'].includes(String(post.status))
      : post.status === 'published';
  });
  return getForumPostViews(visible, viewerUid, includeReportCount, showPendingRevision);
}

export async function listPublishedForumPosts(viewerUid?: string, limit = 50, start = 0): Promise<ForumPostView[]> {
  return readIndexedPosts(DB_KEYS.forumPublished, viewerUid, false, limit, false, false, start);
}

export async function listAuthorForumPosts(authorUid: string, viewerUid?: string, limit = 100): Promise<ForumPostView[]> {
  if (!redis) return [];
  const ownProfile = viewerUid?.toUpperCase() === authorUid.toUpperCase();
  const posts = await readIndexedPosts(DB_KEYS.forumAuthorPosts(authorUid), viewerUid, ownProfile, limit, false, ownProfile);
  return posts.sort((left, right) => Number(right.pinned) - Number(left.pinned) || right.createdAt - left.createdAt);
}

export async function listForumModerationQueue(): Promise<{
  pending: ForumPostView[];
  reported: Array<ForumPostView & { reports: ForumReport[] }>;
}> {
  if (!redis) return { pending: [], reported: [] };
  const pending = await readIndexedPosts(DB_KEYS.forumPending, undefined, true, 100, false, true);
  const reportedIds = (await redis.smembers<string[]>(DB_KEYS.forumReported)).slice(0, 50);
  const reportedRead = redis.pipeline();
  reportedIds.forEach((postId) => {
    reportedRead.get<ForumPostRecord>(DB_KEYS.forumPost(postId));
    reportedRead.hgetall<Record<string, string>>(DB_KEYS.forumPostReports(postId));
  });
  const reportedResults = reportedIds.length ? await reportedRead.exec() : [];
  const reportsByPost = reportedIds.map((postId, index) => {
    const post = reportedResults[index * 2] as ForumPostRecord | null;
    const rawReports = reportedResults[index * 2 + 1] as Record<string, string> | null;
    const reports = Object.values(rawReports || []).flatMap((value) => {
      try {
        const parsed: unknown = typeof value === 'string' ? JSON.parse(value) : value;
        return isRecord(parsed) && typeof parsed.reporterUid === 'string' ? [parsed as unknown as ForumReport] : [];
      } catch {
        return [];
      }
    });
    return { postId, post, reports };
  }).filter(({ post, reports }) => isRecord(post) && post.status === 'published' && reports.length > 0);
  const reportedViews = await getForumPostViews(reportsByPost.map(({ post }) => post as ForumPostRecord), undefined, true);
  const reported = reportedViews.map((post, index) => ({ ...post, reports: reportsByPost[index].reports }));
  return { pending, reported };
}

export async function searchForumPosts(query: string, viewerUid?: string, limit = 10, field: ForumSearchField = 'all'): Promise<ForumPostView[]> {
  if (!redis) return [];
  const ids = await redis.lrange<string>(DB_KEYS.forumPublished, 0, 1999);
  const pipeline = redis.pipeline();
  ids.forEach((id) => pipeline.get<ForumPostRecord>(DB_KEYS.forumPost(id)));
  const records = await pipeline.exec();
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const matches = records.flatMap((post) => {
    if (!isRecord(post) || post.status !== 'published' || typeof post.id !== 'string') return [];
    const tags = Array.isArray(post.tags) ? post.tags.flatMap((tag) => typeof tag === 'string' ? [tag, `#${tag}`] : []) : [];
    const linkedProjectName = isRecord(post.showcaseProject) && typeof post.showcaseProject.name === 'string' ? post.showcaseProject.name : '';
    const title = String(post.title || '');
    const content = `${String(post.body || '')} ${linkedProjectName}`;
    const author = `${String(post.authorName || '')} ${String(post.authorUid || '')}`;
    const all = `${title} ${content} ${tags.join(' ')} ${author}`;
    const text = field === 'title' ? title : field === 'content' ? content : field === 'tag' ? tags.join(' ') : field === 'author' ? author : all;
    return text.toLocaleLowerCase().includes(normalizedQuery) ? [post as unknown as ForumPostRecord] : [];
  }).slice(0, limit);
  return getForumPostViews(matches, viewerUid);
}

export async function removeForumPost(post: ForumPostRecord): Promise<void> {
  if (!redis) return;
  const commentIds = await redis.lrange<string>(DB_KEYS.forumPostComments(post.id), 0, -1);
  for (const commentId of commentIds) {
    const replyIds = await redis.lrange<string>(DB_KEYS.forumCommentReplies(commentId), 0, -1);
    const replyKeys = replyIds.flatMap((replyId) => [
      DB_KEYS.forumComment(replyId),
      DB_KEYS.forumCommentReactions(replyId),
    ]);
    if (replyKeys.length) await redis.del(...replyKeys);
    await redis.del(
      DB_KEYS.forumComment(commentId),
      DB_KEYS.forumCommentReplies(commentId),
      DB_KEYS.forumCommentReactions(commentId),
    );
  }
  await Promise.all([
    removeForumImageAssets(post.id, [...post.images, ...(post.pendingRevision?.images || [])]),
    redis.lrem(DB_KEYS.forumPublished, 0, post.id),
    redis.lrem(DB_KEYS.forumPending, 0, post.id),
    redis.lrem(DB_KEYS.forumAuthorPosts(post.authorUid), 0, post.id),
    redis.srem(DB_KEYS.forumReported, post.id),
    redis.del(
      DB_KEYS.forumPost(post.id),
      DB_KEYS.forumPostLikes(post.id),
      DB_KEYS.forumPostComments(post.id),
      DB_KEYS.forumPostCommentCount(post.id),
      DB_KEYS.forumPostReporters(post.id),
      DB_KEYS.forumPostReports(post.id),
    ),
  ]);
}
