<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2eeb74db-dfa7-4178-8158-37744864a98e

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Google sign-in

The app supports "Sign in with Google" (Google Identity Services). Users sign in from the top bar; the server verifies Google's ID token and sets a signed, HttpOnly session cookie (7 days).

**Setup**

1. In [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**. (If prompted, configure the OAuth consent screen first.)
2. Under **Authorized JavaScript origins**, add every origin the app is served from, e.g. `http://localhost:3000` and your deployed URL (the `APP_URL`). No redirect URIs are needed.
3. Set these in `.env.local` (or the Secrets panel in AI Studio):
   - `GOOGLE_CLIENT_ID` – the client ID from step 1
   - `SESSION_SECRET` – a long random string (see `.env.example`)
   - `REQUIRE_AUTH=true` – *optional*; makes speech generation and transcription require sign-in. By default sign-in is optional.
4. Install the new dependency (`google-auth-library`) and restart: `npm install && npm run dev`

If `GOOGLE_CLIENT_ID` is not set, the sign-in button is hidden and the app behaves exactly as before.

**Endpoints:** `GET /api/auth/config`, `GET /api/auth/me`, `POST /api/auth/google`, `POST /api/auth/logout`. Server code lives in `server/auth.ts`.

## Deploy to Vercel

The Express API runs on Vercel as a single serverless function (`api/index.js`), and the Vite build is served as static files.

1. Push this project to a GitHub repo and **Import** it at https://vercel.com/new (framework preset: *Other* or *Vite*; `vercel.json` sets the install/build commands).
2. Name the project what you want the domain to be (`<name>.vercel.app`), or add a custom domain under **Settings → Domains**.
3. Add **Environment Variables** (Settings → Environment Variables):
   - `GEMINI_API_KEY`
   - `GOOGLE_CLIENT_ID`
   - `SESSION_SECRET` — **required on Vercel**. Without it every serverless instance invents its own secret and logins will randomly fail.
   - `REQUIRE_AUTH` — optional
4. In Google Cloud Console, add your deployed origin (e.g. `https://<name>.vercel.app`) to the OAuth client's **Authorized JavaScript origins**.
5. Deploy.

**Notes**

- `api/index.js` is generated from `server/` code. After changing anything in `server/` or `src/utils/tts.ts`, run `npm run build:api` and commit the result.
- Vercel limits a function's response to ~4.5 MB. Speech is returned as base64 audio, so very long scripts (roughly more than a minute of audio) can fail on Vercel. Keep scripts short, or lower `MAX_SCRIPT_CHARS` in `src/data/voices.ts`.
- Function timeout is set to 60s in `vercel.json`.

## Speech to text

The Script Studio has a **Dictate** button (records from the microphone) and a **Transcribe audio file** button (MP3, M4A, WAV, OGG/WebM, AAC, FLAC). Audio is sent to `POST /api/transcribe`, transcribed by Gemini in the language that is spoken, and inserted into the script at the cursor, ready to be spoken in any voice.

- Uses the same `GEMINI_API_KEY`. The model defaults to `gemini-3.8-flash`; set `GEMINI_TRANSCRIBE_MODEL` to use another Gemini model that accepts audio.
- Limits: 3 MB per clip (about 3 minutes of MP3) and 5 minutes per microphone recording. The cap keeps requests under Vercel's ~4.5 MB body limit; raise `MAX_AUDIO_BYTES` in `src/data/transcribe.ts` when self-hosting.
- Recording needs HTTPS (or `localhost`) and microphone permission.
- Anyone who can open the site can use your Gemini quota through this endpoint. Set `REQUIRE_AUTH=true` to restrict it to signed-in users.
- After changing server code, run `npm run build:api` and commit `api/index.js` (Vercel serves that bundle).
