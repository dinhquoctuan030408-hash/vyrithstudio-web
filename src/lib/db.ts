import 'server-only';
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';

const redisConfigurations = [
  { url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN },
  { url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN },
];
const redisConfiguration = redisConfigurations.find(({ url, token }) => url && token);
const partialRedisConfiguration = redisConfigurations.some(({ url, token }) => Boolean(url) !== Boolean(token));

if (!redisConfiguration && partialRedisConfiguration) {
  console.error('Redis configuration is incomplete; provide both a REST URL and token.');
}

export const redis = redisConfiguration
  ? new Redis({ url: redisConfiguration.url!, token: redisConfiguration.token! })
  : null;

const hashKeyPart = (value: string) => createHash('sha256').update(value).digest('hex');

export const DB_KEYS = {
  user: (normalizedEmail: string) => `user:${normalizedEmail}`,
  founderPassword: 'founder_password',
  founderPasswordConfigFingerprint: 'founder_password_config_fingerprint',
  founderAvatar: 'founder_avatar',
  founderProfile: 'founder_profile',
  adminPassword: 'admin_password',
  adminPasswordConfigFingerprint: 'admin_password_config_fingerprint',
  adminProfile: 'admin_profile',
  passwordResetToken: (tokenHash: string) => `password-reset:${tokenHash}`,
  communityDirectory: 'community:user-directory',
  communityDirectoryReady: 'community:user-directory:ready',
  communityDirectoryLock: 'community:user-directory:lock',
  profileId: (uid: string) => `community:profile-id:${hashKeyPart(uid.trim().toLowerCase())}`,
  following: (uid: string) => `community:following:${hashKeyPart(uid.trim().toLowerCase())}`,
  followers: (uid: string) => `community:followers:${hashKeyPart(uid.trim().toLowerCase())}`,
  blocked: (uid: string) => `community:blocked:${hashKeyPart(uid.trim().toLowerCase())}`,
  blockedBy: (uid: string) => `community:blocked-by:${hashKeyPart(uid.trim().toLowerCase())}`,
  likedProfiles: (uid: string) => `community:liked-profiles:${hashKeyPart(uid.trim().toLowerCase())}`,
  profileLikes: (uid: string) => `community:profile-likes:${hashKeyPart(uid.trim().toLowerCase())}`,
  notifications: (uid: string) => `community:notifications:${hashKeyPart(uid.trim().toLowerCase())}`,
  notificationsReadAt: (uid: string) => `community:notifications-read-at:${hashKeyPart(uid.trim().toLowerCase())}`,
  forumPublished: 'community:forum:published',
  forumPending: 'community:forum:pending',
  forumReported: 'community:forum:reported',
  forumPost: (postId: string) => `community:forum:post:${postId}`,
  forumPostImage: (postId: string, assetId: string) => `community:forum:post-image:${postId}:${assetId}`,
  forumAuthorPosts: (uid: string) => `community:forum:author:${hashKeyPart(uid.trim().toLowerCase())}`,
  forumPostLikes: (postId: string) => `community:forum:post-likes:${postId}`,
  forumPostComments: (postId: string) => `community:forum:post-comments:${postId}`,
  forumPostCommentCount: (postId: string) => `community:forum:post-comment-count:${postId}`,
  forumPostReporters: (postId: string) => `community:forum:post-reporters:${postId}`,
  forumPostReports: (postId: string) => `community:forum:post-reports:${postId}`,
  forumComment: (commentId: string) => `community:forum:comment:${commentId}`,
  forumCommentReplies: (commentId: string) => `community:forum:comment-replies:${commentId}`,
  forumCommentReactions: (commentId: string) => `community:forum:comment-reactions:${commentId}`,
  communityShowcaseProjects: (uid: string) => `community:showcase:owner:${hashKeyPart(uid.trim().toLowerCase())}`,
  communityShowcaseProject: (projectId: string) => `community:showcase:project:${projectId}`,
  communityShowcaseAll: 'community:showcase:all',
  session: (token: string) => `session:${hashKeyPart(token)}`,
  emailOtp: (purpose: string, normalizedEmail: string) => `email-otp:${purpose}:${hashKeyPart(normalizedEmail)}`,
  rateLimit: (scope: string, value: string) => `rate-limit:${scope}:${hashKeyPart(value)}`,
  projects: 'vyrith_cloud_projects_v2',
  apps: 'vyrith_cloud_apps_v2',
  appFeedback: (appId: string) => `vyrith:app-feedback:${hashKeyPart(appId.trim().toLowerCase())}`,
  studioImage: (assetId: string) => `vyrith:studio:image:${assetId}`,
  dashboard: 'vyrith_dashboard_content_v1',
  metaTimestamps: 'vyrith_meta_timestamps_v2',
  legacyMetaTimestamps: 'vyrith_meta_timestamps',
  aboutUs: 'vyrith_about_us_v1',
  feedbackThreads: 'vyrith_feedback_threads_v3',
  legacyFeedbackThreads: 'vyrith_cloud_feedbacks_v2',
  feedbackMigrationReady: 'vyrith_feedback_migration_v1:ready',
  feedbackMigrationLock: 'vyrith_feedback_migration_v1:lock',
} as const;
