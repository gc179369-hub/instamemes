import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import {
  addCloudComment,
  getSavedNickname,
  subscribeComments,
} from '../services/cloudStore';
import type { CommentItem } from '../types/meme';

interface CommentsDrawerProps {
  videoId: string | null;
  videoTitle: string;
  onClose: () => void;
}

function formatCommentTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Agora';
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60000);
  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h`;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(date);
}

export function CommentsDrawer({ videoId, videoTitle, onClose }: CommentsDrawerProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [author, setAuthor] = useState<string>(() => getSavedNickname());
  const [text, setText] = useState<string>('');
  const [isSending, setIsSending] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!videoId) return;
    const unsub = subscribeComments(videoId, setComments);
    return () => unsub();
  }, [videoId]);

  useEffect(() => {
    if (!videoId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [videoId, onClose]);

  if (!videoId) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isSending) return;
    setIsSending(true);
    try {
      await addCloudComment(videoId, author, trimmed);
      setText('');
      inputRef.current?.focus();
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Comentários"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="liquid-glass w-full md:w-[420px] h-[75dvh] md:h-full rounded-t-3xl md:rounded-t-none md:rounded-l-3xl flex flex-col overflow-hidden"
      >
        {/* Mobile grab bar */}
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-white/25" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/[0.1]">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Comentários</span>
              <span className="text-xs font-medium text-zinc-400 tabular-nums">
                ({comments.length})
              </span>
            </h2>
            <p className="text-xs text-zinc-400 truncate mt-0.5">{videoTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar comentários"
            className="tv-focus liquid-glass-button flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {comments.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
              <MessageCircle className="w-8 h-8 text-zinc-600" />
              <p className="text-sm font-medium text-zinc-300">Nenhum comentário ainda</p>
              <p className="text-xs text-zinc-500">
                Seja o primeiro a comentar sem precisar de login.
              </p>
            </div>
          ) : (
            comments.map((comment) => (
              <div
                key={comment.id}
                className="pb-3.5 border-b border-white/[0.08] last:border-b-0 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white truncate">
                    {comment.author}
                  </span>
                  <span className="text-zinc-500 tabular-nums shrink-0">
                    {formatCommentTime(comment.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-zinc-200 leading-relaxed break-words">
                  {comment.text}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-white/[0.1] bg-black/50 space-y-2.5"
        >
          <input
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            maxLength={40}
            placeholder="Seu apelido (opcional — padrão Anônimo)"
            aria-label="Apelido"
            className="tv-focus w-full min-h-[40px] rounded-xl liquid-glass-subtle px-3.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
          />

          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Escreva um comentário..."
              aria-label="Comentário"
              className="tv-focus flex-1 min-h-[44px] rounded-xl liquid-glass-subtle px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
            />
            <button
              type="submit"
              disabled={!text.trim() || isSending}
              aria-label="Publicar comentário"
              className="tv-focus flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-40 disabled:pointer-events-none text-white transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
