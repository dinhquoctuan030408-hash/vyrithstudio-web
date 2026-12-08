export interface CommunityShowcaseProject {
  id: string;
  ownerUid: string;
  ownerName: string;
  name: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  repositoryUrl: string;
  coverImageUrl: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export const MAX_SHOWCASE_PROJECTS = 12;
