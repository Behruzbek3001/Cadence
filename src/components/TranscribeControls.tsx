import { useRef } from 'react';
import { AlertCircle, Loader2, Mic, Square, Upload } from 'lucide-react';
import type { TranscribeStatus } from '../hooks/useTranscription';
import { MAX_AUDIO_BYTES } from '../data/transcribe';

interface TranscribeControlsProps {
  status: TranscribeStatus;
  elapsed: number;
  error: string | null;
  notice: string | null;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPickFile: (file: File) => void;
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

const chipClass =
  'inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export function TranscribeControls({
  status,
  elapsed,
  error,
  notice,
  onStartRecording,
  onStopRecording,
  onPickFile,
}: TranscribeControlsProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isRecording = status === 'recording';
  const isTranscribing = status === 'transcribing';
  const maxMb = Math.round(MAX_AUDIO_BYTES / (1024 * 1024));

  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500 mr-0.5">Speech to text:</span>

        {isRecording ? (
          <button
            type="button"
            onClick={onStopRecording}
            aria-label={`Stop recording, ${formatClock(elapsed)} recorded`}
            className={`${chipClass} text-red-700 bg-red-50 border-red-200 hover:bg-red-100`}
          >
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-red-600 motion-safe:animate-pulse"
            />
            <Square className="w-3 h-3 fill-current" aria-hidden="true" />
            Stop
            <span className="font-mono tabular-nums">{formatClock(elapsed)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStartRecording}
            disabled={isTranscribing}
            className={`${chipClass} text-slate-700 bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300`}
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            Dictate
          </button>
        )}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isRecording || isTranscribing}
          title={`Audio file up to ${maxMb} MB`}
          className={`${chipClass} text-slate-700 bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300`}
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          Transcribe audio file
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.webm,.aac,.flac"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = ''; // allow picking the same file again
            if (file) onPickFile(file);
          }}
        />

        {isTranscribing && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600" role="status">
            <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
            Transcribing…
          </span>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-2 flex items-start gap-2 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {!error && notice && (
        <p role="status" className="mt-2 text-xs text-emerald-700">
          {notice}
        </p>
      )}
    </div>
  );
}
