import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AUDIO_EXTENSION_TYPES,
  MAX_AUDIO_BYTES,
  MAX_RECORDING_SECONDS,
  RECORDING_BITRATE,
  normalizeAudioMime,
} from '../data/transcribe';

export type TranscribeStatus = 'idle' | 'recording' | 'transcribing';

interface UseTranscriptionResult {
  status: TranscribeStatus;
  /** Seconds recorded so far (only meaningful while recording). */
  elapsed: number;
  error: string | null;
  /** Short confirmation after a successful transcription, for screen readers and the UI. */
  notice: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  transcribeFile: (file: File) => Promise<void>;
  clearMessages: () => void;
}

const MAX_MB = Math.round(MAX_AUDIO_BYTES / (1024 * 1024));

function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    reader.onerror = () => reject(new Error('Could not read the audio.'));
    reader.readAsDataURL(blob);
  });
}

function micErrorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone access is blocked. Allow it in your browser’s address bar, then try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No microphone was found on this device.';
  }
  if (name === 'NotReadableError') {
    return 'The microphone is in use by another app. Close it and try again.';
  }
  return 'Could not start the microphone. Please try again.';
}

export function useTranscription(onTranscript: (text: string) => void): UseTranscriptionResult {
  const [status, setStatus] = useState<TranscribeStatus>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const discardRef = useRef(false);
  const onTranscriptRef = useRef(onTranscript);

  useEffect(() => {
    onTranscriptRef.current = onTranscript;
  }, [onTranscript]);

  const releaseMic = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  // Never leave the microphone open if the component goes away mid-recording.
  useEffect(() => {
    return () => {
      discardRef.current = true;
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      releaseMic();
    };
  }, [releaseMic]);

  const sendAudio = useCallback(async (blob: Blob, mimeType: string) => {
    if (blob.size === 0) {
      setError('No audio was captured. Please try again.');
      setStatus('idle');
      return;
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      setError(`That audio is larger than ${MAX_MB} MB. Use a shorter recording or file.`);
      setStatus('idle');
      return;
    }

    setStatus('transcribing');
    try {
      const audioBase64 = await blobToBase64(blob);
      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64, mimeType }),
      });

      const isJson = (response.headers.get('content-type') || '').includes('application/json');
      const payload = isJson
        ? ((await response.json()) as { text?: string; error?: string })
        : null;

      if (!response.ok) {
        if (response.status === 413) {
          throw new Error(`That audio is too large. Keep it under ${MAX_MB} MB.`);
        }
        throw new Error(payload?.error || `Transcription failed (${response.status}).`);
      }

      const text = (payload?.text ?? '').trim();
      if (!text) {
        setError('No speech was detected. Try again closer to the microphone.');
      } else {
        onTranscriptRef.current(text);
        setNotice('Transcript added to your script.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed. Please try again.');
    } finally {
      setStatus('idle');
    }
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    setNotice(null);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Recording is not supported in this browser. Try uploading an audio file instead.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setError(micErrorMessage(err));
      return;
    }

    const mimeType = pickRecorderMime();
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        audioBitsPerSecond: RECORDING_BITRATE,
      });
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      setError('Recording is not supported in this browser. Try uploading an audio file instead.');
      return;
    }

    streamRef.current = stream;
    recorderRef.current = recorder;
    chunksRef.current = [];
    discardRef.current = false;

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      const type = recorder.mimeType || mimeType || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type });
      chunksRef.current = [];
      releaseMic();
      recorderRef.current = null;
      if (discardRef.current) {
        setStatus('idle');
        return;
      }
      void sendAudio(blob, type);
    };

    const startedAt = Date.now();
    setElapsed(0);
    setStatus('recording');
    recorder.start();

    timerRef.current = window.setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(seconds);
      if (seconds >= MAX_RECORDING_SECONDS && recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, 250);
  }, [releaseMic, sendAudio]);

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, []);

  const transcribeFile = useCallback(
    async (file: File) => {
      setError(null);
      setNotice(null);

      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      const mimeType =
        normalizeAudioMime(file.type) ?? normalizeAudioMime(AUDIO_EXTENSION_TYPES[extension] ?? '');
      if (!mimeType) {
        setError('That file type is not supported. Use WebM, OGG, MP3, M4A, WAV, AAC or FLAC.');
        return;
      }
      if (file.size > MAX_AUDIO_BYTES) {
        setError(
          `That file is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The limit is ${MAX_MB} MB (about 3 minutes of MP3).`
        );
        return;
      }
      await sendAudio(file, mimeType);
    },
    [sendAudio]
  );

  const clearMessages = useCallback(() => {
    setError(null);
    setNotice(null);
  }, []);

  return { status, elapsed, error, notice, startRecording, stopRecording, transcribeFile, clearMessages };
}
