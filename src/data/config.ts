export type AppProjectStatus = 'Ready' | 'In Development' | 'Maintenance' | 'Discontinued' | 'Alpha' | 'Beta';
export type VisibilityStatus = 'everyone' | 'none' | 'link';

export const isVisibleInCatalog = (item: { visibility?: VisibilityStatus }): boolean => (
  item.visibility === undefined || item.visibility === 'everyone'
);

export const isAccessibleByLink = (item: { visibility?: VisibilityStatus }): boolean => (
  item.visibility !== 'none'
);

export interface AppItem {
  id: string;
  visibility?: VisibilityStatus;
  name: string;
  category: string;
  rating: number;
  description: string;
  icon: string;
  version: string;
  downloadUrl: string;
  status: AppProjectStatus;
  tags?: string[];
  downloadEnabled?: boolean;
  detailedDocs?: string;
}

export const getAppDocumentation = (app: AppItem): string => app.detailedDocs?.trim() || [
  '## Overview',
  app.description || `${app.name} is an application developed by Vyrith Studio.`,
  '',
  '## Release information',
  `- Version: ${app.version}`,
  `- Category: ${app.category}`,
  '',
  ...(app.tags?.length ? ['## Tags', ...app.tags.map((tag) => `- ${tag}`)] : []),
].join('\n');

export interface ProjectAttachment {
  name: string;
  url: string;
  size?: string;
  type?: string;
}

export interface UpcomingProject {
  id: string;
  visibility?: VisibilityStatus;
  name: string;
  tagline: string;
  status: AppProjectStatus;
  progress: number;
  icon: string;
  techStack: string[];
  tags?: string[];
  projectUrl: string;
  overview?: string;
  detailedDocs?: string;
  galleryImages?: string[];
  attachments?: ProjectAttachment[];
}

export interface DashboardAchievement {
  id: string;
  title: string;
  description: string;
  metric: string;
}

export interface DashboardContent {
  heroKicker: string;
  heroTitle: string;
  heroDescription: string;
  appsHeading: string;
  appsDescription: string;
  projectsHeading: string;
  projectsDescription: string;
  achievementsHeading: string;
  achievementsDescription: string;
  achievements: DashboardAchievement[];
}

export function isDashboardContent(value: unknown): value is DashboardContent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const dashboard = value as Record<string, unknown>;
  const textFields = [
    'heroKicker',
    'heroTitle',
    'heroDescription',
    'appsHeading',
    'appsDescription',
    'projectsHeading',
    'projectsDescription',
    'achievementsHeading',
    'achievementsDescription',
  ];
  if (!textFields.every((field) => typeof dashboard[field] === 'string')) return false;
  if (!Array.isArray(dashboard.achievements) || dashboard.achievements.length > 100) return false;
  return dashboard.achievements.every((item) => (
    !!item
    && typeof item === 'object'
    && !Array.isArray(item)
    && ['id', 'title', 'description', 'metric'].every((field) => (
      typeof (item as Record<string, unknown>)[field] === 'string'
    ))
  ));
}

export const DEFAULT_DASHBOARD_CONTENT: DashboardContent = {
  heroKicker: 'Independent software & game studio',
  heroTitle: 'Building the future of software and play.',
  heroDescription: 'Vyrith Studio is an independent research and development hub specializing in software engineering, embedded systems, and next-generation game experiences.',
  appsHeading: 'Tools built to move work forward',
  appsDescription: 'A closer look at the applications and systems made by Vyrith Studio.',
  projectsHeading: 'Ideas in motion',
  projectsDescription: 'Research, engineering, and interactive worlds currently taking shape.',
  achievementsHeading: 'Milestones worth sharing',
  achievementsDescription: 'A growing record of releases, experiments, and community progress.',
  achievements: [
    { id: 'milestone-1', metric: '01', title: 'Product releases', description: 'Share a notable launch or product update with your visitors.' },
    { id: 'milestone-2', metric: '02', title: 'Research breakthroughs', description: 'Highlight an engineering experiment or meaningful R&D milestone.' },
    { id: 'milestone-3', metric: '03', title: 'Community moments', description: 'Celebrate a community achievement or collaboration.' },
  ],
};

export interface FeedbackMessage {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar: string;
  content: string;
  timestamp: number;
  sender: 'user' | 'founder';
}

export interface FeedbackThread {
  userId: string;
  userName: string;
  userEmail: string;
  userAvatar: string;
  pinned?: boolean;
  messages: FeedbackMessage[];
}

export interface AboutUsContent {
  heading: string;
  introduction: string;
  founderName: string;
  founderTitle: string;
  founderEmail: string;
  founderPhone: string;
  founderAvatar: string;
  founderBio: string;
  discordUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  coreTechnology: string;
  nextGenGaming: string;
  globalScalability: string;
}

export const STUDIO_CONFIG = {
  founder: {
    uid: "VYR-FOUNDER-0001",
    name: "Đinh Quốc Tuấn",
    title: "Founder & Lead Systems Architect",
    email: "dinhquoctuan030408@gmail.com",
    phone: "0976853340",
    avatar: "/icons/avatar-founder.jpg",
    bio: "Passionate about low-level systems engineering, game engine architecture, and high-performance distributed computing."
  },

  founderAuth: {
    uid: "VYR-FOUNDER-0001",
    email: "dinhquoctuan030408@gmail.com",
    name: "Đinh Quốc Tuấn (Founder)",
    phone: "0976853340",
    avatar: "/icons/avatar-founder.jpg",
    role: "FOUNDER"
  },

  socialLinks: {
    facebook: "https://www.facebook.com/ahyeongege",
    tiktok: "https://www.tiktok.com/@eyes3408",
    discord: "https://discord.gg/YYJBbHYFq2",
  },

  aboutUs: {
    heading: 'About Vyrith Studio',
    introduction: 'Bridging low-level systems engineering with interactive virtual worlds.',
    coreTechnology: 'Deterministic memory safety, cache-conscious C++ systems, and hardware-accelerated computation.',
    nextGenGaming: 'Real-time physics routines, custom rendering shaders, and modular Luau game engines.',
    globalScalability: 'Cross-platform production tools deployed on distributed low-latency edge networks.',
  },

  activeApps: [
    {
      id: 'vyrith-code-studio',
      name: 'Vyrith Code',
      category: 'IDE Software',
      rating: 4.9,
      description: 'Build faster in Roblox with Gemini AI, a powerful IDE, and real-time Luau sync.',
      icon: '/icons/vyrithcode.png',
      version: 'v1.6.0',
      status: 'Ready',
      tags: ['AI Powered', 'IDE', 'Luau', 'Roblox'],
      downloadUrl: 'https://github.com/dinhquoctuan030408-hash/vyrith-code-studio/releases/latest/download/VyrithCode-Setup.zip',
      downloadEnabled: true,
      detailedDocs: '## Overview\nVyrith Code is a development environment for building Roblox experiences with an integrated AI workflow and real-time Luau synchronization.\n\n## Getting started\n1. Download and install the latest release.\n2. Sign in to your Vyrith account.\n3. Open a project folder and connect Roblox Studio.\n\n## Key features\n- AI-assisted code generation\n- Luau editing and project tools\n- Live synchronization with Roblox Studio'
    },
    {
      id: 'vyrith-code-sync',
      name: 'Vyrith Code Sync',
      category: 'Roblox Studio Plugin',
      rating: 4.8,
      description: 'Seamless two-way, real-time Luau synchronization between Vyrith Code and Roblox Studio.',
      icon: '/icons/rbxstudio.png',
      version: 'v1.6.1',
      status: 'Ready',
      tags: ['Plugin', 'Sync Engine', 'Luau'],
      downloadUrl: 'https://github.com/dinhquoctuan030408-hash/vyrith-sync-lugin/archive/refs/heads/main.zip',
      downloadEnabled: true,
      detailedDocs: '## Overview\nVyrith Code Sync connects Vyrith Code with Roblox Studio for two-way Luau synchronization.\n\n## Setup\n1. Install the plugin in Roblox Studio.\n2. Open Vyrith Code and select a project.\n3. Pair the plugin using its connection panel.\n\n## Troubleshooting\nConfirm both applications are online and that the selected project is available.'
    },
    {
      id: 'vyrith-student',
      name: 'Vyrith Student',
      category: 'Education Software',
      rating: 4.95,
      description: 'Simplify your studies and finances, all in one place.',
      icon: '/icons/vyrithcode.png',
      version: '1.0.0 BETA',
      status: 'Ready',
      tags: ['Education', 'Finance', 'Utility'],
      downloadUrl: 'https://github.com/dinhquoctuan030408-hash/vyrith-code-studio/releases/download/v1.0.0/VyrithStudent-Beta.zip',
      downloadEnabled: true,
      detailedDocs: '## Overview\nVyrith Student brings study planning and personal finance tools together in one workspace.\n\n## Current release\nThis beta build is under active development. Back up important data before upgrading.'
    }
  ] as AppItem[],

  upcomingProjects: [
    {
      id: 'proj-1',
      name: 'Anime Ascension',
      tagline: 'Roblox Experience',
      status: 'In Development',
      progress: 74,
      icon: '/icons/prj1.png',
      techStack: ['Luau'],
      tags: ['Open World', 'Anime RPG', 'Custom Combat'],
      projectUrl: '/project/proj-1',
      overview: 'Anime Ascension is an ambitious open-world Roblox anime experience featuring dynamic combat loops, procedural skill trees, and server-authoritative physics routines.',
      detailedDocs: '### Architecture Overview\n- Real-time client prediction & lag compensation.\n- Luau modular OOP framework with state machines.\n- Custom spatial particle simulations and high frame-rate hitboxes.\n\n### Milestones\n- [x] Combat Alpha 1.0\n- [x] Inventory & Stat Rebalancing\n- [ ] Open World Boss Raids & Dungeon Sync',
      galleryImages: [],
      attachments: []
    },
    {
      id: 'proj-2',
      name: 'Parasite Paradox',
      tagline: 'Roblox Experience',
      status: 'In Development',
      progress: 99,
      icon: '/icons/prj2.png',
      techStack: ['Luau'],
      tags: ['Multiplayer Horror', 'Spatial Audio', 'Shaders'],
      projectUrl: '/project/proj-2',
      overview: 'A psychological survival-horror multiplayer game running on custom dynamic lighting shaders and deterministic raycasted audio occlusion.',
      detailedDocs: '### Technical Highlights\n- Custom volumetric fog and dynamic sound spatialization.\n- Procedural entity AI with behavior tree nodes.\n- Releasing final public build shortly.',
      galleryImages: [],
      attachments: []
    },
    {
      id: 'proj-3',
      name: 'PROJECT MD27-G1',
      tagline: 'Roblox Experience',
      status: 'In Development',
      progress: 20,
      icon: '/icons/rbxstudio.png',
      techStack: ['Luau'],
      tags: ['Sandbox', 'ECS Architecture', 'High Density'],
      projectUrl: '/project/proj-3',
      overview: 'Next-generation tactical sandbox protocol testing high player-density simulations and modular weapon mechanics.',
      detailedDocs: '### Lab Specifications\n- Stress testing 100+ concurrent simulated players on live Roblox servers.\n- Pure ECS (Entity Component System) architecture in Luau.',
      galleryImages: [],
      attachments: []
    }
  ] as UpcomingProject[]
};

export const DEFAULT_ABOUT_US_CONTENT: AboutUsContent = {
  heading: STUDIO_CONFIG.aboutUs.heading,
  introduction: STUDIO_CONFIG.aboutUs.introduction,
  founderName: STUDIO_CONFIG.founder.name,
  founderTitle: STUDIO_CONFIG.founder.title,
  founderEmail: STUDIO_CONFIG.founder.email,
  founderPhone: STUDIO_CONFIG.founder.phone,
  founderAvatar: STUDIO_CONFIG.founder.avatar,
  founderBio: STUDIO_CONFIG.founder.bio,
  discordUrl: STUDIO_CONFIG.socialLinks.discord,
  facebookUrl: STUDIO_CONFIG.socialLinks.facebook,
  tiktokUrl: STUDIO_CONFIG.socialLinks.tiktok,
  coreTechnology: STUDIO_CONFIG.aboutUs.coreTechnology,
  nextGenGaming: STUDIO_CONFIG.aboutUs.nextGenGaming,
  globalScalability: STUDIO_CONFIG.aboutUs.globalScalability,
};