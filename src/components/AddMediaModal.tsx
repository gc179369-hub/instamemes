import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { FolderPlus, Film, Link2, Plus, X } from 'lucide-react';
import {
  buildSingleVideoPayload,
  extractDriveFolderId,
} from '../constants/defaultFolders';
import { addCloudFolder, addCloudSingleVideo } from '../services/cloudStore';

interface AddMediaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFolderAdded: (folderId: string) => void;
  onSingleVideoAdded: (fileId: string) => void;
}

type AddTab = 'folder' | 'single';

export function AddMediaModal({
  isOpen,
  onClose,
  onFolderAdded,
  onSingleVideoAdded,
}: AddMediaModalProps) {
  const [activeTab, setActiveTab] = useState<AddTab>('folder');
  const [folderInput, setFolderInput] = useState('');
  const [folderName, setFolderName] = useState('');
  const [videoInput, setVideoInput] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const detectedFolderId = useMemo(
    () => extractDriveFolderId(folderInput),
    [folderInput]
  );

  const detectedSingleVideo = useMemo(
    () => buildSingleVideoPayload(videoInput, videoTitle),
    [videoInput, videoTitle]
  );

  if (!isOpen) return null;

  const handleSubmitFolder = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!detectedFolderId) {
      setErrorMsg(
        'Cole uma URL válida de pasta do Google Drive (ex: https://drive.google.com/drive/folders/ID) ou o ID da pasta.'
      );
      return;
    }

    setIsSaving(true);
    try {
      await addCloudFolder(
        detectedFolderId,
        folderName.trim() || `Pasta ${detectedFolderId.slice(0, 6)}`
      );
      setFolderInput('');
      setFolderName('');
      onFolderAdded(detectedFolderId);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar pasta.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitVideo = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!detectedSingleVideo) {
      setErrorMsg(
        'Cole uma URL de compartilhamento do Google Drive (/file/d/ID/view) ou um link direto HTTPS .mp4.'
      );
      return;
    }

    setIsSaving(true);
    try {
      await addCloudSingleVideo(detectedSingleVideo);
      setVideoInput('');
      setVideoTitle('');
      onSingleVideoAdded(detectedSingleVideo.fileId);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar vídeo.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Adicionar pasta ou vídeo ao InstaMemes"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="liquid-glass w-full max-w-lg rounded-3xl p-6 sm:p-7 space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Adicionar ao Catálogo
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Sincroniza automaticamente na nuvem para todos os dispositivos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="tv-focus liquid-glass-button flex h-10 w-10 items-center justify-center rounded-xl text-zinc-300 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Tipo de mídia"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.05] border border-white/[0.08]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'folder'}
            onClick={() => {
              setActiveTab('folder');
              setErrorMsg('');
            }}
            className={`tv-focus flex items-center justify-center gap-2 rounded-lg min-h-[42px] px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'folder'
                ? 'bg-white text-black font-semibold'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>Pasta do Drive</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'single'}
            onClick={() => {
              setActiveTab('single');
              setErrorMsg('');
            }}
            className={`tv-focus flex items-center justify-center gap-2 rounded-lg min-h-[42px] px-3 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === 'single'
                ? 'bg-white text-black font-semibold'
                : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Film className="w-4 h-4 shrink-0" />
            <span>Vídeo Avulso (MP4)</span>
          </button>
        </div>

        {activeTab === 'folder' ? (
          <form onSubmit={handleSubmitFolder} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="drive-folder-url"
                className="block text-xs font-medium text-zinc-300"
              >
                URL da Pasta do Google Drive ou ID
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  id="drive-folder-url"
                  type="text"
                  value={folderInput}
                  onChange={(e) => setFolderInput(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="tv-focus w-full min-h-[44px] rounded-xl liquid-glass-subtle pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
                />
              </div>
              {detectedFolderId && (
                <p className="text-xs text-emerald-400 tabular-nums">
                  ID detectado: {detectedFolderId}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="drive-folder-name"
                className="block text-xs font-medium text-zinc-300"
              >
                Nome personalizado (opcional)
              </label>
              <input
                id="drive-folder-name"
                type="text"
                maxLength={80}
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="Ex: Clássicos da Firma"
                className="tv-focus w-full min-h-[44px] rounded-xl liquid-glass-subtle px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-rose-400">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="tv-focus w-full min-h-[46px] rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isSaving ? 'Sincronizando...' : 'Salvar Pasta no Feed'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitVideo} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="single-video-url"
                className="block text-xs font-medium text-zinc-300"
              >
                Link do Vídeo no Drive ou MP4 Direto (HTTPS)
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                <input
                  id="single-video-url"
                  type="text"
                  value={videoInput}
                  onChange={(e) => setVideoInput(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view ou https://.../meme.mp4"
                  className="tv-focus w-full min-h-[44px] rounded-xl liquid-glass-subtle pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
                />
              </div>
              {detectedSingleVideo && (
                <p className="text-xs text-emerald-400 truncate">
                  Pronto para streaming: {detectedSingleVideo.title}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="single-video-title"
                className="block text-xs font-medium text-zinc-300"
              >
                Título do meme (opcional)
              </label>
              <input
                id="single-video-title"
                type="text"
                maxLength={120}
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Ex: Reação da segunda-feira"
                className="tv-focus w-full min-h-[44px] rounded-xl liquid-glass-subtle px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/30"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-rose-400">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={isSaving}
              className="tv-focus w-full min-h-[46px] rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isSaving ? 'Publicando...' : 'Adicionar ao Topo do Feed'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
