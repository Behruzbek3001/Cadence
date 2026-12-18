import { Download, Pause, Play, Trash2, ArrowUpRight } from 'lucide-react';
import type { SpeechTake } from '../types/tts';
import { buildDownloadFilename, formatTimecode } from '../utils/tts';

interface TakesHistoryProps {
  takes: SpeechTake[];
  activeTakeId: string | null;
  isPlaying: boolean;
  onPlayTake: (take: SpeechTake) => void;
  onLoadIntoStudio: (take: SpeechTake) => void;
  onDeleteTake: (takeId: string) => void;
  onGoToStudio: () => void;
}

function formatClockTime(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(timestamp));
  } catch {
    return '';
  }
}

export function TakesHistory({
  takes,
  activeTakeId,
  isPlaying,
  onPlayTake,
  onLoadIntoStudio,
  onDeleteTake,
  onGoToStudio,
}: TakesHistoryProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950">
            Session Takes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Compare, replay, or download any voice recording generated during this session.
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-slate-500">
          {takes.length} {takes.length === 1 ? 'recording' : 'recordings'}
        </span>
      </div>

      {takes.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-xl p-10 text-center max-w-xl mx-auto">
          <h2 className="font-display text-lg font-semibold text-slate-950">
            No recordings yet
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Every script you synthesize in the Studio appears here so you can compare voices and download WAV files.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-5 inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Studio
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200/80 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          {takes.map((take) => {
            const isCurrent = take.id === activeTakeId;
            const isCurrentlyPlaying = isCurrent && isPlaying;
            const preview =
              take.text.length > 140 ? `${take.text.slice(0, 140)}…` : take.text;

            return (
              <li
                key={take.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isCurrent ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onPlayTake(take)}
                    aria-label={
                      isCurrentlyPlaying
                        ? `Pause take ${take.voiceName} ${take.styleLabel}`
                        : `Play take ${take.voiceName} ${take.styleLabel}`
                    }
                    className={`mt-0.5 inline-flex items-center justify-center w-10 h-10 rounded-lg shrink-0 transition-colors cursor-pointer ${
                      isCurrentlyPlaying
                        ? 'bg-blue-700 text-white hover:bg-blue-800'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isCurrentlyPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 ml-0.5" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">
                        {take.voiceName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{take.styleLabel}</span>
                      {take.durationSeconds !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatTimecode(take.durationSeconds)}
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatClockTime(take.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-slate-800 leading-relaxed">
                      {preview}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onLoadIntoStudio(take)}
                    aria-label={`Load take by ${take.voiceName} into Studio`}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Edit</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  <a
                    href={take.audioUrl}
                    download={buildDownloadFilename(take.voiceName, take.styleLabel)}
                    aria-label={`Download WAV for take by ${take.voiceName}`}
                    className="inline-flex items-center justify-center w-9 h-9 text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-slate-950 transition-colors shrink-0"
                  >
                    <Download className="w-4 h-4" />
                  </a>

                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    aria-label={`Delete take by ${take.voiceName} ${take.styleLabel}`}
                    className="inline-flex items-center justify-center w-9 h-9 text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
