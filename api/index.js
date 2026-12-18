// server/app.ts
import "dotenv/config";
import express2 from "express";
import { GoogleGenAI } from "@google/genai";

// src/data/voices.ts
var MAX_SCRIPT_CHARS = 3e3;
var VOICE_PROFILES = [
  {
    id: "Kore",
    name: "Kore",
    register: "Balanced Alto",
    character: "Clear, poised, articulate",
    bestFor: "Newsrooms, product explainers, essays"
  },
  {
    id: "Puck",
    name: "Puck",
    register: "Bright Tenor",
    character: "Lively, conversational, nimble",
    bestFor: "Podcasts, upbeat announcements, dialogue"
  },
  {
    id: "Charon",
    name: "Charon",
    register: "Deep Baritone",
    character: "Measured, resonant, composed",
    bestFor: "Documentaries, audiobooks, narration"
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    register: "Commanding Bass",
    character: "Bold, textured, cinematic",
    bestFor: "Trailers, dramatic fiction, keynotes"
  },
  {
    id: "Zephyr",
    name: "Zephyr",
    register: "Warm Mezzo",
    character: "Gentle, airy, approachable",
    bestFor: "Guided calm, tutorials, intimate stories"
  }
];
var VOICE_STYLE_PRESETS = [
  {
    id: "natural",
    label: "Natural Conversational",
    category: "Editorial",
    summary: "Relaxed, human everyday pacing with clear phrasing.",
    stylePrompt: "Warm, natural conversational tone with relaxed everyday pacing and clear articulation",
    recommendedVoice: "Kore",
    sampleText: "Welcome to Cadence. Type anything you want to hear, pick a voice and delivery style on the right, and listen to your words come alive."
  },
  {
    id: "broadcast-news",
    label: "Broadcast News",
    category: "Editorial",
    summary: "Crisp studio anchor cadence with steady authority.",
    stylePrompt: "Clear, authoritative evening broadcast news anchor with crisp diction and steady studio cadence",
    recommendedVoice: "Kore",
    sampleText: "Good evening. Scientists in Geneva have confirmed a major milestone in solid-state battery longevity, with prototype cells retaining ninety-four percent capacity after four thousand cycles."
  },
  {
    id: "documentary",
    label: "Documentary Narrator",
    category: "Editorial",
    summary: "Measured, resonant storytelling with thoughtful pauses.",
    stylePrompt: "Calm, resonant nature documentary narrator with unhurried cinematic storytelling and thoughtful pauses",
    recommendedVoice: "Charon",
    sampleText: "Before sunrise, the salt flats hold a mirror to the sky. Not a single ripple disturbs the horizon until the first desert wind crosses the basin."
  },
  {
    id: "cheerful-host",
    label: "Upbeat Podcast Host",
    category: "Expressive",
    summary: "Energetic, smiling delivery ideal for intros and promos.",
    stylePrompt: "Bright, enthusiastic podcast host speaking with genuine warmth, smile in the voice, and lively energy",
    recommendedVoice: "Puck",
    preferExpressiveModel: true,
    sampleText: "Hey everyone, welcome back to the show! <breath> Today we are unpacking how a three-person workshop in Osaka reinvented the mechanical metronome."
  },
  {
    id: "dramatic-story",
    label: "Dramatic Audiobook",
    category: "Expressive",
    summary: "Theatrical tension, dynamic emphasis, and rich character.",
    stylePrompt: "Expressive dramatic audiobook narrator with theatrical pacing, vivid dynamics, and suspenseful inflection",
    recommendedVoice: "Fenrir",
    preferExpressiveModel: true,
    sampleText: "The lighthouse keeper checked the brass barometer twice. Outside, the Atlantic had turned the color of slate, and the foghorn answered a ship no one could see."
  },
  {
    id: "calm-guide",
    label: "Calm & Soothing",
    category: "Calm",
    summary: "Soft, unhurried breath and gentle reassuring warmth.",
    stylePrompt: "Soft, soothing guided meditation voice with slow unhurried cadence, gentle warmth, and calm breaths",
    recommendedVoice: "Zephyr",
    sampleText: "Take a slow breath in through your nose, letting your shoulders drop away from your ears. Pause for a quiet count of three, and exhale completely."
  },
  {
    id: "executive-brief",
    label: "Executive Keynote",
    category: "Editorial",
    summary: "Confident, concise presentation tone for product launches.",
    stylePrompt: "Confident, articulate executive keynote speaker delivering concise points with poised clarity",
    recommendedVoice: "Kore",
    sampleText: "Our goal this quarter is straightforward: cut onboarding time in half, simplify every recurring workflow, and give teams back six hours a week."
  },
  {
    id: "custom-design",
    label: "Custom Direction",
    category: "Custom",
    summary: "Describe your own persona, mood, accent, or delivery cues.",
    stylePrompt: "Expressive, natural voice tailored closely to the director note",
    recommendedVoice: "Puck",
    preferExpressiveModel: true,
    sampleText: "Ladies and gentlemen, step right up! <laugh> You have never heard a weather forecast delivered quite like this before."
  }
];

// src/utils/tts.ts
var VALID_VOICE_IDS = new Set(VOICE_PROFILES.map((v) => v.id));
var VOCAL_CUE_PATTERN = /<(laugh|breath|gasp|sigh|cough|chuckle)>|\|[^|]+\|/i;
function validateScriptText(rawText) {
  const trimmedText = rawText.trim();
  if (!trimmedText) {
    return {
      valid: false,
      error: "Enter some text before generating speech.",
      trimmedText: ""
    };
  }
  if (trimmedText.length > MAX_SCRIPT_CHARS) {
    return {
      valid: false,
      error: `Script exceeds the ${MAX_SCRIPT_CHARS.toLocaleString()} character limit.`,
      trimmedText
    };
  }
  return { valid: true, trimmedText };
}
function isValidVoiceName(value) {
  return VALID_VOICE_IDS.has(value);
}
function buildTtsSpec(params) {
  const validation = validateScriptText(params.text);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  const voiceName = isValidVoiceName(params.voiceName) ? params.voiceName : "Kore";
  const preset = VOICE_STYLE_PRESETS.find((item) => item.id === params.styleId) ?? VOICE_STYLE_PRESETS[0];
  const cleanNote = (params.customStyleNote ?? "").trim();
  let appliedStyle;
  if (preset.id === "custom-design") {
    appliedStyle = cleanNote || preset.stylePrompt;
  } else if (cleanNote) {
    appliedStyle = `${preset.stylePrompt}. Additional direction: ${cleanNote}`;
  } else {
    appliedStyle = preset.stylePrompt;
  }
  const hasVocalCues = VOCAL_CUE_PATTERN.test(validation.trimmedText);
  const useExpressiveModel = Boolean(preset.preferExpressiveModel) || preset.id === "custom-design" || cleanNote.length > 0 || hasVocalCues;
  const model = useExpressiveModel ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";
  return {
    model,
    voiceName,
    text: validation.trimmedText,
    appliedStyle
  };
}

// src/data/transcribe.ts
var MAX_AUDIO_BYTES = 3 * 1024 * 1024;
var ACCEPTED_AUDIO_TYPES = [
  "audio/webm",
  "audio/ogg",
  "audio/mp4",
  "audio/m4a",
  "audio/x-m4a",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
  "audio/flac"
];
function normalizeAudioMime(mime) {
  const base = mime.split(";")[0].trim().toLowerCase();
  return ACCEPTED_AUDIO_TYPES.includes(base) ? base : null;
}

// server/auth.ts
import crypto from "node:crypto";
import express from "express";
import { OAuth2Client } from "google-auth-library";
var COOKIE_NAME = "cadence_session";
var SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
var GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim() || "";
var REQUIRE_AUTH = process.env.REQUIRE_AUTH === "true";
var isProduction = process.env.NODE_ENV === "production";
var sessionSecret = process.env.SESSION_SECRET?.trim() || "";
if (!sessionSecret) {
  sessionSecret = crypto.randomBytes(32).toString("hex");
  console.warn(
    "[auth] SESSION_SECRET is not set. Using a temporary secret; users will be signed out on every restart."
  );
}
var googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
function sign(value) {
  return crypto.createHmac("sha256", sessionSecret).update(value).digest("base64url");
}
function encodeSession(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}
function decodeSession(token) {
  if (!token) return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof payload.exp !== "number" || payload.exp < Date.now() / 1e3) return null;
    if (typeof payload.id !== "string" || typeof payload.email !== "string") return null;
    return {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      picture: payload.picture
    };
  } catch {
    return null;
  }
}
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return void 0;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return void 0;
}
var cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: isProduction,
  path: "/"
};
function getSessionUser(req) {
  return decodeSession(readCookie(req, COOKIE_NAME));
}
function requireAuthIfEnabled(req, res, next) {
  if (!REQUIRE_AUTH) {
    next();
    return;
  }
  if (!getSessionUser(req)) {
    res.status(401).json({ error: "Please sign in with Google to use this feature." });
    return;
  }
  next();
}
function createAuthRouter() {
  const router = express.Router();
  router.get("/config", (_req, res) => {
    res.json({
      googleClientId: GOOGLE_CLIENT_ID || null,
      requireAuth: REQUIRE_AUTH
    });
  });
  router.get("/me", (req, res) => {
    res.set("Cache-Control", "no-store");
    res.json({ user: getSessionUser(req) });
  });
  router.post("/google", async (req, res) => {
    if (!googleClient) {
      res.status(503).json({ error: "Google sign-in is not configured on the server." });
      return;
    }
    const credential = typeof req.body?.credential === "string" ? req.body.credential : "";
    if (!credential) {
      res.status(400).json({ error: "Missing Google credential." });
      return;
    }
    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID
      });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email) {
        res.status(401).json({ error: "Google did not return an email for this account." });
        return;
      }
      if (!payload.email_verified) {
        res.status(401).json({ error: "Your Google email address is not verified." });
        return;
      }
      const user = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || payload.email,
        picture: payload.picture
      };
      const token = encodeSession({
        ...user,
        exp: Math.floor(Date.now() / 1e3) + SESSION_TTL_SECONDS
      });
      res.cookie(COOKIE_NAME, token, {
        ...cookieOptions,
        maxAge: SESSION_TTL_SECONDS * 1e3
      });
      res.json({ user });
    } catch (err) {
      console.error("[auth] Google token verification failed:", err);
      res.status(401).json({ error: "Google sign-in could not be verified. Please try again." });
    }
  });
  router.post("/logout", (_req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions);
    res.json({ ok: true });
  });
  return router;
}

// server/app.ts
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
function extractReadableError(rawMessage) {
  try {
    const parsed = JSON.parse(rawMessage);
    const nested = parsed?.error?.message || parsed?.message;
    if (typeof nested === "string" && nested.trim()) {
      return nested.trim();
    }
  } catch {
  }
  return rawMessage;
}
function classifyGeminiError(err, task = "synthesis") {
  const isTranscription = task === "transcription";
  const rawMessage = err instanceof Error ? err.message : String(err);
  const cleanMessage = extractReadableError(rawMessage);
  const lower = rawMessage.toLowerCase();
  if (lower.includes("gemini_api_key is not configured")) {
    return {
      status: 500,
      message: `${isTranscription ? "Transcription" : "Speech synthesis"} is not configured yet. Please check your GEMINI_API_KEY in Settings > Secrets.`
    };
  }
  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 403,
      message: `${isTranscription ? "Transcription" : "Speech synthesis"} could not authenticate with the Gemini API. Please check your API key in Settings > Secrets.`
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: `${isTranscription ? "Transcription" : "Voice synthesis"} rate limit reached. Please wait a moment and try again, or check your quota in Settings > Secrets.`
    };
  }
  if (lower.includes("not_found") || lower.includes("404")) {
    return {
      status: 404,
      message: isTranscription ? "The transcription model was not found. Set GEMINI_TRANSCRIBE_MODEL to a Gemini model that accepts audio input." : "The requested speech model was not found. Please try again shortly."
    };
  }
  if (lower.includes("invalid_argument") || lower.includes("400")) {
    return {
      status: 400,
      message: cleanMessage || (isTranscription ? "The audio could not be read. Try a different recording or file." : "The speech request parameters were invalid.")
    };
  }
  return {
    status: 502,
    message: cleanMessage || (isTranscription ? "Failed to transcribe audio. Please try again." : "Failed to synthesize speech. Please try again.")
  };
}
async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
var TRANSCRIBE_MODEL = process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || "gemini-3.8-flash";
var NO_SPEECH_MARKER = "[no speech]";
var TRANSCRIBE_PROMPT = [
  "Transcribe the speech in this audio exactly as spoken.",
  "Write it in the language that is spoken; do not translate.",
  "Add natural punctuation and paragraph breaks.",
  "Do not add speaker labels, timestamps, notes or any commentary.",
  `If there is no intelligible speech, reply with exactly ${NO_SPEECH_MARKER}`
].join(" ");
var MAX_AUDIO_BASE64_CHARS = Math.ceil(MAX_AUDIO_BYTES * 4 / 3) + 8;
function createApp() {
  const app = express2();
  app.post(
    "/api/transcribe",
    express2.json({ limit: "6mb" }),
    requireAuthIfEnabled,
    async (req, res) => {
      const body = req.body ?? {};
      const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64 : "";
      const mimeType = normalizeAudioMime(typeof body.mimeType === "string" ? body.mimeType : "");
      if (!audioBase64) {
        res.status(400).json({ error: "No audio was received." });
        return;
      }
      if (!mimeType) {
        res.status(400).json({
          error: "This audio format is not supported. Use WebM, OGG, MP3, M4A, WAV, AAC or FLAC."
        });
        return;
      }
      if (audioBase64.length > MAX_AUDIO_BASE64_CHARS) {
        res.status(413).json({
          error: `Audio is larger than ${Math.round(MAX_AUDIO_BYTES / (1024 * 1024))} MB. Use a shorter recording.`
        });
        return;
      }
      let ai;
      try {
        ai = getGeminiClient();
      } catch (configErr) {
        const classified2 = classifyGeminiError(configErr, "transcription");
        res.status(classified2.status).json({ error: classified2.message });
        return;
      }
      let lastError = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await ai.models.generateContent({
            model: TRANSCRIBE_MODEL,
            contents: [
              {
                role: "user",
                parts: [
                  { text: TRANSCRIBE_PROMPT },
                  { inlineData: { mimeType, data: audioBase64 } }
                ]
              }
            ]
          });
          const raw = (response.text ?? "").trim();
          const text = raw.toLowerCase() === NO_SPEECH_MARKER ? "" : raw;
          res.json({ text, modelUsed: TRANSCRIBE_MODEL });
          return;
        } catch (err) {
          lastError = err;
          const classified2 = classifyGeminiError(err, "transcription");
          const isTransient = classified2.status === 502 || classified2.status === 503;
          if (attempt === 0 && isTransient) {
            await sleep(600);
            continue;
          }
          res.status(classified2.status).json({ error: classified2.message });
          return;
        }
      }
      const classified = classifyGeminiError(lastError, "transcription");
      res.status(classified.status).json({ error: classified.message });
    }
  );
  app.use(express2.json({ limit: "1mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/api/auth", createAuthRouter());
  app.post("/api/tts", requireAuthIfEnabled, async (req, res) => {
    const body = req.body ?? {};
    const text = typeof body.text === "string" ? body.text : "";
    const voiceName = typeof body.voiceName === "string" ? body.voiceName : "Kore";
    const styleId = typeof body.styleId === "string" ? body.styleId : "natural";
    const customStyleNote = typeof body.customStyleNote === "string" ? body.customStyleNote : "";
    let spec;
    try {
      spec = buildTtsSpec({ text, voiceName, styleId, customStyleNote });
    } catch (validationErr) {
      const msg = validationErr instanceof Error ? validationErr.message : "Invalid script input.";
      res.status(400).json({ error: msg });
      return;
    }
    let ai;
    try {
      ai = getGeminiClient();
    } catch (configErr) {
      const classified2 = classifyGeminiError(configErr);
      res.status(classified2.status).json({ error: classified2.message });
      return;
    }
    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: spec.model,
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: spec.text,
                  speechMetadata: {
                    style: spec.appliedStyle
                  }
                }
              ]
            }
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: spec.voiceName
                }
              }
            }
          }
        });
        const part = response.candidates?.[0]?.content?.parts?.find(
          (p) => p.inlineData?.data
        );
        const audioBase64 = part?.inlineData?.data;
        const mimeType = part?.inlineData?.mimeType || "audio/wav";
        if (!audioBase64) {
          throw new Error("The speech engine returned an empty audio response.");
        }
        res.json({
          audioBase64,
          mimeType,
          modelUsed: spec.model,
          voiceName: spec.voiceName,
          appliedStyle: spec.appliedStyle
        });
        return;
      } catch (err) {
        lastError = err;
        const classified2 = classifyGeminiError(err);
        const isTransient = classified2.status === 502 || classified2.status === 503;
        if (attempt === 0 && isTransient) {
          await sleep(600);
          continue;
        }
        res.status(classified2.status).json({ error: classified2.message });
        return;
      }
    }
    const classified = classifyGeminiError(lastError);
    res.status(classified.status).json({ error: classified.message });
  });
  app.use(
    (err, _req, res, next) => {
      if (err?.type === "entity.too.large") {
        res.status(413).json({ error: "That upload is too large. Use a shorter recording." });
        return;
      }
      if (err?.type === "entity.parse.failed") {
        res.status(400).json({ error: "The request could not be read." });
        return;
      }
      next(err);
    }
  );
  return app;
}

// server/vercel.ts
var vercel_default = createApp();
export {
  vercel_default as default
};
