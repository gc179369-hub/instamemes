import { useMemo, useState } from 'react';
import {
  Film,
  Heart,
  MessageCircle,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { MemeFolder, MemeItem } from '../types/meme';

interface ExploreGridProps {
  memes: MemeItem[];
  folders: MemeFolder[];
  likesMap: Record<string, number>;
  commentCounts: Record<string, number>;
  isLoading: boolean;
  isDemo: boolean;
  onSelectMeme: (memeId: string) => void;
  onOpenAddModal: () => void;
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recente';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

interface MemeCardProps {
  meme: MemeItem;
  likeCount: number;
  commentCount: number;
  onSelect: () => void;
}

function MemeCard({ meme, likeCount, commentCount, onSelect }: MemeCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <button
      type="button"
      onClick={onSelect}
      className="tv-focus group relative aspect-[9/16] w-full overflow-hidden rounded-2xl bg-black border border-white/[0.1] text-left transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/25 focus-visible:scale-[1.03]"
    >
      {/* Thumbnail / Video Frame / Fallback — centered object-contain over Black Piano */}
      {meme.thumbnailUrl && !imgFailed ? (
        <div className="h-full w-full flex items-center justify-center bg-black">
          <img
            src={meme.thumbnailUrl}
            alt={meme.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      ) : (
        <div className="relative h-full w-full bg-black flex items-center justify-center">
          <video
            src={meme.streamUrl}
            muted
            playsInline
            preload="metadata"
            className="h-full w-full object-contain opacity-85"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="liquid-glass-subtle flex h-12 w-12 items-center justify-center rounded-full text-white/85">
              <Film className="h-5 w-5" />
            </div>
          </div>
        </div>
      )}

      {/* Play indicator on hover/focus */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200">
        <div className="liquid-glass flex h-14 w-14 items-center justify-center rounded-full text-white shadow-2xl">
          <Play className="h-6 w-6 fill-white translate-x-0.5" />
        </div>
      </div>

      {/* Measured contrast scrim */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />

      {/* Card footer */}
      <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 space-y-1.5">
        <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
          {meme.title}
        </h3>

        <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
          <span className="truncate">
            {meme.folderName} <span aria-hidden="true">·</span> {formatShortDate(meme.createdTime)}
          </span>

          <div className="flex items-center gap-2.5 shrink-0 tabular-nums text-zinc-300">
            <span className="inline-flex items-center gap-1">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              {likeCount}
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="w-3.5 h-3.5 text-zinc-400" />
              {commentCount}
            </span>
          </div>
        </div>
      </div>
    </button>
  );
}

export function ExploreGrid({
  memes,
  folders,
  likesMap,
  commentCounts,
  isLoading,
  isDemo,
  onSelectMeme,
  onOpenAddModal,
}: ExploreGridProps) {
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const hasSingleVideos = useMemo(
    () => memes.some((m) => m.sourceType === 'single-video'),
    [memes]
  );

  const filteredMemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memes.filter((meme) => {
      const matchesSource =
        selectedFolder === 'all'
          ? true
          : selectedFolder === 'single-videos'
            ? meme.sourceType === 'single-video'
            : meme.folderId === selectedFolder;
      const matchesQuery =
        !q ||
        meme.title.toLowerCase().includes(q) ||
        meme.folderName.toLowerCase().includes(q);
      return matchesSource && matchesQuery;
    });
  }, [memes, selectedFolder, searchQuery]);

  return (
    <main className="min-h-screen bg-black text-white pt-24 pb-16 px-4 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-7xl space-y-6 sm:space-y-8">
        {/* Editorial Heading + Filter & Search Row */}
        <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5">
            <h1
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Explorar Memes
            </h1>
            <p className="text-sm text-zinc-400 tabular-nums">
              {filteredMemes.length} {filteredMemes.length === 1 ? 'vídeo' : 'vídeos'}
              <span aria-hidden="true"> · </span>
              Mais recentes primeiro
              {isDemo && (
                <>
                  <span aria-hidden="true"> · </span>
                  Modo demonstração (configure GOOGLE_DRIVE_API_KEY para listar sua pasta)
                </>
              )}
            </p>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar meme por nome..."
              aria-label="Buscar meme por nome"
              className="tv-focus w-full min-h-[44px] rounded-xl liquid-glass-subtle pl-10 pr-10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca"
                className="tv-focus absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </section>

        {/* Source / Folder Filter Tabs */}
        <section
          aria-label="Filtrar por pasta ou fonte"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          <button
            type="button"
            onClick={() => setSelectedFolder('all')}
            className={`tv-focus rounded-xl px-4 min-h-[40px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedFolder === 'all'
                ? 'bg-white text-black font-semibold'
                : 'liquid-glass-subtle text-zinc-300 hover:text-white hover:bg-white/[0.1]'
            }`}
          >
            Todas as fontes
          </button>

          {folders.map((folder) => (
            <button
              key={folder.folderId}
              type="button"
              onClick={() => setSelectedFolder(folder.folderId)}
              className={`tv-focus rounded-xl px-4 min-h-[40px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedFolder === folder.folderId
                  ? 'bg-white text-black font-semibold'
                  : 'liquid-glass-subtle text-zinc-300 hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              {folder.name}
            </button>
          ))}

          {hasSingleVideos && (
            <button
              type="button"
              onClick={() => setSelectedFolder('single-videos')}
              className={`tv-focus rounded-xl px-4 min-h-[40px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedFolder === 'single-videos'
                  ? 'bg-white text-black font-semibold'
                  : 'liquid-glass-subtle text-zinc-300 hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              Vídeos Avulsos
            </button>
          )}
        </section>

        {/* Loading Skeletons */}
        {isLoading && memes.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[9/16] rounded-2xl bg-zinc-900/70 border border-white/[0.08] animate-pulse"
              />
            ))}
          </div>
        ) : filteredMemes.length === 0 ? (
          /* Empty State */
          <div className="liquid-glass rounded-3xl p-10 sm:p-14 text-center space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Nenhum meme encontrado
            </h2>
            <p className="text-sm text-zinc-400 max-w-md mx-auto">
              Ajuste o filtro ou adicione uma nova pasta do Google Drive ou vídeo MP4 avulso ao feed.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {(searchQuery || selectedFolder !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedFolder('all');
                  }}
                  className="tv-focus liquid-glass-button rounded-xl px-4 min-h-[44px] text-sm font-medium text-white whitespace-nowrap"
                >
                  Limpar filtros
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAddModal}
                className="tv-focus inline-flex items-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-400 px-5 min-h-[44px] text-sm font-semibold text-white whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Adicionar mídia
              </button>
            </div>
          </div>
        ) : (
          /* Responsive 9:16 Video Grid */
          <section
            aria-label="Grade de memes"
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5"
          >
            {filteredMemes.map((meme) => (
              <MemeCard
                key={meme.fileId}
                meme={meme}
                likeCount={likesMap[meme.fileId] || 0}
                commentCount={commentCounts[meme.fileId] || 0}
                onSelect={() => onSelectMeme(meme.fileId)}
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
