/** Largest audio clip (in bytes) accepted for transcription. Keeps the request under Vercel's ~4.5 MB body limit once base64-encoded. */
export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;

/** Longest microphone recording, in seconds. */
export const MAX_RECORDING_SECONDS = 300;

/** Bitrate used for microphone recordings; 32 kbps keeps 5 minutes of speech well under the size limit. */
export const RECORDING_BITRATE = 32000;

/** Audio MIME types the server accepts (codec parameters such as ";codecs=opus" are stripped first). */
export const ACCEPTED_AUDIO_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/flac',
] as const;

/** Fallback when the browser gives an uploaded file an empty MIME type. */
export const AUDIO_EXTENSION_TYPES: Record<string, string> = {
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  opus: 'audio/ogg',
  mp4: 'audio/mp4',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  mpga: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

export function normalizeAudioMime(mime: string): string | null {
  const base = mime.split(';')[0].trim().toLowerCase();
  return (ACCEPTED_AUDIO_TYPES as readonly string[]).includes(base) ? base : null;
}
