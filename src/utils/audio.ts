import { extractWaveformPeaks } from './tts';

export function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binaryString = window.atob(base64);
  const length = binaryString.length;
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function base64ToAudioBlobUrl(base64: string, mimeType = 'audio/wav'): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes], { type: mimeType });
  return URL.createObjectURL(blob);
}

export interface DecodedAudioMetrics {
  durationSeconds: number | null;
  peaks: number[];
}

export async function decodeAudioMetrics(
  base64: string,
  barCount = 80
): Promise<DecodedAudioMetrics> {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      return {
        durationSeconds: null,
        peaks: extractWaveformPeaks([], barCount),
      };
    }

    const bytes = base64ToUint8Array(base64);
    const arrayBuffer: ArrayBuffer = bytes.buffer.slice(0);
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const channelData = audioBuffer.getChannelData(0);
      const peaks = extractWaveformPeaks(channelData, barCount);
      return {
        durationSeconds: audioBuffer.duration,
        peaks,
      };
    } finally {
      await ctx.close().catch(() => undefined);
    }
  } catch {
    return {
      durationSeconds: null,
      peaks: extractWaveformPeaks([], barCount),
    };
  }
}
