export type ViewMode = 'grid' | 'reels';

export type StorageProviderMode = 'firebase' | 'local';

export interface MemeFolder {
  id: string;
  folderId: string;
  name: string;
  addedAt: string;
  isDefault?: boolean;
}

export interface SingleVideoRecord {
  id: string;
  fileId: string;
  title: string;
  streamUrl: string;
  fallbackStreamUrl?: string;
  embedUrl?: string;
  addedAt: string;
}

export interface MemeItem {
  id: string;
  fileId: string;
  title: string;
  streamUrl: string;
  fallbackStreamUrl?: string;
  embedUrl?: string;
  thumbnailUrl: string | null;
  createdTime: string;
  folderId: string;
  folderName: string;
  sourceType: 'drive-folder' | 'single-video' | 'demo';
  durationMs?: number;
}

export interface CommentItem {
  id: string;
  videoId: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface MemesApiResponse {
  memes: Array<{
    id: string;
    fileId: string;
    title: string;
    mimeType: string;
    createdTime: string;
    thumbnailUrl: string | null;
    streamUrl: string;
    fallbackStreamUrl: string;
    embedUrl: string;
    folderId: string;
    sourceType: 'drive-folder' | 'demo';
    durationMs?: number;
  }>;
  folderIds: string[];
  hasApiKey: boolean;
  isDemo: boolean;
  errors?: string[];
}
