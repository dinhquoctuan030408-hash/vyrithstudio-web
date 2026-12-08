export type ForumPostStatus = 'pending' | 'published' | 'rejected';
export type ForumSearchField = 'all' | 'title' | 'content' | 'tag' | 'author';

export interface ForumPostContent {
  title: string;
  body: string;
  images: string[];
  tags: string[];
}

export interface ForumPostRecord extends ForumPostContent {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  status: ForumPostStatus;
  createdAt: number;
  updatedAt: number;
  editedAt?: number;
  publishedAt?: number;
  pinned: boolean;
  pinnedAt?: number;
  moderationNote?: string;
  pendingRevision?: ForumPostContent & { requestedAt: number };
  showcaseProject?: { id: string; name: string; websiteUrl: string };
}

export interface ForumPostView extends ForumPostContent {
  id: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  status: ForumPostStatus;
  createdAt: number;
  updatedAt: number;
  editedAt?: number;
  publishedAt?: number;
  pinned: boolean;
  pendingEdit: boolean;
  showcaseProject?: { id: string; name: string; websiteUrl: string };
  moderationNote?: string;
  likeCount: number;
  likedByViewer: boolean;
  commentCount: number;
  reportCount?: number;
}

export interface ForumCommentRecord {
  id: string;
  postId: string;
  parentId?: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface ForumReactionView {
  emoji: string;
  count: number;
  reactedByViewer: boolean;
}

export interface ForumCommentView extends ForumCommentRecord {
  reactions: ForumReactionView[];
  replies: ForumCommentView[];
}

export interface ForumReport {
  reporterUid: string;
  reporterName: string;
  reason: 'spam' | 'harassment' | 'inappropriate' | 'misinformation' | 'other';
  details: string;
  createdAt: number;
}
