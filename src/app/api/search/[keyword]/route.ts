import { NextResponse } from 'next/server';
import { STUDIO_CONFIG, type AppItem, type UpcomingProject } from '@/data/config';
import { DB_KEYS, redis } from '@/lib/db';
import { findCommunityUsers } from '@/lib/community';
import { getSessionUser } from '@/lib/authSession';
import { searchForumPosts } from '@/lib/forum';
import { searchCommunityShowcaseProjects } from '@/lib/showcase';
import { checkRateLimit, createRateLimitKey, getClientAddress } from '@/lib/rateLimit';

function matches(query: string, values: Array<string | undefined>): boolean {
  return values.some((value) => value?.toLocaleLowerCase().includes(query));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ keyword: string }> },
) {
  try {
    const { keyword: rawKeyword } = await params;
    let decodedKeyword = rawKeyword;
    try { decodedKeyword = decodeURIComponent(rawKeyword); } catch { /* Keep malformed segments searchable as text. */ }
    const query = decodedKeyword.trim().toLocaleLowerCase().slice(0, 100);
    if (query.length < 2) {
      return NextResponse.json({ success: false, error: 'Enter at least 2 characters to search.' }, { status: 400 });
    }
    const address = getClientAddress(_request);
    if (address) {
      const limit = await checkRateLimit(createRateLimitKey('community-search:address', address), 60, 60);
      if (!limit.allowed) {
        return NextResponse.json(
          { success: false, error: `Too many searches. Try again in ${limit.retryAfter} seconds.` },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } },
        );
      }
    }

    const viewer = await getSessionUser(_request);
    const [cloudApps, cloudProjects, users, forum, showcaseProjects] = await Promise.all([
      redis ? redis.get<AppItem[]>(DB_KEYS.apps) : null,
      redis ? redis.get<UpcomingProject[]>(DB_KEYS.projects) : null,
      findCommunityUsers(query),
      searchForumPosts(query, viewer?.uid, 20),
      searchCommunityShowcaseProjects(query, 10),
    ]);
    const apps = (cloudApps || STUDIO_CONFIG.activeApps)
      .filter((app) => matches(query, [app.name, app.category, app.description, ...(app.tags || [])]))
      .slice(0, 20)
      .map(({ id, name, category, description, icon, version }) => ({ id, name, category, description, icon, version }));
    const projects = (cloudProjects || STUDIO_CONFIG.upcomingProjects)
      .filter((project) => matches(query, [
        project.name,
        project.tagline,
        project.overview,
        ...project.techStack,
        ...(project.tags || []),
      ]))
      .slice(0, 20)
      .map(({ id, name, tagline, overview, icon, status }) => ({ id, name, tagline, overview, icon, status }));

    return NextResponse.json({
      success: true,
      query,
      users,
      apps,
      projects,
      showcaseProjects: showcaseProjects.map(({ id, ownerUid, ownerName, name, tagline, description, websiteUrl, coverImageUrl, tags }) => ({
        id, ownerUid, ownerName, name, tagline, description, websiteUrl, coverImageUrl, tags,
      })),
      forum: forum.map(({ id, title, body, tags, authorUid, authorName, createdAt, likeCount, commentCount, showcaseProject }) => ({
        id,
        title,
        body,
        tags,
        authorUid,
        authorName,
        createdAt,
        likeCount,
        commentCount,
        showcaseProject,
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Search failed:', error);
    return NextResponse.json({ success: false, error: 'Search is temporarily unavailable.' }, { status: 500 });
  }
}
