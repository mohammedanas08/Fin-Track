import { useEffect } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { saveFile } from '../utils/files';

export type Attachment = { name: string; url: string };

export const isImage = (url: string) => /^data:image\//i.test(url);

/**
 * Full-screen, in-app viewer for a receipt or document. Images open right here
 * (pinch to zoom); other files (PDFs) show their name with Save / share, because
 * the Android WebView cannot draw PDFs itself.
 */
export function FilePreview({ file, onClose, onError }: { file?: Attachment; onClose: () => void; onError?: (m: string) => void }) {
  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [file, onClose]);
  if (!file) return null;
  return (
    <div className="fixed inset-0 z-[60] flex flex-col pt-safe" style={{ background: 'rgba(5,16,11,.96)', animation: 'fade-in 160ms ease-out' }} role="dialog" aria-modal="true" aria-label={`Preview ${file.name}`}>
      <div className="flex items-center gap-3 px-4 py-3 text-white">
        <p className="flex-1 min-w-0 truncate font-semibold">{file.name}</p>
        <button className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,.12)' }} aria-label="Save or share"
          onClick={() => saveFile(file.name, file.url).catch(e => onError?.(String(e)))}><Download className="w-5 h-5" /></button>
        <button className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: 'rgba(255,255,255,.12)' }} aria-label="Close preview" onClick={onClose}><X className="w-5 h-5" /></button>
      </div>
      <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-3" style={{ touchAction: 'pinch-zoom' }} onClick={onClose}>
        {isImage(file.url)
          ? <img src={file.url} alt={file.name} className="max-w-full max-h-full object-contain rounded-xl" onClick={e => e.stopPropagation()} />
          : (
            <div className="text-center text-white px-8" onClick={e => e.stopPropagation()}>
              <FileText className="w-14 h-14 mx-auto opacity-80" />
              <p className="font-semibold mt-3">{file.name}</p>
              <p className="text-sm mt-1" style={{ color: '#B9E4CE' }}>This file can't be shown inside the app. Save or share it to open it in another app.</p>
              <button className="btn-primary mt-5" onClick={() => saveFile(file.name, file.url).catch(e => onError?.(String(e)))}><Download className="w-4 h-4" />Save or share</button>
            </div>
          )}
      </div>
    </div>
  );
}

/** A tappable thumbnail (image) or file chip (other types) that opens the preview. */
export function AttachmentThumb({ file, onOpen }: { file: Attachment; onOpen: () => void }) {
  return isImage(file.url) ? (
    <button className="block w-full mt-3 rounded-2xl overflow-hidden" style={{ background: 'var(--field)' }} onClick={onOpen} aria-label={`Open ${file.name}`}>
      <img src={file.url} alt={file.name} className="w-full max-h-56 object-cover" />
      <span className="block text-left text-xs font-semibold px-3 py-2 muted">Tap to view {file.name}</span>
    </button>
  ) : (
    <button className="btn-soft btn-sm mt-3 mr-2" onClick={onOpen}><FileText className="w-4 h-4" />{file.name}</button>
  );
}
