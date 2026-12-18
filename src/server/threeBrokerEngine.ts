import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as mainDb } from './db.ts';
import {
  confirmAuthoritativePayment,
  getAuthoritativeRevenueSummary,
  moneyBridgeDb,
  recordAuthoritativeLedgerEntry,
} from './authoritativeRevenueLedger.ts';
import { scanAndSyncRealDealSources } from './dealConnectorEngine.ts';

export const THREE_BROKER_STAGES = [
  'SUPPLY_OR_DEMAND_FOUND',
  'MATCHED',
  'VIABILITY_CHECKED',
  'SUPPLIER_CONTACTED',
  'SUPPLIER_CONFIRMED',
  'COMMISSION_AGREED',
  'BUYER_APPROVED_INTRO',
  'PARTIES_CONNECTED',
  'NEGOTIATING',
  'TRANSACTION_EVIDENCE',
  'COMMISSION_DUE',
  'PAYMENT_VERIFIED',
] as const;

export type ThreeBrokerStage = (typeof THREE_BROKER_STAGES)[number];

export type BrokerCommissionType =
  | 'percentage_commission'
  | 'fixed_referral_fee'
  | 'supplier_lead_fee'
  | 'sourcing_procurement_fee'
  | 'distribution_intro_fee'
  | 'featured_promotion';

export type BrokerAgentKey = 'global_scout' | 'customer_hunter' | 'deal_broker';

export interface TbOpportunityRow {
  opp_uid: string;
  title: string;
  category_group: 'products' | 'services' | 'business_opportunities';
  subcategory: string;
  source_name: string;
  source_url: string;
  country: string;
  market_region: string;
  supplier_name: string;
  product_or_service: string;
  available_quantity: string;
  published_price: number;
  currency: string;
  price_etb: number;
  public_contact_method: string;
  discovered_at: string;
  last_checked_at: string;
  source_reliability: number;
  verification_status: 'verified' | 'needs_verification' | 'stale' | 'duplicate';
  opportunity_score: number;
  status: 'awaiting_matching' | 'matched' | 'archived';
  owner_agent: string;
  duplicate_of: string;
  is_existing_priority: number;
}

export interface TbCustomerRequirementRow {
  req_uid: string;
  organization_name: string;
  country: string;
  market_region: string;
  required_item: string;
  specs_and_quantity: string;
  quantity_num: number;
  stated_budget: number;
  budget_currency: string;
  budget_etb: number;
  delivery_location: string;
  purchase_timeline: string;
  source_name: string;
  source_url: string;
  public_contact_channel: string;
  demand_evidence: string;
  confidence_score: number;
  lawful_basis: string;
  consent_granted: number;
  opt_out: number;
  matched_opp_uid: string;
  reverse_scout_requested: number;
  owner_agent: string;
  discovered_at: string;
}

export interface TbBrokerDealRow {
  deal_uid: string;
  attribution_id: string;
  opp_uid: string;
  req_uid: string;
  title: string;
  country_corridor: string;
  market_region: string;
  supplier_name: string;
  supplier_contact: string;
  buyer_organization: string;
  buyer_contact: string;
  buyer_intro_approved: number;
  supplier_confirmed_stock: number;
  supplier_confirmed_commission: number;
  missing_info: string;
  priority_score: number;
  close_probability: number;
  est_days_to_close: number;
  transaction_value_etb: number;
  commission_type: BrokerCommissionType;
  agreed_fee_pct: number;
  agreed_fee_etb: number;
  payer: 'supplier' | 'buyer' | 'split';
  currency: string;
  agreement_evidence: string;
  commission_due_etb: number;
  verified_received_etb: number;
  payment_gateway: string;
  payment_evidence: string;
  payment_date: string | null;
  dispute_status: 'none' | 'open' | 'resolved' | 'cancelled';
  current_stage: ThreeBrokerStage;
  next_action: string;
  owner_agent: string;
  audit_history_json: string;
  is_test_transaction: number;
  created_at: string;
  updated_at: string;
}

export interface TbBrokerMessageRow {
  msg_uid: string;
  deal_uid: string;
  recipient_role: 'supplier' | 'buyer';
  channel: 'copy_ready' | 'whatsapp_link' | 'email' | 'sms' | 'share_link';
  subject: string;
  body_en: string;
  body_am: string;
  approval_status: 'pending_human_approval' | 'approved_ready' | 'sent_confirmed' | 'declined';
  approved_by: string;
  approved_at: string | null;
  delivery_status: string;
  opt_out: number;
  is_test_msg: number;
  created_at: string;
}

export interface TbAgentJobRow {
  job_uid: string;
  idempotency_key: string;
  agent_key: BrokerAgentKey;
  job_type: string;
  payload_json: string;
  status: 'queued' | 'running' | 'interrupted' | 'completed' | 'failed';
  attempts: number;
  max_attempts: number;
  last_error: string;
  next_run_at: string;
  created_at: string;
  updated_at: string;
}

let tbInitialized = false;

export function getFxRatesSnapshot() {
  const usdToEtb = Number(process.env.FX_USD_TO_ETB) || 135;
  const eurToEtb = Number(process.env.FX_EUR_TO_ETB) || 146;
  return {
    base: 'ETB',
    usdToEtb,
    eurToEtb,
    source: process.env.FX_USD_TO_ETB ? 'ENV_CONFIGURED_FX_RATE' : 'PLATFORM_CONFIGURED_DEFAULT_135',
    timestamp: new Date().toISOString(),
  };
}

function getTbConfig(key: string, fallback: string): string {
  try {
    const r = moneyBridgeDb
      .prepare('SELECT config_value FROM tb_config WHERE config_key = ?')
      .get(key) as { config_value: string } | undefined;
    return r ? r.config_value : fallback;
  } catch {
    return fallback;
  }
}

function setTbConfig(key: string, value: string): void {
  moneyBridgeDb
    .prepare(
      `INSERT INTO tb_config (config_key, config_value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(config_key) DO UPDATE SET config_value = excluded.config_value, updated_at = datetime('now')`
    )
    .run(key, value);
}

export function initThreeBrokerTables(): void {
  if (tbInitialized) return;

  moneyBridgeDb.exec(`
    CREATE TABLE IF NOT EXISTS tb_config (
      config_key TEXT PRIMARY KEY,
      config_value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tb_source_registry (
      source_uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      source_type TEXT NOT NULL,
      base_url TEXT NOT NULL,
      country_scope TEXT NOT NULL,
      rate_limit_per_hour INTEGER NOT NULL DEFAULT 12,
      reliability_score INTEGER NOT NULL DEFAULT 80,
      enabled INTEGER NOT NULL DEFAULT 1,
      robots_or_terms_note TEXT NOT NULL,
      last_checked_at TEXT,
      last_status TEXT DEFAULT 'ready',
      last_error TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS tb_global_opportunities (
      opp_uid TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category_group TEXT NOT NULL DEFAULT 'products',
      subcategory TEXT NOT NULL DEFAULT 'general',
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      market_region TEXT NOT NULL DEFAULT 'East Africa',
      supplier_name TEXT NOT NULL,
      product_or_service TEXT NOT NULL,
      available_quantity TEXT NOT NULL DEFAULT 'Confirm with supplier',
      published_price REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'ETB',
      price_etb REAL NOT NULL DEFAULT 0,
      public_contact_method TEXT NOT NULL DEFAULT '',
      discovered_at TEXT DEFAULT (datetime('now')),
      last_checked_at TEXT DEFAULT (datetime('now')),
      source_reliability INTEGER NOT NULL DEFAULT 80,
      verification_status TEXT NOT NULL DEFAULT 'verified',
      opportunity_score REAL NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'awaiting_matching',
      owner_agent TEXT NOT NULL DEFAULT 'global_scout',
      duplicate_of TEXT NOT NULL DEFAULT '',
      is_existing_priority INTEGER NOT NULL DEFAULT 0,
      UNIQUE(source_name, title, supplier_name)
    );

    CREATE TABLE IF NOT EXISTS tb_customer_requirements (
      req_uid TEXT PRIMARY KEY,
      organization_name TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      market_region TEXT NOT NULL DEFAULT 'East Africa',
      required_item TEXT NOT NULL,
      specs_and_quantity TEXT NOT NULL DEFAULT '',
      quantity_num INTEGER NOT NULL DEFAULT 1,
      stated_budget REAL NOT NULL DEFAULT 0,
      budget_currency TEXT NOT NULL DEFAULT 'ETB',
      budget_etb REAL NOT NULL DEFAULT 0,
      delivery_location TEXT NOT NULL DEFAULT 'Addis Ababa',
      purchase_timeline TEXT NOT NULL DEFAULT 'Immediate',
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      public_contact_channel TEXT NOT NULL DEFAULT '',
      demand_evidence TEXT NOT NULL DEFAULT '',
      confidence_score REAL NOT NULL DEFAULT 75,
      lawful_basis TEXT NOT NULL DEFAULT 'Explicit inquiry / public RFQ',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      opt_out INTEGER NOT NULL DEFAULT 0,
      matched_opp_uid TEXT NOT NULL DEFAULT '',
      reverse_scout_requested INTEGER NOT NULL DEFAULT 0,
      owner_agent TEXT NOT NULL DEFAULT 'customer_hunter',
      discovered_at TEXT DEFAULT (datetime('now')),
      UNIQUE(source_name, required_item, organization_name)
    );

    CREATE TABLE IF NOT EXISTS tb_broker_deals (
      deal_uid TEXT PRIMARY KEY,
      attribution_id TEXT NOT NULL,
      opp_uid TEXT NOT NULL,
      req_uid TEXT NOT NULL,
      title TEXT NOT NULL,
      country_corridor TEXT NOT NULL DEFAULT 'Ethiopia Domestic',
      market_region TEXT NOT NULL DEFAULT 'East Africa',
      supplier_name TEXT NOT NULL,
      supplier_contact TEXT NOT NULL DEFAULT '',
      buyer_organization TEXT NOT NULL,
      buyer_contact TEXT NOT NULL DEFAULT '',
      buyer_intro_approved INTEGER NOT NULL DEFAULT 0,
      supplier_confirmed_stock INTEGER NOT NULL DEFAULT 0,
      supplier_confirmed_commission INTEGER NOT NULL DEFAULT 0,
      missing_info TEXT NOT NULL DEFAULT '',
      priority_score REAL NOT NULL DEFAULT 50,
      close_probability INTEGER NOT NULL DEFAULT 50,
      est_days_to_close INTEGER NOT NULL DEFAULT 7,
      transaction_value_etb REAL NOT NULL DEFAULT 0,
      commission_type TEXT NOT NULL DEFAULT 'percentage_commission',
      agreed_fee_pct REAL NOT NULL DEFAULT 4,
      agreed_fee_etb REAL NOT NULL DEFAULT 0,
      payer TEXT NOT NULL DEFAULT 'supplier',
      currency TEXT NOT NULL DEFAULT 'ETB',
      agreement_evidence TEXT NOT NULL DEFAULT '',
      commission_due_etb REAL NOT NULL DEFAULT 0,
      verified_received_etb REAL NOT NULL DEFAULT 0,
      payment_gateway TEXT NOT NULL DEFAULT '',
      payment_evidence TEXT NOT NULL DEFAULT '',
      payment_date TEXT,
      dispute_status TEXT NOT NULL DEFAULT 'none',
      current_stage TEXT NOT NULL DEFAULT 'MATCHED',
      next_action TEXT NOT NULL DEFAULT '',
      owner_agent TEXT NOT NULL DEFAULT 'deal_broker',
      audit_history_json TEXT NOT NULL DEFAULT '[]',
      is_test_transaction INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tb_broker_messages (
      msg_uid TEXT PRIMARY KEY,
      deal_uid TEXT NOT NULL,
      recipient_role TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'copy_ready',
      subject TEXT NOT NULL DEFAULT '',
      body_en TEXT NOT NULL,
      body_am TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending_human_approval',
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT,
      delivery_status TEXT NOT NULL DEFAULT 'awaiting_human_approval',
      opt_out INTEGER NOT NULL DEFAULT 0,
      is_test_msg INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tb_agent_jobs (
      job_uid TEXT PRIMARY KEY,
      idempotency_key TEXT UNIQUE NOT NULL,
      agent_key TEXT NOT NULL,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      last_error TEXT NOT NULL DEFAULT '',
      next_run_at TEXT DEFAULT (datetime('now')),
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tb_activity_logs (
      log_uid TEXT PRIMARY KEY,
      agent_key TEXT NOT NULL,
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      source_or_ref TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ok',
      error_detail TEXT NOT NULL DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tb_agent_performance (
      agent_key TEXT PRIMARY KEY,
      identity_name TEXT NOT NULL,
      mission TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      runs_total INTEGER NOT NULL DEFAULT 0,
      items_processed INTEGER NOT NULL DEFAULT 0,
      errors_total INTEGER NOT NULL DEFAULT 0,
      daily_run_cap INTEGER NOT NULL DEFAULT 96,
      last_run_at TEXT,
      last_summary TEXT NOT NULL DEFAULT ''
    );
  `);

  const seedAgents = [
    [
      'global_scout',
      'AGENT ONE · FINDIT GLOBAL SCOUT',
      'Discovers verified global & Ethiopian products, services, and commercial opportunities from authorized sources without inventing data.',
    ],
    [
      'customer_hunter',
      'AGENT TWO · FINDIT CUSTOMER HUNTER',
      'Identifies real business buyers, RFQs, tenders, and FINDIT customer demand with consent and reverse-triggers supply scouts.',
    ],
    [
      'deal_broker',
      'AGENT THREE · FINDIT GLOBAL DEAL BROKER',
      'Matches supply & demand, proposes transparent commissions, enforces human outreach approval, and verifies earned FINDIT revenue.',
    ],
  ];
  const insAgent = moneyBridgeDb.prepare(
    `INSERT OR IGNORE INTO tb_agent_performance (agent_key, identity_name, mission, status, last_summary)
     VALUES (?, ?, ?, 'active', 'Initialized and ready for 24/7 brokerage cycle')`
  );
  for (const [k, n, m] of seedAgents) insAgent.run(k, n, m);

  const seedSources = [
    ['SRC-FINDIT-CATALOG', 'FINDIT ETHIO Approved Inventory & Partners', 'internal_marketplace', '/api/products', 'Ethiopia / Global', 120, 96, 'Authoritative platform listings & partner records'],
    ['SRC-FM-PARTNERS', 'FINDIT 4 Existing Selling Requirements', 'internal_partner', '/first-money', 'Ethiopia', 120, 98, 'Existing owner-curated high-value partner requirements'],
    ['SRC-MB-DEMAND', 'FINDIT Buyer Requests, RFQs & Inquiries', 'internal_demand', '/money-bridge', 'Ethiopia / Diaspora', 120, 95, 'Consented customer buying requests'],
    ['SRC-WORLDBANK-PROCUREMENT', 'World Bank Open Procurement Notices (Ethiopia & Global)', 'public_api', 'https://search.worldbank.org/api/v2/procnotices?format=json&rows=4&qterm=Ethiopia', 'Ethiopia / Global', 12, 92, 'Public World Bank Procurement Notices v2 JSON API (zero auth required)'],
    ['SRC-RELIEFWEB-PROCUREMENT', 'ReliefWeb Humanitarian Procurement Feed (v2 API)', 'public_api', 'https://api.reliefweb.int/v2/reports?appname=findit-ethio&limit=3', 'Ethiopia / Global', 6, 88, 'UN OCHA ReliefWeb v2 API (requires approved RELIEFWEB_APPNAME token)'],
    ['SRC-EBAY-BROWSE', 'eBay Browse API Global Wholesale/Retail', 'licensed_api', 'https://api.ebay.com/buy/browse/v1/item_summary/search', 'Global', 20, 90, 'Requires EBAY_APP_ID / OAuth env credential; never bypasses auth'],
  ];
  const insSrc = moneyBridgeDb.prepare(
    `INSERT OR IGNORE INTO tb_source_registry
     (source_uid, name, source_type, base_url, country_scope, rate_limit_per_hour, reliability_score, robots_or_terms_note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const row of seedSources) insSrc.run(...row);

  if (!getTbConfig('emergency_stop', '')) setTbConfig('emergency_stop', '0');
  if (!getTbConfig('schedule_interval_min', '')) setTbConfig('schedule_interval_min', '15');
  if (!getTbConfig('daily_ai_budget_usd', '')) setTbConfig('daily_ai_budget_usd', '5.00');
  if (!getTbConfig('auto_outreach_allowed', '')) setTbConfig('auto_outreach_allowed', '0');

  tbInitialized = true;
}

export function logTbActivity(params: {
  agentKey: string;
  actionType: string;
  summary: string;
  sourceOrRef?: string;
  status?: 'ok' | 'warning' | 'error' | 'awaiting_approval';
  errorDetail?: string;
}): void {
  const uid = `TBLOG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  moneyBridgeDb
    .prepare(
      `INSERT INTO tb_activity_logs (log_uid, agent_key, action_type, summary, source_or_ref, status, error_detail)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uid,
      params.agentKey,
      params.actionType,
      params.summary.slice(0, 600),
      (params.sourceOrRef || '').slice(0, 160),
      params.status || 'ok',
      (params.errorDetail || '').slice(0, 400)
    );
}

export function enqueueBrokerJob(params: {
  idempotencyKey: string;
  agentKey: BrokerAgentKey;
  jobType: string;
  payload: Record<string, unknown>;
}): { queued: boolean; jobUid: string } {
  initThreeBrokerTables();
  const existing = moneyBridgeDb
    .prepare('SELECT job_uid FROM tb_agent_jobs WHERE idempotency_key = ?')
    .get(params.idempotencyKey) as { job_uid: string } | undefined;
  if (existing) return { queued: false, jobUid: existing.job_uid };

  const jobUid = `TBJOB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  moneyBridgeDb
    .prepare(
      `INSERT INTO tb_agent_jobs (job_uid, idempotency_key, agent_key, job_type, payload_json, status)
       VALUES (?, ?, ?, ?, ?, 'queued')`
    )
    .run(jobUid, params.idempotencyKey, params.agentKey, params.jobType, JSON.stringify(params.payload));
  return { queued: true, jobUid };
}

function inferMarketRegion(country: string): string {
  const c = (country || '').toLowerCase();
  if (c.includes('ethiopia')) return 'Ethiopia';
  if (c.includes('kenya') || c.includes('djibouti') || c.includes('tanzania') || c.includes('uganda') || c.includes('rwanda')) return 'East Africa';
  if (c.includes('uae') || c.includes('dubai') || c.includes('saudi') || c.includes('turkey') || c.includes('egypt')) return 'MENA';
  if (c.includes('china') || c.includes('india') || c.includes('japan') || c.includes('korea')) return 'Asia';
  if (c.includes('germany') || c.includes('uk') || c.includes('france') || c.includes('italy') || c.includes('europe')) return 'Europe';
  if (c.includes('usa') || c.includes('united states') || c.includes('canada')) return 'Americas';
  return 'Global';
}

function tokenizeTb(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/5kva/g, '5kva 5kw hybrid solar inverter')
        .replace(/5kw/g, '5kw 5kva hybrid solar inverter')
        .replace(/inverter/g, 'inverter solar power backup')
        .replace(/generator/g, 'generator diesel power kva')
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !['for', 'and', 'the', 'with', 'in', 'to', 'of'].includes(w))
    )
  );
}

// AGENT ONE — GLOBAL SCOUT (Existing 4 selling requirements + Catalog + Authorized Public Sources)
export async function runAgentOneGlobalScout(options: { includeExternalPublicFetch?: boolean } = {}) {
  initThreeBrokerTables();
  const perf = moneyBridgeDb.prepare("SELECT status FROM tb_agent_performance WHERE agent_key = 'global_scout'").get() as { status: string } | undefined;
  if (getTbConfig('emergency_stop', '0') === '1' || perf?.status === 'paused') {
    return { skipped: true, reason: 'Agent One paused or Emergency Stop active.' };
  }

  scanAndSyncRealDealSources();
  const fx = getFxRatesSnapshot();
  let newOpps = 0;

  const upsertOpp = moneyBridgeDb.prepare(`
    INSERT INTO tb_global_opportunities (
      opp_uid, title, category_group, subcategory, source_name, source_url, country, market_region,
      supplier_name, product_or_service, available_quantity, published_price, currency, price_etb,
      public_contact_method, source_reliability, verification_status, opportunity_score,
      status, owner_agent, is_existing_priority
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'global_scout', ?)
    ON CONFLICT(source_name, title, supplier_name) DO UPDATE SET
      last_checked_at = datetime('now'),
      price_etb = CASE WHEN excluded.price_etb > 0 THEN excluded.price_etb ELSE tb_global_opportunities.price_etb END,
      opportunity_score = MAX(tb_global_opportunities.opportunity_score, excluded.opportunity_score)
  `);

  // 1. Prioritize the 4+ existing FINDIT selling requirements (dc_selling_requirements)
  const existingReqs = moneyBridgeDb
    .prepare("SELECT * FROM dc_selling_requirements WHERE status = 'active' ORDER BY updated_at DESC")
    .all() as Array<{
    req_uid: string;
    source_table: string;
    source_ref: string;
    seller_name: string;
    seller_contact: string;
    seller_verified: number;
    category_slug: string;
    title_en: string;
    asking_price_etb: number;
    moq: number;
    city: string;
    country: string;
    availability_status: string;
  }>;

  for (const r of existingReqs) {
    const oppUid = `TBOPP-${r.req_uid}`;
    const catGroup: 'products' | 'services' | 'business_opportunities' =
      /service|install/i.test(r.title_en) || r.category_slug === 'local-services'
        ? 'services'
        : r.source_table === 'fm_seller_partners'
        ? 'business_opportunities'
        : 'products';
    const isPriority = r.source_table === 'fm_seller_partners' || /solar|inverter/i.test(r.title_en) ? 1 : 0;
    const score = isPriority ? 92 : 76;

    const info = upsertOpp.run(
      oppUid,
      r.title_en,
      catGroup,
      r.category_slug || 'general',
      `FINDIT:${r.source_table}`,
      `https://ethiofindit.com/deal-connector?req=${encodeURIComponent(r.req_uid)}`,
      r.country || 'Ethiopia',
      inferMarketRegion(r.country || 'Ethiopia'),
      r.seller_name,
      r.title_en,
      r.availability_status || `MOQ ${r.moq}`,
      r.asking_price_etb,
      'ETB',
      r.asking_price_etb,
      r.seller_contact || 'FINDIT Seller Account',
      r.seller_verified ? 95 : 80,
      r.seller_verified ? 'verified' : 'needs_verification',
      score,
      'awaiting_matching',
      isPriority
    );
    if (info.changes > 0) newOpps += 1;
  }

  // 2. Pull top approved high-demand B2B & Export/Import listings from FINDIT 1,000+ catalog without duplicating
  const catalogTop = mainDb
    .prepare(
      `SELECT id, slug, title, category_slug, price_etb, wholesale_price_etb, moq, stock,
              country, seller_name, seller_phone, seller_verified
       FROM products
       WHERE approval_status = 'approved'
       ORDER BY is_featured DESC, views DESC, id DESC LIMIT 25`
    )
    .all() as Array<{
    id: number;
    slug: string;
    title: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    stock: number;
    country: string;
    seller_name: string;
    seller_phone: string;
    seller_verified: number;
  }>;

  for (const p of catalogTop) {
    const oppUid = `TBOPP-PROD-${p.id}`;
    const price = Number(p.wholesale_price_etb || p.price_etb) || 0;
    const catGroup: 'products' | 'services' | 'business_opportunities' =
      p.category_slug === 'local-services'
        ? 'services'
        : p.moq >= 5
        ? 'business_opportunities'
        : 'products';
    upsertOpp.run(
      oppUid,
      p.title,
      catGroup,
      p.category_slug || 'general',
      'FINDIT Catalog (1,000+ Listings)',
      `/product/${p.slug || p.id}`,
      p.country || 'Ethiopia',
      inferMarketRegion(p.country || 'Ethiopia'),
      p.seller_name || 'FINDIT ETHIO Merchant',
      p.title,
      p.stock > 0 ? `${p.stock} units · MOQ ${p.moq}` : `MOQ ${p.moq} (confirm stock)`,
      price,
      'ETB',
      price,
      p.seller_phone || 'FINDIT Platform Inquiry',
      p.seller_verified ? 92 : 78,
      p.seller_verified ? 'verified' : 'needs_verification',
      /solar|inverter|hilux|generator/i.test(p.title) ? 89 : 74,
      'awaiting_matching',
      0
    );
  }

  // Stamp verified status for live internal DB sources
  moneyBridgeDb
    .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = 'ok (live DB)', last_error = '' WHERE source_uid IN ('SRC-FINDIT-CATALOG', 'SRC-FM-PARTNERS', 'SRC-MB-DEMAND')")
    .run();

  // 3. Optional live authorized public procurement feeds (World Bank Open API + ReliefWeb v2 when approved appname configured)
  if (options.includeExternalPublicFetch) {
    try {
      const wbUrl = 'https://search.worldbank.org/api/v2/procnotices?format=json&rows=4&qterm=Ethiopia';
      const wbResp = await fetch(wbUrl, {
        headers: { Accept: 'application/json', 'User-Agent': 'FINDIT-ETHIO-GlobalScout/1.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (wbResp.ok) {
        const wbJson = (await wbResp.json()) as {
          procnotices?: Array<{
            id?: string;
            notice_type?: string;
            project_name?: string;
            project_ctry_name?: string;
            bid_description?: string;
            bid_reference_no?: string;
          }>;
        };
        let wbCount = 0;
        for (const notice of wbJson.procnotices || []) {
          const title = String(notice.bid_description || notice.project_name || '').trim();
          const noticeId = String(notice.id || '').trim();
          if (!title || !noticeId) continue;
          const countryName = String(notice.project_ctry_name || 'Ethiopia').trim();
          const oppUid = `TBOPP-WB-${noticeId.slice(0, 24)}`;
          const url = `https://projects.worldbank.org/en/projects-operations/procurement-detail/${noticeId}`;
          upsertOpp.run(
            oppUid,
            `${notice.notice_type || 'Procurement'}: ${title}`.slice(0, 180),
            'business_opportunities',
            'procurement-tenders',
            'World Bank Open Procurement Notices API',
            url,
            countryName,
            inferMarketRegion(countryName),
            `World Bank Project (${notice.bid_reference_no || noticeId})`,
            title.slice(0, 180),
            `${notice.notice_type || 'Notice'} (See tender URL)`,
            0,
            'USD',
            0,
            `Official Notice URL (${url})`,
            92,
            'verified',
            76,
            'awaiting_matching',
            0
          );
          wbCount += 1;
          newOpps += 1;
        }
        moneyBridgeDb
          .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = ?, last_error = '' WHERE source_uid = 'SRC-WORLDBANK-PROCUREMENT'")
          .run(`ok (HTTP 200 · ${wbCount} notices)`);
      } else {
        moneyBridgeDb
          .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = ?, last_error = 'Non-200 HTTP response' WHERE source_uid = 'SRC-WORLDBANK-PROCUREMENT'")
          .run(`HTTP ${wbResp.status}`);
      }
    } catch (err) {
      moneyBridgeDb
        .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = 'network_unavailable', last_error = ? WHERE source_uid = 'SRC-WORLDBANK-PROCUREMENT'")
        .run(err instanceof Error ? err.message.slice(0, 200) : 'Timeout/Offline');
    }

    const rwAppname = (process.env.RELIEFWEB_APPNAME || '').trim();
    if (!rwAppname) {
      moneyBridgeDb
        .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = 'needs_approved_appname', last_error = 'Set RELIEFWEB_APPNAME env var for ReliefWeb v2 API access.' WHERE source_uid = 'SRC-RELIEFWEB-PROCUREMENT'")
        .run();
    } else {
      try {
        const rwUrl = `https://api.reliefweb.int/v2/reports?appname=${encodeURIComponent(rwAppname)}&limit=3&preset=latest&filter[field]=country.name&filter[value]=Ethiopia`;
        const resp = await fetch(rwUrl, {
          headers: { Accept: 'application/json', 'User-Agent': 'FINDIT-ETHIO-GlobalScout/1.0' },
          signal: AbortSignal.timeout(4500),
        });
        if (resp.ok) {
          const json = (await resp.json()) as { data?: Array<{ id?: string; fields?: { title?: string; url?: string } }> };
          for (const item of json.data || []) {
            const t = String(item.fields?.title || '').trim();
            const u = String(item.fields?.url || `https://reliefweb.int/node/${item.id}`);
            if (!t) continue;
            const oppUid = `TBOPP-RW-${item.id || crypto.createHash('md5').update(t).digest('hex').slice(0, 8)}`;
            upsertOpp.run(
              oppUid,
              t.slice(0, 180),
              'business_opportunities',
              'procurement-tenders',
              'ReliefWeb Public API v2 (UN OCHA)',
              u,
              'Ethiopia',
              'Ethiopia',
              'ReliefWeb / Humanitarian Agency Public Feed',
              t.slice(0, 180),
              'Public Notice (Confirm Tender Terms)',
              0,
              'USD',
              0,
              'Public notice URL (direct organization portal)',
              86,
              'verified',
              72,
              'awaiting_matching',
              0
            );
            newOpps += 1;
          }
          moneyBridgeDb
            .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = 'ok (HTTP 200)', last_error = '' WHERE source_uid = 'SRC-RELIEFWEB-PROCUREMENT'")
            .run();
        } else {
          moneyBridgeDb
            .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = ?, last_error = 'Non-200 HTTP response' WHERE source_uid = 'SRC-RELIEFWEB-PROCUREMENT'")
            .run(`HTTP ${resp.status}`);
        }
      } catch (err) {
        moneyBridgeDb
          .prepare("UPDATE tb_source_registry SET last_checked_at = datetime('now'), last_status = 'network_unavailable', last_error = ? WHERE source_uid = 'SRC-RELIEFWEB-PROCUREMENT'")
          .run(err instanceof Error ? err.message.slice(0, 200) : 'Timeout/Offline');
      }
    }
  }

  moneyBridgeDb
    .prepare(
      `UPDATE tb_agent_performance
       SET runs_total = runs_total + 1,
           items_processed = (SELECT COUNT(*) FROM tb_global_opportunities WHERE verification_status != 'duplicate'),
           last_run_at = datetime('now'),
           last_summary = ?
       WHERE agent_key = 'global_scout'`
    )
    .run(`Audited FINDIT priority selling requirements + ${catalogTop.length} catalog listings (FX 1 USD=${fx.usdToEtb} ETB).`);

  logTbActivity({
    agentKey: 'global_scout',
    actionType: 'DISCOVER_SUPPLY',
    summary: `Global Scout verified existing selling requirements & catalog supply (${newOpps} new/updated). Notified Customer Hunter.`,
    sourceOrRef: 'SRC-FM-PARTNERS',
    status: 'ok',
  });

  // Notify Agent Two via persistent job queue (idempotent per hour window)
  const hourBucket = new Date().toISOString().slice(0, 13);
  enqueueBrokerJob({
    idempotencyKey: `HUNTER-MATCH-${hourBucket}`,
    agentKey: 'customer_hunter',
    jobType: 'HUNT_DEMAND_FOR_SUPPLY',
    payload: { trigger: 'global_scout', newOpps },
  });

  return { skipped: false, newOpps, fx };
}

// AGENT TWO — GLOBAL CUSTOMER HUNTER (Forward + Reverse Demand Discovery)
export function runAgentTwoCustomerHunter() {
  initThreeBrokerTables();
  const perf = moneyBridgeDb.prepare("SELECT status FROM tb_agent_performance WHERE agent_key = 'customer_hunter'").get() as { status: string } | undefined;
  if (getTbConfig('emergency_stop', '0') === '1' || perf?.status === 'paused') {
    return { skipped: true, reason: 'Agent Two paused or Emergency Stop active.' };
  }

  const upsertCust = moneyBridgeDb.prepare(`
    INSERT INTO tb_customer_requirements (
      req_uid, organization_name, country, market_region, required_item, specs_and_quantity,
      quantity_num, stated_budget, budget_currency, budget_etb, delivery_location,
      purchase_timeline, source_name, source_url, public_contact_channel, demand_evidence,
      confidence_score, lawful_basis, consent_granted
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_name, required_item, organization_name) DO UPDATE SET
      budget_etb = CASE WHEN excluded.budget_etb > 0 THEN excluded.budget_etb ELSE tb_customer_requirements.budget_etb END
  `);

  let synced = 0;

  // 1. Existing real customer requirements from FINDIT Money Bridge, RFQs & Inquiries (e.g. MBR-A7CFE966)
  const buyers = moneyBridgeDb
    .prepare('SELECT * FROM dc_potential_buyers WHERE opt_out = 0 ORDER BY created_at DESC')
    .all() as Array<{
    buyer_uid: string;
    source_table: string;
    source_ref: string;
    buyer_name: string;
    buyer_contact: string;
    buyer_city: string;
    buyer_country: string;
    wanted_product: string;
    quantity: number;
    budget_etb: number;
    consent_granted: number;
    notes: string;
  }>;

  for (const b of buyers) {
    const reqUid = `TBREQ-${b.source_ref}`;
    const info = upsertCust.run(
      reqUid,
      b.buyer_name,
      b.buyer_country || 'Ethiopia',
      inferMarketRegion(b.buyer_country || 'Ethiopia'),
      b.wanted_product,
      `${b.notes || b.wanted_product} · Qty ${b.quantity}`,
      Math.max(1, Number(b.quantity) || 1),
      b.budget_etb,
      'ETB',
      b.budget_etb,
      b.buyer_city || 'Addis Ababa',
      'Immediate (Active Request)',
      `FINDIT:${b.source_table}`,
      `/money-bridge?request=${encodeURIComponent(b.source_ref)}`,
      b.buyer_contact || 'Platform Consented Buyer Channel',
      `Direct buyer request ${b.source_ref}: "${b.notes || b.wanted_product}" in ${b.buyer_city}, Qty ${b.quantity}, Budget ${b.budget_etb.toLocaleString()} ETB.`,
      b.consent_granted ? 94 : 65,
      'Direct buyer consent_granted=1',
      b.consent_granted ? 1 : 0
    );
    if (info.changes > 0) synced += 1;
  }

  // 2. Reverse workflow check: if a buyer requirement has no strong supply match, enqueue REVERSE_SUPPLY_SEARCH for Global Scout
  const reqs = moneyBridgeDb
    .prepare('SELECT * FROM tb_customer_requirements WHERE opt_out = 0')
    .all() as TbCustomerRequirementRow[];
  const opps = moneyBridgeDb
    .prepare("SELECT * FROM tb_global_opportunities WHERE verification_status != 'duplicate'")
    .all() as TbOpportunityRow[];

  let reverseQueued = 0;
  let matchedCount = 0;

  for (const req of reqs) {
    const reqTok = tokenizeTb(`${req.required_item} ${req.specs_and_quantity}`);
    let bestOpp: TbOpportunityRow | null = null;
    let bestScore = 0;

    for (const opp of opps) {
      const oppTok = tokenizeTb(`${opp.title} ${opp.product_or_service} ${opp.subcategory}`);
      const overlap = reqTok.filter((t) => oppTok.includes(t));
      if (overlap.length === 0) continue;
      let score = Math.min(75, overlap.length * 17);
      const totalEst = (opp.price_etb || 0) * Math.max(1, req.quantity_num);
      const ratio = req.budget_etb > 0 && totalEst > 0 ? totalEst / req.budget_etb : 1;
      if (ratio >= 0.4 && ratio <= 1.2) score += 16;
      else if (ratio > 4) score -= 25;
      if (opp.verification_status === 'verified') score += 6;
      if (opp.country.toLowerCase() === req.country.toLowerCase()) score += 4;
      if (score > bestScore) {
        bestScore = score;
        bestOpp = opp;
      }
    }

    if (bestOpp && bestScore >= 40) {
      moneyBridgeDb
        .prepare("UPDATE tb_customer_requirements SET matched_opp_uid = ? WHERE req_uid = ?")
        .run(bestOpp.opp_uid, req.req_uid);
      moneyBridgeDb
        .prepare("UPDATE tb_global_opportunities SET status = 'matched' WHERE opp_uid = ?")
        .run(bestOpp.opp_uid);
      matchedCount += 1;

      enqueueBrokerJob({
        idempotencyKey: `BROKER-PREP-${req.req_uid}-${bestOpp.opp_uid}`,
        agentKey: 'deal_broker',
        jobType: 'EVALUATE_AND_STAGE_DEAL',
        payload: { reqUid: req.req_uid, oppUid: bestOpp.opp_uid, matchScore: bestScore },
      });
    } else if (req.reverse_scout_requested === 0) {
      enqueueBrokerJob({
        idempotencyKey: `REVERSE-SCOUT-${req.req_uid}`,
        agentKey: 'global_scout',
        jobType: 'REVERSE_SUPPLY_SEARCH',
        payload: { reqUid: req.req_uid, query: req.required_item, country: req.country },
      });
      moneyBridgeDb
        .prepare('UPDATE tb_customer_requirements SET reverse_scout_requested = 1 WHERE req_uid = ?')
        .run(req.req_uid);
      reverseQueued += 1;
    }
  }

  moneyBridgeDb
    .prepare(
      `UPDATE tb_agent_performance
       SET runs_total = runs_total + 1,
           items_processed = (SELECT COUNT(*) FROM tb_customer_requirements WHERE opt_out = 0),
           last_run_at = datetime('now'),
           last_summary = ?
       WHERE agent_key = 'customer_hunter'`
    )
    .run(`Synced ${reqs.length} customer requirement(s), matched ${matchedCount} supply pairs, queued ${reverseQueued} reverse scout job(s).`);

  logTbActivity({
    agentKey: 'customer_hunter',
    actionType: 'HUNT_AND_MATCH_DEMAND',
    summary: `Customer Hunter matched ${matchedCount} active buyer requirement(s) to Agent One supply (${reverseQueued} reverse searches triggered).`,
    sourceOrRef: reqs[0]?.req_uid || 'MBR-A7CFE966',
    status: 'ok',
  });

  return { skipped: false, totalRequirements: reqs.length, synced, matchedCount, reverseQueued };
}

// AGENT THREE — GLOBAL DEAL BROKER (Viability, Commission Terms, Human Approval, Ledger Sync)
export function runAgentThreeDealBroker() {
  initThreeBrokerTables();
  const perf = moneyBridgeDb.prepare("SELECT status FROM tb_agent_performance WHERE agent_key = 'deal_broker'").get() as { status: string } | undefined;
  if (getTbConfig('emergency_stop', '0') === '1' || perf?.status === 'paused') {
    return { skipped: true, reason: 'Agent Three paused or Emergency Stop active.' };
  }

  const matchedReqs = moneyBridgeDb
    .prepare("SELECT * FROM tb_customer_requirements WHERE matched_opp_uid != '' AND opt_out = 0")
    .all() as TbCustomerRequirementRow[];

  let dealsCreated = 0;

  for (const req of matchedReqs) {
    const opp = moneyBridgeDb
      .prepare('SELECT * FROM tb_global_opportunities WHERE opp_uid = ?')
      .get(req.matched_opp_uid) as TbOpportunityRow | undefined;
    if (!opp) continue;

    const dealUid = `TBDEAL-${req.req_uid.replace(/^TBREQ-/, '')}-${opp.opp_uid.replace(/^TBOPP-/, '')}`.slice(0, 48);
    const existing = moneyBridgeDb
      .prepare('SELECT deal_uid FROM tb_broker_deals WHERE deal_uid = ?')
      .get(dealUid) as { deal_uid: string } | undefined;

    if (!existing) {
      const txVal = opp.price_etb > 0 ? opp.price_etb * Math.max(1, req.quantity_num) : req.budget_etb;
      const feePct = 5.0;
      const feeEtb = Math.round(txVal * (feePct / 100));
      const attrId = `ATTR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const priorityScore = Math.min(99, Math.round((req.confidence_score * 0.45) + (opp.opportunity_score * 0.45) + 9));
      const nowIso = new Date().toISOString();
      const audit = [
        {
          stage: 'SUPPLY_OR_DEMAND_FOUND',
          timestamp: nowIso,
          agent: 'AGENT ONE + TWO',
          note: `Supply ${opp.opp_uid} matched with Buyer Requirement ${req.req_uid}`,
        },
        {
          stage: 'MATCHED',
          timestamp: nowIso,
          agent: 'AGENT THREE · GLOBAL DEAL BROKER',
          note: `Commission proposal drafted: ${feePct}% (${feeEtb.toLocaleString()} ETB) on ${txVal.toLocaleString()} ETB est. transaction.`,
        },
      ];

      moneyBridgeDb
        .prepare(
          `INSERT INTO tb_broker_deals (
            deal_uid, attribution_id, opp_uid, req_uid, title, country_corridor, market_region,
            supplier_name, supplier_contact, buyer_organization, buyer_contact,
            buyer_intro_approved, supplier_confirmed_stock, supplier_confirmed_commission,
            missing_info, priority_score, close_probability, est_days_to_close,
            transaction_value_etb, commission_type, agreed_fee_pct, agreed_fee_etb,
            payer, currency, agreement_evidence, commission_due_etb, current_stage,
            next_action, owner_agent, audit_history_json, is_test_transaction
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, 78, 3, ?, 'percentage_commission', ?, ?, 'supplier', 'ETB', 'Proposed terms awaiting supplier written acceptance', 0, 'MATCHED', ?, 'deal_broker', ?, 0)`
        )
        .run(
          dealUid,
          attrId,
          opp.opp_uid,
          req.req_uid,
          `${opp.title} -> ${req.organization_name} (${req.delivery_location})`,
          `${opp.country} -> ${req.delivery_location}`,
          opp.market_region,
          opp.supplier_name,
          opp.public_contact_method,
          req.organization_name,
          req.public_contact_channel,
          'Needs written supplier stock/dispatch confirmation & buyer introduction approval.',
          priorityScore,
          txVal,
          feePct,
          feeEtb,
          `Human-approve initial Supplier confirmation outreach for ${opp.supplier_name} (${dealUid}).`,
          JSON.stringify(audit)
        );

      ensureBrokerOutreachDrafts(dealUid);

      try {
        recordAuthoritativeLedgerEntry({
          channelCode: 'B',
          requestUid: dealUid,
          sourceReference: `${dealUid} · ${opp.title}`,
          country: req.country,
          corridor: `${opp.country} -> ${req.delivery_location}`,
          stage: 'forecast',
          amountEtb: feeEtb,
          notes: `Three-Broker forecast commission (${feePct}% on ${txVal.toLocaleString()} ETB). Excluded from realized cash.`,
        });
      } catch {
        // Non-fatal
      }

      dealsCreated += 1;
    }
  }

  const pendingApprovals = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM tb_broker_messages WHERE approval_status = 'pending_human_approval' AND is_test_msg = 0")
      .get() as { c: number }
  ).c;

  const totalDeals = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM tb_broker_deals WHERE is_test_transaction = 0').get() as { c: number }
  ).c;

  moneyBridgeDb
    .prepare(
      `UPDATE tb_agent_performance
       SET runs_total = runs_total + 1,
           items_processed = ?,
           last_run_at = datetime('now'),
           last_summary = ?
       WHERE agent_key = 'deal_broker'`
    )
    .run(totalDeals, `Managing ${totalDeals} active commercial deal(s); ${pendingApprovals} outreach draft(s) awaiting mandatory human approval.`);

  logTbActivity({
    agentKey: 'deal_broker',
    actionType: 'BROKER_PIPELINE_SYNC',
    summary: `Deal Broker managing ${totalDeals} active deal(s) (${dealsCreated} newly staged). ${pendingApprovals} message(s) queued for human approval.`,
    sourceOrRef: matchedReqs[0]?.req_uid || '',
    status: pendingApprovals > 0 ? 'awaiting_approval' : 'ok',
  });

  return { skipped: false, dealsCreated, totalDeals, pendingApprovals };
}

function ensureBrokerOutreachDrafts(dealUid: string): void {
  const deal = moneyBridgeDb.prepare('SELECT * FROM tb_broker_deals WHERE deal_uid = ?').get(dealUid) as TbBrokerDealRow | undefined;
  if (!deal) return;

  const hasSupplierMsg = moneyBridgeDb
    .prepare("SELECT msg_uid FROM tb_broker_messages WHERE deal_uid = ? AND recipient_role = 'supplier' LIMIT 1")
    .get(dealUid);
  if (!hasSupplierMsg) {
    moneyBridgeDb
      .prepare(
        `INSERT INTO tb_broker_messages (msg_uid, deal_uid, recipient_role, channel, subject, body_en, body_am, approval_status, delivery_status, is_test_msg)
         VALUES (?, ?, 'supplier', 'copy_ready', ?, ?, ?, 'pending_human_approval', 'awaiting_human_approval', ?)`
      )
      .run(
        `TBMSG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        dealUid,
        `FINDIT Global Brokerage Order & Commission Confirmation (${deal.deal_uid})`,
        `Dear ${deal.supplier_name},\n\nFINDIT ETHIO Global Brokerage has a verified buyer inquiry (${deal.buyer_organization}) seeking "${deal.title}" (${deal.country_corridor}).\n- Estimated Transaction Value: ${deal.transaction_value_etb.toLocaleString()} ETB\n- Proposed FINDIT Commission (${deal.commission_type}): ${deal.agreed_fee_pct}% (${deal.agreed_fee_etb.toLocaleString()} ETB) payable upon verified transaction completion.\n\nPlease confirm current availability, unit price, and consent to proceed.\nAttribution ID: ${deal.attribution_id}`,
        `ሰላም ${deal.supplier_name}፣\n\nበFINDIT ዓለም አቀፍ ደላላ አውታረመረብ በኩል የተረጋገጠ ገዢ (${deal.buyer_organization}) ለ"${deal.title}" ትዕዛዝ ቀርቧል።\n- የግብይት ግምት፡ ${deal.transaction_value_etb.toLocaleString()} ብር\n- የFINDIT ኮሚሽን (${deal.agreed_fee_pct}%)፡ ${deal.agreed_fee_etb.toLocaleString()} ብር\n\nእባክዎን የዕቃውን መገኘትና የኮሚሽን ስምምነቱን ያረጋግጡ። መለያ፡ ${deal.attribution_id}`,
        deal.is_test_transaction
      );
  }

  const hasBuyerMsg = moneyBridgeDb
    .prepare("SELECT msg_uid FROM tb_broker_messages WHERE deal_uid = ? AND recipient_role = 'buyer' LIMIT 1")
    .get(dealUid);
  if (!hasBuyerMsg) {
    moneyBridgeDb
      .prepare(
        `INSERT INTO tb_broker_messages (msg_uid, deal_uid, recipient_role, channel, subject, body_en, body_am, approval_status, delivery_status, is_test_msg)
         VALUES (?, ?, 'buyer', 'copy_ready', ?, ?, ?, 'pending_human_approval', 'awaiting_human_approval', ?)`
      )
      .run(
        `TBMSG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        dealUid,
        `FINDIT Supplier Introduction & Quote Request (${deal.deal_uid})`,
        `Hello ${deal.buyer_organization},\n\nFINDIT Deal Broker verified supplier match "${deal.supplier_name}" for your requirement (${deal.country_corridor}).\n- Total Estimated Value: ${deal.transaction_value_etb.toLocaleString()} ETB\n\nDo we have your permission to formally introduce ${deal.supplier_name} and share quotation terms? Reply YES to approve.\nReference: ${deal.attribution_id}`,
        `ሰላም ${deal.buyer_organization}፣\n\nየጠየቁትን ፍላጎት ከተረጋገጠ አቅራቢ "${deal.supplier_name}" ጋር አገናኝተናል (ግምት ${deal.transaction_value_etb.toLocaleString()} ብር)።\nአቅራቢውን በይፋ እንድናስተዋውቅዎ ፈቃድዎን ያረጋግጡን። መለያ፡ ${deal.attribution_id}`,
        deal.is_test_transaction
      );
  }
}

// Persistent Job Queue Runner (supports recovery of interrupted jobs — TEST H)
export async function processBrokerJobQueue(limit = 5): Promise<{ processed: number; recoveredInterrupted: number; results: Array<{ jobUid: string; status: string }> }> {
  initThreeBrokerTables();
  if (getTbConfig('emergency_stop', '0') === '1') {
    return { processed: 0, recoveredInterrupted: 0, results: [] };
  }

  const jobs = moneyBridgeDb
    .prepare(
      `SELECT * FROM tb_agent_jobs
       WHERE status IN ('queued', 'interrupted', 'failed') AND attempts < max_attempts
       ORDER BY CASE WHEN status = 'interrupted' THEN 0 ELSE 1 END, created_at ASC
       LIMIT ?`
    )
    .all(limit) as TbAgentJobRow[];

  let processed = 0;
  let recoveredInterrupted = 0;
  const results: Array<{ jobUid: string; status: string }> = [];

  for (const job of jobs) {
    const wasInterrupted = job.status === 'interrupted';
    moneyBridgeDb
      .prepare("UPDATE tb_agent_jobs SET status = 'running', attempts = attempts + 1, updated_at = datetime('now') WHERE job_uid = ?")
      .run(job.job_uid);

    try {
      if (job.job_type === 'HUNT_DEMAND_FOR_SUPPLY' || job.agent_key === 'customer_hunter') {
        runAgentTwoCustomerHunter();
      } else if (job.job_type === 'REVERSE_SUPPLY_SEARCH' || job.agent_key === 'global_scout') {
        await runAgentOneGlobalScout({ includeExternalPublicFetch: false });
      } else if (job.agent_key === 'deal_broker') {
        runAgentThreeDealBroker();
      }

      moneyBridgeDb
        .prepare("UPDATE tb_agent_jobs SET status = 'completed', last_error = '', updated_at = datetime('now') WHERE job_uid = ?")
        .run(job.job_uid);
      if (wasInterrupted) recoveredInterrupted += 1;
      processed += 1;
      results.push({ jobUid: job.job_uid, status: 'completed' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      moneyBridgeDb
        .prepare("UPDATE tb_agent_jobs SET status = 'failed', last_error = ?, updated_at = datetime('now') WHERE job_uid = ?")
        .run(msg.slice(0, 400), job.job_uid);
      results.push({ jobUid: job.job_uid, status: 'failed' });
    }
  }

  return { processed, recoveredInterrupted, results };
}

export async function runFullThreeBrokerCycle(options: { includeExternalPublicFetch?: boolean; trigger?: string } = {}) {
  initThreeBrokerTables();
  if (getTbConfig('emergency_stop', '0') === '1') {
    return { ok: false, skipped: true, reason: 'Emergency Stop active.' };
  }
  const startedAt = Date.now();
  const a1 = await runAgentOneGlobalScout({ includeExternalPublicFetch: Boolean(options.includeExternalPublicFetch) });
  const a2 = runAgentTwoCustomerHunter();
  const a3 = runAgentThreeDealBroker();
  const q = await processBrokerJobQueue(8);

  setTbConfig('last_cycle_at', new Date().toISOString());
  setTbConfig('last_cycle_trigger', options.trigger || 'manual');

  return {
    ok: true,
    durationMs: Date.now() - startedAt,
    agentOne: a1,
    agentTwo: a2,
    agentThree: a3,
    jobQueue: q,
  };
}

export function advanceThreeBrokerDealStage(params: {
  dealUid: string;
  targetStage: ThreeBrokerStage;
  actor: string;
  evidence: string;
  agreedFeePct?: number;
  agreedFeeEtb?: number;
  commissionType?: BrokerCommissionType;
  payer?: 'supplier' | 'buyer' | 'split';
  agreementEvidence?: string;
  paymentGateway?: string;
  paymentEvidence?: string;
  buyerIntroApproved?: boolean;
  supplierConfirmedStock?: boolean;
  supplierConfirmedCommission?: boolean;
  disputeStatus?: 'none' | 'open' | 'resolved' | 'cancelled';
}): { ok: true; deal: TbBrokerDealRow } | { ok: false; error: string } {
  initThreeBrokerTables();
  if (!THREE_BROKER_STAGES.includes(params.targetStage)) {
    return { ok: false, error: `Invalid stage: ${params.targetStage}` };
  }
  const deal = moneyBridgeDb.prepare('SELECT * FROM tb_broker_deals WHERE deal_uid = ?').get(params.dealUid) as
    | TbBrokerDealRow
    | undefined;
  if (!deal) return { ok: false, error: `Deal ${params.dealUid} not found.` };

  const ev = (params.evidence || '').trim();
  if (ev.length < 3) return { ok: false, error: 'Audit evidence (>= 3 chars) is required.' };

  let commDue = Number(deal.commission_due_etb) || 0;
  let verifiedEtb = Number(deal.verified_received_etb) || 0;
  let payDate = deal.payment_date;
  const feeEtb = Number(params.agreedFeeEtb ?? deal.agreed_fee_etb) || deal.agreed_fee_etb;
  const payGateway = (params.paymentGateway ?? deal.payment_gateway).trim();
  const payEv = (params.paymentEvidence ?? deal.payment_evidence).trim();

  const buyerApproved = params.buyerIntroApproved ?? Boolean(deal.buyer_intro_approved);
  const supStock = params.supplierConfirmedStock ?? Boolean(deal.supplier_confirmed_stock);
  const supComm = params.supplierConfirmedCommission ?? Boolean(deal.supplier_confirmed_commission);

  if (['COMMISSION_DUE', 'TRANSACTION_EVIDENCE'].includes(params.targetStage)) {
    commDue = feeEtb;
  }

  if (params.targetStage === 'PAYMENT_VERIFIED') {
    if (!payEv || payEv.length < 5) {
      return { ok: false, error: 'Verified payment evidence/reference (>= 5 chars) required for PAYMENT_VERIFIED.' };
    }
    const gw = payGateway || (deal.is_test_transaction ? 'TEST_SIMULATION_GATEWAY' : 'Telebirr');
    verifiedEtb = feeEtb;
    commDue = 0;
    payDate = new Date().toISOString();

    if (deal.is_test_transaction === 0) {
      const ledgerRes = confirmAuthoritativePayment({
        channelCode: 'B',
        requestUid: deal.deal_uid,
        sourceReference: `${deal.attribution_id} · ${deal.title}`,
        country: deal.country_corridor.split('->')[0]?.trim() || 'Ethiopia',
        corridor: deal.country_corridor,
        amountEtb: verifiedEtb,
        paymentGateway: gw,
        paymentReference: payEv,
        verifiedBy: params.actor,
        notes: `Three-Broker verified commission (${ev})`,
      });
      if (!ledgerRes.ok) return { ok: false, error: ledgerRes.error };
    }
  }

  let history: Array<{ stage: string; timestamp: string; agent: string; note: string }> = [];
  try {
    history = JSON.parse(deal.audit_history_json || '[]');
    if (!Array.isArray(history)) history = [];
  } catch {
    history = [];
  }
  history.push({
    stage: params.targetStage,
    timestamp: new Date().toISOString(),
    agent: params.actor,
    note: ev,
  });

  moneyBridgeDb
    .prepare(
      `UPDATE tb_broker_deals
       SET current_stage = ?,
           commission_type = ?,
           agreed_fee_pct = ?,
           agreed_fee_etb = ?,
           payer = ?,
           agreement_evidence = ?,
           commission_due_etb = ?,
           verified_received_etb = ?,
           payment_gateway = ?,
           payment_evidence = ?,
           payment_date = ?,
           buyer_intro_approved = ?,
           supplier_confirmed_stock = ?,
           supplier_confirmed_commission = ?,
           dispute_status = ?,
           audit_history_json = ?,
           updated_at = datetime('now')
       WHERE deal_uid = ?`
    )
    .run(
      params.targetStage,
      params.commissionType || deal.commission_type,
      Number(params.agreedFeePct ?? deal.agreed_fee_pct) || deal.agreed_fee_pct,
      feeEtb,
      params.payer || deal.payer,
      (params.agreementEvidence ?? deal.agreement_evidence).trim(),
      commDue,
      verifiedEtb,
      payGateway || deal.payment_gateway,
      payEv || deal.payment_evidence,
      payDate,
      buyerApproved ? 1 : 0,
      supStock ? 1 : 0,
      supComm ? 1 : 0,
      params.disputeStatus || deal.dispute_status,
      JSON.stringify(history.slice(-40)),
      deal.deal_uid
    );

  return {
    ok: true,
    deal: moneyBridgeDb.prepare('SELECT * FROM tb_broker_deals WHERE deal_uid = ?').get(deal.deal_uid) as TbBrokerDealRow,
  };
}

export function getThreeBrokerOverview(isAdmin: boolean) {
  initThreeBrokerTables();
  // Ensure existing priority opportunities & MBR-A7CFE966 are synced cleanly on read if empty
  const oppCount = (moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM tb_global_opportunities').get() as { c: number }).c;
  if (oppCount === 0) {
    runAgentTwoCustomerHunter();
    runAgentThreeDealBroker();
  }

  const fx = getFxRatesSnapshot();
  const opportunities = moneyBridgeDb
    .prepare('SELECT * FROM tb_global_opportunities ORDER BY is_existing_priority DESC, opportunity_score DESC, discovered_at DESC LIMIT 80')
    .all() as TbOpportunityRow[];
  const requirements = moneyBridgeDb
    .prepare('SELECT * FROM tb_customer_requirements ORDER BY confidence_score DESC, discovered_at DESC LIMIT 80')
    .all() as TbCustomerRequirementRow[];
  const deals = moneyBridgeDb
    .prepare('SELECT * FROM tb_broker_deals ORDER BY is_test_transaction ASC, priority_score DESC, updated_at DESC LIMIT 80')
    .all() as TbBrokerDealRow[];
  const messages = moneyBridgeDb
    .prepare('SELECT * FROM tb_broker_messages ORDER BY created_at DESC LIMIT 80')
    .all() as TbBrokerMessageRow[];
  const jobs = moneyBridgeDb
    .prepare('SELECT * FROM tb_agent_jobs ORDER BY created_at DESC LIMIT 40')
    .all() as TbAgentJobRow[];
  const logs = moneyBridgeDb
    .prepare('SELECT * FROM tb_activity_logs ORDER BY created_at DESC LIMIT 60')
    .all() as Array<{ log_uid: string; agent_key: string; action_type: string; summary: string; source_or_ref: string; status: string; error_detail: string; created_at: string }>;
  const sources = moneyBridgeDb
    .prepare('SELECT * FROM tb_source_registry ORDER BY reliability_score DESC')
    .all();
  const agents = moneyBridgeDb
    .prepare('SELECT * FROM tb_agent_performance ORDER BY agent_key ASC')
    .all();

  const authSummary = getAuthoritativeRevenueSummary();
  const realDeals = deals.filter((d) => d.is_test_transaction === 0);
  const testDeals = deals.filter((d) => d.is_test_transaction === 1);

  const potentialEtb = realDeals
    .filter((d) => !['COMMISSION_DUE', 'PAYMENT_VERIFIED'].includes(d.current_stage) && d.dispute_status !== 'cancelled')
    .reduce((a, d) => a + (Number(d.agreed_fee_etb) || 0), 0);
  const commissionDueEtb = realDeals
    .filter((d) => d.current_stage === 'COMMISSION_DUE' && d.dispute_status !== 'cancelled')
    .reduce((a, d) => a + (Number(d.commission_due_etb || d.agreed_fee_etb) || 0), 0);
  const verifiedReceivedEtb = authSummary.totals.confirmedPaymentsEtb;

  const regionCounts: Record<string, { opportunities: number; buyers: number; deals: number }> = {};
  for (const r of ['Ethiopia', 'East Africa', 'MENA', 'Europe', 'Asia', 'Americas', 'Global']) {
    regionCounts[r] = { opportunities: 0, buyers: 0, deals: 0 };
  }
  for (const o of opportunities) {
    const reg = regionCounts[o.market_region] ? o.market_region : 'Global';
    regionCounts[reg].opportunities += 1;
  }
  for (const req of requirements) {
    const reg = regionCounts[req.market_region] ? req.market_region : 'Global';
    regionCounts[reg].buyers += 1;
  }
  for (const d of realDeals) {
    const reg = regionCounts[d.market_region] ? d.market_region : 'Global';
    regionCounts[reg].deals += 1;
  }

  const mask = (v: string) => (!v ? 'Protected' : isAdmin ? v : 'Protected (Admin Sign-In Required)');

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    stages: THREE_BROKER_STAGES,
    fx,
    controls: {
      emergencyStop: getTbConfig('emergency_stop', '0') === '1',
      scheduleIntervalMin: Number(getTbConfig('schedule_interval_min', '15')) || 15,
      dailyAiBudgetUsd: Number(getTbConfig('daily_ai_budget_usd', '5')) || 5,
      autoOutreachAllowed: getTbConfig('auto_outreach_allowed', '0') === '1',
      lastCycleAt: getTbConfig('last_cycle_at', '') || null,
      lastCycleTrigger: getTbConfig('last_cycle_trigger', 'startup'),
    },
    panelMetrics: {
      scout: {
        sourcesSearched: (sources as Array<unknown>).length,
        totalOpportunities: opportunities.length,
        suppliersIdentified: new Set(opportunities.map((o) => o.supplier_name)).size,
        verifiedOpportunities: opportunities.filter((o) => o.verification_status === 'verified').length,
        awaitingMatching: opportunities.filter((o) => o.status === 'awaiting_matching').length,
      },
      hunter: {
        buyerRequirementsDiscovered: requirements.length,
        qualifiedBusinessCustomers: requirements.filter((r) => r.confidence_score >= 70 && r.consent_granted === 1).length,
        demandOpportunities: requirements.filter((r) => r.opt_out === 0).length,
        supplyDemandMatches: requirements.filter((r) => Boolean(r.matched_opp_uid)).length,
        customerResponses: realDeals.filter((d) => d.buyer_intro_approved === 1).length,
      },
      broker: {
        dealsInProgress: realDeals.filter((d) => d.current_stage !== 'PAYMENT_VERIFIED').length,
        messagesAwaitingApproval: messages.filter((m) => m.approval_status === 'pending_human_approval' && m.is_test_msg === 0).length,
        supplierAgreements: realDeals.filter((d) => d.supplier_confirmed_commission === 1).length,
        buyerIntroductions: realDeals.filter((d) => d.buyer_intro_approved === 1).length,
        negotiations: realDeals.filter((d) => ['NEGOTIATING', 'BUYER_APPROVED_INTRO', 'PARTIES_CONNECTED'].includes(d.current_stage)).length,
        completedTransactions: realDeals.filter((d) => ['TRANSACTION_EVIDENCE', 'COMMISSION_DUE', 'PAYMENT_VERIFIED'].includes(d.current_stage)).length,
        potentialCommissionEtb: potentialEtb,
        commissionDueEtb,
        verifiedReceivedEtb,
        testSimulationsCount: testDeals.length,
        truthNote: authSummary.authoritativeTruthNote,
      },
    },
    regionCounts,
    agents,
    sources,
    opportunities: opportunities.map((o) => ({ ...o, public_contact_method: mask(o.public_contact_method) })),
    requirements: requirements.map((r) => ({ ...r, public_contact_channel: mask(r.public_contact_channel) })),
    deals: deals.map((d) => ({
      ...d,
      supplier_contact: mask(d.supplier_contact),
      buyer_contact: mask(d.buyer_contact),
    })),
    messages: isAdmin
      ? messages
      : messages.map((m) => ({
          ...m,
          body_en: '[Sign in as Admin to review & approve outreach drafts]',
          body_am: '[የአስተዳዳሪ መግቢያ ያስፈልጋል]',
        })),
    jobs,
    logs,
  };
}

export function registerThreeBrokerRoutes(
  app: Express,
  deps?: { requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler }
): void {
  initThreeBrokerTables();
  const adminGuard: RequestHandler = deps?.requireRole
    ? deps.requireRole(['admin'])
    : (_req, _res, next) => next();

  app.get('/api/three-brokers/overview', (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { role?: string } }).user;
    res.json(getThreeBrokerOverview(authed?.role === 'admin'));
  });

  app.post('/api/three-brokers/cycle/run', adminGuard, async (req: Request, res: Response) => {
    const includeExternalPublicFetch = Boolean(req.body?.includeExternalPublicFetch ?? true);
    const result = await runFullThreeBrokerCycle({ includeExternalPublicFetch, trigger: 'manual' });
    res.json({ ...result, overview: getThreeBrokerOverview(true) });
  });

  app.post('/api/three-brokers/agent/control', adminGuard, (req: Request, res: Response) => {
    initThreeBrokerTables();
    const b = req.body || {};
    if (typeof b.emergencyStop === 'boolean') {
      setTbConfig('emergency_stop', b.emergencyStop ? '1' : '0');
      logTbActivity({
        agentKey: 'deal_broker',
        actionType: 'EMERGENCY_STOP',
        summary: b.emergencyStop ? 'Emergency Stop activated by Admin.' : 'Emergency Stop cleared by Admin.',
        status: b.emergencyStop ? 'warning' : 'ok',
      });
    }
    if (b.agentKey && ['global_scout', 'customer_hunter', 'deal_broker'].includes(String(b.agentKey))) {
      const nextStatus = b.status === 'paused' ? 'paused' : 'active';
      moneyBridgeDb
        .prepare('UPDATE tb_agent_performance SET status = ? WHERE agent_key = ?')
        .run(nextStatus, String(b.agentKey));
    }
    res.json({ ok: true, overview: getThreeBrokerOverview(true) });
  });

  app.post('/api/three-brokers/deals/:uid/stage', adminGuard, (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const b = req.body || {};
    const out = advanceThreeBrokerDealStage({
      dealUid: String(req.params.uid),
      targetStage: String(b.targetStage || '') as ThreeBrokerStage,
      actor,
      evidence: String(b.evidence || ''),
      agreedFeePct: b.agreedFeePct !== undefined ? Number(b.agreedFeePct) : undefined,
      agreedFeeEtb: b.agreedFeeEtb !== undefined ? Number(b.agreedFeeEtb) : undefined,
      commissionType: b.commissionType ? (String(b.commissionType) as BrokerCommissionType) : undefined,
      payer: b.payer,
      agreementEvidence: b.agreementEvidence,
      paymentGateway: b.paymentGateway,
      paymentEvidence: b.paymentEvidence,
      buyerIntroApproved: b.buyerIntroApproved,
      supplierConfirmedStock: b.supplierConfirmedStock,
      supplierConfirmedCommission: b.supplierConfirmedCommission,
      disputeStatus: b.disputeStatus,
    });
    if (!out.ok) return res.status(400).json(out);
    res.json({ ok: true, deal: out.deal, overview: getThreeBrokerOverview(true) });
  });

  app.post('/api/three-brokers/messages/:uid/decide', adminGuard, (req: Request, res: Response) => {
    initThreeBrokerTables();
    const msgUid = String(req.params.uid);
    const msg = moneyBridgeDb.prepare('SELECT * FROM tb_broker_messages WHERE msg_uid = ?').get(msgUid) as TbBrokerMessageRow | undefined;
    if (!msg) return res.status(404).json({ ok: false, error: 'Message not found.' });
    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const decline = req.body?.decision === 'decline';
    const nextApproval = decline ? 'declined' : 'approved_ready';
    const nextDelivery = decline ? 'declined_by_human' : 'approved_copy_or_manual_send_only';
    moneyBridgeDb
      .prepare(
        `UPDATE tb_broker_messages
         SET approval_status = ?, approved_by = ?, approved_at = datetime('now'), delivery_status = ?
         WHERE msg_uid = ?`
      )
      .run(nextApproval, actor, nextDelivery, msgUid);
    logTbActivity({
      agentKey: 'deal_broker',
      actionType: decline ? 'MESSAGE_DECLINED' : 'MESSAGE_APPROVED',
      summary: `${actor} marked outreach draft ${msgUid} as ${nextApproval}.`,
      sourceOrRef: msg.deal_uid,
      status: 'ok',
    });
    res.json({ ok: true, approvalStatus: nextApproval, deliveryStatus: nextDelivery, overview: getThreeBrokerOverview(true) });
  });

  app.post('/api/three-brokers/test-workflow', adminGuard, async (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const simUid = `TB-TEST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // TEST F & TEST H verification in one deterministic test endpoint
    moneyBridgeDb
      .prepare(
        `INSERT INTO tb_broker_deals (
          deal_uid, attribution_id, opp_uid, req_uid, title, country_corridor, market_region,
          supplier_name, supplier_contact, buyer_organization, buyer_contact,
          buyer_intro_approved, supplier_confirmed_stock, supplier_confirmed_commission,
          missing_info, priority_score, close_probability, est_days_to_close,
          transaction_value_etb, commission_type, agreed_fee_pct, agreed_fee_etb,
          payer, currency, agreement_evidence, commission_due_etb, current_stage,
          next_action, owner_agent, audit_history_json, is_test_transaction
        ) VALUES (?, ?, 'TEST-OPP', 'TEST-REQ', '[TEST] Cross-Border Solar Inverter Simulation', 'China -> Ethiopia', 'Ethiopia', '[TEST] Supplier Co', '+251-900-000-002', '[TEST] Buyer Corp', '+251-900-000-003', 1, 1, 1, 'None (Simulation)', 95, 90, 2, 100000, 'percentage_commission', 5, 5000, 'supplier', 'ETB', 'Simulated agreement', 5000, 'COMMISSION_DUE', 'Verify test ledger isolation', 'deal_broker', '[]', 1)`
      )
      .run(simUid, `ATTR-${simUid}`);

    advanceThreeBrokerDealStage({
      dealUid: simUid,
      targetStage: 'PAYMENT_VERIFIED',
      actor: `${actor} (Test)`,
      evidence: 'Test simulation F: verify TEST deal excluded from real ledger',
      paymentGateway: 'SIMULATION_NO_REAL_CASH',
      paymentEvidence: `TEST-PAY-${simUid}`,
    });

    // TEST H: Simulate interrupted job and resume it via worker
    const intJob = enqueueBrokerJob({
      idempotencyKey: `TEST-INTERRUPT-${simUid}`,
      agentKey: 'deal_broker',
      jobType: 'EVALUATE_AND_STAGE_DEAL',
      payload: { testInterrupt: true, simUid },
    });
    moneyBridgeDb
      .prepare("UPDATE tb_agent_jobs SET status = 'interrupted', last_error = 'Simulated worker restart' WHERE job_uid = ?")
      .run(intJob.jobUid);

    const queueRes = await processBrokerJobQueue(5);
    const realCash = getAuthoritativeRevenueSummary().totals.confirmedPaymentsEtb;

    res.json({
      ok: true,
      simUid,
      realAuthoritativeCashEtb: realCash,
      recoveredInterruptedJob: queueRes.recoveredInterrupted >= 1,
      overview: getThreeBrokerOverview(true),
    });
  });

  app.get('/api/three-brokers/worker/cron', async (req: Request, res: Response) => {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    const authHeader = String(req.headers['x-cron-secret'] || '');
    if (cronSecret && authHeader !== cronSecret) {
      return res.status(401).json({ ok: false, error: 'Unauthorized cron token.' });
    }
    const result = await runFullThreeBrokerCycle({ includeExternalPublicFetch: true, trigger: 'cron_endpoint' });
    res.json(result);
  });
}
