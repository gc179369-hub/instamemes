import { Film, LayoutGrid, Plus } from 'lucide-react';
import type { ViewMode } from '../types/meme';

interface FloatingNavProps {
  activeView: ViewMode;
  onChangeView: (view: ViewMode) => void;
  onOpenAddModal: () => void;
}

export function FloatingNav({
  activeView,
  onChangeView,
  onOpenAddModal,
}: FloatingNavProps) {
  return (
    <header className="fixed top-3 left-0 right-0 z-40 px-3 sm:px-6 pointer-events-none">
      <div className="mx-auto max-w-6xl flex items-center justify-between gap-3 sm:gap-8 liquid-glass rounded-2xl px-3.5 sm:px-5 h-14 pointer-events-auto">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onChangeView('grid')}
          className="tv-focus flex items-center gap-2 rounded-xl px-1.5 py-1 text-left whitespace-nowrap shrink-0"
          aria-label="InstaMemes — Ir para Início"
        >
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white">
            Insta<span className="text-rose-500">Memes</span>
          </span>
        </button>

        {/* Zone 2: Primary Mode Navigation */}
        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]"
        >
          <button
            type="button"
            onClick={() => onChangeView('grid')}
            aria-current={activeView === 'grid' ? 'page' : undefined}
            className={`tv-focus flex items-center gap-2 rounded-lg px-3 sm:px-4 min-h-[36px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'grid'
                ? 'bg-white text-black font-semibold shadow-sm'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <LayoutGrid className="w-4 h-4 shrink-0" />
            <span>Início</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeView('reels')}
            aria-current={activeView === 'reels' ? 'page' : undefined}
            className={`tv-focus flex items-center gap-2 rounded-lg px-3 sm:px-4 min-h-[36px] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeView === 'reels'
                ? 'bg-white text-black font-semibold shadow-sm'
                : 'text-zinc-300 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Film className="w-4 h-4 shrink-0" />
            <span>Reels</span>
          </button>
        </nav>

        {/* Zone 3: Primary CTA (+ Adicionar) */}
        <button
          type="button"
          onClick={onOpenAddModal}
          className="tv-focus flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 active:scale-[0.97] text-white font-semibold text-xs sm:text-sm px-3.5 sm:px-4 min-h-[40px] transition-all shadow-lg shadow-rose-500/25 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Adicionar</span>
        </button>
      </div>
    </header>
  );
}
