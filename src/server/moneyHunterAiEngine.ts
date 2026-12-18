import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createGeminiClient } from './aiEngine.ts';
import { fetchExternalProductMetadata } from './connectors.ts';
import { db as mainDb } from './db.ts';
import { openSafeDatabase } from './safeSqlite.ts';

export type MoneyHunterCondition = 'new' | 'used' | 'refurbished' | 'unknown';
export type MoneyHunterOfferStatus = 'discovered' | 'verified' | 'approved' | 'paused' | 'expired';
export type MoneyHunterPartnershipStatus =
  | 'discovered'
  | 'invitation_pending_approval'
  | 'approved_to_invite'
  | 'invited'
  | 'partner_agreed'
  | 'declined';
export type MoneyHunterBuyerStatus =
  | 'new'
  | 'matched'
  | 'intro_pending_approval'
  | 'connected'
  | 'sale_confirmed'
  | 'closed';
export type MoneyHunterCommissionStatus =
  | 'pending_sale_approval'
  | 'sale_confirmed'
  | 'commission_received'
  | 'cancelled';
export type MoneyHunterApprovalAction =
  | 'seller_invitation'
  | 'buyer_seller_intro'
  | 'marketing_publish'
  | 'confirm_sale'
  | 'confirm_commission_received';

export interface MoneyHunterOffer {
  id: number;
  offer_uid: string;
  model_name: string;
  brand: string;
  category: string;
  price_etb: number | null;
  price_display: string;
  condition: MoneyHunterCondition;
  city: string;
  seller_uid: string;
  seller_name: string;
  seller_contact: string;
  source_url: string;
  source_domain: string;
  availability_verified: number;
  seller_agreed_commission_rate: number | null;
  estimated_commission_etb: number;
  priority_score: number;
  status: MoneyHunterOfferStatus;
  notes: string;
  matched_buyers_count?: number;
  ref_code?: string;
  clicks_count?: number;
  discovered_at: string;
  last_verified_at: string;
}

export interface MoneyHunterSeller {
  id: number;
  seller_uid: string;
  business_name: string;
  city: string;
  contact_phone: string;
  contact_email: string;
  source_url: string;
  source_domain: string;
  partnership_status: MoneyHunterPartnershipStatus;
  agreed_commission_rate: number | null;
  agreed_flat_etb: number | null;
  invitation_en: string;
  invitation_am: string;
  permission_granted: number;
  created_at: string;
  updated_at: string;
}

export interface MoneyHunterReferralLink {
  id: number;
  link_uid: string;
  ref_code: string;
  offer_uid: string;
  model_name?: string;
  seller_uid: string;
  channel: 'facebook' | 'telegram' | 'direct';
  target_url: string;
  ad_en: string;
  ad_am: string;
  clicks_count: number;
  created_at: string;
}

export interface MoneyHunterBuyer {
  id: number;
  buyer_uid: string;
  buyer_name: string;
  buyer_contact: string;
  preferred_model: string;
  budget_etb: number;
  city: string;
  notes: string;
  consent_granted: number;
  matched_offer_uid: string;
  matched_offer_model?: string;
  matched_seller_uid: string;
  matched_seller_name?: string;
  match_score: number;
  status: MoneyHunterBuyerStatus;
  created_at: string;
  updated_at: string;
}

export interface MoneyHunterApproval {
  id: number;
  approval_uid: string;
  action_type: MoneyHunterApprovalAction;
  target_ref_uid: string;
  title: string;
  payload_json: string;
  preview_en: string;
  preview_am: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  decided_by_email: string;
  decided_at: string;
  created_at: string;
}

export interface MoneyHunterCommission {
  id: number;
  commission_uid: string;
  offer_uid: string;
  offer_model?: string;
  seller_uid: string;
  seller_name?: string;
  buyer_uid: string;
  buyer_name?: string;
  sale_amount_etb: number;
  commission_rate: number;
  commission_etb: number;
  status: MoneyHunterCommissionStatus;
  receipt_reference: string;
  confirmed_at: string;
  received_at: string;
  created_at: string;
}

export interface MoneyHunterLog {
  id: number;
  log_uid: string;
  event_type: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  ai_cost_usd: number;
  created_at: string;
}

export interface MoneyHunterConnectionStatus {
  id: string;
  label: string;
  connected: boolean;
  requiredVars: string[];
  capability: string;
  fallbackNote: string;
}

const MH_DB_PATH = path.resolve(process.cwd(), 'data', 'money_hunter.db');
let mhDbInstance: Database.Database | null = null;
let schedulerHandle: ReturnType<typeof setInterval> | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

function makeUid(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function normalizeUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getUsdToEtbRate(): number {
  try {
    const row = mainDb
      .prepare("SELECT value FROM platform_settings WHERE key = 'rate_usd'")
      .get() as { value?: string } | undefined;
    const parsed = Number(row?.value);
    if (Number.isFinite(parsed) && parsed > 10) return parsed;
  } catch {
    // Fallback if platform_settings unavailable in unit test
  }
  return 128;
}

export function getMoneyHunterDb(): Database.Database {
  if (mhDbInstance) return mhDbInstance;
  const dir = path.dirname(MH_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = openSafeDatabase(MH_DB_PATH, { foreignKeys: true });
  mhDbInstance = db;
  initMoneyHunterTables();
  return db;
}

export function initMoneyHunterTables(): void {
  const db = mhDbInstance || getMoneyHunterDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS mh_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_uid TEXT NOT NULL UNIQUE,
      model_name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'motorcycles',
      price_etb REAL,
      price_display TEXT NOT NULL DEFAULT 'Price on request (verify on source)',
      condition TEXT NOT NULL DEFAULT 'unknown',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      seller_uid TEXT NOT NULL DEFAULT '',
      seller_name TEXT NOT NULL DEFAULT '',
      seller_contact TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL UNIQUE,
      source_domain TEXT NOT NULL DEFAULT '',
      availability_verified INTEGER NOT NULL DEFAULT 0,
      seller_agreed_commission_rate REAL,
      estimated_commission_etb REAL NOT NULL DEFAULT 0,
      priority_score REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'discovered',
      notes TEXT NOT NULL DEFAULT '',
      discovered_at TEXT NOT NULL,
      last_verified_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_sellers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_uid TEXT NOT NULL UNIQUE,
      business_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      contact_phone TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      source_domain TEXT NOT NULL DEFAULT '',
      partnership_status TEXT NOT NULL DEFAULT 'discovered',
      agreed_commission_rate REAL,
      agreed_flat_etb REAL,
      invitation_en TEXT NOT NULL DEFAULT '',
      invitation_am TEXT NOT NULL DEFAULT '',
      permission_granted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_referral_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      link_uid TEXT NOT NULL UNIQUE,
      ref_code TEXT NOT NULL UNIQUE,
      offer_uid TEXT NOT NULL,
      seller_uid TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'direct',
      target_url TEXT NOT NULL,
      ad_en TEXT NOT NULL DEFAULT '',
      ad_am TEXT NOT NULL DEFAULT '',
      clicks_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_link_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL,
      referrer TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      clicked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_buyers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      buyer_uid TEXT NOT NULL UNIQUE,
      buyer_name TEXT NOT NULL DEFAULT '',
      buyer_contact TEXT NOT NULL,
      preferred_model TEXT NOT NULL,
      budget_etb REAL NOT NULL DEFAULT 0,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      notes TEXT NOT NULL DEFAULT '',
      consent_granted INTEGER NOT NULL DEFAULT 0,
      matched_offer_uid TEXT NOT NULL DEFAULT '',
      matched_seller_uid TEXT NOT NULL DEFAULT '',
      match_score REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      approval_uid TEXT NOT NULL UNIQUE,
      action_type TEXT NOT NULL,
      target_ref_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      preview_en TEXT NOT NULL DEFAULT '',
      preview_am TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by_email TEXT NOT NULL DEFAULT '',
      decided_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commission_uid TEXT NOT NULL UNIQUE,
      offer_uid TEXT NOT NULL DEFAULT '',
      seller_uid TEXT NOT NULL DEFAULT '',
      buyer_uid TEXT NOT NULL DEFAULT '',
      sale_amount_etb REAL NOT NULL DEFAULT 0,
      commission_rate REAL NOT NULL DEFAULT 0,
      commission_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_sale_approval',
      receipt_reference TEXT NOT NULL DEFAULT '',
      confirmed_at TEXT NOT NULL DEFAULT '',
      received_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mh_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_uid TEXT NOT NULL UNIQUE,
      event_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ok',
      message TEXT NOT NULL,
      ai_cost_usd REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  const setDefault = db.prepare('INSERT OR IGNORE INTO mh_settings (key, value) VALUES (?, ?)');
  setDefault.run('scheduler_enabled', '0');
  setDefault.run('interval_minutes', '360');
  setDefault.run('is_running', '0');
  setDefault.run('last_run_at', '');
  setDefault.run('next_run_at', '');
  setDefault.run('last_error', '');
  setDefault.run('target_niche', 'Motorcycles in Ethiopia (Bajaj Boxer, TVS Apache/HLX, Lifan, Electric Commuter)');
}

function getSetting(key: string, fallback = ''): string {
  const db = getMoneyHunterDb();
  const row = db.prepare('SELECT value FROM mh_settings WHERE key = ?').get(key) as { value?: string } | undefined;
  return row?.value ?? fallback;
}

function setSetting(key: string, value: string): void {
  const db = getMoneyHunterDb();
  db.prepare('INSERT INTO mh_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    value
  );
}

export function logMoneyHunterEvent(
  eventType: string,
  status: 'ok' | 'warning' | 'error',
  message: string,
  aiCostUsd = 0
): MoneyHunterLog {
  const db = getMoneyHunterDb();
  const logUid = makeUid('mhlog');
  const createdAt = nowIso();
  db.prepare(
    'INSERT INTO mh_logs (log_uid, event_type, status, message, ai_cost_usd, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(logUid, eventType, status, message.slice(0, 480), Math.max(0, aiCostUsd), createdAt);
  return {
    id: 0,
    log_uid: logUid,
    event_type: eventType,
    status,
    message: message.slice(0, 480),
    ai_cost_usd: Math.max(0, aiCostUsd),
    created_at: createdAt,
  };
}

export function getRequiredConnectionsStatus(): MoneyHunterConnectionStatus[] {
  const geminiConnected = Boolean(
    process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  const smtpConnected = Boolean(
    process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()
  );
  const telegramConnected = Boolean(
    process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHANNEL_ID?.trim()
  );
  const facebookConnected = Boolean(
    process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim() && process.env.FACEBOOK_PAGE_ID?.trim()
  );
  const ethiopiaPaymentsConnected = Boolean(
    process.env.CHAPA_SECRET_KEY?.trim() || process.env.TELEBIRR_MERCHANT_APP_ID?.trim()
  );

  return [
    {
      id: 'gemini_search',
      label: 'Google Gemini 4 + Live Search Grounding',
      connected: geminiConnected,
      requiredVars: ['GEMINI_API_KEY'],
      capability: 'Live Ethiopian motorcycle dealer discovery and bilingual EN/Amharic ad copywriting.',
      fallbackNote: 'Without GEMINI_API_KEY, manual URL offer intake and deterministic templates stay active.',
    },
    {
      id: 'smtp_outreach',
      label: 'SMTP Authorized Email Outreach',
      connected: smtpConnected,
      requiredVars: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'],
      capability: 'Direct sending of admin-approved seller partnership invitations and buyer introductions.',
      fallbackNote: 'Uses copyable bilingual drafts and mailto: launch links until SMTP credentials are added.',
    },
    {
      id: 'telegram_bot',
      label: 'Telegram Bot & Channel Publisher',
      connected: telegramConnected,
      requiredVars: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHANNEL_ID'],
      capability: 'One-click publishing of approved Amharic/English motorcycle referral posts to Telegram.',
      fallbackNote: 'Generates t.me/share referral links and ready-to-paste Telegram messages.',
    },
    {
      id: 'facebook_page',
      label: 'Facebook Page Graph API',
      connected: facebookConnected,
      requiredVars: ['FACEBOOK_PAGE_ACCESS_TOKEN', 'FACEBOOK_PAGE_ID'],
      capability: 'Direct publishing of approved referral campaigns to your Facebook Business Page.',
      fallbackNote: 'Generates copy-ready Facebook promotional posts and sharer links.',
    },
    {
      id: 'commission_settlement',
      label: 'Automated Ethiopia Commission Payout Webhook',
      connected: ethiopiaPaymentsConnected,
      requiredVars: ['CHAPA_SECRET_KEY', 'TELEBIRR_MERCHANT_APP_ID'],
      capability: 'Automatic verification of Telebirr or Chapa commission settlement transfers.',
      fallbackNote: 'Admin verifies Telebirr/bank receipt references and confirms received commissions manually.',
    },
  ];
}

function buildSellerInvitationCopy(sellerName: string, modelHint: string, city: string, proposedPct = 4): {
  en: string;
  am: string;
} {
  const cleanSeller = sellerName || 'Motorcycle Dealer Partner';
  const cleanModel = modelHint || 'motorcycles';
  const cleanCity = city || 'Ethiopia';
  const en = [
    `Hello ${cleanSeller},`,
    ``,
    `We noticed your public ${cleanModel} listing in ${cleanCity}. FINDIT ETHIO connects verified motorcycle buyers across ${cleanCity} and Ethiopia directly to trusted dealers.`,
    ``,
    `With your permission, we would like to promote your available motorcycles via trackable referral links at zero upfront cost—you only pay an agreed referral commission (for example ${proposedPct}% or an agreed flat ETB per confirmed sale) when our buyer completes a purchase.`,
    ``,
    `Please reply if you permit us to feature your stock and let us know your preferred commission terms and current cash/stock availability.`,
    ``,
    `Best regards,`,
    `FINDIT ETHIO Partner Desk`,
  ].join('\n');

  const am = [
    `ሰላም ${cleanSeller}፣`,
    ``,
    `በ${cleanCity} የ${cleanModel} ሞተርሳይክል አቅርቦትዎን ተመልክተናል። FINDIT ETHIO በኢትዮጵያ ውስጥ ትክክለኛ ገዢዎችን ከታመኑ አቅራቢዎች ጋር ያገናኛል።`,
    ``,
    `በእርስዎ ፈቃድ ያለዎትን ሞተርሳይክል ያለምንም ቅድመ ክፍያ እናስተዋውቅልዎት—ክፍያ የሚከፈለው በእርስዎ በተስማማ የኮሚሽን መጠን (${proposedPct}% ወይም በተስማማ ቋሚ ብር) የተረጋገጠ ሽያጭ ሲፈጸም ብቻ ነው።`,
    ``,
    `እቃዎትን እንድናስተዋውቅ ፈቃድዎን እና የሚመርጡትን የኮሚሽን ስምምነት እንዲያሳውቁን በአክብሮት እንጠይቃለን።`,
    ``,
    `ከሰላምታ ጋር፣`,
    `FINDIT ETHIO አጋር ቡድን`,
  ].join('\n');

  return { en, am };
}

function buildBuyerSellerIntroCopy(
  buyer: { buyer_name: string; buyer_contact: string; preferred_model: string; budget_etb: number; city: string },
  offer: { model_name: string; price_display: string; seller_name: string; city: string }
): { en: string; am: string } {
  const en = [
    `Dear ${offer.seller_name},`,
    `FINDIT ETHIO has a qualified buyer interested in "${offer.model_name}" (${offer.price_display}) in ${offer.city}.`,
    `Buyer Request: ${buyer.preferred_model} | Budget: ${Math.round(buyer.budget_etb).toLocaleString()} ETB | Location: ${buyer.city}.`,
    `Buyer Contact (consent verified): ${buyer.buyer_name || 'Interested Buyer'} — ${buyer.buyer_contact}.`,
    `Please confirm current unit availability and handle viewing/sale directly while keeping FINDIT ETHIO updated for referral tracking.`,
  ].join('\n');

  const am = [
    `ውድ ${offer.seller_name}፣`,
    `FINDIT ETHIO በ${offer.city} "${offer.model_name}" (${offer.price_display}) ለመግዛት ፍላጎት ያለው ገዢ አግኝቷል።`,
    `የገዢው ፍላጎት፡ ${buyer.preferred_model} | በጀት፡ ${Math.round(buyer.budget_etb).toLocaleString()} ብር | ከተማ፡ ${buyer.city}።`,
    `የገዢ አድራሻ (ፈቃድ የተረጋገጠ)፡ ${buyer.buyer_name || 'ገዢ'} — ${buyer.buyer_contact}።`,
    `እባክዎ የእቃውን መኖር ያረጋግጡልንና ሽያጩ ሲጠናቀቅ ያሳውቁን።`,
  ].join('\n');

  return { en, am };
}

export function recomputeOfferOpportunities(): void {
  const db = getMoneyHunterDb();
  const offers = db.prepare('SELECT * FROM mh_offers').all() as MoneyHunterOffer[];
  const sellers = db.prepare('SELECT * FROM mh_sellers').all() as MoneyHunterSeller[];
  const buyers = db.prepare("SELECT * FROM mh_buyers WHERE status != 'closed'").all() as MoneyHunterBuyer[];

  const sellerMap = new Map<string, MoneyHunterSeller>(sellers.map((s) => [s.seller_uid, s]));

  const updateStmt = db.prepare(
    'UPDATE mh_offers SET seller_agreed_commission_rate = ?, estimated_commission_etb = ?, priority_score = ? WHERE offer_uid = ?'
  );

  for (const offer of offers) {
    const seller = sellerMap.get(offer.seller_uid);
    let agreedRate: number | null = seller?.agreed_commission_rate ?? offer.seller_agreed_commission_rate ?? null;
    let estCommission = 0;

    if (seller?.partnership_status === 'partner_agreed') {
      if (typeof seller.agreed_flat_etb === 'number' && seller.agreed_flat_etb > 0) {
        estCommission = Math.round(seller.agreed_flat_etb);
      } else if (typeof agreedRate === 'number' && agreedRate > 0 && offer.price_etb && offer.price_etb > 0) {
        estCommission = Math.round(offer.price_etb * agreedRate);
      }
    }

    const matchingBuyersCount = buyers.filter((b) => {
      const cityHit = !b.city || b.city.toLowerCase() === offer.city.toLowerCase();
      const budgetHit = !offer.price_etb || b.budget_etb >= offer.price_etb * 0.85;
      const tokens = b.preferred_model.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
      const modelText = `${offer.model_name} ${offer.brand}`.toLowerCase();
      const modelHit = tokens.length === 0 || tokens.some((t) => modelText.includes(t));
      return modelHit && (cityHit || budgetHit);
    }).length;

    let priority = 0;
    if (offer.availability_verified === 1) priority += 30;
    if (offer.price_etb && offer.price_etb > 0) priority += 20;
    if (seller?.partnership_status === 'partner_agreed') priority += 30;
    else if (seller?.partnership_status === 'invited') priority += 10;
    priority += Math.min(20, matchingBuyersCount * 8);

    updateStmt.run(agreedRate, estCommission, Math.min(100, priority), offer.offer_uid);
  }
}

function upsertSellerFromOffer(params: {
  businessName: string;
  city: string;
  contactPhone?: string;
  contactEmail?: string;
  sourceUrl: string;
  modelHint: string;
}): MoneyHunterSeller {
  const db = getMoneyHunterDb();
  const domain = extractDomain(params.sourceUrl);
  const normalizedBiz = (params.businessName || domain || 'Motorcycle Dealer').trim();
  const existing = db
    .prepare(
      'SELECT * FROM mh_sellers WHERE lower(business_name) = lower(?) AND lower(city) = lower(?)'
    )
    .get(normalizedBiz, params.city || 'Addis Ababa') as MoneyHunterSeller | undefined;

  const now = nowIso();
  if (existing) {
    db.prepare(
      `UPDATE mh_sellers
       SET contact_phone = CASE WHEN contact_phone = '' THEN ? ELSE contact_phone END,
           contact_email = CASE WHEN contact_email = '' THEN ? ELSE contact_email END,
           source_url = CASE WHEN source_url = '' THEN ? ELSE source_url END,
           updated_at = ?
       WHERE seller_uid = ?`
    ).run(params.contactPhone || '', params.contactEmail || '', params.sourceUrl, now, existing.seller_uid);
    return db.prepare('SELECT * FROM mh_sellers WHERE seller_uid = ?').get(existing.seller_uid) as MoneyHunterSeller;
  }

  const sellerUid = makeUid('mhsel');
  const invite = buildSellerInvitationCopy(normalizedBiz, params.modelHint, params.city || 'Addis Ababa');
  db.prepare(
    `INSERT INTO mh_sellers (
       seller_uid, business_name, city, contact_phone, contact_email, source_url, source_domain,
       partnership_status, agreed_commission_rate, agreed_flat_etb, invitation_en, invitation_am,
       permission_granted, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 'invitation_pending_approval', NULL, NULL, ?, ?, 0, ?, ?)`
  ).run(
    sellerUid,
    normalizedBiz.slice(0, 150),
    (params.city || 'Addis Ababa').slice(0, 75),
    (params.contactPhone || '').slice(0, 40),
    (params.contactEmail || '').slice(0, 120),
    params.sourceUrl,
    domain,
    invite.en,
    invite.am,
    now,
    now
  );

  // Queue admin approval for sending invitation (never bulk-send without approval)
  db.prepare(
    `INSERT INTO mh_approvals (
       approval_uid, action_type, target_ref_uid, title, payload_json, preview_en, preview_am,
       status, created_at
     ) VALUES (?, 'seller_invitation', ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(
    makeUid('mhapr'),
    sellerUid,
    `Approve partnership invitation to ${normalizedBiz} (${params.city || 'Ethiopia'})`,
    JSON.stringify({ seller_uid: sellerUid, source_url: params.sourceUrl, contact: params.contactEmail || params.contactPhone }),
    invite.en,
    invite.am,
    now
  );

  return db.prepare('SELECT * FROM mh_sellers WHERE seller_uid = ?').get(sellerUid) as MoneyHunterSeller;
}

export async function addMotorcycleOfferVerified(input: {
  modelName: string;
  brand?: string;
  priceEtb?: number | null;
  condition?: MoneyHunterCondition;
  city?: string;
  sellerName?: string;
  sellerContact?: string;
  sourceUrl: string;
  notes?: string;
  verifyUrlLive?: boolean;
}): Promise<{ created: boolean; duplicate: boolean; offer: MoneyHunterOffer }> {
  const db = getMoneyHunterDb();
  const cleanUrl = normalizeUrl(input.sourceUrl);
  if (!cleanUrl) {
    throw new Error('A valid http(s) public source URL is required.');
  }
  const cleanModel = (input.modelName || '').trim();
  if (cleanModel.length < 2) {
    throw new Error('Motorcycle model name must be at least 2 characters.');
  }

  const existing = db.prepare('SELECT * FROM mh_offers WHERE source_url = ?').get(cleanUrl) as MoneyHunterOffer | undefined;
  if (existing) {
    return { created: false, duplicate: true, offer: existing };
  }

  let verified = 0;
  let fetchedTitle = '';
  let fetchedSeller = '';
  if (input.verifyUrlLive) {
    try {
      const meta = await fetchExternalProductMetadata(cleanUrl);
      if (meta.fetchStatus === 'ok') {
        verified = 1;
      }
      fetchedTitle = meta.title || '';
      fetchedSeller = meta.sellerName || '';
    } catch {
      verified = 0;
    }
  }

  const resolvedCity = (input.city || 'Addis Ababa').trim();
  const resolvedSeller = (input.sellerName || fetchedSeller || extractDomain(cleanUrl) || 'Motorcycle Seller').trim();
  const sellerContact = (input.sellerContact || '').trim();
  const isEmail = sellerContact.includes('@');

  const seller = upsertSellerFromOffer({
    businessName: resolvedSeller,
    city: resolvedCity,
    contactPhone: isEmail ? '' : sellerContact,
    contactEmail: isEmail ? sellerContact : '',
    sourceUrl: cleanUrl,
    modelHint: cleanModel,
  });

  const validPrice = typeof input.priceEtb === 'number' && Number.isFinite(input.priceEtb) && input.priceEtb > 0
    ? Math.round(input.priceEtb)
    : null;
  const priceDisplay = validPrice
    ? `${validPrice.toLocaleString()} ETB`
    : 'Price not verified — check source URL';
  const condition: MoneyHunterCondition =
    input.condition && ['new', 'used', 'refurbished', 'unknown'].includes(input.condition)
      ? input.condition
      : 'unknown';

  const offerUid = makeUid('mhofr');
  const now = nowIso();
  db.prepare(
    `INSERT INTO mh_offers (
       offer_uid, model_name, brand, category, price_etb, price_display, condition, city,
       seller_uid, seller_name, seller_contact, source_url, source_domain, availability_verified,
       seller_agreed_commission_rate, estimated_commission_etb, priority_score, status, notes,
       discovered_at, last_verified_at
     ) VALUES (?, ?, ?, 'motorcycles', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, ?, ?, ?, ?)`
  ).run(
    offerUid,
    (cleanModel || fetchedTitle).slice(0, 175),
    (input.brand || cleanModel.split(/\s+/)[0] || '').slice(0, 60),
    validPrice,
    priceDisplay,
    condition,
    resolvedCity.slice(0, 75),
    seller.seller_uid,
    seller.business_name,
    sellerContact.slice(0, 120),
    cleanUrl,
    extractDomain(cleanUrl),
    verified,
    verified ? 'verified' : 'discovered',
    (input.notes || '').slice(0, 500),
    now,
    now
  );

  recomputeOfferOpportunities();
  const createdOffer = db.prepare('SELECT * FROM mh_offers WHERE offer_uid = ?').get(offerUid) as MoneyHunterOffer;
  logMoneyHunterEvent(
    'offer_discovered',
    'ok',
    `Saved motorcycle offer "${createdOffer.model_name}" in ${createdOffer.city} (${createdOffer.source_domain}).`
  );
  return { created: true, duplicate: false, offer: createdOffer };
}

export async function runMotorcycleDiscoveryCycle(trigger: 'manual' | 'scheduled' = 'manual', queryHint = ''): Promise<{
  status: 'completed' | 'skipped' | 'error';
  discoveredCount: number;
  duplicatesSkipped: number;
  verifiedCount: number;
  message: string;
}> {
  if (getSetting('is_running', '0') === '1') {
    return {
      status: 'skipped',
      discoveredCount: 0,
      duplicatesSkipped: 0,
      verifiedCount: 0,
      message: 'A motorcycle discovery cycle is already running.',
    };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const msg = 'GEMINI_API_KEY is not configured. Live Google Search motorcycle discovery paused; manual URL intake remains active.';
    setSetting('last_error', msg);
    logMoneyHunterEvent('discovery_cycle', 'warning', msg);
    return {
      status: 'error',
      discoveredCount: 0,
      duplicatesSkipped: 0,
      verifiedCount: 0,
      message: msg,
    };
  }

  setSetting('is_running', '1');
  setSetting('last_error', '');

  let discoveredCount = 0;
  let duplicatesSkipped = 0;
  let verifiedCount = 0;

  try {
    const ai = createGeminiClient(apiKey);
    const focus = queryHint.trim() || 'Bajaj Boxer BM150, TVS Apache, TVS HLX, Lifan, or electric commuter motorcycles for sale in Ethiopia (Addis Ababa, Adama, Hawassa, Bahir Dar, Arba Minch)';
    const prompt = [
      `Find publicly accessible web listings, dealers, or classifieds for: ${focus}.`,
      `CRITICAL TRUTHFULNESS RULES:`,
      `1. Only include listings found in Google Search results with real public URLs.`,
      `2. NEVER invent prices, phone numbers, or availability. If the exact ETB price is not stated in the listing snippet/page, set "price_etb": null.`,
      `3. Return ONLY a valid JSON array (no markdown fences) of up to 8 items with fields:`,
      `[{"model_name":"...","brand":"...","price_etb":number_or_null,"condition":"new|used|refurbished|unknown","city":"...","seller_name":"...","seller_contact":"public phone/email or empty string","source_url":"https://...","notes":"short factual note"}]`,
    ].join('\n');

    const interaction = await withTimeout(
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      }),
      20000,
      'Gemini motorcycle search'
    );

    const groundedUrls = new Set<string>();
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                groundedUrls.add(ann.url);
              }
            }
          }
        }
      }
    }

    const rawText = (interaction.output_text || '').trim();
    let parsedItems: Array<Record<string, unknown>> = [];
    try {
      const jsonMatch = rawText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed)) parsedItems = parsed;
      }
    } catch {
      parsedItems = [];
    }

    // Also inspect grounded citation URLs directly if JSON missed any or was sparse
    const candidates = parsedItems.slice(0, 8);
    for (const url of groundedUrls) {
      if (candidates.length >= 10) break;
      const alreadyInJson = candidates.some((c) => String(c.source_url || '').trim() === url);
      if (!alreadyInJson) {
        candidates.push({
          model_name: 'Ethiopia Motorcycle Listing (Verify Model)',
          brand: '',
          price_etb: null,
          condition: 'unknown',
          city: 'Ethiopia',
          seller_name: extractDomain(url),
          seller_contact: '',
          source_url: url,
          notes: 'Discovered via Google Search grounding citation.',
        });
      }
    }

    for (const item of candidates) {
      const url = normalizeUrl(String(item.source_url || ''));
      if (!url) continue;
      try {
        const res = await addMotorcycleOfferVerified({
          modelName: String(item.model_name || 'Motorcycle Offer').trim(),
          brand: String(item.brand || '').trim(),
          priceEtb: typeof item.price_etb === 'number' && item.price_etb > 0 ? item.price_etb : null,
          condition: (String(item.condition || 'unknown') as MoneyHunterCondition),
          city: String(item.city || 'Addis Ababa').trim(),
          sellerName: String(item.seller_name || extractDomain(url)).trim(),
          sellerContact: String(item.seller_contact || '').trim(),
          sourceUrl: url,
          notes: String(item.notes || '').trim(),
          verifyUrlLive: true,
        });
        if (res.created) {
          discoveredCount += 1;
          if (res.offer.availability_verified === 1) verifiedCount += 1;
        } else if (res.duplicate) {
          duplicatesSkipped += 1;
        }
      } catch {
        // Ignore single malformed URL and continue cycle
      }
    }

    const aiCostUsd = 0.002;
    const msg = `${trigger === 'scheduled' ? 'Scheduled' : 'Manual'} motorcycle scan finished: ${discoveredCount} new offers, ${verifiedCount} verified live URLs, ${duplicatesSkipped} duplicates skipped.`;
    setSetting('last_run_at', nowIso());
    const intervalMin = Math.max(15, Number(getSetting('interval_minutes', '360')) || 360);
    setSetting('next_run_at', new Date(Date.now() + intervalMin * 60_000).toISOString());
    logMoneyHunterEvent('discovery_cycle', discoveredCount > 0 ? 'ok' : 'warning', msg, aiCostUsd);

    return {
      status: 'completed',
      discoveredCount,
      duplicatesSkipped,
      verifiedCount,
      message: msg,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Discovery cycle failed';
    setSetting('last_error', errMsg);
    logMoneyHunterEvent('discovery_cycle', 'error', errMsg, 0);
    return {
      status: 'error',
      discoveredCount,
      duplicatesSkipped,
      verifiedCount,
      message: errMsg,
    };
  } finally {
    setSetting('is_running', '0');
  }
}

export async function generateMarketingCampaignForOffer(
  offerUid: string,
  channel: 'facebook' | 'telegram' | 'direct' = 'telegram',
  baseUrl = '',
  options?: { skipAi?: boolean }
): Promise<MoneyHunterReferralLink> {
  const db = getMoneyHunterDb();
  const offer = db.prepare('SELECT * FROM mh_offers WHERE offer_uid = ?').get(offerUid) as MoneyHunterOffer | undefined;
  if (!offer) {
    throw new Error('Selected motorcycle offer does not exist.');
  }

  const refCode = `MH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const trackingUrl = `${cleanBase}/api/money-hunter/r/${refCode}`;

  let adEn = [
    `🏍️ ${offer.model_name} (${offer.city})`,
    `Price: ${offer.price_display}`,
    `Condition: ${offer.condition.toUpperCase()} | Seller: ${offer.seller_name}`,
    `Verified Source & Buyer Inquiry Link: ${trackingUrl}`,
    `Need help buying or comparing motorcycles in Ethiopia? Submit your budget via FINDIT ETHIO.`,
  ].join('\n');

  let adAm = [
    `🏍️ ${offer.model_name} (${offer.city})`,
    `ዋጋ፡ ${offer.price_display}`,
    `ሁኔታ፡ ${offer.condition} | አቅራቢ፡ ${offer.seller_name}`,
    `ዝርዝሩን ለማየት እና ጥያቄ ለመላክ፡ ${trackingUrl}`,
    `በኢትዮጵያ የታመነ የሞተርሳይክል አቅራቢ ለማግኘት FINDIT ETHIO ይጠቀሙ።`,
  ].join('\n');

  let aiCostUsd = 0;
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!options?.skipAi && apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = createGeminiClient(apiKey);
      const interaction = await withTimeout(
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: [
            `Write two short, truthful promotional posts (one English, one natural Amharic) for ${channel === 'telegram' ? 'Telegram' : 'Facebook'} promoting this Ethiopian motorcycle offer.`,
            `Do NOT invent prices, warranties, or discounts not given here.`,
            `Model: ${offer.model_name}`,
            `City: ${offer.city}`,
            `Price: ${offer.price_display}`,
            `Condition: ${offer.condition}`,
            `Seller: ${offer.seller_name}`,
            `Tracking Referral Link (MUST include verbatim): ${trackingUrl}`,
            `Return ONLY valid JSON: {"ad_en":"...","ad_am":"..."}`,
          ].join('\n'),
          store: false,
        }),
        12000,
        'Gemini marketing ad generation'
      );
      const text = (interaction.output_text || '').trim();
      const match = text.match(/\{[\s\S]*\}/);
      if (match) {
        const parsed = JSON.parse(match[0]) as { ad_en?: string; ad_am?: string };
        if (parsed.ad_en && parsed.ad_en.includes(refCode)) adEn = parsed.ad_en;
        if (parsed.ad_am && parsed.ad_am.includes(refCode)) adAm = parsed.ad_am;
        aiCostUsd = 0.001;
      }
    } catch {
      // Fall back cleanly to factual template above
    }
  }

  const linkUid = makeUid('mhlnk');
  const now = nowIso();
  db.prepare(
    `INSERT INTO mh_referral_links (
       link_uid, ref_code, offer_uid, seller_uid, channel, target_url, ad_en, ad_am, clicks_count, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(linkUid, refCode, offer.offer_uid, offer.seller_uid, channel, offer.source_url, adEn, adAm, now);

  logMoneyHunterEvent('marketing_generated', 'ok', `Created ${channel} campaign & referral link ${refCode} for ${offer.model_name}.`, aiCostUsd);
  return db.prepare('SELECT * FROM mh_referral_links WHERE link_uid = ?').get(linkUid) as MoneyHunterReferralLink;
}

export function trackReferralLinkClick(refCode: string, referrer = '', userAgent = ''): {
  found: boolean;
  targetUrl: string;
} {
  const db = getMoneyHunterDb();
  const link = db.prepare('SELECT * FROM mh_referral_links WHERE ref_code = ?').get(refCode) as
    | MoneyHunterReferralLink
    | undefined;
  if (!link) {
    return { found: false, targetUrl: '/' };
  }
  db.prepare('UPDATE mh_referral_links SET clicks_count = clicks_count + 1 WHERE ref_code = ?').run(refCode);
  db.prepare('INSERT INTO mh_link_clicks (ref_code, referrer, user_agent, clicked_at) VALUES (?, ?, ?, ?)').run(
    refCode,
    referrer.slice(0, 240),
    userAgent.slice(0, 240),
    nowIso()
  );
  logMoneyHunterEvent('referral_click', 'ok', `Tracked click on referral link ${refCode}.`);
  const safeTarget = normalizeUrl(link.target_url) || '/';
  return { found: true, targetUrl: safeTarget };
}

export function submitMotorcycleBuyerInquiry(input: {
  buyerName: string;
  buyerContact: string;
  preferredModel: string;
  budgetEtb: number;
  city: string;
  notes?: string;
  consentGranted: boolean;
}): {
  buyer: MoneyHunterBuyer;
  matchedOffer: MoneyHunterOffer | null;
} {
  if (!input.consentGranted) {
    throw new Error('Explicit buyer contact consent is required before matching with motorcycle sellers.');
  }
  const contact = (input.buyerContact || '').trim();
  const preferredModel = (input.preferredModel || '').trim();
  if (contact.length < 4) throw new Error('Please provide a valid phone number, WhatsApp, or email.');
  if (preferredModel.length < 2) throw new Error('Please specify your preferred motorcycle model or brand.');
  const budgetEtb = Number(input.budgetEtb);
  if (!Number.isFinite(budgetEtb) || budgetEtb <= 0) {
    throw new Error('Please enter a realistic budget in ETB.');
  }

  const db = getMoneyHunterDb();
  const offers = db
    .prepare("SELECT * FROM mh_offers WHERE status != 'expired' AND status != 'paused'")
    .all() as MoneyHunterOffer[];
  const sellers = db.prepare('SELECT * FROM mh_sellers').all() as MoneyHunterSeller[];
  const sellerMap = new Map(sellers.map((s) => [s.seller_uid, s]));

  let bestOffer: MoneyHunterOffer | null = null;
  let bestScore = 0;

  const modelTokens = preferredModel.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
  const cityLower = (input.city || 'Addis Ababa').trim().toLowerCase();

  for (const offer of offers) {
    let score = 0;
    const text = `${offer.model_name} ${offer.brand} ${offer.notes}`.toLowerCase();
    for (const tok of modelTokens) {
      if (text.includes(tok)) score += 25;
    }
    if (offer.city.toLowerCase().includes(cityLower) || cityLower.includes(offer.city.toLowerCase())) {
      score += 25;
    }
    if (!offer.price_etb || budgetEtb >= offer.price_etb) {
      score += 20;
    } else if (budgetEtb >= offer.price_etb * 0.85) {
      score += 10;
    }
    if (offer.availability_verified === 1) score += 15;
    if (sellerMap.get(offer.seller_uid)?.partnership_status === 'partner_agreed') score += 15;

    if (score > bestScore) {
      bestScore = score;
      bestOffer = offer;
    }
  }

  const buyerUid = makeUid('mhbuy');
  const now = nowIso();
  const status: MoneyHunterBuyerStatus = bestOffer ? 'intro_pending_approval' : 'new';

  db.prepare(
    `INSERT INTO mh_buyers (
       buyer_uid, buyer_name, buyer_contact, preferred_model, budget_etb, city, notes,
       consent_granted, matched_offer_uid, matched_seller_uid, match_score, status,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
  ).run(
    buyerUid,
    (input.buyerName || 'Motorcycle Buyer').trim().slice(0, 120),
    contact.slice(0, 120),
    preferredModel.slice(0, 160),
    Math.round(budgetEtb),
    (input.city || 'Addis Ababa').trim().slice(0, 80),
    (input.notes || '').trim().slice(0, 400),
    bestOffer?.offer_uid || '',
    bestOffer?.seller_uid || '',
    Math.min(100, bestScore),
    status,
    now,
    now
  );

  if (bestOffer) {
    const intro = buildBuyerSellerIntroCopy(
      {
        buyer_name: input.buyerName || 'Motorcycle Buyer',
        buyer_contact: contact,
        preferred_model: preferredModel,
        budget_etb: budgetEtb,
        city: input.city || 'Addis Ababa',
      },
      bestOffer
    );
    db.prepare(
      `INSERT INTO mh_approvals (
         approval_uid, action_type, target_ref_uid, title, payload_json, preview_en, preview_am, status, created_at
       ) VALUES (?, 'buyer_seller_intro', ?, ?, ?, ?, ?, 'pending', ?)`
    ).run(
      makeUid('mhapr'),
      buyerUid,
      `Approve buyer-seller match intro: ${preferredModel} -> ${bestOffer.seller_name}`,
      JSON.stringify({ buyer_uid: buyerUid, offer_uid: bestOffer.offer_uid, seller_uid: bestOffer.seller_uid }),
      intro.en,
      intro.am,
      now
    );
  }

  recomputeOfferOpportunities();
  logMoneyHunterEvent(
    'buyer_inquiry',
    'ok',
    `Captured consented buyer request for "${preferredModel}" (${Math.round(budgetEtb).toLocaleString()} ETB, ${input.city}). ${bestOffer ? `Matched to ${bestOffer.model_name}.` : 'Awaiting dealer match.'}`
  );

  const savedBuyer = db.prepare('SELECT * FROM mh_buyers WHERE buyer_uid = ?').get(buyerUid) as MoneyHunterBuyer;
  return { buyer: savedBuyer, matchedOffer: bestOffer };
}

export function updateSellerPartnership(
  sellerUid: string,
  updates: {
    partnershipStatus?: MoneyHunterPartnershipStatus;
    agreedCommissionRate?: number | null;
    agreedFlatEtb?: number | null;
    permissionGranted?: boolean;
  }
): MoneyHunterSeller {
  const db = getMoneyHunterDb();
  const existing = db.prepare('SELECT * FROM mh_sellers WHERE seller_uid = ?').get(sellerUid) as
    | MoneyHunterSeller
    | undefined;
  if (!existing) throw new Error('Seller not found.');

  const nextStatus = updates.partnershipStatus || existing.partnership_status;
  const nextRate =
    updates.agreedCommissionRate !== undefined
      ? updates.agreedCommissionRate
      : existing.agreed_commission_rate;
  const nextFlat =
    updates.agreedFlatEtb !== undefined ? updates.agreedFlatEtb : existing.agreed_flat_etb;
  const nextPerm =
    updates.permissionGranted !== undefined
      ? updates.permissionGranted
        ? 1
        : 0
      : existing.permission_granted;

  if (typeof nextRate === 'number' && (nextRate < 0 || nextRate > 0.5)) {
    throw new Error('Commission rate must be between 0% and 50%.');
  }

  db.prepare(
    `UPDATE mh_sellers
     SET partnership_status = ?, agreed_commission_rate = ?, agreed_flat_etb = ?, permission_granted = ?, updated_at = ?
     WHERE seller_uid = ?`
  ).run(nextStatus, nextRate, nextFlat, nextPerm, nowIso(), sellerUid);

  recomputeOfferOpportunities();
  logMoneyHunterEvent('seller_updated', 'ok', `Updated seller ${existing.business_name} -> ${nextStatus}.`);
  return db.prepare('SELECT * FROM mh_sellers WHERE seller_uid = ?').get(sellerUid) as MoneyHunterSeller;
}

export function decideMoneyHunterApproval(
  approvalUid: string,
  decision: 'approve' | 'reject',
  adminEmail: string
): MoneyHunterApproval {
  const db = getMoneyHunterDb();
  const approval = db.prepare('SELECT * FROM mh_approvals WHERE approval_uid = ?').get(approvalUid) as
    | MoneyHunterApproval
    | undefined;
  if (!approval) throw new Error('Approval request not found.');

  const now = nowIso();
  const nextStatus = decision === 'approve' ? 'approved' : 'rejected';

  db.prepare(
    'UPDATE mh_approvals SET status = ?, decided_by_email = ?, decided_at = ? WHERE approval_uid = ?'
  ).run(nextStatus, adminEmail, now, approvalUid);

  if (decision === 'approve') {
    if (approval.action_type === 'seller_invitation') {
      db.prepare(
        "UPDATE mh_sellers SET partnership_status = 'invited', updated_at = ? WHERE seller_uid = ? AND partnership_status IN ('discovered','invitation_pending_approval','approved_to_invite')"
      ).run(now, approval.target_ref_uid);
    } else if (approval.action_type === 'buyer_seller_intro') {
      db.prepare(
        "UPDATE mh_buyers SET status = 'connected', updated_at = ? WHERE buyer_uid = ?"
      ).run(now, approval.target_ref_uid);
    } else if (approval.action_type === 'confirm_sale') {
      db.prepare(
        "UPDATE mh_commissions SET status = 'sale_confirmed', confirmed_at = ? WHERE commission_uid = ?"
      ).run(now, approval.target_ref_uid);
    } else if (approval.action_type === 'confirm_commission_received') {
      db.prepare(
        "UPDATE mh_commissions SET status = 'commission_received', received_at = ? WHERE commission_uid = ?"
      ).run(now, approval.target_ref_uid);
    }
  } else {
    if (approval.action_type === 'seller_invitation') {
      db.prepare("UPDATE mh_sellers SET partnership_status = 'declined', updated_at = ? WHERE seller_uid = ?").run(
        now,
        approval.target_ref_uid
      );
    }
  }

  recomputeOfferOpportunities();
  logMoneyHunterEvent(
    'admin_approval',
    'ok',
    `Admin ${adminEmail} ${decision}d "${approval.title}".`
  );
  return db.prepare('SELECT * FROM mh_approvals WHERE approval_uid = ?').get(approvalUid) as MoneyHunterApproval;
}

export function recordConfirmedSaleOrCommission(input: {
  offerUid?: string;
  sellerUid?: string;
  buyerUid?: string;
  saleAmountEtb: number;
  commissionEtb: number;
  commissionRate?: number;
  status: 'pending_sale_approval' | 'sale_confirmed' | 'commission_received';
  receiptReference?: string;
}): MoneyHunterCommission {
  const saleAmount = Number(input.saleAmountEtb);
  const commissionEtb = Number(input.commissionEtb);
  if (!Number.isFinite(saleAmount) || saleAmount <= 0) {
    throw new Error('Sale amount in ETB must be greater than zero.');
  }
  if (!Number.isFinite(commissionEtb) || commissionEtb < 0) {
    throw new Error('Commission amount cannot be negative.');
  }

  const db = getMoneyHunterDb();
  const commUid = makeUid('mhcom');
  const now = nowIso();
  const confirmedAt = input.status === 'sale_confirmed' || input.status === 'commission_received' ? now : '';
  const receivedAt = input.status === 'commission_received' ? now : '';

  db.prepare(
    `INSERT INTO mh_commissions (
       commission_uid, offer_uid, seller_uid, buyer_uid, sale_amount_etb, commission_rate,
       commission_etb, status, receipt_reference, confirmed_at, received_at, created_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    commUid,
    input.offerUid || '',
    input.sellerUid || '',
    input.buyerUid || '',
    Math.round(saleAmount),
    Number(input.commissionRate || 0),
    Math.round(commissionEtb),
    input.status,
    (input.receiptReference || '').trim().slice(0, 120),
    confirmedAt,
    receivedAt,
    now
  );

  if (input.buyerUid && (input.status === 'sale_confirmed' || input.status === 'commission_received')) {
    db.prepare("UPDATE mh_buyers SET status = 'sale_confirmed', updated_at = ? WHERE buyer_uid = ?").run(
      now,
      input.buyerUid
    );
  }

  logMoneyHunterEvent(
    'revenue_entry',
    'ok',
    `Logged sale (${Math.round(saleAmount).toLocaleString()} ETB) & commission (${Math.round(commissionEtb).toLocaleString()} ETB) [${input.status}].`
  );
  return db.prepare('SELECT * FROM mh_commissions WHERE commission_uid = ?').get(commUid) as MoneyHunterCommission;
}

export function markCommissionReceived(commissionUid: string, receiptReference: string): MoneyHunterCommission {
  const db = getMoneyHunterDb();
  const existing = db.prepare('SELECT * FROM mh_commissions WHERE commission_uid = ?').get(commissionUid) as
    | MoneyHunterCommission
    | undefined;
  if (!existing) throw new Error('Commission record not found.');

  const now = nowIso();
  db.prepare(
    "UPDATE mh_commissions SET status = 'commission_received', receipt_reference = ?, received_at = ?, confirmed_at = CASE WHEN confirmed_at = '' THEN ? ELSE confirmed_at END WHERE commission_uid = ?"
  ).run((receiptReference || 'Admin Verified Receipt').trim().slice(0, 120), now, now, commissionUid);

  logMoneyHunterEvent(
    'commission_received',
    'ok',
    `Confirmed actual money received: ${Math.round(existing.commission_etb).toLocaleString()} ETB (${receiptReference || 'Verified'}).`
  );
  return db.prepare('SELECT * FROM mh_commissions WHERE commission_uid = ?').get(commissionUid) as MoneyHunterCommission;
}

export function getPublicMoneyHunterSnapshot() {
  const db = getMoneyHunterDb();
  recomputeOfferOpportunities();
  const offers = db
    .prepare(
      `SELECT o.*,
              (SELECT COUNT(*) FROM mh_buyers b WHERE b.matched_offer_uid = o.offer_uid) AS matched_buyers_count,
              (SELECT ref_code FROM mh_referral_links r WHERE r.offer_uid = o.offer_uid ORDER BY r.id DESC LIMIT 1) AS ref_code,
              (SELECT COALESCE(SUM(clicks_count), 0) FROM mh_referral_links r WHERE r.offer_uid = o.offer_uid) AS clicks_count
       FROM mh_offers o
       WHERE o.status IN ('discovered', 'verified', 'approved')
       ORDER BY o.priority_score DESC, o.id DESC
       LIMIT 30`
    )
    .all() as Array<MoneyHunterOffer & { matched_buyers_count: number; ref_code: string | null; clicks_count: number }>;

  // Strip private seller contact from public feed unless admin
  const publicOffers = offers.map((o) => ({
    offer_uid: o.offer_uid,
    model_name: o.model_name,
    brand: o.brand,
    price_etb: o.price_etb,
    price_display: o.price_display,
    condition: o.condition,
    city: o.city,
    seller_name: o.seller_name,
    source_url: o.source_url,
    source_domain: o.source_domain,
    availability_verified: Boolean(o.availability_verified),
    priority_score: o.priority_score,
    ref_code: o.ref_code || null,
    clicks_count: Number(o.clicks_count || 0),
    discovered_at: o.discovered_at,
  }));

  return {
    niche: getSetting('target_niche'),
    offers: publicOffers,
    schedulerActive: getSetting('scheduler_enabled', '0') === '1',
    isScanningNow: getSetting('is_running', '0') === '1',
    usdToEtbRate: getUsdToEtbRate(),
  };
}

export function getAdminMoneyHunterDashboard() {
  const db = getMoneyHunterDb();
  recomputeOfferOpportunities();

  const offers = db
    .prepare(
      `SELECT o.*,
              (SELECT COUNT(*) FROM mh_buyers b WHERE b.matched_offer_uid = o.offer_uid) AS matched_buyers_count,
              (SELECT ref_code FROM mh_referral_links r WHERE r.offer_uid = o.offer_uid ORDER BY r.id DESC LIMIT 1) AS ref_code,
              (SELECT COALESCE(SUM(clicks_count), 0) FROM mh_referral_links r WHERE r.offer_uid = o.offer_uid) AS clicks_count
       FROM mh_offers o
       ORDER BY o.priority_score DESC, o.id DESC`
    )
    .all() as MoneyHunterOffer[];

  const sellers = db.prepare('SELECT * FROM mh_sellers ORDER BY id DESC').all() as MoneyHunterSeller[];

  const referralLinks = db
    .prepare(
      `SELECT l.*, o.model_name
       FROM mh_referral_links l
       LEFT JOIN mh_offers o ON o.offer_uid = l.offer_uid
       ORDER BY l.id DESC`
    )
    .all() as MoneyHunterReferralLink[];

  const buyers = db
    .prepare(
      `SELECT b.*, o.model_name AS matched_offer_model, s.business_name AS matched_seller_name
       FROM mh_buyers b
       LEFT JOIN mh_offers o ON o.offer_uid = b.matched_offer_uid
       LEFT JOIN mh_sellers s ON s.seller_uid = b.matched_seller_uid
       ORDER BY b.id DESC`
    )
    .all() as MoneyHunterBuyer[];

  const approvals = db.prepare('SELECT * FROM mh_approvals ORDER BY id DESC LIMIT 50').all() as MoneyHunterApproval[];

  const commissions = db
    .prepare(
      `SELECT c.*, o.model_name AS offer_model, s.business_name AS seller_name, b.buyer_name AS buyer_name
       FROM mh_commissions c
       LEFT JOIN mh_offers o ON o.offer_uid = c.offer_uid
       LEFT JOIN mh_sellers s ON s.seller_uid = c.seller_uid
       LEFT JOIN mh_buyers b ON b.buyer_uid = c.buyer_uid
       ORDER BY c.id DESC`
    )
    .all() as MoneyHunterCommission[];

  const logs = db.prepare('SELECT * FROM mh_logs ORDER BY id DESC LIMIT 60').all() as MoneyHunterLog[];

  const totalClicks = referralLinks.reduce((acc, l) => acc + Number(l.clicks_count || 0), 0);
  const potentialCommissionEtb = offers.reduce((acc, o) => acc + Number(o.estimated_commission_etb || 0), 0);
  const confirmedSalesCount = commissions.filter(
    (c) => c.status === 'sale_confirmed' || c.status === 'commission_received'
  ).length;
  const commissionsOwedEtb = commissions
    .filter((c) => c.status === 'sale_confirmed')
    .reduce((acc, c) => acc + Number(c.commission_etb || 0), 0);
  const actualMoneyReceivedEtb = commissions
    .filter((c) => c.status === 'commission_received')
    .reduce((acc, c) => acc + Number(c.commission_etb || 0), 0);
  const totalAiCostUsd = logs.reduce((acc, l) => acc + Number(l.ai_cost_usd || 0), 0);
  const usdRate = getUsdToEtbRate();
  const aiApiCostEtb = Math.round(totalAiCostUsd * usdRate * 100) / 100;
  const netRevenueEtb = Math.round((actualMoneyReceivedEtb - aiApiCostEtb) * 100) / 100;
  const errorCount = logs.filter((l) => l.status === 'error').length;
  const pendingApprovalsCount = approvals.filter((a) => a.status === 'pending').length;

  return {
    metrics: {
      newSellersDiscovered: sellers.length,
      availableOffers: offers.filter((o) => o.status !== 'expired' && o.status !== 'paused').length,
      verifiedOffers: offers.filter((o) => o.availability_verified === 1).length,
      potentialCommissionsEtb: Math.round(potentialCommissionEtb),
      interestedBuyers: buyers.length,
      referralClicks: totalClicks,
      confirmedSales: confirmedSalesCount,
      commissionsOwedEtb: Math.round(commissionsOwedEtb),
      actualMoneyReceivedEtb: Math.round(actualMoneyReceivedEtb),
      aiApiCostEtb,
      netRevenueEtb,
      errorsCount: errorCount,
      pendingApprovalsCount,
      usdToEtbRate: usdRate,
    },
    scheduler: {
      enabled: getSetting('scheduler_enabled', '0') === '1',
      intervalMinutes: Number(getSetting('interval_minutes', '360')) || 360,
      isRunning: getSetting('is_running', '0') === '1',
      lastRunAt: getSetting('last_run_at', ''),
      nextRunAt: getSetting('next_run_at', ''),
      lastError: getSetting('last_error', ''),
    },
    connections: getRequiredConnectionsStatus(),
    offers,
    sellers,
    referralLinks,
    buyers,
    approvals,
    commissions,
    logs,
  };
}

export function updateMoneyHunterScheduler(enabled: boolean, intervalMinutes = 360) {
  const safeInterval = Math.min(1440, Math.max(15, Math.round(intervalMinutes)));
  setSetting('scheduler_enabled', enabled ? '1' : '0');
  setSetting('interval_minutes', String(safeInterval));
  setSetting(
    'next_run_at',
    enabled ? new Date(Date.now() + safeInterval * 60_000).toISOString() : ''
  );

  if (schedulerHandle) {
    clearInterval(schedulerHandle);
    schedulerHandle = null;
  }

  if (enabled) {
    schedulerHandle = setInterval(() => {
      if (getSetting('scheduler_enabled', '0') === '1') {
        void runMotorcycleDiscoveryCycle('scheduled');
      }
    }, safeInterval * 60_000);
    if (typeof schedulerHandle.unref === 'function') schedulerHandle.unref();
    logMoneyHunterEvent('scheduler_updated', 'ok', `Autonomous Money Hunter scheduler enabled every ${safeInterval} minutes.`);
  } else {
    logMoneyHunterEvent('scheduler_updated', 'ok', 'Autonomous Money Hunter scheduler paused by administrator.');
  }

  return {
    enabled,
    intervalMinutes: safeInterval,
    nextRunAt: getSetting('next_run_at', ''),
  };
}

export function startMoneyHunterSchedulerIfEnabled(): void {
  getMoneyHunterDb();
  if (getSetting('scheduler_enabled', '0') === '1') {
    const mins = Number(getSetting('interval_minutes', '360')) || 360;
    updateMoneyHunterScheduler(true, mins);
  }
}
