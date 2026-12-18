import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { buildTtsSpec } from '../src/utils/tts';
import { MAX_AUDIO_BYTES, normalizeAudioMime } from '../src/data/transcribe';
import { createAuthRouter, requireAuthIfEnabled } from './auth';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableError(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { message?: string };
      message?: string;
    };
    const nested = parsed?.error?.message || parsed?.message;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim();
    }
  } catch {
    // Raw message is already plain text
  }
  return rawMessage;
}

type GeminiTask = 'synthesis' | 'transcription';

function classifyGeminiError(
  err: unknown,
  task: GeminiTask = 'synthesis'
): { status: number; message: string } {
  const isTranscription = task === 'transcription';
  const rawMessage = err instanceof Error ? err.message : String(err);
  const cleanMessage = extractReadableError(rawMessage);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('gemini_api_key is not configured')) {
    return {
      status: 500,
      message:
        `${isTranscription ? 'Transcription' : 'Speech synthesis'} is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.`,
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        `${isTranscription ? 'Transcription' : 'Speech synthesis'} could not authenticate with the Gemini API. Please check your API key in Settings > Secrets.`,
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        `${isTranscription ? 'Transcription' : 'Voice synthesis'} rate limit reached. Please wait a moment and try again, or check your quota in Settings > Secrets.`,
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: isTranscription
        ? 'The transcription model was not found. Set GEMINI_TRANSCRIBE_MODEL to a Gemini model that accepts audio input.'
        : 'The requested speech model was not found. Please try again shortly.',
    };
  }
  if (lower.includes('invalid_argument') || lower.includes('400')) {
    return {
      status: 400,
      message:
        cleanMessage ||
        (isTranscription
          ? 'The audio could not be read. Try a different recording or file.'
          : 'The speech request parameters were invalid.'),
    };
  }
  return {
    status: 502,
    message:
      cleanMessage ||
      (isTranscription
        ? 'Failed to transcribe audio. Please try again.'
        : 'Failed to synthesize speech. Please try again.'),
  };
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Builds the Express app with every /api route. Shared by the local server
 * (server.ts) and the Vercel serverless function (api/index.js).
 */
const TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || 'gemini-3.8-flash';
const NO_SPEECH_MARKER = '[no speech]';
const TRANSCRIBE_PROMPT = [
  'Transcribe the speech in this audio exactly as spoken.',
  'Write it in the language that is spoken; do not translate.',
  'Add natural punctuation and paragraph breaks.',
  'Do not add speaker labels, timestamps, notes or any commentary.',
  `If there is no intelligible speech, reply with exactly ${NO_SPEECH_MARKER}`,
].join(' ');
// base64 is ~4/3 the size of the raw bytes
const MAX_AUDIO_BASE64_CHARS = Math.ceil((MAX_AUDIO_BYTES * 4) / 3) + 8;

export function createApp() {
  const app = express();

  // Audio arrives base64-encoded, so this route gets a larger body limit than the rest.
  app.post(
    '/api/transcribe',
    express.json({ limit: '6mb' }),
    requireAuthIfEnabled,
    async (req, res) => {
      const body = req.body ?? {};
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
      const mimeType = normalizeAudioMime(typeof body.mimeType === 'string' ? body.mimeType : '');

      if (!audioBase64) {
        res.status(400).json({ error: 'No audio was received.' });
        return;
      }
      if (!mimeType) {
        res.status(400).json({
          error: 'This audio format is not supported. Use WebM, OGG, MP3, M4A, WAV, AAC or FLAC.',
        });
        return;
      }
      if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
        res.status(413).json({
          error: `Audio is larger than ${Math.round(MAX_AUDIO_BYTES / (1024 * 1024))} MB. Use a shorter recording.`,
        });
        return;
      }

      let ai: GoogleGenAI;
      try {
        ai = getGeminiClient();
      } catch (configErr) {
        const classified = classifyGeminiError(configErr, 'transcription');
        res.status(classified.status).json({ error: classified.message });
        return;
      }

      let lastError: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: TRANSCRIBE_MODEL,
            contents: [
              {
                role: 'user',
                parts: [
                  { text: TRANSCRIBE_PROMPT },
                  { inlineData: { mimeType, data: audioBase64 } },
                ],
              },
            ],
          });

          const raw = (response.text ?? '').trim();
          const text = raw.toLowerCase() === NO_SPEECH_MARKER ? '' : raw;
          res.json({ text, modelUsed: TRANSCRIBE_MODEL });
          return;
        } catch (err) {
          lastError = err;
          const classified = classifyGeminiError(err, 'transcription');
          const isTransient = classified.status === 502 || classified.status === 503;
          if (attempt === 0 && isTransient) {
            await sleep(600);
            continue;
          }
          res.status(classified.status).json({ error: classified.message });
          return;
        }
      }

      const classified = classifyGeminiError(lastError, 'transcription');
      res.status(classified.status).json({ error: classified.message });
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', createAuthRouter());

  app.post('/api/tts', requireAuthIfEnabled, async (req, res) => {
    const body = req.body ?? {};
    const text = typeof body.text === 'string' ? body.text : '';
    const voiceName = typeof body.voiceName === 'string' ? body.voiceName : 'Kore';
    const styleId = typeof body.styleId === 'string' ? body.styleId : 'natural';
    const customStyleNote =
      typeof body.customStyleNote === 'string' ? body.customStyleNote : '';

    let spec;
    try {
      spec = buildTtsSpec({ text, voiceName, styleId, customStyleNote });
    } catch (validationErr) {
      const msg =
        validationErr instanceof Error ? validationErr.message : 'Invalid script input.';
      res.status(400).json({ error: msg });
      return;
    }

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (configErr) {
      const classified = classifyGeminiError(configErr);
      res.status(classified.status).json({ error: classified.message });
      return;
    }

    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: spec.model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: spec.text,
                  speechMetadata: {
                    style: spec.appliedStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: spec.voiceName,
                },
              },
            },
          },
        });

        const part = response.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        );
        const audioBase64 = part?.inlineData?.data;
        const mimeType = part?.inlineData?.mimeType || 'audio/wav';

        if (!audioBase64) {
          throw new Error('The speech engine returned an empty audio response.');
        }

        res.json({
          audioBase64,
          mimeType,
          modelUsed: spec.model,
          voiceName: spec.voiceName,
          appliedStyle: spec.appliedStyle,
        });
        return;
      } catch (err) {
        lastError = err;
        const classified = classifyGeminiError(err);
        const isTransient = classified.status === 502 || classified.status === 503;
        if (attempt === 0 && isTransient) {
          await sleep(600);
          continue;
        }
        res.status(classified.status).json({ error: classified.message });
        return;
      }
    }

    const classified = classifyGeminiError(lastError);
    res.status(classified.status).json({ error: classified.message });
  });

  // Turn body-parser failures (too large, malformed JSON) into JSON instead of Express's HTML page.
  app.use(
    (
      err: { type?: string; status?: number },
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err?.type === 'entity.too.large') {
        res.status(413).json({ error: 'That upload is too large. Use a shorter recording.' });
        return;
      }
      if (err?.type === 'entity.parse.failed') {
        res.status(400).json({ error: 'The request could not be read.' });
        return;
      }
      next(err);
    }
  );

  return app;
}
