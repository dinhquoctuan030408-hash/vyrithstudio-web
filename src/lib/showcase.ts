import 'server-only';
import { DB_KEYS, redis } from '@/lib/db';
import type { CommunityShowcaseProject } from '@/lib/showcaseTypes';
import { MAX_SHOWCASE_PROJECTS } from '@/lib/showcaseTypes';
const PROJECT_ID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function safeHttpsUrl(value: unknown, optional = false): string | null {
  if (typeof value !== 'string') return optional ? '' : null;
  const trimmed = value.trim();
  if (!trimmed && optional) return '';
  if (trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validateShowcaseProject(value: unknown): Omit<CommunityShowcaseProject, 'id' | 'ownerUid' | 'ownerName' | 'createdAt' | 'updatedAt'> | null {
  if (!isRecord(value)) return null;
  const name = typeof value.name === 'string' ? value.name.trim() : '';
  const tagline = typeof value.tagline === 'string' ? value.tagline.trim() : '';
  const description = typeof value.description === 'string' ? value.description.trim() : '';
  const websiteUrl = safeHttpsUrl(value.websiteUrl);
  const repositoryUrl = safeHttpsUrl(value.repositoryUrl, true);
  const coverImageUrl = safeHttpsUrl(value.coverImageUrl, true);
  if (value.tags !== undefined && !Array.isArray(value.tags)) return null;
  const inputTags = Array.isArray(value.tags) ? value.tags : [];
  const tags = [...new Set(inputTags.flatMap((tag) => (
    typeof tag === 'string' && tag.trim() && tag.trim().length <= 32 ? [tag.trim()] : []
  )))];
  if (
    !name || name.length > 100
    || !tagline || tagline.length > 180
    || description.length > 4000
    || !websiteUrl || !repositoryUrl || !coverImageUrl
    || inputTags.length > 8 || tags.length !== inputTags.length
  ) return null;
  return { name, tagline, description, websiteUrl, repositoryUrl, coverImageUrl, tags };
}

export async function listCommunityShowcaseProjects(ownerUid: string): Promise<CommunityShowcaseProject[]> {
  if (!redis) return [];
  const ids = await redis.lrange<string>(DB_KEYS.communityShowcaseProjects(ownerUid), 0, MAX_SHOWCASE_PROJECTS - 1);
  if (!ids.length) return [];
  const pipeline = redis.pipeline();
  ids.forEach((id) => pipeline.get<CommunityShowcaseProject>(DB_KEYS.communityShowcaseProject(id)));
  const projects = await pipeline.exec();
  return projects.filter((project): project is CommunityShowcaseProject => (
    isRecord(project)
    && typeof project.id === 'string'
    && typeof project.ownerUid === 'string'
    && project.ownerUid.toUpperCase() === ownerUid.toUpperCase()
    && typeof project.name === 'string'
    && typeof project.websiteUrl === 'string'
  )) as CommunityShowcaseProject[];
}

export async function getCommunityShowcaseProject(ownerUid: string, projectId: string): Promise<CommunityShowcaseProject | null> {
  if (!redis || !PROJECT_ID_PATTERN.test(projectId)) return null;
  const project = await redis.get<CommunityShowcaseProject>(DB_KEYS.communityShowcaseProject(projectId));
  if (!isRecord(project) || typeof project.ownerUid !== 'string' || project.ownerUid.toUpperCase() !== ownerUid.toUpperCase()) return null;
  return project as CommunityShowcaseProject;
}

export async function searchCommunityShowcaseProjects(query: string, limit = 10): Promise<CommunityShowcaseProject[]> {
  if (!redis) return [];
  const ids = await redis.lrange<string>(DB_KEYS.communityShowcaseAll, 0, 999);
  if (!ids.length) return [];
  const pipeline = redis.pipeline();
  ids.forEach((id) => pipeline.get<CommunityShowcaseProject>(DB_KEYS.communityShowcaseProject(id)));
  const projects = await pipeline.exec();
  const normalized = query.trim().toLocaleLowerCase();
  return projects.filter((project): project is CommunityShowcaseProject => (
    isRecord(project)
    && typeof project.id === 'string'
    && typeof project.name === 'string'
    && typeof project.ownerName === 'string'
    && `${project.name} ${project.tagline || ''} ${project.description || ''} ${(Array.isArray(project.tags) ? project.tags : []).join(' ')} ${project.ownerName}`.toLocaleLowerCase().includes(normalized)
  )).slice(0, limit) as CommunityShowcaseProject[];
}

export function isShowcaseProjectId(value: string): boolean {
  return PROJECT_ID_PATTERN.test(value);
}
