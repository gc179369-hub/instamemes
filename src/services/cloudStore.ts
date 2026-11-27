import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';
import type {
  CommentItem,
  MemeFolder,
  SingleVideoRecord,
  StorageProviderMode,
} from '../types/meme';

const LS_KEYS = {
  folders: 'instamemes:v1:folders',
  singleVideos: 'instamemes:v1:single_videos',
  likes: 'instamemes:v1:likes',
  likedDevice: 'instamemes:v1:liked_device_ids',
  comments: 'instamemes:v1:comments',
  nickname: 'instamemes:v1:nickname',
  muted: 'instamemes:v1:muted',
};

const LOCAL_EVENT_NAME = 'instamemes:local-store-updated';

function emitLocalUpdate() {
  window.dispatchEvent(new CustomEvent(LOCAL_EVENT_NAME));
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    emitLocalUpdate();
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds: number }).seconds);
    return new Date(secs * 1000).toISOString();
  }
  return new Date().toISOString();
}

export function getStorageMode(): StorageProviderMode {
  return isFirebaseConfigured ? 'firebase' : 'local';
}

export function getSavedNickname(): string {
  try {
    return window.localStorage.getItem(LS_KEYS.nickname) || '';
  } catch {
    return '';
  }
}

export function saveNickname(name: string): void {
  try {
    window.localStorage.setItem(LS_KEYS.nickname, name.slice(0, 40));
  } catch {
    // Ignore
  }
}

export function getDeviceLikedIds(): Set<string> {
  const arr = readLocalJson<string[]>(LS_KEYS.likedDevice, []);
  return new Set(Array.isArray(arr) ? arr : []);
}

function setDeviceLiked(videoId: string, liked: boolean): Set<string> {
  const current = getDeviceLikedIds();
  if (liked) {
    current.add(videoId);
  } else {
    current.delete(videoId);
  }
  writeLocalJson(LS_KEYS.likedDevice, Array.from(current));
  return current;
}

export function subscribeFolders(callback: (folders: MemeFolder[]) => void): () => void {
  if (!db) {
    const emit = () => {
      const list = readLocalJson<MemeFolder[]>(LS_KEYS.folders, []);
      callback(
        [...list].sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
      );
    };
    emit();
    window.addEventListener(LOCAL_EVENT_NAME, emit);
    window.addEventListener('storage', emit);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, emit);
      window.removeEventListener('storage', emit);
    };
  }

  const foldersQuery = query(collection(db, 'folders'), limit(200));
  return onSnapshot(
    foldersQuery,
    (snapshot) => {
      const list: MemeFolder[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          folderId: String(data.folderId || d.id),
          name: String(data.name || 'Pasta Drive'),
          addedAt: toIsoString(data.addedAt),
        };
      });
      list.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
      callback(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'folders');
    }
  );
}

export async function addCloudFolder(folderId: string, name: string): Promise<void> {
  const cleanId = folderId.trim();
  const cleanName = (name.trim() || `Pasta ${cleanId.slice(0, 6)}`).slice(0, 80);
  const docId = cleanId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

  if (!db) {
    const existing = readLocalJson<MemeFolder[]>(LS_KEYS.folders, []);
    if (existing.some((f) => f.folderId === cleanId)) return;
    const next: MemeFolder[] = [
      {
        id: docId,
        folderId: cleanId,
        name: cleanName,
        addedAt: new Date().toISOString(),
      },
      ...existing,
    ];
    writeLocalJson(LS_KEYS.folders, next);
    return;
  }

  try {
    await setDoc(doc(db, 'folders', docId), {
      folderId: cleanId,
      name: cleanName,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `folders/${docId}`);
  }
}

export function subscribeSingleVideos(
  callback: (videos: SingleVideoRecord[]) => void
): () => void {
  if (!db) {
    const emit = () => {
      const list = readLocalJson<SingleVideoRecord[]>(LS_KEYS.singleVideos, []);
      callback(
        [...list].sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime())
      );
    };
    emit();
    window.addEventListener(LOCAL_EVENT_NAME, emit);
    window.addEventListener('storage', emit);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, emit);
      window.removeEventListener('storage', emit);
    };
  }

  const videosQuery = query(collection(db, 'single_videos'), limit(200));
  return onSnapshot(
    videosQuery,
    (snapshot) => {
      const list: SingleVideoRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const fileId = String(data.fileId || d.id);
        const rawUrl = String(data.streamUrl || '');
        const isDrive =
          rawUrl.includes('drive.google.com') ||
          rawUrl.includes('drive.usercontent.google.com');
        return {
          id: d.id,
          fileId,
          title: String(data.title || 'Vídeo Avulso'),
          streamUrl: isDrive
            ? `/api/memes?stream=${encodeURIComponent(fileId)}`
            : rawUrl,
          fallbackStreamUrl: isDrive
            ? `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`
            : undefined,
          addedAt: toIsoString(data.addedAt),
        };
      });
      list.sort((a, b) => new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime());
      callback(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'single_videos');
    }
  );
}

export async function addCloudSingleVideo(payload: {
  fileId: string;
  title: string;
  streamUrl: string;
  fallbackStreamUrl?: string;
  embedUrl?: string;
}): Promise<void> {
  const safeDocId = payload.fileId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const safeTitle = payload.title.trim().slice(0, 120) || 'Vídeo Avulso';

  if (!db) {
    const existing = readLocalJson<SingleVideoRecord[]>(LS_KEYS.singleVideos, []);
    const filtered = existing.filter((v) => v.fileId !== payload.fileId);
    const next: SingleVideoRecord[] = [
      {
        id: safeDocId,
        fileId: payload.fileId,
        title: safeTitle,
        streamUrl: payload.streamUrl,
        fallbackStreamUrl: payload.fallbackStreamUrl,
        embedUrl: payload.embedUrl,
        addedAt: new Date().toISOString(),
      },
      ...filtered,
    ];
    writeLocalJson(LS_KEYS.singleVideos, next);
    return;
  }

  try {
    await setDoc(doc(db, 'single_videos', safeDocId), {
      fileId: safeDocId,
      title: safeTitle,
      streamUrl: payload.streamUrl.slice(0, 1024),
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `single_videos/${safeDocId}`);
  }
}

export function subscribeLikes(callback: (likesMap: Record<string, number>) => void): () => void {
  if (!db) {
    const emit = () => {
      callback(readLocalJson<Record<string, number>>(LS_KEYS.likes, {}));
    };
    emit();
    window.addEventListener(LOCAL_EVENT_NAME, emit);
    window.addEventListener('storage', emit);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, emit);
      window.removeEventListener('storage', emit);
    };
  }

  const likesQuery = query(collection(db, 'likes'), limit(500));
  return onSnapshot(
    likesQuery,
    (snapshot) => {
      const map: Record<string, number> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const vid = String(data.videoId || d.id);
        map[vid] = typeof data.count === 'number' ? data.count : 0;
      });
      callback(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'likes');
    }
  );
}

export async function toggleVideoLike(videoId: string, currentlyLiked: boolean): Promise<boolean> {
  const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const nextLiked = !currentlyLiked;
  setDeviceLiked(videoId, nextLiked);

  if (!db) {
    const map = readLocalJson<Record<string, number>>(LS_KEYS.likes, {});
    const currentCount = map[safeId] || 0;
    map[safeId] = nextLiked ? currentCount + 1 : Math.max(0, currentCount - 1);
    writeLocalJson(LS_KEYS.likes, map);
    return nextLiked;
  }

  const likeRef = doc(db, 'likes', safeId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(likeRef);
      if (!snap.exists()) {
        if (nextLiked) {
          tx.set(likeRef, { videoId: safeId, count: 1 });
        }
        return;
      }
      const existingCount = Number(snap.data()?.count || 0);
      const nextCount = nextLiked ? existingCount + 1 : Math.max(0, existingCount - 1);
      tx.update(likeRef, { count: nextCount });
    });
    return nextLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `likes/${safeId}`);
  }
}

export function subscribeComments(
  videoId: string,
  callback: (comments: CommentItem[]) => void
): () => void {
  const safeVideoId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);

  if (!db) {
    const emit = () => {
      const all = readLocalJson<CommentItem[]>(LS_KEYS.comments, []);
      const filtered = all
        .filter((c) => c.videoId === safeVideoId || c.videoId === videoId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(filtered);
    };
    emit();
    window.addEventListener(LOCAL_EVENT_NAME, emit);
    window.addEventListener('storage', emit);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, emit);
      window.removeEventListener('storage', emit);
    };
  }

  const commentsQuery = query(
    collection(db, 'comments'),
    where('videoId', '==', safeVideoId),
    limit(200)
  );

  return onSnapshot(
    commentsQuery,
    (snapshot) => {
      const items: CommentItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          videoId: String(data.videoId || safeVideoId),
          author: String(data.author || 'Anônimo'),
          text: String(data.text || ''),
          createdAt: toIsoString(data.createdAt),
        };
      });
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, `comments?videoId=${safeVideoId}`);
    }
  );
}

export function subscribeCommentCounts(
  callback: (counts: Record<string, number>) => void
): () => void {
  if (!db) {
    const emit = () => {
      const all = readLocalJson<CommentItem[]>(LS_KEYS.comments, []);
      const counts: Record<string, number> = {};
      all.forEach((c) => {
        counts[c.videoId] = (counts[c.videoId] || 0) + 1;
      });
      callback(counts);
    };
    emit();
    window.addEventListener(LOCAL_EVENT_NAME, emit);
    window.addEventListener('storage', emit);
    return () => {
      window.removeEventListener(LOCAL_EVENT_NAME, emit);
      window.removeEventListener('storage', emit);
    };
  }

  const allCommentsQuery = query(collection(db, 'comments'), limit(200));
  return onSnapshot(
    allCommentsQuery,
    (snapshot) => {
      const counts: Record<string, number> = {};
      snapshot.docs.forEach((d) => {
        const vid = String(d.data().videoId || '');
        if (vid) counts[vid] = (counts[vid] || 0) + 1;
      });
      callback(counts);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'comments');
    }
  );
}

export async function addCloudComment(
  videoId: string,
  author: string,
  text: string
): Promise<void> {
  const safeVideoId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const cleanAuthor = (author.trim() || 'Anônimo').slice(0, 40);
  const cleanText = text.trim().slice(0, 500);
  if (!cleanText) return;

  if (author.trim()) {
    saveNickname(cleanAuthor);
  }

  const commentId = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  if (!db) {
    const all = readLocalJson<CommentItem[]>(LS_KEYS.comments, []);
    const next: CommentItem[] = [
      {
        id: commentId,
        videoId: safeVideoId,
        author: cleanAuthor,
        text: cleanText,
        createdAt: new Date().toISOString(),
      },
      ...all,
    ];
    writeLocalJson(LS_KEYS.comments, next);
    return;
  }

  try {
    await setDoc(doc(db, 'comments', commentId), {
      videoId: safeVideoId,
      author: cleanAuthor,
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comments/${commentId}`);
  }
}
