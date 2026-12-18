import { MAX_SCRIPT_CHARS, VOICE_PROFILES, VOICE_STYLE_PRESETS } from '../data/voices';
import type { PrebuiltVoiceName, TtsModelId } from '../types/tts';

export interface ScriptValidationResult {
  valid: boolean;
  error?: string;
  trimmedText: string;
}

export interface BuiltTtsSpec {
  model: TtsModelId;
  voiceName: PrebuiltVoiceName;
  text: string;
  appliedStyle: string;
}

const VALID_VOICE_IDS = new Set<string>(VOICE_PROFILES.map((v) => v.id));
const VOCAL_CUE_PATTERN = /<(laugh|breath|gasp|sigh|cough|chuckle)>|\|[^|]+\|/i;

export function validateScriptText(rawText: string): ScriptValidationResult {
  const trimmedText = rawText.trim();
  if (!trimmedText) {
    return {
      valid: false,
      error: 'Enter some text before generating speech.',
      trimmedText: '',
    };
  }
  if (trimmedText.length > MAX_SCRIPT_CHARS) {
    return {
      valid: false,
      error: `Script exceeds the ${MAX_SCRIPT_CHARS.toLocaleString()} character limit.`,
      trimmedText,
    };
  }
  return { valid: true, trimmedText };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Estimates spoken duration in seconds at ~150 words per minute (2.5 wps),
 * adjusted for playback rate.
 */
export function estimateSpeechSeconds(text: string, playbackRate = 1): number {
  const words = countWords(text);
  if (words === 0) return 0;
  const safeRate = playbackRate > 0 ? playbackRate : 1;
  return Math.max(1, Math.round((words / 2.5) / safeRate));
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '00:00';
  }
  const totalSeconds = Math.floor(seconds);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function isValidVoiceName(value: string): value is PrebuiltVoiceName {
  return VALID_VOICE_IDS.has(value);
}

export function buildTtsSpec(params: {
  text: string;
  voiceName: string;
  styleId: string;
  customStyleNote?: string;
}): BuiltTtsSpec {
  const validation = validateScriptText(params.text);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  const voiceName: PrebuiltVoiceName = isValidVoiceName(params.voiceName)
    ? params.voiceName
    : 'Kore';

  const preset =
    VOICE_STYLE_PRESETS.find((item) => item.id === params.styleId) ??
    VOICE_STYLE_PRESETS[0];

  const cleanNote = (params.customStyleNote ?? '').trim();

  let appliedStyle: string;
  if (preset.id === 'custom-design') {
    appliedStyle = cleanNote || preset.stylePrompt;
  } else if (cleanNote) {
    appliedStyle = `${preset.stylePrompt}. Additional direction: ${cleanNote}`;
  } else {
    appliedStyle = preset.stylePrompt;
  }

  const hasVocalCues = VOCAL_CUE_PATTERN.test(validation.trimmedText);
  const useExpressiveModel =
    Boolean(preset.preferExpressiveModel) ||
    preset.id === 'custom-design' ||
    cleanNote.length > 0 ||
    hasVocalCues;

  const model: TtsModelId = useExpressiveModel
    ? 'gemini-3.8-flash-tts'
    : 'gemini-3.8-flash-lite-tts';

  return {
    model,
    voiceName,
    text: validation.trimmedText,
    appliedStyle,
  };
}

/**
 * Downsamples Float32 PCM audio channel data into normalized [0.08, 1] peak bars
 * suitable for canvas waveform rendering.
 */
export function extractWaveformPeaks(
  samples: ArrayLike<number>,
  barCount = 72
): number[] {
  const safeBarCount = Math.max(8, Math.floor(barCount));
  if (!samples || samples.length === 0) {
    return Array.from({ length: safeBarCount }, () => 0.12);
  }

  const blockSize = Math.max(1, Math.floor(samples.length / safeBarCount));
  const rawPeaks: number[] = [];
  let maxPeak = 0;

  for (let i = 0; i < safeBarCount; i++) {
    const start = i * blockSize;
    const end = Math.min(samples.length, start + blockSize);
    let peak = 0;
    for (let j = start; j < end; j++) {
      const magnitude = Math.abs(samples[j]);
      if (magnitude > peak) {
        peak = magnitude;
      }
    }
    rawPeaks.push(peak);
    if (peak > maxPeak) {
      maxPeak = peak;
    }
  }

  if (maxPeak === 0) {
    return Array.from({ length: safeBarCount }, () => 0.12);
  }

  return rawPeaks.map((peak) => {
    const normalized = peak / maxPeak;
    return Number(Math.max(0.08, Math.min(1, normalized)).toFixed(3));
  });
}

export function buildDownloadFilename(voiceName: string, styleLabel: string): string {
  const slug = `${voiceName}-${styleLabel}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `cadence-${slug || 'speech'}.wav`;
}

export function buildScriptFilename(voiceName: string, styleLabel: string): string {
  const slug = `${voiceName}-${styleLabel}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `cadence-${slug || 'script'}.txt`;
}

export function buildScriptExportText(params: {
  text: string;
  voiceName: string;
  styleLabel: string;
  customStyleNote?: string;
}): string {
  const lines = [
    `Voice: ${params.voiceName}`,
    `Style: ${params.styleLabel}`,
  ];
  const note = (params.customStyleNote ?? '').trim();
  if (note) {
    lines.push(`Direction: ${note}`);
  }
  lines.push('', params.text.trim());
  return lines.join('\n');
}
