import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { MemeItem } from '../types/meme';

interface ReelsFeedProps {
  memes: MemeItem[];
  initialMemeId: string | null;
  likesMap: Record<string, number>;
  likedIds: Set<string>;
  commentCounts: Record<string, number>;
  isMuted: boolean;
  hasModalOpen: boolean;
  onToggleMute: () => void;
  onToggleLike: (videoId: string) => void;
  onOpenComments: (meme: MemeItem) => void;
  onOpenShare: (meme: MemeItem) => void;
  onBackToGrid: () => void;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDateLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recente';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

interface ReelSlideProps {
  meme: MemeItem;
  isActive: boolean;
  shouldPreload: boolean;
  isMuted: boolean;
  isLiked: boolean;
  likeCount: number;
  commentCount: number;
  canGoPrev: boolean;
  canGoNext: boolean;
  onToggleMute: () => void;
  onAutoplayMutedFallback: () => void;
  onToggleLike: () => void;
  onOpenComments: () => void;
  onOpenShare: () => void;
  onGoPrev: () => void;
  onGoNext: () => void;
  onBackToGrid: () => void;
}

function ReelSlide({
  meme,
  isActive,
  shouldPreload,
  isMuted,
  isLiked,
  likeCount,
  commentCount,
  canGoPrev,
  canGoNext,
  onToggleMute,
  onAutoplayMutedFallback,
  onToggleLike,
  onOpenComments,
  onOpenShare,
  onGoPrev,
  onGoNext,
  onBackToGrid,
}: ReelSlideProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastTapRef = useRef<number>(0);
  const tapTimerRef = useRef<number | null>(null);

  const [currentSrc, setCurrentSrc] = useState(meme.streamUrl);
  const [hasError, setHasError] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [showTapFeedback, setShowTapFeedback] = useState<'play' | 'pause' | null>(null);
  const [showHeartBurst, setShowHeartBurst] = useState(false);

  useEffect(() => {
    setCurrentSrc(meme.streamUrl);
    setHasError(false);
    setIsBuffering(false);
  }, [meme.streamUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || hasError) return;

    video.muted = isMuted;

    if (isActive) {
      setIsPaused(false);
      const playPromise = video.play();
      if (playPromise) {
        playPromise.catch(() => {
          if (!video.muted) {
            video.muted = true;
            onAutoplayMutedFallback();
            video.play().catch(() => {
              setIsPaused(true);
            });
          } else {
            setIsPaused(true);
          }
        });
      }
    } else {
      video.pause();
      if (video.currentTime > 0) {
        video.currentTime = 0;
      }
    }
  }, [isActive, isMuted, hasError, onAutoplayMutedFallback]);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video || hasError) return;
    if (video.paused) {
      video.play().catch(() => undefined);
      setIsPaused(false);
      setShowTapFeedback('play');
    } else {
      video.pause();
      setIsPaused(true);
      setShowTapFeedback('pause');
    }
    window.setTimeout(() => setShowTapFeedback(null), 550);
  }, [hasError]);

  const handleVideoTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (tapTimerRef.current) {
        window.clearTimeout(tapTimerRef.current);
        tapTimerRef.current = null;
      }
      if (!isLiked) {
        onToggleLike();
      }
      setShowHeartBurst(true);
      window.setTimeout(() => setShowHeartBurst(false), 650);
      lastTapRef.current = 0;
      return;
    }

    lastTapRef.current = now;
    tapTimerRef.current = window.setTimeout(() => {
      togglePlayPause();
      tapTimerRef.current = null;
    }, 240);
  };

  const handleVideoError = () => {
    if (meme.fallbackStreamUrl && currentSrc !== meme.fallbackStreamUrl) {
      setCurrentSrc(meme.fallbackStreamUrl);
      return;
    }
    setIsBuffering(false);
    setHasError(true);
  };

  const handleRetryVideo = () => {
    setHasError(false);
    setIsBuffering(true);
    setCurrentSrc(meme.streamUrl);
    requestAnimationFrame(() => {
      const video = videoRef.current;
      if (video) {
        video.load();
        if (isActive) {
          video.play().catch(() => setIsPaused(true));
        }
      }
    });
  };

  const handleSeek = (ratio: number) => {
    const video = videoRef.current;
    if (!video || !duration) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    video.currentTime = clamped * duration;
    setCurrentTime(video.currentTime);
    setProgress(clamped * 100);
  };

  return (
    <section
      data-meme-id={meme.fileId}
      className="reels-snap-slide relative h-[100dvh] w-full flex items-center justify-center bg-black overflow-hidden select-none"
    >
      {/* Full-viewport centered Black Piano stage — never forces or distorts aspect ratio */}
      <div className="relative h-full w-full bg-black flex items-center justify-center overflow-hidden">
        {hasError ? (
          <div className="relative h-full w-full flex items-center justify-center p-6 bg-black">
            {meme.thumbnailUrl && (
              <img
                src={meme.thumbnailUrl}
                alt={meme.title}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain opacity-25 blur-md"
              />
            )}
            <div className="liquid-glass absolute z-10 rounded-3xl p-6 text-center max-w-xs space-y-4">
              <p className="font-display text-base font-semibold text-white">
                Não foi possível carregar o vídeo
              </p>
              <p className="text-xs text-zinc-400">
                Verifique se o arquivo no Google Drive está público como &quot;Qualquer pessoa com o link&quot;.
              </p>
              <button
                type="button"
                onClick={handleRetryVideo}
                className="tv-focus liquid-glass-button inline-flex items-center justify-center gap-2 rounded-xl px-4 min-h-[42px] text-xs font-semibold text-white"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Tentar novamente</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={handleVideoTap}
            className="h-full w-full flex items-center justify-center bg-black cursor-pointer"
          >
            <video
              ref={videoRef}
              src={shouldPreload || isActive ? currentSrc : undefined}
              poster={meme.thumbnailUrl || undefined}
              loop
              playsInline
              muted={isMuted}
              preload={isActive ? 'auto' : shouldPreload ? 'metadata' : 'none'}
              onError={handleVideoError}
              onWaiting={() => setIsBuffering(true)}
              onPlaying={() => setIsBuffering(false)}
              onCanPlay={() => setIsBuffering(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (v.duration > 0) {
                  setDuration(v.duration);
                  setProgress((v.currentTime / v.duration) * 100);
                }
              }}
              onLoadedMetadata={(e) => {
                if (e.currentTarget.duration > 0) {
                  setDuration(e.currentTarget.duration);
                }
              }}
              className="h-full w-full object-contain bg-black"
            />
          </div>
        )}

        {/* Buffering Spinner (native InstaMemes style) */}
        {isBuffering && isActive && !hasError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="liquid-glass flex h-14 w-14 items-center justify-center rounded-full text-white">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          </div>
        )}

        {/* Tap Play/Pause Feedback */}
        {!hasError && (showTapFeedback || (isPaused && !isBuffering)) && (
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label={isPaused ? 'Reproduzir vídeo' : 'Pausar vídeo'}
            className="liquid-glass absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full text-white transition-transform duration-150"
          >
            {showTapFeedback === 'pause' || isPaused ? (
              <Play className="h-7 w-7 fill-white translate-x-0.5" />
            ) : (
              <Pause className="h-7 w-7 fill-white" />
            )}
          </button>
        )}

        {/* Double-tap Like Burst */}
        {showHeartBurst && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart className="h-24 w-24 text-rose-500 fill-rose-500 drop-shadow-2xl animate-ping" />
          </div>
        )}

        {/* Bottom Floating Liquid Glass Metadata & Interactive Progress Bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 sm:px-6 pb-4 sm:pb-6 pr-20 sm:pr-24 flex justify-start">
          <div className="pointer-events-auto liquid-glass w-full max-w-xl rounded-2xl px-4 py-3 space-y-2.5">
            <div className="space-y-0.5">
              <h2 className="font-display text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
                {meme.title}
              </h2>
              <p className="text-xs text-zinc-400">
                {meme.folderName} <span aria-hidden="true">·</span>{' '}
                {formatDateLabel(meme.createdTime)}
              </p>
            </div>

            {!hasError && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-zinc-300 tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.2}
                  value={progress}
                  onChange={(e) => handleSeek(Number(e.target.value) / 100)}
                  aria-label="Progresso do vídeo"
                  className="tv-focus w-full h-1.5 cursor-pointer appearance-none rounded-full bg-white/25 accent-rose-500"
                />
              </div>
            )}
          </div>
        </div>

        {/* Right-side Liquid Glass Action Rail */}
        <div className="absolute right-3 sm:right-6 bottom-20 sm:bottom-10 z-30 flex flex-col items-center gap-3.5">
          {/* Like */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onToggleLike}
              aria-label={isLiked ? 'Descurtir meme' : 'Curtir meme'}
              aria-pressed={isLiked}
              className={`tv-focus liquid-glass-button flex h-12 w-12 items-center justify-center rounded-2xl transition-transform ${
                isLiked ? 'border-rose-500/60 bg-rose-500/20 scale-105' : ''
              }`}
            >
              <Heart
                className={`w-6 h-6 transition-transform duration-150 ${
                  isLiked
                    ? 'text-rose-500 fill-rose-500 scale-110'
                    : 'text-white'
                }`}
              />
            </button>
            <span className="text-xs font-semibold text-white tabular-nums drop-shadow">
              {likeCount}
            </span>
          </div>

          {/* Comments */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onOpenComments}
              aria-label="Abrir comentários"
              className="tv-focus liquid-glass-button flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            >
              <MessageCircle className="w-6 h-6" />
            </button>
            <span className="text-xs font-semibold text-white tabular-nums drop-shadow">
              {commentCount}
            </span>
          </div>

          {/* Share / QR Code */}
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onOpenShare}
              aria-label="Compartilhar ou abrir QR Code"
              className="tv-focus liquid-glass-button flex h-12 w-12 items-center justify-center rounded-2xl text-white"
            >
              <Share2 className="w-6 h-6" />
            </button>
            <span className="text-[11px] font-medium text-zinc-200 drop-shadow">
              Enviar
            </span>
          </div>

          {/* Mute / Unmute */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Ativar som' : 'Silenciar vídeo'}
            className={`tv-focus liquid-glass-button flex h-12 w-12 items-center justify-center rounded-2xl ${
              isMuted ? 'text-rose-400 border-rose-500/40' : 'text-white'
            }`}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>

          {/* Back to Grid */}
          <button
            type="button"
            onClick={onBackToGrid}
            aria-label="Voltar para a grade"
            className="tv-focus liquid-glass-button hidden sm:flex h-11 w-11 items-center justify-center rounded-2xl text-zinc-200 hover:text-white"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
        </div>

        {/* Desktop & Smart TV Prev / Next Slide Buttons */}
        <div className="hidden md:flex absolute right-6 top-24 z-30 flex-col gap-2">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={onGoPrev}
            aria-label="Meme anterior"
            className="tv-focus liquid-glass-button flex h-10 w-10 items-center justify-center rounded-xl text-white disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!canGoNext}
            onClick={onGoNext}
            aria-label="Próximo meme"
            className="tv-focus liquid-glass-button flex h-10 w-10 items-center justify-center rounded-xl text-white disabled:opacity-30 disabled:pointer-events-none"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      </div>
    </section>
  );
}

export function ReelsFeed({
  memes,
  initialMemeId,
  likesMap,
  likedIds,
  commentCounts,
  isMuted,
  hasModalOpen,
  onToggleMute,
  onToggleLike,
  onOpenComments,
  onOpenShare,
  onBackToGrid,
}: ReelsFeedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoMutedNotice, setAutoMutedNotice] = useState(false);

  const scrollToIndex = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      const container = containerRef.current;
      if (!container) return;
      const clamped = Math.max(0, Math.min(memes.length - 1, index));
      const slide = container.children[clamped] as HTMLElement | undefined;
      if (slide) {
        slide.scrollIntoView({ behavior, block: 'start' });
        setActiveIndex(clamped);
      }
    },
    [memes.length]
  );

  useEffect(() => {
    if (!initialMemeId || memes.length === 0) return;
    const idx = memes.findIndex((m) => m.fileId === initialMemeId);
    if (idx >= 0) {
      setActiveIndex(idx);
      requestAnimationFrame(() => {
        scrollToIndex(idx, 'auto');
      });
    }
  }, [initialMemeId, memes, scrollToIndex]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || memes.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const id = (entry.target as HTMLElement).dataset.memeId;
            const idx = memes.findIndex((m) => m.fileId === id);
            if (idx >= 0) {
              setActiveIndex(idx);
            }
          }
        }
      },
      { root: container, threshold: 0.6 }
    );

    Array.from(container.children).forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [memes]);

  useEffect(() => {
    if (hasModalOpen || memes.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        onToggleMute();
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        const current = memes[activeIndex];
        if (current) onToggleLike(current.fileId);
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        const current = memes[activeIndex];
        if (current) onOpenComments(current);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        const current = memes[activeIndex];
        if (current) onOpenShare(current);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToGrid();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    hasModalOpen,
    memes,
    activeIndex,
    scrollToIndex,
    onToggleMute,
    onToggleLike,
    onOpenComments,
    onOpenShare,
    onBackToGrid,
  ]);

  const handleAutoplayMutedFallback = useCallback(() => {
    if (!isMuted) {
      setAutoMutedNotice(true);
      onToggleMute();
    }
  }, [isMuted, onToggleMute]);

  if (memes.length === 0) {
    return (
      <div className="h-[100dvh] bg-black flex items-center justify-center p-6">
        <div className="liquid-glass rounded-3xl p-8 text-center max-w-sm space-y-4">
          <h2 className="font-display text-xl font-bold text-white">
            Nenhum vídeo no feed
          </h2>
          <p className="text-sm text-zinc-400">
            Adicione uma pasta do Google Drive ou vídeo MP4 para começar.
          </p>
          <button
            type="button"
            onClick={onBackToGrid}
            className="tv-focus liquid-glass-button rounded-xl px-5 min-h-[44px] text-sm font-semibold text-white"
          >
            Voltar ao Início
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full bg-black">
      {autoMutedNotice && isMuted && (
        <button
          type="button"
          onClick={() => {
            setAutoMutedNotice(false);
            onToggleMute();
          }}
          className="tv-focus liquid-glass fixed top-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 rounded-xl px-4 min-h-[40px] text-xs font-semibold text-white whitespace-nowrap"
        >
          <VolumeX className="w-4 h-4 text-rose-400" />
          <span>Toque para ativar o som</span>
        </button>
      )}

      <div
        ref={containerRef}
        className="reels-snap-container h-[100dvh] w-full overflow-y-scroll"
      >
        {memes.map((meme, idx) => (
          <ReelSlide
            key={meme.fileId}
            meme={meme}
            isActive={idx === activeIndex}
            shouldPreload={Math.abs(idx - activeIndex) <= 1}
            isMuted={isMuted}
            isLiked={likedIds.has(meme.fileId)}
            likeCount={likesMap[meme.fileId] || 0}
            commentCount={commentCounts[meme.fileId] || 0}
            canGoPrev={idx > 0}
            canGoNext={idx < memes.length - 1}
            onToggleMute={() => {
              setAutoMutedNotice(false);
              onToggleMute();
            }}
            onAutoplayMutedFallback={handleAutoplayMutedFallback}
            onToggleLike={() => onToggleLike(meme.fileId)}
            onOpenComments={() => onOpenComments(meme)}
            onOpenShare={() => onOpenShare(meme)}
            onGoPrev={() => scrollToIndex(idx - 1)}
            onGoNext={() => scrollToIndex(idx + 1)}
            onBackToGrid={onBackToGrid}
          />
        ))}
      </div>
    </div>
  );
}
