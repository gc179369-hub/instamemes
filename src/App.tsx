import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddMediaModal } from './components/AddMediaModal';
import { CommentsDrawer } from './components/CommentsDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExploreGrid } from './components/ExploreGrid';
import { FloatingNav } from './components/FloatingNav';
import { ReelsFeed } from './components/ReelsFeed';
import { ShareModal } from './components/ShareModal';
import { DEFAULT_FOLDERS } from './constants/defaultFolders';
import { testFirestoreConnection } from './lib/firebase';
import {
  getDeviceLikedIds,
  subscribeCommentCounts,
  subscribeFolders,
  subscribeLikes,
  subscribeSingleVideos,
  toggleVideoLike,
} from './services/cloudStore';
import type {
  MemeFolder,
  MemeItem,
  MemesApiResponse,
  SingleVideoRecord,
  ViewMode,
} from './types/meme';

function getInitialDeepLinkMemeId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('meme');
  } catch {
    return null;
  }
}

export default function App() {
  const initialDeepLinkId = useMemo(() => getInitialDeepLinkMemeId(), []);
  const [activeView, setActiveView] = useState<ViewMode>(
    initialDeepLinkId ? 'reels' : 'grid'
  );
  const [selectedMemeId, setSelectedMemeId] = useState<string | null>(
    initialDeepLinkId
  );

  const [cloudFolders, setCloudFolders] = useState<MemeFolder[]>([]);
  const [singleVideos, setSingleVideos] = useState<SingleVideoRecord[]>([]);
  const [driveMemes, setDriveMemes] = useState<MemeItem[]>([]);
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [isLoadingFeed, setIsLoadingFeed] = useState<boolean>(true);

  const [likesMap, setLikesMap] = useState<Record<string, number>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getDeviceLikedIds());
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});

  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [commentsMeme, setCommentsMeme] = useState<MemeItem | null>(null);
  const [shareMeme, setShareMeme] = useState<MemeItem | null>(null);

  // Merge DEFAULT_FOLDERS + cloud folders (deduplicated by folderId)
  const allFolders = useMemo(() => {
    const map = new Map<string, MemeFolder>();
    for (const folder of DEFAULT_FOLDERS) {
      map.set(folder.folderId, folder);
    }
    for (const folder of cloudFolders) {
      map.set(folder.folderId, folder);
    }
    return Array.from(map.values());
  }, [cloudFolders]);

  // Verify Firestore connection on boot + subscribe to cloud collections
  useEffect(() => {
    void testFirestoreConnection();

    const unsubFolders = subscribeFolders(setCloudFolders);
    const unsubSingles = subscribeSingleVideos(setSingleVideos);
    const unsubLikes = subscribeLikes(setLikesMap);
    const unsubComments = subscribeCommentCounts(setCommentCounts);

    return () => {
      unsubFolders();
      unsubSingles();
      unsubLikes();
      unsubComments();
    };
  }, []);

  // Fetch Drive folder videos whenever folder list changes
  const folderIdsParam = useMemo(
    () => allFolders.map((f) => f.folderId).join(','),
    [allFolders]
  );

  const folderNameById = useMemo(() => {
    const map = new Map<string, string>();
    allFolders.forEach((f) => map.set(f.folderId, f.name));
    return map;
  }, [allFolders]);

  const fetchDriveMemes = useCallback(async () => {
    if (!folderIdsParam) return;
    setIsLoadingFeed(true);
    try {
      const response = await fetch(
        `/api/memes?folders=${encodeURIComponent(folderIdsParam)}`
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as MemesApiResponse;
      const mapped: MemeItem[] = (data.memes || []).map((item) => ({
        id: item.id,
        fileId: item.fileId,
        title: item.title,
        streamUrl: item.streamUrl,
        fallbackStreamUrl: item.fallbackStreamUrl,
        embedUrl: item.embedUrl,
        thumbnailUrl: item.thumbnailUrl,
        createdTime: item.createdTime,
        folderId: item.folderId,
        folderName: folderNameById.get(item.folderId) || 'Pasta Drive',
        sourceType: item.sourceType,
        durationMs: item.durationMs,
      }));
      setDriveMemes(mapped);
      setIsDemo(Boolean(data.isDemo));
    } catch (error) {
      console.error('Erro ao buscar /api/memes:', error);
    } finally {
      setIsLoadingFeed(false);
    }
  }, [folderIdsParam, folderNameById]);

  useEffect(() => {
    void fetchDriveMemes();
  }, [fetchDriveMemes]);

  // Unify Drive memes + Single videos, deduplicate by fileId, sort strictly newest-first
  const unifiedMemes = useMemo(() => {
    const map = new Map<string, MemeItem>();

    for (const item of driveMemes) {
      map.set(item.fileId, item);
    }

    for (const single of singleVideos) {
      const isDriveVideo =
        single.streamUrl.startsWith('/api/memes?stream=') ||
        single.streamUrl.includes('drive.google.com') ||
        single.streamUrl.includes('drive.usercontent.google.com');
      const resolvedStreamUrl = isDriveVideo
        ? `/api/memes?stream=${encodeURIComponent(single.fileId)}`
        : single.streamUrl;

      const singleMeme: MemeItem = {
        id: single.id,
        fileId: single.fileId,
        title: single.title,
        streamUrl: resolvedStreamUrl,
        fallbackStreamUrl: single.fallbackStreamUrl,
        thumbnailUrl: isDriveVideo
          ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(single.fileId)}&sz=w720`
          : null,
        createdTime: single.addedAt,
        folderId: 'single-videos',
        folderName: 'Vídeo Avulso',
        sourceType: 'single-video',
      };
      const existing = map.get(single.fileId);
      if (
        !existing ||
        new Date(singleMeme.createdTime).getTime() >=
          new Date(existing.createdTime).getTime()
      ) {
        map.set(single.fileId, singleMeme);
      }
    }

    return Array.from(map.values()).sort(
      (a, b) =>
        new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
    );
  }, [driveMemes, singleVideos]);

  const handleSelectMemeFromGrid = useCallback((memeId: string) => {
    setSelectedMemeId(memeId);
    setActiveView('reels');
    try {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('meme', memeId);
      window.history.replaceState({}, '', nextUrl.toString());
    } catch {
      // Ignore history errors
    }
  }, []);

  const handleChangeView = useCallback((view: ViewMode) => {
    setActiveView(view);
    if (view === 'grid') {
      try {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('meme');
        window.history.replaceState({}, '', nextUrl.toString());
      } catch {
        // Ignore
      }
    }
  }, []);

  const handleToggleLike = useCallback(
    async (videoId: string) => {
      const currentlyLiked = likedIds.has(videoId);
      // Optimistic local state update
      setLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) {
          next.delete(videoId);
        } else {
          next.add(videoId);
        }
        return next;
      });
      setLikesMap((prev) => ({
        ...prev,
        [videoId]: currentlyLiked
          ? Math.max(0, (prev[videoId] || 1) - 1)
          : (prev[videoId] || 0) + 1,
      }));

      try {
        await toggleVideoLike(videoId, currentlyLiked);
      } catch (error) {
        console.error('Erro ao curtir vídeo:', error);
      }
    },
    [likedIds]
  );

  const hasModalOpen = Boolean(isAddModalOpen || commentsMeme || shareMeme);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-black text-white">
        <FloatingNav
          activeView={activeView}
          onChangeView={handleChangeView}
          onOpenAddModal={() => setIsAddModalOpen(true)}
        />

        {activeView === 'grid' ? (
          <ExploreGrid
            memes={unifiedMemes}
            folders={allFolders}
            likesMap={likesMap}
            commentCounts={commentCounts}
            isLoading={isLoadingFeed}
            isDemo={isDemo}
            onSelectMeme={handleSelectMemeFromGrid}
            onOpenAddModal={() => setIsAddModalOpen(true)}
          />
        ) : (
          <ReelsFeed
            memes={unifiedMemes}
            initialMemeId={selectedMemeId}
            likesMap={likesMap}
            likedIds={likedIds}
            commentCounts={commentCounts}
            isMuted={isMuted}
            hasModalOpen={hasModalOpen}
            onToggleMute={() => setIsMuted((m) => !m)}
            onToggleLike={handleToggleLike}
            onOpenComments={(meme) => setCommentsMeme(meme)}
            onOpenShare={(meme) => setShareMeme(meme)}
            onBackToGrid={() => handleChangeView('grid')}
          />
        )}

        <AddMediaModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          onFolderAdded={() => {
            void fetchDriveMemes();
          }}
          onSingleVideoAdded={(fileId) => {
            setSelectedMemeId(fileId);
            setActiveView('reels');
          }}
        />

        <CommentsDrawer
          videoId={commentsMeme?.fileId || null}
          videoTitle={commentsMeme?.title || ''}
          onClose={() => setCommentsMeme(null)}
        />

        <ShareModal
          meme={shareMeme}
          onClose={() => setShareMeme(null)}
        />
      </div>
    </ErrorBoundary>
  );
}
