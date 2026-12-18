import crypto from 'node:crypto';
import type { NextFunction, Request, Response, Router } from 'express';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';

/**
 * Google sign-in (Google Identity Services, ID-token flow).
 *
 * 1. The browser renders Google's button and receives a signed ID token.
 * 2. The token is POSTed to /api/auth/google, where it is verified against
 *    GOOGLE_CLIENT_ID using Google's public keys.
 * 3. On success the server sets a signed, HttpOnly session cookie.
 *
 * The session is stateless (HMAC-signed JSON), so there is no database or
 * session store to run.
 */

export interface SessionUser {
  id: string; // Google "sub" – stable per Google account
  email: string;
  name: string;
  picture?: string;
}

interface SessionPayload extends SessionUser {
  exp: number; // unix seconds
}

const COOKIE_NAME = 'cadence_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim() || '';
const REQUIRE_AUTH = process.env.REQUIRE_AUTH === 'true';
const isProduction = process.env.NODE_ENV === 'production';

let sessionSecret = process.env.SESSION_SECRET?.trim() || '';
if (!sessionSecret) {
  // Fall back to a random per-process secret so local dev works out of the box.
  // Sessions will not survive a restart (or work across multiple instances).
  sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn(
    '[auth] SESSION_SECRET is not set. Using a temporary secret; users will be signed out on every restart.'
  );
}

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

// ---------------------------------------------------------------------------
// Signed cookie helpers
// ---------------------------------------------------------------------------

function sign(value: string): string {
  return crypto.createHmac('sha256', sessionSecret).update(value).digest('base64url');
}

function encodeSession(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

function decodeSession(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;

  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expected = sign(body);

  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now() / 1000) return null;
    if (typeof payload.id !== 'string' || typeof payload.email !== 'string') return null;
    return {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
    };
  } catch {
    return null;
  }
}

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: isProduction,
  path: '/',
};

// ---------------------------------------------------------------------------
// Public middleware
// ---------------------------------------------------------------------------

export function getSessionUser(req: Request): SessionUser | null {
  return decodeSession(readCookie(req, COOKIE_NAME));
}

/**
 * Guards a route. It only enforces anything when REQUIRE_AUTH=true, so
 * sign-in stays optional unless you opt in.
 */
export function requireAuthIfEnabled(req: Request, res: Response, next: NextFunction): void {
  if (!REQUIRE_AUTH) {
    next();
    return;
  }
  if (!getSessionUser(req)) {
    res.status(401).json({ error: 'Please sign in with Google to use this feature.' });
    return;
  }
  next();
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

export function createAuthRouter(): Router {
  const router = express.Router();

  // Tells the client whether Google sign-in is available, and which client ID to use.
  router.get('/config', (_req, res) => {
    res.json({
      googleClientId: GOOGLE_CLIENT_ID || null,
      requireAuth: REQUIRE_AUTH,
    });
  });

  router.get('/me', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ user: getSessionUser(req) });
  });

  router.post('/google', async (req, res) => {
    if (!googleClient) {
      res.status(503).json({ error: 'Google sign-in is not configured on the server.' });
      return;
    }

    const credential = typeof req.body?.credential === 'string' ? req.body.credential : '';
    if (!credential) {
      res.status(400).json({ error: 'Missing Google credential.' });
      return;
    }

    try {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload();

      if (!payload?.sub || !payload.email) {
        res.status(401).json({ error: 'Google did not return an email for this account.' });
        return;
      }
      if (!payload.email_verified) {
        res.status(401).json({ error: 'Your Google email address is not verified.' });
        return;
      }

      const user: SessionUser = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || payload.email,
        picture: payload.picture,
      };

      const token = encodeSession({
        ...user,
        exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
      });
      res.cookie(COOKIE_NAME, token, {
        ...cookieOptions,
        maxAge: SESSION_TTL_SECONDS * 1000,
      });
      res.json({ user });
    } catch (err) {
      console.error('[auth] Google token verification failed:', err);
      res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.' });
    }
  });

  router.post('/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions);
    res.json({ ok: true });
  });

  return router;
}
