import type { VercelRequest, VercelResponse } from '@vercel/node';

export interface DriveMemeResponseItem {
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
}

interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  createdTime?: string;
  thumbnailLink?: string;
  videoMediaMetadata?: {
    width?: number;
    height?: number;
    durationMillis?: string;
  };
}

const DEFAULT_FOLDER_ID = '1QqaZRC7nEh1b55xrAG7MgzsT0SJoWyjO';
const VALID_ID_RE = /^[a-zA-Z0-9_-]{5,128}$/;
// Keep each Range chunk <= 2.5 MB so Vercel Serverless Functions stay safely under the 4.5 MB response cap
const MAX_STREAM_CHUNK_BYTES = 2_500_000;

function cleanVideoTitle(rawName: string): string {
  return (
    rawName
      .replace(/\.(mp4|mov|webm|m4v|mkv)$/i, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Meme sem título'
  );
}

function buildDriveUrls(fileId: string) {
  const encoded = encodeURIComponent(fileId);
  return {
    streamUrl: `/api/memes?stream=${encoded}`,
    fallbackStreamUrl: `https://drive.usercontent.google.com/download?id=${encoded}&export=download&confirm=t`,
    embedUrl: '',
  };
}

function getDemoMemes(folderId: string): DriveMemeResponseItem[] {
  const now = Date.now();
  return [
    {
      id: 'demo-cat-dj-01',
      fileId: 'demo-cat-dj-01',
      title: 'Quando o DJ coloca o remix proibidão às 3h da manhã',
      mimeType: 'video/mp4',
      createdTime: new Date(now - 1000 * 60 * 15).toISOString(),
      thumbnailUrl: '/src/assets/images/meme_cover_cat_dj_1795769006336.jpg',
      streamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      fallbackStreamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
      embedUrl: '',
      folderId,
      sourceType: 'demo',
    },
    {
      id: 'demo-late-code-02',
      fileId: 'demo-late-code-02',
      title: 'Deploy na sexta-feira 18h dizendo "é só uma linha"',
      mimeType: 'video/mp4',
      createdTime: new Date(now - 1000 * 60 * 60 * 3).toISOString(),
      thumbnailUrl: '/src/assets/images/meme_cover_late_night_code_1795769006392.jpg',
      streamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
      fallbackStreamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      embedUrl: '',
      folderId,
      sourceType: 'demo',
    },
    {
      id: 'demo-shiba-cool-03',
      fileId: 'demo-shiba-cool-03',
      title: 'Entrando na call de câmera desligada depois de acordar',
      mimeType: 'video/mp4',
      createdTime: new Date(now - 1000 * 60 * 60 * 14).toISOString(),
      thumbnailUrl: '/src/assets/images/meme_cover_dog_sunglasses_1795769006495.jpg',
      streamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
      fallbackStreamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
      embedUrl: '',
      folderId,
      sourceType: 'demo',
    },
    {
      id: 'demo-arcade-clutch-04',
      fileId: 'demo-arcade-clutch-04',
      title: 'Tentando passar da fase no controle com pilha fraca',
      mimeType: 'video/mp4',
      createdTime: new Date(now - 1000 * 60 * 60 * 28).toISOString(),
      thumbnailUrl: '/src/assets/images/meme_cover_arcade_neon_1795769007204.jpg',
      streamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoy.mp4',
      fallbackStreamUrl:
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
      embedUrl: '',
      folderId,
      sourceType: 'demo',
    },
  ];
}

function clampRangeHeader(rawRange: string | undefined): string {
  if (!rawRange) {
    return `bytes=0-${MAX_STREAM_CHUNK_BYTES - 1}`;
  }
  const match = rawRange.match(/bytes=(\d+)-(\d*)/i);
  if (!match) {
    return `bytes=0-${MAX_STREAM_CHUNK_BYTES - 1}`;
  }
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : start + MAX_STREAM_CHUNK_BYTES - 1;
  const maxEnd = start + MAX_STREAM_CHUNK_BYTES - 1;
  const end = Math.min(requestedEnd, maxEnd);
  return `bytes=${start}-${Math.max(start, end)}`;
}

async function handleStreamProxy(
  fileId: string,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!VALID_ID_RE.test(fileId)) {
    return res.status(400).json({ error: 'Invalid fileId' });
  }

  const rawRange =
    typeof req.headers?.range === 'string' ? req.headers.range : undefined;
  const rangeHeader = clampRangeHeader(rawRange);
  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || '';

  const candidateUrls = [
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`,
    ...(apiKey
      ? [
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media&key=${encodeURIComponent(apiKey)}`,
        ]
      : []),
  ];

  for (const upstreamUrl of candidateUrls) {
    try {
      const upstream = await fetch(upstreamUrl, {
        headers: {
          Range: rangeHeader,
          'User-Agent': 'Mozilla/5.0 (compatible; InstaMemes/1.0)',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });

      const contentType = upstream.headers.get('content-type') || '';
      if (!upstream.ok || contentType.includes('text/html')) {
        continue;
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      const status = upstream.status === 206 ? 206 : 200;

      res.setHeader(
        'Content-Type',
        contentType.startsWith('video/') ? contentType : 'video/mp4'
      );
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('Content-Length', String(buffer.byteLength));

      const contentRange = upstream.headers.get('content-range');
      if (contentRange) {
        res.setHeader('Content-Range', contentRange);
      }

      return res.status(status).send(buffer);
    } catch {
      // Try next upstream URL
    }
  }

  return res.status(502).json({ error: 'Unable to stream video from Google Drive' });
}

async function fetchDriveFolderWithApiKey(
  folderId: string,
  apiKey: string
): Promise<DriveMemeResponseItem[]> {
  const query = `'${folderId}' in parents and trashed = false and (mimeType contains 'video/' or name contains '.mp4' or name contains '.mov' or name contains '.webm')`;
  const params = new URLSearchParams({
    q: query,
    orderBy: 'createdTime desc',
    fields: 'files(id,name,mimeType,createdTime,thumbnailLink,videoMediaMetadata)',
    pageSize: '100',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
    key: apiKey,
  });

  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Drive API error (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { files?: DriveApiFile[] };
  const files = Array.isArray(data.files) ? data.files : [];

  return files.map((file) => {
    const urls = buildDriveUrls(file.id);
    const highResThumb = file.thumbnailLink
      ? file.thumbnailLink.replace(/=s\d+$/, '=s720')
      : `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w720`;

    return {
      id: file.id,
      fileId: file.id,
      title: cleanVideoTitle(file.name),
      mimeType: file.mimeType || 'video/mp4',
      createdTime: file.createdTime || new Date().toISOString(),
      thumbnailUrl: highResThumb,
      ...urls,
      folderId,
      sourceType: 'drive-folder',
      durationMs: file.videoMediaMetadata?.durationMillis
        ? Number(file.videoMediaMetadata.durationMillis)
        : undefined,
    };
  });
}

async function fetchPublicFolderFallback(
  folderId: string
): Promise<DriveMemeResponseItem[]> {
  try {
    const response = await fetch(
      `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; InstaMemes/1.0)',
        },
        signal: AbortSignal.timeout(3000),
      }
    );

    if (!response.ok) return [];
    const html = await response.text();
    const items: DriveMemeResponseItem[] = [];
    const entryRegex =
      /id="entry-([a-zA-Z0-9_-]{10,})"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
    let match: RegExpExecArray | null;
    let index = 0;

    while ((match = entryRegex.exec(html)) !== null) {
      const fileId = match[1];
      const rawTitle = match[2].trim();
      if (!/\.(mp4|mov|webm|m4v)$/i.test(rawTitle)) continue;

      const urls = buildDriveUrls(fileId);
      items.push({
        id: fileId,
        fileId,
        title: cleanVideoTitle(rawTitle),
        mimeType: 'video/mp4',
        createdTime: new Date(Date.now() - index * 60_000).toISOString(),
        thumbnailUrl: `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w720`,
        ...urls,
        folderId,
        sourceType: 'drive-folder',
      });
      index += 1;
    }

    return items;
  } catch {
    return [];
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Stream video bytes directly so the browser <video> tag plays natively without Google Drive's UI
  const streamFileId =
    typeof req.query?.stream === 'string' ? req.query.stream.trim() : '';
  if (streamFileId) {
    return handleStreamProxy(streamFileId, req, res);
  }

  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');

  const rawFolders =
    typeof req.query?.folders === 'string'
      ? req.query.folders
      : typeof req.query?.folderId === 'string'
        ? req.query.folderId
        : DEFAULT_FOLDER_ID;

  const folderIds = Array.from(
    new Set(
      rawFolders
        .split(',')
        .map((id) => id.trim())
        .filter((id) => VALID_ID_RE.test(id))
    )
  ).slice(0, 20);

  if (folderIds.length === 0) {
    folderIds.push(DEFAULT_FOLDER_ID);
  }

  const apiKey = process.env.GOOGLE_DRIVE_API_KEY?.trim() || '';
  const allMemes: DriveMemeResponseItem[] = [];
  const errors: string[] = [];

  if (apiKey) {
    const results = await Promise.allSettled(
      folderIds.map((folderId) => fetchDriveFolderWithApiKey(folderId, apiKey))
    );

    results.forEach((result, idx) => {
      if (result.status === 'fulfilled') {
        allMemes.push(...result.value);
      } else {
        errors.push(
          `Folder ${folderIds[idx]}: ${result.reason instanceof Error ? result.reason.message : 'Failed'}`
        );
      }
    });
  } else {
    const publicResults = await Promise.allSettled(
      folderIds.map((folderId) => fetchPublicFolderFallback(folderId))
    );
    publicResults.forEach((result) => {
      if (result.status === 'fulfilled') {
        allMemes.push(...result.value);
      }
    });
  }

  // Deduplicate by fileId and sort strictly newest-first
  const dedupedMap = new Map<string, DriveMemeResponseItem>();
  for (const meme of allMemes) {
    const existing = dedupedMap.get(meme.fileId);
    if (
      !existing ||
      new Date(meme.createdTime).getTime() > new Date(existing.createdTime).getTime()
    ) {
      dedupedMap.set(meme.fileId, meme);
    }
  }

  let memes = Array.from(dedupedMap.values()).sort(
    (a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
  );

  let isDemo = false;
  if (memes.length === 0 && !apiKey) {
    memes = getDemoMemes(folderIds[0]);
    isDemo = true;
  }

  return res.status(200).json({
    memes,
    folderIds,
    hasApiKey: Boolean(apiKey),
    isDemo,
    errors: errors.length > 0 ? errors : undefined,
  });
}
