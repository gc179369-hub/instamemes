import { useEffect, useState } from 'react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { MemeItem } from '../types/meme';

interface ShareModalProps {
  meme: MemeItem | null;
  onClose: () => void;
}

export function ShareModal({ meme, onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [meme?.fileId]);

  useEffect(() => {
    if (!meme) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [meme, onClose]);

  if (!meme) return null;

  const shareUrl = `${window.location.origin}/?meme=${encodeURIComponent(meme.fileId)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Compartilhar meme"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="liquid-glass w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <QrCode className="w-5 h-5 text-rose-400 shrink-0" />
              <span>Compartilhar Meme</span>
            </h2>
            <p className="text-xs text-zinc-400 truncate mt-1">{meme.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar compartilhamento"
            className="tv-focus liquid-glass-button flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scannable QR Code for Smart TV -> Mobile handoff */}
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="rounded-2xl bg-white p-4 shadow-xl">
            <QRCodeSVG
              value={shareUrl}
              size={188}
              bgColor="#ffffff"
              fgColor="#050505"
              level="M"
            />
          </div>
          <p className="text-xs text-zinc-400 text-center">
            Aponte a câmera do celular na TV para abrir este meme direto no aparelho.
          </p>
        </div>

        {/* Direct Link Copy */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 rounded-xl liquid-glass-subtle px-3.5 py-2.5">
            <input
              type="text"
              readOnly
              value={shareUrl}
              aria-label="Link direto do meme"
              className="w-full bg-transparent text-xs text-zinc-300 focus:outline-none truncate"
            />
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="tv-focus w-full min-h-[46px] rounded-xl bg-white text-black hover:bg-zinc-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                <span>Link copiado</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copiar link direto</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
