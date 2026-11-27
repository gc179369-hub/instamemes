import type { MemeFolder } from '../types/meme';

export const DEFAULT_FOLDERS: MemeFolder[] = [
  {
    id: 'default-main-memes',
    folderId: '1QqaZRC7nEh1b55xrAG7MgzsT0SJoWyjO',
    name: 'Pasta Principal',
    addedAt: '2025-01-01T00:00:00.000Z',
    isDefault: true,
  },
];

const DRIVE_FOLDER_REGEX = /\/folders\/([a-zA-Z0-9_-]{10,128})/;
const DRIVE_ID_QUERY_REGEX = /[?&]id=([a-zA-Z0-9_-]{10,128})/;
const DRIVE_FILE_REGEX = /\/file\/d\/([a-zA-Z0-9_-]{10,128})/;
const RAW_DRIVE_ID_REGEX = /^[a-zA-Z0-9_-]{15,128}$/;

export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const folderMatch = trimmed.match(DRIVE_FOLDER_REGEX);
  if (folderMatch?.[1]) return folderMatch[1];

  const queryMatch = trimmed.match(DRIVE_ID_QUERY_REGEX);
  if (queryMatch?.[1]) return queryMatch[1];

  if (RAW_DRIVE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function extractDriveFileId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const fileMatch = trimmed.match(DRIVE_FILE_REGEX);
  if (fileMatch?.[1]) return fileMatch[1];

  const queryMatch = trimmed.match(DRIVE_ID_QUERY_REGEX);
  if (queryMatch?.[1]) return queryMatch[1];

  if (RAW_DRIVE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function buildSingleVideoPayload(rawInput: string, customTitle?: string): {
  fileId: string;
  title: string;
  streamUrl: string;
  fallbackStreamUrl?: string;
  embedUrl?: string;
} | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const driveFileId = extractDriveFileId(trimmed);
  if (driveFileId) {
    const cleanTitle = customTitle?.trim() || `Meme ${driveFileId.slice(0, 6)}`;
    return {
      fileId: driveFileId,
      title: cleanTitle.slice(0, 120),
      streamUrl: `https://drive.usercontent.google.com/download?id=${encodeURIComponent(driveFileId)}&export=download&confirm=t`,
      fallbackStreamUrl: `https://drive.google.com/uc?export=download&id=${encodeURIComponent(driveFileId)}`,
      embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(driveFileId)}/preview`,
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;

    const hashSource = `${parsed.hostname}${parsed.pathname}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    const safeId = `mp4-${hashSource.replace(/-+/g, '-').slice(0, 48)}-${Math.abs(simpleHash(trimmed)).toString(36)}`.slice(0, 120);
    const filenameFromUrl = decodeURIComponent(parsed.pathname.split('/').pop() || '')
      .replace(/\.(mp4|mov|webm|m4v)$/i, '')
      .replace(/[_-]+/g, ' ')
      .trim();

    return {
      fileId: safeId,
      title: (customTitle?.trim() || filenameFromUrl || 'Vídeo MP4').slice(0, 120),
      streamUrl: parsed.toString(),
    };
  } catch {
    return null;
  }
}

function simpleHash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h;
}
