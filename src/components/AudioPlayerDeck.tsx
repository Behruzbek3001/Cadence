import {
  Download,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { SpeechTake } from '../types/tts';
import { buildDownloadFilename, formatTimecode } from '../utils/tts';
import { WaveformCanvas } from './WaveformCanvas';

interface AudioPlayerDeckProps {
  activeTake: SpeechTake | null;
  isGenerating: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  volume: number;
  isMuted: boolean;
  onTogglePlay: () => void;
  onSeekRatio: (ratio: number) => void;
  onSkipSeconds: (delta: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];

export function AudioPlayerDeck({
  activeTake,
  isGenerating,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  volume,
  isMuted,
  onTogglePlay,
  onSeekRatio,
  onSkipSeconds,
  onChangePlaybackRate,
  onChangeVolume,
  onToggleMute,
}: AudioPlayerDeckProps) {
  const effectiveDuration =
    duration > 0 ? duration : activeTake?.durationSeconds ?? 0;
  const progress =
    effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;
  const hasAudio = Boolean(activeTake && !isGenerating);

  const downloadFilename = activeTake
    ? buildDownloadFilename(activeTake.voiceName, activeTake.styleLabel)
    : 'cadence-speech.wav';

  return (
    <section
      aria-label="Audio playback deck"
      data-testid="audio-player-deck"
      className="bg-white border border-slate-200/90 rounded-xl p-5 sm:p-6"
    >
      {/* Header row with unboxed metadata */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 className="font-display text-base font-semibold text-slate-950">
          Playback
        </h2>
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {isGenerating ? (
            <span className="text-blue-700 font-medium">
              Synthesizing voice track...
            </span>
          ) : activeTake ? (
            <>
              <span className="font-medium text-slate-800">
                {activeTake.voiceName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeTake.styleLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">24 kHz WAV</span>
            </>
          ) : (
            <span>Ready to generate audio</span>
          )}
        </div>
      </div>

      {/* Waveform region */}
      <div className="mb-4">
        <WaveformCanvas
          peaks={activeTake?.peaks ?? []}
          progress={progress}
          duration={effectiveDuration}
          currentTime={currentTime}
          isGenerating={isGenerating}
          hasAudio={hasAudio}
          onSeek={onSeekRatio}
        />
        {!activeTake && !isGenerating && (
          <p className="mt-2 text-xs text-slate-500">
            Type or pick a script above, then click Speak Aloud to synthesize and listen.
          </p>
        )}
      </div>

      {/* Transport & Output Controls */}
      <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
        {/* Left: Transport buttons + tabular timecode */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!hasAudio}
            aria-label={isPlaying ? 'Pause playback' : 'Play synthesized speech'}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-lg transition-colors shrink-0 ${
              hasAudio
                ? 'bg-slate-900 text-white hover:bg-slate-800 cursor-pointer'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => onSkipSeconds(-5)}
            disabled={!hasAudio}
            aria-label="Rewind 5 seconds"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onSkipSeconds(5)}
            disabled={!hasAudio}
            aria-label="Forward 5 seconds"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <div
            className="ml-2 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap"
            aria-live="off"
          >
            <span>{formatTimecode(currentTime)}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-slate-500">{formatTimecode(effectiveDuration)}</span>
          </div>
        </div>

        {/* Right: Speed segmented control, Volume, Download */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Speed selector */}
          <div
            role="group"
            aria-label="Playback speed"
            className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg"
          >
            {SPEED_OPTIONS.map((rate) => {
              const active = playbackRate === rate;
              return (
                <button
                  key={rate}
                  type="button"
                  onClick={() => onChangePlaybackRate(rate)}
                  aria-pressed={active}
                  className={`px-2 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {rate}x
                </button>
              );
            })}
          </div>

          {/* Volume */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
              className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              aria-label="Output volume"
              className="studio-slider w-20"
            />
          </div>

          {/* Export WAV */}
          {hasAudio && activeTake ? (
            <a
              href={activeTake.audioUrl}
              download={downloadFilename}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export WAV</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-400 bg-slate-50 border border-slate-200 rounded-lg cursor-not-allowed whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export WAV</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
