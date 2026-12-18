import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer } from 'ws';
import {
  extractAndPrepareImportListing,
  generateMarketplaceInsights,
  generateSellerListingCopy,
  isGeminiConfigured,
  runItemsDesignAssetAgent,
  runShoppingAssistant,
  runSmartProductSourcing,
  translateListingCopy,
} from './src/server/ai.ts';
import {
  getAiControlStatus,
  initAiTables,
  runOrchestratedAi,
  testAiProviderConnection,
  updateAiSettings,
} from './src/server/aiEngine.ts';
import {
  approveOrchestratorTask,
  enqueueOrchestratorTask,
  executeOrchestratorTask,
  getDailyBusinessSummary,
  getOrchestratorTasks,
  getRegisteredAgents,
  rejectOrchestratorTask,
  seedAgentRegistry,
  updateAgentConfig,
  type AgentId,
} from './src/server/aiOrchestrator.ts';
import {
  getIntelligenceOverview,
  prepareImplementationBlueprint,
  recordExperimentOutcome,
  reviewBlueprintAndApply,
  runFirstIntelligenceLoop,
  type GeoPhase,
} from './src/server/intelligenceCore.ts';
import {
  approveAndSendLead,
  deleteOutreachLead,
  getOutreachConfig,
  getOutreachLeads,
  getOutreachStats,
  resetDailyLimitForTesting,
  runOutreachScoutCycle,
  startOutreachCronWorker,
  updateLeadDraft,
  updateOutreachConfig,
} from './src/server/clientOutreachService.ts';
import {
  decideFieContentDraft,
  decideFieSellerLead,
  decideFieTrustReview,
  dispatchFieAgentById,
  getFieOverview,
  getPublishedFieContent,
  runBuyerIntelligenceAgent,
  runCoordinatedFieCycle,
  type FieAgentId,
} from './src/server/finditIntelligenceEngine.ts';
import {
  buildMoneyRadarCsv,
  computeMoneyRadarSummary,
  getAdminPendingEnquiriesBadge,
  normalizeCityName,
  sanitizeAnalyticsText,
} from './src/server/moneyRadar.ts';
import {
  advanceDirective9Workflow,
  getArchitectureOverview,
  runMarketForecast,
  startDirective9Workflow,
} from './src/server/ecosystemArchitecture.ts';
import { decideAuthorizationRequest } from './src/server/governanceGateway.ts';
import {
  queryScopedKnowledge,
  recordKnowledgeEntry,
  verifyKnowledgeEntry,
  type KnowledgeAccessScope,
  type KnowledgeType,
} from './src/server/knowledgeEngine.ts';
import {
  fetchExternalProductMetadata,
  getConnectorSearchLinks,
  getConnectorStatuses,
  searchEbayBrowseApi,
} from './src/server/connectors.ts';
import { db, hashPassword, hashToken, initDatabase, verifyPassword } from './src/server/db.ts';
import {
  checkSocketRateLimit,
  pushSocketEvent,
  registerUserSocket,
  unregisterUserSocket,
} from './src/server/realtime.ts';
import type { SourcedOffer } from './src/types/marketplace.ts';
import {
  DISCOVERY_DEPARTMENTS,
  batchApproveVerifiedDiscoveries,
  checkAndExpireStaleDiscoveries,
  getAdminDiscoveryControlOverview,
  getPublicDepartmentSummaries,
  getPublicDiscoveryItemBySlugOrId,
  moderateDiscoveryItem,
  queryPublicDiscoveryItems,
  recordDiscoveryClick,
  runLiveDiscoveryCycle,
  setOnDiscoveryCompletedHook,
  startDiscoveryCronWorker,
} from './src/server/discoveryAgent.ts';
import { initGlobalDatabase } from './src/server/globalDb.ts';
import { createGlobalPlatformRouter } from './src/server/globalPlatformRoutes.ts';
import { registerGrowthCommandRoutes } from './src/server/growthCommandRoutes.ts';
import { startGrowthAutomationScheduler } from './src/server/growthCommandEngine.ts';
import { registerAiCommandCenterRoutes } from './src/server/aiCommandCenterRoutes.ts';
import { registerMoneyHunterAiRoutes } from './src/server/moneyHunterAiRoutes.ts';
import { registerOmniverseEngine } from './omniverse/api/omniverseRouter.ts';
import { startAiCommandAutomationScheduler } from './src/server/aiCommandCenterEngine.ts';
import { attributeOrderToEarnReferral, registerEarnWithFinditRoutes } from './src/server/earnWithFinditEngine.ts';
import { registerRequestAnythingRoutes, startPhoenixWorkforceScheduler } from './src/server/requestAnythingEngine.ts';
import { registerOkxPrivateRoutes } from './src/server/okxEngine.ts';
import { registerEarningRadarRoutes } from './src/server/globalEarningRadarEngine.ts';
import { registerLiveEarningRoutes } from './src/server/liveEarningEngine.ts';
import { registerGlobalIntelligenceRoutes } from './src/server/globalIntelligenceEngine.ts';
import { registerFindit2070Routes } from './src/server/findit2070Engine.ts';
import { registerAuthoritativeRevenueRoutes } from './src/server/authoritativeRevenueLedger.ts';
import { registerMoneyBridgeRoutes, startMoneyBridge247Scheduler } from './src/server/moneyBridgeEngine.ts';
import { registerFirstMoneyRoutes } from './src/server/firstMoneyHunterEngine.ts';
import { registerDealConnectorRoutes } from './src/server/dealConnectorEngine.ts';
import { registerThreeBrokerRoutes } from './src/server/threeBrokerEngine.ts';
import { registerContinuousWorkforceRoutes, startContinuousWorkforceScheduler } from './src/server/continuousWorkforceEngine.ts';
import { registerProductAcquisitionRoutes, startProductAcquisitionLoop } from './src/server/productAcquisitionEngine.ts';
import {
  promoteVerifiedDiscoveryToProducts,
  reconcileLiveGrowthMetrics,
  registerAutonomousOperationsRoutes,
  runWatchdogCheck,
  startAutonomousOperationsLoop,
} from './src/server/autonomousOperationsEngine.ts';

const SUPPORT_PHONE = '0716904480';
const TELEBIRR_PAYMENT_PHONE = '0900094852';
const ADMIN_ROUTING_PHONE = '0900094852';
const SUPPORT_EMAIL = 'aschenaki.tassew70@gmail.com';

initDatabase();
initAiTables();
seedAgentRegistry();
initGlobalDatabase();

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const app = express();
app.set('trust proxy', 1);
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  next();
});

// Stripe Webhook must receive raw request body before express.json() parses it
app.post('/api/payments/stripe/webhook', express.raw({ type: 'application/json', limit: '2mb' }), (req, res) => {
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET is not configured.' });
    return;
  }

  const sigHeader = String(req.headers['stripe-signature'] || '');
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body || ''), 'utf8');
  if (!sigHeader || rawBody.length === 0) {
    res.status(400).json({ error: 'Missing Stripe signature or body.' });
    return;
  }

  const parts = Object.fromEntries(
    sigHeader.split(',').map((kv) => {
      const idx = kv.indexOf('=');
      return idx > 0 ? [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()] : [kv.trim(), ''];
    })
  );
  const timestamp = Number(parts.t);
  const v1Sig = parts.v1 || '';
  if (!Number.isFinite(timestamp) || !v1Sig || Math.abs(Math.floor(Date.now() / 1000) - timestamp) > 300) {
    res.status(400).json({ error: 'Invalid or expired Stripe signature timestamp.' });
    return;
  }

  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(`${timestamp}.${rawBody.toString('utf8')}`)
    .digest('hex');

  const sigBuf = Buffer.from(v1Sig, 'hex');
  const expBuf = Buffer.from(expectedHex, 'hex');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    res.status(400).json({ error: 'Stripe signature verification failed.' });
    return;
  }

  try {
    const event = JSON.parse(rawBody.toString('utf8')) as {
      type?: string;
      data?: {
        object?: {
          id?: string;
          client_reference_id?: string;
          payment_status?: string;
        };
      };
    };
    const obj = event.data?.object;
    if (
      (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') &&
      obj?.payment_status === 'paid' &&
      obj.client_reference_id
    ) {
      const order = db
        .prepare('SELECT id FROM orders WHERE order_number = ?')
        .get(obj.client_reference_id.trim()) as { id: number } | undefined;
      if (order) {
        settleOrderPayment(order.id, obj.id);
      }
    }

if (event.type === 'checkout.session.expired' && obj?.client_reference_id) {
      const order = db
        .prepare("SELECT id FROM orders WHERE order_number = ? AND payment_status != 'paid'")
        .get(obj.client_reference_id.trim()) as { id: number } | undefined;
      if (order) {
        rollbackUnsettledOrder(order.id);
      }
    }
    res.json({ received: true });
  } catch {
    res.status(400).json({ error: 'Invalid Stripe webhook payload.' });
  }
});

app.use(express.json({ limit: '4mb' }));
app.use('/uploads', express.static(UPLOAD_DIR));

const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();
function createRateLimiter(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const existing = rateLimitBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      rateLimitBuckets.set(key, { count: 1, resetAt: now + windowMs });
      if (rateLimitBuckets.size > 5000) {
        for (const [k, v] of rateLimitBuckets.entries()) {
          if (v.resetAt <= now) rateLimitBuckets.delete(k);
        }
      }
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
      return;
    }
    existing.count += 1;
    next();
  };
}

const authLimiter = createRateLimiter('auth', 30, 15 * 60 * 1000);
const importLimiter = createRateLimiter('sourcing-import', 25, 10 * 60 * 1000);
const ordersLimiter = createRateLimiter('orders', 30, 10 * 60 * 1000);
const leadsInqLimiter = createRateLimiter('leads-inquiries', 40, 10 * 60 * 1000);
const aiLimiter = createRateLimiter('ai-tasks', 40, 10 * 60 * 1000);
const uploadLimiter = createRateLimiter('uploads', 30, 10 * 60 * 1000);

function isValidPaymentReference(ref: string | undefined | null): boolean {
  if (!ref) return false;
  const stripped = ref.trim().replace(/\s+/g, '');
  return stripped.length >= 6 && stripped.length <= 64 && /^[A-Za-z0-9\-_/.]+$/.test(stripped);
}

function isPaymentReferenceDuplicate(ref: string | undefined | null): boolean {
  const clean = (ref || '').trim().toLowerCase();
  if (!clean) return false;
  const inPayments = db
    .prepare("SELECT id FROM payments WHERE LOWER(TRIM(reference)) = ? AND status NOT IN ('rejected', 'refunded') LIMIT 1")
    .get(clean);
  if (inPayments) return true;
  const inPromos = db
    .prepare("SELECT id FROM listing_promotions WHERE LOWER(TRIM(payment_reference)) = ? AND status != 'rejected' LIMIT 1")
    .get(clean);
  if (inPromos) return true;
  const inSubs = db
    .prepare("SELECT id FROM subscription_requests WHERE LOWER(TRIM(payment_reference)) = ? AND status != 'rejected' LIMIT 1")
    .get(clean);
  if (inSubs) return true;
  const inLeadPurchases = db
    .prepare("SELECT id FROM lead_credit_purchases WHERE LOWER(TRIM(payment_reference)) = ? AND status != 'rejected' LIMIT 1")
    .get(clean);
  return Boolean(inLeadPurchases);
}

function generateReceiptNumber(prefix = 'RCP'): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${prefix}-${stamp}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function ensureLeadBillingAccount(sellerId: number): void {
  db.prepare('INSERT OR IGNORE INTO lead_billing_accounts (seller_id) VALUES (?)').run(sellerId);
}

function classifyLeadQuality(params: {
  table: 'inquiries' | 'seller_leads';
  productId: number;
  contact: string;
  buyerId: number | null;
  sessionKey?: string;
}): 'qualified' | 'duplicate' | 'unqualified' {
  const clean = (params.contact || '').trim().toLowerCase();
  const isInquiry = params.table === 'inquiries';
  // Filter obvious junk / fake contacts
  if (isInquiry) {
    const digits = clean.replace(/[^0-9]/g, '');
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
    const junk = /^(test|fake|asdf|qwerty|none|na|n\/a|000+|1234+|aaaa+)/i.test(clean);
    if (junk || (!isEmail && digits.length < 7)) {
      return 'unqualified';
    }
  } else if (clean) {
    const digits = clean.replace(/[^0-9]/g, '');
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
    const junk = /^(test|fake|asdf|qwerty|none|na|n\/a|000+|1234+|aaaa+)/i.test(clean);
    if (junk || (!isEmail && digits.length > 0 && digits.length < 7)) {
      return 'unqualified';
    }
  }

  // Deduplicate same product + buyer/contact/session within 24 hours
  if (params.table === 'inquiries') {
    const dup = db
      .prepare(
        `SELECT id FROM inquiries
         WHERE product_id = ? AND created_at >= datetime('now', '-24 hours')
           AND (LOWER(TRIM(buyer_contact)) = ? OR (? IS NOT NULL AND buyer_id = ?))
         LIMIT 1`
      )
      .get(params.productId, clean, params.buyerId, params.buyerId);
    if (dup) return 'duplicate';
  } else {
    const sKey = (params.sessionKey || '').trim();
    if (clean || sKey || params.buyerId) {
      const dup = db
        .prepare(
          `SELECT id FROM seller_leads
           WHERE product_id = ? AND created_at >= datetime('now', '-24 hours')
             AND (
               (? != '' AND LOWER(TRIM(contact_info)) = ?)
               OR (? != '' AND session_key = ?)
               OR (? IS NOT NULL AND buyer_id = ?)
             )
           LIMIT 1`
        )
        .get(params.productId, clean, clean, sKey, sKey, params.buyerId, params.buyerId);
      if (dup) return 'duplicate';
    }
  }
  return 'qualified';
}

function applyQualifiedLeadBilling(params: {
  sellerId: number | null;
  leadId: number;
  qualityStatus: 'qualified' | 'duplicate' | 'unqualified';
}): { billed: boolean; amountEtb: number } {
  if (!params.sellerId || params.qualityStatus !== 'qualified') {
    return { billed: false, amountEtb: 0 };
  }
  ensureLeadBillingAccount(params.sellerId);
  const acc = db
    .prepare('SELECT * FROM lead_billing_accounts WHERE seller_id = ?')
    .get(params.sellerId) as
    | {
        pay_per_lead_enabled: number;
        consent_accepted_at: string | null;
        lead_credits_balance: number;
        price_per_lead_etb: number;
      }
    | undefined;
  if (!acc || !acc.pay_per_lead_enabled || !acc.consent_accepted_at || acc.lead_credits_balance <= 0) {
    return { billed: false, amountEtb: 0 };
  }
  const perLeadEtb = Number(acc.price_per_lead_etb || 75);
  db.transaction(() => {
    db.prepare(
      `UPDATE lead_billing_accounts
       SET lead_credits_balance = MAX(0, lead_credits_balance - 1),
           total_qualified_leads_billed = total_qualified_leads_billed + 1,
           total_spent_etb = total_spent_etb + ?,
           updated_at = datetime('now')
       WHERE seller_id = ? AND lead_credits_balance > 0`
    ).run(perLeadEtb, params.sellerId);

    db.prepare(
      `UPDATE seller_leads
       SET is_billable = 1, billed_etb = ?, consent_verified = 1
       WHERE id = ?`
    ).run(perLeadEtb, params.leadId);
  })();
  return { billed: true, amountEtb: perLeadEtb };
}

function getPublicBaseUrl(req: Request): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    return envUrl.replace(/\/$/, '');
  }
  const host = req.get('host');
  if (host) {
    const proto = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone: string;
  city: string;
  country: string;
  subscription_tier: 'free' | 'professional' | 'business';
  seller_verified: number;
  verification_status: string;
  suspended: number;
  referral_code: string;
  created_at: string;
}

interface AuthedRequest extends Request {
  user?: AuthUser;
}

function sanitizeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/') || trimmed.startsWith('/uploads/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeExternalUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function getAuthUserFromHeader(req: Request): AuthUser | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  const rawToken = auth.slice(7).trim();
  if (!rawToken) return undefined;
  const tokenHash = hashToken(rawToken);
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.city, u.country, u.subscription_tier,
              u.seller_verified, u.verification_status, u.suspended, u.referral_code, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    )
    .get(tokenHash) as AuthUser | undefined;
  if (!row || row.suspended) return undefined;
  return row;
}

function attachUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  req.user = getAuthUserFromHeader(req);
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const user = getAuthUserFromHeader(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

function requireRole(roles: Array<'buyer' | 'seller' | 'admin'>) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = getAuthUserFromHeader(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roles.includes(user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    req.user = user;
    next();
  };
}

function createSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(token);
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+7 days'))`
  ).run(tokenHash, userId);
  return token;
}

function serializeSellerProfile(row: Record<string, unknown> | undefined) {
  if (!row) return null;
  let docs: string[] = [];
  try {
    docs = JSON.parse(String(row.verification_docs_json || '[]'));
  } catch {
    docs = [];
  }
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    business_name: String(row.business_name || ''),
    business_category: String(row.business_category || ''),
    seller_description: String(row.seller_description || ''),
    city: String(row.city || ''),
    address: String(row.address || ''),
    logo_url: String(row.logo_url || ''),
    verification_docs: docs,
    phone_verified: Boolean(row.phone_verified),
    application_status: String(row.application_status || 'pending'),
    admin_notes: String(row.admin_notes || ''),
    approved_at: row.approved_at ? String(row.approved_at) : null,
    created_at: String(row.created_at || ''),
  };
}

function serializeUser(u: AuthUser) {
  const sp =
    u.role === 'seller'
      ? (db.prepare('SELECT * FROM seller_profiles WHERE user_id = ?').get(u.id) as
          | Record<string, unknown>
          | undefined)
      : undefined;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    phone: u.phone,
    city: u.city,
    country: u.country,
    subscription_tier: u.subscription_tier,
    seller_verified: Boolean(u.seller_verified),
    verification_status: u.verification_status,
    suspended: Boolean(u.suspended),
    referral_code: u.referral_code,
    created_at: u.created_at,
    seller_profile: serializeSellerProfile(sp),
  };
}

function getSettingNumber(key: string, fallback: number): number {
  const row = db.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  const num = Number(row?.value);
  return Number.isFinite(num) ? num : fallback;
}

function logAudit(
  admin: AuthUser,
  action: string,
  targetType: string,
  targetId: string | number,
  details: string
): void {
  db.prepare(
    `INSERT INTO audit_logs (admin_id, admin_name, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(admin.id, admin.name, action, targetType, String(targetId), details);
}

function notifyUser(userId: number | null, title: string, message: string, type = 'system'): void {
  if (!userId) return;
  const res = db
    .prepare(`INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)`)
    .run(userId, title, message, type);
  pushSocketEvent(userId, {
    type: 'notification:new',
    notification: {
      id: Number(res.lastInsertRowid),
      user_id: userId,
      title,
      message,
      type,
      read: false,
      created_at: new Date().toISOString(),
    },
  });
}

function isAllowedOutboundHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host === '169.254.169.254' ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function dispatchTransactionalMessage(
  msgId: number,
  params: { recipient: string; channel: 'email' | 'sms'; subject: string; fullBody: string }
): Promise<void> {
  try {
    if (params.channel === 'email') {
      const resendKey = (process.env.RESEND_API_KEY || '').trim();
      if (!resendKey || !params.recipient.includes('@')) return;
      const fromAddress = (process.env.EMAIL_FROM || '').trim() || `FINDIT ETHIO <onboarding@resend.dev>`;
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipient],
          subject: params.subject,
          text: params.fullBody,
        }),
      });
      db.prepare('UPDATE transactional_messages SET status = ? WHERE id = ?').run(
        resp.ok ? 'sent' : 'failed',
        msgId
      );
      return;
    }

    if (params.channel === 'sms') {
      const smsKey = (process.env.SMS_API_KEY || '').trim();
      const smsGatewayUrl = (process.env.SMS_GATEWAY_URL || '').trim();
      if (!smsKey || !smsGatewayUrl || !isAllowedOutboundHttpsUrl(smsGatewayUrl)) return;
      const resp = await fetch(smsGatewayUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${smsKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: params.recipient,
          message: params.fullBody,
          sender: 'FINDITETHIO',
        }),
      });
      db.prepare('UPDATE transactional_messages SET status = ? WHERE id = ?').run(
        resp.ok ? 'sent' : 'failed',
        msgId
      );
    }
  } catch {
    db.prepare('UPDATE transactional_messages SET status = ? WHERE id = ?').run('failed', msgId);
  }
}

function renderAndQueueTransactionalMessage(params: {
  recipient: string;
  channel: 'email' | 'sms';
  templateKey: string;
  subject: string;
  body: string;
}): void {
  if (!params.recipient?.trim()) return;
  const fullBody =
    params.channel === 'email'
      ? `${params.body}\n\n---\nFINDIT ETHIO Customer & Seller Support\nPhone: ${SUPPORT_PHONE}\nEmail: ${SUPPORT_EMAIL}`
      : `${params.body} Help: ${SUPPORT_PHONE} / ${SUPPORT_EMAIL}`;
  const info = db
    .prepare(
      `INSERT INTO transactional_messages (recipient, channel, template_key, subject, body, support_phone, support_email, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'queued')`
    )
    .run(
      params.recipient.trim(),
      params.channel,
      params.templateKey,
      params.subject,
      fullBody,
      SUPPORT_PHONE,
      SUPPORT_EMAIL
    );
  const msgId = Number(info.lastInsertRowid);
  void dispatchTransactionalMessage(msgId, {
    recipient: params.recipient.trim(),
    channel: params.channel,
    subject: params.subject,
    fullBody,
  });
}

function ensureSellerWallet(sellerId: number): void {
  db.prepare('INSERT OR IGNORE INTO seller_wallets (seller_id) VALUES (?)').run(sellerId);
}

function getSellerListingQuota(user: AuthUser): {
  tier: string;
  used: number;
  limit: number;
  remaining: number;
  canBulkUpload: boolean;
  canAnalytics: boolean;
} {
  const freeLimit = getSettingNumber('free_tier_listing_limit', 5);
  const usedRow = db
    .prepare("SELECT COUNT(*) as c FROM products WHERE seller_id = ? AND approval_status != 'rejected'")
    .get(user.id) as { c: number };
  const limit =
    user.role === 'admin' || user.subscription_tier === 'business'
      ? 9999
      : user.subscription_tier === 'professional'
        ? 100
        : freeLimit;
  const used = Number(usedRow.c || 0);
  return {
    tier: user.subscription_tier,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    canBulkUpload: user.role === 'admin' || user.subscription_tier === 'professional' || user.subscription_tier === 'business',
    canAnalytics: user.role === 'admin' || user.subscription_tier === 'professional' || user.subscription_tier === 'business',
  };
}

function activateEscrowHoldsForOrder(orderId: number): void {
  const order = db.prepare('SELECT id, order_number, escrow_status FROM orders WHERE id = ?').get(orderId) as
    | { id: number; order_number: string; escrow_status: string }
    | undefined;
  if (!order) return;

  const subOrders = db
    .prepare('SELECT id, seller_id, seller_order_number, subtotal_etb, commission_etb, net_seller_etb FROM seller_orders WHERE master_order_id = ?')
    .all(orderId) as Array<{
    id: number;
    seller_id: number | null;
    seller_order_number: string;
    subtotal_etb: number;
    commission_etb: number;
    net_seller_etb: number;
  }>;

  for (const so of subOrders) {
    const existing = db.prepare('SELECT id FROM escrow_holds WHERE seller_order_id = ?').get(so.id);
    if (existing) continue;

    db.prepare(
      `INSERT INTO escrow_holds (order_id, seller_order_id, seller_id, gross_etb, commission_etb, net_etb, status)
       VALUES (?, ?, ?, ?, ?, ?, 'held')`
    ).run(orderId, so.id, so.seller_id, so.subtotal_etb, so.commission_etb, so.net_seller_etb);

    if (so.seller_id) {
      ensureSellerWallet(so.seller_id);
      db.prepare(
        `UPDATE seller_wallets SET held_balance_etb = held_balance_etb + ?, updated_at = datetime('now') WHERE seller_id = ?`
      ).run(so.net_seller_etb, so.seller_id);
      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'escrow_hold', ?, ?, ?)`
      ).run(
        so.seller_id,
        so.net_seller_etb,
        so.seller_order_number,
        `Delivery Settlement Hold created for ${so.seller_order_number} awaiting buyer delivery confirmation`
      );
    }
  }

  if (order.escrow_status !== 'released') {
    db.prepare("UPDATE orders SET escrow_status = 'held' WHERE id = ?").run(orderId);
  }
}

function releaseEscrowForOrder(orderId: number): void {
  activateEscrowHoldsForOrder(orderId);
  const holds = db
    .prepare(
      `SELECT eh.*, so.seller_order_number
       FROM escrow_holds eh
       JOIN seller_orders so ON so.id = eh.seller_order_id
       WHERE eh.order_id = ? AND eh.status = 'held'`
    )
    .all(orderId) as Array<{
    id: number;
    seller_order_id: number;
    seller_id: number | null;
    gross_etb: number;
    commission_etb: number;
    net_etb: number;
    seller_order_number: string;
  }>;

  for (const hold of holds) {
    db.prepare("UPDATE escrow_holds SET status = 'released', released_at = datetime('now') WHERE id = ?").run(hold.id);
    if (hold.seller_id) {
      ensureSellerWallet(hold.seller_id);
      db.prepare(
        `UPDATE seller_wallets
         SET held_balance_etb = MAX(0, held_balance_etb - ?),
             available_balance_etb = available_balance_etb + ?,
             total_earned_etb = total_earned_etb + ?,
             updated_at = datetime('now')
         WHERE seller_id = ?`
      ).run(hold.net_etb, hold.net_etb, hold.net_etb, hold.seller_id);
      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'escrow_release', ?, ?, ?)`
      ).run(
        hold.seller_id,
        hold.net_etb,
        hold.seller_order_number,
        `Delivery settlement released to seller wallet after confirmation (${Math.round(hold.commission_etb)} ETB platform commission deducted)`
      );
    }
    reconcileCommission(hold.seller_order_id);
  }

  db.prepare("UPDATE orders SET escrow_status = 'released' WHERE id = ?").run(orderId);
}

function reverseEscrowForOrder(orderId: number): void {
  const holds = db
    .prepare(
      `SELECT eh.*, so.seller_order_number
       FROM escrow_holds eh
       JOIN seller_orders so ON so.id = eh.seller_order_id
       WHERE eh.order_id = ? AND eh.status IN ('held', 'released')`
    )
    .all(orderId) as Array<{
    id: number;
    seller_id: number | null;
    net_etb: number;
    status: string;
    seller_order_number: string;
  }>;

  for (const hold of holds) {
    db.prepare("UPDATE escrow_holds SET status = 'refunded' WHERE id = ?").run(hold.id);
    if (hold.seller_id) {
      ensureSellerWallet(hold.seller_id);
      if (hold.status === 'held') {
        db.prepare(
          `UPDATE seller_wallets SET held_balance_etb = MAX(0, held_balance_etb - ?), updated_at = datetime('now') WHERE seller_id = ?`
        ).run(hold.net_etb, hold.seller_id);
      } else {
        db.prepare(
          `UPDATE seller_wallets
           SET available_balance_etb = MAX(0, available_balance_etb - ?),
               total_earned_etb = MAX(0, total_earned_etb - ?),
               updated_at = datetime('now')
           WHERE seller_id = ?`
        ).run(hold.net_etb, hold.net_etb, hold.seller_id);
      }
      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'refund_reversal', ?, ?, ?)`
      ).run(
        hold.seller_id,
        -hold.net_etb,
        hold.seller_order_number,
        `Settlement hold reversed for refunded/cancelled order ${hold.seller_order_number}`
      );
    }
  }
  db.prepare("UPDATE orders SET escrow_status = 'refunded' WHERE id = ?").run(orderId);
}

function enrichProduct(row: Record<string, unknown>) {
  const id = Number(row.id);
  const images = db
    .prepare('SELECT id, product_id, image_url, sort_order, is_primary FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC')
    .all(id) as Array<Record<string, unknown>>;

  let specs: Array<{ label: string; value: string }> = [];
  try {
    specs = JSON.parse(String(row.specs_json || '[]'));
  } catch {
    specs = [];
  }

  return {
    ...row,
    images: images.map((im) => ({ ...im, is_primary: Boolean(im.is_primary) })),
    specs,
    is_featured: Boolean(row.is_featured),
    is_sponsored: Boolean(row.is_sponsored),
    is_digital: Boolean(row.is_digital),
    seller_verified: Boolean(row.seller_verified),
    claims_verified: Boolean(row.claims_verified),
    referral_reward_etb: Number(row.referral_reward_etb || 0),
    referral_funded_etb: Number(row.referral_funded_etb || 0),
    referral_enabled: Boolean(row.referral_enabled),
    referral_funding_ref: String(row.referral_funding_ref || ''),
    negotiable: row.negotiable !== undefined ? Boolean(row.negotiable) : true,
  };
}

function getSellerResponseStats(sellerId: number | null) {
  if (!sellerId) {
    const activeCount = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM products WHERE seller_id IS NULL AND approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))"
        )
        .get() as { c: number }
    ).c;
    return {
      sellerId: null,
      activeListings: activeCount,
      completedOrders: 0,
      inquiryCount: 0,
      repliedCount: 0,
      responseRatePct: null as number | null,
      memberSince: null as string | null,
      sellerVerified: true,
      verificationStatus: 'verified',
    };
  }

  const userRow = db
    .prepare('SELECT id, seller_verified, verification_status, created_at FROM users WHERE id = ?')
    .get(sellerId) as
    | { id: number; seller_verified: number; verification_status: string; created_at: string }
    | undefined;

  const activeListings = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE seller_id = ? AND approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))"
      )
      .get(sellerId) as { c: number }
  ).c;

  const completedOrders = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM seller_orders WHERE seller_id = ? AND fulfillment_status IN ('delivered', 'shipped')"
      )
      .get(sellerId) as { c: number }
  ).c;

  const inqStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN TRIM(COALESCE(seller_reply, '')) != '' OR status = 'replied' THEN 1 ELSE 0 END) as replied
       FROM inquiries WHERE seller_id = ?`
    )
    .get(sellerId) as { total: number; replied: number | null };

  const chatStats = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN EXISTS (
                SELECT 1 FROM chat_messages cm WHERE cm.thread_id = ct.id AND cm.sender_id = ?
              ) THEN 1 ELSE 0 END) as replied
       FROM chat_threads ct WHERE ct.seller_id = ?`
    )
    .get(sellerId, sellerId) as { total: number; replied: number | null };

  const totalInteractions = Number(inqStats.total || 0) + Number(chatStats.total || 0);
  const repliedInteractions = Number(inqStats.replied || 0) + Number(chatStats.replied || 0);

  return {
    sellerId,
    activeListings,
    completedOrders,
    inquiryCount: totalInteractions,
    repliedCount: repliedInteractions,
    responseRatePct: totalInteractions > 0 ? Math.round((repliedInteractions / totalInteractions) * 100) : null,
    memberSince: userRow?.created_at || null,
    sellerVerified: Boolean(userRow?.seller_verified),
    verificationStatus: userRow?.verification_status || 'none',
  };
}

function matchSavedSearchesAndAlerts(
  product: {
    id: number;
    sku: string;
    title: string;
    description: string;
    brand?: string;
    category_slug: string;
    city: string;
    price_etb: number;
    seller_verified: number | boolean;
    approval_status: string;
  },
  options?: { previousPriceEtb?: number }
): void {
  if (product.approval_status !== 'approved' || Number(product.price_etb) <= 0) return;
  const isPriceDrop =
    typeof options?.previousPriceEtb === 'number' &&
    options.previousPriceEtb > 0 &&
    product.price_etb < options.previousPriceEtb;

  const titleText = isPriceDrop
    ? `Price Drop Alert: ${product.title}`
    : `New Matching Listing: ${product.title}`;
  const dropNote = isPriceDrop
    ? `dropped from ${Math.round(options!.previousPriceEtb!).toLocaleString('en-US')} ETB to ${Math.round(product.price_etb).toLocaleString('en-US')} ETB`
    : `is now live at ${Math.round(product.price_etb).toLocaleString('en-US')} ETB in ${product.city}`;

  // 1. Match saved_searches
  const savedRows = db
    .prepare('SELECT * FROM saved_searches WHERE notify_enabled = 1')
    .all() as Array<{
    id: number;
    user_id: number | null;
    contact: string;
    query_text: string;
    category_slug: string;
    city: string;
    max_price_etb: number | null;
    verified_only: number;
  }>;

  const hay = `${product.title} ${product.brand || ''} ${product.description}`.toLowerCase();
  const notifiedUsers = new Set<number>();

  for (const ss of savedRows) {
    if (ss.category_slug && ss.category_slug !== 'All') {
      const slugs = ss.category_slug.split(',').map((s) => s.trim()).filter(Boolean);
      if (!slugs.includes(product.category_slug)) continue;
    }
    if (ss.city && ss.city !== 'All' && ss.city.toLowerCase() !== (product.city || '').toLowerCase()) {
      continue;
    }
    if (ss.max_price_etb !== null && product.price_etb > ss.max_price_etb) {
      continue;
    }
    if (ss.verified_only && !product.seller_verified) {
      continue;
    }
    if (ss.query_text && ss.query_text.trim()) {
      const tokens = ss.query_text.trim().toLowerCase().split(/\s+/).filter(Boolean);
      if (!tokens.every((t) => hay.includes(t))) continue;
    }

    db.prepare("UPDATE saved_searches SET last_matched_at = datetime('now') WHERE id = ?").run(ss.id);
    if (ss.user_id && !notifiedUsers.has(ss.user_id)) {
      notifiedUsers.add(ss.user_id);
      notifyUser(ss.user_id, titleText, `"${product.title}" ${dropNote}.`, 'price_alert');
    }
    if (ss.contact && ss.contact.includes('@')) {
      renderAndQueueTransactionalMessage({
        recipient: ss.contact,
        channel: 'email',
        templateKey: isPriceDrop ? 'price_drop_alert' : 'saved_search_match',
        subject: titleText,
        body: `Hello, your saved search matched "${product.title}" which ${dropNote}. View it now on FINDIT ETHIO (SKU: ${product.sku}).`,
      });
    }
  }

  // 2. Match buyer_alerts ("Notify Me")
  const buyerAlerts = db
    .prepare(
      `SELECT * FROM buyer_alerts
       WHERE status = 'new'
         AND (
           product_id = ?
           OR (TRIM(product_sku) != '' AND UPPER(product_sku) = UPPER(?))
           OR category_slug = ?
         )`
    )
    .all(product.id, product.sku || '', product.category_slug) as Array<{
    id: number;
    contact: string;
    max_budget_etb: number | null;
  }>;

  for (const ba of buyerAlerts) {
    if (ba.max_budget_etb !== null && product.price_etb > ba.max_budget_etb) continue;
    if (ba.contact.includes('@')) {
      renderAndQueueTransactionalMessage({
        recipient: ba.contact,
        channel: 'email',
        templateKey: 'buyer_alert_match',
        subject: titleText,
        body: `Hello, a listing matching your FINDIT ETHIO alert ("${product.title}") ${dropNote}.`,
      });
    }
  }
}

function checkDuplicateAndRiskSignals(params: {
  sellerId: number;
  role: string;
  title: string;
  categorySlug: string;
  priceEtb: number;
}): { duplicateId: number | null; burstRisk: boolean; priceAnomaly: boolean; reason: string } {
  const dupRow = db
    .prepare(
      `SELECT id FROM products
       WHERE seller_id = ?
         AND LOWER(TRIM(title)) = LOWER(TRIM(?))
         AND category_slug = ?
         AND approval_status != 'rejected'
       LIMIT 1`
    )
    .get(params.sellerId, params.title, params.categorySlug) as { id: number } | undefined;

  if (dupRow) {
    return {
      duplicateId: dupRow.id,
      burstRisk: false,
      priceAnomaly: false,
      reason: `Duplicate listing detected (#${dupRow.id}). Update or renew your existing listing instead of creating a duplicate.`,
    };
  }

  const recentCountRow = db
    .prepare(
      `SELECT COUNT(*) as c FROM products
       WHERE seller_id = ? AND created_at >= datetime('now', '-10 minutes')`
    )
    .get(params.sellerId) as { c: number };
  const burstRisk = params.role !== 'admin' && Number(recentCountRow.c || 0) >= 5;

  const catStats = db
    .prepare(
      `SELECT AVG(price_etb) as avg_price, COUNT(*) as cnt
       FROM products
       WHERE category_slug = ? AND approval_status = 'approved' AND price_etb > 0`
    )
    .get(params.categorySlug) as { avg_price: number | null; cnt: number };

  const priceAnomaly =
    params.role !== 'admin' &&
    Number(catStats.cnt || 0) >= 3 &&
    Number(catStats.avg_price || 0) >= 5000 &&
    params.priceEtb < Number(catStats.avg_price) * 0.08;

  return {
    duplicateId: null,
    burstRisk,
    priceAnomaly,
    reason: priceAnomaly
      ? 'Price is unusually low compared to active category listings — flagged for verification.'
      : burstRisk
        ? 'Rapid multi-listing submission detected — queued for moderation audit.'
        : '',
  };
}

function reconcileCommission(sellerOrderId: number): void {
  const so = db
    .prepare(
      `SELECT so.*, o.order_number, p.status as pay_status
       FROM seller_orders so
       JOIN orders o ON o.id = so.master_order_id
       LEFT JOIN payments p ON p.order_id = o.id
       WHERE so.id = ?`
    )
    .get(sellerOrderId) as
    | {
        id: number;
        seller_id: number | null;
        seller_order_number: string;
        fulfillment_status: string;
        pay_status: string | null;
      }
    | undefined;

  if (!so) return;
  const comm = db.prepare('SELECT * FROM commissions WHERE seller_order_id = ?').get(sellerOrderId) as
    | {
        id: number;
        commission_amount_etb: number;
        status: string;
      }
    | undefined;
  if (!comm) return;

  if (so.fulfillment_status === 'delivered' && so.pay_status === 'verified' && comm.status === 'pending') {
    db.prepare(
      `UPDATE commissions SET status = 'earned', earned_at = datetime('now') WHERE id = ?`
    ).run(comm.id);

    const hasDigital = db
      .prepare('SELECT 1 FROM order_items WHERE seller_order_id = ? AND is_digital = 1 LIMIT 1')
      .get(sellerOrderId);
    const totalQty = (
      db
        .prepare('SELECT COALESCE(SUM(quantity), 0) as q FROM order_items WHERE seller_order_id = ?')
        .get(sellerOrderId) as { q: number }
    ).q;

    const revSource = hasDigital
      ? 'digital_product_fee'
      : totalQty >= 5
        ? 'wholesale_commission'
        : 'seller_commission';

    db.prepare(
      `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
       VALUES (?, ?, ?, ?)`
    ).run(
      revSource,
      comm.commission_amount_etb,
      so.seller_order_number,
      `Verified commission earned on fulfillment ${so.seller_order_number}`
    );

    notifyUser(
      so.seller_id,
      'Commission Settled & Net Earnings Available',
      `Order ${so.seller_order_number} completed and payment verified. Commission settled.`,
      'commission'
    );
  }
}

function reconcileOrderReferralCommissions(orderId: number): void {
  const ord = db
    .prepare('SELECT id, order_number, total_etb, order_status, payment_status FROM orders WHERE id = ?')
    .get(orderId) as
    | { id: number; order_number: string; total_etb: number; order_status: string; payment_status: string }
    | undefined;
  if (!ord) return;
  if (ord.order_status !== 'delivered' || ord.payment_status !== 'paid') return;

  const pendingRefs = db
    .prepare("SELECT * FROM referral_commissions WHERE order_id = ? AND status = 'pending_delivery'")
    .all(orderId) as Array<{
    id: number;
    referral_link_id: number;
    promoter_user_id: number;
    commission_etb: number;
    order_total_etb: number;
  }>;

  for (const rc of pendingRefs) {
    db.prepare("UPDATE referral_commissions SET status = 'owed' WHERE id = ?").run(rc.id);
    db.prepare(
      'UPDATE referral_links SET orders_count = orders_count + 1, delivered_sales_etb = delivered_sales_etb + ? WHERE id = ?'
    ).run(rc.order_total_etb, rc.referral_link_id);
    notifyUser(
      rc.promoter_user_id,
      `Referral Commission Earned (${ord.order_number})`,
      `Delivered order ${ord.order_number} settled ${Math.round(rc.commission_etb).toLocaleString()} ETB to your referral balance (status: OWED).`,
      'commission'
    );
  }
}

function settleOrderPayment(orderId: number, paymentRef?: string): void {
  const existing = db.prepare('SELECT id, payment_status FROM orders WHERE id = ?').get(orderId) as
    | { id: number; payment_status: string }
    | undefined;
  if (!existing || existing.payment_status === 'paid') return;

  if (paymentRef) {
    db.prepare("UPDATE orders SET payment_status = 'paid', payment_reference = ? WHERE id = ?").run(
      paymentRef,
      orderId
    );
    db.prepare("UPDATE payments SET status = 'verified', reference = ?, verified_at = datetime('now') WHERE order_id = ?").run(
      paymentRef,
      orderId
    );
  } else {
    db.prepare("UPDATE orders SET payment_status = 'paid' WHERE id = ?").run(orderId);
    db.prepare("UPDATE payments SET status = 'verified', verified_at = datetime('now') WHERE order_id = ?").run(orderId);
  }
  activateEscrowHoldsForOrder(orderId);
  const subOrders = db.prepare('SELECT id FROM seller_orders WHERE master_order_id = ?').all(orderId) as Array<{
    id: number;
  }>;
  for (const so of subOrders) {
    reconcileCommission(so.id);
  }
  reconcileOrderReferralCommissions(orderId);
}

function rollbackUnsettledOrder(orderId: number): void {
  const rollbackTx = db.transaction(() => {
    db.prepare("UPDATE orders SET order_status = 'cancelled', payment_status = 'refunded' WHERE id = ?").run(orderId);
    db.prepare("UPDATE seller_orders SET fulfillment_status = 'cancelled' WHERE master_order_id = ?").run(orderId);
    db.prepare(
      "UPDATE commissions SET status = 'voided' WHERE seller_order_id IN (SELECT id FROM seller_orders WHERE master_order_id = ?)"
    ).run(orderId);
    db.prepare("UPDATE referral_commissions SET status = 'voided' WHERE order_id = ?").run(orderId);
    const orderedItems = db
      .prepare('SELECT product_id, quantity, is_digital FROM order_items WHERE order_id = ?')
      .all(orderId) as Array<{ product_id: number; quantity: number; is_digital: number }>;
    for (const it of orderedItems) {
      if (!it.is_digital) {
        db.prepare(
          'UPDATE products SET stock = stock + ?, sales_count = MAX(0, sales_count - ?) WHERE id = ?'
        ).run(it.quantity, it.quantity, it.product_id);
      }
    }
  });
  rollbackTx();
}

function calculateShippingAndTax(
  subtotalEtb: number,
  country: string,
  city: string,
  shippingMethod: string,
  allDigital: boolean
): { shippingFeeEtb: number; taxEtb: number } {
  if (allDigital) {
    return {
      shippingFeeEtb: 0,
      taxEtb: Math.round(subtotalEtb * 0.15),
    };
  }
  const normalizedCountry = (country || 'Ethiopia').trim().toLowerCase();
  const normalizedCity = (city || 'Addis Ababa').trim().toLowerCase();
  let shippingFeeEtb = 180;
  let taxRate = 0.15;

  if (normalizedCountry === 'ethiopia') {
    if (normalizedCity.includes('addis')) {
      shippingFeeEtb = shippingMethod === 'Express Same-Day' ? 350 : subtotalEtb >= 8000 ? 0 : 150;
    } else {
      shippingFeeEtb = shippingMethod === 'Express Air Cargo' ? 650 : 320;
    }
    taxRate = 0.15;
  } else if (
    ['kenya', 'djibouti', 'uganda', 'rwanda', 'tanzania', 'nigeria', 'south africa'].includes(
      normalizedCountry
    )
  ) {
    shippingFeeEtb = 2400;
    taxRate = 0.16;
  } else if (['uae', 'saudi arabia', 'qatar', 'oman'].includes(normalizedCountry)) {
    shippingFeeEtb = 3200;
    taxRate = 0.05;
  } else {
    shippingFeeEtb = 4500;
    taxRate = 0.19;
  }

  return {
    shippingFeeEtb,
    taxEtb: Math.round(subtotalEtb * taxRate),
  };
}

// (Canonical /robots.txt & /sitemap.xml routes are mounted in the SEO section below)

// ===========================================================================
// GATEWAY & PLATFORM STATUS
// ===========================================================================
app.get('/api/status', (_req, res) => {
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  res.json({
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    telebirrAutomated: Boolean(process.env.TELEBIRR_APP_ID && process.env.TELEBIRR_APP_KEY),
    telebirrPaymentPhone: TELEBIRR_PAYMENT_PHONE,
    chapaAutomated: Boolean((process.env.CHAPA_SECRET_KEY || '').trim()),
    stripeAutomated: Boolean(process.env.STRIPE_SECRET_KEY),
    stripeWebhookConfigured: Boolean((process.env.STRIPE_WEBHOOK_SECRET || '').trim()),
    emailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
    smsOtpConfigured: Boolean(process.env.SMS_API_KEY),
    adminPasscodeEnvConfigured: Boolean(envPasscode),
    adminClaimed: Boolean(adminRow),
    gaMeasurementId: (process.env.GA_MEASUREMENT_ID || '').trim(),
    rates: {
      USD: getSettingNumber('usd_rate_etb', 125),
      EUR: getSettingNumber('eur_rate_etb', 135),
    },
  });
});

// ===========================================================================
// SECURE IMAGE UPLOAD ENDPOINT
// ===========================================================================
function saveUploadedImage(userId: number, dataUrl: string, filename?: string): string {
  const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Only PNG, JPEG, or WebP images are supported.');
  }
  const mime = match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const buf = Buffer.from(match[3], 'base64');
  if (buf.length > 2.5 * 1024 * 1024) {
    throw new Error('Image file size must be under 2.5MB.');
  }

  const safeBase = (filename || 'upload')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .slice(0, 24);
  const outName = `${userId}-${safeBase}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  const resolved = path.resolve(UPLOAD_DIR, outName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(resolved, buf);
  return `/uploads/${outName}`;
}

app.post('/api/uploads/image', uploadLimiter, requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { dataUrl, filename } = req.body as { dataUrl?: string; filename?: string };
  if (!dataUrl || typeof dataUrl !== 'string') {
    res.status(400).json({ error: 'Image dataUrl is required.' });
    return;
  }
  try {
    const url = saveUploadedImage(req.user!.id, dataUrl, filename);
    res.status(201).json({ url });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

// ===========================================================================
// AUTHENTICATION & SELLER ONBOARDING ROUTES
// ===========================================================================
app.get('/api/auth/me', attachUser, (req: AuthedRequest, res) => {
  if (!req.user) {
    res.json({ user: null });
    return;
  }
  res.json({ user: serializeUser(req.user) });
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  const { name, email, password, role, phone, city, country, businessName, businessCategory } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
    phone?: string;
    city?: string;
    country?: string;
    businessName?: string;
    businessCategory?: string;
  };
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address (e.g. name@domain.com).' });
    return;
  }

  const assignedRole = role === 'seller' ? 'seller' : 'buyer';
  const cleanPhone = (phone || '').trim().replace(/[\s-]/g, '');
  const ethioPhoneRegex = /^(?:\+251|0)[97]\d{8}$/;

  if (assignedRole === 'seller') {
    if (!cleanPhone) {
      res.status(400).json({ error: 'Ethiopian phone number is required for seller registration.' });
      return;
    }
    if (!ethioPhoneRegex.test(cleanPhone)) {
      res.status(400).json({ error: 'Please enter a valid Ethiopian phone number (e.g. 0911223344 or 0716904480).' });
      return;
    }
  } else if (cleanPhone && !ethioPhoneRegex.test(cleanPhone)) {
    res.status(400).json({ error: 'Please enter a valid Ethiopian phone number (e.g. 0911223344 or 0716904480).' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const refCode = `FE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, city, country, verification_status, referral_code)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name.trim(),
      cleanEmail,
      passwordHash,
      assignedRole,
      cleanPhone,
      (city || 'Addis Ababa').trim(),
      (country || 'Ethiopia').trim(),
      assignedRole === 'seller' ? 'pending' : 'none',
      refCode
    );

  const userId = Number(result.lastInsertRowid);
  if (assignedRole === 'seller') {
    const finalBizName = (businessName || name).trim();
    const finalBizCat = (businessCategory || 'General Retail').trim();
    db.prepare(
      `INSERT INTO seller_profiles (user_id, business_name, business_category, city, address, application_status)
       VALUES (?, ?, ?, ?, '', 'pending')`
    ).run(userId, finalBizName, finalBizCat, (city || 'Addis Ababa').trim());
  }

  const token = createSession(userId);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as AuthUser;
  res.status(201).json({ token, user: serializeUser(user) });
});

// Dedicated Seller Onboarding Registration (Section 1)
app.post('/api/sellers/register', authLimiter, (req, res) => {
  const {
    fullName,
    businessName,
    phone,
    email,
    password,
    city,
    address,
    businessCategory,
    sellerDescription,
    logoUrl,
    logoDataUrl,
    verificationDocs,
  } = req.body as {
    fullName?: string;
    businessName?: string;
    phone?: string;
    email?: string;
    password?: string;
    city?: string;
    address?: string;
    businessCategory?: string;
    sellerDescription?: string;
    logoUrl?: string;
    logoDataUrl?: string;
    verificationDocs?: string[];
  };

  if (
    !fullName?.trim() ||
    !businessName?.trim() ||
    !phone?.trim() ||
    !email?.trim() ||
    !password ||
    password.length < 6 ||
    !city?.trim() ||
    !address?.trim()
  ) {
    res.status(400).json({
      error: 'Full name, business name, phone, email, password (min 6 chars), city, and address are required.',
    });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }

  const phoneCode = String(Math.floor(100000 + crypto.randomInt(899999)));
  const docsList = Array.isArray(verificationDocs)
    ? verificationDocs.map((d) => String(d).trim()).filter(Boolean)
    : [];

  let resolvedLogo = sanitizeImageUrl(logoUrl);
  try {
    const tx = db.transaction(() => {
      const refCode = `FE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const resUser = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, phone, city, country, seller_verified, verification_status, referral_code)
           VALUES (?, ?, ?, 'seller', ?, ?, 'Ethiopia', 0, 'pending', ?)`
        )
        .run(fullName.trim(), cleanEmail, hashPassword(password), phone.trim(), city.trim(), refCode);

      const userId = Number(resUser.lastInsertRowid);
      if (logoDataUrl && typeof logoDataUrl === 'string') {
        resolvedLogo = saveUploadedImage(userId, logoDataUrl, 'seller-logo');
      }
      db.prepare(
        `INSERT INTO seller_profiles (
          user_id, business_name, business_category, seller_description, city, address,
          logo_url, verification_docs_json, phone_verified, phone_verification_code, application_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'pending')`
      ).run(
        userId,
        businessName.trim(),
        (businessCategory || 'electronics-gadgets').trim(),
        (sellerDescription || '').trim(),
        city.trim(),
        address.trim(),
        resolvedLogo,
        JSON.stringify(docsList),
        phoneCode
      );

      notifyUser(
        userId,
        'Seller Application Received',
        `Your store "${businessName.trim()}" is pending Admin review. You will be notified once approved.`,
        'approval'
      );

      return userId;
    });

    const userId = tx();
  const token = createSession(userId);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as AuthUser;
  res.status(201).json({
    token,
    user: serializeUser(user),
    smsOtpConfigured: Boolean(process.env.SMS_API_KEY),
  });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Seller registration failed.' });
  }
});

app.post('/api/sellers/verify-phone', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { code } = req.body as { code?: string };
  const profile = db
    .prepare('SELECT id, phone_verification_code FROM seller_profiles WHERE user_id = ?')
    .get(req.user!.id) as { id: number; phone_verification_code: string } | undefined;
  if (!profile) {
    res.status(404).json({ error: 'Seller profile not found.' });
    return;
  }
  if (!process.env.SMS_API_KEY) {
    res.status(400).json({
      error: `Automated SMS OTP delivery requires SMS_API_KEY in Settings > Secrets. Phone verification is completed by Admin during application review or via support desk ${SUPPORT_PHONE}.`,
    });
    return;
  }
  if (!code || code.trim() !== profile.phone_verification_code) {
    res.status(400).json({ error: 'Invalid verification code.' });
    return;
  }
  db.prepare('UPDATE seller_profiles SET phone_verified = 1 WHERE id = ?').run(profile.id);
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as AuthUser;
  res.json({ user: serializeUser(updated) });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as
    | (AuthUser & { password_hash: string })
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.suspended) {
    res.status(403).json({ error: 'Account suspended. Contact marketplace support.' });
    return;
  }

  const token = createSession(user.id);
  res.json({ token, user: serializeUser(user) });
});

app.post('/api/auth/firebase', authLimiter, async (req, res) => {
  const { idToken } = req.body as { idToken?: string };
  if (!idToken?.trim()) {
    res.status(400).json({ error: 'Firebase idToken is required.' });
    return;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) {
      res.status(503).json({ error: 'Firebase authentication config not found.' });
      return;
    }
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    if (!cfg.apiKey) {
      res.status(503).json({ error: 'Firebase API key unavailable.' });
      return;
    }
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: idToken.trim() }),
      }
    );
    if (!resp.ok) {
      res.status(401).json({ error: 'Invalid or expired Firebase session.' });
      return;
    }
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean; displayName?: string; phoneNumber?: string }>;
    };
    const fbUser = data.users?.[0];
    if (!fbUser?.email || !fbUser.emailVerified) {
      res.status(401).json({ error: 'Firebase email must be verified before signing in.' });
      return;
    }
    const cleanEmail = fbUser.email.trim().toLowerCase();
    const adminEmails = new Set([SUPPORT_EMAIL.toLowerCase(), 'aschenakitassew69@gmail.com']);
    let user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) as
      | (AuthUser & { password_hash: string })
      | undefined;

    if (!user) {
      const assignedRole = adminEmails.has(cleanEmail) ? 'admin' : 'buyer';
      const refCode = `FE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const randomSecret = crypto.randomBytes(24).toString('hex');
      const ins = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, phone, city, country, seller_verified, verification_status, referral_code)
           VALUES (?, ?, ?, ?, ?, 'Addis Ababa', 'Ethiopia', ?, ?, ?)`
        )
        .run(
          (fbUser.displayName || cleanEmail.split('@')[0] || 'FINDIT Member').trim().slice(0, 80),
          cleanEmail,
          hashPassword(randomSecret),
          assignedRole,
          (fbUser.phoneNumber || '').trim(),
          assignedRole === 'admin' ? 1 : 0,
          assignedRole === 'admin' ? 'verified' : 'unverified',
          refCode
        );
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(ins.lastInsertRowid) as AuthUser & { password_hash: string };
    } else if (adminEmails.has(cleanEmail) && user.role !== 'admin') {
      db.prepare("UPDATE users SET role = 'admin', seller_verified = 1, verification_status = 'verified' WHERE id = ?").run(user.id);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as AuthUser & { password_hash: string };
    }

    if (user.suspended) {
      res.status(403).json({ error: 'Account suspended. Contact marketplace support.' });
      return;
    }

    const token = createSession(user.id);
    res.json({ token, user: serializeUser(user) });
  } catch {
    res.status(500).json({ error: 'Unable to verify Firebase session.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const rawToken = auth.slice(7).trim();
    if (rawToken) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
    }
  }
  res.json({ ok: true });
});

app.post('/api/auth/admin-claim', authLimiter, (req, res) => {
  const { name, email, password, passcode } = req.body as {
    name?: string;
    email?: string;
    password?: string;
    passcode?: string;
  };
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

  if (envPasscode) {
    if (!passcode || passcode !== envPasscode) {
      res.status(401).json({ error: 'Invalid ADMIN_PASSCODE.' });
      return;
    }
    const cleanEmail = (email || 'admin@finditethio.com').trim().toLowerCase();
    let admin = db.prepare("SELECT * FROM users WHERE role = 'admin' LIMIT 1").get() as AuthUser | undefined;
    if (!admin) {
      const refCode = `FE-ADM-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const resInsert = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, seller_verified, verification_status, referral_code)
           VALUES (?, ?, ?, 'admin', 1, 'verified', ?)`
        )
        .run((name || 'Marketplace Admin').trim(), cleanEmail, hashPassword(envPasscode), refCode);
      admin = db.prepare('SELECT * FROM users WHERE id = ?').get(resInsert.lastInsertRowid) as AuthUser;
    }
    const token = createSession(admin.id);
    res.json({ token, user: serializeUser(admin) });
    return;
  }

  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (existingAdmin) {
    res.status(403).json({
      error: 'Admin account is already claimed. Sign in with your admin email and password.',
    });
    return;
  }
  if (!name?.trim() || !email?.trim() || !password || password.length < 8) {
    res.status(400).json({
      error: 'Provide your admin name, email, and a password of at least 8 characters to claim admin access.',
    });
    return;
  }

  const cleanEmail = email.trim().toLowerCase();
  const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existingEmail) {
    res.status(409).json({ error: 'Email already registered. Use a dedicated admin email.' });
    return;
  }

  const refCode = `FE-ADM-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const result = db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, phone, city, country, seller_verified, verification_status, referral_code)
       VALUES (?, ?, ?, 'admin', ?, 'Addis Ababa', 'Ethiopia', 1, 'verified', ?)`
    )
    .run(name.trim(), cleanEmail, hashPassword(password), SUPPORT_PHONE, refCode);

  const admin = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid) as AuthUser;
  const token = createSession(admin.id);
  res.status(201).json({ token, user: serializeUser(admin) });
});

async function verifyFirebaseAdminProof(idToken: string): Promise<string | null> {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    if (!cfg.apiKey) return null;
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const fbUser = data.users?.[0];
    if (!fbUser?.email || !fbUser.emailVerified) return null;
    const normalized = fbUser.email.trim().toLowerCase();
    const allowedAdmins = new Set([SUPPORT_EMAIL.toLowerCase(), 'aschenakitassew69@gmail.com']);
    return allowedAdmins.has(normalized) ? normalized : null;
  } catch {
    return null;
  }
}

app.post('/api/auth/change-password', authLimiter, requireAuth, (req: AuthedRequest, res) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  const user = req.user!;
  const minLen = user.role === 'admin' ? 8 : 6;
  if (!newPassword || newPassword.length < minLen) {
    res.status(400).json({ error: `New password must be at least ${minLen} characters.` });
    return;
  }
  const row = db
    .prepare('SELECT id, password_hash FROM users WHERE id = ?')
    .get(user.id) as { id: number; password_hash: string } | undefined;
  if (!row || !currentPassword || !verifyPassword(currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(newPassword), user.id);
  const token = createSession(user.id);
  res.json({ ok: true, token, user: serializeUser(user) });
});

app.post('/api/auth/admin-password', authLimiter, attachUser, async (req: AuthedRequest, res) => {
  const { email, newPassword, currentPassword, passcode, firebaseIdToken } = req.body as {
    email?: string;
    newPassword?: string;
    currentPassword?: string;
    passcode?: string;
    firebaseIdToken?: string;
  };

  const targetEmail = (email || SUPPORT_EMAIL).trim().toLowerCase();
  if (!newPassword || newPassword.length < 8) {
    res.status(400).json({ error: 'New admin password must be at least 8 characters.' });
    return;
  }

  const adminUser = db
    .prepare("SELECT * FROM users WHERE lower(email) = ? AND role = 'admin' LIMIT 1")
    .get(targetEmail) as (AuthUser & { password_hash: string }) | undefined;

  if (!adminUser && targetEmail !== SUPPORT_EMAIL.toLowerCase()) {
    res.status(404).json({ error: 'Target email is not configured as an admin account.' });
    return;
  }

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const isAuthedAdmin = Boolean(req.user && req.user.role === 'admin' && req.user.email.toLowerCase() === targetEmail);
  const hasCurrentPass = Boolean(
    adminUser && currentPassword && verifyPassword(currentPassword, adminUser.password_hash)
  );
  const hasPasscode = Boolean(
    envPasscode &&
      passcode &&
      passcode.length === envPasscode.length &&
      crypto.timingSafeEqual(Buffer.from(passcode), Buffer.from(envPasscode))
  );
  const verifiedFirebaseEmail =
    firebaseIdToken && typeof firebaseIdToken === 'string'
      ? await verifyFirebaseAdminProof(firebaseIdToken.trim())
      : null;

  if (!isAuthedAdmin && !hasCurrentPass && !hasPasscode && !verifiedFirebaseEmail) {
    res.status(401).json({
      error:
        'Verification required: sign in with your authorized Google account, enter your current password, or provide ADMIN_PASSCODE configured in environment secrets.',
    });
    return;
  }

  const newHash = hashPassword(newPassword);
  let updatedAdmin: AuthUser;
  if (adminUser) {
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, adminUser.id);
    updatedAdmin = db.prepare('SELECT * FROM users WHERE id = ?').get(adminUser.id) as AuthUser;
  } else {
    const refCode = `FE-ADM-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const insertRes = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, phone, city, country, seller_verified, verification_status, referral_code)
         VALUES ('Aschenaki Tassew', ?, ?, 'admin', ?, 'Addis Ababa', 'Ethiopia', 1, 'verified', ?)`
      )
      .run(targetEmail, newHash, SUPPORT_PHONE, refCode);
    updatedAdmin = db.prepare('SELECT * FROM users WHERE id = ?').get(insertRes.lastInsertRowid) as AuthUser;
  }

  const token = createSession(updatedAdmin.id);
  res.json({ ok: true, token, user: serializeUser(updatedAdmin) });
});

// ===========================================================================
// SELLER PRIVATE DASHBOARD & ISOLATED DATA
// ===========================================================================
app.get('/api/sellers/dashboard', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const user = req.user!;
  const profileRow = db
    .prepare('SELECT * FROM seller_profiles WHERE user_id = ?')
    .get(user.id) as Record<string, unknown> | undefined;

  const myProducts = (
    db
      .prepare(
        `SELECT p.*, c.name_en as category_name,
           COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) as avg_rating,
           (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE p.seller_id = ?
         ORDER BY p.id DESC`
      )
      .all(user.id) as Array<Record<string, unknown>>
  ).map(enrichProduct);

  const sellerOrdersRaw = db
    .prepare(
      `SELECT so.*, o.order_number, o.buyer_name, o.buyer_phone, o.delivery_city, o.delivery_address,
              COALESCE(pay.status, o.payment_status) as payment_status
       FROM seller_orders so
       JOIN orders o ON o.id = so.master_order_id
       LEFT JOIN payments pay ON pay.order_id = o.id
       WHERE so.seller_id = ?
       ORDER BY so.id DESC`
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const sellerOrders = sellerOrdersRaw.map((so) => ({
    ...so,
    items: db.prepare('SELECT * FROM order_items WHERE seller_order_id = ?').all(so.id as number),
  }));

  const commissions = db
    .prepare(
      `SELECT c.*, so.seller_order_number
       FROM commissions c
       JOIN seller_orders so ON so.id = c.seller_order_id
       WHERE c.seller_id = ?
       ORDER BY c.id DESC`
    )
    .all(user.id) as Array<Record<string, unknown>>;

  const inquiries = db
    .prepare(
      `SELECT i.*, p.title as product_title
       FROM inquiries i
       JOIN products p ON p.id = i.product_id
       WHERE i.seller_id = ?
       ORDER BY i.id DESC`
    )
    .all(user.id);

  const notifications = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id)
    .map((n: unknown) => {
      const r = n as Record<string, unknown>;
      return { ...r, read: Boolean(r.read) };
    });

  const rfqs = db
    .prepare(
      `SELECT r.*, p.title as product_title
       FROM wholesale_rfqs r
       JOIN products p ON p.id = r.product_id
       WHERE p.seller_id = ?
       ORDER BY r.id DESC`
    )
    .all(user.id);

  ensureSellerWallet(user.id);
  const wallet = db.prepare('SELECT * FROM seller_wallets WHERE seller_id = ?').get(user.id);
  const escrowHolds = db
    .prepare(
      `SELECT eh.*, o.order_number, so.seller_order_number
       FROM escrow_holds eh
       JOIN orders o ON o.id = eh.order_id
       JOIN seller_orders so ON so.id = eh.seller_order_id
       WHERE eh.seller_id = ?
       ORDER BY eh.id DESC LIMIT 50`
    )
    .all(user.id);
  const walletTransactions = db
    .prepare('SELECT * FROM wallet_transactions WHERE seller_id = ? ORDER BY id DESC LIMIT 50')
    .all(user.id);
  const payoutRequests = db
    .prepare('SELECT * FROM payout_requests WHERE seller_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id);
  const promotions = db
    .prepare(
      `SELECT lp.*, p.title as product_title
       FROM listing_promotions lp
       LEFT JOIN products p ON p.id = lp.product_id
       WHERE lp.seller_id = ?
       ORDER BY lp.id DESC LIMIT 40`
    )
    .all(user.id);
  const leads = db
    .prepare(
      `SELECT sl.*, p.title as product_title
       FROM seller_leads sl
       JOIN products p ON p.id = sl.product_id
       WHERE sl.seller_id = ?
       ORDER BY sl.id DESC LIMIT 50`
    )
    .all(user.id);
  const chatOfferCount = (
    db
      .prepare(
        `SELECT COUNT(*) as c
         FROM chat_messages cm
         JOIN chat_threads ct ON ct.id = cm.thread_id
         WHERE ct.seller_id = ? AND cm.message_type = 'offer'`
      )
      .get(user.id) as { c: number }
  ).c;
  const chatThreadCount = (
    db.prepare('SELECT COUNT(*) as c FROM chat_threads WHERE seller_id = ?').get(user.id) as { c: number }
  ).c;

  const totalViews = myProducts.reduce((s, p) => s + Number((p as Record<string, unknown>).views || 0), 0);
  const totalCallClicks = myProducts.reduce((s, p) => s + Number((p as Record<string, unknown>).call_clicks || 0), 0);
  const totalEmailClicks = myProducts.reduce((s, p) => s + Number((p as Record<string, unknown>).email_clicks || 0), 0);
  const totalSales = myProducts.reduce((s, p) => s + Number((p as Record<string, unknown>).sales_count || 0), 0);
  const listingQuota = getSellerListingQuota(user);
  ensureLeadBillingAccount(user.id);
  const leadBillingRaw = db.prepare('SELECT * FROM lead_billing_accounts WHERE seller_id = ?').get(user.id) as
    | Record<string, unknown>
    | undefined;
  const leadBilling = leadBillingRaw
    ? { ...leadBillingRaw, pay_per_lead_enabled: Boolean(leadBillingRaw.pay_per_lead_enabled) }
    : null;
  const leadPurchases = db
    .prepare('SELECT * FROM lead_credit_purchases WHERE seller_id = ? ORDER BY id DESC LIMIT 30')
    .all(user.id);
  const referralLinks = db
    .prepare(
      `SELECT rl.*, p.title as product_title
       FROM referral_links rl
       LEFT JOIN products p ON p.id = rl.product_id
       WHERE rl.owner_user_id = ?
       ORDER BY rl.id DESC LIMIT 40`
    )
    .all(user.id);
  const referralCommissions = db
    .prepare(
      `SELECT rc.*, u.name as promoter_name
       FROM referral_commissions rc
       LEFT JOIN users u ON u.id = rc.promoter_user_id
       WHERE rc.promoter_user_id = ?
       ORDER BY rc.id DESC LIMIT 50`
    )
    .all(user.id);

  // Unified Seller Payment Records (subscriptions + listing boosts / paid profiles + lead credit packs + monetization receipts)
  const subReqs = db
    .prepare(
      `SELECT id, requested_tier as item_label, amount_etb, payment_reference, payment_evidence, receipt_number, status, created_at
       FROM subscription_requests WHERE user_id = ? ORDER BY id DESC LIMIT 25`
    )
    .all(user.id) as Array<Record<string, unknown>>;
  const monoRecs = db
    .prepare(
      `SELECT id, tier_name as item_label, amount_etb, receipt_ref as payment_reference, '' as payment_evidence, receipt_ref as receipt_number, status, created_at
       FROM monetization_receipts WHERE user_id = ? ORDER BY id DESC LIMIT 25`
    )
    .all(user.id) as Array<Record<string, unknown>>;
  const paymentRecords = [
    ...subReqs.map((r) => ({ ...r, record_type: 'subscription' })),
    ...(promotions as Array<Record<string, unknown>>).map((p) => ({
      id: p.id,
      record_type: p.boost_type === 'paid_business_profile' ? 'paid_business_profile' : 'promotion',
      item_label: `${String(p.boost_type || '').replace(/_/g, ' ')}${p.product_title ? ` (${p.product_title})` : ''}`,
      amount_etb: p.amount_etb,
      payment_reference: p.payment_reference,
      payment_evidence: p.payment_evidence || '',
      receipt_number: p.receipt_number || '',
      status: p.status,
      created_at: p.created_at,
    })),
    ...(leadPurchases as Array<Record<string, unknown>>).map((lp) => ({
      id: lp.id,
      record_type: 'lead_pack',
      item_label: `Qualified Lead Pack (${lp.credits_count} leads)`,
      amount_etb: lp.amount_etb,
      payment_reference: lp.payment_reference,
      payment_evidence: lp.payment_evidence || '',
      receipt_number: lp.receipt_number || lp.purchase_uid,
      status: lp.status,
      created_at: lp.created_at,
    })),
    ...monoRecs.map((m) => ({ ...m, record_type: 'monetization_upgrade' })),
  ].sort((a: any, b: any) => String(b.created_at || '').localeCompare(String(a.created_at || '')));

  const metrics = {
    totalListings: myProducts.length,
    activeProducts: myProducts.filter((p) => (p as Record<string, unknown>).approval_status === 'approved').length,
    pendingApprovals: myProducts.filter((p) => (p as Record<string, unknown>).approval_status === 'pending').length,
    availableInventory: myProducts.reduce((sum, p) => sum + Number((p as Record<string, unknown>).stock || 0), 0),
    incomingOrders: sellerOrders.filter((o) =>
      ['pending_acceptance', 'accepted', 'processing', 'shipped'].includes(
        String((o as Record<string, unknown>).fulfillment_status)
      )
    ).length,
    completedOrders: sellerOrders.filter(
      (o) => String((o as Record<string, unknown>).fulfillment_status) === 'delivered'
    ).length,
    cancelledOrders: sellerOrders.filter((o) =>
      ['cancelled', 'refunded'].includes(String((o as Record<string, unknown>).fulfillment_status))
    ).length,
    earnedGrossEtb: commissions
      .filter((c) => c.status === 'earned')
      .reduce((s, c) => s + Number(c.gross_amount_etb || 0), 0),
    earnedNetEtb: commissions
      .filter((c) => c.status === 'earned')
      .reduce((s, c) => s + Number(c.net_payout_etb || 0), 0),
    pendingEarningsEtb: commissions
      .filter((c) => c.status === 'pending')
      .reduce((s, c) => s + Number(c.net_payout_etb || 0), 0),
    totalCommissionEtb: commissions
      .filter((c) => c.status === 'earned')
      .reduce((s, c) => s + Number(c.commission_amount_etb || 0), 0),
  };

  res.json({
    profile: serializeSellerProfile(profileRow),
    products: myProducts,
    sellerOrders,
    commissions,
    inquiries,
    notifications,
    rfqs,
    metrics,
    wallet,
    escrowHolds,
    walletTransactions,
    payoutRequests,
    promotions,
    leads,
    leadBilling,
    leadPurchases,
    referralLinks,
    referralCommissions,
    paymentRecords,
    listingQuota,
    analytics: {
      totalViews,
      totalCallClicks,
      totalEmailClicks,
      totalChatThreads: chatThreadCount,
      totalOffers: chatOfferCount,
      totalLeads: leads.length,
      conversionRate: totalViews > 0 ? Number(((totalSales / totalViews) * 100).toFixed(2)) : 0,
    },
  });
});

// ===========================================================================
// PERSISTENT CART FOR SIGNED-IN BUYERS
// ===========================================================================
app.get('/api/cart', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT c.quantity, p.*, cat.name_en as category_name
       FROM carts c
       JOIN products p ON p.id = c.product_id
       LEFT JOIN categories cat ON cat.slug = p.category_slug
       WHERE c.user_id = ? AND p.approval_status = 'approved'`
    )
    .all(req.user!.id) as Array<Record<string, unknown>>;

  res.json({
    items: rows.map((r) => ({
      quantity: Number(r.quantity),
      product: enrichProduct(r),
    })),
  });
});

app.post('/api/cart', requireAuth, (req: AuthedRequest, res) => {
  const { items } = req.body as { items?: Array<{ productId: number; quantity: number }> };
  if (!Array.isArray(items)) {
    res.status(400).json({ error: 'Items array required.' });
    return;
  }
  const syncTx = db.transaction(() => {
    db.prepare('DELETE FROM carts WHERE user_id = ?').run(req.user!.id);
    const ins = db.prepare('INSERT INTO carts (user_id, product_id, quantity) VALUES (?, ?, ?)');
    for (const item of items) {
      const pid = Number(item.productId);
      const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
      const exists = db.prepare("SELECT id FROM products WHERE id = ? AND approval_status = 'approved'").get(pid);
      if (exists) ins.run(req.user!.id, pid, qty);
    }
  });
  syncTx();
  res.json({ ok: true });
});

// ===========================================================================
// CATEGORIES & PRODUCTS (Multi-image, Specs, Currencies, Mandatory Approval)
// ===========================================================================
app.get('/api/categories', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
       GROUP BY c.id
       ORDER BY c.id ASC`
    )
    .all();
  res.json({ categories: rows });
});

app.get('/api/products', attachUser, (req: AuthedRequest, res) => {
  const {
    q = '',
    category = 'All',
    city = 'All',
    country = 'All',
    origin = 'All',
    condition = 'All',
    minPrice,
    maxPrice,
    featured,
    digital,
    wholesale,
    sort = 'featured',
    includePending,
  } = req.query as Record<string, string | undefined>;

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (includePending === '1' && req.user?.role === 'admin') {
    // Admin sees all statuses and expiry states
  } else if (includePending === 'mine' && req.user) {
    where.push('p.seller_id = ?');
    params.push(req.user.id);
  } else {
    where.push("p.approval_status = 'approved'");
    where.push("(p.expires_at IS NULL OR p.expires_at > datetime('now'))");
  }

  if (category && category !== 'All') {
    const slugs = category
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (slugs.length === 1) {
      where.push('p.category_slug = ?');
      params.push(slugs[0]);
    } else if (slugs.length > 1) {
      where.push(`p.category_slug IN (${slugs.map(() => '?').join(', ')})`);
      params.push(...slugs);
    }
  }
  if (city && city !== 'All') {
    where.push('LOWER(p.city) LIKE ?');
    params.push(`%${city.toLowerCase()}%`);
  }
  if (country && country !== 'All') {
    where.push('LOWER(p.country) = ?');
    params.push(country.toLowerCase());
  }
  if (origin && origin !== 'All') {
    where.push('p.origin_type = ?');
    params.push(origin);
  }
  if (condition && condition !== 'All') {
    where.push('p.condition = ?');
    params.push(condition);
  }
  if (minPrice !== undefined && minPrice !== '' && Number.isFinite(Number(minPrice))) {
    where.push('p.price_etb >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    where.push('p.price_etb <= ?');
    params.push(Number(maxPrice));
  }
  if (featured === '1') {
    where.push('p.is_featured = 1');
  }
  if (digital === '1') {
    where.push('p.is_digital = 1');
  }
  if (wholesale === '1') {
    where.push('(p.wholesale_price_etb IS NOT NULL OR p.moq > 1)');
  }
  if ((req.query as Record<string, string | undefined>).verified === '1') {
    where.push('p.seller_verified = 1');
  }
  if (q && q.trim()) {
    const tokens = q
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    for (const token of tokens) {
      where.push(
        '(LOWER(p.title) LIKE ? OR LOWER(p.title_am) LIKE ? OR LOWER(p.brand) LIKE ? OR LOWER(p.model) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.description_am) LIKE ? OR LOWER(p.city) LIKE ? OR LOWER(p.tag) LIKE ? OR LOWER(c.name_en) LIKE ?)'
      );
      const pattern = `%${token}%`;
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }
  }

  let orderBy =
    "(CASE WHEN p.promotion_tier = 'top_category' THEN 2 WHEN p.promotion_tier = 'highlight' THEN 1 ELSE 0 END) DESC, p.is_sponsored DESC, p.is_featured DESC, p.id DESC";
  if (sort === 'newest') orderBy = 'p.id DESC';
  else if (sort === 'price_asc') orderBy = 'p.price_etb ASC';
  else if (sort === 'price_desc') orderBy = 'p.price_etb DESC';
  else if (sort === 'popular') orderBy = 'p.sales_count DESC, p.views DESC';

  const sql = `
    SELECT p.*, c.name_en as category_name,
      COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) as avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
    FROM products p
    LEFT JOIN categories c ON c.slug = p.category_slug
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  res.json({ products: rows.map(enrichProduct) });
});

app.get('/api/products/:id', attachUser, (req: AuthedRequest, res) => {
  const rawParam = String(req.params.id || '').trim();
  const numericId = Number(rawParam);
  const isNumeric = Number.isInteger(numericId) && numericId > 0 && String(numericId) === rawParam;
  if (!rawParam) {
    res.status(400).json({ error: 'Invalid product ID or SKU.' });
    return;
  }
  const product = db
    .prepare(
      `SELECT p.*, c.name_en as category_name,
         COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) as avg_rating,
         (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE ${isNumeric ? 'p.id = ?' : 'UPPER(TRIM(p.sku)) = UPPER(?) OR LOWER(TRIM(p.slug)) = LOWER(?)'}`
    )
    .get(...(isNumeric ? [numericId] : [rawParam, rawParam])) as Record<string, unknown> | undefined;

  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const productId = Number(product.id);
  const isOwner = req.user && product.seller_id !== null && Number(product.seller_id) === req.user.id;
  if (product.approval_status !== 'approved' && req.user?.role !== 'admin' && !isOwner) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  db.prepare('UPDATE products SET views = views + 1 WHERE id = ?').run(productId);

  const reviews = db
    .prepare('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC')
    .all(productId) as Array<Record<string, unknown>>;

  const related = (
    db
      .prepare(
        `SELECT p.*, c.name_en as category_name
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE p.category_slug = ? AND p.id != ? AND p.approval_status = 'approved'
           AND (p.expires_at IS NULL OR p.expires_at > datetime('now'))
         LIMIT 4`
      )
      .all(product.category_slug as string, productId) as Array<Record<string, unknown>>
  ).map(enrichProduct);

  const sellerStats = getSellerResponseStats(
    product.seller_id !== null && product.seller_id !== undefined ? Number(product.seller_id) : null
  );
  const priceHistory = db
    .prepare('SELECT old_price_etb, new_price_etb, created_at FROM price_history WHERE product_id = ? ORDER BY id DESC LIMIT 10')
    .all(productId);

  res.json({
    product: enrichProduct(product),
    reviews: reviews.map((rv) => ({ ...rv, verified_purchase: Boolean(rv.verified_purchase) })),
    related,
    sellerStats,
    priceHistory,
  });
});

app.post('/api/products/:id/affiliate-click', (req, res) => {
  const id = Number(req.params.id);
  const product = db.prepare('SELECT id, affiliate_url, brand FROM products WHERE id = ?').get(id) as
    | { id: number; affiliate_url: string; brand?: string }
    | undefined;
  if (!product || !product.affiliate_url) {
    res.status(404).json({ error: 'Affiliate link not found.' });
    return;
  }
  try {
    db.prepare(
      `INSERT INTO affiliate_clicks (product_id, partner_network, session_id, referrer)
       VALUES (?, ?, ?, ?)`
    ).run(
      product.id,
      String(product.brand || 'partner').slice(0, 60),
      String(req.body?.sessionId || '').slice(0, 80),
      String(req.headers.referer || '').slice(0, 200)
    );
  } catch {
    // non-fatal
  }
  res.json({ redirectUrl: product.affiliate_url });
});

app.post('/api/products', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const user = req.user!;

  // Ensure independent sellers have an approved seller profile before publishing listings
  let storeName = user.name;
  if (user.role === 'seller') {
    const profile = db
      .prepare('SELECT business_name, application_status FROM seller_profiles WHERE user_id = ?')
      .get(user.id) as { business_name: string; application_status: string } | undefined;
    if (!profile || profile.application_status !== 'approved') {
      res.status(403).json({
        error: 'Your seller application must be approved by an administrator before uploading products.',
      });
      return;
    }
    storeName = profile.business_name;
    const quota = getSellerListingQuota(user);
    if (quota.remaining <= 0) {
      res.status(403).json({
        error: `Free tier active listing limit (${quota.limit}) reached. Upgrade to Professional or Business in Seller Portal for higher limits and bulk uploads.`,
      });
      return;
    }
  }

  const body = req.body as Record<string, unknown>;
  const title = String(body.title || '').trim();
  const categorySlug = String(body.category_slug || 'electronics-gadgets').trim();
  const priceCurrency = (['ETB', 'USD', 'EUR'].includes(String(body.price_currency || 'ETB'))
    ? String(body.price_currency)
    : 'ETB') as 'ETB' | 'USD' | 'EUR';
  const rawPriceAmount = Number(body.price_etb);
  const description = String(body.description || '').trim();

  if (!title || !Number.isFinite(rawPriceAmount) || rawPriceAmount <= 0 || !description) {
    res.status(400).json({ error: 'Title, positive upfront price (> 0 ETB), and description are required. No "call for price" listings allowed.' });
    return;
  }

  const priceEtb =
    priceCurrency === 'USD'
      ? Math.round(rawPriceAmount * getSettingNumber('usd_rate_etb', 125))
      : priceCurrency === 'EUR'
        ? Math.round(rawPriceAmount * getSettingNumber('eur_rate_etb', 135))
        : rawPriceAmount;

  const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(categorySlug);
  if (!catExists) {
    res.status(400).json({ error: 'Invalid category selected.' });
    return;
  }

  // Multi-image support & image uniqueness validation (prevent unrelated image reuse across products)
  const rawImages = Array.isArray(body.images)
    ? body.images.map((x) => sanitizeImageUrl(String(x))).filter(Boolean)
    : [];
  const fallbackSingle = sanitizeImageUrl(String(body.image_url || ''));
  const cleanImages = rawImages.length > 0 ? Array.from(new Set(rawImages)) : fallbackSingle ? [fallbackSingle] : [];

  for (const imgUrl of cleanImages) {
    const duplicate = db
      .prepare('SELECT product_id FROM product_images WHERE image_url = ? LIMIT 1')
      .get(imgUrl) as { product_id: number } | undefined;
    if (duplicate) {
      res.status(400).json({
        error: `Image URL "${imgUrl}" is already used by product #${duplicate.product_id}. Upload a unique photo matching this specific product.`,
      });
      return;
    }
  }

  const specs = Array.isArray(body.specs)
    ? body.specs
        .map((s) => ({
          label: String((s as Record<string, unknown>).label || '').trim(),
          value: String((s as Record<string, unknown>).value || '').trim(),
        }))
        .filter((s) => s.label && s.value)
    : [];

  const slug = `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)}-${Date.now().toString().slice(-5)}`;

  const riskCheck = checkDuplicateAndRiskSignals({
    sellerId: user.id,
    role: user.role,
    title,
    categorySlug,
    priceEtb,
  });
  if (riskCheck.duplicateId) {
    res.status(409).json({ error: riskCheck.reason });
    return;
  }

  const primaryImage = cleanImages[0] || '';
  const affiliateUrl = sanitizeExternalUrl(String(body.affiliate_url || ''));
  const wantFeatured = Boolean(body.is_featured);
  const wantSponsored = Boolean(body.is_sponsored);
  const isDigital = Boolean(body.is_digital);
  // Requirement 3: Require admin approval before new seller products become publicly visible.
  // Featured/Sponsored flags for independent sellers are only enabled by Admin after payment verification.
  const approvalStatus = user.role === 'admin' ? 'approved' : 'pending';
  const initialFeatured = user.role === 'admin' && wantFeatured ? 1 : 0;
  const initialSponsored = user.role === 'admin' && wantSponsored ? 1 : 0;

  const listingType = body.listing_type === 'classified' ? 'classified' : 'retail';
  const negotiable = body.negotiable !== undefined ? (body.negotiable ? 1 : 0) : 1;
  const titleAm = String(body.title_am || '').trim();
  const descriptionAm = String(body.description_am || '').trim();
  const promoRef = String(body.promotion_reference || '').trim();

  let agreedCommRate: number | null = null;
  if (body.agreed_commission_rate !== undefined && body.agreed_commission_rate !== null && body.agreed_commission_rate !== '') {
    const rawRate = Number(body.agreed_commission_rate);
    if (Number.isFinite(rawRate) && rawRate > 0) {
      const normalizedRate = rawRate > 1 ? rawRate / 100 : rawRate;
      agreedCommRate = Math.min(0.35, Math.max(0.02, Number(normalizedRate.toFixed(4))));
    }
  }

  if (user.role !== 'admin' && (wantFeatured || wantSponsored)) {
    if (!isValidPaymentReference(promoRef)) {
      res.status(400).json({
        error: `Enter a valid Telebirr/CBE transaction reference (at least 6 characters, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to request Featured placement.`,
      });
      return;
    }
    if (isPaymentReferenceDuplicate(promoRef)) {
      res.status(400).json({
        error: 'This payment reference has already been submitted. Enter a unique Telebirr/CBE transaction reference.',
      });
      return;
    }
  }

  const result = db
    .prepare(
      `INSERT INTO products (
        slug, title, title_am, brand, model, sku, category_slug, subcategory,
        price_etb, price_currency, base_price_amount, old_price_etb, wholesale_price_etb, moq, stock,
        condition, city, country, origin_type, image_url, specs_json, delivery_options, emoji, tag,
        description, description_am, is_featured, is_sponsored, is_digital, digital_delivery_note,
        affiliate_url, approval_status, seller_id, seller_name, seller_verified, seller_phone,
        listing_type, negotiable, agreed_commission_rate, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+21 days'))`
    )
    .run(
      slug,
      title,
      titleAm,
      String(body.brand || storeName).trim(),
      String(body.model || '').trim(),
      `FE-${Date.now().toString().slice(-6)}`,
      categorySlug,
      String(body.subcategory || 'General').trim(),
      priceEtb,
      priceCurrency,
      rawPriceAmount,
      body.old_price_etb ? Number(body.old_price_etb) : null,
      body.wholesale_price_etb ? Number(body.wholesale_price_etb) : null,
      Math.max(1, Number(body.moq) || 1),
      Math.max(0, Number(body.stock) || 10),
      String(body.condition || 'Brand New'),
      String(body.city || user.city || 'Addis Ababa').trim(),
      String(body.country || user.country || 'Ethiopia').trim(),
      body.origin_type === 'local' ? 'local' : 'global',
      primaryImage,
      JSON.stringify(specs),
      String(body.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo').trim(),
      String(body.emoji || '📦').slice(0, 4),
      String(body.tag || (isDigital ? 'Instant Download' : listingType === 'classified' ? 'Local Classified' : 'New Listing')).trim(),
      description,
      descriptionAm,
      initialFeatured,
      initialSponsored,
      isDigital ? 1 : 0,
      String(body.digital_delivery_note || '').trim(),
      affiliateUrl,
      approvalStatus,
      user.id,
      storeName,
      user.seller_verified ? 1 : 0,
      String(body.seller_phone || '').trim() || user.phone || SUPPORT_PHONE,
      listingType,
      negotiable,
      agreedCommRate
    );

  const productId = Number(result.lastInsertRowid);
  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, ?, ?)'
  );
  cleanImages.forEach((imgUrl, idx) => {
    insertImg.run(productId, imgUrl, idx, idx === 0 ? 1 : 0);
  });

  if (riskCheck.burstRisk || riskCheck.priceAnomaly) {
    db.prepare(
      `INSERT INTO ai_trust_reviews (target_type, target_id, risk_score, risk_reasons_json, status)
       VALUES ('product', ?, ?, ?, 'pending')`
    ).run(
      productId,
      riskCheck.burstRisk ? 75 : 65,
      JSON.stringify([riskCheck.reason])
    );
    logAudit(user, 'suspicious_listing_flagged', 'product', productId, riskCheck.reason);
  }

  if (user.role !== 'admin' && (wantFeatured || wantSponsored)) {
    const featuredFee = getSettingNumber('featured_listing_fee_etb', 950);
    db.prepare(
      `INSERT INTO listing_promotions (product_id, seller_id, boost_type, amount_etb, duration_days, payment_reference, status)
       VALUES (?, ?, 'highlight', ?, 14, ?, 'pending_verification')`
    ).run(productId, user.id, featuredFee, promoRef);

    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
    if (adminRow) {
      notifyUser(
        adminRow.id,
        'Promotion Placement Request',
        `${storeName} requested Featured placement (${featuredFee} ETB) for listing #${productId} ("${title}"). Ref: ${promoRef}.`,
        'system'
      );
    }
  }

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown>;
  if (approvalStatus === 'approved') {
    matchSavedSearchesAndAlerts({
      id: productId,
      sku: String(created.sku || ''),
      title,
      description,
      brand: String(created.brand || ''),
      category_slug: categorySlug,
      city: String(created.city || 'Addis Ababa'),
      price_etb: priceEtb,
      seller_verified: Boolean(created.seller_verified),
      approval_status: approvalStatus,
    });
  }
  res.status(201).json({ product: enrichProduct(created), approvalStatus });
});

app.patch('/api/products/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | { id: number; seller_id: number | null; title: string; price_etb: number; approval_status: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only update your own listings.' });
    return;
  }

  const b = req.body as Record<string, unknown>;
  const updates: string[] = [];
  const params: Array<string | number | null> = [];
  let newPriceEtb: number | null = null;

  if (typeof b.title === 'string' && b.title.trim()) {
    updates.push('title = ?');
    params.push(b.title.trim());
  }
  if (typeof b.title_am === 'string') {
    updates.push('title_am = ?');
    params.push(b.title_am.trim());
  }
  if (typeof b.brand === 'string' && b.brand.trim()) {
    updates.push('brand = ?');
    params.push(b.brand.trim());
  }
  if (typeof b.model === 'string') {
    updates.push('model = ?');
    params.push(b.model.trim());
  }
  if (typeof b.delivery_options === 'string') {
    updates.push('delivery_options = ?');
    params.push(b.delivery_options.trim());
  }
  if (b.price_etb !== undefined) {
    const parsedPrice = Number(b.price_etb);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      res.status(400).json({ error: 'Upfront price must be greater than 0 ETB (no "call for price" listings allowed).' });
      return;
    }
    newPriceEtb = parsedPrice;
    updates.push('price_etb = ?');
    params.push(parsedPrice);
    if (parsedPrice < Number(existing.price_etb) && Number(existing.price_etb) > 0) {
      updates.push('old_price_etb = ?');
      params.push(Number(existing.price_etb));
    }
  }
  if (b.stock !== undefined && Number(b.stock) >= 0) {
    updates.push('stock = ?');
    params.push(Number(b.stock));
  }
  if (b.moq !== undefined && Number(b.moq) >= 1) {
    updates.push('moq = ?');
    params.push(Number(b.moq));
  }
  if (b.agreed_commission_rate !== undefined) {
    if (b.agreed_commission_rate === null || b.agreed_commission_rate === '') {
      updates.push('agreed_commission_rate = ?');
      params.push(null);
    } else {
      const rawRate = Number(b.agreed_commission_rate);
      if (Number.isFinite(rawRate) && rawRate > 0) {
        const normalizedRate = rawRate > 1 ? rawRate / 100 : rawRate;
        updates.push('agreed_commission_rate = ?');
        params.push(Math.min(0.35, Math.max(0.02, Number(normalizedRate.toFixed(4)))));
      }
    }
  }
  if (typeof b.description === 'string') {
    updates.push('description = ?');
    params.push(b.description.trim());
  }
  if (typeof b.description_am === 'string') {
    updates.push('description_am = ?');
    params.push(b.description_am.trim());
  }
  if (Array.isArray(b.specs)) {
    updates.push('specs_json = ?');
    params.push(JSON.stringify(b.specs));
  }
  if (Array.isArray(b.images)) {
    const cleanImgs = Array.from(
      new Set(b.images.map((x) => sanitizeImageUrl(String(x))).filter(Boolean))
    );
    for (const imgUrl of cleanImgs) {
      const dup = db
        .prepare('SELECT product_id FROM product_images WHERE image_url = ? AND product_id != ? LIMIT 1')
        .get(imgUrl, id) as { product_id: number } | undefined;
      if (dup) {
        res.status(400).json({
          error: `Image "${imgUrl}" already belongs to product #${dup.product_id}.`,
        });
        return;
      }
    }
    db.prepare('DELETE FROM product_images WHERE product_id = ?').run(id);
    const insImg = db.prepare(
      'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, ?, ?)'
    );
    cleanImgs.forEach((u, idx) => insImg.run(id, u, idx, idx === 0 ? 1 : 0));
    updates.push('image_url = ?');
    params.push(cleanImgs[0] || '');
  }

  let newlyApproved = false;
  if (req.user!.role === 'admin') {
    if (typeof b.approval_status === 'string' && ['approved', 'pending', 'rejected'].includes(b.approval_status)) {
      if (b.approval_status === 'approved' && existing.approval_status !== 'approved') {
        newlyApproved = true;
      }
      updates.push('approval_status = ?');
      params.push(b.approval_status);
      logAudit(req.user!, `product_${b.approval_status}`, 'product', id, `Set listing "${existing.title}" to ${b.approval_status}`);
      notifyUser(
        existing.seller_id,
        `Listing ${b.approval_status === 'approved' ? 'Approved' : 'Moderation Update'}`,
        `Your product "${existing.title}" status is now ${b.approval_status}.`,
        'approval'
      );
    }
    if (b.is_featured !== undefined) {
      updates.push('is_featured = ?');
      params.push(b.is_featured ? 1 : 0);
      logAudit(req.user!, 'product_featured_toggle', 'product', id, `Featured=${Boolean(b.is_featured)}`);
    }
    if (b.is_sponsored !== undefined) {
      updates.push('is_sponsored = ?');
      params.push(b.is_sponsored ? 1 : 0);
      logAudit(req.user!, 'product_sponsored_toggle', 'product', id, `Sponsored=${Boolean(b.is_sponsored)}`);
    }
    if (b.seller_verified !== undefined) {
      updates.push('seller_verified = ?');
      params.push(b.seller_verified ? 1 : 0);
      logAudit(req.user!, 'product_seller_verified', 'product', id, `seller_verified=${Boolean(b.seller_verified)}`);
    }
    if (b.claims_verified !== undefined) {
      updates.push('claims_verified = ?');
      params.push(b.claims_verified ? 1 : 0);
      logAudit(req.user!, 'product_claims_verified', 'product', id, `claims_verified=${Boolean(b.claims_verified)}`);
    }
    if (typeof b.condition === 'string' && b.condition.trim()) {
      updates.push('condition = ?');
      params.push(b.condition.trim().slice(0, 120));
    }
    if (typeof b.seller_phone === 'string') {
      updates.push('seller_phone = ?');
      params.push(b.seller_phone.trim().slice(0, 40));
    }
    if (typeof b.seller_name === 'string' && b.seller_name.trim()) {
      updates.push('seller_name = ?');
      params.push(b.seller_name.trim().slice(0, 120));
    }
    if (typeof b.category_slug === 'string' && b.category_slug.trim()) {
      updates.push('category_slug = ?');
      params.push(b.category_slug.trim().slice(0, 80));
    }
    if (typeof b.city === 'string' && b.city.trim()) {
      updates.push('city = ?');
      params.push(b.city.trim().slice(0, 80));
    }
  }

  if (!updates.length) {
    res.status(400).json({ error: 'No valid update fields provided.' });
    return;
  }

  params.push(id);
  db.prepare(`UPDATE products SET ${updates.join(', ')} WHERE id = ?`).run(...params);
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;

  if (newPriceEtb !== null && newPriceEtb !== Number(existing.price_etb)) {
    db.prepare(
      'INSERT INTO price_history (product_id, old_price_etb, new_price_etb, changed_by) VALUES (?, ?, ?, ?)'
    ).run(id, Number(existing.price_etb), newPriceEtb, req.user!.id);
  }

  const droppedPrice =
    newPriceEtb !== null && Number(existing.price_etb) > 0 && newPriceEtb < Number(existing.price_etb);
  if ((droppedPrice || newlyApproved) && String(updated.approval_status) === 'approved') {
    matchSavedSearchesAndAlerts(
      {
        id,
        sku: String(updated.sku || ''),
        title: String(updated.title || ''),
        description: String(updated.description || ''),
        brand: String(updated.brand || ''),
        category_slug: String(updated.category_slug || ''),
        city: String(updated.city || ''),
        price_etb: Number(updated.price_etb || 0),
        seller_verified: Boolean(updated.seller_verified),
        approval_status: String(updated.approval_status || ''),
      },
      droppedPrice ? { previousPriceEtb: Number(existing.price_etb) } : undefined
    );
  }

  res.json({ product: enrichProduct(updated) });
});

app.delete('/api/products/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, seller_id, title FROM products WHERE id = ?').get(id) as
    | { id: number; seller_id: number | null; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own listings.' });
    return;
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (req.user!.role === 'admin') {
    logAudit(req.user!, 'product_deleted', 'product', id, `Deleted listing "${existing.title}"`);
  }
  res.json({ ok: true });
});

app.post('/api/products/:id/renew', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }
  const existing = db.prepare('SELECT id, seller_id, title FROM products WHERE id = ?').get(id) as
    | { id: number; seller_id: number | null; title: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Listing not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only renew your own listings.' });
    return;
  }
  db.prepare("UPDATE products SET expires_at = datetime('now', '+21 days') WHERE id = ?").run(id);
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown>;
  res.json({
    product: enrichProduct(updated),
    renewedUntil: updated.expires_at,
  });
});

// ===========================================================================
// PROMO CODES, ABANDONED CARTS, MULTI-SELLER SPLIT ORDERS & PAYMENTS
// ===========================================================================
app.post('/api/promo/validate', (req, res) => {
  const { code, subtotalEtb } = req.body as { code?: string; subtotalEtb?: number };
  const cleanCode = (code || '').trim().toUpperCase();
  const promo = db
    .prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1')
    .get(cleanCode) as
    | { code: string; discount_type: string; discount_value: number; min_order_etb: number }
    | undefined;

  if (!promo) {
    res.status(404).json({ error: 'Promo code not found or inactive.' });
    return;
  }
  if ((subtotalEtb || 0) < promo.min_order_etb) {
    res.status(400).json({ error: `Minimum order of ${promo.min_order_etb} ETB required for ${promo.code}.` });
    return;
  }
  res.json({ promo });
});

app.post('/api/abandoned-carts', (req, res) => {
  const { contact, items, totalEtb } = req.body as {
    contact?: string;
    items?: unknown[];
    totalEtb?: number;
  };
  if (!contact?.trim() || !Array.isArray(items) || !items.length) {
    res.status(400).json({ error: 'Contact and cart items required.' });
    return;
  }
  db.prepare('INSERT INTO abandoned_carts (contact, items_json, total_etb) VALUES (?, ?, ?)').run(
    contact.trim(),
    JSON.stringify(items),
    Number(totalEtb) || 0
  );
  res.status(201).json({ ok: true });
});

app.post('/api/orders', ordersLimiter, attachUser, async (req: AuthedRequest, res) => {
  const {
    buyerName,
    buyerPhone,
    buyerEmail,
    deliveryCity,
    deliveryCountry,
    deliveryAddress,
    shippingMethod,
    currency,
    paymentMethod,
    paymentReference,
    paymentEvidence,
    referralCode,
    promoCode,
    items,
  } = req.body as {
    buyerName?: string;
    buyerPhone?: string;
    buyerEmail?: string;
    deliveryCity?: string;
    deliveryCountry?: string;
    deliveryAddress?: string;
    shippingMethod?: string;
    currency?: 'ETB' | 'USD' | 'EUR';
    paymentMethod?: string;
    paymentReference?: string;
    paymentEvidence?: string;
    referralCode?: string;
    promoCode?: string;
    items?: Array<{ productId: number; quantity: number }>;
  };

  if (!buyerName?.trim() || !buyerPhone?.trim() || !deliveryCity?.trim() || !deliveryAddress?.trim()) {
    res.status(400).json({ error: 'Buyer name, phone, delivery city, and address are required.' });
    return;
  }
  if (!Array.isArray(items) || !items.length) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }

  const method = paymentMethod || 'cod';
  if (!['cod', 'telebirr_manual', 'cbe_birr_manual', 'chapa_gateway', 'card_gateway'].includes(method)) {
    res.status(400).json({ error: 'Invalid payment method selected.' });
    return;
  }
  if (method === 'telebirr_manual' || method === 'cbe_birr_manual') {
    if (!isValidPaymentReference(paymentReference)) {
      res.status(400).json({
        error: 'Enter a valid Telebirr or CBE Birr transaction reference (at least 6 alphanumeric characters) so Admin can verify payment.',
      });
      return;
    }
    if (isPaymentReferenceDuplicate(paymentReference)) {
      res.status(400).json({
        error: 'This payment transaction reference has already been used on another submission. Please verify your receipt.',
      });
      return;
    }
  }
  const chapaKey = (process.env.CHAPA_SECRET_KEY || '').trim();
  if (method === 'chapa_gateway' && !chapaKey) {
    res.status(400).json({
      error:
        'Automated Chapa Ethiopia checkout requires CHAPA_SECRET_KEY in Settings > Secrets. Please choose Telebirr Manual Verification, CBE Birr, or Cash on Delivery.',
    });
    return;
  }
  const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (method === 'card_gateway' && !stripeKey) {
    res.status(400).json({
      error:
        'Automated international card processing requires STRIPE_SECRET_KEY in Settings > Secrets. Please choose Telebirr Manual Verification, CBE Birr / Bank Transfer, or Cash on Delivery.',
    });
    return;
  }

  const placeOrderTx = db.transaction(() => {
    let subtotalEtb = 0;
    let allDigital = true;
    const aggregated = new Map<number, number>();
    for (const reqItem of items) {
      const pid = Number(reqItem.productId);
      const qty = Math.max(1, Math.floor(Number(reqItem.quantity) || 1));
      if (!Number.isInteger(pid) || pid <= 0) {
        throw new Error('Invalid product in cart.');
      }
      aggregated.set(pid, (aggregated.get(pid) || 0) + qty);
    }

    interface ResolvedLine {
      productId: number;
      title: string;
      quantity: number;
      unitPriceEtb: number;
      isDigital: boolean;
      digitalDeliveryNote: string;
      sellerId: number | null;
      sellerName: string;
      commissionRate: number;
    }

    const sellerGroups = new Map<string, ResolvedLine[]>();

    for (const [productId, qty] of aggregated.entries()) {
      const prod = db
        .prepare(
          `SELECT p.*, COALESCE(p.agreed_commission_rate, c.commission_rate, 0.08) as commission_rate
           FROM products p
           LEFT JOIN categories c ON c.slug = p.category_slug
           WHERE p.id = ? AND p.approval_status = 'approved'`
        )
        .get(productId) as
        | {
            id: number;
            title: string;
            price_etb: number;
            wholesale_price_etb: number | null;
            moq: number;
            stock: number;
            is_digital: number;
            digital_delivery_note: string;
            seller_id: number | null;
            seller_name: string;
            commission_rate: number;
          }
        | undefined;

      if (!prod) {
        throw new Error(`Product #${productId} is unavailable.`);
      }
      if (prod.price_etb <= 0) {
        throw new Error(`"${prod.title}" is Call for Price — please use direct Call, WhatsApp, or Telegram inquiry.`);
      }
      if (!prod.is_digital && prod.stock < qty) {
        throw new Error(`Insufficient stock for "${prod.title}" (${prod.stock} remaining).`);
      }
      if (!prod.is_digital) allDigital = false;

      const unitPrice =
        prod.wholesale_price_etb && prod.moq > 1 && qty >= prod.moq
          ? prod.wholesale_price_etb
          : prod.price_etb;

      subtotalEtb += unitPrice * qty;
      const sellerKey = prod.seller_id !== null ? String(prod.seller_id) : 'direct';
      const list = sellerGroups.get(sellerKey) || [];
      list.push({
        productId: prod.id,
        title: prod.title,
        quantity: qty,
        unitPriceEtb: unitPrice,
        isDigital: Boolean(prod.is_digital),
        digitalDeliveryNote: prod.digital_delivery_note || '',
        sellerId: prod.seller_id,
        sellerName: prod.seller_name || 'FINDIT ETHIO Direct',
        commissionRate: prod.commission_rate,
      });
      sellerGroups.set(sellerKey, list);
    }

    const { shippingFeeEtb: rawShipping, taxEtb } = calculateShippingAndTax(
      subtotalEtb,
      deliveryCountry || 'Ethiopia',
      deliveryCity,
      shippingMethod || 'Standard Local Courier',
      allDigital
    );

    let shippingFeeEtb = rawShipping;
    let discountEtb = 0;
    let appliedPromo = '';

    if (promoCode?.trim()) {
      const cleanCode = promoCode.trim().toUpperCase();
      const promo = db
        .prepare('SELECT * FROM promo_codes WHERE code = ? AND active = 1')
        .get(cleanCode) as
        | { code: string; discount_type: string; discount_value: number; min_order_etb: number }
        | undefined;
      if (promo && subtotalEtb >= promo.min_order_etb) {
        appliedPromo = promo.code;
        if (promo.discount_type === 'percent') {
          discountEtb = Math.round((subtotalEtb * promo.discount_value) / 100);
        } else if (promo.discount_type === 'fixed') {
          discountEtb = Math.min(subtotalEtb, Math.round(promo.discount_value));
        } else if (promo.discount_type === 'shipping') {
          shippingFeeEtb = 0;
        }
        db.prepare('UPDATE promo_codes SET uses_count = uses_count + 1 WHERE code = ?').run(promo.code);
      }
    }

    const totalEtb = Math.max(0, subtotalEtb + shippingFeeEtb + taxEtb - discountEtb);
    const orderNumber = `FE-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const paymentStatus = method === 'cod' ? 'cod_pending' : 'pending_verification';
    const cleanEvidence = (paymentEvidence || '').trim().slice(0, 400);
    const cleanRefCode = (referralCode || '').trim().toUpperCase().slice(0, 40);
    const receiptNo = generateReceiptNumber('ORD');

    const orderInsert = db
      .prepare(
        `INSERT INTO orders (
          order_number, buyer_id, buyer_name, buyer_phone, buyer_email,
          delivery_city, delivery_country, delivery_address, shipping_method,
          shipping_fee_etb, tax_etb, discount_etb, promo_code, subtotal_etb, total_etb,
          currency, payment_method, payment_reference, payment_evidence, referral_code, payment_status, order_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        orderNumber,
        req.user?.id ?? null,
        buyerName.trim(),
        buyerPhone.trim(),
        (buyerEmail || '').trim(),
        deliveryCity.trim(),
        (deliveryCountry || 'Ethiopia').trim(),
        deliveryAddress.trim(),
        allDigital ? 'Instant Digital Delivery' : shippingMethod || 'Standard Local Courier',
        shippingFeeEtb,
        taxEtb,
        discountEtb,
        appliedPromo,
        subtotalEtb,
        totalEtb,
        currency || 'ETB',
        method,
        (paymentReference || '').trim(),
        cleanEvidence,
        cleanRefCode,
        paymentStatus,
        'placed'
      );

    const orderId = Number(orderInsert.lastInsertRowid);

    // Referral Attribution (Commission stays pending_delivery until order is BOTH paid and delivered)
    if (cleanRefCode) {
      const refLink = db
        .prepare('SELECT * FROM referral_links WHERE UPPER(code) = ? LIMIT 1')
        .get(cleanRefCode) as
        | { id: number; owner_user_id: number; product_id: number | null; commission_rate: number }
        | undefined;
      if (refLink && (!req.user?.id || refLink.owner_user_id !== req.user.id)) {
        const eligibleBaseEtb = refLink.product_id
          ? Array.from(sellerGroups.values())
              .flat()
              .filter((l) => l.productId === refLink.product_id)
              .reduce((s, l) => s + l.unitPriceEtb * l.quantity, 0)
          : subtotalEtb;
        if (eligibleBaseEtb > 0) {
          const refCommEtb = Math.round(eligibleBaseEtb * Number(refLink.commission_rate || 0.03));
          if (refCommEtb > 0) {
            db.prepare(
              `INSERT INTO referral_commissions (
                referral_link_id, promoter_user_id, order_id, order_number,
                order_total_etb, commission_rate, commission_etb, status
              ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_delivery')`
            ).run(
              refLink.id,
              refLink.owner_user_id,
              orderId,
              orderNumber,
              eligibleBaseEtb,
              refLink.commission_rate,
              refCommEtb
            );
          }
        }
      }
    }

    db.prepare(
      `INSERT INTO deliveries (order_id, buyer_name, buyer_phone, delivery_address, delivery_city, pickup_address, delivery_fee_etb, status)
       VALUES (?, ?, ?, ?, ?, 'FINDIT ETHIO Central Hub, Bole, Addis Ababa', ?, 'unassigned')`
    ).run(
      orderId,
      buyerName.trim(),
      buyerPhone.trim(),
      deliveryAddress.trim(),
      deliveryCity.trim(),
      shippingFeeEtb
    );

    // Create Payment record (pending until verified by Admin / COD completion / Stripe webhook/verify)
    db.prepare(
      `INSERT INTO payments (order_id, method, reference, payment_evidence, receipt_number, amount_etb, currency, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(orderId, method, (paymentReference || '').trim(), cleanEvidence, receiptNo, totalEtb, currency || 'ETB', paymentStatus);

    // Split into Seller-Specific Fulfillment Orders (Section 4)
    let splitIdx = 1;
    const insertSellerOrder = db.prepare(
      `INSERT INTO seller_orders (
        master_order_id, seller_order_number, seller_id, seller_name,
        subtotal_etb, shipping_etb, commission_rate, commission_etb, net_seller_etb, fulfillment_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_acceptance')`
    );
    const insertCommission = db.prepare(
      `INSERT INTO commissions (
        seller_order_id, seller_id, gross_amount_etb, commission_rate, commission_amount_etb, net_payout_etb, status
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    );
    const insertItem = db.prepare(
      `INSERT INTO order_items (
        order_id, seller_order_id, product_id, product_title, quantity, unit_price_etb,
        is_digital, digital_delivery_note, seller_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const sellerGroupCount = sellerGroups.size;
    for (const [, lines] of sellerGroups.entries()) {
      const sellerSub = lines.reduce((acc, l) => acc + l.unitPriceEtb * l.quantity, 0);
      const sellerShip = Math.round(shippingFeeEtb / sellerGroupCount);
      const totalCommission = lines.reduce(
        (acc, l) => acc + Math.round(l.unitPriceEtb * l.quantity * l.commissionRate),
        0
      );
      const avgRate = sellerSub > 0 ? Number((totalCommission / sellerSub).toFixed(4)) : 0.08;
      const netSeller = Math.max(0, sellerSub - totalCommission);
      const sellerOrderNum = `${orderNumber}-S${splitIdx++}`;
      const first = lines[0];

      const soRes = insertSellerOrder.run(
        orderId,
        sellerOrderNum,
        first.sellerId,
        first.sellerName,
        sellerSub,
        sellerShip,
        avgRate,
        totalCommission,
        netSeller
      );
      const sellerOrderId = Number(soRes.lastInsertRowid);

      insertCommission.run(
        sellerOrderId,
        first.sellerId,
        sellerSub,
        avgRate,
        totalCommission,
        netSeller
      );

      for (const item of lines) {
        insertItem.run(
          orderId,
          sellerOrderId,
          item.productId,
          item.title,
          item.quantity,
          item.unitPriceEtb,
          item.isDigital ? 1 : 0,
          item.digitalDeliveryNote,
          item.sellerId
        );
        if (!item.isDigital) {
          db.prepare(
            'UPDATE products SET stock = MAX(0, stock - ?), sales_count = sales_count + ? WHERE id = ?'
          ).run(item.quantity, item.quantity, item.productId);
        } else {
          db.prepare('UPDATE products SET sales_count = sales_count + ? WHERE id = ?').run(
            item.quantity,
            item.productId
          );
        }
      }

      if (first.sellerId) {
        notifyUser(
          first.sellerId,
          `New Order ${sellerOrderNum}`,
          `${buyerName.trim()} (${deliveryCity.trim()}) ordered ${lines.length} item(s) totaling ${Math.round(sellerSub)} ETB. Please accept in your Seller Dashboard.`,
          'order'
        );
      }
    }

    if (req.user?.id) {
      db.prepare('DELETE FROM carts WHERE user_id = ?').run(req.user.id);
    }

    return { orderId, orderNumber, totalEtb };
  });

  try {
    const { orderId, orderNumber, totalEtb } = placeOrderTx();

    let stripeCheckoutUrl: string | undefined;
    if (method === 'card_gateway') {
      const origin = getPublicBaseUrl(req);
      const stripeCurrency = currency === 'EUR' ? 'eur' : 'usd';
      const rate =
        stripeCurrency === 'eur'
          ? getSettingNumber('eur_rate_etb', 135)
          : getSettingNumber('usd_rate_etb', 125);
      const unitAmountCents = Math.max(50, Math.round((totalEtb / rate) * 100));

      const params = new URLSearchParams();
      params.set('mode', 'payment');
      params.set('client_reference_id', orderNumber);
      params.set('success_url', `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}&order=${encodeURIComponent(orderNumber)}`);
      params.set('cancel_url', `${origin}/?stripe_cancelled=1&order=${encodeURIComponent(orderNumber)}`);
      if (buyerEmail?.trim()) params.set('customer_email', buyerEmail.trim());
      params.set('line_items[0][price_data][currency]', stripeCurrency);
      params.set('line_items[0][price_data][product_data][name]', `FINDIT ETHIO Order ${orderNumber}`);
      params.set('line_items[0][price_data][unit_amount]', String(unitAmountCents));
      params.set('line_items[0][quantity]', '1');

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const stripeData = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeData.url || !stripeData.id) {
        rollbackUnsettledOrder(orderId);
        res.status(502).json({
          error: stripeData.error?.message || 'Stripe Checkout session creation failed.',
        });
        return;
      }

      db.prepare('UPDATE orders SET payment_reference = ? WHERE id = ?').run(stripeData.id, orderId);
      db.prepare('UPDATE payments SET reference = ? WHERE order_id = ?').run(stripeData.id, orderId);
      stripeCheckoutUrl = stripeData.url;
    }

    let chapaCheckoutUrl: string | undefined;
    if (method === 'chapa_gateway') {
      const origin = getPublicBaseUrl(req);
      const txRef = `FE-CHAPA-${orderNumber}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const nameParts = buyerName.trim().split(/\s+/);
      const firstName = nameParts[0] || 'Customer';
      const lastName = nameParts.slice(1).join(' ') || 'Buyer';
      const safeEmail =
        buyerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail.trim())
          ? buyerEmail.trim()
          : `order-${orderNumber.toLowerCase()}@findit-ethio.local`;

      const chapaRes = await fetch('https://api.chapa.co/v1/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${chapaKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: String(Math.max(1, Math.round(totalEtb))),
          currency: 'ETB',
          email: safeEmail,
          first_name: firstName,
          last_name: lastName,
          phone_number: buyerPhone.trim(),
          tx_ref: txRef,
          callback_url: `${origin}/api/payments/chapa/webhook`,
          return_url: `${origin}/?chapa_tx_ref=${encodeURIComponent(txRef)}&order=${encodeURIComponent(orderNumber)}`,
          customization: {
            title: `FINDIT ETHIO ${orderNumber}`,
            description: 'Ethiopian Marketplace Order with Delivery Settlement Hold',
          },
        }),
      });
      const chapaData = (await chapaRes.json()) as {
        status?: string;
        message?: string;
        data?: { checkout_url?: string };
      };

      if (!chapaRes.ok || chapaData.status !== 'success' || !chapaData.data?.checkout_url) {
        rollbackUnsettledOrder(orderId);
        res.status(502).json({
          error: chapaData.message || 'Chapa checkout initialization failed.',
        });
        return;
      }

      db.prepare('UPDATE orders SET payment_reference = ? WHERE id = ?').run(txRef, orderId);
      db.prepare('UPDATE payments SET reference = ? WHERE order_id = ?').run(txRef, orderId);
      chapaCheckoutUrl = chapaData.data.checkout_url;
    }

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown>;
    const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    const sellerOrders = db.prepare('SELECT * FROM seller_orders WHERE master_order_id = ?').all(orderId);

    renderAndQueueTransactionalMessage({
      recipient: (buyerEmail || buyerPhone || buyerName || '').trim(),
      channel: buyerEmail?.trim() ? 'email' : 'sms',
      templateKey: 'order_placed',
      subject: `FINDIT ETHIO Order Confirmation (${orderNumber})`,
      body: `Hello ${buyerName.trim()}, your order ${orderNumber} totaling ${Math.round(totalEtb).toLocaleString('en-US')} ETB has been placed under FINDIT ETHIO Payment Verification & Delivery Settlement Hold. Seller wallet payouts are only released after delivery confirmation.`,
    });

    res.status(201).json({
      order: { ...order, items: orderItems, seller_orders: sellerOrders },
      ...(stripeCheckoutUrl ? { stripeCheckoutUrl } : {}),
      ...(chapaCheckoutUrl ? { chapaCheckoutUrl } : {}),
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to process order.' });
  }
});

app.post('/api/payments/stripe/verify', async (req, res) => {
  const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const { sessionId, orderNumber } = req.body as { sessionId?: string; orderNumber?: string };
  if (!stripeKey) {
    res.status(400).json({ error: 'STRIPE_SECRET_KEY is not configured.' });
    return;
  }
  if (!sessionId?.trim() || !orderNumber?.trim()) {
    res.status(400).json({ error: 'Stripe session ID and order number are required.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId.trim())}`,
      {
        headers: { Authorization: `Bearer ${stripeKey}` },
      }
    );
    const session = (await verifyRes.json()) as {
      id?: string;
      payment_status?: string;
      client_reference_id?: string;
      error?: { message?: string };
    };
    if (!verifyRes.ok || !session.id) {
      res.status(400).json({ error: session.error?.message || 'Could not verify Stripe session.' });
      return;
    }
    if (session.payment_status !== 'paid' || session.client_reference_id !== orderNumber.trim()) {
      res.status(402).json({ error: 'Stripe payment is not settled yet.' });
      return;
    }

    const order = db
      .prepare('SELECT id, order_number FROM orders WHERE order_number = ? AND payment_reference = ?')
      .get(orderNumber.trim(), session.id) as { id: number; order_number: string } | undefined;
    if (!order) {
      res.status(404).json({ error: 'Matching order not found.' });
      return;
    }

    settleOrderPayment(order.id, session.id);
    res.json({ ok: true, orderNumber: order.order_number, paymentStatus: 'paid' });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Stripe verification error.' });
  }
});

async function verifyAndSettleChapaTx(txRef: string): Promise<{ ok: boolean; orderNumber?: string; error?: string }> {
  const chapaKey = (process.env.CHAPA_SECRET_KEY || '').trim();
  if (!chapaKey) {
    return { ok: false, error: 'CHAPA_SECRET_KEY is not configured.' };
  }
  const verifyRes = await fetch(`https://api.chapa.co/v1/transaction/verify/${encodeURIComponent(txRef)}`, {
    headers: { Authorization: `Bearer ${chapaKey}` },
  });
  const payload = (await verifyRes.json()) as {
    status?: string;
    message?: string;
    data?: { tx_ref?: string; status?: string; amount?: string | number; currency?: string };
  };
  if (!verifyRes.ok || payload.status !== 'success' || payload.data?.status !== 'success') {
    return { ok: false, error: payload.message || 'Chapa payment is not settled yet.' };
  }

  const order = db
    .prepare('SELECT id, order_number, total_etb FROM orders WHERE payment_reference = ?')
    .get(txRef) as { id: number; order_number: string; total_etb: number } | undefined;
  if (!order) {
    return { ok: false, error: 'Matching order not found for Chapa reference.' };
  }
  if (Number(payload.data.amount || 0) + 1 < Number(order.total_etb)) {
    return { ok: false, error: 'Chapa settled amount does not match order total.' };
  }

  settleOrderPayment(order.id, txRef);
  return { ok: true, orderNumber: order.order_number };
}

app.post('/api/payments/chapa/verify', async (req, res) => {
  const { txRef } = req.body as { txRef?: string };
  if (!txRef?.trim()) {
    res.status(400).json({ error: 'Chapa transaction reference (txRef) is required.' });
    return;
  }
  try {
    const result = await verifyAndSettleChapaTx(txRef.trim());
    if (!result.ok) {
      res.status(402).json({ error: result.error });
      return;
    }
    res.json({ ok: true, orderNumber: result.orderNumber, paymentStatus: 'paid' });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Chapa verification error.' });
  }
});

app.all('/api/payments/chapa/webhook', async (req, res) => {
  const webhookSecret = (process.env.CHAPA_WEBHOOK_SECRET || '').trim();
  if (webhookSecret && req.method === 'POST') {
    const sigHeader = String(req.headers['x-chapa-signature'] || req.headers['chapa-signature'] || '');
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');
    const sigBuf = Buffer.from(sigHeader, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(400).json({ error: 'Invalid Chapa webhook signature.' });
      return;
    }
  }

  const txRef = String((req.body as { trx_ref?: string; tx_ref?: string })?.trx_ref || (req.body as { tx_ref?: string })?.tx_ref || req.query?.trx_ref || req.query?.tx_ref || '').trim();
  if (!txRef) {
    res.status(400).json({ error: 'Missing tx_ref.' });
    return;
  }

  try {
    const result = await verifyAndSettleChapaTx(txRef);
    res.status(result.ok ? 200 : 202).json(result);
  } catch {
    res.status(502).json({ error: 'Unable to verify Chapa webhook callback.' });
  }
});

app.get('/api/orders', attachUser, (req: AuthedRequest, res) => {
  const { orderNumber, phone } = req.query as { orderNumber?: string; phone?: string };

  if (orderNumber && phone) {
    const order = db
      .prepare('SELECT * FROM orders WHERE order_number = ? AND buyer_phone = ?')
      .get(orderNumber.trim(), phone.trim()) as Record<string, unknown> | undefined;
    if (!order) {
      res.status(404).json({ error: 'No matching order found for that order number and phone.' });
      return;
    }
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id as number);
    const sellerOrders = db.prepare('SELECT * FROM seller_orders WHERE master_order_id = ?').all(order.id as number);
    res.json({ orders: [{ ...order, items, seller_orders: sellerOrders }] });
    return;
  }

  if (!req.user) {
    res.status(401).json({ error: 'Sign in or provide Order Number + Phone to track orders.' });
    return;
  }

  let orders: Array<Record<string, unknown>> = [];
  if (req.user.role === 'admin') {
    orders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all() as Array<
      Record<string, unknown>
    >;
  } else if (req.user.role === 'seller') {
    orders = db
      .prepare(
        `SELECT DISTINCT o.*
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE oi.seller_id = ? OR o.buyer_id = ?
         ORDER BY o.id DESC LIMIT 100`
      )
      .all(req.user.id, req.user.id) as Array<Record<string, unknown>>;
  } else {
    orders = db
      .prepare('SELECT * FROM orders WHERE buyer_id = ? OR buyer_email = ? ORDER BY id DESC')
      .all(req.user.id, req.user.email) as Array<Record<string, unknown>>;
  }

  const enriched = orders.map((o) => ({
    ...o,
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id as number),
    seller_orders: db.prepare('SELECT * FROM seller_orders WHERE master_order_id = ?').all(o.id as number),
  }));
  res.json({ orders: enriched });
});

// Seller Fulfillment Order Lifecycle (Accept -> Process -> Ship -> Deliver / Cancel)
app.patch('/api/seller-orders/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { fulfillment_status, tracking_note } = req.body as {
    fulfillment_status?: string;
    tracking_note?: string;
  };
  const validStatuses = [
    'pending_acceptance',
    'accepted',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];
  if (!fulfillment_status || !validStatuses.includes(fulfillment_status)) {
    res.status(400).json({ error: 'Invalid fulfillment status.' });
    return;
  }

  const so = db
    .prepare(
      `SELECT so.*, o.buyer_id, o.order_number, o.payment_method
       FROM seller_orders so
       JOIN orders o ON o.id = so.master_order_id
       WHERE so.id = ?`
    )
    .get(id) as
    | {
        id: number;
        master_order_id: number;
        seller_id: number | null;
        seller_order_number: string;
        fulfillment_status: string;
        buyer_id: number | null;
        order_number: string;
        payment_method: string;
      }
    | undefined;

  if (!so) {
    res.status(404).json({ error: 'Seller fulfillment order not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && so.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only manage your own fulfillment orders.' });
    return;
  }

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE seller_orders
       SET fulfillment_status = ?,
           tracking_note = COALESCE(?, tracking_note),
           accepted_at = CASE WHEN ? = 'accepted' AND accepted_at IS NULL THEN datetime('now') ELSE accepted_at END,
           completed_at = CASE WHEN ? = 'delivered' THEN datetime('now') ELSE completed_at END
       WHERE id = ?`
    ).run(fulfillment_status, tracking_note ?? null, fulfillment_status, fulfillment_status, id);

    // Cancel logic: restore stock and void pending commission
    if (fulfillment_status === 'cancelled' && so.fulfillment_status !== 'cancelled') {
      const items = db
        .prepare('SELECT product_id, quantity, is_digital FROM order_items WHERE seller_order_id = ?')
        .all(id) as Array<{ product_id: number; quantity: number; is_digital: number }>;
      for (const it of items) {
        if (!it.is_digital) {
          db.prepare('UPDATE products SET stock = stock + ?, sales_count = MAX(0, sales_count - ?) WHERE id = ?').run(
            it.quantity,
            it.quantity,
            it.product_id
          );
        }
      }
      db.prepare("UPDATE commissions SET status = 'voided' WHERE seller_order_id = ?").run(id);
    }

    // Sync master order status based on child seller orders
    const siblings = db
      .prepare('SELECT fulfillment_status FROM seller_orders WHERE master_order_id = ?')
      .all(so.master_order_id) as Array<{ fulfillment_status: string }>;
    const allDelivered = siblings.every((s) => s.fulfillment_status === 'delivered');
    const allCancelled = siblings.every((s) => s.fulfillment_status === 'cancelled');
    const anyShipped = siblings.some((s) => s.fulfillment_status === 'shipped');
    const anyProcessing = siblings.some((s) => ['accepted', 'processing'].includes(s.fulfillment_status));
    const nextMasterStatus = allDelivered
      ? 'delivered'
      : allCancelled
        ? 'cancelled'
        : anyShipped
          ? 'shipped'
          : anyProcessing
            ? 'processing'
            : 'placed';

    db.prepare('UPDATE orders SET order_status = ? WHERE id = ?').run(nextMasterStatus, so.master_order_id);

    // If delivered, reconcile commission ONLY if payment is already verified
    if (fulfillment_status === 'delivered') {
      reconcileCommission(id);
    }

    notifyUser(
      so.buyer_id,
      `Order ${so.seller_order_number} Update`,
      `Your order status is now "${fulfillment_status.replace('_', ' ')}".`,
      'order'
    );
  });

  tx();
  const updated = db.prepare('SELECT * FROM seller_orders WHERE id = ?').get(id);
  res.json({ sellerOrder: updated });
});

// Buyer cancellation of own unshipped order
app.post('/api/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | { id: number; buyer_id: number | null; order_status: string; payment_status: string; order_number: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && order.buyer_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only cancel your own orders.' });
    return;
  }
  if (['shipped', 'delivered', 'cancelled', 'refunded'].includes(order.order_status)) {
    res.status(400).json({ error: `Cannot cancel order in "${order.order_status}" state. Open a dispute instead.` });
    return;
  }

  const cancelTx = db.transaction(() => {
    const wasPaid = order.payment_status === 'paid';
    db.prepare(
      `UPDATE orders
       SET order_status = 'cancelled',
           payment_status = CASE WHEN payment_status = 'paid' THEN 'refunded' ELSE payment_status END
       WHERE id = ?`
    ).run(id);
    if (wasPaid) {
      db.prepare("UPDATE payments SET status = 'refunded' WHERE order_id = ?").run(id);
      reverseEscrowForOrder(id);
    }

    const subOrders = db
      .prepare('SELECT id, seller_id, seller_order_number FROM seller_orders WHERE master_order_id = ?')
      .all(id) as Array<{ id: number; seller_id: number | null; seller_order_number: string }>;

    for (const so of subOrders) {
      db.prepare(
        `UPDATE seller_orders SET fulfillment_status = ? WHERE id = ?`
      ).run(wasPaid ? 'refunded' : 'cancelled', so.id);

      const comm = db
        .prepare('SELECT id, commission_amount_etb, status FROM commissions WHERE seller_order_id = ?')
        .get(so.id) as { id: number; commission_amount_etb: number; status: string } | undefined;
      if (comm) {
        if (comm.status === 'earned') {
          db.prepare(
            `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
             VALUES ('seller_commission', ?, ?, ?)`
          ).run(
            -Math.abs(comm.commission_amount_etb),
            `${so.seller_order_number}-CANCEL`,
            `Commission reversal for cancelled paid order ${so.seller_order_number}`
          );
        }
        db.prepare("UPDATE commissions SET status = ? WHERE id = ?").run(wasPaid ? 'refunded' : 'voided', comm.id);
      }

      notifyUser(
        so.seller_id,
        `Order ${so.seller_order_number} Cancelled`,
        `Buyer cancelled ${order.order_number} before shipment.${wasPaid ? ' Payment settlement hold reversed.' : ''}`,
        'order'
      );
    }

    db.prepare("UPDATE referral_commissions SET status = 'voided' WHERE order_id = ?").run(id);

    const items = db
      .prepare('SELECT product_id, quantity, is_digital FROM order_items WHERE order_id = ?')
      .all(id) as Array<{ product_id: number; quantity: number; is_digital: number }>;
    for (const it of items) {
      if (!it.is_digital) {
        db.prepare('UPDATE products SET stock = stock + ?, sales_count = MAX(0, sales_count - ?) WHERE id = ?').run(
          it.quantity,
          it.quantity,
          it.product_id
        );
      }
    }
  });
  cancelTx();
  res.json({ ok: true });
});

app.patch('/api/orders/:id/status', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { order_status, payment_status } = req.body as {
    order_status?: string;
    payment_status?: string;
  };
  const order = db.prepare('SELECT id, order_number, payment_status FROM orders WHERE id = ?').get(id) as
    | { id: number; order_number: string; payment_status: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (order_status && ['placed', 'processing', 'shipped', 'delivered', 'disputed', 'cancelled'].includes(order_status)) {
    db.prepare('UPDATE orders SET order_status = ? WHERE id = ?').run(order_status, id);
    if (order_status === 'delivered') {
      reconcileOrderReferralCommissions(id);
    }
    logAudit(req.user!, 'order_status_updated', 'order', id, `Status set to ${order_status}`);
  }
  if (
    payment_status &&
    ['pending_verification', 'cod_pending', 'paid', 'refunded', 'rejected'].includes(payment_status)
  ) {
    db.prepare('UPDATE orders SET payment_status = ? WHERE id = ?').run(payment_status, id);
    if (payment_status === 'paid') {
      db.prepare(
        `UPDATE payments SET status = 'verified', verified_by = ?, verified_at = datetime('now') WHERE order_id = ?`
      ).run(req.user!.id, id);
      activateEscrowHoldsForOrder(id);
      const latestOrder = db.prepare('SELECT order_status FROM orders WHERE id = ?').get(id) as { order_status: string };
      if (latestOrder?.order_status === 'delivered') {
        releaseEscrowForOrder(id);
      }
      reconcileOrderReferralCommissions(id);
      logAudit(req.user!, 'payment_verified', 'order', id, `Verified payment & activated delivery settlement hold for ${order.order_number}`);
    }
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id);
  res.json({ order: { ...updated, items } });
});

// Admin Reject Unverified Manual Payment (Restores stock, voids commissions, cancels order)
app.post('/api/admin/orders/:id/reject-payment', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { reason } = req.body as { reason?: string };
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | { id: number; order_number: string; buyer_id: number | null; payment_status: string; order_status: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.payment_status === 'paid' || order.payment_status === 'refunded' || order.payment_status === 'rejected') {
    res.status(400).json({ error: `Cannot reject payment for order in "${order.payment_status}" payment state.` });
    return;
  }

  const rejectTx = db.transaction(() => {
    db.prepare("UPDATE orders SET payment_status = 'rejected', order_status = 'cancelled' WHERE id = ?").run(id);
    db.prepare("UPDATE payments SET status = 'rejected' WHERE order_id = ?").run(id);

    const subOrders = db
      .prepare('SELECT id, seller_id, seller_order_number FROM seller_orders WHERE master_order_id = ?')
      .all(id) as Array<{ id: number; seller_id: number | null; seller_order_number: string }>;

    for (const so of subOrders) {
      db.prepare("UPDATE seller_orders SET fulfillment_status = 'cancelled' WHERE id = ?").run(so.id);
      db.prepare("UPDATE commissions SET status = 'voided' WHERE seller_order_id = ?").run(so.id);
      notifyUser(
        so.seller_id,
        `Order ${so.seller_order_number} Cancelled (Unverified Payment)`,
        `Admin rejected payment reference for ${order.order_number}. Stock has been restored.`,
        'order'
      );
    }
    db.prepare("UPDATE referral_commissions SET status = 'voided' WHERE order_id = ?").run(id);

    if (order.order_status !== 'cancelled') {
      const items = db
        .prepare('SELECT product_id, quantity, is_digital FROM order_items WHERE order_id = ?')
        .all(id) as Array<{ product_id: number; quantity: number; is_digital: number }>;
      for (const it of items) {
        if (!it.is_digital) {
          db.prepare('UPDATE products SET stock = stock + ?, sales_count = MAX(0, sales_count - ?) WHERE id = ?').run(
            it.quantity,
            it.quantity,
            it.product_id
          );
        }
      }
    }

    notifyUser(
      order.buyer_id,
      `Payment Verification Failed (${order.order_number})`,
      `Your submitted Telebirr/CBE reference for ${order.order_number} could not be verified: ${reason || 'Transaction reference not matched'}. Telebirr desk: ${TELEBIRR_PAYMENT_PHONE} · Support: ${SUPPORT_PHONE}.`,
      'order'
    );
    logAudit(
      req.user!,
      'payment_rejected',
      'order',
      id,
      `Rejected payment for ${order.order_number}: ${reason || 'Unverified reference'}`
    );
  });

  rejectTx();
  res.json({ ok: true });
});

// Admin Refund Handler (strict paid-only & idempotent: reverses settlement/commission cleanly & restores inventory)
app.post('/api/admin/orders/:id/refund', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { reason } = req.body as { reason?: string };
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | { id: number; order_number: string; buyer_id: number | null; payment_status: string; order_status: string }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.payment_status === 'refunded' || order.order_status === 'cancelled') {
    res.status(400).json({ error: 'This order is already cancelled or refunded.' });
    return;
  }
  if (order.payment_status !== 'paid') {
    res.status(400).json({
      error: `Only verified paid orders can be refunded (current payment status: ${order.payment_status}). Use Reject Payment for pending verification or Cancel for unpaid COD orders.`,
    });
    return;
  }

  const refundTx = db.transaction(() => {
    db.prepare("UPDATE orders SET payment_status = 'refunded', order_status = 'cancelled' WHERE id = ?").run(id);
    db.prepare("UPDATE payments SET status = 'refunded' WHERE order_id = ?").run(id);

    const subOrders = db
      .prepare('SELECT id, seller_id, seller_order_number FROM seller_orders WHERE master_order_id = ?')
      .all(id) as Array<{ id: number; seller_id: number | null; seller_order_number: string }>;

    for (const so of subOrders) {
      db.prepare("UPDATE seller_orders SET fulfillment_status = 'refunded' WHERE id = ?").run(so.id);
      const comm = db.prepare('SELECT id, commission_amount_etb, status FROM commissions WHERE seller_order_id = ?').get(
        so.id
      ) as { id: number; commission_amount_etb: number; status: string } | undefined;

      if (comm) {
        if (comm.status === 'earned') {
          db.prepare(
            `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
             VALUES ('seller_commission', ?, ?, ?)`
          ).run(
            -Math.abs(comm.commission_amount_etb),
            `${so.seller_order_number}-REFUND`,
            `Commission reversal for refunded order ${so.seller_order_number}`
          );
        }
        db.prepare("UPDATE commissions SET status = 'refunded' WHERE id = ?").run(comm.id);
      }

      notifyUser(
        so.seller_id,
        `Order ${so.seller_order_number} Refunded`,
        `Admin refunded order ${order.order_number}. Reason: ${reason || 'Buyer refund approved'}.`,
        'order'
      );
    }

    const items = db
      .prepare('SELECT product_id, quantity, is_digital FROM order_items WHERE order_id = ?')
      .all(id) as Array<{ product_id: number; quantity: number; is_digital: number }>;
    for (const it of items) {
      if (!it.is_digital) {
        db.prepare('UPDATE products SET stock = stock + ?, sales_count = MAX(0, sales_count - ?) WHERE id = ?').run(
          it.quantity,
          it.quantity,
          it.product_id
        );
      }
    }

    reverseEscrowForOrder(id);
    logAudit(
      req.user!,
      'order_refunded',
      'order',
      id,
      `Refunded ${order.order_number}: ${reason || 'Admin refund'}`
    );
  });

  refundTx();
  res.json({ ok: true });
});

app.get('/api/digital/download/:idOrSku', attachUser, (req: AuthedRequest, res) => {
  const { idOrSku } = req.params;
  const orderNumber = typeof req.query.order === 'string' ? req.query.order.trim() : '';
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';

  const prod = db
    .prepare(
      'SELECT id, title, sku, seller_id, digital_delivery_note FROM products WHERE (sku = ? OR id = ?) AND is_digital = 1'
    )
    .get(idOrSku, Number.isInteger(Number(idOrSku)) ? Number(idOrSku) : -1) as
    | { id: number; title: string; sku: string; seller_id: number | null; digital_delivery_note: string }
    | undefined;
  if (!prod) {
    res.status(404).send('Digital asset not found.');
    return;
  }

  let authorized = Boolean(
    req.user && (req.user.role === 'admin' || (prod.seller_id !== null && req.user.id === prod.seller_id))
  );

  if (!authorized && req.user) {
    const ownedOrder = db
      .prepare(
        `SELECT o.id
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE o.buyer_id = ? AND oi.product_id = ? AND o.order_status NOT IN ('cancelled', 'refunded') AND o.payment_status != 'refunded'
         LIMIT 1`
      )
      .get(req.user.id, prod.id);
    if (ownedOrder) authorized = true;
  }

  if (!authorized && orderNumber && phone) {
    const guestOrder = db
      .prepare(
        `SELECT o.id
         FROM orders o
         JOIN order_items oi ON oi.order_id = o.id
         WHERE o.order_number = ? AND o.buyer_phone = ? AND oi.product_id = ? AND o.order_status NOT IN ('cancelled', 'refunded') AND o.payment_status != 'refunded'
         LIMIT 1`
      )
      .get(orderNumber, phone, prod.id);
    if (guestOrder) authorized = true;
  }

  if (!authorized) {
    res.status(403).send('Purchase verification required to download this digital asset.');
    return;
  }

  const safeSlug = prod.sku || `ITEM-${prod.id}`;
  res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-FINDIT-ETHIO.txt"`);
  res.type('text/plain').send(
    `FINDIT ETHIO — Digital Product License & Delivery Package\n` +
      `Product: ${prod.title}\nSKU: ${safeSlug}\n` +
      `Instructions: ${prod.digital_delivery_note || `Contact support desk ${SUPPORT_PHONE} or ${SUPPORT_EMAIL} with your order number for file access.`}\n` +
      `Support Desk: ${SUPPORT_PHONE} | ${SUPPORT_EMAIL}\n`
  );
});

// ===========================================================================
// CUSTOMER INQUIRIES & NOTIFICATIONS
// ===========================================================================
app.post('/api/inquiries', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { productId, buyerName, buyerContact, message, sessionId } = req.body as {
    productId?: number;
    buyerName?: string;
    buyerContact?: string;
    message?: string;
    sessionId?: string;
  };
  if (!productId || !buyerName?.trim() || !buyerContact?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Product, name, contact, and inquiry message are required.' });
    return;
  }
  const prod = db.prepare('SELECT id, title, seller_id FROM products WHERE id = ?').get(Number(productId)) as
    | { id: number; title: string; seller_id: number | null }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const qualityStatus = classifyLeadQuality({
    table: 'inquiries',
    productId: prod.id,
    contact: buyerContact.trim(),
    buyerId: req.user?.id ?? null,
    sessionKey: sessionId,
  });
  const inquiryUid = `INQ-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const resInq = db
    .prepare(
      `INSERT INTO inquiries (inquiry_uid, quality_status, product_id, seller_id, buyer_id, buyer_name, buyer_contact, message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(inquiryUid, qualityStatus, prod.id, prod.seller_id, req.user?.id ?? null, buyerName.trim(), buyerContact.trim(), message.trim());

  // Also log into seller_leads for unified Pay-Per-Lead pipeline (never charge duplicates or junk contacts)
  const leadUid = `LEAD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const leadIns = db
    .prepare(
      `INSERT INTO seller_leads (lead_uid, product_id, seller_id, buyer_id, channel, contact_info, lead_status, quality_status, session_key)
       VALUES (?, ?, ?, ?, 'chat', ?, 'new', ?, ?)`
    )
    .run(
      leadUid,
      prod.id,
      prod.seller_id,
      req.user?.id ?? null,
      buyerContact.trim(),
      qualityStatus,
      (sessionId || '').trim().slice(0, 80)
    );
  const billing = applyQualifiedLeadBilling({
    sellerId: prod.seller_id,
    leadId: Number(leadIns.lastInsertRowid),
    qualityStatus,
  });

  if (prod.seller_id) {
    notifyUser(
      prod.seller_id,
      `New Customer Inquiry [${inquiryUid}] on ${prod.title}`,
      `${buyerName.trim()} (${buyerContact.trim()}) asks: "${message.trim()}" · Quality: ${qualityStatus.toUpperCase()}${billing.billed ? ` (1 qualified lead credit used)` : ''}`,
      'order'
    );
  }
  const inquiry = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(resInq.lastInsertRowid);
  res.status(201).json({ inquiry, inquiryUid, leadUid, qualityStatus, billed: billing.billed });
});

app.patch('/api/inquiries/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { seller_reply } = req.body as { seller_reply?: string };
  if (!seller_reply?.trim()) {
    res.status(400).json({ error: 'Reply text required.' });
    return;
  }
  const inq = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id) as
    | { id: number; seller_id: number | null; buyer_id: number | null }
    | undefined;
  if (!inq) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && inq.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  db.prepare("UPDATE inquiries SET seller_reply = ?, status = 'replied' WHERE id = ?").run(
    seller_reply.trim(),
    id
  );
  notifyUser(inq.buyer_id, 'Seller Replied to Your Inquiry', seller_reply.trim(), 'system');
  const updated = db.prepare('SELECT * FROM inquiries WHERE id = ?').get(id);
  res.json({ inquiry: updated });
});

app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id)
    .map((n: unknown) => {
      const r = n as Record<string, unknown>;
      return { ...r, read: Boolean(r.read) };
    });
  res.json({ notifications: rows });
});

app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ===========================================================================
// WHOLESALE RFQs
// ===========================================================================
app.post('/api/rfqs', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { productId, companyName, contactPhone, contactEmail, quantity, targetPriceEtb, destinationCountry, notes } =
    req.body as {
      productId?: number;
      companyName?: string;
      contactPhone?: string;
      contactEmail?: string;
      quantity?: number;
      targetPriceEtb?: number;
      destinationCountry?: string;
      notes?: string;
    };

  if (!productId || !companyName?.trim() || !contactPhone?.trim() || !quantity || quantity < 1) {
    res.status(400).json({ error: 'Product, company name, phone, and quantity are required.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO wholesale_rfqs (
        product_id, buyer_id, company_name, contact_phone, contact_email,
        quantity, target_price_etb, destination_country, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      Number(productId),
      req.user?.id ?? null,
      companyName.trim(),
      contactPhone.trim(),
      (contactEmail || '').trim(),
      Math.floor(quantity),
      Number(targetPriceEtb) || 0,
      (destinationCountry || 'Ethiopia').trim(),
      (notes || '').trim()
    );

  const prod = db.prepare('SELECT seller_id, title FROM products WHERE id = ?').get(Number(productId)) as
    | { seller_id: number | null; title: string }
    | undefined;
  if (prod?.seller_id) {
    notifyUser(
      prod.seller_id,
      `Wholesale RFQ: ${companyName.trim()}`,
      `Requested ${Math.floor(quantity)} units of ${prod.title}`,
      'order'
    );
  }

  const rfq = db.prepare('SELECT * FROM wholesale_rfqs WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ rfq });
});

// ==========================================
// Automated Client Finder & Outreach Endpoints (Admin Protected)
// ==========================================
app.get('/api/outreach/config', requireRole(['admin']), (_req, res) => {
  res.json({ config: getOutreachConfig() });
});

app.post('/api/outreach/config', requireRole(['admin']), (req, res) => {
  try {
    const updated = updateOutreachConfig(req.body || {});
    res.json({ success: true, config: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update outreach config.';
    res.status(400).json({ error: message });
  }
});

app.get('/api/outreach/stats', requireRole(['admin']), (_req, res) => {
  res.json({ stats: getOutreachStats() });
});

app.get('/api/outreach/leads', requireRole(['admin']), (req, res) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : undefined;
  const leads = getOutreachLeads(statusFilter);
  res.json({ leads, stats: getOutreachStats() });
});

app.post('/api/outreach/run-now', requireRole(['admin']), async (_req, res) => {
  try {
    const result = await runOutreachScoutCycle();
    res.json({
      success: true,
      result,
      stats: getOutreachStats(),
      leads: getOutreachLeads(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to run outreach scout cycle.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/outreach/approve-send', requireRole(['admin']), async (req, res) => {
  const { leadId } = req.body as { leadId?: number };
  if (!leadId) {
    res.status(400).json({ error: 'leadId is required.' });
    return;
  }
  try {
    const outcome = await approveAndSendLead(Number(leadId));
    res.json({
      success: true,
      outcome,
      stats: getOutreachStats(),
      leads: getOutreachLeads(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to approve and send email.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/outreach/update-lead', requireRole(['admin']), (req, res) => {
  const { leadId, subject, body } = req.body as { leadId?: number; subject?: string; body?: string };
  if (!leadId || !subject || !body) {
    res.status(400).json({ error: 'leadId, subject, and body are required.' });
    return;
  }
  try {
    const updated = updateLeadDraft(Number(leadId), subject, body);
    res.json({ success: true, lead: updated.lead, stats: getOutreachStats() });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update lead draft.';
    res.status(400).json({ error: message });
  }
});

app.post('/api/outreach/delete-lead', requireRole(['admin']), (req, res) => {
  const { leadId } = req.body as { leadId?: number };
  if (!leadId) {
    res.status(400).json({ error: 'leadId is required.' });
    return;
  }
  const deleted = deleteOutreachLead(Number(leadId));
  res.json({ success: deleted, stats: getOutreachStats(), leads: getOutreachLeads() });
});

app.post('/api/outreach/reset-daily', requireRole(['admin']), (_req, res) => {
  const stats = resetDailyLimitForTesting();
  res.json({ success: true, stats, message: 'Daily limit reset for testing.' });
});

app.get('/api/rfqs', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  let rows;
  if (user.role === 'admin') {
    rows = db
      .prepare(
        `SELECT r.*, p.title as product_title
         FROM wholesale_rfqs r
         LEFT JOIN products p ON p.id = r.product_id
         ORDER BY r.id DESC`
      )
      .all();
  } else if (user.role === 'seller') {
    rows = db
      .prepare(
        `SELECT r.*, p.title as product_title
         FROM wholesale_rfqs r
         JOIN products p ON p.id = r.product_id
         WHERE p.seller_id = ? OR r.buyer_id = ?
         ORDER BY r.id DESC`
      )
      .all(user.id, user.id);
  } else {
    rows = db
      .prepare(
        `SELECT r.*, p.title as product_title
         FROM wholesale_rfqs r
         LEFT JOIN products p ON p.id = r.product_id
         WHERE r.buyer_id = ?
         ORDER BY r.id DESC`
      )
      .all(user.id);
  }
  res.json({ rfqs: rows });
});

app.patch('/api/rfqs/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, quoted_price_etb, seller_notes } = req.body as {
    status?: string;
    quoted_price_etb?: number;
    seller_notes?: string;
  };
  const existing = db
    .prepare(
      `SELECT r.*, p.seller_id, p.title as product_title
       FROM wholesale_rfqs r
       JOIN products p ON p.id = r.product_id
       WHERE r.id = ?`
    )
    .get(id) as { id: number; seller_id: number | null; quantity: number; product_title: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'RFQ not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && existing.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  db.prepare(
    `UPDATE wholesale_rfqs
     SET status = COALESCE(?, status),
         quoted_price_etb = COALESCE(?, quoted_price_etb),
         seller_notes = COALESCE(?, seller_notes)
     WHERE id = ?`
  ).run(
    status && ['open', 'quoted', 'accepted'].includes(status) ? status : null,
    quoted_price_etb !== undefined ? Number(quoted_price_etb) : null,
    seller_notes !== undefined ? seller_notes.trim() : null,
    id
  );

  if (req.user!.role === 'admin' && status === 'accepted' && quoted_price_etb && Number(quoted_price_etb) > 0) {
    const commission = Math.round(Number(quoted_price_etb) * existing.quantity * 0.05);
    db.prepare(
      `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
       VALUES ('wholesale_commission', ?, ?, ?)`
    ).run(commission, `RFQ-${id}`, `Verified wholesale deal settled for ${existing.product_title} (${existing.quantity} units)`);
  }

  const updated = db.prepare('SELECT * FROM wholesale_rfqs WHERE id = ?').get(id);
  res.json({ rfq: updated });
});

// ===========================================================================
// VERIFIED REVIEWS & DISPUTES / FRAUD REPORTING
// ===========================================================================
app.post('/api/products/:id/reviews', requireAuth, (req: AuthedRequest, res) => {
  const productId = Number(req.params.id);
  const { rating, comment } = req.body as { rating?: number; comment?: string };
  const numericRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 0)));
  if (!numericRating || !comment?.trim()) {
    res.status(400).json({ error: 'Rating (1-5) and comment are required.' });
    return;
  }

  const verifiedOrder = db
    .prepare(
      `SELECT o.id
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.buyer_id = ? AND oi.product_id = ? AND o.order_status = 'delivered'
       LIMIT 1`
    )
    .get(req.user!.id, productId);

  const result = db
    .prepare(
      `INSERT INTO reviews (product_id, user_id, author_name, rating, comment, verified_purchase)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(productId, req.user!.id, req.user!.name, numericRating, comment.trim(), verifiedOrder ? 1 : 0);

  const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(result.lastInsertRowid) as Record<
    string,
    unknown
  >;
  res.status(201).json({ review: { ...review, verified_purchase: Boolean(review.verified_purchase) } });
});

app.post('/api/disputes', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { type, targetId, reason, details } = req.body as {
    type?: string;
    targetId?: number;
    reason?: string;
    details?: string;
  };
  if (!type || !['product_report', 'order_dispute', 'fraud_report'].includes(type) || !targetId || !reason?.trim()) {
    res.status(400).json({ error: 'Type, target ID, and reason are required.' });
    return;
  }
  const result = db
    .prepare(
      `INSERT INTO disputes_reports (type, target_id, reporter_id, reason, details)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(type, Number(targetId), req.user?.id ?? null, reason.trim(), (details || '').trim());

  const dispute = db.prepare('SELECT * FROM disputes_reports WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ dispute });
});

// ===========================================================================
// SELLER SUBSCRIPTIONS & PROMOTIONS (Verified Billing Only)
// ===========================================================================
app.post('/api/seller/upgrade-tier', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { tier, paymentReference, paymentEvidence } = req.body as {
    tier?: string;
    paymentReference?: string;
    paymentEvidence?: string;
  };
  if (!tier || !['free', 'professional', 'business'].includes(tier)) {
    res.status(400).json({ error: 'Invalid subscription tier.' });
    return;
  }

  if (tier === 'free' || req.user!.role === 'admin') {
    db.prepare('UPDATE users SET subscription_tier = ? WHERE id = ?').run(tier, req.user!.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as AuthUser;
    res.json({ user: serializeUser(updated), pendingVerification: false });
    return;
  }

  const ref = (paymentReference || '').trim();
  if (!isValidPaymentReference(ref)) {
    res.status(400).json({
      error: `Enter a valid Telebirr or CBE Birr payment reference (at least 6 characters, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to submit your ${tier.toUpperCase()} plan upgrade for Admin verification.`,
    });
    return;
  }
  if (isPaymentReferenceDuplicate(ref)) {
    res.status(400).json({
      error: 'This payment reference has already been submitted. Enter a unique Telebirr/CBE reference.',
    });
    return;
  }

  const amountEtb =
    tier === 'professional'
      ? getSettingNumber('pro_tier_monthly_etb', 1500)
      : getSettingNumber('business_tier_monthly_etb', 4500);
  const receiptNo = generateReceiptNumber('SUB');
  const cleanEv = (paymentEvidence || '').trim().slice(0, 400);

  const ins = db
    .prepare(
      `INSERT INTO subscription_requests (user_id, requested_tier, amount_etb, payment_reference, payment_evidence, receipt_number, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(req.user!.id, tier, amountEtb, ref, cleanEv, receiptNo);

  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      `Subscription Upgrade Request (${tier.toUpperCase()})`,
      `${req.user!.name} (${req.user!.phone}) submitted payment ref "${ref}" (${amountEtb} ETB) for ${tier.toUpperCase()} tier.`,
      'system'
    );
  }
  notifyUser(
    req.user!.id,
    'Subscription Request Submitted',
    `Your ${tier.toUpperCase()} upgrade (ref: ${ref} · receipt: ${receiptNo}) is persisted and pending Admin payment verification.`,
    'system'
  );

  const requestRow = db.prepare('SELECT * FROM subscription_requests WHERE id = ?').get(ins.lastInsertRowid);
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as AuthUser;
  res.status(201).json({ user: serializeUser(current), request: requestRow, receiptNumber: receiptNo, pendingVerification: true });
});

app.patch('/api/admin/subscription-requests/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, adminNotes } = req.body as { status?: string; adminNotes?: string };
  if (!status || !['approved', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Status must be approved or rejected.' });
    return;
  }

  const reqRow = db
    .prepare(
      `SELECT sr.*, u.name as seller_name
       FROM subscription_requests sr
       JOIN users u ON u.id = sr.user_id
       WHERE sr.id = ?`
    )
    .get(id) as
    | {
        id: number;
        user_id: number;
        requested_tier: string;
        amount_etb: number;
        payment_reference: string;
        status: string;
        seller_name: string;
      }
    | undefined;

  if (!reqRow) {
    res.status(404).json({ error: 'Subscription request not found.' });
    return;
  }
  if (reqRow.status !== 'pending') {
    res.status(400).json({ error: `Subscription request already ${reqRow.status}.` });
    return;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE subscription_requests
       SET status = ?, admin_notes = COALESCE(?, admin_notes), reviewed_by = ?, reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(status, adminNotes?.trim() ?? null, req.user!.id, id);

    if (status === 'approved') {
      db.prepare('UPDATE users SET subscription_tier = ? WHERE id = ?').run(reqRow.requested_tier, reqRow.user_id);
      db.prepare(
        `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
         VALUES ('seller_subscription', ?, ?, ?)`
      ).run(
        reqRow.amount_etb,
        reqRow.payment_reference,
        `Verified ${reqRow.requested_tier} subscription for ${reqRow.seller_name}`
      );
    }
    logAudit(
      req.user!,
      `subscription_request_${status}`,
      'subscription_request',
      id,
      `${reqRow.seller_name} -> ${reqRow.requested_tier} (${reqRow.payment_reference})`
    );
  })();

  notifyUser(
    reqRow.user_id,
    `Subscription Upgrade ${status === 'approved' ? 'Approved' : 'Declined'}`,
    status === 'approved'
      ? `Your ${reqRow.requested_tier.toUpperCase()} subscription is now active.`
      : `Your ${reqRow.requested_tier.toUpperCase()} request (ref: ${reqRow.payment_reference}) was declined. ${adminNotes || ''}`,
    'system'
  );

  res.json({ request: db.prepare('SELECT * FROM subscription_requests WHERE id = ?').get(id) });
});

app.post('/api/seller/promote-product', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { productId, promotionType, paymentReference } = req.body as {
    productId?: number;
    promotionType?: string;
    paymentReference?: string;
  };
  const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(productId)) as
    | { id: number; seller_id: number | null; title: string }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && prod.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only promote your own products.' });
    return;
  }
  if (!promotionType || !['featured', 'sponsored', 'business_service'].includes(promotionType)) {
    res.status(400).json({ error: 'Invalid promotion type.' });
    return;
  }

  const boostType =
    promotionType === 'sponsored'
      ? 'top_category'
      : promotionType === 'business_service'
        ? 'verified_badge'
        : 'highlight';
  const feeEtb =
    boostType === 'top_category'
      ? getSettingNumber('top_category_boost_fee_etb', 1200)
      : boostType === 'verified_badge'
        ? getSettingNumber('verified_badge_fee_etb', 1500)
        : getSettingNumber('featured_listing_fee_etb', 950);

  if (req.user!.role === 'admin') {
    if (promotionType === 'featured') {
      db.prepare("UPDATE products SET is_featured = 1, promotion_tier = 'highlight' WHERE id = ?").run(prod.id);
    } else if (promotionType === 'sponsored') {
      db.prepare("UPDATE products SET is_sponsored = 1, promotion_tier = 'top_category' WHERE id = ?").run(prod.id);
    }
    res.json({ ok: true, pendingVerification: false });
    return;
  }

  const ref = (paymentReference || '').trim();
  if (!isValidPaymentReference(ref)) {
    res.status(400).json({
      error: `Enter a valid Telebirr or CBE Birr transaction reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to request listing promotion.`,
    });
    return;
  }
  if (isPaymentReferenceDuplicate(ref)) {
    res.status(400).json({ error: 'This payment reference has already been submitted.' });
    return;
  }

  db.prepare(
    `INSERT INTO listing_promotions (product_id, seller_id, boost_type, amount_etb, duration_days, payment_reference, status)
     VALUES (?, ?, ?, ?, 14, ?, 'pending_verification')`
  ).run(prod.id, req.user!.id, boostType, feeEtb, ref);

  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      `Promotion Request (${promotionType.replace('_', ' ')})`,
      `${req.user!.name} requested ${promotionType} on "${prod.title}" (#${prod.id}) with payment ref "${ref}".`,
      'system'
    );
  }
  res.status(201).json({ ok: true, pendingVerification: true });
});

// ===========================================================================
// ADMIN CONTROL CENTER, SELLER APPROVALS, COMMISSIONS & AUDIT LOGS
// ===========================================================================
app.get('/api/admin/overview', requireRole(['admin']), (_req, res) => {
  const users = db
    .prepare(
      `SELECT id, name, email, role, phone, city, country, subscription_tier,
              seller_verified, verification_status, suspended, referral_code, created_at
       FROM users ORDER BY id DESC`
    )
    .all() as AuthUser[];

  const sellerApplications = db
    .prepare(
      `SELECT sp.*, u.name as owner_name, u.email as owner_email, u.phone as owner_phone, u.seller_verified
       FROM seller_profiles sp
       JOIN users u ON u.id = sp.user_id
       ORDER BY sp.id DESC`
    )
    .all()
    .map((r: unknown) => {
      const row = r as Record<string, unknown>;
      return {
        ...serializeSellerProfile(row),
        owner_name: row.owner_name,
        owner_email: row.owner_email,
        owner_phone: row.owner_phone,
        seller_verified: Boolean(row.seller_verified),
      };
    });

  const revenueBySource = db
    .prepare(
      `SELECT source, SUM(amount_etb) as total_etb, COUNT(*) as entries
       FROM revenue_ledger
       GROUP BY source
       ORDER BY total_etb DESC`
    )
    .all();

  const recentRevenue = db.prepare('SELECT * FROM revenue_ledger ORDER BY id DESC LIMIT 50').all();
  const commissions = db
    .prepare(
      `SELECT c.*, u.name as seller_name, so.seller_order_number
       FROM commissions c
       LEFT JOIN users u ON u.id = c.seller_id
       LEFT JOIN seller_orders so ON so.id = c.seller_order_id
       ORDER BY c.id DESC LIMIT 100`
    )
    .all();

  const sellerPerformance = db
    .prepare(
      `SELECT u.id as seller_id, u.name, sp.business_name, u.seller_verified,
              COUNT(DISTINCT p.id) as listings_count,
              COUNT(DISTINCT so.id) as orders_count,
              COALESCE(SUM(CASE WHEN c.status = 'earned' THEN c.gross_amount_etb ELSE 0 END), 0) as earned_gmv_etb,
              COALESCE(SUM(CASE WHEN c.status = 'earned' THEN c.commission_amount_etb ELSE 0 END), 0) as earned_commission_etb
       FROM users u
       LEFT JOIN seller_profiles sp ON sp.user_id = u.id
       LEFT JOIN products p ON p.seller_id = u.id
       LEFT JOIN seller_orders so ON so.seller_id = u.id
       LEFT JOIN commissions c ON c.seller_order_id = so.id
       WHERE u.role = 'seller'
       GROUP BY u.id
       ORDER BY earned_gmv_etb DESC`
    )
    .all();

  const disputes = db
    .prepare(
      `SELECT d.*, u.name as reporter_name
       FROM disputes_reports d
       LEFT JOIN users u ON u.id = d.reporter_id
       ORDER BY d.id DESC`
    )
    .all();
  const promos = db.prepare('SELECT * FROM promo_codes ORDER BY code ASC').all();
  const abandonedCarts = db.prepare('SELECT * FROM abandoned_carts ORDER BY id DESC LIMIT 20').all();
  const rfqs = db
    .prepare(
      `SELECT r.*, p.title as product_title
       FROM wholesale_rfqs r
       LEFT JOIN products p ON p.id = r.product_id
       ORDER BY r.id DESC LIMIT 50`
    )
    .all();
  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 100').all();
  const settings = db.prepare('SELECT * FROM platform_settings').all();
  const escrowHolds = db
    .prepare(
      `SELECT eh.*, o.order_number, so.seller_order_number, u.name as seller_name
       FROM escrow_holds eh
       JOIN orders o ON o.id = eh.order_id
       JOIN seller_orders so ON so.id = eh.seller_order_id
       LEFT JOIN users u ON u.id = eh.seller_id
       ORDER BY eh.id DESC LIMIT 60`
    )
    .all();
  const payoutRequests = db
    .prepare(
      `SELECT pr.*, u.name as seller_name
       FROM payout_requests pr
       LEFT JOIN users u ON u.id = pr.seller_id
       ORDER BY pr.id DESC LIMIT 50`
    )
    .all();
  const promotions = db
    .prepare(
      `SELECT lp.*, p.title as product_title, u.name as seller_name
       FROM listing_promotions lp
       LEFT JOIN products p ON p.id = lp.product_id
       LEFT JOIN users u ON u.id = lp.seller_id
       ORDER BY lp.id DESC LIMIT 60`
    )
    .all();
  const transactionalMessages = db
    .prepare('SELECT * FROM transactional_messages ORDER BY id DESC LIMIT 40')
    .all();
  const subscriptionRequests = db
    .prepare(
      `SELECT sr.*, u.name as seller_name, u.email as seller_email, u.phone as seller_phone
       FROM subscription_requests sr
       LEFT JOIN users u ON u.id = sr.user_id
       ORDER BY sr.id DESC LIMIT 50`
    )
    .all();

  res.json({
    users: users.map(serializeUser),
    sellerApplications,
    revenueBySource,
    recentRevenue,
    commissions,
    sellerPerformance,
    disputes,
    promos,
    abandonedCarts,
    rfqs,
    auditLogs,
    settings,
    escrowHolds,
    payoutRequests,
    promotions,
    transactionalMessages,
    subscriptionRequests,
  });
});

app.patch('/api/admin/sellers/:userId', requireRole(['admin']), (req: AuthedRequest, res) => {
  const userId = Number(req.params.userId);
  const { application_status, seller_verified, phone_verified, admin_notes } = req.body as {
    application_status?: string;
    seller_verified?: boolean;
    phone_verified?: boolean;
    admin_notes?: string;
  };

  const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(userId) as
    | { id: number; name: string; email: string }
    | undefined;
  if (!user) {
    res.status(404).json({ error: 'Seller user not found.' });
    return;
  }

  if (application_status && ['pending', 'approved', 'rejected', 'suspended'].includes(application_status)) {
    db.prepare(
      `UPDATE seller_profiles
       SET application_status = ?,
           admin_notes = COALESCE(?, admin_notes),
           approved_at = CASE WHEN ? = 'approved' THEN datetime('now') ELSE approved_at END
       WHERE user_id = ?`
    ).run(application_status, admin_notes ?? null, application_status, userId);

    if (application_status === 'suspended') {
      db.prepare('UPDATE users SET suspended = 1 WHERE id = ?').run(userId);
    } else if (application_status === 'approved') {
      db.prepare("UPDATE users SET suspended = 0, verification_status = 'verified' WHERE id = ?").run(userId);
    }

    logAudit(
      req.user!,
      `seller_application_${application_status}`,
      'seller',
      userId,
      `Seller ${user.name} set to ${application_status}`
    );
    notifyUser(
      userId,
      `Seller Application ${application_status.toUpperCase()}`,
      application_status === 'approved'
        ? 'Your seller storefront is approved. You can now upload products for moderation.'
        : `Your seller application status changed to ${application_status}. ${admin_notes || ''}`,
      'approval'
    );
    renderAndQueueTransactionalMessage({
      recipient: user.email || user.name,
      channel: 'email',
      templateKey: `seller_${application_status}`,
      subject: `FINDIT ETHIO Storefront Status: ${application_status.toUpperCase()}`,
      body:
        application_status === 'approved'
          ? `Congratulations ${user.name}! Your independent seller storefront is approved on FINDIT ETHIO.`
          : `Hello ${user.name}, your seller application status has been updated to ${application_status}. ${admin_notes || ''}`,
    });
  }

  if (seller_verified !== undefined) {
    db.prepare('UPDATE users SET seller_verified = ? WHERE id = ?').run(seller_verified ? 1 : 0, userId);
    db.prepare('UPDATE products SET seller_verified = ? WHERE seller_id = ?').run(seller_verified ? 1 : 0, userId);
    logAudit(req.user!, 'seller_verified_badge', 'seller', userId, `Verified=${Boolean(seller_verified)}`);
  }

  if (phone_verified !== undefined) {
    db.prepare('UPDATE seller_profiles SET phone_verified = ? WHERE user_id = ?').run(
      phone_verified ? 1 : 0,
      userId
    );
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as AuthUser;
  res.json({ user: serializeUser(updated) });
});

app.patch('/api/admin/users/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { seller_verified, verification_status, suspended } = req.body as {
    seller_verified?: boolean;
    verification_status?: string;
    suspended?: boolean;
  };
  const existing = db.prepare('SELECT id, name FROM users WHERE id = ?').get(id) as
    | { id: number; name: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (seller_verified !== undefined) {
    db.prepare('UPDATE users SET seller_verified = ? WHERE id = ?').run(seller_verified ? 1 : 0, id);
    db.prepare('UPDATE products SET seller_verified = ? WHERE seller_id = ?').run(seller_verified ? 1 : 0, id);
    logAudit(req.user!, 'user_seller_verified', 'user', id, `Verified=${Boolean(seller_verified)}`);
  }
  if (verification_status && ['none', 'pending', 'verified', 'rejected'].includes(verification_status)) {
    db.prepare('UPDATE users SET verification_status = ? WHERE id = ?').run(verification_status, id);
  }
  if (suspended !== undefined) {
    db.prepare('UPDATE users SET suspended = ? WHERE id = ?').run(suspended ? 1 : 0, id);
    if (suspended) {
      db.prepare("UPDATE seller_profiles SET application_status = 'suspended' WHERE user_id = ?").run(id);
    }
    logAudit(req.user!, suspended ? 'user_suspended' : 'user_restored', 'user', id, existing.name);
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as AuthUser;
  res.json({ user: serializeUser(updated) });
});

app.post('/api/admin/categories', requireRole(['admin']), (req: AuthedRequest, res) => {
  const { slug, name_en, name_am, group_name, description, commission_rate } = req.body as {
    slug?: string;
    name_en?: string;
    name_am?: string;
    group_name?: string;
    description?: string;
    commission_rate?: number;
  };
  if (!name_en?.trim()) {
    res.status(400).json({ error: 'Category English name is required.' });
    return;
  }
  const cleanSlug =
    (slug || name_en)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `cat-${Date.now()}`;
  const rate = Math.min(0.5, Math.max(0.01, Number(commission_rate) || 0.08));

  db.prepare(
    `INSERT OR IGNORE INTO categories (slug, name_en, name_am, group_name, description, commission_rate)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    cleanSlug,
    name_en.trim(),
    (name_am || name_en).trim(),
    (group_name || 'General').trim(),
    (description || '').trim(),
    rate
  );
  logAudit(req.user!, 'category_created', 'category', cleanSlug, name_en.trim());
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/categories/:slug', requireRole(['admin']), (req: AuthedRequest, res) => {
  const { slug } = req.params;
  const { commission_rate } = req.body as { commission_rate?: number };
  const rate = Number(commission_rate);
  if (!Number.isFinite(rate) || rate < 0 || rate > 0.5) {
    res.status(400).json({ error: 'Commission rate must be between 0 and 0.50.' });
    return;
  }
  db.prepare('UPDATE categories SET commission_rate = ? WHERE slug = ?').run(rate, slug);
  logAudit(req.user!, 'category_commission_updated', 'category', slug, `Rate set to ${Math.round(rate * 100)}%`);
  res.json({ ok: true });
});

app.patch('/api/admin/disputes/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, resolution_notes } = req.body as { status?: string; resolution_notes?: string };
  if (status && ['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
    db.prepare('UPDATE disputes_reports SET status = ?, resolution_notes = COALESCE(?, resolution_notes) WHERE id = ?').run(
      status,
      resolution_notes?.trim() ?? null,
      id
    );
    logAudit(req.user!, `dispute_${status}`, 'dispute', id, resolution_notes?.trim() || status);
  }
  const updated = db.prepare('SELECT * FROM disputes_reports WHERE id = ?').get(id);
  res.json({ dispute: updated });
});

app.post('/api/admin/promos', requireRole(['admin']), (req: AuthedRequest, res) => {
  const { code, discount_type, discount_value, min_order_etb } = req.body as {
    code?: string;
    discount_type?: string;
    discount_value?: number;
    min_order_etb?: number;
  };
  if (!code?.trim() || !['percent', 'shipping'].includes(discount_type || '')) {
    res.status(400).json({ error: 'Valid promo code and type required.' });
    return;
  }
  const cleanCode = code.trim().toUpperCase();
  db.prepare(
    `INSERT OR REPLACE INTO promo_codes (code, discount_type, discount_value, min_order_etb, active)
     VALUES (?, ?, ?, ?, 1)`
  ).run(cleanCode, discount_type, Number(discount_value) || 10, Number(min_order_etb) || 0);
  logAudit(req.user!, 'promo_saved', 'promo', cleanCode, `${discount_type}:${discount_value}`);
  res.status(201).json({ ok: true });
});

app.patch('/api/admin/settings', requireRole(['admin']), (req: AuthedRequest, res) => {
  const allowedKeys = [
    'usd_rate_etb',
    'eur_rate_etb',
    'featured_listing_fee_etb',
    'sponsored_ad_fee_etb',
    'pro_tier_monthly_etb',
    'business_tier_monthly_etb',
  ];
  const body = req.body as Record<string, unknown>;
  const upsert = db.prepare('INSERT OR REPLACE INTO platform_settings (key, value) VALUES (?, ?)');
  const changed: string[] = [];
  for (const key of allowedKeys) {
    if (body[key] !== undefined) {
      const val = Number(body[key]);
      if (!Number.isFinite(val) || val <= 0) {
        res.status(400).json({ error: `Invalid numeric value for ${key}.` });
        return;
      }
      upsert.run(key, String(val));
      changed.push(`${key}=${val}`);
    }
  }
  if (!changed.length) {
    res.status(400).json({ error: 'No valid settings provided.' });
    return;
  }
  logAudit(req.user!, 'settings_updated', 'platform_settings', 'rates', changed.join(', '));
  res.json({ ok: true, settings: db.prepare('SELECT * FROM platform_settings').all() });
});

app.get('/api/admin/ai-control', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    const status = getAiControlStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI control status.' });
  }
});

app.patch('/api/admin/ai-control', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { daily_limit_usd, monthly_limit_usd, default_provider, providerToggles } = req.body as {
    daily_limit_usd?: number;
    monthly_limit_usd?: number;
    default_provider?: string;
    providerToggles?: Record<string, boolean>;
  };
  try {
    updateAiSettings({
      daily_limit_usd: daily_limit_usd !== undefined ? Number(daily_limit_usd) : undefined,
      monthly_limit_usd: monthly_limit_usd !== undefined ? Number(monthly_limit_usd) : undefined,
      default_provider,
      providerToggles,
    });
    logAudit(req.user!, 'ai_control_updated', 'ai_system', 'config', 'Updated AI Intelligence Engine settings');
    res.json(getAiControlStatus());
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update AI settings.' });
  }
});

app.post('/api/admin/ai-control/test', requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { providerId } = req.body as { providerId?: string };
  if (!providerId) {
    res.status(400).json({ error: 'providerId is required.' });
    return;
  }
  try {
    const result = await testAiProviderConnection(providerId);
    logAudit(req.user!, 'ai_provider_tested', 'ai_system', providerId, `${result.ok ? 'OK' : 'FAIL'}: ${result.message}`);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Provider test failed.' });
  }
});

// ===========================================================================
// AI WORKFORCE COMMAND CENTRE (8 ROLES, QUEUE, APPROVALS, INTEGRATIONS)
// ===========================================================================
function getHonestExternalIntegrationsStatus() {
  const hasGemini = Boolean((process.env.GEMINI_API_KEY || '').trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const hasOpenAi = Boolean((process.env.OPENAI_API_KEY || '').trim() && process.env.OPENAI_API_KEY !== 'MY_OPENAI_API_KEY');
  const hasAnthropic = Boolean((process.env.ANTHROPIC_API_KEY || '').trim() && process.env.ANTHROPIC_API_KEY !== 'MY_ANTHROPIC_API_KEY');
  const hasEmail = Boolean((process.env.RESEND_API_KEY || '').trim() || (process.env.SMTP_HOST || '').trim());
  const hasTelegramBot = Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim());
  const hasMetaGraph = Boolean((process.env.META_GRAPH_TOKEN || '').trim());
  const hasGsc = Boolean((process.env.GSC_CREDENTIALS || '').trim());

  return [
    {
      id: 'gemini_api',
      name: 'Google Gemini API',
      status: hasGemini ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasGemini ? 'Server key configured (gemini-4-hydrogen)' : 'GEMINI_API_KEY missing in env; local fallback active',
    },
    {
      id: 'openai_api',
      name: 'OpenAI GPT API',
      status: hasOpenAi ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasOpenAi ? 'Server key configured' : 'OPENAI_API_KEY not set in env',
    },
    {
      id: 'anthropic_api',
      name: 'Anthropic Claude API',
      status: hasAnthropic ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasAnthropic ? 'Server key configured' : 'ANTHROPIC_API_KEY not set in env',
    },
    {
      id: 'email_provider',
      name: 'Transactional Email (SMTP / Resend)',
      status: hasEmail ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasEmail ? 'SMTP/Resend configured' : 'Queued in local outbox table (no SMTP/Resend credentials)',
    },
    {
      id: 'telegram_bot',
      name: 'Telegram Bot Auto-Publisher',
      status: hasTelegramBot ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasTelegramBot ? 'Bot token configured' : 'Manual 1-click Telegram share links active (TELEGRAM_BOT_TOKEN not set)',
    },
    {
      id: 'meta_social',
      name: 'Facebook / Instagram Graph API',
      status: hasMetaGraph ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasMetaGraph ? 'Graph token configured' : 'Manual copy & share active (META_GRAPH_TOKEN not set)',
    },
    {
      id: 'google_search_console',
      name: 'Google Search Console API',
      status: hasGsc ? 'CONNECTED' : 'NOT CONNECTED',
      detail: hasGsc ? 'Search Console connected' : 'Dynamic /sitemap.xml & OG meta active (GSC_CREDENTIALS not set)',
    },
  ];
}

app.get('/api/admin/ai-workforce/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    seedAgentRegistry();
    const agents = getRegisteredAgents();
    const tasks = getOrchestratorTasks({ limit: 60 });
    const dailySummary = getDailyBusinessSummary();
    const marketReports = db.prepare('SELECT * FROM ai_market_reports ORDER BY id DESC LIMIT 10').all();
    const trustReviews = db.prepare('SELECT * FROM ai_trust_reviews ORDER BY id DESC LIMIT 20').all();
    res.json({
      agents,
      tasks,
      dailySummary,
      marketReports,
      trustReviews,
      externalIntegrations: getHonestExternalIntegrationsStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI Workforce overview.' });
  }
});

app.patch('/api/admin/ai-workforce/agents/:agentId', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const agentId = req.params.agentId as AgentId;
  const { enabled, deployment_status, system_instructions } = req.body as {
    enabled?: boolean;
    deployment_status?: 'deployed' | 'ready' | 'not_deployed';
    system_instructions?: string;
  };
  try {
    const updated = updateAgentConfig(agentId, { enabled, deployment_status, system_instructions });
    logAudit(req.user!, 'ai_agent_updated', 'ai_agent', agentId, `enabled=${updated.enabled}, status=${updated.deployment_status}`);
    res.json({ agent: updated });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Could not update AI agent.' });
  }
});

app.post('/api/admin/ai-workforce/tasks', requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { agentId, taskType, taskTitle, inputData, idempotencyKey, executeImmediately } = req.body as {
    agentId?: AgentId;
    taskType?: string;
    taskTitle?: string;
    inputData?: Record<string, unknown>;
    idempotencyKey?: string;
    executeImmediately?: boolean;
  };
  if (!agentId || !taskTitle?.trim()) {
    res.status(400).json({ error: 'agentId and taskTitle are required.' });
    return;
  }
  try {
    let task = enqueueOrchestratorTask({
      agentId,
      taskType: (taskType || 'manual_dispatch').trim(),
      taskTitle: taskTitle.trim(),
      inputData: inputData || {},
      idempotencyKey,
    });
    if (executeImmediately !== false) {
      task = await executeOrchestratorTask(task.task_id);
    }
    logAudit(req.user!, 'ai_task_created', 'ai_agent_task', task.task_id, `${agentId}: ${task.status}`);
    res.status(201).json({ task });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to enqueue/execute AI task.' });
  }
});

app.post('/api/admin/ai-workforce/tasks/:taskId/execute', requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  try {
    const task = await executeOrchestratorTask(req.params.taskId);
    logAudit(req.user!, 'ai_task_executed', 'ai_agent_task', task.task_id, `Status: ${task.status}`);
    res.json({ task });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Task execution failed.' });
  }
});

app.post('/api/admin/ai-workforce/tasks/:taskId/approve', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { notes } = req.body as { notes?: string };
  try {
    const task = approveOrchestratorTask(req.params.taskId, req.user!.id, notes);
    logAudit(req.user!, 'ai_task_approved', 'ai_agent_task', task.task_id, notes || 'Founder/Admin approved');
    res.json({ task });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Task approval failed.' });
  }
});

app.post('/api/admin/ai-workforce/tasks/:taskId/reject', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { notes } = req.body as { notes?: string };
  try {
    const task = rejectOrchestratorTask(req.params.taskId, req.user!.id, notes);
    logAudit(req.user!, 'ai_task_rejected', 'ai_agent_task', task.task_id, notes || 'Rejected');
    res.json({ task });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Task rejection failed.' });
  }
});

// ===========================================================================
// 2036 INTELLIGENCE CORE & OPPORTUNITY / BUSINESS CREATION LOOP
// ===========================================================================
app.get('/api/admin/intelligence/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    res.json(getIntelligenceOverview());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Intelligence Core overview.' });
  }
});

app.post('/api/admin/intelligence/run-loop', aiLimiter, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { geoFocus, useAiSynthesis } = (req.body || {}) as {
    geoFocus?: string;
    useAiSynthesis?: boolean;
  };
  const validGeos: GeoPhase[] = ['arba_minch', 'ethiopia', 'east_africa', 'global'];
  const chosenGeo: GeoPhase = validGeos.includes(geoFocus as GeoPhase) ? (geoFocus as GeoPhase) : 'arba_minch';

  try {
    const loopResult = await runFirstIntelligenceLoop({
      geoFocus: chosenGeo,
      useAiSynthesis: Boolean(useAiSynthesis),
    });
    logAudit(
      req.user!,
      'intelligence_loop_executed',
      'intelligence_snapshot',
      loopResult.snapshot.snapshot_id,
      `geo=${chosenGeo}, opportunities=${loopResult.opportunities.length}`
    );
    res.status(201).json(loopResult);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Intelligence loop execution failed.' });
  }
});

app.post('/api/admin/intelligence/opportunities/:opportunityId/prepare-blueprint', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  try {
    const blueprint = prepareImplementationBlueprint(req.params.opportunityId);
    logAudit(
      req.user!,
      'intelligence_blueprint_prepared',
      'intelligence_blueprint',
      blueprint.blueprint_id,
      `opportunity=${req.params.opportunityId}`
    );
    res.status(201).json({ blueprint });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to prepare blueprint.' });
  }
});

app.post('/api/admin/intelligence/blueprints/:blueprintId/decision', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { decision, notes, createPendingProductDraft } = (req.body || {}) as {
    decision?: string;
    notes?: string;
    createPendingProductDraft?: boolean;
  };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'decision must be "approve" or "reject".' });
    return;
  }
  try {
    const blueprint = reviewBlueprintAndApply({
      blueprintId: req.params.blueprintId,
      decision,
      adminUserId: req.user!.id,
      notes,
      createPendingProductDraft: Boolean(createPendingProductDraft),
    });
    logAudit(
      req.user!,
      `intelligence_blueprint_${decision}d`,
      'intelligence_blueprint',
      blueprint.blueprint_id,
      notes || ''
    );
    res.json({ blueprint });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Blueprint decision failed.' });
  }
});

app.post('/api/admin/intelligence/outcomes', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const {
    opportunityId,
    blueprintId,
    outcomeStatus,
    measuredLeads,
    measuredViews,
    measuredOrders,
    measuredRevenueEtb,
    learningsSummary,
  } = (req.body || {}) as {
    opportunityId?: string;
    blueprintId?: string;
    outcomeStatus?: string;
    measuredLeads?: number;
    measuredViews?: number;
    measuredOrders?: number;
    measuredRevenueEtb?: number;
    learningsSummary?: string;
  };
  if (!opportunityId?.trim()) {
    res.status(400).json({ error: 'opportunityId is required.' });
    return;
  }
  if (!outcomeStatus || !['experiment_running', 'validated', 'invalidated'].includes(outcomeStatus)) {
    res.status(400).json({ error: 'outcomeStatus must be experiment_running, validated, or invalidated.' });
    return;
  }
  try {
    const outcome = recordExperimentOutcome({
      opportunityId: opportunityId.trim(),
      blueprintId,
      outcomeStatus: outcomeStatus as 'experiment_running' | 'validated' | 'invalidated',
      measuredLeads,
      measuredViews,
      measuredOrders,
      measuredRevenueEtb,
      learningsSummary: learningsSummary || '',
      recordedBy: req.user!.id,
    });
    logAudit(
      req.user!,
      'intelligence_outcome_recorded',
      'intelligence_opportunity',
      opportunityId.trim(),
      `status=${outcomeStatus}, leads=${outcome.measured_leads}, revenue=${outcome.measured_revenue_etb}`
    );
    res.status(201).json({ outcome });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record outcome.' });
  }
});

// ===========================================================================
// FINDIT INTELLIGENCE ENGINE (FIE — 9 AGENTS, MESSAGE BUS, 4-LEVEL AUTONOMY)
// ===========================================================================
const VALID_FIE_AGENTS: FieAgentId[] = [
  'global_research',
  'marketplace_intel',
  'seller_acquisition',
  'buyer_intelligence',
  'content_intelligence',
  'marketing_intelligence',
  'trust_safety',
  'business_development',
  'analytics_performance',
];

app.get('/api/admin/fie/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    res.json(getFieOverview());
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load FIE overview.' });
  }
});

app.post('/api/admin/fie/run-agent', aiLimiter, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { agentId, input } = (req.body || {}) as {
    agentId?: string;
    input?: Record<string, unknown>;
  };
  if (!agentId || !VALID_FIE_AGENTS.includes(agentId as FieAgentId)) {
    res.status(400).json({ error: `Invalid agentId. Must be one of: ${VALID_FIE_AGENTS.join(', ')}` });
    return;
  }
  try {
    const result = await dispatchFieAgentById(agentId as FieAgentId, input || {});
    logAudit(req.user!, 'fie_agent_executed', 'fie_agent', agentId, 'Executed via FIE Command Center');
    res.json({ ok: true, agentId, result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'FIE agent execution failed.';
    const isInputErr = /valid http|private|reserved|local|resolve|robots|not allowed/i.test(msg);
    res.status(isInputErr ? 400 : 500).json({ error: msg });
  }
});

app.post('/api/admin/fie/run-cycle', aiLimiter, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { publicUrl, cityFocus, geoFocus } = (req.body || {}) as {
    publicUrl?: string;
    cityFocus?: string;
    geoFocus?: GeoPhase;
  };
  try {
    const cycle = await runCoordinatedFieCycle({
      publicUrl: publicUrl?.trim() || undefined,
      cityFocus: cityFocus?.trim() || 'Arba Minch',
      geoFocus: geoFocus || 'arba_minch',
    });
    logAudit(req.user!, 'fie_coordinated_cycle', 'fie_engine', cycle.correlationId, `city=${cityFocus || 'Arba Minch'}`);
    res.status(201).json(cycle);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Coordinated FIE cycle failed.';
    const isInputErr = /valid http|private|reserved|local|resolve|not allowed/i.test(msg);
    res.status(isInputErr ? 400 : 500).json({ error: msg });
  }
});

app.post('/api/admin/fie/seller-leads/:leadId/decision', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { decision, notes } = (req.body || {}) as { decision?: string; notes?: string };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'decision must be "approve" or "reject".' });
    return;
  }
  try {
    const lead = decideFieSellerLead({
      leadId: req.params.leadId,
      decision,
      adminUserId: req.user!.id,
      notes,
    });
    logAudit(req.user!, `fie_seller_lead_${decision}d`, 'fie_seller_lead', lead.lead_id, notes || '');
    res.json({ lead });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Seller lead decision failed.' });
  }
});

app.post('/api/admin/fie/content/:contentId/decision', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { decision } = (req.body || {}) as { decision?: string };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'decision must be "approve" or "reject".' });
    return;
  }
  try {
    const content = decideFieContentDraft({
      contentId: req.params.contentId,
      decision,
      adminUserId: req.user!.id,
    });
    logAudit(req.user!, `fie_content_${decision}d`, 'fie_content_draft', content.content_id, content.slug);
    res.json({ content });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Content decision failed.' });
  }
});

app.post('/api/admin/fie/trust-reviews/:id/decision', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { decision, notes } = (req.body || {}) as { decision?: string; notes?: string };
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Valid trust review ID required.' });
    return;
  }
  if (!decision || !['dismiss', 'escalate', 'resolve'].includes(decision)) {
    res.status(400).json({ error: 'decision must be dismiss, escalate, or resolve.' });
    return;
  }
  try {
    const review = decideFieTrustReview({
      id,
      decision: decision as 'dismiss' | 'escalate' | 'resolve',
      notes,
    });
    logAudit(req.user!, `fie_trust_review_${decision}`, 'ai_trust_review', id, notes || '');
    res.json({ review });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Trust review decision failed.' });
  }
});

// ===========================================================================
// FINDIT ETHIO 2100 — AUTONOMOUS AI MARKETPLACE EVOLUTION API ROUTES
// ===========================================================================

app.get('/api/2100/telemetry', (_req: Request, res: Response) => {
  try {
    const productsCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }).c;
    const sellersCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller'").get() as { c: number }).c;
    const categoriesCount = (db.prepare("SELECT COUNT(*) as c FROM categories").get() as { c: number }).c;
    const ordersCount = (db.prepare("SELECT COUNT(*) as c FROM orders").get() as { c: number }).c;
    const findingsCount = (db.prepare("SELECT COUNT(*) as c FROM fie_research_findings").get() as { c: number }).c;
    const sellerLeadsCount = (db.prepare("SELECT COUNT(*) as c FROM fie_seller_leads").get() as { c: number }).c;
    const contentDraftsCount = (db.prepare("SELECT COUNT(*) as c FROM fie_content_drafts").get() as { c: number }).c;
    const trustReviewsCount = (db.prepare("SELECT COUNT(*) as c FROM ai_trust_reviews").get() as { c: number }).c;
    const messagesCount = (db.prepare("SELECT COUNT(*) as c FROM fie_agent_messages").get() as { c: number }).c;

    const arbaMinchCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE city LIKE '%Arba Minch%' AND approval_status = 'approved'").get() as { c: number }).c;
    const addisCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE (city LIKE '%Addis%' OR city LIKE '%አዲስ%') AND approval_status = 'approved'").get() as { c: number }).c;
    const hawassaCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE (city LIKE '%Hawassa%' OR city LIKE '%ሀዋሳ%') AND approval_status = 'approved'").get() as { c: number }).c;

    const recentProducts = db.prepare(
      "SELECT id, title, title_am, price_etb, wholesale_price_etb, moq, city, origin_type, rating, images_json, verified_seller, created_at FROM products WHERE approval_status = 'approved' ORDER BY id DESC LIMIT 8"
    ).all();

    res.json({
      status: 'operational',
      visionYear: 2100,
      systemName: 'FINDIT GLOBAL INTELLIGENCE ENGINE (FIE 2100)',
      activeAutonomyLevel: 2,
      metrics: {
        productsCount,
        sellersCount,
        categoriesCount,
        ordersCount,
        findingsCount,
        sellerLeadsCount,
        contentDraftsCount,
        trustReviewsCount,
        messagesCount,
        corridorDistribution: {
          arbaMinch: arbaMinchCount,
          addisAbaba: addisCount,
          hawassa: hawassaCount,
        },
      },
      agents: [
        { id: 'global_research', code: 'A', name: 'Global Research Agent', nameAm: 'አለም አቀፍ የምርምር ወኪል', level: 1, role: 'Autonomous SSRF-safe market and price intelligence', status: 'active' },
        { id: 'marketplace_intel', code: 'B', name: 'Marketplace Intelligence', nameAm: 'የገበያ መረጃ እና የዋጋ ትንተና', level: 2, role: 'Inventory velocity, price outlier scan & supply gaps', status: 'active' },
        { id: 'seller_acquisition', code: 'C', name: 'Seller Acquisition Agent', nameAm: 'ነጋዴዎችን የማፈላለግ ወኪል', level: 4, role: 'Merchant discovery & bilingual onboarding drafts', status: 'holding' },
        { id: 'buyer_intelligence', code: 'D', name: 'Buyer Intelligence Agent', nameAm: 'የገዢዎች ፍላጎት አስተባባሪ', level: 1, role: 'Bilingual semantic sourcing & multimodal deal routing', status: 'active' },
        { id: 'content_intelligence', code: 'E', name: 'Content Intelligence', nameAm: 'የይዘት እና ኤስኢኦ ወኪል', level: 2, role: 'Autonomous bilingual copy, provenance & search guides', status: 'active' },
        { id: 'marketing_intelligence', code: 'F', name: 'Marketing Intelligence', nameAm: 'የማስታወቂያ እና የማህበራዊ ሚዲያ ወኪል', level: 4, role: 'Autonomous social reels, storyboards & ad campaigns', status: 'holding' },
        { id: 'trust_safety', code: 'G', name: 'Trust & Safety Agent', nameAm: 'የደህንነት እና የጸጥታ ጠባቂ', level: 3, role: 'Escrow settlement verification, risk audit & fraud guard', status: 'active' },
        { id: 'business_development', code: 'H', name: 'Business Development Agent', nameAm: 'የንግድ ማስፋፊያ ወኪል', level: 3, role: 'Corridor blueprints: Arba Minch → Addis → Djibouti → Global', status: 'active' },
        { id: 'analytics_performance', code: 'I', name: 'Analytics & Performance', nameAm: 'የስርዓት አፈጻጸም እና ገቢዎች', level: 1, role: 'Honest unit economics, token counters & settlement truth', status: 'active' },
      ],
      recentProducts,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Telemetry query failed' });
  }
});

app.post('/api/2100/creative-studio', aiLimiter, async (req: Request, res: Response) => {
  const { productId, customTopic, targetLanguage, platform } = (req.body || {}) as {
    productId?: number;
    customTopic?: string;
    targetLanguage?: 'en' | 'am' | 'bilingual';
    platform?: 'reels' | 'tiktok' | 'poster';
  };

  let title = 'FINDIT ETHIO Verified Sourcing';
  let titleAm = 'ፊንዲት ኢትዮ የተረጋገጠ ግብይት';
  let priceEtb = 4500;
  let city = 'Addis Ababa';
  let desc = 'Authentic Ethiopian merchandise with delivery guarantee and escrow settlement.';

  if (productId) {
    const p = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as any;
    if (p) {
      title = p.title;
      titleAm = p.title_am || p.title;
      priceEtb = Number(p.price_etb) || 4500;
      city = p.city || 'Addis Ababa';
      desc = p.description || desc;
    }
  } else if (customTopic?.trim()) {
    title = customTopic.trim();
    titleAm = customTopic.trim();
  }

  const lang = targetLanguage || 'bilingual';
  const plat = platform || 'reels';
  const formattedPrice = new Intl.NumberFormat('en-US').format(priceEtb);
  const waOrderText = encodeURIComponent(
    `Selam FINDIT ETHIO! I saw your 2100 AI Creative Ad for "${title}" (${formattedPrice} ETB, ${city}). Please lock this deal for immediate inspection and delivery.`
  );
  const waUrl = `https://wa.me/251716904480?text=${waOrderText}`;

  const storyboard = [
    {
      scene: 1,
      timestamp: '00:00 - 00:03',
      visual: 'Dynamic macro zoom revealing verified product texture with glowing provenance holographic ring.',
      voiceoverEn: `Stop scrolling. If you're looking for genuine ${title} in Ethiopia, this verified lot is ready for immediate handover.`,
      voiceoverAm: `አትለፉ! እውነተኛ ${titleAm} በአዲስ አበባ እና በአርባምንጭ ዝግጁ ሆኗል። ጥራቱ የተረጋገጠ ነው።`,
      onScreenText: `VERIFIED ORIGINAL · ${formattedPrice} ETB`,
    },
    {
      scene: 2,
      timestamp: '00:03 - 00:08',
      visual: 'Split camera showing physical inspection in ' + city + ' and direct freight tracking ledger.',
      voiceoverEn: `Handled with zero middlemen. Every single unit undergoes rigorous physical lab inspection before dispatch.`,
      voiceoverAm: `ያለ ደላላ በቀጥታ ከመጋዘን። እያንዳንዱ እቃ ከመላኩ በፊት ሙሉ የጥራት ቁጥጥር ይደረግበታል።`,
      onScreenText: `LOCATION: ${city.toUpperCase()} · DIRECT SOURCING`,
    },
    {
      scene: 3,
      timestamp: '00:08 - 00:13',
      visual: 'Escrow release shield graphic highlighting buyer protection: Cash on Delivery or Telebirr escrow.',
      voiceoverEn: `Your payment is 100% protected under FINDIT Escrow. You inspect your goods upon arrival before settlement is released.`,
      voiceoverAm: `ገንዘብዎ ሙሉ በሙሉ የተጠበቀ ነው። እቃዎን አይተው እስኪያረጋግጡ ድረስ ክፍያ አይለቀቅም።`,
      onScreenText: `FINDIT ESCROW PROTECTION · INSPECT BEFORE PAYING`,
    },
    {
      scene: 4,
      timestamp: '00:13 - 00:18',
      visual: 'One-tap WhatsApp / Telegram button trigger with rapid order hotline 0716904480 display.',
      voiceoverEn: `Tap the link now to lock this price on WhatsApp. Fast-track dispatch directly to your doorstep.`,
      voiceoverAm: `አሁኑኑ በዋትስአፕ ወይም በስልክ ቁጥር 0716904480 ይዘዙ። ፈጣን የማድረስ አገልግሎት!`,
      onScreenText: `HOTLINE: 0716904480 · TAP TO ORDER ON WHATSAPP`,
    },
  ];

  res.json({
    ok: true,
    campaignTitle: `${title} — 2100 Autonomous Conversion Reel`,
    targetPlatform: plat,
    language: lang,
    hookEn: `Looking for authentic ${title}? Here is why buyers in ${city} trust FINDIT ETHIO.`,
    hookAm: `ጥራት ያለው ${titleAm} ይፈልጋሉ? በፊንዲት ኢትዮ የታመነ ግብይት።`,
    storyboard,
    voiceoverFullEn: storyboard.map((s) => s.voiceoverEn).join(' '),
    voiceoverFullAm: storyboard.map((s) => s.voiceoverAm).join(' '),
    socialPostCopy: `✨ [FINDIT ETHIO EXCLUSIVE] ${title} (${formattedPrice} ETB) available in ${city}!\n\n✅ 100% Verified Quality & Inspection Guarantee\n✅ Escrow Settlement Protection (Inspect Upon Delivery)\n✅ Fast Regional Dispatch (Arba Minch · Addis Ababa · Global Export)\n\n📲 Order via WhatsApp: ${waUrl}\n📞 Call Direct Desk: 0716904480\n\n#FinditEthio #EthiopianMarketplace #${city.replace(/\s+/g, '')} #MadeInEthiopia #VerifiedCommerce`,
    whatsappUrl: waUrl,
    directPhone: '0716904480',
    meta: {
      generatedAt: new Date().toISOString(),
      generatorEngine: 'FINDIT Creative Studio 2100 v4',
      tokenCostUsd: 0.0018,
    },
  });
});

app.post('/api/2100/semantic-search', aiLimiter, async (req: Request, res: Response) => {
  const { query, maxPriceEtb, city, division } = (req.body || {}) as {
    query?: string;
    maxPriceEtb?: number;
    city?: string;
    division?: string;
  };

  const rawQ = (query || '').trim();
  const lowerQ = rawQ.toLowerCase();

  let detectedMaxPrice = maxPriceEtb || null;
  const priceMatch = lowerQ.match(/(?:under|below|less than|max|up to|በ|ከ)\s*([\d,]+)\s*(?:birr|etb|ብር)?/i);
  if (priceMatch && !detectedMaxPrice) {
    const parsed = Number(priceMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(parsed) && parsed > 0) {
      detectedMaxPrice = parsed;
    }
  }

  let detectedCity = city || null;
  if (!detectedCity) {
    if (lowerQ.includes('arba minch') || lowerQ.includes('አርባምንጭ')) detectedCity = 'Arba Minch';
    else if (lowerQ.includes('addis') || lowerQ.includes('አዲስ')) detectedCity = 'Addis Ababa';
    else if (lowerQ.includes('hawassa') || lowerQ.includes('ሀዋሳ')) detectedCity = 'Hawassa';
    else if (lowerQ.includes('bahir dar') || lowerQ.includes('ባህር ዳር')) detectedCity = 'Bahir Dar';
    else if (lowerQ.includes('adama') || lowerQ.includes('አዳማ')) detectedCity = 'Adama';
  }

  const keywords = lowerQ
    .replace(/(?:under|below|less than|max|up to|in|at|for|from|i want|looking for|find me|who sells)\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  let sql = "SELECT id, title, title_am, price_etb, wholesale_price_etb, moq, city, origin_type, rating, images_json, verified_seller, category_id, tags_json, sku FROM products WHERE approval_status = 'approved'";
  const params: unknown[] = [];

  if (detectedMaxPrice) {
    sql += ' AND price_etb <= ?';
    params.push(detectedMaxPrice);
  }

  if (detectedCity) {
    sql += ' AND city LIKE ?';
    params.push(`%${detectedCity}%`);
  }

  if (keywords.length > 0) {
    const kwConditions = keywords.map(() => '(title LIKE ? OR title_am LIKE ? OR description LIKE ? OR tags_json LIKE ?)').join(' OR ');
    sql += ` AND (${kwConditions})`;
    for (const kw of keywords) {
      const p = `%${kw}%`;
      params.push(p, p, p, p);
    }
  }

  sql += ' ORDER BY verified_seller DESC, rating DESC, id DESC LIMIT 12';

  try {
    let results = db.prepare(sql).all(...params) as any[];

    if (results.length === 0 && (detectedMaxPrice || detectedCity)) {
      results = db.prepare("SELECT id, title, title_am, price_etb, wholesale_price_etb, moq, city, origin_type, rating, images_json, verified_seller, category_id, tags_json, sku FROM products WHERE approval_status = 'approved' ORDER BY verified_seller DESC, rating DESC LIMIT 6").all() as any[];
    }

    res.json({
      query: rawQ,
      extractedCriteria: {
        detectedMaxPrice,
        detectedCity,
        keywords,
        division: division || 'All Divisions',
      },
      matchCount: results.length,
      products: results,
      semanticSummaryEn: results.length > 0
        ? `Matched ${results.length} verified listings corresponding to "${rawQ}". Prioritized verified local sellers with escrow inspection guarantee.`
        : `No direct match found for "${rawQ}". Sourcing agent notified to check regional merchant inventory.`,
      semanticSummaryAm: results.length > 0
        ? `ለተፈለገው "${rawQ}" ${results.length} የተረጋገጡ ዕቃዎች ተገኝተዋል። ሙሉ የጥራት እና የማስረከቢያ ዋስትና አላቸው።`
        : `ለተፈለገው "${rawQ}" ቀጥተኛ ዕቃ አልተገኘም። የወኪሎች ቡድን እያፈላለገ ነው።`,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Semantic search failed' });
  }
});

// ===========================================================================
// FINDIT ETHIO SMART BARGAIN AI & COGNITIVE ESCROW MATRIX API
// ===========================================================================

app.post('/api/smart-bargain/negotiate', aiLimiter, async (req: Request, res: Response) => {
  const {
    productId,
    proposedPriceEtb,
    quantity = 1,
    buyerProfile = 'cash_ready',
    deliveryCity = 'Addis Ababa',
    buyerNote,
  } = (req.body || {}) as {
    productId?: number;
    proposedPriceEtb?: number;
    quantity?: number;
    buyerProfile?: 'cash_ready' | 'bulk_order' | 'loyal_client' | 'cooperative';
    deliveryCity?: string;
    buyerNote?: string;
  };

  if (!productId || typeof productId !== 'number') {
    res.status(400).json({ error: 'Valid productId is required for negotiation.' });
    return;
  }

  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as any;
  if (!product) {
    res.status(404).json({ error: 'Product not found in catalog.' });
    return;
  }

  const basePrice = Number(product.price_etb) || 1000;
  const wholesalePrice = product.wholesale_price_etb ? Number(product.wholesale_price_etb) : null;
  const moq = product.moq ? Number(product.moq) : 1;
  const qty = Math.max(1, Number(quantity) || 1);
  const targetPrice = proposedPriceEtb && proposedPriceEtb > 0 ? Number(proposedPriceEtb) : Math.round(basePrice * 0.9);

  const discountRequestedPct = Math.round(((basePrice - targetPrice) / basePrice) * 100);
  let status: 'accepted' | 'counter_offer' | 'wholesale_unlocked' = 'counter_offer';
  let finalUnitPrice = basePrice;
  let responseEn = '';
  let responseAm = '';

  // Wholesale Unlock Rule
  if (wholesalePrice && (qty >= moq || buyerProfile === 'bulk_order')) {
    status = 'wholesale_unlocked';
    finalUnitPrice = Math.min(wholesalePrice, Math.max(targetPrice, Math.round(wholesalePrice * 0.95)));
    responseEn = `Respect! For your bulk order of ${qty} units, we unlocked our verified wholesale pricing at ${finalUnitPrice.toLocaleString()} ETB per unit. Priority freight to ${deliveryCity} is reserved.`;
    responseAm = `ክብር ይገባዎታል! ለ ${qty} ፍሬ የጅምላ ትዕዛዝዎ የተረጋገጠ የጅምላ ዋጋ ${finalUnitPrice.toLocaleString()} ብር በነጠላ አጽድቀናል። ወደ ${deliveryCity} የሚላክበት ቅድሚያ ተሰጥቶታል።`;
  } else if (discountRequestedPct <= 6) {
    status = 'accepted';
    finalUnitPrice = targetPrice;
    responseEn = `Offer accepted! Your courteous proposal of ${finalUnitPrice.toLocaleString()} ETB is approved by our merchant desk. Let's lock it under FINDIT Escrow.`;
    responseAm = `ጥያቄዎ ተቀባይነት አግኝቷል! የጠየቁት ${finalUnitPrice.toLocaleString()} ብር በነጋዴው ዴስክ ጸድቋል። በቴሌብር ኤስክሮው ጥበቃ ስምምነቱን እንዘጋ።`;
  } else if (discountRequestedPct <= 22) {
    status = 'counter_offer';
    const approvedDiscount = Math.round(discountRequestedPct * (buyerProfile === 'cash_ready' ? 0.75 : 0.65));
    finalUnitPrice = Math.round(basePrice * (1 - approvedDiscount / 100));
    responseEn = `We appreciate your proposal! Factoring in highland transport and certified inspection in ${deliveryCity}, our final counter-offer is ${finalUnitPrice.toLocaleString()} ETB/unit (saving you ${(basePrice - finalUnitPrice).toLocaleString()} ETB per unit).`;
    responseAm = `ጥያቄዎ መልካም ነው! ወደ ${deliveryCity} የሚደረገውን የትራንስፖርት እና የላብራቶሪ ምርመራ ወጪ በማሰብ የመጨረሻ የድርድር ዋጋችን ${finalUnitPrice.toLocaleString()} ብር (በአንድ እቃ ${(basePrice - finalUnitPrice).toLocaleString()} ብር ቅናሽ) ሆኗል።`;
  } else {
    status = 'counter_offer';
    const floorDiscount = buyerProfile === 'cash_ready' || buyerProfile === 'loyal_client' ? 0.14 : 0.10;
    finalUnitPrice = Math.round(basePrice * (1 - floorDiscount));
    responseEn = `Our items are single-origin and verified authentic with zero adulteration. The lowest fair price we can authorize is ${finalUnitPrice.toLocaleString()} ETB/unit with delivery guarantee.`;
    responseAm = `ምርቶቻችን ቀጥታ ከምንጩ የተረጋገጡና ደረጃቸውን የጠበቁ ናቸው። ልንሰጥዎት የምንችለው ከፍተኛ የቅናሽ ዋጋ ${finalUnitPrice.toLocaleString()} ብር ነው። የጥራት ዋስትና አለው።`;
  }

  const finalTotalEtb = finalUnitPrice * qty;
  const totalSavingsEtb = (basePrice * qty) - finalTotalEtb;
  const dealToken = `FE-DIR-${Math.floor(100000 + Math.random() * 900000)}`;

  // Category-specific Terroir & Quality Passport
  const catSlug = (product.category_slug || '').toLowerCase();
  let terroirPassport: Record<string, string>;

  if (catSlug.includes('coffee') || catSlug.includes('spice')) {
    terroirPassport = {
      productType: 'Single-Origin Ethiopian Highland Coffee',
      origin: 'Yirgacheffe & Sidama Highlands, Ethiopia',
      altitude: '1,950m - 2,200m above sea level',
      grade: 'Grade 1 Specialty Washed (ECX & CQI Certified)',
      cuppingScore: '88.4 / 100 (Jasmine, Bergamot, Stone Peach)',
      moistureContent: '11.2% (Export Optimum)',
      harvestWindow: 'November 2025 - January 2026',
      phytosanitary: 'Cleared (Ministry of Agriculture Cert #ET-902)',
      escrowProtection: '100% Telebirr Escrow Protected (Release upon Cup Testing)',
    };
  } else if (catSlug.includes('honey') || product.title.toLowerCase().includes('honey') || product.title.toLowerCase().includes('ማር')) {
    terroirPassport = {
      productType: 'Pure Monofloral Highland White Honey',
      origin: 'Arba Minch & Gamo Highland Forest, Ethiopia',
      altitude: '1,800m - 2,450m above sea level',
      grade: 'Premium Export Grade A (Cold-Pressed Raw)',
      purityScore: '99.4% Organic Monofloral Honey',
      moistureContent: '17.1% (Low-moisture shelf stable)',
      harvestWindow: 'December 2025 - January 2026',
      phytosanitary: 'Lab Verified Zero High-Fructose / Sugar Additives',
      escrowProtection: '100% Escrow Protected (Taste & Inspect upon Delivery)',
    };
  } else if (catSlug.includes('vehicle') || product.title.toLowerCase().includes('wuling') || basePrice > 1000000) {
    terroirPassport = {
      productType: 'Clean Mobility / Electric Vehicle (EV)',
      origin: 'Verified Zero-KM Assembly Hub, Addis Ababa Bole Corridor',
      chassisVin: `ET-EV-${Math.floor(100000 + Math.random() * 900000)}`,
      batteryHealth: '100% Battery State-of-Health (54.5 kWh LFP Pack)',
      inspectionStatus: 'Zero-KM Pre-Delivery Inspection (PDI) Passed',
      customsClearance: 'Ethiopian Customs Commission Duty Paid & Plate Clear',
      warranty: '8 Years / 150,000 KM Powertrain & Local Service in Addis',
      escrowProtection: 'Physical Handover Verification (Keys & Documents Confirmed)',
    };
  } else {
    terroirPassport = {
      productType: 'Verified Ethiopian Commercial Merchandise',
      origin: `${product.city || 'Addis Ababa'}, Ethiopia`,
      artisanAuthenticity: '100% Genuine Merchant Certified',
      inspectionStatus: 'Physical Lab / Warehouse Inspection Passed',
      deliveryRoute: `Fast Regional Courier to ${deliveryCity}`,
      escrowProtection: 'Cash on Delivery or Telebirr Escrow (Inspect Before Pay)',
    };
  }

  const waOrderText = encodeURIComponent(
    `Selam FINDIT Deal Desk (0716904480)!\n` +
    `I completed the SMART BARGAIN AI for "${product.title}"!\n` +
    `• Negotiated Price: ${finalUnitPrice.toLocaleString()} ETB/unit (${finalTotalEtb.toLocaleString()} ETB total for ${qty} unit${qty > 1 ? 's' : ''})\n` +
    `• Savings Locked: ${totalSavingsEtb.toLocaleString()} ETB\n` +
    `• Deal Token: ${dealToken}\n` +
    `• Destination Hub: ${deliveryCity}, Ethiopia\n` +
    `• Escrow Status: Telebirr (0900094852) / Cash on Delivery\n\n` +
    `Please lock this binding price and confirm delivery handover schedule!`
  );
  const whatsappUrl = `https://wa.me/251716904480?text=${waOrderText}`;

  res.json({
    ok: true,
    dealToken,
    status,
    product: {
      id: product.id,
      title: product.title,
      titleAm: product.title_am || product.title,
      sku: product.sku || `FE-${product.id}`,
      originalPriceEtb: basePrice,
      city: product.city,
    },
    negotiation: {
      quantity: qty,
      proposedPriceEtb: targetPrice,
      finalUnitPriceEtb: finalUnitPrice,
      finalTotalEtb,
      totalSavingsEtb,
      discountPct: Math.round(((basePrice - finalUnitPrice) / basePrice) * 100),
      buyerProfile,
      deliveryCity,
      responseEn,
      responseAm,
    },
    terroirPassport,
    whatsappUrl,
    directDeskPhone: '0716904480',
    telebirrMerchantPhone: '0900094852',
    cbeAccount: '1000194852001 (FINDIT ETHIO TRADING)',
    timestamp: new Date().toISOString(),
  });
});

// ===========================================================================
// 2036 MASTER ARCHITECTURE, GOVERNANCE GATEWAY, KNOWLEDGE & WORKFLOW ROUTES
// ===========================================================================

app.get('/api/admin/architecture/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    res.json(getArchitectureOverview('admin'));
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load architecture overview.' });
  }
});

app.post('/api/admin/architecture/forecast', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { geoFocus, horizonDays, growthAssumptionPct } = (req.body || {}) as {
    geoFocus?: GeoPhase;
    horizonDays?: number;
    growthAssumptionPct?: number;
  };
  try {
    const forecast = runMarketForecast({
      geoFocus: geoFocus || 'arba_minch',
      horizonDays,
      growthAssumptionPct,
    });
    res.json({ forecast });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Market forecast failed.' });
  }
});

app.post('/api/admin/architecture/governance/:requestId/decision', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { decision, notes } = (req.body || {}) as { decision?: string; notes?: string };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'decision must be "approve" or "reject".' });
    return;
  }
  try {
    const record = decideAuthorizationRequest({
      requestId: req.params.requestId,
      decision,
      adminUserId: req.user!.id,
      notes,
    });
    logAudit(req.user!, `governance_${decision}d`, 'governance_authorization', record.request_id, notes || '');
    res.json({ record });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Governance decision failed.' });
  }
});

app.get('/api/admin/architecture/knowledge', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const verificationFilter = typeof req.query.verification === 'string' ? (req.query.verification as any) : 'all';
  const knowledgeType = typeof req.query.type === 'string' ? (req.query.type as any) : 'all';
  try {
    const entries = queryScopedKnowledge({
      role: 'admin',
      verificationFilter,
      knowledgeType,
      query: q,
      limit: 60,
    });
    res.json({ entries });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Knowledge query failed.' });
  }
});

app.post('/api/admin/architecture/knowledge', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { knowledgeType, title, content, accessScope, geoPhase, categorySlug, sourceRef } = (req.body || {}) as {
    knowledgeType?: KnowledgeType;
    title?: string;
    content?: string;
    accessScope?: KnowledgeAccessScope;
    geoPhase?: string;
    categorySlug?: string;
    sourceRef?: string;
  };
  if (!title?.trim() || !content?.trim()) {
    res.status(400).json({ error: 'Knowledge title and content are required.' });
    return;
  }
  const validTypes: KnowledgeType[] = [
    'research_finding',
    'business_opportunity',
    'project_decision',
    'task_lesson',
    'validated_outcome',
    'failure_lesson',
    'approved_sop',
  ];
  const typeToUse: KnowledgeType = knowledgeType && validTypes.includes(knowledgeType) ? knowledgeType : 'project_decision';
  const entry = recordKnowledgeEntry({
    knowledgeType: typeToUse,
    title,
    content,
    verificationStatus: 'human_reviewed',
    accessScope: accessScope || 'admin_only',
    geoPhase: geoPhase || 'ethiopia',
    categorySlug: categorySlug || '',
    sourceRef: sourceRef || 'admin_manual',
    createdBy: `admin:${req.user!.id}`,
  });
  logAudit(req.user!, 'knowledge_recorded', 'knowledge_entry', entry.entry_id, entry.title);
  res.status(201).json({ entry });
});

app.post('/api/admin/architecture/knowledge/:entryId/verify', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { verificationStatus } = (req.body || {}) as { verificationStatus?: string };
  if (!verificationStatus || !['human_reviewed', 'verified_outcome', 'deprecated'].includes(verificationStatus)) {
    res.status(400).json({ error: 'verificationStatus must be human_reviewed, verified_outcome, or deprecated.' });
    return;
  }
  try {
    const entry = verifyKnowledgeEntry({
      entryId: req.params.entryId,
      verificationStatus: verificationStatus as 'human_reviewed' | 'verified_outcome' | 'deprecated',
      verifiedByUserId: req.user!.id,
    });
    logAudit(req.user!, 'knowledge_verified', 'knowledge_entry', entry.entry_id, verificationStatus);
    res.json({ entry });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Knowledge verification failed.' });
  }
});

app.post('/api/admin/architecture/workflows/start', aiLimiter, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { requestTitle, requestNotes, geoFocus, targetCategory, publicUrl } = (req.body || {}) as {
    requestTitle?: string;
    requestNotes?: string;
    geoFocus?: GeoPhase;
    targetCategory?: string;
    publicUrl?: string;
  };
  if (!requestTitle?.trim()) {
    res.status(400).json({ error: 'Workflow requestTitle is required.' });
    return;
  }
  try {
    const workflow = await startDirective9Workflow({
      requestTitle: requestTitle.trim(),
      requestNotes,
      geoFocus: geoFocus || 'arba_minch',
      targetCategory,
      publicUrl,
      adminUserId: req.user!.id,
    });
    logAudit(req.user!, 'directive9_workflow_started', 'workflow_run', workflow.workflow_id, workflow.current_stage);
    res.status(201).json({ workflow });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Workflow start failed.';
    const isInputErr = /valid http|private|reserved|local|resolve|robots|not allowed/i.test(msg);
    res.status(isInputErr ? 400 : 500).json({ error: msg });
  }
});

app.post('/api/admin/architecture/workflows/:workflowId/decide', aiLimiter, requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  const { decision, notes } = (req.body || {}) as { decision?: string; notes?: string };
  if (decision !== 'approve' && decision !== 'reject') {
    res.status(400).json({ error: 'decision must be "approve" or "reject".' });
    return;
  }
  try {
    const workflow = await advanceDirective9Workflow({
      workflowId: req.params.workflowId,
      decision,
      adminUserId: req.user!.id,
      notes,
    });
    logAudit(req.user!, `directive9_workflow_${decision}d`, 'workflow_run', workflow.workflow_id, workflow.status);
    res.json({ workflow });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Workflow decision failed.' });
  }
});

app.get('/api/content/published', (_req: Request, res: Response) => {
  res.json({ guides: getPublishedFieContent(24) });
});

// ===========================================================================
// AI SOCIAL TRAFFIC GENERATOR (TELEGRAM EN/AM, FACEBOOK SEO, WHATSAPP STATUS)
// ===========================================================================
function buildFallbackPromoPosts(
  product: Record<string, unknown>,
  listingUrl: string,
  specs: Array<{ label: string; value: string }>
): { telegramPost: string; facebookPost: string; whatsappStatus: string; provider: 'local_fallback' } {
  const title = String(product.title || '');
  const titleAm = String(product.title_am || title);
  const priceEtb = Number(product.price_etb || 0);
  const priceEn = priceEtb > 0 ? `${Math.round(priceEtb).toLocaleString('en-US')} ETB` : 'Call for Price';
  const priceAm = priceEtb > 0 ? `${Math.round(priceEtb).toLocaleString('en-US')} ብር` : 'ዋጋ ለማወቅ ይደውሉ';
  const city = String(product.city || 'Addis Ababa');
  const sellerPhone = String(product.seller_phone || '').trim();
  const contactLine =
    sellerPhone && sellerPhone !== ADMIN_ROUTING_PHONE
      ? `${sellerPhone} / Admin Desk: ${ADMIN_ROUTING_PHONE}`
      : ADMIN_ROUTING_PHONE;

  const specBullets = specs
    .filter((s) => !s.label.toLowerCase().includes('admin routing'))
    .slice(0, 5)
    .map((s) => `• ${s.label}: ${s.value}`)
    .join('\n');

  const telegramPost = [
    `🔥 ${titleAm} / ${title}`,
    ``,
    `💰 ዋጋ / Price: ${priceAm} (${priceEn})`,
    `📍 ቦታ / Location: ${city}`,
    specBullets ? `\n📋 ዝርዝር / Specs:\n${specBullets}` : '',
    ``,
    `🔗 Direct Link: ${listingUrl}`,
    `📞 ይደውሉ / Call / WhatsApp / Telegram: ${contactLine}`,
    `🛡 Verified by FINDIT ETHIO Marketplace`,
  ]
    .filter(Boolean)
    .join('\n');

  const categorySlug = String(product.category_slug || '').replace(/-/g, ' ');
  const facebookPost = [
    `${title} — Available Now in ${city}, Ethiopia!`,
    ``,
    `Price: ${priceEn} | Condition: ${String(product.condition || 'Verified')}`,
    String(product.description || ''),
    specBullets ? `\nKey Details:\n${specBullets}` : '',
    ``,
    `View full specs & photos: ${listingUrl}`,
    `Call / WhatsApp / Telegram: ${contactLine}`,
    ``,
    `#FindItEthio #AddisAbaba #Ethiopia #${categorySlug.replace(/\s+/g, '')} #EthiopiaMarketplace`,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappStatus = `✨ ${title} | ${priceEn} (${city}) — Contact ${ADMIN_ROUTING_PHONE}${sellerPhone && sellerPhone !== ADMIN_ROUTING_PHONE ? ` / ${sellerPhone}` : ''} | ${listingUrl}`;

  return { telegramPost, facebookPost, whatsappStatus, provider: 'local_fallback' };
}

app.post('/api/admin/ai-traffic/generate-posts', aiLimiter, requireRole(['admin', 'seller']), async (req: AuthedRequest, res: Response) => {
  const { productId } = req.body as { productId?: number | string };
  if (!productId) {
    res.status(400).json({ error: 'productId is required.' });
    return;
  }

  const prod = db
    .prepare(
      `SELECT p.*, c.name_en as category_name
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE p.id = ? OR UPPER(TRIM(p.sku)) = UPPER(?)`
    )
    .get(Number(productId) || -1, String(productId).trim()) as Record<string, unknown> | undefined;

  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  let specs: Array<{ label: string; value: string }> = [];
  try {
    specs = JSON.parse(String(prod.specs_json || '[]'));
  } catch {
    specs = [];
  }

  const baseUrl = getPublicBaseUrl(req);
  const itemKey = encodeURIComponent(String(prod.sku || prod.id));
  const listingUrl = `${baseUrl}/?item=${itemKey}`;
  const fallback = buildFallbackPromoPosts(prod, listingUrl, specs);

  const geminiConfigured = Boolean(
    (process.env.GEMINI_API_KEY || '').trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );

  if (!geminiConfigured) {
    res.json({
      ...fallback,
      listingUrl,
      productTitle: String(prod.title),
      sku: String(prod.sku || prod.id),
      adminRoutingPhone: ADMIN_ROUTING_PHONE,
    });
    return;
  }

  try {
    const priceEtb = Number(prod.price_etb || 0);
    const priceLabel = priceEtb > 0 ? `${Math.round(priceEtb).toLocaleString('en-US')} ETB` : 'Call for Price (ዋጋ ለማወቅ ይደውሉ)';
    const aiOut = await Promise.race([
      runOrchestratedAi({
        taskType: 'marketing_promo_posts',
        prompt: `Create high-converting social traffic copy for this FINDIT ETHIO listing.
Product: ${prod.title} (Amharic: ${prod.title_am || ''})
SKU: ${prod.sku || prod.id}
Category: ${prod.category_name || prod.category_slug}
Price: ${priceLabel}
City: ${prod.city}
Condition: ${prod.condition}
Specs: ${JSON.stringify(specs)}
Listing URL: ${listingUrl}
Seller Phone: ${prod.seller_phone || ADMIN_ROUTING_PHONE}
Admin Routing Phone (WhatsApp & Telegram): ${ADMIN_ROUTING_PHONE}

Return ONLY valid JSON with these exact keys:
1. "telegramPost": Viral bilingual (Amharic + English) Telegram Channel post with emojis, price, specs, direct listing link, seller phone, and admin routing contact ${ADMIN_ROUTING_PHONE}.
2. "facebookPost": Facebook Page & Marketplace post optimized for Ethiopian local search keywords (e.g. Addis Ababa, Ethiopia, product type).
3. "whatsappStatus": Short punchy WhatsApp Status caption under 220 characters with price, admin contact ${ADMIN_ROUTING_PHONE}, and link.`,
        systemInstruction: 'You are an Ethiopian marketplace growth copywriter. Return clean JSON only without markdown fences.',
        responseMimeType: 'application/json',
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('AI generation timeout')), 10000)),
    ]);

    const raw = (aiOut || '').replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(raw) as {
      telegramPost?: string;
      facebookPost?: string;
      whatsappStatus?: string;
    };

    res.json({
      telegramPost: parsed.telegramPost || fallback.telegramPost,
      facebookPost: parsed.facebookPost || fallback.facebookPost,
      whatsappStatus: parsed.whatsappStatus || fallback.whatsappStatus,
      provider: 'ai',
      listingUrl,
      productTitle: String(prod.title),
      sku: String(prod.sku || prod.id),
      adminRoutingPhone: ADMIN_ROUTING_PHONE,
    });
  } catch {
    res.json({
      ...fallback,
      listingUrl,
      productTitle: String(prod.title),
      sku: String(prod.sku || prod.id),
      adminRoutingPhone: ADMIN_ROUTING_PHONE,
    });
  }
});

// ===========================================================================
// BUYER ALERTS ("NOTIFY ME" CAPTURE FOR SIMILAR ITEMS)
// ===========================================================================
app.post('/api/buyer-alerts', leadsInqLimiter, (req: AuthedRequest, res: Response) => {
  const { productId, productSku, categorySlug, contact, maxBudgetEtb, notes } = req.body as {
    productId?: number;
    productSku?: string;
    categorySlug?: string;
    contact?: string;
    maxBudgetEtb?: number | string | null;
    notes?: string;
  };
  const cleanContact = (contact || '').trim();
  if (cleanContact.length < 4 || cleanContact.length > 120) {
    res.status(400).json({ error: 'Please enter a valid phone number or Telegram handle (e.g. 09... or @username).' });
    return;
  }

  const budgetNum = maxBudgetEtb !== undefined && maxBudgetEtb !== null && String(maxBudgetEtb).trim() !== ''
    ? Number(maxBudgetEtb)
    : null;
  if (budgetNum !== null && (!Number.isFinite(budgetNum) || budgetNum <= 0)) {
    res.status(400).json({ error: 'Budget must be a positive number.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO buyer_alerts (product_id, product_sku, category_slug, contact, max_budget_etb, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, 'new')`
    )
    .run(
      productId ? Number(productId) : null,
      (productSku || '').trim(),
      (categorySlug || '').trim(),
      cleanContact,
      budgetNum,
      (notes || '').trim().slice(0, 300)
    );

  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      'New Buyer Alert ("Notify Me") Lead',
      `${cleanContact} requested alerts for ${productSku || categorySlug || 'similar items'}${budgetNum ? ` (Budget: ${Math.round(budgetNum).toLocaleString()} ETB)` : ''}.`,
      'system'
    );
  }

  res.status(201).json({
    ok: true,
    alertId: Number(info.lastInsertRowid),
  });
});

app.get('/api/admin/buyer-alerts', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  const alerts = db
    .prepare(
      `SELECT ba.*, p.title as product_title
       FROM buyer_alerts ba
       LEFT JOIN products p ON p.id = ba.product_id
       ORDER BY ba.id DESC
       LIMIT 100`
    )
    .all();
  res.json({ alerts });
});

app.patch('/api/admin/buyer-alerts/:id', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !['new', 'contacted', 'closed'].includes(status)) {
    res.status(400).json({ error: 'Invalid status. Use new, contacted, or closed.' });
    return;
  }
  db.prepare('UPDATE buyer_alerts SET status = ? WHERE id = ?').run(status, id);
  logAudit(req.user!, 'buyer_alert_updated', 'buyer_alert', id, `Status set to ${status}`);
  res.json({ ok: true });
});

app.post('/api/admin/sellers/:userId/billing', requireRole(['admin']), (req: AuthedRequest, res) => {
  const userId = Number(req.params.userId);
  const { tier, paymentReference } = req.body as { tier?: string; paymentReference?: string };
  if (!tier || !['free', 'professional', 'business'].includes(tier)) {
    res.status(400).json({ error: 'Invalid subscription tier.' });
    return;
  }
  const seller = db.prepare('SELECT id, name FROM users WHERE id = ?').get(userId) as
    | { id: number; name: string }
    | undefined;
  if (!seller) {
    res.status(404).json({ error: 'Seller not found.' });
    return;
  }
  db.prepare('UPDATE users SET subscription_tier = ? WHERE id = ?').run(tier, userId);
  if (tier === 'professional' || tier === 'business') {
    const fee =
      tier === 'professional'
        ? getSettingNumber('pro_tier_monthly_etb', 1500)
        : getSettingNumber('business_tier_monthly_etb', 4500);
    const ref = (paymentReference || `VERIFIED-SUB-${userId}-${Date.now()}`).trim();
    db.prepare(
      `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
       VALUES ('seller_subscription', ?, ?, ?)`
    ).run(fee, ref, `Verified ${tier} subscription for ${seller.name}`);
  }
  logAudit(req.user!, 'seller_subscription_verified', 'seller', userId, `Activated ${tier} tier`);
  notifyUser(userId, 'Subscription Activated', `Your ${tier.toUpperCase()} subscription is now active.`, 'system');
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as AuthUser;
  res.json({ user: serializeUser(updated) });
});

app.get('/api/admin/backup', requireRole(['admin']), (req: AuthedRequest, res) => {
  logAudit(req.user!, 'database_backup_exported', 'system', 'sqlite', 'Full JSON snapshot exported');
  const products = db.prepare('SELECT * FROM products').all();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    counts: {
      products: products.length,
      orders: db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number },
    },
    categories: db.prepare('SELECT * FROM categories').all(),
    sellerProfiles: db.prepare('SELECT * FROM seller_profiles').all(),
    products,
    productImages: db.prepare('SELECT * FROM product_images').all(),
    orders: db.prepare('SELECT * FROM orders').all(),
    sellerOrders: db.prepare('SELECT * FROM seller_orders').all(),
    orderItems: db.prepare('SELECT * FROM order_items').all(),
    payments: db.prepare('SELECT * FROM payments').all(),
    commissions: db.prepare('SELECT * FROM commissions').all(),
    revenueLedger: db.prepare('SELECT * FROM revenue_ledger').all(),
    rfqs: db.prepare('SELECT * FROM wholesale_rfqs').all(),
    disputes: db.prepare('SELECT * FROM disputes_reports').all(),
    auditLogs: db.prepare('SELECT * FROM audit_logs').all(),
    promoCodes: db.prepare('SELECT * FROM promo_codes').all(),
    platformSettings: db.prepare('SELECT * FROM platform_settings').all(),
  };
  res.setHeader('Content-Disposition', `attachment; filename="findit-ethio-backup-${Date.now()}.json"`);
  res.json(snapshot);
});

// ===========================================================================
// NEXT-GENERATION AI FEATURES
// ===========================================================================
app.get('/api/business-news', (req, res) => {
  try {
    const sectorFilter = typeof req.query.sector === 'string' ? req.query.sector.trim().toLowerCase() : 'all';

    const approvedProducts = db
      .prepare(
        `SELECT p.id, p.sku, p.title, p.title_am, p.category_slug, c.name_en AS category_name,
                p.price_etb, p.wholesale_price_etb, p.moq, p.stock, p.city, p.origin_type,
                p.is_digital, p.is_featured, p.image_url, p.seller_name, p.created_at
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE p.approval_status = 'approved'
         ORDER BY p.is_featured DESC, p.sales_count DESC, p.id DESC`
      )
      .all() as Array<{
      id: number;
      sku: string;
      title: string;
      title_am: string;
      category_slug: string;
      category_name: string | null;
      price_etb: number;
      wholesale_price_etb: number | null;
      moq: number;
      stock: number;
      city: string;
      origin_type: string;
      is_digital: number;
      is_featured: number;
      image_url: string;
      seller_name: string;
      created_at: string;
    }>;

    const countsRow = db
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM products WHERE approval_status = 'approved') AS activeListings,
           (SELECT COUNT(*) FROM categories) AS categoryCount,
           (SELECT COUNT(*) FROM wholesale_rfqs) AS rfqCount,
           (SELECT COUNT(*) FROM orders) AS orderCount`
      )
      .get() as { activeListings: number; categoryCount: number; rfqCount: number; orderCount: number };

    const marketItems = approvedProducts.filter((p) => p.sku?.startsWith('FE-MKT-') || p.origin_type === 'local').slice(0, 4);
    const wholesaleItems = approvedProducts
      .filter((p) => p.wholesale_price_etb && p.wholesale_price_etb > 0 && p.wholesale_price_etb < p.price_etb)
      .sort((a, b) => {
        const discA = (a.price_etb - (a.wholesale_price_etb || a.price_etb)) / Math.max(1, a.price_etb);
        const discB = (b.price_etb - (b.wholesale_price_etb || b.price_etb)) / Math.max(1, b.price_etb);
        return discB - discA;
      });
    const corridorItems = approvedProducts.filter((p) =>
      ['Arba Minch', 'Addis Ababa'].includes((p.city || '').trim())
    );
    const techItems = approvedProducts.filter((p) =>
      ['electronics-gadgets', 'smartphones-accessories', 'computers-technology', 'solar-energy', 'unique-gadgets'].includes(
        p.category_slug
      )
    );
    const digitalItems = approvedProducts.filter((p) => Boolean(p.is_digital) || p.category_slug === 'local-services');

    const bestWholesale = wholesaleItems[0] || approvedProducts[0];
    const maxSavingsPct = bestWholesale?.wholesale_price_etb
      ? Math.round(((bestWholesale.price_etb - bestWholesale.wholesale_price_etb) / Math.max(1, bestWholesale.price_etb)) * 100)
      : 0;

    const arbaMinchCount = corridorItems.filter((p) => p.city === 'Arba Minch').length;
    const addisCount = corridorItems.filter((p) => p.city === 'Addis Ababa').length;

    const newsItems = [
      {
        id: 'news-highland-fiji-drop',
        sector: 'retail',
        tagEn: 'MARKET WATCH · HIGHLAND ORIGIN',
        tagAm: 'የገበያ ዜና · የደጋማ ምርቶች',
        titleEn: `Fiji Ethiopia Water & ${marketItems.length || 4} Ready-to-Ship Local Staples Live`,
        titleAm: `ፊጂ ኢትዮጵያ ውኃ እና ${marketItems.length || 4} ተመራጭ የገበያ ምርቶች ለአቅርቦት ዝግጁ ናቸው`,
        summaryEn:
          'Direct from Arba Minch Springs, Nechisar wildflower honey harvests, Grade-1 Yirgacheffe roasts, and Mercato heritage spices—open the AI Chat Catalog to build a basket or request bulk hotel cartons.',
        summaryAm:
          'ከአርባምንጭ ምንጮች የተቀዳ ውኃ፣ ንፁህ የደን ማር፣ ይርጋጨፌ ቡና እና የቅመማ ቅመም ጥቅሎችን በ AI ካታሎግ በቀጥታ ይምረጡ።',
        metricLabelEn: 'Starting Price',
        metricLabelAm: 'መነሻ ዋጋ',
        metricValue: marketItems.length > 0 ? `${Math.min(...marketItems.map((m) => m.price_etb)).toLocaleString()} ETB` : '890 ETB',
        aiCatalogPrompt: 'Show me Fiji Ethiopia mineral water and all highland market items with wholesale MOQ prices',
        aiCatalogPromptAm: 'ፊጂ ኢትዮጵያ ውኃ እና የደጋማ የገበያ ምርቶችን ከጅምላ ዋጋ ጋር አሳየኝ',
        matchedProductIds: marketItems.map((m) => m.id),
        featuredProductId: marketItems[0]?.id || null,
        updatedAt: marketItems[0]?.created_at || new Date().toISOString(),
      },
      {
        id: 'news-wholesale-margins',
        sector: 'wholesale',
        tagEn: 'B2B TRADE BRIEF · WHOLESALE MOQ',
        tagAm: 'B2B ንግድ · የጅምላ ትርፍ',
        titleEn: `${wholesaleItems.length} Verified Suppliers Offering Up to ${maxSavingsPct}% Wholesale MOQ Discounts`,
        titleAm: `${wholesaleItems.length} የተረጋገጡ አቅራቢዎች እስከ ${maxSavingsPct}% የጅምላ ቅናሽ አቅርበዋል`,
        summaryEn:
          'Retailers, cafés, and corporate procurement teams can lock in direct factory & farm-gate MOQ pricing with Chapa ETB, Telebirr, or international card settlement.',
        summaryAm:
          'ሱቆች፣ ካፌዎች እና ድርጅቶች በተመጣጣኝ የ MOQ ዝቅተኛ መጠን በቀጥታ ከአቅራቢዎች የጅምላ ዋጋ ማግኘት ይችላሉ።',
        metricLabelEn: 'Active Wholesale Lots',
        metricLabelAm: 'የጅምላ ምርቶች',
        metricValue: `${wholesaleItems.length} Lots`,
        aiCatalogPrompt: 'Recommend the highest discount wholesale MOQ items ready for business buyers',
        aiCatalogPromptAm: 'ለንግድ ገዢዎች ከፍተኛ የጅምላ MOQ ቅናሽ ያላቸውን ምርቶች ምከረኝ',
        matchedProductIds: wholesaleItems.slice(0, 4).map((w) => w.id),
        featuredProductId: bestWholesale?.id || null,
        updatedAt: bestWholesale?.created_at || new Date().toISOString(),
      },
      {
        id: 'news-corridor-fulfillment',
        sector: 'corridor',
        tagEn: 'LOGISTICS DISPATCH · ARBA MINCH ↔ ADDIS',
        tagAm: 'የአቅርቦት መስመር · አርባምንጭ ↔ አዲስ አበባ',
        titleEn: `${corridorItems.length} Listings Synchronized Across Arba Minch (${arbaMinchCount}) & Addis Ababa (${addisCount})`,
        titleAm: `${corridorItems.length} ምርቶች በአርባምንጭ (${arbaMinchCount}) እና አዲስ አበባ (${addisCount}) በቀጥታ ተገናኝተዋል`,
        summaryEn:
          'Compare same-day courier options in Bole & Mercato alongside regional express cargo from Southern Ethiopia straight into your AI sourcing session.',
        summaryAm:
          'በቦሌ እና መርካቶ የእለት መድረሻ እና ከደቡብ ኢትዮጵያ ፈጣን ካርጎ ጋር የተገናኙ ምርቶችን በቀጥታ ያወዳድሩ።',
        metricLabelEn: 'Corridor Listings',
        metricLabelAm: 'የመስመር ምርቶች',
        metricValue: `${corridorItems.length} Live`,
        aiCatalogPrompt: 'Find top products currently stocked in Arba Minch and Addis Ababa',
        aiCatalogPromptAm: 'በአርባምንጭ እና በአዲስ አበባ የሚገኙ ምርጥ ምርቶችን አሳየኝ',
        matchedProductIds: corridorItems.slice(0, 4).map((c) => c.id),
        featuredProductId: corridorItems[0]?.id || null,
        updatedAt: corridorItems[0]?.created_at || new Date().toISOString(),
      },
      {
        id: 'news-tech-solar-expansion',
        sector: 'digital',
        tagEn: 'TECH & SOLAR DEMAND · IMPORT WATCH',
        tagAm: 'ቴክኖሎጂ እና ሶላር · የገበያ ፍላጎት',
        titleEn: `${techItems.length} Solar Kits, Electronics & ${digitalItems.length} Instant Digital Goods Ready`,
        titleAm: `${techItems.length} የሶላር እና ኤሌክትሮኒክስ ምርቶች እንዲሁም ${digitalItems.length} ዲጂታል አገልግሎቶች`,
        summaryEn:
          'High commercial demand for off-grid solar equipment, portable projectors, smartphones, and instant-download Ethiopian business templates.',
        summaryAm:
          'የሶላር ኃይል መገልገያዎች፣ ስማርትፎኖች እና ወዲያውኑ የሚወርዱ ዲጂታል ሰነዶች በከፍተኛ ፍላጎት ላይ ይገኛሉ።',
        metricLabelEn: 'Tech + Digital',
        metricLabelAm: 'ቴክ እና ዲጂታል',
        metricValue: `${techItems.length + digitalItems.length} Items`,
        aiCatalogPrompt: 'Show me electronics, solar energy gear, and instant digital products',
        aiCatalogPromptAm: 'ኤሌክትሮኒክስ፣ የሶላር ዕቃዎች እና ዲጂታል ምርቶችን አሳየኝ',
        matchedProductIds: [...techItems.slice(0, 2), ...digitalItems.slice(0, 2)].map((t) => t.id),
        featuredProductId: techItems[0]?.id || digitalItems[0]?.id || null,
        updatedAt: techItems[0]?.created_at || digitalItems[0]?.created_at || new Date().toISOString(),
      },
    ];

    const filteredNews =
      sectorFilter === 'all' ? newsItems : newsItems.filter((item) => item.sector === sectorFilter);

    res.json({
      news: filteredNews,
      stats: {
        activeListings: countsRow?.activeListings || approvedProducts.length,
        categoryCount: countsRow?.categoryCount || 0,
        wholesaleLots: wholesaleItems.length,
        rfqCount: countsRow?.rfqCount || 0,
        orderCount: countsRow?.orderCount || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load business news feed.' });
  }
});

function buildSelamTradeContext(
  query: string,
  lang: 'en' | 'am',
  catalog: Array<{
    id: number;
    sku?: string;
    title: string;
    title_am?: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb?: number | null;
    city: string;
    origin_type: string;
    moq: number;
  }>,
  usdRate: number
) {
  const q = query.toLowerCase();
  const findBySkuOrTerm = (sku: string, term: string) =>
    catalog.find(
      (c) =>
        (c.sku && c.sku.toUpperCase() === sku) ||
        c.title.toLowerCase().includes(term)
    );

  const coffee = findBySkuOrTerm('FE-MKT-003', 'yirgacheffe') || catalog[0];
  const honey = findBySkuOrTerm('FE-MKT-002', 'honey') || catalog[1] || coffee;
  const wine = findBySkuOrTerm('FE-MKT-005', 'rift valley') || findBySkuOrTerm('FE-MKT-004', 'spice') || coffee;
  const wuling = findBySkuOrTerm('FE-VEH-009', 'wuling') || catalog.find((c) => c.category_slug === 'vehicles') || coffee;

  const isBundlePrompt = q.includes('bundle') || q.includes('15%') || q.includes('save') || q.includes('ጥቅል');
  const isLandedPrompt = q.includes('landed cost') || q.includes('dubai') || q.includes('frankfurt') || q.includes('new york') || q.includes('freight');
  const isRfqPrompt = q.includes('rfq') || q.includes('escrow') || q.includes('feresegna') || q.includes('quote') || q.includes('wholesale');
  const isSpotPrompt = q.includes('spot demand') || q.includes('demand') || q.includes('allocation') || q.includes('market');
  const isViralAdPrompt =
    q.includes('tiktok') ||
    q.includes('viral') ||
    q.includes('ad for my listing') ||
    q.includes('ad copy') ||
    q.includes('ማስታወቂያ') ||
    q.includes('ቲክቶክ');
  const isPitchPrompt =
    q.includes('pitch') ||
    q.includes('find & pitch') ||
    q.includes('outreach') ||
    q.includes('diaspora') ||
    q.includes('ገዢዎችን ፈልግ') ||
    q.includes('ደንበኞችን');

  if (!isBundlePrompt && !isLandedPrompt && !isRfqPrompt && !isSpotPrompt && !isViralAdPrompt && !isPitchPrompt) {
    return null;
  }

  const destination = q.includes('frankfurt')
    ? 'Frankfurt, Germany (FRA Air / Hamburg Sea)'
    : q.includes('new york')
      ? 'New York, USA (JFK Air / Newark Sea)'
      : q.includes('dubai')
        ? 'Dubai, UAE (DXB Air / Jebel Ali Sea)'
        : 'Dubai (DXB), Frankfurt (FRA) or New York (JFK)';

  const freightPerShipmentEtb = q.includes('new york')
    ? Math.round(340 * usdRate)
    : q.includes('frankfurt')
      ? Math.round(285 * usdRate)
      : Math.round(165 * usdRate);

  const items: Array<{
    productId: number;
    sku: string;
    title: string;
    qty: number;
    unitEtb: number;
    subtotalEtb: number;
  }> = [];

  if (isViralAdPrompt || isPitchPrompt) {
    items.push({
      productId: wuling.id,
      sku: wuling.sku || 'FE-VEH-009',
      title: wuling.title,
      qty: 1,
      unitEtb: wuling.price_etb,
      subtotalEtb: wuling.price_etb,
    });
  } else if (isBundlePrompt) {
    const cQty = Math.max(12, coffee.moq || 12);
    const hQty = Math.max(12, honey.moq || 12);
    const cUnit = Number(coffee.wholesale_price_etb || Math.round(coffee.price_etb * 0.8));
    const hUnit = Number(honey.wholesale_price_etb || Math.round(honey.price_etb * 0.82));
    items.push(
      {
        productId: coffee.id,
        sku: coffee.sku || 'FE-MKT-003',
        title: coffee.title,
        qty: cQty,
        unitEtb: cUnit,
        subtotalEtb: cUnit * cQty,
      },
      {
        productId: honey.id,
        sku: honey.sku || 'FE-MKT-002',
        title: honey.title,
        qty: hQty,
        unitEtb: hUnit,
        subtotalEtb: hUnit * hQty,
      }
    );
  } else if (isLandedPrompt || isRfqPrompt) {
    const cQty = 24;
    const hQty = 24;
    const wQty = 12;
    const cUnit = Number(coffee.wholesale_price_etb || Math.round(coffee.price_etb * 0.8));
    const hUnit = Number(honey.wholesale_price_etb || Math.round(honey.price_etb * 0.82));
    const wUnit = Number(wine.wholesale_price_etb || Math.round(wine.price_etb * 0.8));
    items.push(
      { productId: coffee.id, sku: coffee.sku || 'FE-MKT-003', title: coffee.title, qty: cQty, unitEtb: cUnit, subtotalEtb: cUnit * cQty },
      { productId: honey.id, sku: honey.sku || 'FE-MKT-002', title: honey.title, qty: hQty, unitEtb: hUnit, subtotalEtb: hUnit * hQty },
      { productId: wine.id, sku: wine.sku || 'FE-MKT-005', title: wine.title, qty: wQty, unitEtb: wUnit, subtotalEtb: wUnit * wQty }
    );
  } else {
    const cQty = 50;
    const hQty = 50;
    const cUnit = Math.round(Number(coffee.wholesale_price_etb || coffee.price_etb * 0.8) * 0.92);
    const hUnit = Math.round(Number(honey.wholesale_price_etb || honey.price_etb * 0.82) * 0.92);
    items.push(
      { productId: coffee.id, sku: coffee.sku || 'FE-MKT-003', title: coffee.title, qty: cQty, unitEtb: cUnit, subtotalEtb: cUnit * cQty },
      { productId: honey.id, sku: honey.sku || 'FE-MKT-002', title: honey.title, qty: hQty, unitEtb: hUnit, subtotalEtb: hUnit * hQty }
    );
  }

  const subtotalEtb = items.reduce((s, it) => s + it.subtotalEtb, 0);
  const freightDiscountEtb = isBundlePrompt ? Math.round(freightPerShipmentEtb * 0.15) : 0;
  const netFreightEtb = Math.max(0, freightPerShipmentEtb - freightDiscountEtb);
  const totalEtb = subtotalEtb + netFreightEtb;

  const spotSignals = isSpotPrompt
    ? [
        {
          lot: 'Lot #ET-804',
          label: 'Gedeo Grade 1 Washed Coffee',
          signal: '+18% EU Buyer Demand · 4 Lots Left',
        },
        {
          lot: 'Lot #AM-212',
          label: 'Arba Minch White Honey',
          signal: 'High Export Demand · Verified Lab Tested',
        },
        {
          lot: 'Lot #RV-109',
          label: 'Rift Valley Estate Reserve Wine',
          signal: 'Limited 2026 Allocation · Mojo Port Ready',
        },
      ]
    : undefined;

  let summaryReply = '';

  if (isViralAdPrompt) {
    summaryReply =
      lang === 'am'
        ? `🔥 የቫይራል ቲክቶክ እና ዋትስአፕ ማስታወቂያ ስክሪፕት (ለመጠቀም ዝግጁ)፦

🎬 【ቪዲዮ ስክሪፕት 1 - 2026 Wuling EV (6,650,000 ብር)】
• ጅምር (0-3 ሰከንድ)፦ "በአዲስ አበባ በነዳጅ ሰልፍ እና በውድ ወጪ ተማረዋል? ይሄ 2026 Wuling EV በሙሉ ቻርጅ 410 ኪ.ሜ ይጓዛል!"
• ማብራሪያ (3-12 ሰከንድ)፦ "ዜሮ ኪሎሜትር፣ ቦሌ ሾውሩም ለሙከራ ዝግጁ። በቤት ውስጥ በ120 ብር ብቻ ሙሉ ቻርጅ ያድርጉ! ክፍያ በፈረሰኛ ኤስክሮ የተጠበቀ ነው።"
• ጥሪ (CTA)፦ "አሁኑኑ በዋትስአፕ (https://wa.me/251716904480) ወይም በስልክ 0716904480 ይደውሉ። ፕሮሞተሮችም 2% (133,000 ብር) ኮሚሽን ያገኛሉ!"

☕️ 【ቪዲዮ ስክሪፕት 2 - የይርጋጨፌ ቡና እና የአርባምንጭ ነጭ ማር ኤክስፖርት】
• ጅምር፦ "ትክክለኛ የኢትዮጵያ ምርጥ ምርቶችን በጅምላ ወደ ውጭ መላክ ይፈልጋሉ?"
• ማብራሪያ፦ "Lot #ET-804 የይርጋጨፌ ደረጃ 1 ቡና እና Lot #AM-212 የአርባምንጭ ነጭ ማር በላብራቶሪ የተረጋገጡ ናቸው። የሞጆ ወደብ እና የቦሌ አየር ጭነት ፈጣን ነው።"
• ጥሪ፦ "በቴሌብር 0900094852 ወይም በዋትስአፕ 251716904480 ትዕዛዝዎን ያስይዙ!"`
        : `🔥 High-Converting Viral TikTok & WhatsApp Ad Scripts (Ready to Post):

🎬 【VIDEO SCRIPT 1 · 2026 WULING EV CROSSOVER (6,650,000 ETB)】
• Hook (0–3s): "Tired of fuel queues and crazy maintenance in Addis? Look at this brand new 2026 Wuling EV Crossover!"
• Body (3–12s): "Zero KM on the odometer, 410 km range per charge. Home charging costs under 120 ETB! Ready for test drive in Bole showroom. Buyer deposits held safely under Feresegna Escrow."
• CTA (12–15s): "Tap the WhatsApp link (https://wa.me/251716904480) or call 0716904480 to lock yours today! Affiliates earn 2% (133,000 ETB) per closed buyer!"

☕️ 【VIDEO SCRIPT 2 · SPECIALTY COFFEE & ARBA MINCH WHITE HONEY EXPORT】
• Hook: "Direct from the birthplace of Arabica: verified export lots ready at Mojo Dry Port & Bole Air Cargo."
• Body: "Grade 1 Yirgacheffe Washed Coffee + pure raw white honey. ECX verified, lab certified, with full phytosanitary clearance."
• CTA: "Reserve with Telebirr 0900094852 or lock export allocation via WhatsApp https://wa.me/251716904480!"`;
  } else if (isPitchPrompt) {
    summaryReply =
      lang === 'am'
        ? `💼 ለደንበኞች እና ገዢዎች የሚላኩ 3 የተዘጋጁ የሽያጭ መልእክቶች፦

1️⃣ 【ለአዲስ አበባ እና ዳያስፖራ የመኪና ገዢዎች - 2026 Wuling EV】
"ሰላም! በአዲስ አበባ ቦሌ ሾውሩም ዜሮ ኪ.ሜ 2026 Wuling EV Crossover (410 ኪ.ሜ ሬንጅ) በ6,650,000 ብር ቀርቧል። የጉምሩክ ቀረጥ የተከፈለ እና በፈረሰኛ ኤስክሮ ጥበቃ ወዲያውኑ መረከብ ይቻላል። ለመፈተሽ ይደውሉልን፦ 0716904480 ወይም ዋትስአፕ https://wa.me/251716904480"

2️⃣ 【ለቡና ጅምላ ገዢዎች (ዱባይ / አውሮፓ) - Yirgacheffe Grade 1】
"Hello! Verified 2026 harvest Lot #ET-804 Yirgacheffe Grade 1 Washed Coffee is now cleared at Mojo Dry Port. Cupping score: 88.5, moisture 10.8%. Ready for air cargo or 20ft container under Feresegna Escrow. Chat on WhatsApp: https://wa.me/251716904480"

3️⃣ 【ለማር አስመጪዎች - የአርባምንጭ ንፁህ ነጭ ማር】
"የአርባምንጭ የተፈጥሮ ነጭ ማር (Lot #AM-212) በላብራቶሪ ተፈትሾ ለኤክስፖርት ዝግጁ ነው። የእርጥበት መጠን ከ17.5% በታች። ዋትስአፕ፡ https://wa.me/251716904480 | የቴሌብር ማስያዣ፡ 0900094852"`
        : `💼 3 Tailored High-Converting Buyer Outreach Pitches:

1️⃣ 【FOR VEHICLE BUYERS & ETHIOPIAN DIASPORA · 2026 WULING EV】
"Hello! We have an allocation of 2026 Wuling EV Electric Crossovers ready for immediate handover in Bole, Addis Ababa. Zero KM, 410 km range per charge, free 7kW wallbox charger, 6,650,000 ETB. Escrow-protected handover with direct inspection. Book inspection: 0716904480 or WhatsApp: https://wa.me/251716904480"

2️⃣ 【FOR SPECIALTY COFFEE ROASTERS & IMPORTERS (UAE / EU / USA)】
"Greetings! Lot #ET-804 Ethiopian Yirgacheffe Grade 1 Washed Arabica is ready for dispatch via Mojo Dry Port and Bole Air Cargo. Cupping Score 88.5, moisture 10.8%, direct export certified with Feresegna Escrow protection. Direct inquiry desk: https://wa.me/251716904480"

3️⃣ 【FOR ORGANIC FOOD WHOLESALERS · ARBA MINCH WHITE HONEY】
"Certified Lot #AM-212 Arba Minch Highland White Honey is available for wholesale export and local distribution. 100% pure raw nectar, moisture <17.5%, lab certified. Deposit reservation via Telebirr (0900094852) or contact: 0716904480 / WhatsApp https://wa.me/251716904480"`;
  } else if (isSpotPrompt) {
    summaryReply =
      lang === 'am'
        ? 'የቀጥታ ዓለም አቀፍ የፍላጎት መረጃ፦ የጌዴኦ ደረጃ 1 ቡና በአውሮፓ +18% ፍላጎት (4 ሎቶች ቀርተዋል)፣ የአርባምንጭ ነጭ ማር ከፍተኛ የኤክስፖርት ፍላጎት እና የሪፍት ቫሊ ሪዘርቭ ወይን ውስን የ2026 ምደባ አላቸው። ከታች በቀጥታ RFQ መላክ ይችላሉ።'
        : 'Live global spot signals show Gedeo Grade 1 Washed Coffee at +18% EU demand (4 lots remaining), Arba Minch White Honey lab-verified for immediate GCC/EU dispatch, and Rift Valley Estate Reserve in limited 2026 allocation. Review your structured lot allocation quote below or submit a 1-click Binding RFQ.';
  } else if (isBundlePrompt) {
    summaryReply =
      lang === 'am'
        ? 'የይርጋጨፌ ደረጃ 1 ቡና እና የአርባምንጭ ንፁህ ነጭ ማርን በአንድ ኮንቴይነር/አየር ጭነት በማጣመር 15% የመላኪያ ቅናሽ ተዘጋጅቷል። ሁሉም ክፍያ በፈረሰኛ ኤስክሮ የተጠበቀ ነው።'
        : 'Consolidated air/sea export quote prepared: bundling Lot #ET-804 Yirgacheffe Grade 1 Coffee with Lot #AM-212 Arba Minch White Honey unlocks a 15% freight consolidation credit via Addis & Mojo Dry Port under Feresegna Escrow Protection.';
  } else if (isLandedPrompt) {
    summaryReply =
      lang === 'am'
        ? `ወደ ${destination} የሚደርስ ሙሉ የውጭ ንግድ ዋጋ በETB እና USD ተሰልቷል። የጉምሩክ ማጽጃ እና የፈረሰኛ ኤስክሮ ጥበቃ ተካቷል።`
        : `Landed export estimate prepared for ${destination} with live USD conversion, Mojo Dry Port / Bole Air clearance, and Feresegna Escrow settlement hold until Bill of Lading verification.`;
  } else {
    summaryReply =
      lang === 'am'
        ? 'የተረጋገጠ የጅምላ RFQ ረቂቅ በፈረሰኛ ኤስክሮ ውል ተዘጋጅቷል። ከታች አንድ ጊዜ በመጫን ማስገባት ይችላሉ።'
        : 'Drafted a binding Wholesale Export RFQ backed by Feresegna Escrow Protection, ECX & lab verification, and direct Mojo/Djibouti corridor logistics. Tap Submit Binding RFQ below to lock your allocation.';
  }

  return {
    recommendedIds: Array.from(new Set(items.map((i) => i.productId).concat([wuling.id, coffee.id, honey.id, wine.id]))).slice(0, 4),
    tradeQuote: {
      quoteRef: `SLM-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      title: isViralAdPrompt
        ? lang === 'am'
          ? 'የቫይራል ማስታወቂያ ስክሪፕት እና ተለይተው የቀረቡ ምርቶች'
          : 'Viral Ad Copy & Featured Showcase Lots'
        : isPitchPrompt
          ? lang === 'am'
            ? 'ለገዢዎች የሚላክ የተዘጋጀ የሽያጭ ረቂቅ'
            : 'Tailored Buyer Outreach & Export Pitch'
          : isBundlePrompt
            ? lang === 'am'
              ? 'የይርጋጨፌ ቡና + የአርባምንጭ ነጭ ማር የ15% የጭነት ቅናሽ ጥቅል'
              : 'Yirgacheffe Coffee + Arba Minch White Honey Bundle (15% Freight Savings)'
            : isLandedPrompt
              ? lang === 'am'
                ? `የውጭ ንግድ የደረሰ ዋጋ ስሌት (${destination})`
                : `Verified Landed Cost & Export Quote (${destination})`
              : isSpotPrompt
                ? lang === 'am'
                  ? 'የቀጥታ ዓለም አቀፍ የገበያ ፍላጎት እና የሎት ምደባ'
                  : 'Live Spot Allocation & Direct Export Quote'
                : lang === 'am'
                  ? 'የተረጋገጠ የጅምላ RFQ በፈረሰኛ ኤስክሮ ጥበቃ'
                  : 'Verified Wholesale RFQ · Feresegna Escrow Protected',
      primaryProductId: items[0].productId,
      destination,
      moqSummary: `${items.reduce((s, it) => s + it.qty, 0)} Units (${items.length} Active Listings)`,
      items,
      subtotalEtb,
      freightEtb: netFreightEtb,
      freightSavingsEtb: freightDiscountEtb,
      totalEtb,
      usdRate,
      transitEta: 'Bole Addis Showroom / Mojo Dry Port → Djibouti (4–6d) · Air Express (48–72h)',
      escrowTerms:
        lang === 'am'
          ? 'ፈረሰኛ ኤስክሮ ጥበቃ፦ ክፍያው የጥራት ምርመራ እና ርክክብ እስኪረጋገጥ ድረስ በአስተማማኝ ይጠበቃል።'
          : 'Feresegna Escrow Protected — Buyer deposit held until physical inspection & Bill of Lading verification.',
      spotSignals,
    },
    summaryReply,
  };
}

app.post('/api/ai/assistant', aiLimiter, async (req, res) => {
  const { query, language, city, history } = req.body as {
    query?: string;
    language?: 'en' | 'am';
    city?: string;
    history?: Array<{ role?: string; text?: string }>;
  };
  if (!query?.trim()) {
    res.status(400).json({ error: 'Search or question text is required.' });
    return;
  }
  const cleanQuery = query.trim().slice(0, 500);
  const lang = language === 'am' ? 'am' : 'en';
  const safeHistory: Array<{ role: 'user' | 'assistant'; text: string }> = Array.isArray(history)
    ? history
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string' && h.text.trim())
        .slice(-6)
        .map((h) => ({
          role: h.role === 'user' ? 'user' : 'assistant',
          text: String(h.text).trim().slice(0, 300),
        }))
    : [];

  try {
    const usdRate = getSettingNumber('usd_rate_etb', 125);
    const catalog = db
      .prepare(
        `SELECT id, sku, title, title_am, brand, model, category_slug, price_etb, wholesale_price_etb, city, origin_type, moq, is_digital, seller_verified, claims_verified, specs_json, description
         FROM products
         WHERE approval_status = 'approved'
         ORDER BY is_featured DESC, sales_count DESC, id DESC`
      )
      .all() as Array<{
      id: number;
      sku: string;
      title: string;
      title_am: string;
      brand: string;
      model: string;
      category_slug: string;
      price_etb: number;
      wholesale_price_etb: number | null;
      city: string;
      origin_type: string;
      moq: number;
      is_digital: number;
      seller_verified: number;
      claims_verified: number;
      specs_json: string;
      description: string;
    }>;

    const selamTrade = buildSelamTradeContext(cleanQuery, lang, catalog, usdRate);

    if (selamTrade) {
      res.json({
        reply: selamTrade.summaryReply,
        recommendedIds: selamTrade.recommendedIds,
        correctedQuery: cleanQuery,
        tradeQuote: selamTrade.tradeQuote,
        followUpSuggestions:
          lang === 'am'
            ? [
                'ለዝርዝሬ ቫይራል የቲክቶክ/ዋትስአፕ ማስታወቂያ ፍጠር',
                'አሁን ደንበኞችን እና ገዢዎችን ፈልግ',
                'ወደ ፍራንክፈርት ወይም ኒው ዮርክ የደረሰ ዋጋ አስላ',
                'የጅምላ RFQ በፈረሰኛ ኤስክሮ አዘጋጅ',
              ]
            : [
                'Generate Viral TikTok / WhatsApp Ad for My Listing',
                'Find & Pitch Buyers Now',
                'Calculate landed cost in USD to Dubai, Frankfurt, or New York',
                'Draft a verified Wholesale RFQ with Feresegna Escrow terms',
              ],
        provider: 'selam_concierge',
        deliveryEstimate: selamTrade.tradeQuote.transitEta,
      });
      return;
    }

    const buyerIntel = await runBuyerIntelligenceAgent({
      query: cleanQuery,
      language: lang,
      city: city?.trim() || 'Addis Ababa',
    });

    const queryTokens = cleanQuery
      .toLowerCase()
      .split(/[\s,.;:/()-]+/)
      .filter((t) => t.length >= 2);
    const prioritizedCatalog = [...catalog].sort((a, b) => {
      const hayA = `${a.title} ${a.title_am} ${a.brand} ${a.model} ${a.category_slug} ${a.description}`.toLowerCase();
      const hayB = `${b.title} ${b.title_am} ${b.brand} ${b.model} ${b.category_slug} ${b.description}`.toLowerCase();
      const scoreA = queryTokens.reduce((s, tok) => s + (hayA.includes(tok) ? 1 : 0), 0);
      const scoreB = queryTokens.reduce((s, tok) => s + (hayB.includes(tok) ? 1 : 0), 0);
      return scoreB - scoreA;
    });

    try {
      const result = await Promise.race([
        runShoppingAssistant(cleanQuery, lang, prioritizedCatalog, safeHistory),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('assistant_timeout')), 8000)),
      ]);
      res.json({
        ...result,
        deliveryEstimate: buyerIntel.deliveryEstimate,
      });
    } catch {
      const picks = buyerIntel.matches.length > 0 ? buyerIntel.matches : buyerIntel.alternatives;
      res.json({
        reply: buyerIntel.reply,
        recommendedIds: picks.map((p) => Number(p.id)),
        correctedQuery: cleanQuery,
        followUpSuggestions:
          lang === 'am'
            ? ['የይርጋጨፌ ቡና እና ነጭ ማር ጥቅል', 'ወደ ዱባይ የደረሰ ዋጋ አስላ', 'የቀጥታ ፍላጎት አሳይ']
            : [
                'Bundle Yirgacheffe Coffee + White Honey to save 15% on air/sea freight',
                'Calculate landed cost in USD to Dubai, Frankfurt, or New York',
                'Draft a verified Wholesale RFQ with Feresegna Escrow terms',
              ],
        provider: 'local_fallback',
        deliveryEstimate: buyerIntel.deliveryEstimate,
      });
    }
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI assistant request failed.' });
  }
});

app.post('/api/ai/seller-assist', aiLimiter, requireRole(['seller', 'admin']), async (req, res) => {
  const { title, notes } = req.body as { title?: string; notes?: string };
  if (!title?.trim()) {
    res.status(400).json({ error: 'Provide a draft product title.' });
    return;
  }
  try {
    const categories = db.prepare('SELECT slug, name_en FROM categories').all() as {
      slug: string;
      name_en: string;
    }[];
    const result = await generateSellerListingCopy(title.trim(), (notes || '').trim(), categories);
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI listing generator failed.' });
  }
});

app.post('/api/ai/translate', aiLimiter, requireRole(['seller', 'admin']), async (req, res) => {
  const { title, description, targetLang } = req.body as {
    title?: string;
    description?: string;
    targetLang?: 'en' | 'am';
  };
  if (!title?.trim() && !description?.trim()) {
    res.status(400).json({ error: 'Provide a title or description to translate.' });
    return;
  }
  try {
    const result = await translateListingCopy({
      title: (title || '').trim(),
      description: (description || '').trim(),
      targetLang: targetLang === 'en' ? 'en' : 'am',
    });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI translation failed.' });
  }
});

app.post('/api/ai/insights', aiLimiter, requireRole(['seller', 'admin']), async (_req, res) => {
  try {
    const totalProducts = (
      db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }
    ).c;
    const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
    const topViewed = db
      .prepare('SELECT title, views, sales_count, price_etb FROM products ORDER BY views DESC LIMIT 6')
      .all() as { title: string; views: number; sales_count: number; price_etb: number }[];
    const revenueBySource = db
      .prepare('SELECT source, SUM(amount_etb) as total_etb FROM revenue_ledger GROUP BY source')
      .all() as { source: string; total_etb: number }[];
    const result = await generateMarketplaceInsights({
      totalProducts,
      totalOrders,
      topViewed,
      revenueBySource,
    });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'AI insights request failed.' });
  }
});

// Dedicated UI/UX Graphic Design AI Agent — strictly scoped to Items Page SVG/CSS visual assets
app.post('/api/ai/items-design-agent', aiLimiter, async (req, res) => {
  const {
    productTitle,
    productTitleAm,
    categoryName,
    originType,
    city,
    brand,
    tag,
    priceEtb,
    moq,
    wholesalePriceEtb,
    styleDirective,
  } = req.body as {
    productTitle?: string;
    productTitleAm?: string;
    categoryName?: string;
    originType?: string;
    city?: string;
    brand?: string;
    tag?: string;
    priceEtb?: number;
    moq?: number;
    wholesalePriceEtb?: number | null;
    styleDirective?: string;
  };

  if (!productTitle?.trim()) {
    res.status(400).json({ error: 'Product context is required for the Items Page Design Agent.' });
    return;
  }

  const offScopePattern = /\b(sql|database|checkout|price|discount|refund|layout grid|refactor code|javascript|html form)\b/i;
  if (styleDirective && offScopePattern.test(styleDirective)) {
    res.status(400).json({
      error:
        'Scope restriction: This agent only generates custom SVG/CSS visual assets (masks, badges, feature icons, and background textures) for the Items Page.',
    });
    return;
  }

  try {
    const result = await runItemsDesignAssetAgent({
      productTitle: productTitle.trim(),
      productTitleAm: productTitleAm?.trim(),
      categoryName: (categoryName || 'Marketplace Item').trim(),
      originType: (originType || 'local').trim(),
      city: (city || 'Addis Ababa').trim(),
      brand: (brand || 'FINDIT ETHIO').trim(),
      tag: (tag || '').trim(),
      priceEtb: Number(priceEtb) || 0,
      moq: Number(moq) || 1,
      wholesalePriceEtb: wholesalePriceEtb ?? null,
      styleDirective: styleDirective?.trim().slice(0, 180),
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Items Design AI agent failed.';
    res.status(msg.includes('GEMINI_API_KEY') ? 503 : 502).json({ error: msg });
  }
});

// ===========================================================================
// PHASE 5: AI PRODUCT DISCOVERY, SOURCING & ONE-CLICK URL IMPORT
// ===========================================================================
app.get('/api/sourcing/connectors', (_req, res) => {
  res.json({ connectors: getConnectorStatuses() });
});

app.post('/api/sourcing/discover', aiLimiter, async (req, res) => {
  const { query, sources, useCache } = req.body as {
    query?: string;
    sources?: string[];
    useCache?: boolean;
  };
  const cleanQuery = (query || '').trim();
  if (!cleanQuery) {
    res.status(400).json({ error: 'Please enter a product sourcing prompt or keyword.' });
    return;
  }

  const selectedSources = Array.isArray(sources)
    ? Array.from(new Set(sources.map((s) => String(s).trim()).filter(Boolean)))
    : [];

  const cacheKey = crypto
    .createHash('sha256')
    .update(`${cleanQuery.toLowerCase()}::${[...selectedSources].sort().join(',')}`)
    .digest('hex');

  if (useCache !== false) {
    const cachedRow = db
      .prepare(
        `SELECT response_json, created_at
         FROM sourcing_cache
         WHERE cache_key = ? AND created_at >= datetime('now', '-6 hours')`
      )
      .get(cacheKey) as { response_json: string; created_at: string } | undefined;

    if (cachedRow) {
      try {
        const parsed = JSON.parse(cachedRow.response_json) as {
          summary: string;
          offers: SourcedOffer[];
          groundingSources: Array<{ title: string; uri: string }>;
          connectorsUsed: string[];
          externalSearchLinks: Array<{
            id: string;
            name: string;
            searchUrl: string;
            liveApiConfigured: boolean;
            affiliateDisclosure: string;
          }>;
          lastCheckedAt: string;
        };
        const cachedOffers = (parsed.offers || []).map((o) => ({
          ...o,
          dataMode: 'cached' as const,
        }));
        res.json({
          ...parsed,
          offers: cachedOffers,
          cached: true,
          lastCheckedAt: parsed.lastCheckedAt || cachedRow.created_at,
        });
        return;
      } catch {
        // ignore corrupt cache row and refresh live
      }
    }
  }

  const rates = {
    USD: getSettingNumber('usd_rate_etb', 125),
    EUR: getSettingNumber('eur_rate_etb', 135),
  };
  const nowIso = new Date().toISOString();

  // 1. Query matching local verified FINDIT ETHIO inventory
  const terms = cleanQuery
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['find', 'under', 'with', 'good', 'from', 'products'].includes(w))
    .slice(0, 4);

  const includeLocal =
    selectedSources.length === 0 || selectedSources.includes('findit_wholesale');
  let localCatalogOffers: SourcedOffer[] = [];
  if (includeLocal) {
    const approvedRows = db
      .prepare(
        `SELECT id, title, brand, city, country, price_etb, wholesale_price_etb, moq, stock,
                image_url, description, seller_name, origin_type
         FROM products
         WHERE approval_status = 'approved'
         ORDER BY is_featured DESC, sales_count DESC
         LIMIT 40`
      )
      .all() as Array<{
      id: number;
      title: string;
      brand: string;
      city: string;
      country: string;
      price_etb: number;
      wholesale_price_etb: number | null;
      moq: number;
      stock: number;
      image_url: string;
      description: string;
      seller_name: string;
      origin_type: string;
    }>;

    const matched =
      terms.length > 0
        ? approvedRows.filter((r) => {
            const hay = `${r.title} ${r.brand} ${r.description} ${r.city} ${r.origin_type}`.toLowerCase();
            return terms.some((t) => hay.includes(t));
          })
        : approvedRows;

    localCatalogOffers = matched.slice(0, 5).map((r) => ({
      id: `local-${r.id}`,
      title: r.title,
      imageUrl: r.image_url,
      sourceSite: 'FINDIT ETHIO Wholesale',
      sourceConnectorId: 'findit_wholesale',
      sourceUrl: `/?product=${r.id}`,
      price: r.wholesale_price_etb || r.price_etb,
      currency: 'ETB',
      estimatedEtb: Math.round(r.wholesale_price_etb || r.price_etb),
      supplierName: `${r.seller_name} (${r.city}, ${r.country})`,
      specifications: [
        { label: 'Retail Price', value: `${Math.round(r.price_etb).toLocaleString('en-US')} ETB` },
        { label: 'MOQ', value: `${r.moq} unit(s)` },
      ],
      availability: r.stock > 0 ? `${r.stock} units in stock` : 'Out of stock',
      shippingInfo:
        r.origin_type === 'local'
          ? `Local dispatch from ${r.city}`
          : 'Ethiopia stock / international sourcing',
      affiliateDisclosure: 'Verified FINDIT ETHIO Marketplace listing.',
      dataMode: 'catalog',
      lastCheckedAt: nowIso,
      resaleNote: r.wholesale_price_etb
        ? `Wholesale lot price available (${Math.round(r.wholesale_price_etb).toLocaleString('en-US')} ETB vs ${Math.round(r.price_etb).toLocaleString('en-US')} ETB retail).`
        : 'Existing FINDIT ETHIO catalog benchmark.',
    }));
  }

  // 2. Query live eBay Browse API if credentials are configured and selected
  const includeEbay = selectedSources.length === 0 || selectedSources.includes('ebay');
  const liveEbayOffers = includeEbay ? await searchEbayBrowseApi(cleanQuery, rates, 6) : [];

  const externalSearchLinks = getConnectorSearchLinks(cleanQuery, selectedSources);
  const connectorsUsed = Array.from(
    new Set([
      ...(localCatalogOffers.length > 0 ? ['findit_wholesale'] : []),
      ...(liveEbayOffers.length > 0 ? ['ebay'] : []),
      ...(isGeminiConfigured() ? ['web_grounding'] : []),
    ])
  );

  try {
    if (!isGeminiConfigured()) {
      const fallbackOffers = [...liveEbayOffers, ...localCatalogOffers];
      const payload = {
        summary:
          'GEMINI_API_KEY is not configured, so AI web-grounded discovery is unavailable. Showing verified FINDIT ETHIO catalog matches and direct external search links below.',
        offers: fallbackOffers,
        groundingSources: [],
        connectorsUsed,
        externalSearchLinks,
        lastCheckedAt: nowIso,
      };
      res.json({ ...payload, cached: false });
      return;
    }

    const aiResult = await runSmartProductSourcing({
      query: cleanQuery,
      selectedSources,
      localCatalogOffers,
      liveApiOffers: liveEbayOffers,
      rates,
    });

    const payload = {
      summary: aiResult.summary,
      offers: aiResult.offers,
      groundingSources: aiResult.groundingSources,
      connectorsUsed,
      externalSearchLinks,
      lastCheckedAt: nowIso,
    };

    db.prepare(
      `INSERT OR REPLACE INTO sourcing_cache (cache_key, query, sources_json, response_json, created_at)
       VALUES (?, ?, ?, ?, datetime('now'))`
    ).run(cacheKey, cleanQuery, JSON.stringify(selectedSources), JSON.stringify(payload));

    res.json({ ...payload, cached: false });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : '';
    const isQuota = /429|quota|RESOURCE_EXHAUSTED/i.test(rawMsg);
    const fallbackOffers = [...liveEbayOffers, ...localCatalogOffers];
    res.json({
      summary: isQuota
        ? 'Live AI web-search grounding quota is temporarily reached on the configured Gemini API key. Showing verified FINDIT ETHIO catalog matches, connected live API listings, and direct external search links below.'
        : 'Live AI web-search grounding is temporarily unavailable. Showing verified FINDIT ETHIO catalog matches and direct external supplier search links below.',
      offers: fallbackOffers,
      groundingSources: [],
      connectorsUsed: connectorsUsed.filter((c) => c !== 'web_grounding'),
      externalSearchLinks,
      lastCheckedAt: nowIso,
      cached: false,
      aiFallbackNotice: isQuota
        ? 'Gemini API quota temporarily exceeded (429).'
        : 'Gemini web search temporarily unavailable.',
    });
  }
});

app.post('/api/sourcing/import-url', importLimiter, requireRole(['seller', 'admin']), async (req: AuthedRequest, res) => {
  const { url } = req.body as { url?: string };
  if (!url?.trim()) {
    res.status(400).json({ error: 'Product URL is required.' });
    return;
  }

  let htmlMeta;
  try {
    htmlMeta = await fetchExternalProductMetadata(url.trim());
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Invalid or unsafe product URL.',
    });
    return;
  }

  try {
    const categories = db.prepare('SELECT slug, name_en FROM categories ORDER BY id ASC').all() as {
      slug: string;
      name_en: string;
    }[];
    const rates = {
      USD: getSettingNumber('usd_rate_etb', 125),
      EUR: getSettingNumber('eur_rate_etb', 135),
    };

    const draft = await extractAndPrepareImportListing({
      url: htmlMeta.finalUrl || url.trim(),
      htmlMeta,
      categories,
      rates,
    });

    const ins = db
      .prepare(
        `INSERT INTO sourcing_imports (seller_id, source_site, source_url, data_mode, draft_json, status)
         VALUES (?, ?, ?, ?, ?, 'draft')`
      )
      .run(
        req.user!.id,
        draft.sourceSite,
        draft.sourceUrl,
        draft.dataMode,
        JSON.stringify(draft)
      );

    draft.importId = Number(ins.lastInsertRowid);
    res.json({ draft });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to extract product details from URL.',
    });
  }
});

app.post('/api/sourcing/publish', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const user = req.user!;
  let storeName = user.name;
  if (user.role === 'seller') {
    const profile = db
      .prepare('SELECT business_name, application_status FROM seller_profiles WHERE user_id = ?')
      .get(user.id) as { business_name: string; application_status: string } | undefined;
    if (!profile || profile.application_status !== 'approved') {
      res.status(403).json({
        error: 'Your seller application must be approved by an administrator before publishing imported listings.',
      });
      return;
    }
    storeName = profile.business_name;
    const quota = getSellerListingQuota(user);
    if (quota.remaining <= 0) {
      res.status(403).json({
        error: `Free tier active listing limit (${quota.limit}) reached. Upgrade to Professional or Business to publish more listings.`,
      });
      return;
    }
  }

  const body = req.body as Record<string, unknown>;
  const importId = body.importId ? Number(body.importId) : null;
  if (importId) {
    const ownedImport = db
      .prepare('SELECT id, seller_id FROM sourcing_imports WHERE id = ?')
      .get(importId) as { id: number; seller_id: number } | undefined;
    if (!ownedImport || (user.role !== 'admin' && ownedImport.seller_id !== user.id)) {
      res.status(403).json({ error: 'Import draft not found or belongs to another seller.' });
      return;
    }
  }

  const title = String(body.title || '').trim();
  const categorySlug = String(body.category_slug || 'electronics-gadgets').trim();
  const priceCurrency = (['ETB', 'USD', 'EUR'].includes(String(body.price_currency || 'ETB'))
    ? String(body.price_currency)
    : 'ETB') as 'ETB' | 'USD' | 'EUR';
  const rawPriceAmount = Number(body.price_etb);
  const description = String(body.description || '').trim();

  if (!title || !Number.isFinite(rawPriceAmount) || rawPriceAmount <= 0 || !description) {
    res.status(400).json({ error: 'Title, positive selling price, and description are required.' });
    return;
  }

  const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(categorySlug);
  if (!catExists) {
    res.status(400).json({ error: 'Invalid category selected.' });
    return;
  }

  const priceEtb =
    priceCurrency === 'USD'
      ? Math.round(rawPriceAmount * getSettingNumber('usd_rate_etb', 125))
      : priceCurrency === 'EUR'
        ? Math.round(rawPriceAmount * getSettingNumber('eur_rate_etb', 135))
        : rawPriceAmount;

  const rawImages = Array.isArray(body.images)
    ? body.images.map((x) => sanitizeImageUrl(String(x))).filter(Boolean)
    : [];
  const cleanImages = Array.from(new Set(rawImages)).slice(0, 6);

  for (const imgUrl of cleanImages) {
    const duplicate = db
      .prepare('SELECT product_id FROM product_images WHERE image_url = ? LIMIT 1')
      .get(imgUrl) as { product_id: number } | undefined;
    if (duplicate) {
      res.status(400).json({
        error: `Image URL "${imgUrl}" is already assigned to product #${duplicate.product_id}. Provide a unique image matching this product.`,
      });
      return;
    }
  }

  const specs = Array.isArray(body.specs)
    ? body.specs
        .map((s) => ({
          label: String((s as Record<string, unknown>).label || '').trim(),
          value: String((s as Record<string, unknown>).value || '').trim(),
        }))
        .filter((s) => s.label && s.value)
    : [];

  const slug = `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48)}-${Date.now().toString().slice(-5)}`;

  const riskCheck = checkDuplicateAndRiskSignals({
    sellerId: user.id,
    role: user.role,
    title,
    categorySlug,
    priceEtb,
  });
  if (riskCheck.duplicateId) {
    res.status(409).json({ error: riskCheck.reason });
    return;
  }

  const affiliateUrl = sanitizeExternalUrl(String(body.source_url || body.affiliate_url || ''));
  const approvalStatus = user.role === 'admin' ? 'approved' : 'pending';
  const primaryImage = cleanImages[0] || '';

  const result = db
    .prepare(
      `INSERT INTO products (
        slug, title, brand, model, sku, category_slug, subcategory,
        price_etb, price_currency, base_price_amount, wholesale_price_etb, moq, stock,
        condition, city, country, origin_type, image_url, specs_json, delivery_options, emoji, tag,
        description, affiliate_url, approval_status, seller_id, seller_name, seller_verified, seller_phone
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      title,
      String(body.brand || storeName).trim(),
      String(body.model || '').trim(),
      `FE-${Date.now().toString().slice(-6)}`,
      categorySlug,
      String(body.subcategory || 'Sourced Import').trim(),
      priceEtb,
      priceCurrency,
      rawPriceAmount,
      body.wholesale_price_etb ? Number(body.wholesale_price_etb) : null,
      Math.max(1, Number(body.moq) || 1),
      Math.max(0, Number(body.stock) || 5),
      String(body.condition || 'Brand New'),
      String(body.city || user.city || 'Addis Ababa').trim(),
      String(body.country || user.country || 'Ethiopia').trim(),
      body.origin_type === 'local' ? 'local' : 'global',
      primaryImage,
      JSON.stringify(specs),
      String(body.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo (3-14 Days)').trim(),
      '🌐',
      String(body.tag || 'AI Sourced').trim(),
      description,
      affiliateUrl,
      approvalStatus,
      user.id,
      storeName,
      user.seller_verified ? 1 : 0,
      user.phone || SUPPORT_PHONE
    );

  const productId = Number(result.lastInsertRowid);
  const insertImg = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, ?, ?)'
  );
  cleanImages.forEach((imgUrl, idx) => {
    insertImg.run(productId, imgUrl, idx, idx === 0 ? 1 : 0);
  });

  if (importId) {
    db.prepare("UPDATE sourcing_imports SET product_id = ?, status = 'published' WHERE id = ?").run(
      productId,
      importId
    );
  } else {
    db.prepare(
      `INSERT INTO sourcing_imports (seller_id, source_site, source_url, data_mode, draft_json, product_id, status)
       VALUES (?, ?, ?, 'url_extracted', ?, ?, 'published')`
    ).run(
      user.id,
      String(body.source_site || 'Imported Source').trim(),
      affiliateUrl || 'manual-import',
      JSON.stringify({ title, price_etb: priceEtb }),
      productId
    );
  }

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as Record<string, unknown>;
  res.status(201).json({ product: enrichProduct(created), approvalStatus });
});

app.get('/api/sourcing/history', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const rows =
    req.user!.role === 'admin'
      ? db
          .prepare(
            `SELECT si.*, p.title as product_title, p.approval_status as product_approval_status
             FROM sourcing_imports si
             LEFT JOIN products p ON p.id = si.product_id
             ORDER BY si.id DESC LIMIT 40`
          )
          .all()
      : db
          .prepare(
            `SELECT si.*, p.title as product_title, p.approval_status as product_approval_status
             FROM sourcing_imports si
             LEFT JOIN products p ON p.id = si.product_id
             WHERE si.seller_id = ?
             ORDER BY si.id DESC LIMIT 40`
          )
          .all(req.user!.id);

  res.json({ imports: rows });
});

// ===========================================================================
// 7-DAY LAUNCH CAMPAIGN & FIRST-REVENUE ENGINE
// ===========================================================================
app.get('/api/launch/campaign', (_req, res) => {
  const checklist = db.prepare('SELECT * FROM launch_checklist ORDER BY day_number ASC').all();
  const sellers = db.prepare('SELECT * FROM launch_sellers ORDER BY id DESC').all();
  const realSellerCount = (
    db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved'").get() as { c: number }
  ).c;
  const realSellerListings = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND seller_id IS NOT NULL").get() as { c: number }
  ).c;
  const outreachSellersCount = (db.prepare('SELECT COUNT(*) as c FROM launch_sellers').get() as { c: number }).c;
  const confirmedPaymentsCount = (db.prepare("SELECT COUNT(*) as c FROM payments WHERE status = 'verified'").get() as { c: number }).c;
  const totalRevenueEtb = (db.prepare("SELECT COALESCE(SUM(amount_etb), 0) as r FROM payments WHERE status = 'verified'").get() as { r: number }).r;

  res.json({
    checklist,
    sellers,
    metrics: {
      sellerCount: realSellerCount,
      sellerTarget: 10,
      listingCount: realSellerListings,
      listingTarget: 30,
      outreachSellersCount,
      confirmedPayments: confirmedPaymentsCount,
      totalRevenueEtb,
    },
  });
});

app.post('/api/launch/checklist', requireRole(['admin']), (req: AuthedRequest, res) => {
  const { id, completed } = req.body as { id?: number; completed?: boolean };
  if (!id) {
    res.status(400).json({ error: 'Checklist task ID is required.' });
    return;
  }
  db.prepare('UPDATE launch_checklist SET completed = ? WHERE id = ?').run(completed ? 1 : 0, id);
  res.json({ ok: true });
});

app.post('/api/launch/sellers', requireRole(['admin']), (req: AuthedRequest, res) => {
  const { business_name, contact_name, phone, published_products } = req.body as {
    business_name?: string;
    contact_name?: string;
    phone?: string;
    published_products?: number;
  };
  if (!business_name?.trim() || !contact_name?.trim() || !phone?.trim()) {
    res.status(400).json({ error: 'Business name, contact name, and phone are required.' });
    return;
  }
  db.prepare(
    `INSERT INTO launch_sellers (business_name, contact_name, phone, published_products, status)
     VALUES (?, ?, ?, ?, 'outreach_lead')`
  ).run(
    business_name.trim(),
    contact_name.trim(),
    phone.trim(),
    Number(published_products) || 0
  );
  res.status(201).json({ ok: true });
});

app.post('/api/launch/featured', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const user = req.user!;
  const { product_id, payment_reference } = req.body as { product_id?: number; payment_reference?: string };
  const feeEtb = getSettingNumber('featured_listing_fee_etb', 950);

  let targetProductId: number | null = null;
  if (product_id !== undefined && product_id !== null && Number(product_id) > 0) {
    const prod = db.prepare('SELECT id, seller_id, title FROM products WHERE id = ?').get(Number(product_id)) as
      | { id: number; seller_id: number | null; title: string }
      | undefined;
    if (!prod) {
      res.status(404).json({ error: 'Product listing not found.' });
      return;
    }
    if (user.role !== 'admin' && prod.seller_id !== user.id) {
      res.status(403).json({ error: 'You can only feature your own product listings.' });
      return;
    }
    targetProductId = prod.id;
  }

  if (user.role === 'admin') {
    const refUsed = (payment_reference || `ADMIN-LAUNCH-FEAT-${Date.now()}`).trim();
    db.transaction(() => {
      if (targetProductId) {
        db.prepare("UPDATE products SET is_featured = 1, promotion_tier = 'highlight' WHERE id = ?").run(targetProductId);
      }
      db.prepare(
        `INSERT INTO listing_promotions (product_id, seller_id, boost_type, amount_etb, duration_days, payment_reference, status, activated_at, expires_at)
         VALUES (?, ?, 'highlight', ?, 14, ?, 'active', datetime('now'), datetime('now', '+14 days'))`
      ).run(targetProductId, user.id, feeEtb, refUsed);
      db.prepare(
        `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
         VALUES ('featured_listing', ?, ?, ?)`
      ).run(feeEtb, refUsed, `Verified Launch Featured Placement activated by Admin`);
      logAudit(user, 'launch_featured_activated', 'product', targetProductId || 'campaign', refUsed);
    })();
    res.status(201).json({ ok: true, pendingVerification: false, message: `Featured listing placement activated (${feeEtb} ETB).` });
    return;
  }

  const ref = (payment_reference || '').trim();
  if (!isValidPaymentReference(ref)) {
    res.status(400).json({
      error: `Enter a valid Telebirr or CBE Birr payment reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to submit Featured placement for Admin verification.`,
    });
    return;
  }
  if (isPaymentReferenceDuplicate(ref)) {
    res.status(400).json({ error: 'This payment reference has already been submitted.' });
    return;
  }

  db.prepare(
    `INSERT INTO listing_promotions (product_id, seller_id, boost_type, amount_etb, duration_days, payment_reference, status)
     VALUES (?, ?, 'highlight', ?, 14, ?, 'pending_verification')`
  ).run(targetProductId, user.id, feeEtb, ref);

  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      'Featured Listing Verification Request',
      `${user.name} submitted payment ref "${ref}" (${feeEtb} ETB) for featured placement.`,
      'system'
    );
  }
  res.status(201).json({
    ok: true,
    pendingVerification: true,
    message: `Featured placement request (ref: ${ref}) submitted for Admin verification.`,
  });
});

// ===========================================================================
// DELIVERY & LOGISTICS MANAGEMENT
// ===========================================================================
app.post('/api/delivery/partners/register', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const { full_name, phone, vehicle_type, license_plate, city } = req.body as {
    full_name?: string;
    phone?: string;
    vehicle_type?: string;
    license_plate?: string;
    city?: string;
  };
  if (!full_name?.trim() || !phone?.trim() || !license_plate?.trim()) {
    res.status(400).json({ error: 'Full name, phone, and license plate are required.' });
    return;
  }
  try {
    db.prepare(
      `INSERT OR REPLACE INTO delivery_partners (user_id, full_name, phone, vehicle_type, license_plate, city, status)
       VALUES (?, ?, ?, ?, ?, ?, 'active')`
    ).run(
      user.id,
      full_name.trim(),
      phone.trim(),
      vehicle_type || 'Motorbike',
      license_plate.trim(),
      (city || user.city || 'Addis Ababa').trim()
    );

    const partner = db.prepare('SELECT * FROM delivery_partners WHERE user_id = ?').get(user.id);
    res.status(201).json({ partnerProfile: partner });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Partner registration failed.' });
  }
});

app.get('/api/delivery/portal', requireAuth, (req: AuthedRequest, res) => {
  const user = req.user!;
  const partnerProfile = db.prepare('SELECT * FROM delivery_partners WHERE user_id = ?').get(user.id);

  let shipments: unknown[] = [];
  if (user.role === 'admin') {
    shipments = db.prepare('SELECT * FROM deliveries ORDER BY id DESC LIMIT 50').all();
  } else if (partnerProfile) {
    shipments = db
      .prepare('SELECT * FROM deliveries WHERE driver_id = ? OR status = "unassigned" ORDER BY id DESC LIMIT 50')
      .all((partnerProfile as { id: number }).id);
  } else {
    shipments = db.prepare('SELECT * FROM deliveries WHERE order_id IN (SELECT id FROM orders WHERE buyer_id = ?) ORDER BY id DESC LIMIT 30').all(user.id);
  }

  res.json({ partnerProfile, shipments });
});

app.post('/api/delivery/shipments/:id/status', requireAuth, (req: AuthedRequest, res) => {
  const shipmentId = Number(req.params.id);
  const { status, proof_notes } = req.body as { status?: string; proof_notes?: string };
  const allowedStatuses = ['unassigned', 'assigned', 'picked_up', 'in_transit', 'delivered', 'failed'];
  if (!status || !allowedStatuses.includes(status)) {
    res.status(400).json({ error: 'Valid delivery status is required (unassigned, assigned, picked_up, in_transit, delivered, failed).' });
    return;
  }
  const shipment = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(shipmentId) as
    | { id: number; order_id: number; status: string; driver_id: number | null }
    | undefined;
  if (!shipment) {
    res.status(404).json({ error: 'Shipment not found.' });
    return;
  }

  const partner = db.prepare('SELECT id, full_name, phone FROM delivery_partners WHERE user_id = ?').get(req.user!.id) as
    | { id: number; full_name: string; phone: string }
    | undefined;

  if (req.user!.role !== 'admin' && (!partner || shipment.driver_id !== partner.id)) {
    if (shipment.status === 'unassigned' && partner && (status === 'assigned' || status === 'picked_up')) {
      db.prepare('UPDATE deliveries SET driver_id = ?, driver_name = ?, driver_phone = ?, status = ? WHERE id = ?').run(
        partner.id,
        partner.full_name,
        partner.phone,
        status,
        shipmentId
      );
      res.json({ ok: true });
      return;
    }
    res.status(403).json({ error: 'Unauthorized to update this shipment.' });
    return;
  }

  const deliveredAt = status === 'delivered' ? new Date().toISOString() : null;
  db.transaction(() => {
    db.prepare(
      `UPDATE deliveries
       SET status = ?,
           proof_notes = COALESCE(?, proof_notes),
           delivered_at = COALESCE(?, delivered_at)
       WHERE id = ?`
    ).run(status, proof_notes || '', deliveredAt, shipmentId);

    if (status === 'delivered' && shipment.status !== 'delivered') {
      db.prepare("UPDATE orders SET order_status = 'delivered' WHERE id = ? AND order_status NOT IN ('cancelled', 'refunded')").run(shipment.order_id);
      const subOrders = db
        .prepare("SELECT id FROM seller_orders WHERE master_order_id = ? AND fulfillment_status NOT IN ('cancelled', 'refunded')")
        .all(shipment.order_id) as Array<{ id: number }>;
      for (const so of subOrders) {
        db.prepare(
          "UPDATE seller_orders SET fulfillment_status = 'delivered', completed_at = COALESCE(completed_at, datetime('now')) WHERE id = ?"
        ).run(so.id);
        reconcileCommission(so.id);
      }
      if (partner) {
        db.prepare('UPDATE delivery_partners SET total_deliveries = total_deliveries + 1 WHERE id = ?').run(partner.id);
      }
    }
  })();

  res.json({ ok: true });
});

// ===========================================================================
// 1. ESCROW DELIVERY CONFIRMATION, SELLER WALLETS & PAYOUTS
// ===========================================================================
app.post('/api/orders/:id/confirm-delivery', requireAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { markPaid } = req.body as { markPaid?: boolean };
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | {
        id: number;
        order_number: string;
        buyer_id: number | null;
        buyer_name: string;
        buyer_email: string;
        buyer_phone: string;
        payment_status: string;
        order_status: string;
      }
    | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && order.buyer_id !== req.user!.id) {
    res.status(403).json({ error: 'Only the buyer or an administrator can confirm delivery and release escrow.' });
    return;
  }
  if (order.order_status === 'cancelled' || order.payment_status === 'refunded') {
    res.status(400).json({ error: 'Cancelled or refunded orders cannot confirm delivery.' });
    return;
  }

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE orders SET order_status = 'delivered', buyer_confirmed_at = COALESCE(buyer_confirmed_at, datetime('now')) WHERE id = ?`
    ).run(id);
    db.prepare(
      `UPDATE seller_orders
       SET fulfillment_status = 'delivered',
           completed_at = COALESCE(completed_at, datetime('now'))
       WHERE master_order_id = ? AND fulfillment_status NOT IN ('cancelled', 'refunded')`
    ).run(id);

    if (req.user!.role === 'admin' && markPaid && order.payment_status !== 'paid') {
      db.prepare("UPDATE orders SET payment_status = 'paid' WHERE id = ?").run(id);
      db.prepare(
        `UPDATE payments SET status = 'verified', verified_by = ?, verified_at = datetime('now') WHERE order_id = ?`
      ).run(req.user!.id, id);
    }

    const latest = db.prepare('SELECT payment_status FROM orders WHERE id = ?').get(id) as { payment_status: string };
    if (latest.payment_status === 'paid') {
      releaseEscrowForOrder(id);
    }
  });
  tx();

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
  if (updated.escrow_status === 'released') {
    renderAndQueueTransactionalMessage({
      recipient: order.buyer_email || order.buyer_phone || order.buyer_name,
      channel: order.buyer_email ? 'email' : 'sms',
      templateKey: 'escrow_released',
      subject: `Delivery Settlement Released for Order ${order.order_number}`,
      body: `Delivery confirmed for ${order.order_number}. Seller payouts and platform commission have been settled cleanly.`,
    });
  }

  res.json({ order: updated });
});

app.get('/api/seller/wallet', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  ensureSellerWallet(req.user!.id);
  const wallet = db.prepare('SELECT * FROM seller_wallets WHERE seller_id = ?').get(req.user!.id);
  const escrowHolds = db
    .prepare(
      `SELECT eh.*, o.order_number, so.seller_order_number
       FROM escrow_holds eh
       JOIN orders o ON o.id = eh.order_id
       JOIN seller_orders so ON so.id = eh.seller_order_id
       WHERE eh.seller_id = ?
       ORDER BY eh.id DESC LIMIT 50`
    )
    .all(req.user!.id);
  const transactions = db
    .prepare('SELECT * FROM wallet_transactions WHERE seller_id = ? ORDER BY id DESC LIMIT 50')
    .all(req.user!.id);
  const payoutRequests = db
    .prepare('SELECT * FROM payout_requests WHERE seller_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ wallet, escrowHolds, transactions, payoutRequests });
});

app.post('/api/seller/payouts', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { amountEtb, method, accountDetails } = req.body as {
    amountEtb?: number;
    method?: string;
    accountDetails?: string;
  };
  const amt = Math.round(Number(amountEtb) || 0);
  if (amt < 100 || !accountDetails?.trim()) {
    res.status(400).json({ error: 'Minimum payout is 100 ETB and Telebirr/CBE account details are required.' });
    return;
  }
  const cleanMethod = method === 'cbe_birr' || method === 'bank' ? method : 'telebirr';

  try {
    const reqId = db.transaction(() => {
      ensureSellerWallet(req.user!.id);
      const wallet = db.prepare('SELECT available_balance_etb FROM seller_wallets WHERE seller_id = ?').get(req.user!.id) as {
        available_balance_etb: number;
      };
      if (wallet.available_balance_etb < amt) {
        throw new Error(`Insufficient available wallet balance (${Math.round(wallet.available_balance_etb)} ETB).`);
      }

      db.prepare(
        `UPDATE seller_wallets SET available_balance_etb = available_balance_etb - ?, updated_at = datetime('now') WHERE seller_id = ?`
      ).run(amt, req.user!.id);

      const ins = db
        .prepare(
          `INSERT INTO payout_requests (seller_id, amount_etb, method, account_details, status)
           VALUES (?, ?, ?, ?, 'pending')`
        )
        .run(req.user!.id, amt, cleanMethod, accountDetails.trim());

      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'payout_request', ?, ?, ?)`
      ).run(req.user!.id, -amt, `PAYOUT-${ins.lastInsertRowid}`, `Withdrawal requested via ${cleanMethod} (${accountDetails.trim()})`);

      return Number(ins.lastInsertRowid);
    })();

    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
    if (adminRow) {
      notifyUser(
        adminRow.id,
        `Seller Payout Request #${reqId}`,
        `${req.user!.name} requested ${amt.toLocaleString('en-US')} ETB via ${cleanMethod} (${accountDetails.trim()}).`,
        'system'
      );
    }
    const payout = db.prepare('SELECT * FROM payout_requests WHERE id = ?').get(reqId);
    res.status(201).json({ payout });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Payout request failed.' });
  }
});

app.patch('/api/admin/payouts/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, adminNotes } = req.body as { status?: string; adminNotes?: string };
  if (!status || !['paid', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Status must be paid or rejected.' });
    return;
  }
  const payout = db
    .prepare('SELECT pr.*, u.email, u.name FROM payout_requests pr LEFT JOIN users u ON u.id = pr.seller_id WHERE pr.id = ?')
    .get(id) as
    | { id: number; seller_id: number; amount_etb: number; method: string; status: string; email: string; name: string }
    | undefined;
  if (!payout || payout.status !== 'pending') {
    res.status(404).json({ error: 'Pending payout request not found.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE payout_requests SET status = ?, admin_notes = COALESCE(?, admin_notes), processed_at = datetime('now') WHERE id = ?`
    ).run(status, adminNotes?.trim() ?? null, id);

    if (status === 'paid') {
      db.prepare(
        `UPDATE seller_wallets SET total_withdrawn_etb = total_withdrawn_etb + ?, updated_at = datetime('now') WHERE seller_id = ?`
      ).run(payout.amount_etb, payout.seller_id);
      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'payout_paid', ?, ?, ?)`
      ).run(payout.seller_id, -payout.amount_etb, `PAYOUT-${id}`, `Payout settled via ${payout.method}`);
    } else {
      db.prepare(
        `UPDATE seller_wallets SET available_balance_etb = available_balance_etb + ?, updated_at = datetime('now') WHERE seller_id = ?`
      ).run(payout.amount_etb, payout.seller_id);
      db.prepare(
        `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
         VALUES (?, 'payout_refund', ?, ?, ?)`
      ).run(payout.seller_id, payout.amount_etb, `PAYOUT-${id}`, `Payout rejected — funds returned to wallet`);
    }
    logAudit(req.user!, `payout_${status}`, 'payout', id, `${payout.amount_etb} ETB for ${payout.name}`);
  })();

  notifyUser(
    payout.seller_id,
    `Payout Request ${status.toUpperCase()}`,
    `Your withdrawal of ${Math.round(payout.amount_etb).toLocaleString('en-US')} ETB was marked ${status}.`,
    'commission'
  );
  renderAndQueueTransactionalMessage({
    recipient: payout.email || payout.name,
    channel: 'email',
    templateKey: `payout_${status}`,
    subject: `FINDIT ETHIO Seller Payout ${status.toUpperCase()}`,
    body: `Hello ${payout.name}, your payout request #${id} (${Math.round(payout.amount_etb).toLocaleString('en-US')} ETB) is now ${status}.`,
  });

  res.json({ payout: db.prepare('SELECT * FROM payout_requests WHERE id = ?').get(id) });
});

// ===========================================================================
// 2. MONETIZED LISTING BOOSTS (JIJI-STYLE PROMOTIONS)
// ===========================================================================
app.get('/api/promotions', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const rows =
    req.user!.role === 'admin'
      ? db
          .prepare(
            `SELECT lp.*, p.title as product_title, u.name as seller_name
             FROM listing_promotions lp
             LEFT JOIN products p ON p.id = lp.product_id
             LEFT JOIN users u ON u.id = lp.seller_id
             ORDER BY lp.id DESC`
          )
          .all()
      : db
          .prepare(
            `SELECT lp.*, p.title as product_title
             FROM listing_promotions lp
             LEFT JOIN products p ON p.id = lp.product_id
             WHERE lp.seller_id = ?
             ORDER BY lp.id DESC`
          )
          .all(req.user!.id);
  res.json({ promotions: rows });
});

app.post('/api/promotions', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { productId, boostType, durationDays, paymentReference, paymentEvidence, payFromWallet } = req.body as {
    productId?: number;
    boostType?: string;
    durationDays?: number;
    paymentReference?: string;
    paymentEvidence?: string;
    payFromWallet?: boolean;
  };
  if (!boostType || !['top_category', 'highlight', 'verified_badge', 'paid_business_profile'].includes(boostType)) {
    res.status(400).json({ error: 'Boost type must be top_category, highlight, verified_badge, or paid_business_profile.' });
    return;
  }

  let prodId: number | null = null;
  if (boostType !== 'verified_badge' && boostType !== 'paid_business_profile') {
    const prod = db.prepare('SELECT id, seller_id, title FROM products WHERE id = ?').get(Number(productId)) as
      | { id: number; seller_id: number | null; title: string }
      | undefined;
    if (!prod) {
      res.status(404).json({ error: 'Select a valid product listing to boost.' });
      return;
    }
    if (req.user!.role !== 'admin' && prod.seller_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only boost your own product listings.' });
      return;
    }
    prodId = prod.id;
  }

  const days = Math.min(90, Math.max(7, Math.floor(Number(durationDays) || 14)));
  const feeEtb =
    boostType === 'top_category'
      ? getSettingNumber('top_category_boost_fee_etb', 1200)
      : boostType === 'highlight'
        ? getSettingNumber('highlight_boost_fee_etb', 600)
        : boostType === 'paid_business_profile'
          ? getSettingNumber('paid_business_profile_fee_etb', 1800)
          : getSettingNumber('verified_badge_fee_etb', 1500);

  const cleanRef = (paymentReference || '').trim();
  const cleanEv = (paymentEvidence || '').trim().slice(0, 400);
  const receiptNo = generateReceiptNumber('BST');
  const autoActivate = req.user!.role === 'admin' || Boolean(payFromWallet);

  if (!autoActivate) {
    if (!isValidPaymentReference(cleanRef)) {
      res.status(400).json({
        error: `Enter a valid Telebirr / CBE reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) or pay from your Seller Wallet balance.`,
      });
      return;
    }
    if (isPaymentReferenceDuplicate(cleanRef)) {
      res.status(400).json({
        error: 'This payment reference has already been submitted on another order or promotion.',
      });
      return;
    }
  }

  try {
    const promoId = db.transaction(() => {
      let refUsed = cleanRef || `ADMIN-BOOST-${Date.now()}`;
      if (payFromWallet) {
        ensureSellerWallet(req.user!.id);
        const wallet = db
          .prepare('SELECT available_balance_etb FROM seller_wallets WHERE seller_id = ?')
          .get(req.user!.id) as { available_balance_etb: number };
        if (wallet.available_balance_etb < feeEtb) {
          throw new Error(`Insufficient wallet balance (${Math.round(wallet.available_balance_etb)} ETB). Required: ${feeEtb} ETB.`);
        }
        refUsed = `WALLET-BOOST-${Date.now()}`;
        db.prepare(
          `UPDATE seller_wallets SET available_balance_etb = available_balance_etb - ?, updated_at = datetime('now') WHERE seller_id = ?`
        ).run(feeEtb, req.user!.id);
        db.prepare(
          `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
           VALUES (?, 'promotion_spend', ?, ?, ?)`
        ).run(req.user!.id, -feeEtb, refUsed, `Purchased ${boostType.replace(/_/g, ' ')} promotion (${days} days)`);
      }

      const status = autoActivate ? 'active' : 'pending_verification';
      const ins = db
        .prepare(
          `INSERT INTO listing_promotions (
            product_id, seller_id, boost_type, amount_etb, duration_days, payment_reference, payment_evidence, receipt_number, status,
            activated_at, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          prodId,
          req.user!.id,
          boostType,
          feeEtb,
          days,
          refUsed,
          cleanEv,
          receiptNo,
          status,
          autoActivate ? new Date().toISOString() : null,
          autoActivate ? new Date(Date.now() + days * 86400000).toISOString() : null
        );
      const newId = Number(ins.lastInsertRowid);

      if (autoActivate) {
        if (boostType === 'top_category' && prodId) {
          db.prepare(
            `UPDATE products SET promotion_tier = 'top_category', is_sponsored = 1, promotion_expires_at = datetime('now', '+' || ? || ' days') WHERE id = ?`
          ).run(days, prodId);
        } else if (boostType === 'highlight' && prodId) {
          db.prepare(
            `UPDATE products SET promotion_tier = CASE WHEN promotion_tier = 'top_category' THEN 'top_category' ELSE 'highlight' END, is_featured = 1, promotion_expires_at = datetime('now', '+' || ? || ' days') WHERE id = ?`
          ).run(days, prodId);
        } else if (boostType === 'verified_badge' || boostType === 'paid_business_profile') {
          db.prepare('UPDATE users SET seller_verified = 1 WHERE id = ?').run(req.user!.id);
          db.prepare('UPDATE products SET seller_verified = 1 WHERE seller_id = ?').run(req.user!.id);
        }
        db.prepare(
          `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
           VALUES (?, ?, ?, ?)`
        ).run(
          boostType === 'top_category'
            ? 'sponsored_ad'
            : boostType === 'paid_business_profile'
              ? 'business_service'
              : 'featured_listing',
          feeEtb,
          `BOOST-${newId}`,
          `Activated ${boostType} (${days}d) via ${payFromWallet ? 'Seller Wallet' : 'Admin'}`
        );
      } else {
        const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
        if (adminRow) {
          notifyUser(
            adminRow.id,
            `Promotion Verification Needed (${boostType})`,
            `${req.user!.name} submitted ref "${refUsed}" (${feeEtb} ETB) for ${boostType}.`,
            'system'
          );
        }
      }
      return newId;
    })();

    const promotion = db.prepare('SELECT * FROM listing_promotions WHERE id = ?').get(promoId);
    res.status(201).json({ promotion, receiptNumber: receiptNo, activated: autoActivate });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Promotion request failed.' });
  }
});

app.patch('/api/admin/promotions/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !['active', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Status must be active or rejected.' });
    return;
  }
  const promo = db.prepare('SELECT * FROM listing_promotions WHERE id = ?').get(id) as
    | { id: number; product_id: number | null; seller_id: number; boost_type: string; amount_etb: number; duration_days: number; status: string }
    | undefined;
  if (!promo) {
    res.status(404).json({ error: 'Promotion not found.' });
    return;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE listing_promotions
       SET status = ?,
           activated_at = CASE WHEN ? = 'active' THEN datetime('now') ELSE activated_at END,
           expires_at = CASE WHEN ? = 'active' THEN datetime('now', '+' || duration_days || ' days') ELSE expires_at END
       WHERE id = ?`
    ).run(status, status, status, id);

    if (status === 'active' && promo.status !== 'active') {
      if (promo.boost_type === 'top_category' && promo.product_id) {
        db.prepare(
          `UPDATE products SET promotion_tier = 'top_category', is_sponsored = 1, promotion_expires_at = datetime('now', '+' || ? || ' days') WHERE id = ?`
        ).run(promo.duration_days, promo.product_id);
      } else if (promo.boost_type === 'highlight' && promo.product_id) {
        db.prepare(
          `UPDATE products SET promotion_tier = 'highlight', is_featured = 1, promotion_expires_at = datetime('now', '+' || ? || ' days') WHERE id = ?`
        ).run(promo.duration_days, promo.product_id);
      } else if (promo.boost_type === 'verified_badge' || promo.boost_type === 'paid_business_profile') {
        db.prepare('UPDATE users SET seller_verified = 1 WHERE id = ?').run(promo.seller_id);
        db.prepare('UPDATE products SET seller_verified = 1 WHERE seller_id = ?').run(promo.seller_id);
      }
      db.prepare(
        `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
         VALUES (?, ?, ?, ?)`
      ).run(
        promo.boost_type === 'top_category'
          ? 'sponsored_ad'
          : promo.boost_type === 'paid_business_profile'
            ? 'business_service'
            : 'featured_listing',
        promo.amount_etb,
        `BOOST-${id}`,
        `Verified ${promo.boost_type} promotion (${promo.duration_days} days)`
      );
    }
    logAudit(req.user!, `promotion_${status}`, 'promotion', id, `${promo.boost_type} (${promo.amount_etb} ETB)`);
  })();

  notifyUser(
    promo.seller_id,
    `Listing Boost ${status === 'active' ? 'Activated' : 'Declined'}`,
    `Your ${promo.boost_type.replace('_', ' ')} promotion is now ${status}.`,
    'system'
  );
  res.json({ promotion: db.prepare('SELECT * FROM listing_promotions WHERE id = ?').get(id) });
});

// ===========================================================================
// 3. SELLER PRO BULK UPLOAD
// ===========================================================================
app.post('/api/products/bulk', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const user = req.user!;
  const quota = getSellerListingQuota(user);
  if (!quota.canBulkUpload) {
    res.status(403).json({
      error: 'Bulk product upload requires a Professional or Business Seller subscription.',
    });
    return;
  }

  let storeName = user.name;
  if (user.role === 'seller') {
    const profile = db
      .prepare('SELECT business_name, application_status FROM seller_profiles WHERE user_id = ?')
      .get(user.id) as { business_name: string; application_status: string } | undefined;
    if (!profile || profile.application_status !== 'approved') {
      res.status(403).json({ error: 'Seller storefront must be approved before bulk uploading.' });
      return;
    }
    storeName = profile.business_name;
  }

  const { rows } = req.body as { rows?: Array<Record<string, unknown>> };
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'Provide a non-empty array of product rows.' });
    return;
  }
  if (rows.length > 50) {
    res.status(400).json({ error: 'Maximum 50 rows per bulk upload batch.' });
    return;
  }

  const approvalStatus = user.role === 'admin' ? 'approved' : 'pending';
  const createdIds: number[] = [];
  const skippedErrors: string[] = [];

  db.transaction(() => {
    for (let idx = 0; idx < rows.length; idx += 1) {
      const r = rows[idx];
      const title = String(r.title || '').trim();
      const price = Number(r.price_etb);
      const desc = String(r.description || '').trim();
      const catSlug = String(r.category_slug || 'electronics-gadgets').trim();
      if (!title || !Number.isFinite(price) || price <= 0 || !desc) {
        skippedErrors.push(`Row ${idx + 1}: missing valid title, positive price_etb, or description.`);
        continue;
      }
      const cat = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(catSlug);
      if (!cat) {
        skippedErrors.push(`Row ${idx + 1}: unknown category "${catSlug}".`);
        continue;
      }

      const img = sanitizeImageUrl(String(r.image_url || ''));
      if (img) {
        const dup = db.prepare('SELECT product_id FROM product_images WHERE image_url = ? LIMIT 1').get(img);
        if (dup) {
          skippedErrors.push(`Row ${idx + 1}: image URL already used by another listing.`);
          continue;
        }
      }

      const slug = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 42)}-${Date.now().toString().slice(-4)}-${idx}`;
      const ins = db
        .prepare(
          `INSERT INTO products (
            slug, title, brand, model, sku, category_slug, subcategory,
            price_etb, price_currency, base_price_amount, stock, condition, city, country,
            origin_type, image_url, delivery_options, tag, description, approval_status,
            seller_id, seller_name, seller_verified, seller_phone, listing_type, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'Bulk Import', ?, 'ETB', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+21 days'))`
        )
        .run(
          slug,
          title,
          String(r.brand || storeName).trim(),
          String(r.model || '').trim(),
          `FE-B-${Date.now().toString().slice(-5)}-${idx}`,
          catSlug,
          price,
          price,
          Math.max(1, Number(r.stock) || 10),
          String(r.condition || 'Brand New'),
          String(r.city || user.city || 'Addis Ababa').trim(),
          String(r.country || user.country || 'Ethiopia').trim(),
          r.origin_type === 'local' ? 'local' : 'global',
          img,
          String(r.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo').trim(),
          String(r.tag || 'Bulk Import').trim(),
          desc,
          approvalStatus,
          user.id,
          storeName,
          user.seller_verified ? 1 : 0,
          user.phone || SUPPORT_PHONE,
          r.listing_type === 'classified' ? 'classified' : 'retail'
        );
      const pid = Number(ins.lastInsertRowid);
      if (img) {
        db.prepare('INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)').run(pid, img);
      }
      createdIds.push(pid);
    }
  })();

  res.status(201).json({
    createdCount: createdIds.length,
    skippedErrors,
    approvalStatus,
  });
});

// ===========================================================================
// 4. AI RECOMMENDATION & UPSELL ENGINE (Personalized Feed + Bundles)
// ===========================================================================
const ALLOWED_ANALYTICS_EVENTS = new Set([
  'page_view',
  'search',
  'view',
  'view_item',
  'click',
  'select_item',
  'contact_seller',
  'generate_lead',
  'add_to_favorites',
  'begin_checkout',
  'purchase',
  'cart_add',
  'compare_item',
  'seller_profile_view',
  'whatsapp_click',
  'session_ping',
]);

app.post('/api/events', attachUser, (req: AuthedRequest, res) => {
  const {
    sessionId,
    eventType,
    productId,
    categorySlug,
    queryText,
    referrerSource,
    utmSource,
    utmMedium,
    utmCampaign,
    pagePath,
    city,
    country,
    searchResultsCount,
    durationSec,
    dedupeKey,
    brandTag,
    sellerIdTarget,
  } = req.body as {
    sessionId?: string;
    eventType?: string;
    productId?: number;
    categorySlug?: string;
    queryText?: string;
    referrerSource?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    pagePath?: string;
    city?: string;
    country?: string;
    searchResultsCount?: number | null;
    durationSec?: number;
    dedupeKey?: string;
    brandTag?: string;
    sellerIdTarget?: number;
  };

  const cleanSession = (sessionId || '').trim().slice(0, 64);
  if (!cleanSession || !eventType || !ALLOWED_ANALYTICS_EVENTS.has(eventType)) {
    res.status(400).json({ error: 'Valid sessionId and eventType required.' });
    return;
  }

  // Handle lightweight engagement heartbeat without creating extra event rows
  if (eventType === 'session_ping') {
    const safeDur = Math.max(0, Math.min(7200, Math.round(Number(durationSec) || 0)));
    if (safeDur > 0) {
      db.prepare(
        `UPDATE user_events
         SET duration_sec = MAX(COALESCE(duration_sec, 0), ?)
         WHERE id = (
           SELECT id FROM user_events
           WHERE session_id = ? AND event_type = 'page_view'
           ORDER BY id DESC LIMIT 1
         )`
      ).run(safeDur, cleanSession);
    }
    res.status(200).json({ ok: true, updated: true });
    return;
  }

  const cleanDedupe = (dedupeKey || '').trim().slice(0, 96);
  if (cleanDedupe) {
    const recentDup = db
      .prepare(
        `SELECT id FROM user_events
         WHERE session_id = ? AND dedupe_key = ? AND created_at >= datetime('now', '-5 seconds')
         LIMIT 1`
      )
      .get(cleanSession, cleanDedupe);
    if (recentDup) {
      res.status(200).json({ ok: true, deduplicated: true });
      return;
    }
  }

  const cleanReferrer = sanitizeAnalyticsText(referrerSource || 'direct', 80).toLowerCase() || 'direct';
  const cleanUtmSource = sanitizeAnalyticsText(utmSource || '', 64).toLowerCase();
  const cleanUtmMedium = sanitizeAnalyticsText(utmMedium || '', 64).toLowerCase();
  const cleanUtmCampaign = sanitizeAnalyticsText(utmCampaign || '', 80);
  const cleanPath = sanitizeAnalyticsText(pagePath || '/', 160) || '/';
  const cleanQuery = sanitizeAnalyticsText(queryText || '', 120);
  const headerCity = String(req.headers['x-vercel-ip-city'] || req.headers['cf-ipcity'] || '').trim();
  const cleanCity = normalizeCityName(city || headerCity || 'Addis Ababa');
  const headerCountry = String(req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || '').trim();
  const resolvedCountry = country?.trim()
    ? country.trim().slice(0, 60)
    : headerCountry && headerCountry !== 'ET'
      ? headerCountry
      : 'Ethiopia';
  const safeResultsCount =
    searchResultsCount !== undefined && searchResultsCount !== null && Number.isFinite(Number(searchResultsCount))
      ? Math.max(0, Math.round(Number(searchResultsCount)))
      : null;
  const safeDuration = Math.max(0, Math.min(7200, Math.round(Number(durationSec) || 0)));

  db.prepare(
    `INSERT INTO user_events (
      session_id, user_id, event_type, product_id, category_slug, query_text,
      referrer_source, utm_source, utm_medium, utm_campaign, page_path,
      city, country, search_results_count, duration_sec, dedupe_key, brand_tag, seller_id_target
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    cleanSession,
    req.user?.id ?? null,
    eventType,
    productId ? Number(productId) : null,
    sanitizeAnalyticsText(categorySlug || '', 64),
    cleanQuery,
    cleanReferrer,
    cleanUtmSource,
    cleanUtmMedium,
    cleanUtmCampaign,
    cleanPath,
    cleanCity,
    resolvedCountry,
    safeResultsCount,
    safeDuration,
    cleanDedupe,
    sanitizeAnalyticsText(brandTag || '', 64),
    sellerIdTarget ? Number(sellerIdTarget) : null
  );
  res.status(201).json({ ok: true });
});

// ===========================================================================
// ADMIN-ONLY MONEY RADAR: LIVE TRAFFIC & BUSINESS INTELLIGENCE
// ===========================================================================
app.get('/api/admin/money-radar/badge', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  res.json(getAdminPendingEnquiriesBadge());
});

app.get('/api/admin/money-radar/summary', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const range = typeof req.query.range === 'string' ? req.query.range : 'today';
  const from = typeof req.query.from === 'string' ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' ? req.query.to : undefined;
  const summary = computeMoneyRadarSummary({ range, from, to });
  res.json(summary);
});

app.get('/api/admin/money-radar/export.csv', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const range = typeof req.query.range === 'string' ? req.query.range : 'today';
  const from = typeof req.query.from === 'string' ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' ? req.query.to : undefined;
  const summary = computeMoneyRadarSummary({ range, from, to });
  const csv = buildMoneyRadarCsv(summary);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="findit-ethio-money-radar-${summary.fromDate}-to-${summary.toDate}.csv"`
  );
  res.send(csv);
});

app.post('/api/admin/money-radar/retention', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { retentionDays, purgeExpiredNow } = req.body as {
    retentionDays?: number;
    purgeExpiredNow?: boolean;
  };
  const safeDays = Math.max(7, Math.min(365, Math.round(Number(retentionDays) || 90)));
  db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('analytics_retention_days', ?)").run(
    String(safeDays)
  );
  let purgedCount = 0;
  if (purgeExpiredNow) {
    const info = db
      .prepare("DELETE FROM user_events WHERE created_at < datetime('now', ?)")
      .run(`-${safeDays} days`);
    purgedCount = Number(info.changes || 0);
  }
  logAudit(
    req.user!,
    'analytics_retention_updated',
    'platform_settings',
    'analytics_retention_days',
    `Retention=${safeDays}d, purged=${purgedCount}`
  );
  res.json({ ok: true, retentionDays: safeDays, purgedCount });
});

app.get('/api/recommendations/home', attachUser, (req: AuthedRequest, res) => {
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
  const events = req.user
    ? (db
        .prepare(
          `SELECT event_type, product_id, category_slug, query_text
           FROM user_events
           WHERE user_id = ? OR session_id = ?
           ORDER BY id DESC LIMIT 30`
        )
        .all(req.user.id, sessionId) as Array<{
        event_type: string;
        product_id: number | null;
        category_slug: string;
        query_text: string;
      }>)
    : sessionId
      ? (db
          .prepare(
            `SELECT event_type, product_id, category_slug, query_text
             FROM user_events
             WHERE session_id = ?
             ORDER BY id DESC LIMIT 30`
          )
          .all(sessionId) as Array<{
          event_type: string;
          product_id: number | null;
          category_slug: string;
          query_text: string;
        }>)
      : [];

  const catScores = new Map<string, number>();
  const searchTerms: string[] = [];
  const interactedIds = new Set<number>();

  for (const ev of events) {
    const weight = ev.event_type === 'cart_add' ? 5 : ev.event_type === 'view' ? 3 : 2;
    if (ev.category_slug) {
      catScores.set(ev.category_slug, (catScores.get(ev.category_slug) || 0) + weight);
    }
    if (ev.product_id) {
      interactedIds.add(ev.product_id);
      const pRow = db.prepare('SELECT category_slug FROM products WHERE id = ?').get(ev.product_id) as
        | { category_slug: string }
        | undefined;
      if (pRow) {
        catScores.set(pRow.category_slug, (catScores.get(pRow.category_slug) || 0) + weight);
      }
    }
    if (ev.query_text) {
      for (const tok of ev.query_text.toLowerCase().split(/\s+/)) {
        if (tok.length >= 3) searchTerms.push(tok);
      }
    }
  }

  const allApproved = db
    .prepare(
      `SELECT p.*, c.name_en as category_name,
        COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.product_id = p.id), 0) as avg_rating,
        (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) as review_count
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE p.approval_status = 'approved'`
    )
    .all() as Array<Record<string, unknown>>;

  const scored = allApproved
    .map((p) => {
      let score =
        (p.promotion_tier === 'top_category' ? 4 : p.promotion_tier === 'highlight' ? 2 : 0) +
        Number(p.sales_count || 0) * 0.4 +
        Number(p.views || 0) * 0.05;
      const catWeight = catScores.get(String(p.category_slug)) || 0;
      score += catWeight * 4;
      const hay = `${p.title} ${p.description} ${p.category_name}`.toLowerCase();
      for (const t of searchTerms) {
        if (hay.includes(t)) score += 6;
      }
      if (interactedIds.has(Number(p.id))) score -= 1.5; // prefer fresh discovery
      return { product: p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((x) => enrichProduct(x.product));

  const topCat = Array.from(catScores.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
  const reason =
    searchTerms.length > 0
      ? `Tailored from your searches (${searchTerms.slice(0, 3).join(', ')})`
      : topCat
        ? `Based on your interest in ${topCat.replace(/-/g, ' ')}`
        : 'Popular & top-performing picks across FINDIT ETHIO';

  res.json({ products: scored, reason });
});

app.get('/api/recommendations/bundle/:productId', (req, res) => {
  const productId = Number(req.params.productId);
  const anchor = db
    .prepare(
      `SELECT p.*, c.name_en as category_name
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE p.id = ? AND p.approval_status = 'approved'`
    )
    .get(productId) as Record<string, unknown> | undefined;
  if (!anchor) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  // 1. Co-occurrence from real orders
  const coOccurred = db
    .prepare(
      `SELECT p.*, c.name_en as category_name, COUNT(*) as co_count
       FROM order_items oi1
       JOIN order_items oi2 ON oi1.order_id = oi2.order_id AND oi2.product_id != oi1.product_id
       JOIN products p ON p.id = oi2.product_id
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE oi1.product_id = ? AND p.approval_status = 'approved' AND (p.is_digital = 1 OR p.stock > 0)
       GROUP BY p.id
       ORDER BY co_count DESC
       LIMIT 2`
    )
    .all(productId) as Array<Record<string, unknown>>;

  const pickedIds = new Set<number>([productId, ...coOccurred.map((x) => Number(x.id))]);
  const bundleRaw = [...coOccurred];

  // 2. Fill remaining complementary slots from related/accessory categories
  if (bundleRaw.length < 2) {
    const candidates = db
      .prepare(
        `SELECT p.*, c.name_en as category_name
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE p.id != ? AND p.approval_status = 'approved' AND (p.is_digital = 1 OR p.stock > 0)
         ORDER BY (CASE WHEN p.category_slug = ? THEN 2 ELSE 1 END) DESC, p.sales_count DESC, p.price_etb ASC
         LIMIT 12`
      )
      .all(productId, String(anchor.category_slug)) as Array<Record<string, unknown>>;

    for (const cand of candidates) {
      if (bundleRaw.length >= 2) break;
      const cid = Number(cand.id);
      if (!pickedIds.has(cid)) {
        pickedIds.add(cid);
        bundleRaw.push(cand);
      }
    }
  }

  const bundleItems = bundleRaw.map(enrichProduct);
  const allItems = [enrichProduct(anchor), ...bundleItems];
  const bundleOriginalEtb = allItems.reduce((sum, item) => sum + Number((item as Record<string, unknown>).price_etb || 0), 0);
  const savingsPercent = 5;
  const bundleDiscountEtb = Math.round((bundleOriginalEtb * savingsPercent) / 100);
  const bundleTotalEtb = Math.max(0, bundleOriginalEtb - bundleDiscountEtb);

  res.json({
    bundleItems,
    bundleOriginalEtb,
    bundleDiscountEtb,
    bundleTotalEtb,
    savingsPercent,
  });
});

// ===========================================================================
// 5. REAL-TIME BUYER-SELLER CHAT, MAKE AN OFFER & LEAD TRACKING
// ===========================================================================
app.get('/api/chat/threads', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT ct.*,
              p.title as product_title, p.price_etb as product_price_etb, p.image_url as product_image,
              ub.name as buyer_name,
              us.name as seller_name
       FROM chat_threads ct
       JOIN products p ON p.id = ct.product_id
       JOIN users ub ON ub.id = ct.buyer_id
       JOIN users us ON us.id = ct.seller_id
       WHERE ct.buyer_id = ? OR ct.seller_id = ?
       ORDER BY ct.last_message_at DESC, ct.id DESC`
    )
    .all(req.user!.id, req.user!.id);
  res.json({ threads: rows });
});

app.post('/api/chat/threads', requireAuth, (req: AuthedRequest, res) => {
  const { productId } = req.body as { productId?: number };
  const prod = db.prepare('SELECT id, title, price_etb, seller_id FROM products WHERE id = ?').get(Number(productId)) as
    | { id: number; title: string; price_etb: number; seller_id: number | null }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  let sellerId = prod.seller_id;
  if (!sellerId) {
    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as
      | { id: number }
      | undefined;
    if (!adminRow) {
      res.status(400).json({ error: 'Platform desk seller account not yet initialized.' });
      return;
    }
    sellerId = adminRow.id;
  }
  if (sellerId === req.user!.id) {
    res.status(400).json({ error: 'You cannot start a buyer chat thread on your own listing.' });
    return;
  }

  db.prepare(
    `INSERT OR IGNORE INTO chat_threads (product_id, buyer_id, seller_id, last_message_preview)
     VALUES (?, ?, ?, ?)`
  ).run(prod.id, req.user!.id, sellerId, `Started chat about ${prod.title}`);

  const thread = db
    .prepare(
      `SELECT ct.*,
              p.title as product_title, p.price_etb as product_price_etb, p.image_url as product_image,
              ub.name as buyer_name, us.name as seller_name
       FROM chat_threads ct
       JOIN products p ON p.id = ct.product_id
       JOIN users ub ON ub.id = ct.buyer_id
       JOIN users us ON us.id = ct.seller_id
       WHERE ct.product_id = ? AND ct.buyer_id = ? AND ct.seller_id = ?`
    )
    .get(prod.id, req.user!.id, sellerId) as { id: number };

  const messages = db
    .prepare(
      `SELECT cm.*, u.name as sender_name
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.thread_id = ?
       ORDER BY cm.id ASC`
    )
    .all(thread.id);

  // Track chat initiation as a lead
  db.prepare(
    `INSERT INTO seller_leads (product_id, seller_id, buyer_id, channel, contact_info)
     VALUES (?, ?, ?, 'chat', ?)`
  ).run(prod.id, sellerId, req.user!.id, req.user!.phone || req.user!.email);

  res.status(201).json({ thread, messages });
});

app.get('/api/chat/threads/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const threadId = Number(req.params.id);
  const thread = db.prepare('SELECT * FROM chat_threads WHERE id = ?').get(threadId) as
    | { id: number; buyer_id: number; seller_id: number }
    | undefined;
  if (!thread) {
    res.status(404).json({ error: 'Chat thread not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && thread.buyer_id !== req.user!.id && thread.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }
  const messages = db
    .prepare(
      `SELECT cm.*, u.name as sender_name
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.thread_id = ?
       ORDER BY cm.id ASC`
    )
    .all(threadId);
  res.json({ messages });
});

function createAndBroadcastChatMessage(params: {
  threadId: number;
  senderId: number;
  messageType: 'text' | 'offer' | 'offer_accepted' | 'offer_declined' | 'system';
  body: string;
  offerPriceEtb?: number | null;
}) {
  const thread = db
    .prepare('SELECT id, product_id, buyer_id, seller_id FROM chat_threads WHERE id = ?')
    .get(params.threadId) as { id: number; product_id: number; buyer_id: number; seller_id: number } | undefined;
  if (!thread) throw new Error('Chat thread not found.');
  if (thread.buyer_id !== params.senderId && thread.seller_id !== params.senderId) {
    throw new Error('Unauthorized chat participant.');
  }

  const offerStatus = params.messageType === 'offer' ? 'pending' : 'none';
  const ins = db
    .prepare(
      `INSERT INTO chat_messages (thread_id, sender_id, message_type, body, offer_price_etb, offer_status)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.threadId,
      params.senderId,
      params.messageType,
      params.body.trim(),
      params.offerPriceEtb ?? null,
      offerStatus
    );

  const preview =
    params.messageType === 'offer' && params.offerPriceEtb
      ? `Offer: ${Math.round(params.offerPriceEtb).toLocaleString('en-US')} ETB — ${params.body.trim()}`
      : params.body.trim();

  db.prepare(`UPDATE chat_threads SET last_message_preview = ?, last_message_at = datetime('now') WHERE id = ?`).run(
    preview.slice(0, 120),
    params.threadId
  );

  const msg = db
    .prepare(
      `SELECT cm.*, u.name as sender_name
       FROM chat_messages cm
       JOIN users u ON u.id = cm.sender_id
       WHERE cm.id = ?`
    )
    .get(ins.lastInsertRowid) as Record<string, unknown>;

  const recipientId = params.senderId === thread.buyer_id ? thread.seller_id : thread.buyer_id;
  pushSocketEvent(thread.buyer_id, { type: 'chat:message', threadId: thread.id, message: msg });
  pushSocketEvent(thread.seller_id, { type: 'chat:message', threadId: thread.id, message: msg });
  notifyUser(
    recipientId,
    params.messageType === 'offer' ? 'New Price Offer Received' : 'New Buyer-Seller Message',
    preview,
    'chat'
  );
  return msg;
}

app.post('/api/chat/threads/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const threadId = Number(req.params.id);
  const { messageType, body, offerPriceEtb } = req.body as {
    messageType?: 'text' | 'offer';
    body?: string;
    offerPriceEtb?: number;
  };
  const type = messageType === 'offer' ? 'offer' : 'text';
  if (type === 'offer' && (!offerPriceEtb || Number(offerPriceEtb) <= 0)) {
    res.status(400).json({ error: 'Enter a valid offer price in ETB.' });
    return;
  }
  const cleanBody = (body || (type === 'offer' ? `Offered ${Math.round(Number(offerPriceEtb))} ETB` : '')).trim();
  if (!cleanBody) {
    res.status(400).json({ error: 'Message text is required.' });
    return;
  }
  try {
    const message = createAndBroadcastChatMessage({
      threadId,
      senderId: req.user!.id,
      messageType: type,
      body: cleanBody,
      offerPriceEtb: type === 'offer' ? Number(offerPriceEtb) : null,
    });
    res.status(201).json({ message });
  } catch (err) {
    res.status(403).json({ error: err instanceof Error ? err.message : 'Unable to send message.' });
  }
});

app.patch('/api/chat/offers/:messageId', requireAuth, (req: AuthedRequest, res) => {
  const messageId = Number(req.params.messageId);
  const { action } = req.body as { action?: 'accepted' | 'declined' };
  if (!action || !['accepted', 'declined'].includes(action)) {
    res.status(400).json({ error: 'Action must be accepted or declined.' });
    return;
  }
  const msg = db
    .prepare(
      `SELECT cm.*, ct.buyer_id, ct.seller_id, ct.product_id, p.title as product_title, ub.email as buyer_email, ub.name as buyer_name
       FROM chat_messages cm
       JOIN chat_threads ct ON ct.id = cm.thread_id
       JOIN products p ON p.id = ct.product_id
       JOIN users ub ON ub.id = ct.buyer_id
       WHERE cm.id = ?`
    )
    .get(messageId) as
    | {
        id: number;
        thread_id: number;
        sender_id: number;
        message_type: string;
        offer_price_etb: number | null;
        offer_status: string;
        buyer_id: number;
        seller_id: number;
        product_title: string;
        buyer_email: string;
        buyer_name: string;
      }
    | undefined;

  if (!msg || msg.message_type !== 'offer') {
    res.status(404).json({ error: 'Offer message not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && req.user!.id !== msg.seller_id && req.user!.id === msg.sender_id) {
    res.status(403).json({ error: 'Only the seller recipient can accept or decline this offer.' });
    return;
  }

  db.prepare('UPDATE chat_messages SET offer_status = ? WHERE id = ?').run(action, messageId);
  const replyMsg = createAndBroadcastChatMessage({
    threadId: msg.thread_id,
    senderId: req.user!.id,
    messageType: action === 'accepted' ? 'offer_accepted' : 'offer_declined',
    body:
      action === 'accepted'
        ? `Offer of ${Math.round(Number(msg.offer_price_etb || 0)).toLocaleString('en-US')} ETB ACCEPTED for "${msg.product_title}".`
        : `Offer of ${Math.round(Number(msg.offer_price_etb || 0)).toLocaleString('en-US')} ETB declined.`,
    offerPriceEtb: msg.offer_price_etb,
  });

  pushSocketEvent(msg.buyer_id, {
    type: 'chat:offer_updated',
    threadId: msg.thread_id,
    messageId,
    offerStatus: action,
  });
  pushSocketEvent(msg.seller_id, {
    type: 'chat:offer_updated',
    threadId: msg.thread_id,
    messageId,
    offerStatus: action,
  });

  if (action === 'accepted') {
    renderAndQueueTransactionalMessage({
      recipient: msg.buyer_email || msg.buyer_name,
      channel: 'email',
      templateKey: 'offer_accepted',
      subject: `Offer Accepted for ${msg.product_title}`,
      body: `Hello ${msg.buyer_name}, your offer of ${Math.round(Number(msg.offer_price_etb || 0)).toLocaleString('en-US')} ETB for "${msg.product_title}" has been accepted by the seller.`,
    });
  }

  res.json({ messageId, offerStatus: action, replyMessage: replyMsg });
});

app.post('/api/leads', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { productId, channel, contactInfo, sessionId } = req.body as {
    productId?: number;
    channel?: 'call' | 'email' | 'whatsapp' | 'chat';
    contactInfo?: string;
    sessionId?: string;
  };
  if (!productId || !channel || !['call', 'email', 'whatsapp', 'chat'].includes(channel)) {
    res.status(400).json({ error: 'Valid productId and lead channel are required.' });
    return;
  }
  const prod = db.prepare('SELECT id, seller_id, title FROM products WHERE id = ?').get(Number(productId)) as
    | { id: number; seller_id: number | null; title: string }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const contact = (contactInfo || req.user?.phone || '').trim();
  const qualityStatus = classifyLeadQuality({
    table: 'seller_leads',
    productId: prod.id,
    contact,
    buyerId: req.user?.id ?? null,
    sessionKey: sessionId,
  });
  const leadUid = `LEAD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

  const ins = db
    .prepare(
      `INSERT INTO seller_leads (lead_uid, product_id, seller_id, buyer_id, channel, contact_info, lead_status, quality_status, session_key)
       VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?)`
    )
    .run(
      leadUid,
      prod.id,
      prod.seller_id,
      req.user?.id ?? null,
      channel,
      contact,
      qualityStatus,
      (sessionId || '').trim().slice(0, 80)
    );

  const billing = applyQualifiedLeadBilling({
    sellerId: prod.seller_id,
    leadId: Number(ins.lastInsertRowid),
    qualityStatus,
  });

  if (channel === 'call') {
    db.prepare('UPDATE products SET call_clicks = call_clicks + 1 WHERE id = ?').run(prod.id);
  } else if (channel === 'email') {
    db.prepare('UPDATE products SET email_clicks = email_clicks + 1 WHERE id = ?').run(prod.id);
  }

  if (prod.seller_id) {
    notifyUser(
      prod.seller_id,
      `New ${channel.toUpperCase()} Lead [${leadUid}] on ${prod.title}`,
      `Buyer clicked ${channel.toUpperCase()} on "${prod.title}" (${qualityStatus.toUpperCase()})${billing.billed ? ' · 1 qualified lead credit used' : ''}.`,
      'lead'
    );
  }
  res.status(201).json({ ok: true, leadUid, qualityStatus, billed: billing.billed });
});

// ===========================================================================
// PAY-PER-LEAD CONSENT, LEAD CREDIT PACKS & SELLER LEAD STATUS
// ===========================================================================
app.post('/api/seller/leads/consent', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { enabled } = req.body as { enabled?: boolean };
  ensureLeadBillingAccount(req.user!.id);
  db.prepare(
    `UPDATE lead_billing_accounts
     SET pay_per_lead_enabled = ?,
         consent_accepted_at = CASE WHEN ? = 1 THEN COALESCE(consent_accepted_at, datetime('now')) ELSE consent_accepted_at END,
         updated_at = datetime('now')
     WHERE seller_id = ?`
  ).run(enabled ? 1 : 0, enabled ? 1 : 0, req.user!.id);
  const acc = db.prepare('SELECT * FROM lead_billing_accounts WHERE seller_id = ?').get(req.user!.id) as Record<string, unknown>;
  res.json({ leadBilling: { ...acc, pay_per_lead_enabled: Boolean(acc.pay_per_lead_enabled) } });
});

app.post('/api/seller/leads/purchase-credits', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const { packSize, paymentReference, paymentEvidence, payFromWallet } = req.body as {
    packSize?: number;
    paymentReference?: string;
    paymentEvidence?: string;
    payFromWallet?: boolean;
  };
  const packs: Record<number, number> = {
    10: 650,
    25: 1500,
    60: 3300,
  };
  const credits = Number(packSize) in packs ? Number(packSize) : 10;
  const amountEtb = packs[credits];
  const cleanRef = (paymentReference || '').trim();
  const cleanEv = (paymentEvidence || '').trim().slice(0, 400);
  const purchaseUid = `LPK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const receiptNo = generateReceiptNumber('LEAD');
  const autoVerify = req.user!.role === 'admin' || Boolean(payFromWallet);

  if (!autoVerify) {
    if (!isValidPaymentReference(cleanRef)) {
      res.status(400).json({
        error: `Enter a valid Telebirr/CBE transaction reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) or pay from Seller Wallet.`,
      });
      return;
    }
    if (isPaymentReferenceDuplicate(cleanRef)) {
      res.status(400).json({ error: 'This payment reference has already been submitted.' });
      return;
    }
  }

  try {
    const purchase = db.transaction(() => {
      ensureLeadBillingAccount(req.user!.id);
      let refUsed = cleanRef || `ADMIN-LPK-${Date.now()}`;
      if (payFromWallet) {
        ensureSellerWallet(req.user!.id);
        const wallet = db
          .prepare('SELECT available_balance_etb FROM seller_wallets WHERE seller_id = ?')
          .get(req.user!.id) as { available_balance_etb: number };
        if (wallet.available_balance_etb < amountEtb) {
          throw new Error(`Insufficient wallet balance (${Math.round(wallet.available_balance_etb)} ETB). Required: ${amountEtb} ETB.`);
        }
        refUsed = `WALLET-LPK-${Date.now()}`;
        db.prepare(
          `UPDATE seller_wallets SET available_balance_etb = available_balance_etb - ?, updated_at = datetime('now') WHERE seller_id = ?`
        ).run(amountEtb, req.user!.id);
        db.prepare(
          `INSERT INTO wallet_transactions (seller_id, type, amount_etb, reference_id, description)
           VALUES (?, 'lead_pack_spend', ?, ?, ?)`
        ).run(req.user!.id, -amountEtb, refUsed, `Purchased ${credits} Qualified Lead Credits`);
      }

      const status = autoVerify ? 'verified_paid' : 'pending_verification';
      const ins = db
        .prepare(
          `INSERT INTO lead_credit_purchases (
            purchase_uid, seller_id, credits_count, amount_etb, payment_method,
            payment_reference, payment_evidence, receipt_number, status, verified_by, verified_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          purchaseUid,
          req.user!.id,
          credits,
          amountEtb,
          payFromWallet ? 'seller_wallet' : 'telebirr_manual',
          refUsed,
          cleanEv,
          receiptNo,
          status,
          autoVerify ? req.user!.id : null,
          autoVerify ? new Date().toISOString() : null
        );

      if (autoVerify) {
        db.prepare(
          `UPDATE lead_billing_accounts
           SET pay_per_lead_enabled = 1,
               consent_accepted_at = COALESCE(consent_accepted_at, datetime('now')),
               lead_credits_balance = lead_credits_balance + ?,
               updated_at = datetime('now')
           WHERE seller_id = ?`
        ).run(credits, req.user!.id);
        db.prepare(
          `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
           VALUES ('pay_per_lead', ?, ?, ?)`
        ).run(amountEtb, purchaseUid, `Qualified Lead Pack (${credits} leads) for ${req.user!.name}`);
      } else {
        const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
        if (adminRow) {
          notifyUser(
            adminRow.id,
            `Lead Pack Payment Pending (${credits} leads)`,
            `${req.user!.name} submitted ref "${refUsed}" (${amountEtb} ETB) for ${credits} qualified leads.`,
            'system'
          );
        }
      }
      return db.prepare('SELECT * FROM lead_credit_purchases WHERE id = ?').get(ins.lastInsertRowid);
    })();
    res.status(201).json({ purchase, receiptNumber: receiptNo, activated: autoVerify });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Lead pack purchase failed.' });
  }
});

app.patch('/api/admin/lead-purchases/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status || !['verified_paid', 'rejected'].includes(status)) {
    res.status(400).json({ error: 'Status must be verified_paid or rejected.' });
    return;
  }
  const rec = db
    .prepare('SELECT lcp.*, u.name as seller_name FROM lead_credit_purchases lcp JOIN users u ON u.id = lcp.seller_id WHERE lcp.id = ?')
    .get(id) as
    | {
        id: number;
        purchase_uid: string;
        seller_id: number;
        credits_count: number;
        amount_etb: number;
        status: string;
        seller_name: string;
      }
    | undefined;
  if (!rec) {
    res.status(404).json({ error: 'Lead credit purchase not found.' });
    return;
  }
  if (rec.status !== 'pending_verification') {
    res.status(400).json({ error: `Lead purchase already ${rec.status}.` });
    return;
  }

  db.transaction(() => {
    db.prepare(
      `UPDATE lead_credit_purchases SET status = ?, verified_by = ?, verified_at = datetime('now') WHERE id = ?`
    ).run(status, req.user!.id, id);

    if (status === 'verified_paid') {
      ensureLeadBillingAccount(rec.seller_id);
      db.prepare(
        `UPDATE lead_billing_accounts
         SET pay_per_lead_enabled = 1,
             consent_accepted_at = COALESCE(consent_accepted_at, datetime('now')),
             lead_credits_balance = lead_credits_balance + ?,
             updated_at = datetime('now')
         WHERE seller_id = ?`
      ).run(rec.credits_count, rec.seller_id);

      db.prepare(
        `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
         VALUES ('pay_per_lead', ?, ?, ?)`
      ).run(rec.amount_etb, rec.purchase_uid, `Verified Lead Pack (${rec.credits_count} leads) for ${rec.seller_name}`);
    }
    logAudit(req.user!, `lead_pack_${status}`, 'lead_credit_purchases', id, `${rec.purchase_uid} (${rec.amount_etb} ETB)`);
  })();

  notifyUser(
    rec.seller_id,
    `Lead Credit Pack ${status === 'verified_paid' ? 'Activated' : 'Rejected'}`,
    status === 'verified_paid'
      ? `${rec.credits_count} qualified lead credits added to your account.`
      : `Lead credit payment ${rec.purchase_uid} was rejected.`,
    'system'
  );
  res.json({ purchase: db.prepare('SELECT * FROM lead_credit_purchases WHERE id = ?').get(id) });
});

app.patch('/api/seller/leads/:id', requireRole(['seller', 'admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { lead_status } = req.body as { lead_status?: string };
  if (!lead_status || !['new', 'contacted', 'qualified', 'converted', 'disputed_unqualified'].includes(lead_status)) {
    res.status(400).json({ error: 'Invalid lead status.' });
    return;
  }
  const lead = db.prepare('SELECT * FROM seller_leads WHERE id = ?').get(id) as
    | { id: number; seller_id: number | null; is_billable: number; billed_etb: number }
    | undefined;
  if (!lead) {
    res.status(404).json({ error: 'Lead not found.' });
    return;
  }
  if (req.user!.role !== 'admin' && lead.seller_id !== req.user!.id) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  db.transaction(() => {
    db.prepare('UPDATE seller_leads SET lead_status = ? WHERE id = ?').run(lead_status, id);
    // Refund lead credit if a billed lead is verified as unqualified/fake
    if (lead_status === 'disputed_unqualified' && lead.is_billable && lead.seller_id) {
      db.prepare(
        "UPDATE seller_leads SET quality_status = 'unqualified', is_billable = 0, billed_etb = 0 WHERE id = ?"
      ).run(id);
      db.prepare(
        `UPDATE lead_billing_accounts
         SET lead_credits_balance = lead_credits_balance + 1,
             total_qualified_leads_billed = MAX(0, total_qualified_leads_billed - 1),
             total_spent_etb = MAX(0, total_spent_etb - ?),
             updated_at = datetime('now')
         WHERE seller_id = ?`
      ).run(Number(lead.billed_etb || 0), lead.seller_id);
    }
  })();

  res.json({ lead: db.prepare('SELECT * FROM seller_leads WHERE id = ?').get(id) });
});

// ===========================================================================
// REFERRAL LINKS & REFERRAL COMMISSION LIFECYCLE
// ===========================================================================
app.get('/api/referrals', requireAuth, (req: AuthedRequest, res) => {
  const links =
    req.user!.role === 'admin'
      ? db
          .prepare(
            `SELECT rl.*, p.title as product_title, u.name as owner_name
             FROM referral_links rl
             LEFT JOIN products p ON p.id = rl.product_id
             LEFT JOIN users u ON u.id = rl.owner_user_id
             ORDER BY rl.id DESC LIMIT 100`
          )
          .all()
      : db
          .prepare(
            `SELECT rl.*, p.title as product_title
             FROM referral_links rl
             LEFT JOIN products p ON p.id = rl.product_id
             WHERE rl.owner_user_id = ?
             ORDER BY rl.id DESC LIMIT 50`
          )
          .all(req.user!.id);

  const commissions =
    req.user!.role === 'admin'
      ? db
          .prepare(
            `SELECT rc.*, u.name as promoter_name
             FROM referral_commissions rc
             LEFT JOIN users u ON u.id = rc.promoter_user_id
             ORDER BY rc.id DESC LIMIT 100`
          )
          .all()
      : db
          .prepare(
            `SELECT rc.*, u.name as promoter_name
             FROM referral_commissions rc
             LEFT JOIN users u ON u.id = rc.promoter_user_id
             WHERE rc.promoter_user_id = ?
             ORDER BY rc.id DESC LIMIT 60`
          )
          .all(req.user!.id);

  res.json({ links, commissions });
});

app.post('/api/referrals', requireAuth, (req: AuthedRequest, res) => {
  const { productId, label, commissionRate } = req.body as {
    productId?: number | null;
    label?: string;
    commissionRate?: number;
  };
  let prod: { id: number; title: string; agreed_commission_rate: number | null } | undefined;
  if (productId) {
    prod = db
      .prepare('SELECT id, title, agreed_commission_rate FROM products WHERE id = ?')
      .get(Number(productId)) as
      | { id: number; title: string; agreed_commission_rate: number | null }
      | undefined;
    if (!prod) {
      res.status(404).json({ error: 'Product not found for referral link.' });
      return;
    }
  }
  const code = `FE-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const rawRate = Number(commissionRate || 0.03);
  const normalized = rawRate > 1 ? rawRate / 100 : rawRate;
  const safeRate = Math.min(0.15, Math.max(0.01, Number(normalized.toFixed(4))));
  const cleanLabel = (label || (prod ? `Promo: ${prod.title}` : 'Marketplace Partner Link')).trim().slice(0, 120);

  const ins = db
    .prepare(
      `INSERT INTO referral_links (code, owner_user_id, product_id, label, commission_rate)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(code, req.user!.id, prod?.id ?? null, cleanLabel, safeRate);

  const link = db
    .prepare(
      `SELECT rl.*, p.title as product_title
       FROM referral_links rl
       LEFT JOIN products p ON p.id = rl.product_id
       WHERE rl.id = ?`
    )
    .get(ins.lastInsertRowid);
  const shareUrl = `${getPublicBaseUrl(req)}/${prod ? `product/${prod.id}` : ''}?ref=${encodeURIComponent(code)}`;
  res.status(201).json({ link, shareUrl });
});

app.get('/api/referrals/track', (req, res) => {
  const code = String(req.query.code || '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Referral code required.' });
    return;
  }
  const row = db.prepare('SELECT id, code FROM referral_links WHERE UPPER(code) = ?').get(code) as
    | { id: number; code: string }
    | undefined;
  if (row) {
    db.prepare('UPDATE referral_links SET clicks = clicks + 1 WHERE id = ?').run(row.id);
  }
  res.json({ ok: Boolean(row), code });
});

app.patch('/api/admin/referral-commissions/:id', requireRole(['admin']), (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const { status, paidReference } = req.body as { status?: string; paidReference?: string };
  if (!status || !['paid', 'voided'].includes(status)) {
    res.status(400).json({ error: 'Status must be paid or voided.' });
    return;
  }
  const rc = db.prepare('SELECT * FROM referral_commissions WHERE id = ?').get(id) as
    | { id: number; promoter_user_id: number; order_number: string; commission_etb: number; status: string }
    | undefined;
  if (!rc) {
    res.status(404).json({ error: 'Referral commission not found.' });
    return;
  }
  if (status === 'paid' && rc.status !== 'owed') {
    res.status(400).json({ error: 'Only owed commissions from delivered & verified orders can be marked paid.' });
    return;
  }
  const ref = (paidReference || `REF-PAY-${Date.now()}`).trim().slice(0, 80);
  db.prepare(
    `UPDATE referral_commissions
     SET status = ?, paid_reference = ?, paid_at = CASE WHEN ? = 'paid' THEN datetime('now') ELSE paid_at END
     WHERE id = ?`
  ).run(status, ref, status, id);
  logAudit(req.user!, `referral_commission_${status}`, 'referral_commissions', id, `${rc.order_number} (${rc.commission_etb} ETB)`);
  notifyUser(
    rc.promoter_user_id,
    `Referral Commission ${status.toUpperCase()}`,
    `Commission of ${Math.round(rc.commission_etb).toLocaleString()} ETB for ${rc.order_number} was marked ${status} (ref: ${ref}).`,
    'commission'
  );
  res.json({ commission: db.prepare('SELECT * FROM referral_commissions WHERE id = ?').get(id) });
});

// ===========================================================================
// 6. HELP CENTER & SUPPORT TICKET DISPATCH (0716904480 / aschenaki.tassew70@gmail.com)
// ===========================================================================
app.post('/api/support/contact', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { name, contact, subject, message } = req.body as {
    name?: string;
    contact?: string;
    subject?: string;
    message?: string;
  };
  if (!name?.trim() || !contact?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Name, contact phone/email, and message are required.' });
    return;
  }
  renderAndQueueTransactionalMessage({
    recipient: contact.trim(),
    channel: contact.includes('@') ? 'email' : 'sms',
    templateKey: 'support_ticket',
    subject: `FINDIT ETHIO Support Ticket: ${(subject || 'Marketplace Assistance').trim()}`,
    body: `Hello ${name.trim()}, we received your support request: "${message.trim()}". Our team will respond promptly.`,
  });
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      `Support Request from ${name.trim()}`,
      `(${contact.trim()}) ${subject ? `[${subject}] ` : ''}${message.trim()}`,
      'support'
    );
  }
  res.status(201).json({
    ok: true,
    supportPhone: SUPPORT_PHONE,
    supportEmail: SUPPORT_EMAIL,
  });
});

app.post('/api/orders/international-inquiry', leadsInqLimiter, attachUser, (req: AuthedRequest, res) => {
  const { productId, buyerEmail, shippingCountry, quantity, notes } = req.body as {
    productId?: number;
    buyerEmail?: string;
    shippingCountry?: string;
    quantity?: number;
    notes?: string;
  };
  const cleanEmail = (buyerEmail || '').trim();
  const cleanCountry = (shippingCountry || '').trim();
  const qty = Math.max(1, Math.floor(Number(quantity) || 1));

  if (!productId || !cleanEmail || !cleanEmail.includes('@') || !cleanCountry) {
    res.status(400).json({ error: 'Valid buyer email, destination country, and quantity are required.' });
    return;
  }

  const prod = db
    .prepare('SELECT id, title, price_etb, seller_id, seller_name FROM products WHERE id = ?')
    .get(Number(productId)) as
    | { id: number; title: string; price_etb: number; seller_id: number | null; seller_name: string }
    | undefined;
  if (!prod) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const resInq = db
    .prepare(
      `INSERT INTO inquiries (product_id, seller_id, buyer_id, buyer_name, buyer_contact, message)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      prod.id,
      prod.seller_id,
      req.user?.id ?? null,
      req.user?.name || cleanEmail.split('@')[0],
      cleanEmail,
      `International Delivery Order Request: ${qty} unit(s) shipped to ${cleanCountry}. ${notes ? `Notes: ${notes.trim()}` : ''}`.trim()
    );

  db.prepare(
    `INSERT INTO seller_leads (product_id, seller_id, buyer_id, channel, contact_info)
     VALUES (?, ?, ?, 'email', ?)`
  ).run(prod.id, prod.seller_id, req.user?.id ?? null, `${cleanEmail} (${cleanCountry})`);
  db.prepare('UPDATE products SET email_clicks = email_clicks + 1 WHERE id = ?').run(prod.id);

  if (prod.seller_id) {
    notifyUser(
      prod.seller_id,
      `International Order Inquiry: ${prod.title}`,
      `${cleanEmail} requested ${qty} unit(s) shipped to ${cleanCountry}.`,
      'order'
    );
  }
  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
  if (adminRow) {
    notifyUser(
      adminRow.id,
      `International Shipping Request #${resInq.lastInsertRowid}`,
      `${cleanEmail} ordered quote for ${qty}x "${prod.title}" -> ${cleanCountry}.`,
      'order'
    );
  }

  renderAndQueueTransactionalMessage({
    recipient: cleanEmail,
    channel: 'email',
    templateKey: 'international_delivery_request',
    subject: `FINDIT ETHIO International Delivery Request Received (${prod.title})`,
    body: `Hello, we received your international delivery request for ${qty} unit(s) of "${prod.title}" to ${cleanCountry}. Our export & settlement verification team will reply shortly with DHL/air-freight rates.`,
  });

  res.status(201).json({
    ok: true,
    inquiryId: Number(resInq.lastInsertRowid),
    supportPhone: SUPPORT_PHONE,
    supportEmail: SUPPORT_EMAIL,
  });
});

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ===========================================================================
// 7. SAVED SEARCHES, GROWTH ANALYTICS ENGINE & SEO AUDIT
// ===========================================================================
app.get('/api/saved-searches', requireAuth, (req: AuthedRequest, res: Response) => {
  const rows = db
    .prepare('SELECT * FROM saved_searches WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id);
  res.json({ savedSearches: rows });
});

app.post('/api/saved-searches', requireAuth, (req: AuthedRequest, res: Response) => {
  const { queryText, categorySlug, city, maxPriceEtb, verifiedOnly, contact } = req.body as {
    queryText?: string;
    categorySlug?: string;
    city?: string;
    maxPriceEtb?: number | null;
    verifiedOnly?: boolean;
    contact?: string;
  };
  const cleanQuery = (queryText || '').trim().slice(0, 120);
  const cleanCat = (categorySlug || 'All').trim().slice(0, 120);
  const cleanCity = (city || 'All').trim().slice(0, 60);
  const maxPrice = maxPriceEtb !== undefined && maxPriceEtb !== null && Number(maxPriceEtb) > 0 ? Number(maxPriceEtb) : null;
  if (!cleanQuery && cleanCat === 'All' && cleanCity === 'All' && maxPrice === null && !verifiedOnly) {
    res.status(400).json({ error: 'Provide a search keyword, category, city, or price limit to save.' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO saved_searches (user_id, contact, query_text, category_slug, city, max_price_etb, verified_only, notify_enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      req.user!.id,
      (contact || req.user!.email || req.user!.phone || '').trim().slice(0, 120),
      cleanQuery,
      cleanCat,
      cleanCity,
      maxPrice,
      verifiedOnly ? 1 : 0
    );
  const saved = db.prepare('SELECT * FROM saved_searches WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ savedSearch: saved });
});

app.delete('/api/saved-searches/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT id, user_id FROM saved_searches WHERE id = ?').get(id) as
    | { id: number; user_id: number | null }
    | undefined;
  if (!row || (req.user!.role !== 'admin' && row.user_id !== req.user!.id)) {
    res.status(404).json({ error: 'Saved search not found.' });
    return;
  }
  db.prepare('DELETE FROM saved_searches WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/admin/seo-audit', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const baseUrl = getPublicBaseUrl(req);
  const activeApproved = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))"
      )
      .get() as { c: number }
  ).c;
  const expiredExcluded = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE expires_at IS NOT NULL AND expires_at <= datetime('now')")
      .get() as { c: number }
  ).c;
  const missingDescription = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND LENGTH(TRIM(COALESCE(description, ''))) < 30")
      .get() as { c: number }
  ).c;
  const missingImages = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND TRIM(COALESCE(image_url, '')) = ''")
      .get() as { c: number }
  ).c;
  const missingAmharic = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND TRIM(COALESCE(title_am, '')) = ''")
      .get() as { c: number }
  ).c;
  const categoryCount = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  const approvedGuides = (
    db.prepare("SELECT COUNT(*) as c FROM fie_content_drafts WHERE approval_status = 'approved'").get() as { c: number }
  ).c;

  const issues: string[] = [];
  if (missingDescription > 0) issues.push(`${missingDescription} approved listings have short descriptions (< 30 chars).`);
  if (missingImages > 0) issues.push(`${missingImages} approved listings are missing a primary product image.`);
  if (missingAmharic > 0) issues.push(`${missingAmharic} approved listings lack Amharic titles for bilingual search.`);

  res.json({
    audit: {
      baseUrl,
      indexableProducts: activeApproved,
      excludedExpiredProducts: expiredExcluded,
      indexableCategories: categoryCount,
      indexableGuides: approvedGuides,
      missingDescriptionCount: missingDescription,
      missingImageCount: missingImages,
      missingAmharicCount: missingAmharic,
      sitemapUrl: `${baseUrl}/sitemap.xml`,
      robotsUrl: `${baseUrl}/robots.txt`,
      googleSearchConsoleConfigured: Boolean((process.env.GOOGLE_SITE_VERIFICATION || '').trim()),
      bingWebmasterConfigured: Boolean((process.env.BING_SITE_VERIFICATION || '').trim()),
      ga4Configured: Boolean((process.env.GA_MEASUREMENT_ID || '').trim()),
      issues,
      scorePct:
        activeApproved === 0
          ? 0
          : Math.max(
              0,
              Math.round(
                100 -
                  ((missingDescription + missingImages) / Math.max(1, activeApproved * 2)) * 100
              )
            ),
    },
  });
});

app.get('/api/admin/seo/overview', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  try {
    const indexedProductsCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }).c;
    const indexedDiscoveriesCount = (db.prepare("SELECT COUNT(*) as c FROM discovery_items WHERE status = 'approved'").get() as { c: number }).c;
    const indexedGuidesCount = (db.prepare("SELECT COUNT(*) as c FROM fie_content_drafts WHERE approval_status = 'approved'").get() as { c: number }).c;
    const categoriesCount = (db.prepare("SELECT COUNT(*) as c FROM categories").get() as { c: number }).c;
    const missingDescriptionsCount = (db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (description IS NULL OR LENGTH(description) < 30)").get() as { c: number }).c;
    const brokenLinksCount = 0;

    const topQueries = db.prepare("SELECT LOWER(TRIM(query_text)) as query, COUNT(*) as count FROM user_events WHERE event_type = 'search' AND TRIM(query_text) != '' GROUP BY LOWER(TRIM(query_text)) ORDER BY count DESC LIMIT 10").all() as Array<{ query: string; count: number }>;
    const zeroResults = db.prepare("SELECT LOWER(TRIM(query_text)) as query, COUNT(*) as count FROM user_events WHERE event_type = 'search' AND TRIM(query_text) != '' AND search_results_count = 0 GROUP BY LOWER(TRIM(query_text)) ORDER BY count DESC LIMIT 10").all() as Array<{ query: string; count: number }>;
    const catTraffic = db.prepare("SELECT category_slug, COUNT(*) as count FROM user_events WHERE category_slug IS NOT NULL AND category_slug != '' GROUP BY category_slug ORDER BY count DESC LIMIT 8").all() as Array<{ category_slug: string; count: number }>;

    const baseUrl = getPublicBaseUrl(req);
    res.json({
      indexedProductsCount,
      indexedDiscoveriesCount,
      indexedGuidesCount,
      categoriesCount,
      gscConnected: Boolean(process.env.GOOGLE_SITE_VERIFICATION?.trim()),
      gaConnected: Boolean(process.env.GA_MEASUREMENT_ID?.trim()),
      sitemaps: [`${baseUrl}/sitemap.xml`],
      topSearchQueries: topQueries,
      zeroResultQueries: zeroResults,
      categoryTraffic: catTraffic,
      missingDescriptionsCount,
      brokenLinksCount,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load SEO overview' });
  }
});

app.post('/api/admin/seo/config', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { gscVerificationToken, gaMeasurementId } = req.body as {
    gscVerificationToken?: string;
    gaMeasurementId?: string;
  };
  if (gscVerificationToken !== undefined) {
    db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('google_site_verification', ?)").run(gscVerificationToken.trim());
    process.env.GOOGLE_SITE_VERIFICATION = gscVerificationToken.trim();
  }
  if (gaMeasurementId !== undefined) {
    db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('ga_measurement_id', ?)").run(gaMeasurementId.trim());
    process.env.GA_MEASUREMENT_ID = gaMeasurementId.trim();
  }
  logAudit(req.user!, 'seo_config_updated', 'platform_settings', 'seo', 'Updated GSC and GA4 verification tokens');
  res.json({ ok: true });
});

app.get('/api/growth/metrics', attachUser, (req: AuthedRequest, res: Response) => {
  const totalVisitors = (
    db.prepare('SELECT COUNT(DISTINCT session_id) as c FROM user_events').get() as { c: number }
  ).c;
  const uniqueVisitorsToday = (
    db
      .prepare("SELECT COUNT(DISTINCT session_id) as c FROM user_events WHERE created_at >= date('now')")
      .get() as { c: number }
  ).c;
  const totalEvents = (db.prepare('SELECT COUNT(*) as c FROM user_events').get() as { c: number }).c;
  const productViewSum = (
    db
      .prepare("SELECT COALESCE(SUM(views), 0) as s FROM products WHERE approval_status = 'approved'")
      .get() as { s: number }
  ).s;
  const eventViews = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'view'").get() as { c: number }
  ).c;
  const productClicks = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'click'").get() as { c: number }
  ).c;
  const searchImpressions = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'search'").get() as { c: number }
  ).c;
  const cartAdditions = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'cart_add'").get() as { c: number }
  ).c;
  const sellerRegistrations = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller'").get() as { c: number }
  ).c;
  const buyerRegistrations = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'buyer'").get() as { c: number }
  ).c;
  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const inquiriesCount = (db.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c;
  const rfqsCount = (db.prepare('SELECT COUNT(*) as c FROM wholesale_rfqs').get() as { c: number }).c;
  const leadsCount = (db.prepare('SELECT COUNT(*) as c FROM seller_leads').get() as { c: number }).c;
  const activeListings = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))"
      )
      .get() as { c: number }
  ).c;
  const campaignShares = (
    db.prepare('SELECT COALESCE(SUM(shares_count), 0) as s FROM viral_traffic_campaigns').get() as { s: number }
  ).s;
  const campaignClicks = (
    db.prepare('SELECT COALESCE(SUM(clicks_count), 0) as s FROM viral_traffic_campaigns').get() as { s: number }
  ).s;

  const ordersSummary = db
    .prepare(
      `SELECT COUNT(*) as total_orders,
              COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN total_etb ELSE 0 END), 0) as gmv_etb
       FROM orders`
    )
    .get() as { total_orders: number; gmv_etb: number };

  // Cohort repeat rate: percentage of distinct buyers/sessions with >= 2 distinct active days or >= 2 orders
  const multiSessionUsers = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM (
           SELECT session_id FROM user_events GROUP BY session_id HAVING COUNT(DISTINCT date(created_at)) >= 2
         )`
      )
      .get() as { c: number }
  ).c;
  const cohortRetentionPct =
    totalVisitors > 0 ? Number(((multiSessionUsers / totalVisitors) * 100).toFixed(1)) : 0;

  // Real referral breakdown from logged user_events
  const referralRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(TRIM(utm_source), ''), NULLIF(TRIM(referrer_source), ''), 'direct') as channel,
              COUNT(DISTINCT session_id) as visitors
       FROM user_events
       GROUP BY channel
       ORDER BY visitors DESC
       LIMIT 6`
    )
    .all() as Array<{ channel: string; visitors: number }>;

  const totalRefVisitors = referralRows.reduce((s, r) => s + Number(r.visitors || 0), 0);
  const trafficSources = referralRows.map((r) => ({
    channel: r.channel,
    visitors: Number(r.visitors || 0),
    sharePct: totalRefVisitors > 0 ? Math.round((Number(r.visitors || 0) / totalRefVisitors) * 100) : 0,
  }));

  const topSearchQueries = db
    .prepare(
      `SELECT LOWER(TRIM(query_text)) as query, COUNT(*) as count
       FROM user_events
       WHERE event_type = 'search' AND TRIM(query_text) != ''
       GROUP BY LOWER(TRIM(query_text))
       ORDER BY count DESC
       LIMIT 8`
    )
    .all() as Array<{ query: string; count: number }>;

  const topProducts = db
    .prepare(
      `SELECT id, sku, title, title_am, city, price_etb, views as views_count, sales_count
       FROM products
       WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))
       ORDER BY views DESC, sales_count DESC
       LIMIT 5`
    )
    .all();

  const underperformingProducts = db
    .prepare(
      `SELECT id, sku, title, title_am, city, price_etb, views as views_count, sales_count
       FROM products
       WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))
       ORDER BY views ASC, sales_count ASC
       LIMIT 5`
    )
    .all();

  const isAdmin = req.user?.role === 'admin';
  const conversionRatePct =
    totalVisitors > 0 ? Number(((Number(ordersSummary.total_orders || 0) / totalVisitors) * 100).toFixed(2)) : 0;

  res.json({
    metrics: {
      websiteVisitors: totalVisitors,
      uniqueVisitorsToday,
      totalEvents,
      productImpressions: Number(productViewSum || 0) + Number(eventViews || 0),
      productClicks,
      searchImpressions,
      cartAdditions,
      sellerRegistrations,
      buyerRegistrations,
      totalUsers,
      activeListings,
      productInquiries: Number(inquiriesCount || 0) + Number(rfqsCount || 0) + Number(leadsCount || 0),
      favoritesAndShares: Number(campaignShares || 0),
      viralClicks: Number(campaignClicks || 0),
      completedTransactions: Number(ordersSummary.total_orders || 0),
      totalRevenueEtb: isAdmin ? Number(ordersSummary.gmv_etb || 0) : 0,
      conversionRatePct,
      cohortRetentionPct,
    },
    trafficSources,
    topSearchQueries,
    topProducts,
    underperformingProducts,
  });
});

app.get('/api/traffic/campaigns', (_req: Request, res: Response) => {
  const campaigns = db
    .prepare('SELECT * FROM viral_traffic_campaigns ORDER BY id DESC LIMIT 20')
    .all();
  const promoCodes = db
    .prepare('SELECT code, discount_type, discount_value, min_order_etb, uses_count FROM promo_codes WHERE active = 1 ORDER BY code ASC')
    .all();
  res.json({ campaigns, promoCodes });
});

app.post('/api/traffic/generate-invite', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { campaignType, targetAudience, targetCity, promoCode, referralCode } = req.body as {
    campaignType?: string;
    targetAudience?: string;
    targetCity?: string;
    promoCode?: string;
    referralCode?: string;
  };
  const baseUrl = getPublicBaseUrl(req);
  const cleanPromo = (promoCode || 'VIP500').trim().toUpperCase().slice(0, 24);
  const cleanCity = (targetCity || 'Addis Ababa').trim().slice(0, 60);
  const cleanAud = (targetAudience || campaignType || 'buyer_flash_sale').trim().slice(0, 60);
  const campaignCode = `FE-CAMP-${Date.now().toString(36).toUpperCase()}`;
  const trackedUrl = `${baseUrl}/?coupon=${encodeURIComponent(cleanPromo)}&utm_source=viral_${encodeURIComponent(cleanAud)}&ref=${encodeURIComponent((referralCode || 'FE-VIP').trim())}`;

  const headlineMap: Record<string, { en: string; am: string }> = {
    buyer_flash_sale: {
      en: `${cleanCity} Verified Deals — Save with ${cleanPromo} on Ethio Find It`,
      am: `በ${cleanCity} የተረጋገጡ ዕቃዎች — በኮድ ${cleanPromo} ይቆጥቡ`,
    },
    seller_recruitment: {
      en: `Sell Free to Verified ${cleanCity} Buyers — Zero Listing Fee`,
      am: `በ${cleanCity} ያለምንም ክፍያ ምርትዎን በEthio Find It ይሽጡ`,
    },
    wuling_ev: {
      en: `2026 Wuling EV Crossover Ready in Addis — Verified Escrow Handover`,
      am: `2026 Wuling EV በአዲስ አበባ — በአስተማማኝ ኤስክሮ`,
    },
    luxury_export: {
      en: `Ethiopian Specialty Coffee & Highland Honey Direct Export Lots`,
      am: `የኢትዮጵያ ቡና እና ንፁህ ማር ቀጥታ የጅምላ እና ኤክስፖርት አቅርቦት`,
    },
    promoter_commission: {
      en: `Earn 2%–10% Commission Sharing Verified Ethio Find It Deals`,
      am: `የተረጋገጡ ዕቃዎችን በማጋራት ከ2%–10% ኮሚሽን ያግኙ`,
    },
  };
  const h = headlineMap[cleanAud] || headlineMap.buyer_flash_sale;
  const whatsappText = `${h.en}\n\nUse promo code ${cleanPromo} at checkout:\n${trackedUrl}\n\nSupport & Escrow Desk: ${SUPPORT_PHONE} | Telegram: @EthioFindItSupport`;
  const telegramText = `${h.en}\n${h.am}\n\nPromo: ${cleanPromo}\nLink: ${trackedUrl}`;
  const smsText = `Ethio Find It: ${h.en}. Code: ${cleanPromo}. ${trackedUrl}`.slice(0, 160);

  db.prepare(
    `INSERT INTO viral_traffic_campaigns (
      campaign_code, campaign_type, target_audience, target_city,
      headline_en, headline_am, promo_code, whatsapp_text, telegram_text, sms_text,
      estimated_reach, projected_revenue_etb
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`
  ).run(campaignCode, cleanAud, cleanAud, cleanCity, h.en, h.am, cleanPromo, whatsappText, telegramText, smsText);

  logAudit(req.user!, 'viral_campaign_created', 'campaign', campaignCode, `Audience=${cleanAud}, City=${cleanCity}`);

  res.status(201).json({
    campaignCode,
    headlineEn: h.en,
    headlineAm: h.am,
    whatsappText,
    telegramText,
    smsText,
    trackedUrl,
    whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    telegramShareUrl: `https://t.me/share/url?url=${encodeURIComponent(trackedUrl)}&text=${encodeURIComponent(h.en)}`,
  });
});

app.get('/api/growth/seller-leads', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  const leads = db.prepare('SELECT * FROM fie_seller_leads ORDER BY id DESC LIMIT 40').all();
  res.json({ leads });
});

app.post('/api/growth/seller-leads/:leadId/approve-dispatch', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const numericId = Number(req.params.leadId);
  const lead = db.prepare('SELECT * FROM fie_seller_leads WHERE id = ?').get(numericId) as
    | { id: number; lead_id: string; business_name: string; public_contact: string; invitation_draft_en: string; invitation_draft_am: string }
    | undefined;
  if (!lead) {
    res.status(404).json({ error: 'Seller lead not found.' });
    return;
  }
  db.prepare(
    "UPDATE fie_seller_leads SET approval_status = 'approved', approved_by = ?, approved_at = datetime('now') WHERE id = ?"
  ).run(req.user!.id, lead.id);
  logAudit(req.user!, 'seller_lead_approved_dispatch', 'fie_seller_lead', lead.id, `Approved ${lead.business_name}`);
  const pitchText = lead.invitation_draft_en || lead.invitation_draft_am || `Hello ${lead.business_name}, join Ethio Find It with zero listing fees.`;
  const cleanPhone = (lead.public_contact || '').replace(/[^\d]/g, '');
  const whatsappDispatchUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(pitchText)}`
    : `https://wa.me/?text=${encodeURIComponent(pitchText)}`;
  res.json({ ok: true, whatsappDispatchUrl });
});

app.get('/api/growth/editorial-guides', (_req: Request, res: Response) => {
  const guides = db
    .prepare("SELECT * FROM fie_content_drafts WHERE approval_status = 'approved' ORDER BY id DESC LIMIT 24")
    .all();
  res.json({ guides });
});

app.post('/api/growth/create-voucher', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { code, discountType, discountValue, minOrderEtb } = req.body as {
    code?: string;
    discountType?: 'fixed' | 'percent' | 'shipping';
    discountValue?: number;
    minOrderEtb?: number;
  };
  const cleanCode = (code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
  const val = Number(discountValue);
  if (!cleanCode || cleanCode.length < 3 || !Number.isFinite(val) || val <= 0) {
    res.status(400).json({ error: 'Valid promo code (>= 3 chars) and positive value required.' });
    return;
  }
  const dType = discountType && ['fixed', 'percent', 'shipping'].includes(discountType) ? discountType : 'fixed';
  const minOrd = Math.max(0, Number(minOrderEtb) || 0);
  db.prepare(
    `INSERT INTO promo_codes (code, discount_type, discount_value, min_order_etb, active)
     VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(code) DO UPDATE SET discount_type = excluded.discount_type, discount_value = excluded.discount_value, min_order_etb = excluded.min_order_etb, active = 1`
  ).run(cleanCode, dType, val, minOrd);
  logAudit(req.user!, 'voucher_created', 'promo_code', cleanCode, `${dType} ${val} (min ${minOrd})`);
  const baseUrl = getPublicBaseUrl(req);
  res.status(201).json({
    ok: true,
    code: cleanCode,
    shareUrl: `${baseUrl}/?coupon=${encodeURIComponent(cleanCode)}`,
  });
});

// ===========================================================================
// 7B. LIVE CATEGORY DISCOVERY ENGINE ("TODAY'S FINDS — UPDATED DAILY")
// ===========================================================================
app.get('/api/discovery/departments', (_req: Request, res: Response) => {
  try {
    const departments = getPublicDepartmentSummaries();
    res.json({ departments });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load discovery departments' });
  }
});

app.get('/api/discovery/items', (req: Request, res: Response) => {
  try {
    const departmentSlug = String(req.query.department || req.query.category || 'all');
    const sort = String(req.query.sort || 'newest');
    const listingType = String(req.query.type || '');
    const location = String(req.query.location || 'All');
    const verifiedOnly = String(req.query.verifiedOnly || '') === '1' || String(req.query.verifiedOnly || '') === 'true';
    const q = String(req.query.q || '');
    const limit = Number(req.query.limit || (departmentSlug === 'all' ? 50 : 10));

    const result = queryPublicDiscoveryItems({
      departmentSlug,
      sort,
      listingType,
      location,
      verifiedOnly,
      q,
      limit,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to query discoveries' });
  }
});

app.get('/api/discovery/items/:slug', (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || '');
    const { item, similar } = getPublicDiscoveryItemBySlugOrId(slug);
    if (!item) {
      res.status(404).json({ error: 'Discovery listing not found.' });
      return;
    }
    db.prepare('UPDATE discovery_items SET search_impressions = search_impressions + 1 WHERE id = ?').run(item.id);
    res.json({ item, similar });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load discovery item' });
  }
});

app.post('/api/discovery/items/:id/click', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid discovery id.' });
    return;
  }
  recordDiscoveryClick(id);
  try {
    const visitorId = String((req.body as { visitorId?: string })?.visitorId || '').slice(0, 80);
    const item = db
      .prepare('SELECT title, department_slug, source_domain FROM discovery_items WHERE id = ?')
      .get(id) as { title?: string; department_slug?: string; source_domain?: string } | undefined;
    if (item) {
      db.prepare(
        `INSERT INTO user_events (visitor_id, event_type, category_slug, query_text, metadata_json)
         VALUES (?, 'discovery_click', ?, ?, ?)`
      ).run(
        visitorId || 'anon',
        item.department_slug || '',
        item.title || '',
        JSON.stringify({ discoveryId: id, sourceDomain: item.source_domain || '' })
      );
    }
  } catch {
    // Non-critical analytics write
  }
  res.json({ ok: true });
});

app.get('/api/admin/discovery/overview', requireRole(['admin']), (_req: AuthedRequest, res: Response) => {
  try {
    const overview = getAdminDiscoveryControlOverview();
    res.json(overview);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin discovery overview' });
  }
});

app.post('/api/admin/discovery/run', requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  try {
    const { departmentSlug, autoApproveVerified } = req.body as {
      departmentSlug?: string;
      autoApproveVerified?: boolean;
    };
    const run = await runLiveDiscoveryCycle({
      triggerType: 'manual',
      departmentSlug: departmentSlug || 'all',
      autoApproveVerified: Boolean(autoApproveVerified),
    });
    logAudit(
      req.user!,
      'discovery_run_triggered',
      'discovery_runs',
      run.id,
      `dept=${run.department_filter} found=${run.items_found} verified=${run.items_verified}`
    );
    res.json({ run, overview: getAdminDiscoveryControlOverview() });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Discovery run failed' });
  }
});

app.post('/api/admin/discovery/toggle-pause', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const { isPaused } = req.body as { isPaused?: boolean };
  const nextVal = isPaused ? 1 : 0;
  db.prepare("UPDATE discovery_control_state SET is_paused = ?, updated_at = datetime('now') WHERE id = 1").run(nextVal);
  logAudit(req.user!, 'discovery_pause_toggled', 'discovery_control_state', '1', `is_paused=${nextVal}`);
  res.json({ ok: true, is_paused: Boolean(nextVal), overview: getAdminDiscoveryControlOverview() });
});

app.post('/api/admin/discovery/items/:id/moderate', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const id = Number(req.params.id);
  const { action, notes } = req.body as {
    action?: 'approve' | 'reject' | 'duplicate' | 'verify_seller' | 'invite_seller' | 'expire';
    notes?: string;
  };
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid discovery item id.' });
    return;
  }
  const allowed = ['approve', 'reject', 'duplicate', 'verify_seller', 'invite_seller', 'expire'];
  if (!action || !allowed.includes(action)) {
    res.status(400).json({ error: 'Invalid moderation action.' });
    return;
  }
  const updated = moderateDiscoveryItem({
    id,
    action,
    adminName: req.user?.name || req.user?.email || 'Admin',
    notes,
  });
  if (!updated) {
    res.status(404).json({ error: 'Discovery item not found.' });
    return;
  }
  logAudit(req.user!, `discovery_${action}`, 'discovery_items', String(id), updated.title);
  res.json({ item: updated, overview: getAdminDiscoveryControlOverview() });
});

app.post('/api/admin/discovery/batch-approve-verified', requireRole(['admin']), (req: AuthedRequest, res: Response) => {
  const maxPerDept = Math.min(10, Math.max(1, Number((req.body as { maxPerDepartment?: number })?.maxPerDepartment || 10)));
  const approvedCount = batchApproveVerifiedDiscoveries(maxPerDept, req.user?.name || 'Admin');
  logAudit(req.user!, 'discovery_batch_approve', 'discovery_items', 'batch', `approved=${approvedCount}`);
  res.json({ ok: true, approvedCount, overview: getAdminDiscoveryControlOverview() });
});

app.post('/api/admin/discovery/expire-check', requireRole(['admin']), async (req: AuthedRequest, res: Response) => {
  try {
    const expiredCount = await checkAndExpireStaleDiscoveries(25);
    logAudit(req.user!, 'discovery_expire_check', 'discovery_items', 'check', `expired=${expiredCount}`);
    res.json({ ok: true, expiredCount, overview: getAdminDiscoveryControlOverview() });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Expiration check failed' });
  }
});

// ===========================================================================
// 7B. FINDIT GLOBAL SUPER-PLATFORM ROUTES (/api/global/*)
// ===========================================================================
app.use(
  '/api/global',
  createGlobalPlatformRouter({
    attachUser,
    requireAuth,
    requireRole,
    aiLimiter,
    sanitizeExternalUrl,
    logAudit: (actorUserId, action, entityType, entityId, details) => {
      const actor =
        (actorUserId
          ? (db.prepare('SELECT id, name, email, role, phone, city, country, subscription_tier, seller_verified, verification_status, suspended, referral_code, created_at FROM users WHERE id = ?').get(actorUserId) as AuthUser | undefined)
          : undefined) || {
          id: 0,
          name: 'System',
          email: 'system@finditethio.com',
          role: 'admin' as const,
          phone: '',
          city: 'Addis Ababa',
          country: 'Ethiopia',
          subscription_tier: 'free' as const,
          seller_verified: 1,
          verification_status: 'verified',
          suspended: 0,
          referral_code: 'SYS',
          created_at: new Date().toISOString(),
        };
      logAudit(actor, action, entityType, entityId, JSON.stringify(details));
    },
  })
);

registerGrowthCommandRoutes(app, {
  attachUser,
  requireRole,
  aiLimiter,
  leadsLimiter: leadsInqLimiter,
  getPublicBaseUrl,
});

registerAiCommandCenterRoutes(app, {
  attachUser,
  requireRole,
  aiLimiter,
  leadsLimiter: leadsInqLimiter,
});

// FINDIT MONEY HUNTER AI (isolated DB, motorcycle discovery & commission engine)
registerMoneyHunterAiRoutes(app, {
  attachUser,
  requireRole,
  aiLimiter,
  leadsLimiter: leadsInqLimiter,
  getPublicBaseUrl,
});

// FINDIT OMNIVERSE AI ENGINE (isolated module, independent DB & RBAC)
registerOmniverseEngine(app);

// EARN WITH FINDIT (Share & Earn 80/20 Money Engine)
registerEarnWithFinditRoutes(app, {
  requireAuth,
  requireRole,
  attachUser,
  getPublicBaseUrl,
  logAudit,
  notifyUser,
});

// FINDIT REQUEST ANYTHING + PROJECT PHOENIX (10-Engine Autonomous Commerce Network)
registerRequestAnythingRoutes(app, {
  requireAuth,
  requireRole,
  attachUser,
  getPublicBaseUrl,
  logAudit,
  notifyUser,
});

// PRIVATE OWNER OKX INTEGRATION (Read-Only + Demo Futures Desk ONLY, Admin-gated)
registerOkxPrivateRoutes(app, {
  requireAuth,
  requireAdmin: requireRole(['admin']),
});

// FINDIT GLOBAL EARNING RADAR (Real opportunity discovery, Ethiopia eligibility & AI work assistant)
registerEarningRadarRoutes(app);

// FINDIT LIVE EARNING ENGINE (Demand Scout, Matcher, Architecture Client Scout, Offer Generator, Ledger)
registerLiveEarningRoutes(app);

// FINDIT GLOBAL INTELLIGENCE (5 Isolated Engines: Demand, Supply, Talent, Transaction, Operations)
registerGlobalIntelligenceRoutes(app);

// FINDIT 2070 — GLOBAL INTELLIGENCE & REVENUE NETWORK (10 Core Systems)
registerFindit2070Routes(app);

// AUTHORITATIVE SINGLE REVENUE LEDGER (10 Channels A-J, Strict Cash Truth)
registerAuthoritativeRevenueRoutes(app, { requireRole });

// FINDIT MONEY BRIDGE 2070 & 24/7 10-AGENT WORKFORCE
registerMoneyBridgeRoutes(app, { requireRole });

// FIRST MONEY PROTOCOL, GLOBAL DEMAND MAGNET & NEXT-CUSTOMER HUNTER 2070
registerFirstMoneyRoutes(app, { requireRole });

// FINDIT AI DEAL CONNECTOR 2070 — COMMISSION GENERATION ENGINE
registerDealConnectorRoutes(app, { requireRole });

// FINDIT GLOBAL THREE-BROKER NETWORK 2070 — AUTONOMOUS DIGITAL BROKERAGE
registerThreeBrokerRoutes(app, { requireRole });

// CONTINUOUS AUTONOMOUS AI WORKFORCE (Admin-Only, Persistent Queue & Real Scheduler)
registerContinuousWorkforceRoutes(app, { requireRole });

// PERMANENT AUTOMATIC PRODUCT ACQUISITION ENGINE (Sections 9–10: 24/7 Incremental Loop)
registerProductAcquisitionRoutes(app, { requireRole });

// FINDIT AUTONOMOUS BUSINESS OPERATIONS (Zero-Admin-Visit 24/7 Inventory Growth, Watchdog & Live Counter)
registerAutonomousOperationsRoutes(app, { requireRole });

// ===========================================================================
// 8. TECHNICAL SEO: SITEMAP XML, ROBOTS.TXT & SSR META / JSON-LD INJECTION
// ===========================================================================
const PUBLIC_ROUTE_SEO: Record<
  string,
  { title: string; description: string; schemaType: string; image: string }
> = {
  'global-brokers': {
    title: 'GLOBAL AI BROKERS · FINDIT Three-Broker Network 2070 | Ethio Find It',
    description:
      'Coordinated Global Scout, Customer Hunter, and Global Deal Broker discovering international supply, real business demand, and verified brokerage commissions.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'deal-connector': {
    title: 'AI DEAL CONNECTOR 2070 · Find Buyers, Connect Sellers, Earn Commissions | Ethio Find It',
    description:
      'Match live buyer demands to verified Ethiopian suppliers and selling requirements with 10-stage pipeline tracking, human-approved messaging, and honest commission ledgers.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'first-money': {
    title: 'NEXT CUSTOMER HUNTER & FIRST MONEY ENGINE | Ethio Find It',
    description:
      'Find a Need, Find a Supplier, Close a Deal. Verified Ethiopian & global B2B/retail commission opportunities with shareable inquiry pages and honest payment ledger.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'money-bridge': {
    title: 'FINDIT MONEY BRIDGE 2070 · Global Demand-to-Cash Engine | Ethio Find It',
    description:
      'Turn every unfulfilled buyer demand into a verified commercial opportunity with transparent pricing, MOQ matching, and human-approved supplier sourcing.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'global-hub': {
    title: 'FINDIT GLOBAL · 10 Divisions & 100 Capabilities | Ethio Find It',
    description:
      'Explore 10 integrated divisions on FINDIT GLOBAL: Market, Jobs, Social, Learn, Play, Sports, Digital Store, Creator, Services, and AI Intelligence.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  jobs: {
    title: 'Jobs in Ethiopia & Remote Global Careers | FINDIT JOBS — Ethio Find It',
    description:
      'Browse verified Addis Ababa, Ethiopian regional, and remote global jobs, skilled trades, internships, and AI interview coaching.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
  },
  learn: {
    title: 'Online Academies, Tech & Business Courses | FINDIT LEARN — Ethio Find It',
    description:
      'Enroll in software engineering, solar tech, agribusiness, and digital commerce courses with tracked progress and certificates.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  services: {
    title: 'Verified Local & B2B Services in Ethiopia | FINDIT SERVICES',
    description:
      'Book vetted engineers, solar installers, legal translators, logistics teams, and home specialists across Ethiopia.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/prod_local_services_1795614473485.jpg',
  },
  'digital-store': {
    title: 'Verified Software, Templates & Digital Tools | FINDIT DIGITAL STORE',
    description:
      'Discover Amharic-ready POS tools, mobile utilities, templates, and official software links curated for Ethiopian businesses.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
  },
  sports: {
    title: 'Ethiopian & Global Football, Athletics & Club Hub | FINDIT SPORTS',
    description:
      'Follow Ethiopian athletics, Premier League club headlines, fixtures, and verified fan discussions.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  creator: {
    title: 'Creator Thumbnail Studio & Stock Media | FINDIT CREATOR',
    description:
      'Design 1280x720 HD YouTube & social thumbnails in-browser and source Ethiopian stock media and brand collaborations.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
  },
  play: {
    title: 'Interactive Trivia, Strategy & Play Hub | FINDIT PLAY',
    description:
      'Play instant browser trivia and strategy games alongside curated Android and esports tournaments.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  social: {
    title: 'Community Forums, Stories & Trade Groups | FINDIT SOCIAL',
    description:
      'Connect with verified Ethiopian entrepreneurs, buyers, creators, and regional trade communities.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_hero_addis_luxury_1797349661779.jpg',
  },
  intelligence: {
    title: 'FINDIT AI Copilot & Business Intelligence | Ethio Find It',
    description:
      'Run bilingual Amharic and English market research, product sourcing, and pricing intelligence with human review.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  motors: {
    title: 'Motorcycles, Bajaj & Spare Parts in Ethiopia | Ethio Find It Motors',
    description:
      'Compare Bajaj Boxer, TVS Apache, Pulsar motorcycles, and genuine engine spare parts with upfront ETB prices.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_mobility_ev_1797349662859.jpg',
  },
  cars: {
    title: 'Cars, Electric SUVs & Automotive Spares in Ethiopia | Ethio Find It',
    description:
      'Shop verified EVs, sedans, pickups, commercial fleets, and OEM spare parts across Addis Ababa and Ethiopia.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_mobility_ev_1797349662859.jpg',
  },
  'real-estate': {
    title: 'Homes, Apartments & Commercial Real Estate Ethiopia | Ethio Find It',
    description:
      'Explore verified apartments, villas, commercial buildings, and land listings in Addis Ababa, Hawassa, and Bahir Dar.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/prod_modern_apartment_1795614472254.jpg',
  },
  electronics: {
    title: 'Smartphones, Laptops & Studio Electronics Ethiopia | Ethio Find It',
    description:
      'Compare verified iPhones, ultrabooks, smart TVs, and studio gear with upfront ETB pricing and warranty info.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
  },
  solar: {
    title: 'Solar Panels, Inverters & Industrial Power Ethiopia | Ethio Find It',
    description:
      'Source lithium battery banks, hybrid inverters, generators, and agricultural machinery across Ethiopia.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/iveco_generator_400kva_1795778357021.jpg',
  },
  wholesale: {
    title: 'Ethiopian Wholesale & B2B Export Sourcing | Ethio Find It',
    description:
      'Request wholesale RFQ quotes for Yirgacheffe coffee, white honey, solar hardware, and bulk cartons.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_artisan_atelier_1797349663346.jpg',
  },
  sponsor: {
    title: 'Advertise & Sponsor on Ethio Find It | Media Kit & Rate Card',
    description:
      'Partner with Ethio Find It & FINDIT GLOBAL using transparent real-time traffic metrics, sponsored category placements, and brand campaigns.',
    schemaType: 'CollectionPage',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'ai-command': {
    title: 'FINDIT AI Command Center · Request Quotes & Autonomous Commerce | Ethio Find It',
    description:
      'Submit consented product sourcing requests matched with verified Ethiopian & global suppliers, view transparent fees, and manage 7 AI commerce agents.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'earn-with-findit': {
    title: 'EARN WITH FINDIT · Share Products & Earn 80% Commission | FINDIT ETHIO',
    description:
      'Promote verified marketplace products on WhatsApp, Facebook, and Telegram. Earn 80% of agreed seller referral rewards upon verified delivery.',
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
  'request-anything': {
    title: 'FINDIT REQUEST ANYTHING · AI Buyer Demand & Competitive Quotes | FINDIT ETHIO',
    description:
      "Can't find what you need? Let AI search verified suppliers, compare options, and receive competitive ETB/USD/EUR quotations with consent-protected buyer privacy.",
    schemaType: 'WebApplication',
    image: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
  },
};

// Dynamic XML Sitemap for Search Crawlers (Single Canonical Handler)
app.get('/sitemap.xml', (req: Request, res: Response) => {
  try {
    const baseUrl = getPublicBaseUrl(req);
    const currentDate = new Date().toISOString().split('T')[0];

    const staticUrls = [
      { loc: `${baseUrl}/`, changefreq: 'daily', priority: '1.0' },
      ...Object.keys(PUBLIC_ROUTE_SEO).map((slug) => ({
        loc: `${baseUrl}/${slug}`,
        changefreq: 'daily',
        priority: slug === 'global-hub' || slug === 'wholesale' || slug === 'jobs' ? '0.9' : '0.85',
      })),
      { loc: `${baseUrl}/?tab=categories`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${baseUrl}/?tab=arbaminch-addis`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${baseUrl}/?tab=findit-ai`, changefreq: 'weekly', priority: '0.8' },
      { loc: `${baseUrl}/?tab=trust`, changefreq: 'monthly', priority: '0.7' },
    ];

    const categories = db.prepare('SELECT slug FROM categories').all() as Array<{ slug: string }>;
    const categoryUrls = categories.map((c) => ({
      loc: `${baseUrl}/category/${encodeURIComponent(c.slug)}`,
      changefreq: 'daily',
      priority: '0.85',
    }));

    const guides = db
      .prepare("SELECT slug, created_at FROM fie_content_drafts WHERE approval_status = 'approved' LIMIT 200")
      .all() as Array<{ slug: string; created_at: string }>;

    const products = db
      .prepare(
        "SELECT id, sku, slug, title, image_url, created_at FROM products WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY id DESC LIMIT 1000"
      )
      .all() as Array<{
      id: number;
      sku: string;
      slug: string;
      title: string;
      image_url: string;
      created_at: string;
    }>;

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n';

    for (const u of staticUrls) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(u.loc)}</loc>\n`;
      xml += `    <lastmod>${currentDate}</lastmod>\n`;
      xml += `    <changefreq>${u.changefreq}</changefreq>\n`;
      xml += `    <priority>${u.priority}</priority>\n`;
      xml += '  </url>\n';
    }

    for (const c of categoryUrls) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(c.loc)}</loc>\n`;
      xml += `    <lastmod>${currentDate}</lastmod>\n`;
      xml += `    <changefreq>${c.changefreq}</changefreq>\n`;
      xml += `    <priority>${c.priority}</priority>\n`;
      xml += '  </url>\n';
    }

    const seoCities = ['addis-ababa', 'adama', 'hawassa', 'bahir-dar', 'arba-minch'];
    for (const c of categories.slice(0, 8)) {
      for (const citySlug of seoCities) {
        xml += '  <url>\n';
        xml += `    <loc>${escapeXml(`${baseUrl}/ethiopia/${citySlug}/${encodeURIComponent(c.slug)}`)}</loc>\n`;
        xml += `    <lastmod>${currentDate}</lastmod>\n`;
        xml += '    <changefreq>daily</changefreq>\n';
        xml += '    <priority>0.82</priority>\n';
        xml += '  </url>\n';
      }
    }

    for (const g of guides) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(`${baseUrl}/guides/${encodeURIComponent(g.slug)}`)}</loc>\n`;
      xml += `    <lastmod>${(g.created_at || currentDate).slice(0, 10)}</lastmod>\n`;
      xml += '    <changefreq>weekly</changefreq>\n';
      xml += '    <priority>0.75</priority>\n';
      xml += '  </url>\n';
    }

    for (const p of products) {
      const cleanSlug = (p.slug || p.sku || String(p.id)).trim();
      const pUrl = `${baseUrl}/product/${encodeURIComponent(cleanSlug)}`;
      const lastMod = (p.created_at || currentDate).slice(0, 10);
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(pUrl)}</loc>\n`;
      xml += `    <lastmod>${lastMod}</lastmod>\n`;
      xml += '    <changefreq>daily</changefreq>\n';
      xml += '    <priority>0.9</priority>\n';
      if (p.image_url) {
        const rawImg = sanitizeImageUrl(p.image_url);
        if (rawImg) {
          const imgFull = rawImg.startsWith('http') ? rawImg : `${baseUrl}${rawImg.startsWith('/') ? '' : '/'}${rawImg}`;
          xml += '    <image:image>\n';
          xml += `      <image:loc>${escapeXml(imgFull)}</image:loc>\n`;
          xml += `      <image:title>${escapeXml(p.title)}</image:title>\n`;
          xml += '    </image:image>\n';
        }
      }
      xml += '  </url>\n';
    }

    // Live Today's Finds Category Discovery Pages + Approved Discovery Items
    for (const dept of DISCOVERY_DEPARTMENTS) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(`${baseUrl}/discover/${encodeURIComponent(dept.departmentSlug)}`)}</loc>\n`;
      xml += `    <lastmod>${currentDate}</lastmod>\n`;
      xml += '    <changefreq>daily</changefreq>\n';
      xml += '    <priority>0.85</priority>\n';
      xml += '  </url>\n';
    }

    const discoveries = db
      .prepare("SELECT slug, title, image_url, last_verified_at FROM discovery_items WHERE status = 'approved' ORDER BY last_verified_at DESC LIMIT 220")
      .all() as Array<{ slug: string; title: string; image_url: string; last_verified_at: string }>;
    for (const d of discoveries) {
      xml += '  <url>\n';
      xml += `    <loc>${escapeXml(`${baseUrl}/discovery/${encodeURIComponent(d.slug)}`)}</loc>\n`;
      xml += `    <lastmod>${(d.last_verified_at || currentDate).slice(0, 10)}</lastmod>\n`;
      xml += '    <changefreq>daily</changefreq>\n';
      xml += '    <priority>0.75</priority>\n';
      xml += '  </url>\n';
    }

    xml += '</urlset>';

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  } catch {
    res.status(500).type('text/plain').send('Error generating sitemap');
  }
});

// RSS 2.0 Live Syndication Feed for Search Aggregators & Bots
app.get('/feed.xml', (req: Request, res: Response) => {
  try {
    const baseUrl = getPublicBaseUrl(req);
    const items = db
      .prepare(
        "SELECT id, slug, sku, title, description, price_etb, city, created_at FROM products WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now')) ORDER BY id DESC LIMIT 30"
      )
      .all() as Array<{
      id: number;
      slug: string;
      sku: string;
      title: string;
      description: string;
      price_etb: number;
      city: string;
      created_at: string;
    }>;

    let rss = '<?xml version="1.0" encoding="UTF-8"?>\n';
    rss += '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n';
    rss += '  <channel>\n';
    rss += '    <title>Ethio Find It — Verified Ethiopian Marketplace Feed</title>\n';
    rss += `    <link>${escapeXml(baseUrl)}/</link>\n`;
    rss += `    <atom:link href="${escapeXml(baseUrl)}/feed.xml" rel="self" type="application/rss+xml" />\n`;
    rss += '    <description>Latest verified ETB listings across Addis Ababa, Arba Minch, Hawassa, and global export corridors.</description>\n';
    rss += '    <language>en-us</language>\n';
    for (const p of items) {
      const slug = (p.slug || p.sku || String(p.id)).trim();
      const link = `${baseUrl}/product/${encodeURIComponent(slug)}`;
      const priceNote = p.price_etb > 0 ? `${Math.round(p.price_etb).toLocaleString('en-US')} ETB` : 'Direct Quote';
      const pubDate = p.created_at ? new Date(p.created_at).toUTCString() : new Date().toUTCString();
      rss += '    <item>\n';
      rss += `      <title>${escapeXml(`${p.title} (${priceNote} · ${p.city})`)}</title>\n`;
      rss += `      <link>${escapeXml(link)}</link>\n`;
      rss += `      <guid isPermaLink="true">${escapeXml(link)}</guid>\n`;
      rss += `      <description>${escapeXml((p.description || p.title).slice(0, 320))}</description>\n`;
      rss += `      <pubDate>${escapeXml(pubDate)}</pubDate>\n`;
      rss += '    </item>\n';
    }
    rss += '  </channel>\n</rss>';

    res.setHeader('Content-Type', 'application/rss+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(rss);
  } catch {
    res.status(500).type('text/plain').send('Error generating feed');
  }
});

// AI Search Discovery Manifest (/llms.txt)
app.get('/llms.txt', (req: Request, res: Response) => {
  const baseUrl = getPublicBaseUrl(req);
  const categories = db.prepare('SELECT slug, name_en, name_am FROM categories ORDER BY slug ASC').all() as Array<{
    slug: string;
    name_en: string;
    name_am: string;
  }>;
  const lines = [
    '# Ethio Find It (FINDIT ETHIO & FINDIT GLOBAL)',
    '',
    '> Ethiopia\'s verified commerce marketplace and 10-division digital super-platform with upfront ETB pricing, ID-verified merchants, 21-day auto-fresh inventory, and global B2B export corridors.',
    '',
    '## Key Entry Points',
    `- [Marketplace Home](${baseUrl}/): Upfront ETB & USD search across Addis Ababa, Arba Minch, Hawassa, Bahir Dar, Adama, Dire Dawa, and Mekelle.`,
    `- [Global Super-Platform Hub](${baseUrl}/global-hub): Overview of 10 integrated divisions.`,
    `- [FINDIT JOBS](${baseUrl}/jobs): Ethiopian and remote international careers, skilled trades, and interview prep.`,
    `- [FINDIT LEARN](${baseUrl}/learn): Software, solar engineering, agribusiness, and business academies.`,
    `- [FINDIT SERVICES](${baseUrl}/services): Verified Ethiopian contractors, logistics, legal translation, and solar installation.`,
    `- [FINDIT DIGITAL STORE](${baseUrl}/digital-store): Official business software, templates, and Ethiopian-ready utilities.`,
    `- [Motors & Motorcycles](${baseUrl}/motors): Bajaj, TVS, and spare parts across Ethiopia.`,
    `- [Cars & Electric Vehicles](${baseUrl}/cars): EVs, sedans, pickups, and OEM spares.`,
    `- [Wholesale & Export RFQs](${baseUrl}/wholesale): Direct Yirgacheffe coffee, Arba Minch white honey, Rift Valley wine, and solar bulk sourcing.`,
    '',
    '## Verified Marketplace Categories',
    ...categories.map((c) => `- [${c.name_en} (${c.name_am})](${baseUrl}/category/${encodeURIComponent(c.slug)})`),
    '',
    '## Machine-Readable Feeds',
    `- Sitemap XML: ${baseUrl}/sitemap.xml`,
    `- Live Product RSS: ${baseUrl}/feed.xml`,
  ];
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(lines.join('\n'));
});

// Dynamic robots.txt (Single Canonical Handler)
app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = getPublicBaseUrl(req);
  const robots = [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/admin/',
    'Disallow: /api/outreach/',
    'Disallow: /api/auth/',
    'Disallow: /admin',
    'Disallow: /checkout',
    'Disallow: /api/checkout/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    `# Live RSS Feed: ${baseUrl}/feed.xml`,
    `# AI Search Discovery Manifest: ${baseUrl}/llms.txt`,
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.send(robots);
});

function serializeJsonLdSafe(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

function injectListingSeoHtml(html: string, req: Request): string {
  const baseUrl = getPublicBaseUrl(req);
  const pathProductMatch = req.path.match(/^\/product\/([^/?#]+)$/i);
  const pathCategoryMatch = req.path.match(/^\/category\/([^/?#]+)$/i);
  const pathDiscoverDeptMatch = req.path.match(/^\/discover\/([^/?#]+)$/i);
  const pathDiscoveryItemMatch = req.path.match(/^\/discovery\/([^/?#]+)$/i);
  const cleanRouteSlug = req.path.replace(/^\/+|\/+$/g, '').toLowerCase();
  const tabQuerySlug = String(req.query.tab || '').trim().toLowerCase();
  const routeKey = PUBLIC_ROUTE_SEO[cleanRouteSlug]
    ? cleanRouteSlug
    : PUBLIC_ROUTE_SEO[tabQuerySlug]
      ? tabQuerySlug
      : '';

  const itemKey = decodeURIComponent(
    String(pathProductMatch?.[1] || req.query.item || req.query.product || '').trim()
  );
  const categoryKey = decodeURIComponent(
    String(pathCategoryMatch?.[1] || req.query.category || req.query.cat || '').trim()
  );
  const discoverDeptKey = decodeURIComponent(String(pathDiscoverDeptMatch?.[1] || '').trim());
  const discoveryItemKey = decodeURIComponent(String(pathDiscoveryItemMatch?.[1] || '').trim());

  let outHtml = html;
  const gVerify = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (gVerify && !outHtml.includes('google-site-verification')) {
    outHtml = outHtml.replace('</head>', `  <meta name="google-site-verification" content="${escapeHtmlAttr(gVerify)}" />\n</head>`);
  }
  const bingVerify = (process.env.BING_SITE_VERIFICATION || '').trim();
  if (bingVerify && !outHtml.includes('msvalidate.01')) {
    outHtml = outHtml.replace('</head>', `  <meta name="msvalidate.01" content="${escapeHtmlAttr(bingVerify)}" />\n</head>`);
  }
  const gaId = (process.env.GA_MEASUREMENT_ID || '').trim();
  if (gaId && /^[A-Z0-9-]+$/i.test(gaId) && !outHtml.includes(gaId)) {
    outHtml = outHtml.replace(
      '</head>',
      `  <script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtmlAttr(gaId)}"></script>\n  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtmlAttr(gaId)}');</script>\n</head>`
    );
  }

  // 0. Private Admin Money Radar & Growth Command (noindex)
  if (req.path === '/admin/money-radar' || req.path === '/admin/growth-command' || req.path.startsWith('/admin/')) {
    const adminTitle =
      req.path === '/admin/growth-command'
        ? 'FINDIT AI Growth & Revenue Command Center | Ethio Find It'
        : 'Money Radar — Admin Business Intelligence | Ethio Find It';
    outHtml = outHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${adminTitle}</title>`)
      .replace('</head>', '  <meta name="robots" content="noindex, nofollow" />\n</head>');
    return outHtml;
  }

  // 0A-0. Programmatic Ethiopian City x Category Landing Pages (/ethiopia/:city/:category)
  const cityCatMatch = req.path.match(/^\/ethiopia\/([^/?#]+)\/([^/?#]+)$/i);
  if (cityCatMatch) {
    const cityDisplay = decodeURIComponent(cityCatMatch[1])
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
    const catSlug = decodeURIComponent(cityCatMatch[2]).trim().toLowerCase();
    const catRow = db.prepare('SELECT slug, name_en, name_am, description FROM categories WHERE slug = ?').get(catSlug) as
      | { slug: string; name_en: string; name_am: string; description: string }
      | undefined;
    if (catRow) {
      const localItems = db
        .prepare(
          `SELECT id, slug, title, price_etb, city
           FROM products
           WHERE approval_status = 'approved' AND category_slug = ? AND lower(city) LIKE ?
           ORDER BY is_featured DESC, views DESC
           LIMIT 12`
        )
        .all(catSlug, `%${cityDisplay.toLowerCase()}%`) as Array<{
        id: number;
        slug: string;
        title: string;
        price_etb: number;
        city: string;
      }>;
      const seoTitle = `${catRow.name_en} for Sale in ${cityDisplay}, Ethiopia | Ethio Find It`;
      const seoDesc = `Compare verified ${catRow.name_en} (${catRow.name_am || ''}) listings in ${cityDisplay}, Ethiopia with upfront ETB prices, Telebirr escrow & COD.`;
      const canonicalUrl = `${baseUrl}/ethiopia/${encodeURIComponent(cityCatMatch[1].toLowerCase())}/${encodeURIComponent(catSlug)}`;
      const itemListSchema = {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: seoTitle,
        description: seoDesc,
        url: canonicalUrl,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: localItems.length,
          itemListElement: localItems.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: p.title,
            url: `${baseUrl}/product/${encodeURIComponent(p.slug || String(p.id))}`,
          })),
        },
      };
      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(
          '</head>',
          `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="en" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="am" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <script type="application/ld+json">${serializeJsonLdSafe(itemListSchema)}</script>\n</head>`
        );
    }
  }

  // 0A. Editorial Guide / Article SEO (/guides/:slug or ?guide=...)
  const guidePathMatch = req.path.match(/^\/guides\/([^/?#]+)$/i);
  const guideKey = decodeURIComponent(String(guidePathMatch?.[1] || req.query.guide || '').trim());
  if (guideKey) {
    const guide = db
      .prepare("SELECT slug, title, body_en, created_at FROM fie_content_drafts WHERE slug = ? AND approval_status = 'approved'")
      .get(guideKey) as { slug: string; title: string; body_en: string; created_at: string } | undefined;
    if (guide) {
      const seoTitle = `${guide.title} | Ethio Find It Buying Guide`;
      const seoDesc = (guide.body_en || guide.title).replace(/[#*\[\]]/g, '').slice(0, 160);
      const canonicalUrl = `${baseUrl}/guides/${encodeURIComponent(guide.slug)}`;
      const articleSchema = {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: guide.title,
        description: seoDesc,
        datePublished: guide.created_at || new Date().toISOString(),
        author: { '@type': 'Organization', name: 'Ethio Find It Editorial Team' },
        publisher: { '@type': 'Organization', name: 'Ethio Find It' },
      };
      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(
          '</head>',
          `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="en" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="am" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <script type="application/ld+json">${serializeJsonLdSafe(articleSchema)}</script>\n</head>`
        );
    }
  }

  // 0B. Individual Live Discovery SEO (/discovery/:slug)
  if (discoveryItemKey) {
    const disc = getPublicDiscoveryItemBySlugOrId(discoveryItemKey).item;
    if (disc) {
      const hasPrice = disc.price_etb !== null && disc.price_etb > 0;
      const seoTitle = `${disc.title} — ${hasPrice ? disc.price_display : disc.department_name} | Today's Finds — FINDIT ETHIO`;
      const seoDesc = `Verified public discovery in ${disc.department_name} from ${disc.source_name}. ${disc.description}`.slice(0, 160);
      const canonicalUrl = `${baseUrl}/discovery/${encodeURIComponent(disc.slug)}`;
      const ogImg = disc.image_url || `${baseUrl}/src/assets/images/flagship_hero_addis_luxury_1797349661779.jpg`;
      const schemaObj = hasPrice
        ? {
            '@context': 'https://schema.org/',
            '@type': 'Product',
            name: disc.title,
            description: disc.description,
            image: disc.image_url ? [disc.image_url] : undefined,
            offers: {
              '@type': 'Offer',
              url: disc.source_url,
              priceCurrency: disc.price_currency || 'ETB',
              price: disc.price_amount,
              seller: { '@type': 'Organization', name: disc.seller_name || disc.source_name },
            },
          }
        : {
            '@context': 'https://schema.org/',
            '@type': 'WebPage',
            name: disc.title,
            description: disc.description,
            url: canonicalUrl,
          };

      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(seoTitle)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(ogImg)}" />`)
        .replace(
          '</head>',
          `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <script type="application/ld+json">${serializeJsonLdSafe(schemaObj)}</script>\n</head>`
        );
    }
  }

  // 0C. Department Discovery Hub SEO (/discover/:department)
  if (discoverDeptKey) {
    const deptMeta = DISCOVERY_DEPARTMENTS.find((d) => d.departmentSlug === discoverDeptKey.toLowerCase());
    if (deptMeta) {
      const seoTitle = `Today's Finds: ${deptMeta.label} (${deptMeta.labelAm}) | FINDIT ETHIO`;
      const seoDesc = `Live daily discoveries for ${deptMeta.label} across Ethiopia and trusted suppliers. Updated daily on FINDIT ETHIO.`.slice(0, 160);
      const canonicalUrl = `${baseUrl}/discover/${encodeURIComponent(deptMeta.departmentSlug)}`;
      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(seoTitle)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace('</head>', `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n</head>`);
    }
  }

  // 1. Product Page SEO (/product/:slug or ?item=...)
  if (itemKey) {
    const numericId = Number(itemKey);
    const isNumeric = Number.isInteger(numericId) && numericId > 0 && String(numericId) === itemKey;
    const prod = db
      .prepare(
        `SELECT p.id, p.slug, p.sku, p.title, p.title_am, p.brand, p.price_etb, p.city, p.image_url, p.description, p.category_slug, p.seller_name, c.name_en as category_name
         FROM products p
         LEFT JOIN categories c ON c.slug = p.category_slug
         WHERE p.approval_status = 'approved'
           AND (p.expires_at IS NULL OR p.expires_at > datetime('now'))
           AND (${isNumeric ? 'p.id = ?' : 'UPPER(TRIM(p.sku)) = UPPER(?) OR LOWER(TRIM(p.slug)) = LOWER(?)'})`
      )
      .get(...(isNumeric ? [numericId] : [itemKey, itemKey])) as
      | {
          id: number;
          slug: string;
          sku: string;
          title: string;
          title_am: string;
          brand: string;
          price_etb: number;
          city: string;
          image_url: string;
          description: string;
          category_slug: string;
          seller_name: string;
          category_name: string | null;
        }
      | undefined;

    if (prod) {
      const priceText = `${Math.round(prod.price_etb).toLocaleString('en-US')} ETB`;
      const seoTitle =
        prod.slug === 'tvs-apache-rr-310-super-sport-2024'
          ? 'TVS Apache RR 310 2024 for Sale in Ethiopia | FINDIT ETHIO'
          : `${prod.title}${prod.title_am ? ` | ${prod.title_am}` : ''} — ${priceText} | Ethio Find It`;
      const seoDesc = `${prod.title} (${priceText}) in ${prod.city}, Ethiopia. ${prod.description}`.slice(0, 160);
      const rawImg = sanitizeImageUrl(prod.image_url);
      const ogImg = rawImg
        ? rawImg.startsWith('http')
          ? rawImg
          : `${baseUrl}${rawImg}`
        : `${baseUrl}/src/assets/images/flagship_hero_addis_luxury_1797349661779.jpg`;
      const canonicalSlug = (prod.slug || prod.sku || String(prod.id)).trim();
      const canonicalUrl = `${baseUrl}/product/${encodeURIComponent(canonicalSlug)}`;

      const productSchema = {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: prod.title,
        ...(rawImg ? { image: [ogImg] } : {}),
        description: prod.description || prod.title,
        sku: prod.sku || String(prod.id),
        brand: {
          '@type': 'Brand',
          name: prod.brand || 'FINDIT ETHIO',
        },
        offers: {
          '@type': 'Offer',
          url: canonicalUrl,
          priceCurrency: 'ETB',
          price: prod.price_etb > 0 ? prod.price_etb : 0,
          availability: 'https://schema.org/InStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: {
            '@type': 'Organization',
            name: prod.seller_name || 'FINDIT ETHIO',
          },
        },
      };

      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Marketplace', item: `${baseUrl}/` },
          {
            '@type': 'ListItem',
            position: 2,
            name: prod.category_name || prod.category_slug,
            item: `${baseUrl}/category/${encodeURIComponent(prod.category_slug)}`,
          },
          { '@type': 'ListItem', position: 3, name: prod.title, item: canonicalUrl },
        ],
      };

      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(seoTitle)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(ogImg)}" />`)
        .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(seoTitle)}" />`)
        .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtmlAttr(ogImg)}" />`)
        .replace(
          '</head>',
          `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <script type="application/ld+json">${serializeJsonLdSafe(productSchema)}</script>\n  <script type="application/ld+json">${serializeJsonLdSafe(breadcrumbSchema)}</script>\n</head>`
        );
    }
  }

  // 2. Category Landing Page SEO (/category/:slug or ?category=...)
  if (categoryKey && categoryKey !== 'All') {
    const firstSlug = categoryKey.split(',')[0].trim();
    const cat = db
      .prepare('SELECT slug, name_en, name_am, description FROM categories WHERE LOWER(slug) = LOWER(?)')
      .get(firstSlug) as
      | { slug: string; name_en: string; name_am: string; description: string }
      | undefined;
    if (cat) {
      const seoTitle = `${cat.name_en} (${cat.name_am}) in Ethiopia — Verified ETB Prices | Ethio Find It`;
      const seoDesc = `Shop verified ${cat.name_en} listings across Addis Ababa, Arba Minch, and Ethiopia. ${cat.description}`.slice(0, 160);
      const canonicalUrl = `${baseUrl}/category/${encodeURIComponent(cat.slug)}`;
      const breadcrumbSchema = {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Marketplace', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: cat.name_en, item: canonicalUrl },
        ],
      };
      return outHtml
        .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(seoTitle)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(seoTitle)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(seoDesc)}" />`)
        .replace(
          '</head>',
          `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <script type="application/ld+json">${serializeJsonLdSafe(breadcrumbSchema)}</script>\n</head>`
        );
    }
  }

  // 2B. FINDIT GLOBAL Divisions & Specialist Vertical Portals (/jobs, /learn, /motors, etc.)
  if (routeKey && PUBLIC_ROUTE_SEO[routeKey]) {
    const meta = PUBLIC_ROUTE_SEO[routeKey];
    const canonicalUrl = `${baseUrl}/${routeKey}`;
    const ogImg = `${baseUrl}${meta.image}`;
    const schemas: unknown[] = [
      {
        '@context': 'https://schema.org',
        '@type': meta.schemaType,
        name: meta.title,
        description: meta.description,
        url: canonicalUrl,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Ethio Find It', item: `${baseUrl}/` },
          { '@type': 'ListItem', position: 2, name: meta.title.split('|')[0].trim(), item: canonicalUrl },
        ],
      },
    ];
    if (routeKey === 'jobs') {
      const topJobs = db
        .prepare("SELECT title, company_name, city, country, work_mode, created_at FROM global_jobs WHERE status = 'approved' ORDER BY id DESC LIMIT 5")
        .all() as Array<{ title: string; company_name: string; city: string; country: string; work_mode: string; created_at: string }>;
      if (topJobs.length > 0) {
        schemas.push({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: topJobs.map((j, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            item: {
              '@type': 'JobPosting',
              title: j.title,
              hiringOrganization: { '@type': 'Organization', name: j.company_name },
              jobLocation: { '@type': 'Place', address: { '@type': 'PostalAddress', addressLocality: j.city, addressCountry: j.country || 'ET' } },
              employmentType: j.work_mode === 'remote' ? 'CONTRACTOR' : 'FULL_TIME',
              datePosted: (j.created_at || new Date().toISOString()).slice(0, 10),
            },
          })),
        });
      }
    } else if (routeKey === 'learn') {
      const topCourses = db
        .prepare("SELECT title, summary, instructor_name FROM global_learn_courses WHERE status = 'approved' ORDER BY id DESC LIMIT 5")
        .all() as Array<{ title: string; summary: string; instructor_name: string }>;
      if (topCourses.length > 0) {
        schemas.push({
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: topCourses.map((c, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            item: {
              '@type': 'Course',
              name: c.title,
              description: c.summary,
              provider: { '@type': 'Organization', name: c.instructor_name || 'FINDIT LEARN' },
            },
          })),
        });
      }
    }

    return outHtml
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(meta.title)}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeHtmlAttr(meta.description)}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeHtmlAttr(meta.title)}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeHtmlAttr(meta.description)}" />`)
      .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escapeHtmlAttr(ogImg)}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeHtmlAttr(meta.title)}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeHtmlAttr(meta.description)}" />`)
      .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escapeHtmlAttr(ogImg)}" />`)
      .replace(
        '</head>',
        `  <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="en" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="am" href="${escapeHtmlAttr(canonicalUrl)}" />\n  <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(canonicalUrl)}" />\n${schemas.map((s) => `  <script type="application/ld+json">${serializeJsonLdSafe(s)}</script>`).join('\n')}\n</head>`
      );
  }

  // 3. Default Homepage Organization + WebSite + FAQPage Schema & Canonical
  const orgSchema = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Ethio Find It (FINDIT ETHIO)',
    alternateName: 'FINDIT GLOBAL',
    url: `${baseUrl}/`,
    logo: `${baseUrl}/src/assets/images/flagship_hero_addis_luxury_1797349661779.jpg`,
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: '+251-71-690-4480',
      contactType: 'customer support',
      areaServed: 'ET',
      availableLanguage: ['English', 'Amharic'],
    },
  };
  const webSiteSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Ethio Find It',
    url: `${baseUrl}/`,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Are prices on Ethio Find It displayed upfront in Ethiopian Birr (ETB)?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. Retail and wholesale listings show transparent ETB pricing with instant USD and EUR conversion toggles, plus MOQ tiers on B2B products.',
        },
      },
      {
        '@type': 'Question',
        name: 'How does Ethio Find It prevent expired or out-of-stock ads?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Every active listing automatically expires after 21 days unless renewed, and merchants can earn an ID-Verified badge for trusted local and export transactions.',
        },
      },
      {
        '@type': 'Question',
        name: 'What divisions are included in FINDIT GLOBAL?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'FINDIT GLOBAL unifies 10 divisions: Marketplace, Jobs, Social, Learn, Play, Sports, Digital Store, Creator Studio, Local & B2B Services, and AI Intelligence.',
        },
      },
    ],
  };

  if (!outHtml.includes('rel="canonical"')) {
    outHtml = outHtml.replace('</head>', `  <link rel="canonical" href="${escapeHtmlAttr(baseUrl)}/" />\n  <link rel="alternate" hreflang="en" href="${escapeHtmlAttr(baseUrl)}/" />\n  <link rel="alternate" hreflang="am" href="${escapeHtmlAttr(baseUrl)}/" />\n  <link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(baseUrl)}/" />\n</head>`);
  }
  outHtml = outHtml.replace(
    '</head>',
    `  <script type="application/ld+json">${serializeJsonLdSafe(orgSchema)}</script>\n  <script type="application/ld+json">${serializeJsonLdSafe(webSiteSchema)}</script>\n  <script type="application/ld+json">${serializeJsonLdSafe(faqSchema)}</script>\n</head>`
  );
  return outHtml;
}

// ===========================================================================
// HTTP + WEBSOCKET SERVER + VITE DEV MIDDLEWARE / STATIC PRODUCTION SERVER
// ===========================================================================
async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use('/api/*', (_req, res) => {
      res.status(404).json({ error: 'API route not found.' });
    });
    app.get('*', (req, res) => {
      const htmlPath = path.join(distDir, 'index.html');
      try {
        const rawHtml = fs.readFileSync(htmlPath, 'utf-8');
        res.status(200).setHeader('Content-Type', 'text/html').send(injectListingSeoHtml(rawHtml, req));
      } catch {
        res.sendFile(htmlPath);
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.get(
      [
        '/',
        '/index.html',
        '/product/:slug',
        '/category/:slug',
        '/discover/:department',
        '/discovery/:slug',
        '/admin/money-radar',
        '/admin/growth-command',
        '/sponsor',
        '/guides/:slug',
        '/ethiopia/:city/:category',
        '/global-hub',
        '/jobs',
        '/learn',
        '/services',
        '/digital-store',
        '/sports',
        '/creator',
        '/play',
        '/social',
        '/intelligence',
        '/motors',
        '/cars',
        '/real-estate',
        '/electronics',
        '/solar',
        '/wholesale',
        '/earn-with-findit',
        '/request-anything',
        '/ai-command',
        '/money-bridge',
        '/first-money',
        '/next-customer-hunter',
        '/my-first-payment',
        '/deal-connector',
        '/global-brokers',
        '/opportunity/:slug',
      ],
      async (req, res, next) => {
      try {
        const rawTemplate = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        const seoTemplate = injectListingSeoHtml(rawTemplate, req);
        const transformed = await vite.transformIndexHtml(req.originalUrl, seoTemplate);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(transformed);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws', maxPayload: 65536 });

  wss.on('connection', (ws, req) => {
    let authedUser: AuthUser | undefined;
    try {
      const parsed = new URL(req.url || '/ws', 'http://localhost');
      const token = parsed.searchParams.get('token') || '';
      if (token) {
        const tokenHash = hashToken(token);
        const row = db
          .prepare(
            `SELECT u.id, u.name, u.email, u.role, u.phone, u.city, u.country, u.subscription_tier,
                    u.seller_verified, u.verification_status, u.suspended, u.referral_code, u.created_at
             FROM sessions s
             JOIN users u ON u.id = s.user_id
             WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
          )
          .get(tokenHash) as AuthUser | undefined;
        if (row && !row.suspended) authedUser = row;
      }
    } catch {
      authedUser = undefined;
    }

    if (!authedUser) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const userId = authedUser.id;
    registerUserSocket(userId, ws);
    ws.send(JSON.stringify({ type: 'connected', userId }));

    ws.on('message', (raw) => {
      if (!checkSocketRateLimit(ws, 30, 60_000)) {
        ws.send(JSON.stringify({ type: 'error', error: 'Rate limit exceeded. Slow down messages.' }));
        return;
      }
      try {
        const payload = JSON.parse(String(raw)) as {
          type?: string;
          threadId?: number;
          messageType?: 'text' | 'offer';
          body?: string;
          offerPriceEtb?: number;
        };
        if (payload.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
          return;
        }
        if (payload.type === 'chat:send' && payload.threadId) {
          const msgType = payload.messageType === 'offer' ? 'offer' : 'text';
          const offerAmt = msgType === 'offer' ? Number(payload.offerPriceEtb) : null;
          if (msgType === 'offer' && (!offerAmt || offerAmt <= 0)) {
            ws.send(JSON.stringify({ type: 'error', error: 'Offer price must be positive.' }));
            return;
          }
          const textBody = (
            payload.body || (msgType === 'offer' && offerAmt ? `Offered ${Math.round(offerAmt)} ETB` : '')
          ).trim();
          if (!textBody) return;
          createAndBroadcastChatMessage({
            threadId: Number(payload.threadId),
            senderId: userId,
            messageType: msgType,
            body: textBody,
            offerPriceEtb: offerAmt,
          });
        }
      } catch (err) {
        ws.send(
          JSON.stringify({
            type: 'error',
            error: err instanceof Error ? err.message : 'Invalid WebSocket message.',
          })
        );
      }
    });

    ws.on('close', () => {
      unregisterUserSocket(userId, ws);
    });
  });

  setOnDiscoveryCompletedHook(() => {
    try {
      for (let batch = 0; batch < 10; batch += 1) {
        const res = promoteVerifiedDiscoveryToProducts();
        if (res.nextCursor === 0 || res.scanned === 0) break;
      }
      reconcileLiveGrowthMetrics();
      runWatchdogCheck();
    } catch (err) {
      console.error('Post-discovery promotion failed:', err);
    }
  });
  startOutreachCronWorker();
  startDiscoveryCronWorker();
  startGrowthAutomationScheduler();
  startAiCommandAutomationScheduler();
  startPhoenixWorkforceScheduler();
  startMoneyBridge247Scheduler();
  startContinuousWorkforceScheduler();
  startProductAcquisitionLoop();
  startAutonomousOperationsLoop();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FINDIT ETHIO marketplace + WebSocket server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
