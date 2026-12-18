import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, FileAudio, FileText } from 'lucide-react';
import type { SpeechTake } from '../types/tts';
import {
  buildDownloadFilename,
  buildScriptExportText,
  buildScriptFilename,
} from '../utils/tts';

interface ExportMenuProps {
  activeTake: SpeechTake | null;
  scriptText: string;
  voiceName: string;
  styleLabel: string;
  customStyleNote: string;
  isGenerating: boolean;
}

export function ExportMenu({
  activeTake,
  scriptText,
  voiceName,
  styleLabel,
  customStyleNote,
  isGenerating,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((current) => (current === msg ? null : current));
    }, 2400);
  };

  const handleExportAudio = () => {
    if (!activeTake) return;
    const anchor = document.createElement('a');
    anchor.href = activeTake.audioUrl;
    anchor.download = buildDownloadFilename(
      activeTake.voiceName,
      activeTake.styleLabel
    );
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setOpen(false);
    showNotice('WAV exported');
  };

  const handleExportScript = () => {
    const trimmed = scriptText.trim();
    if (!trimmed) return;
    const content = buildScriptExportText({
      text: trimmed,
      voiceName,
      styleLabel,
      customStyleNote,
    });
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = buildScriptFilename(voiceName, styleLabel);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setOpen(false);
    showNotice('Script exported');
  };

  const canExportScript = scriptText.trim().length > 0;
  const canExportAudio = Boolean(activeTake && !isGenerating);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      {statusNotice && (
        <span
          role="status"
          aria-live="polite"
          className="mr-2.5 text-xs font-medium text-emerald-700 whitespace-nowrap"
        >
          {statusNotice}
        </span>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 hover:border-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4 text-slate-600" aria-hidden="true" />
        <span>Export</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Export options"
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40"
        >
          <button
            type="button"
            role="menuitem"
            disabled={!canExportAudio}
            onClick={handleExportAudio}
            className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
              canExportAudio
                ? 'text-slate-900 hover:bg-slate-50 cursor-pointer'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            <FileAudio className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-sm font-medium">Export Audio (.wav)</div>
              <div className="text-xs text-slate-500">
                {canExportAudio && activeTake
                  ? `${activeTake.voiceName} · 24 kHz studio WAV`
                  : 'Generate speech first to export audio'}
              </div>
            </div>
          </button>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            role="menuitem"
            disabled={!canExportScript}
            onClick={handleExportScript}
            className={`w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
              canExportScript
                ? 'text-slate-900 hover:bg-slate-50 cursor-pointer'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            <FileText className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-sm font-medium">Export Script (.txt)</div>
              <div className="text-xs text-slate-500">
                {canExportScript
                  ? 'Text with voice and style direction'
                  : 'Type a script to export text'}
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
