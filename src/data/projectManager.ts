import { AboutUsContent, DashboardContent, DEFAULT_ABOUT_US_CONTENT, DEFAULT_DASHBOARD_CONTENT, STUDIO_CONFIG, UpcomingProject, AppItem, FeedbackThread, FeedbackMessage } from './config';

const PROJECTS_STORAGE_KEY = 'vyrith_custom_projects_v2';
const APPS_STORAGE_KEY = 'vyrith_custom_apps_v2';
const DASHBOARD_STORAGE_KEY = 'vyrith_dashboard_content_v1';
const FEEDBACK_STORAGE_KEY = 'vyrith_feedback_threads_v2';
const TIMESTAMPS_STORAGE_KEY = 'vyrith_local_timestamps';
const MAX_STUDIO_DATA_BYTES = 4 * 1024 * 1024;

const getLocalTimestamp = (key: string): number => {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = localStorage.getItem(TIMESTAMPS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed[key] || 0;
    }
  } catch (e) {}
  return 0;
};

const setLocalTimestamp = (key: string, ts: number) => {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(TIMESTAMPS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[key] = ts;
    localStorage.setItem(TIMESTAMPS_STORAGE_KEY, JSON.stringify(parsed));
  } catch (e) {}
};

// 1. PROJECTS
export const getLiveProjects = (): UpcomingProject[] => {
  if (typeof window === 'undefined') return STUDIO_CONFIG.upcomingProjects;
  try {
    const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return STUDIO_CONFIG.upcomingProjects;
};

export const getLiveProjectById = (id: string): UpcomingProject | undefined => {
  const projects = getLiveProjects();
  return projects.find(p => p.id === id);
};

export const fetchProjectById = async (id: string): Promise<UpcomingProject | undefined> => {
  const localMatch = getLiveProjectById(id);
  if (localMatch && (localMatch.overview || localMatch.detailedDocs)) {
    return localMatch;
  }
  const cloudData = await fetchAndSyncCloudData();
  return cloudData.projects.find(p => p.id === id) || localMatch;
};

export const saveLiveProjects = async (
  projects: UpcomingProject[],
  onProgress?: (stage: string, percent: number) => void
): Promise<boolean> => {
  const now = Date.now();
  const body = JSON.stringify({ type: 'projects', data: projects });
  if (new TextEncoder().encode(body).byteLength > MAX_STUDIO_DATA_BYTES) {
    console.error('Project data exceeds the safe storage limit.');
    return false;
  }
  onProgress?.('Uploading Project Data...', 40);

  try {
    const res = await fetch('/api/studio/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!res.ok) return false;

    onProgress?.('Verifying Cloud Handshake...', 90);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
        setLocalTimestamp('projects', now);
      } catch (error) {
        console.warn('Project data was saved remotely but could not be cached locally.', error);
      }
    }
    return true;
  } catch (error) {
    console.error('Could not save project data.', error);
    return false;
  }
};

// 2. APPS
export const getLiveApps = (): AppItem[] => {
  if (typeof window === 'undefined') return STUDIO_CONFIG.activeApps;
  try {
    const saved = localStorage.getItem(APPS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}
  return STUDIO_CONFIG.activeApps;
};

export const saveLiveApps = async (
  apps: AppItem[],
  onProgress?: (stage: string, percent: number) => void
): Promise<boolean> => {
  const now = Date.now();
  const body = JSON.stringify({ type: 'apps', data: apps });
  if (new TextEncoder().encode(body).byteLength > MAX_STUDIO_DATA_BYTES) {
    console.error('App data exceeds the safe storage limit.');
    return false;
  }
  onProgress?.('Publishing App Data...', 40);

  try {
    const res = await fetch('/api/studio/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!res.ok) return false;

    onProgress?.('Verifying Global App Store Availability...', 90);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(APPS_STORAGE_KEY, JSON.stringify(apps));
        setLocalTimestamp('apps', now);
      } catch (error) {
        console.warn('App data was saved remotely but could not be cached locally.', error);
      }
    }
    return true;
  } catch (error) {
    console.error('Could not save app data.', error);
    return false;
  }
};

export const fetchDashboardContent = async (): Promise<DashboardContent> => {
  let localContent = DEFAULT_DASHBOARD_CONTENT;
  if (typeof window !== 'undefined') {
    try {
      const saved = localStorage.getItem(DASHBOARD_STORAGE_KEY);
      if (saved) localContent = { ...DEFAULT_DASHBOARD_CONTENT, ...JSON.parse(saved) };
    } catch (error) {
      console.error('Could not read cached dashboard content.', error);
    }
  }

  try {
    const response = await fetch('/api/studio/data', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Dashboard request returned ${response.status}.`);
    const result = await response.json();
    if (result.success && result.dashboard && typeof result.dashboard === 'object') {
      const content = { ...DEFAULT_DASHBOARD_CONTENT, ...result.dashboard };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(content));
          setLocalTimestamp('dashboard', result.timestamps?.dashboard || 0);
        } catch (error) {
          console.warn('Dashboard content was loaded remotely but could not be cached locally.', error);
        }
      }
      return content;
    }
  } catch (error) {
    console.error('Could not load dashboard content.', error);
  }
  return localContent;
};

export const saveDashboardContent = async (content: DashboardContent): Promise<boolean> => {
  const body = JSON.stringify({ type: 'dashboard', data: content });
  if (new TextEncoder().encode(body).byteLength > MAX_STUDIO_DATA_BYTES) {
    console.error('Dashboard content exceeds the safe storage limit.');
    return false;
  }

  try {
    const response = await fetch('/api/studio/data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (!response.ok) {
      console.error(`Could not save dashboard content. Request returned ${response.status}.`);
      return false;
    }
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(content));
        setLocalTimestamp('dashboard', Date.now());
      } catch (error) {
        console.warn('Dashboard content was saved remotely but could not be cached locally.', error);
      }
    }
    return true;
  } catch (error) {
    console.error('Could not save dashboard content.', error);
    return false;
  }
};

export const fetchAboutUsContent = async (): Promise<AboutUsContent> => {
  try {
    const response = await fetch('/api/studio/about', { cache: 'no-store' });
    if (!response.ok) throw new Error(`About Us request returned ${response.status}.`);
    const data = await response.json();
    return data.aboutUs || DEFAULT_ABOUT_US_CONTENT;
  } catch (error) {
    console.error('Could not load About Us content.', error);
    return DEFAULT_ABOUT_US_CONTENT;
  }
};

export const saveAboutUsContent = async (aboutUs: AboutUsContent): Promise<boolean> => {
  try {
    const response = await fetch('/api/studio/about', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ aboutUs }),
    });
    return response.ok;
  } catch (error) {
    console.error('Could not save About Us content.', error);
    return false;
  }
};

// 3. FEEDBACK THREADS
export const getFeedbackThreads = (): FeedbackThread[] => {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {}
  return [];
};

export const cacheFeedbackThreads = (threads: FeedbackThread[]): void => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(threads));
    setLocalTimestamp('feedbacks', Date.now());
  } catch (error) {
    console.warn('Could not cache feedback threads locally.', error);
  }
};

export const fetchFeedbackThreads = async (signal?: AbortSignal): Promise<FeedbackThread[]> => {
  const response = await fetch('/api/studio/feedback', { cache: 'no-store', signal });
  const result = await response.json();
  if (!response.ok || !result.success || !Array.isArray(result.threads)) {
    throw new Error(result.error || 'Could not load feedback conversations.');
  }
  const threads = result.threads as FeedbackThread[];
  cacheFeedbackThreads(threads);
  return threads;
};

export const saveFeedbackThreads = async (threads: FeedbackThread[]): Promise<void> => {
  const existingThreads = getFeedbackThreads();
  const existingById = new Map(existingThreads.map((thread) => [thread.userId, thread]));
  const nextById = new Map(threads.map((thread) => [thread.userId, thread]));
  const changedThreads = threads.filter((thread) => (
    JSON.stringify(existingById.get(thread.userId)) !== JSON.stringify(thread)
  ));
  const deletedUserIds = existingThreads
    .filter((thread) => !nextById.has(thread.userId))
    .map((thread) => thread.userId);

  try {
    const response = await fetch('/api/studio/feedback', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ threads: changedThreads, deletedUserIds }),
    });
    if (!response.ok) throw new Error(`Feedback storage returned ${response.status}.`);
  } catch (error) {
    console.error('Could not save feedback threads.', error);
    throw error;
  }

  cacheFeedbackThreads(threads);
};

export const sendUserFeedback = async (content: string): Promise<FeedbackMessage> => {
  const response = await fetch('/api/studio/feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.error || 'Could not send feedback.');
  }

  const thread = result.thread as FeedbackThread;
  const message = thread.messages[thread.messages.length - 1];
  if (typeof window !== 'undefined') {
    const threads = getFeedbackThreads().filter((item) => item.userId !== thread.userId);
    threads.unshift(thread);
    try {
      localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(threads));
    } catch (error) {
      console.warn('Could not cache feedback locally.', error);
    }
  }
  return message;
};

export const replyFeedbackMessage = async (userId: string, content: string): Promise<FeedbackMessage> => {
  const threads = getFeedbackThreads();
  const thread = threads.find(t => t.userId === userId);
  if (!thread) throw new Error('This feedback thread is no longer available. Refresh the panel and try again.');

  const replyMsg: FeedbackMessage = {
    id: 'reply_' + Date.now().toString(36),
    userId: STUDIO_CONFIG.founder.uid,
    userName: STUDIO_CONFIG.founder.name,
    userEmail: STUDIO_CONFIG.founder.email,
    userAvatar: STUDIO_CONFIG.founder.avatar,
    content: content.trim(),
    timestamp: Date.now(),
    sender: 'founder'
  };

  thread.messages.push(replyMsg);
  await saveFeedbackThreads(threads);

  return replyMsg;
};

// 4. GLOBAL CLOUD SYNC FETCHER (Dữ liệu mới hơn luôn thắng)
export const fetchAndSyncCloudData = async (includeFeedback = false): Promise<{
  projects: UpcomingProject[];
  apps: AppItem[];
  feedbacks: FeedbackThread[];
}> => {
  try {
    const [res, feedbackResponse] = await Promise.all([
      fetch('/api/studio/data', { cache: 'no-store' }),
      includeFeedback ? fetch('/api/studio/feedback', { cache: 'no-store' }) : Promise.resolve(null),
    ]);
    const json = await res.json();
    const feedbackJson = feedbackResponse?.ok ? await feedbackResponse.json() : null;

    if (json.success && typeof window !== 'undefined') {
      const cloudTimestamps = json.timestamps || {};

      // PROJECTS SYNC
      const localProjTS = getLocalTimestamp('projects');
      const cloudProjTS = cloudTimestamps.projects || 0;
      let finalProjects = getLiveProjects();

      if (Array.isArray(json.projects)) {
        if (cloudProjTS >= localProjTS || finalProjects.length === 0) {
          finalProjects = json.projects;
          localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(json.projects));
          setLocalTimestamp('projects', cloudProjTS);
        }
      }

      // APPS SYNC
      const localAppsTS = getLocalTimestamp('apps');
      const cloudAppsTS = cloudTimestamps.apps || 0;
      let finalApps = getLiveApps();

      if (Array.isArray(json.apps)) {
        if (cloudAppsTS >= localAppsTS || finalApps.length === 0) {
          finalApps = json.apps;
          localStorage.setItem(APPS_STORAGE_KEY, JSON.stringify(json.apps));
          setLocalTimestamp('apps', cloudAppsTS);
        }
      }

      // FEEDBACKS SYNC
      const cloudFeedbacks = feedbackJson?.threads || json.feedbacks;
      if (cloudFeedbacks) {
        localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(cloudFeedbacks));
      }

      return {
        projects: finalProjects,
        apps: finalApps,
        feedbacks: cloudFeedbacks || (includeFeedback ? getFeedbackThreads() : []),
      };
    }
  } catch (e) {}

  return {
    projects: getLiveProjects(),
    apps: getLiveApps(),
    feedbacks: includeFeedback ? getFeedbackThreads() : [],
  };
};
