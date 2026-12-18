import crypto from 'node:crypto';
import net from 'node:net';
import type { NextFunction, Request, Response } from 'express';
import {
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  openReadOnlyMarketplaceDb,
  setOmniverseSetting,
} from '../db/omniverseDb.ts';

export interface OmniverseAuthActor {
  actorId: string;
  name: string;
  email: string;
  role: 'admin';
  authMethod: 'omniverse_key' | 'session_token' | 'claimed_passcode';
}

export interface OmniverseAuthedRequest extends Request {
  omniverseActor?: OmniverseAuthActor;
}

const RUNTIME_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const OMNIVERSE_MEMORY_SESSIONS = new Map<string, { actor: OmniverseAuthActor; expiresAt: number }>();

function hashScryptPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPasscode(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function getOmniverseAuthConfigurationState(): {
  envAdminKeyConfigured: boolean;
  claimedAdminConfigured: boolean;
  requiresInitialSetup: boolean;
} {
  initOmniverseDatabase();
  const envKey = (process.env.OMNIVERSE_ADMIN_KEY || '').trim();
  const claimedHash = getOmniverseSetting('omniverse_admin_pass_hash', '');
  return {
    envAdminKeyConfigured: envKey.length >= 8,
    claimedAdminConfigured: claimedHash.includes(':'),
    requiresInitialSetup: envKey.length < 8 && !claimedHash.includes(':'),
  };
}

export function claimOrLoginOmniverseAdmin(params: {
  passcode: string;
  mode: 'claim' | 'login';
  email?: string;
}): { ok: boolean; token?: string; actor?: OmniverseAuthActor; error?: string } {
  initOmniverseDatabase();
  const passcode = String(params.passcode || '').trim();
  if (passcode.length < 8) {
    return { ok: false, error: 'Passcode must be at least 8 characters.' };
  }

  const envKey = (process.env.OMNIVERSE_ADMIN_KEY || '').trim();
  const existingHash = getOmniverseSetting('omniverse_admin_pass_hash', '');

  if (params.mode === 'claim') {
    if (envKey.length >= 8 || existingHash.includes(':')) {
      return { ok: false, error: 'Omniverse Admin access is already configured. Please sign in.' };
    }
    const newHash = hashScryptPasscode(passcode);
    setOmniverseSetting('omniverse_admin_pass_hash', newHash);
    logOmniverseAudit({
      actor: params.email || 'omniverse-owner',
      actorRole: 'admin',
      action: 'omniverse_admin_claimed',
      entityType: 'omniverse_settings',
      entityId: 'omniverse_admin_pass_hash',
    });
  } else {
    let valid = false;
    if (envKey.length >= 8) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envKey);
      valid = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else if (existingHash.includes(':')) {
      valid = verifyScryptPasscode(passcode, existingHash);
    }
    if (!valid) {
      return { ok: false, error: 'Invalid Omniverse administrator passcode.' };
    }
  }

  const token = crypto
    .createHmac('sha256', process.env.OMNIVERSE_SESSION_SECRET || RUNTIME_SESSION_SECRET)
    .update(`${Date.now()}:${crypto.randomBytes(16).toString('hex')}`)
    .digest('hex');

  const actor: OmniverseAuthActor = {
    actorId: 'omniverse-owner',
    name: 'FINDIT OMNIVERSE Owner',
    email: params.email || 'AschenakiTassew69@gmail.com',
    role: 'admin',
    authMethod: envKey.length >= 8 ? 'omniverse_key' : 'claimed_passcode',
  };

  OMNIVERSE_MEMORY_SESSIONS.set(token, {
    actor,
    expiresAt: Date.now() + 1000 * 60 * 60 * 12,
  });

  return { ok: true, token, actor };
}

export function resolveOmniverseActorFromRequest(req: Request): OmniverseAuthActor | null {
  const auth = req.headers.authorization || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const headerKey = String(req.headers['x-omniverse-key'] || '').trim();
  const candidate = bearer || headerKey;
  if (!candidate) return null;

  // 1. Check OMNIVERSE_ADMIN_KEY directly if configured
  const envKey = (process.env.OMNIVERSE_ADMIN_KEY || '').trim();
  if (envKey.length >= 8) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envKey);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return {
        actorId: 'omniverse-env-admin',
        name: 'Omniverse API Key Admin',
        email: 'admin@findit-ethio.local',
        role: 'admin',
        authMethod: 'omniverse_key',
      };
    }
  }

  // 2. Check in-memory Omniverse session token
  const memSess = OMNIVERSE_MEMORY_SESSIONS.get(candidate);
  if (memSess) {
    if (memSess.expiresAt > Date.now()) {
      return memSess.actor;
    }
    OMNIVERSE_MEMORY_SESSIONS.delete(candidate);
  }

  // 3. Read-only check against existing marketplace admin session token (zero DB writes)
  const legacyDb = openReadOnlyMarketplaceDb();
  if (legacyDb) {
    try {
      const tokenHash = crypto.createHash('sha256').update(candidate).digest('hex');
      const row = legacyDb
        .prepare(
          `SELECT u.id, u.name, u.email, u.role, u.suspended
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
        )
        .get(tokenHash) as
        | { id: number; name: string; email: string; role: string; suspended: number }
        | undefined;
      if (row && !row.suspended && row.role === 'admin') {
        return {
          actorId: `user_${row.id}`,
          name: row.name,
          email: row.email,
          role: 'admin',
          authMethod: 'session_token',
        };
      }
    } catch {
      // ignore if sessions table unavailable
    } finally {
      legacyDb.close();
    }
  }

  return null;
}

export function requireOmniverseAdmin(req: OmniverseAuthedRequest, res: Response, next: NextFunction): void {
  const actor = resolveOmniverseActorFromRequest(req);
  if (!actor) {
    res.status(401).json({
      error: 'Omniverse Admin authentication required.',
      authState: getOmniverseAuthConfigurationState(),
    });
    return;
  }
  req.omniverseActor = actor;
  next();
}

/**
 * Blocks SSRF attempts against loopback, private RFC1918 networks, link-local metadata, and internal hosts.
 */
export function isSafeExternalHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host) return false;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host.endsWith('.internal') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    if (net.isIP(host)) {
      if (
        host.startsWith('10.') ||
        host.startsWith('127.') ||
        host.startsWith('192.168.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export function getExternalCredentialHealth(): Array<{
  service: string;
  envKeys: string[];
  connected: boolean;
  status: 'CONNECTED' | 'NOT_CONFIGURED';
  detail: string;
}> {
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim());
  const hasOpenAi = Boolean((process.env.OPENAI_API_KEY || '').trim());
  const hasAnthropic = Boolean((process.env.ANTHROPIC_API_KEY || '').trim());
  const hasGmailOauth = Boolean((process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN || '').trim());
  const hasResend = Boolean((process.env.RESEND_API_KEY || '').trim() && (process.env.EMAIL_FROM || '').trim());
  const hasGsc = Boolean((process.env.GOOGLE_SITE_VERIFICATION || '').trim());

  return [
    {
      service: 'Google Gemini Gateway',
      envKeys: ['GEMINI_API_KEY'],
      connected: hasGemini,
      status: hasGemini ? 'CONNECTED' : 'NOT_CONFIGURED',
      detail: hasGemini ? 'Configured on server environment' : 'Set GEMINI_API_KEY for AI generation & grounded discovery',
    },
    {
      service: 'Gmail Approved Outreach',
      envKeys: ['OMNIVERSE_GMAIL_ACCESS_TOKEN', 'OMNIVERSE_GMAIL_FROM'],
      connected: hasGmailOauth,
      status: hasGmailOauth ? 'CONNECTED' : 'NOT_CONFIGURED',
      detail: hasGmailOauth
        ? 'Authorized Gmail token configured'
        : hasResend
          ? 'Resend fallback configured; Gmail OAuth token optional'
          : 'Configure OMNIVERSE_GMAIL_ACCESS_TOKEN or RESEND_API_KEY to send approved outreach',
    },
    {
      service: 'OpenAI Optional Adapter',
      envKeys: ['OPENAI_API_KEY'],
      connected: hasOpenAi,
      status: hasOpenAi ? 'CONNECTED' : 'NOT_CONFIGURED',
      detail: hasOpenAi ? 'Ready as secondary provider' : 'Optional — Gemini handles tasks within free budget',
    },
    {
      service: 'Anthropic Claude Optional Adapter',
      envKeys: ['ANTHROPIC_API_KEY'],
      connected: hasAnthropic,
      status: hasAnthropic ? 'CONNECTED' : 'NOT_CONFIGURED',
      detail: hasAnthropic ? 'Ready as secondary provider' : 'Optional — Gemini handles tasks within free budget',
    },
    {
      service: 'Google Search Console Verification',
      envKeys: ['GOOGLE_SITE_VERIFICATION'],
      connected: hasGsc,
      status: hasGsc ? 'CONNECTED' : 'NOT_CONFIGURED',
      detail: hasGsc ? 'Search Console verification configured' : 'Optional for Search Console indexing sync',
    },
  ];
}
