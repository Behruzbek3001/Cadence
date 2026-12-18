import { useEffect, useRef } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';

interface WaveformCanvasProps {
  peaks: number[];
  progress: number; // 0 to 1
  duration: number;
  currentTime: number;
  isGenerating: boolean;
  hasAudio: boolean;
  onSeek: (ratio: number) => void;
}

const IDLE_BARS = Array.from({ length: 76 }, (_, i) => {
  const wave = Math.sin(i * 0.32) * 0.14 + Math.cos(i * 0.17) * 0.08;
  return Math.max(0.1, Math.min(0.42, 0.22 + wave));
});

export function WaveformCanvas({
  peaks,
  progress,
  duration,
  currentTime,
  isGenerating,
  hasAudio,
  onSeek,
}: WaveformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const bars = hasAudio && peaks.length > 0 ? peaks : IDLE_BARS;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(200, Math.floor(rect.width));
      const height = 72;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const count = bars.length;
      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (count - 1)) / count);
      const centerY = height / 2;
      const maxBarHeight = height - 14;
      const clampedProgress = Math.max(0, Math.min(1, progress));
      const playheadX = clampedProgress * width;

      // Subtle center acoustic axis
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(0, centerY - 0.5, width, 1);

      for (let i = 0; i < count; i++) {
        const x = i * (barWidth + gap);
        const amplitude = bars[i];
        const barH = Math.max(4, amplitude * maxBarHeight);
        const y = centerY - barH / 2;

        if (!hasAudio) {
          ctx.fillStyle = isGenerating ? '#93C5FD' : '#CBD5E1';
        } else if (x + barWidth / 2 <= playheadX) {
          ctx.fillStyle = '#1D4ED8';
        } else {
          ctx.fillStyle = '#CBD5E1';
        }

        const radius = Math.min(2, barWidth / 2);
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, radius);
        ctx.fill();
      }

      // Crisp playhead marker when audio is loaded
      if (hasAudio && clampedProgress > 0 && clampedProgress < 1) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(Math.max(0, playheadX - 1), 4, 2, height - 8);
      }

      ctx.restore();
    };

    draw();

    const observer = new ResizeObserver(() => draw());
    observer.observe(container);
    return () => observer.disconnect();
  }, [peaks, progress, hasAudio, isGenerating]);

  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!hasAudio || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    onSeek(Math.max(0, Math.min(1, ratio)));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasAudio || duration <= 0) return;
    const step = 5 / duration;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      onSeek(Math.min(1, progress + step));
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onSeek(Math.max(0, progress - step));
    } else if (event.key === 'Home') {
      event.preventDefault();
      onSeek(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      onSeek(1);
    }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={hasAudio ? 0 : -1}
      aria-label="Audio playback position"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(currentTime)}
      aria-disabled={!hasAudio}
      data-testid="audio-waveform"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={`relative w-full h-[72px] select-none rounded-lg transition-opacity ${
        hasAudio
          ? 'cursor-pointer hover:opacity-95'
          : 'cursor-default opacity-80'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="w-full h-[72px] block"
        aria-hidden="true"
      />
    </div>
  );
}
