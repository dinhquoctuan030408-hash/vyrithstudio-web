import { NextResponse } from 'next/server';
import { AppItem, DEFAULT_DASHBOARD_CONTENT, isDashboardContent, isVisibleInCatalog, STUDIO_CONFIG, UpcomingProject } from '@/data/config';
import { DB_KEYS, redis } from '@/lib/db';

export const dynamic = 'force-dynamic';

function isAppItem(value: unknown): value is AppItem {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const app = value as Record<string, unknown>;
  return ['id', 'name', 'category', 'description', 'icon', 'version', 'status']
    .every((field) => typeof app[field] === 'string');
}

function isUpcomingProject(value: unknown): value is UpcomingProject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const project = value as Record<string, unknown>;
  return ['id', 'name', 'tagline', 'status', 'icon', 'projectUrl']
    .every((field) => typeof project[field] === 'string')
    && typeof project.progress === 'number'
    && Number.isFinite(project.progress)
    && Array.isArray(project.techStack);
}

export async function GET() {
  try {
    const [cloudApps, cloudProjects, cloudDashboard] = redis
      ? await redis.pipeline()
        .get<unknown>(DB_KEYS.apps)
        .get<unknown>(DB_KEYS.projects)
        .get<unknown>(DB_KEYS.dashboard)
        .exec()
      : [null, null, null];

    const appSource = Array.isArray(cloudApps) ? cloudApps : STUDIO_CONFIG.activeApps;
    const projectSource = Array.isArray(cloudProjects) ? cloudProjects : STUDIO_CONFIG.upcomingProjects;
    const dashboard = isDashboardContent(cloudDashboard) ? cloudDashboard : DEFAULT_DASHBOARD_CONTENT;

    return NextResponse.json({
      success: true,
      apps: appSource.filter(isAppItem).filter(isVisibleInCatalog),
      projects: projectSource.filter(isUpcomingProject).filter(isVisibleInCatalog),
      dashboard,
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error('Failed to load dashboard catalog:', error);
    return NextResponse.json(
      { success: false, error: 'Dashboard data is temporarily unavailable.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
