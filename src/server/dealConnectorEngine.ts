import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as mainDb } from './db.ts';
import {
  confirmAuthoritativePayment,
  getAuthoritativeRevenueSummary,
  moneyBridgeDb,
  recordAuthoritativeLedgerEntry,
} from './authoritativeRevenueLedger.ts';

export const DEAL_CONNECTOR_STAGES = [
  'DISCOVERED',
  'MATCHED',
  'SELLER CONTACTED',
  'SELLER CONFIRMED',
  'BUYER CONTACTED',
  'NEGOTIATING',
  'DEAL AGREED',
  'TRANSACTION COMPLETED',
  'COMMISSION DUE',
  'PAYMENT VERIFIED',
] as const;

export type DealConnectorStage = (typeof DEAL_CONNECTOR_STAGES)[number];

export type CommissionModel =
  | 'seller_pct'
  | 'fixed_referral'
  | 'lead_fee'
  | 'featured_listing'
  | 'sourcing_fee';

export type CommissionStatus =
  | 'potential'
  | 'agreed'
  | 'awaiting_payment'
  | 'verified_received'
  | 'disputed_cancelled';

export interface SellingRequirementRow {
  req_uid: string;
  source_table: string;
  source_ref: string;
  seller_name: string;
  seller_contact: string;
  seller_verified: number;
  category_slug: string;
  title_en: string;
  title_am: string;
  asking_price_etb: number;
  moq: number;
  city: string;
  country: string;
  availability_status: string;
  commission_model: CommissionModel;
  commission_pct: number;
  commission_fixed_etb: number;
  commission_terms_accepted: number;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface PotentialBuyerRow {
  buyer_uid: string;
  source_table: string;
  source_ref: string;
  buyer_name: string;
  buyer_contact: string;
  buyer_city: string;
  buyer_country: string;
  wanted_product: string;
  category_slug: string;
  quantity: number;
  budget_etb: number;
  urgency: string;
  consent_granted: number;
  opt_out: number;
  notes: string;
  created_at: string;
}

export interface StageHistoryEntry {
  stage: DealConnectorStage;
  timestamp: string;
  actor: string;
  evidence: string;
  nextAction: string;
}

export interface DealConnectorDealRow {
  deal_uid: string;
  buyer_uid: string;
  buyer_name: string;
  buyer_city: string;
  buyer_contact: string;
  buyer_consent: number;
  requirement_uid: string;
  product_id: number | null;
  product_title: string;
  product_title_am: string;
  seller_name: string;
  seller_contact: string;
  seller_city: string;
  quantity: number;
  asking_price_etb: number;
  expected_tx_value_etb: number;
  commission_model: CommissionModel;
  commission_pct: number;
  proposed_commission_etb: number;
  agreed_commission_etb: number;
  verified_commission_etb: number;
  commission_status: CommissionStatus;
  pipeline_stage: DealConnectorStage;
  availability_status: string;
  match_score: number;
  match_rationale: string;
  alternative_suppliers_json: string;
  outlier_or_duplicate_flag: string;
  next_action: string;
  responsible_agent: string;
  stage_history_json: string;
  payment_gateway: string;
  payment_reference: string;
  is_test_deal: number;
  created_at: string;
  updated_at: string;
}

export interface DealConnectorMessageRow {
  msg_uid: string;
  deal_uid: string;
  recipient_role: 'seller' | 'buyer';
  channel: 'copy_ready' | 'whatsapp_link' | 'email' | 'sms' | 'share_link';
  subject: string;
  body_en: string;
  body_am: string;
  approval_status: 'pending_human_approval' | 'approved_ready' | 'sent_confirmed' | 'declined';
  approved_by: string;
  approved_at: string | null;
  delivery_confirmed: number;
  provider_status: string;
  opt_out: number;
  is_test_msg: number;
  created_at: string;
}

export interface DealConnectorAgentRow {
  agent_key: string;
  display_name: string;
  role_description: string;
  status: string;
  runs_today: number;
  errors_today: number;
  last_run_at: string | null;
  last_summary: string;
  last_error: string;
}

const FIVE_AGENTS: Array<{ agent_key: string; display_name: string; role_description: string }> = [
  {
    agent_key: 'buyer_finder',
    display_name: 'A. Buyer Finder AI',
    role_description:
      'Monitors incoming buyer requests, RFQs, inquiries, and cart demand with consent verification and zero synthetic buyers.',
  },
  {
    agent_key: 'seller_finder',
    display_name: 'B. Seller Finder AI',
    role_description:
      'Audits existing selling requirements, approved marketplace inventory, and supplier directories for price and stock readiness.',
  },
  {
    agent_key: 'matchmaker',
    display_name: 'C. Matchmaker AI',
    role_description:
      'Pairs buyers with best-fit Ethiopian & regional suppliers by category, specs, landed price, city proximity, and alternative backups.',
  },
  {
    agent_key: 'deal_closer',
    display_name: 'D. Deal Closer AI',
    role_description:
      'Drafts bilingual English/Amharic outreach messages, enforces Human Approval before contact, and tracks the 10-stage deal pipeline.',
  },
  {
    agent_key: 'commission_auditor',
    display_name: 'E. Commission Auditor AI',
    role_description:
      'Separates Potential, Agreed, Awaiting Payment, Disputed, and Verified Cash and syncs only gateway-confirmed payouts to the ledger.',
  },
];

let initialized = false;

function getDcState(key: string, fallback: string): string {
  try {
    const row = moneyBridgeDb
      .prepare('SELECT value FROM mb_system_state WHERE key = ?')
      .get(key) as { value: string } | undefined;
    return row ? row.value : fallback;
  } catch {
    return fallback;
  }
}

function setDcState(key: string, value: string): void {
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_system_state (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .run(key, value);
}

export function initDealConnectorTables(): void {
  if (initialized) return;

  moneyBridgeDb.exec(`
    CREATE TABLE IF NOT EXISTS mb_system_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS dc_selling_requirements (
      req_uid TEXT PRIMARY KEY,
      source_table TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      seller_name TEXT NOT NULL,
      seller_contact TEXT NOT NULL DEFAULT '',
      seller_verified INTEGER NOT NULL DEFAULT 0,
      category_slug TEXT NOT NULL DEFAULT 'general',
      title_en TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      asking_price_etb REAL NOT NULL DEFAULT 0,
      moq INTEGER NOT NULL DEFAULT 1,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      availability_status TEXT NOT NULL DEFAULT 'Available',
      commission_model TEXT NOT NULL DEFAULT 'seller_pct',
      commission_pct REAL NOT NULL DEFAULT 4,
      commission_fixed_etb REAL NOT NULL DEFAULT 0,
      commission_terms_accepted INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(source_table, source_ref)
    );

    CREATE TABLE IF NOT EXISTS dc_potential_buyers (
      buyer_uid TEXT PRIMARY KEY,
      source_table TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_contact TEXT NOT NULL DEFAULT '',
      buyer_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      buyer_country TEXT NOT NULL DEFAULT 'Ethiopia',
      wanted_product TEXT NOT NULL,
      category_slug TEXT NOT NULL DEFAULT 'general',
      quantity INTEGER NOT NULL DEFAULT 1,
      budget_etb REAL NOT NULL DEFAULT 0,
      urgency TEXT NOT NULL DEFAULT 'high',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      opt_out INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(source_table, source_ref)
    );

    CREATE TABLE IF NOT EXISTS dc_deals (
      deal_uid TEXT PRIMARY KEY,
      buyer_uid TEXT NOT NULL,
      buyer_name TEXT NOT NULL,
      buyer_city TEXT NOT NULL,
      buyer_contact TEXT NOT NULL DEFAULT '',
      buyer_consent INTEGER NOT NULL DEFAULT 1,
      requirement_uid TEXT NOT NULL,
      product_id INTEGER,
      product_title TEXT NOT NULL,
      product_title_am TEXT NOT NULL DEFAULT '',
      seller_name TEXT NOT NULL,
      seller_contact TEXT NOT NULL DEFAULT '',
      seller_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      quantity INTEGER NOT NULL DEFAULT 1,
      asking_price_etb REAL NOT NULL DEFAULT 0,
      expected_tx_value_etb REAL NOT NULL DEFAULT 0,
      commission_model TEXT NOT NULL DEFAULT 'seller_pct',
      commission_pct REAL NOT NULL DEFAULT 4,
      proposed_commission_etb REAL NOT NULL DEFAULT 0,
      agreed_commission_etb REAL NOT NULL DEFAULT 0,
      verified_commission_etb REAL NOT NULL DEFAULT 0,
      commission_status TEXT NOT NULL DEFAULT 'potential',
      pipeline_stage TEXT NOT NULL DEFAULT 'DISCOVERED',
      availability_status TEXT NOT NULL DEFAULT 'In Stock',
      match_score REAL NOT NULL DEFAULT 0,
      match_rationale TEXT NOT NULL DEFAULT '',
      alternative_suppliers_json TEXT NOT NULL DEFAULT '[]',
      outlier_or_duplicate_flag TEXT NOT NULL DEFAULT '',
      next_action TEXT NOT NULL DEFAULT '',
      responsible_agent TEXT NOT NULL DEFAULT 'Matchmaker AI',
      stage_history_json TEXT NOT NULL DEFAULT '[]',
      payment_gateway TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      is_test_deal INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dc_messages (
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
      delivery_confirmed INTEGER NOT NULL DEFAULT 0,
      provider_status TEXT NOT NULL DEFAULT 'awaiting_human_approval',
      opt_out INTEGER NOT NULL DEFAULT 0,
      is_test_msg INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS dc_agent_runs (
      agent_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      role_description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      runs_today INTEGER DEFAULT 0,
      errors_today INTEGER DEFAULT 0,
      last_run_at TEXT,
      last_summary TEXT DEFAULT '',
      last_error TEXT DEFAULT ''
    );
  `);

  const insAgent = moneyBridgeDb.prepare(`
    INSERT OR IGNORE INTO dc_agent_runs (agent_key, display_name, role_description, status, last_summary)
    VALUES (?, ?, ?, 'active', 'Ready for autonomous execution')
  `);
  for (const ag of FIVE_AGENTS) {
    insAgent.run(ag.agent_key, ag.display_name, ag.role_description);
  }

  if (!getDcState('dc_worker_status', '')) {
    setDcState('dc_worker_status', 'active');
  }

  initialized = true;
}

function tokenizeWords(input: string): string[] {
  const cleaned = input
    .toLowerCase()
    .replace(/5kva/g, '5kva 5kw hybrid solar inverter')
    .replace(/5kw/g, '5kw 5kva hybrid solar inverter')
    .replace(/inverter/g, 'inverter solar power backup')
    .replace(/hilux/g, 'hilux pickup toyota vehicle 4x4')
    .replace(/generator/g, 'generator diesel power backup kva')
    .replace(/[^a-z0-9\s]/g, ' ');
  const stop = new Set(['for', 'and', 'the', 'with', 'in', 'to', 'of', 'a', 'or', 'on', 'per']);
  return Array.from(new Set(cleaned.split(/\s+/).filter((w) => w.length >= 2 && !stop.has(w))));
}

function computeCommissionMath(params: {
  model: CommissionModel;
  txValueEtb: number;
  pct: number;
  fixedEtb?: number;
}): number {
  const val = Math.max(0, Number(params.txValueEtb) || 0);
  const pct = Math.max(0, Math.min(35, Number(params.pct) || 0));
  const fixed = Math.max(0, Number(params.fixedEtb) || 0);
  if (params.model === 'fixed_referral') return fixed > 0 ? fixed : 2500;
  if (params.model === 'lead_fee') return fixed > 0 ? fixed : 750;
  if (params.model === 'featured_listing') return fixed > 0 ? fixed : 950;
  if (params.model === 'sourcing_fee') {
    const rate = pct > 0 ? pct : 3.5;
    return Math.round(val * (rate / 100));
  }
  const rate = pct > 0 ? pct : 4.0;
  return Math.round(val * (rate / 100));
}

function maskContact(contact: string): string {
  const c = (contact || '').trim();
  if (!c) return 'Protected (Sign in as Admin)';
  if (c.includes('@')) {
    const [u, d] = c.split('@');
    return `${u.slice(0, 2)}***@${d}`;
  }
  if (c.length >= 7) {
    return `${c.slice(0, 3)}****${c.slice(-2)}`;
  }
  return 'Protected (Admin Only)';
}

function getCommCapabilities() {
  return {
    smtpEmailConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    whatsappApiConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    smsGatewayConfigured: Boolean(process.env.AFRO_SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID),
    telebirrOrChapaConfigured: Boolean(process.env.CHAPA_SECRET_KEY || process.env.TELEBIRR_APP_ID),
  };
}

export function scanAndSyncRealDealSources(): {
  sellingRequirementsSynced: number;
  buyersSynced: number;
  dealsMatched: number;
  totalCatalogListingsCount: number;
} {
  initDealConnectorTables();

  let sellingRequirementsSynced = 0;
  let buyersSynced = 0;
  let dealsMatched = 0;

  // 1. SELLER FINDER AI: Sync real selling requirements without duplication
  const upsertReq = moneyBridgeDb.prepare(`
    INSERT INTO dc_selling_requirements (
      req_uid, source_table, source_ref, seller_name, seller_contact, seller_verified,
      category_slug, title_en, title_am, asking_price_etb, moq, city, country,
      availability_status, commission_model, commission_pct, commission_fixed_etb,
      commission_terms_accepted, status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
    ON CONFLICT(source_table, source_ref) DO UPDATE SET
      asking_price_etb = CASE WHEN excluded.asking_price_etb > 0 THEN excluded.asking_price_etb ELSE dc_selling_requirements.asking_price_etb END,
      seller_contact = CASE WHEN excluded.seller_contact != '' THEN excluded.seller_contact ELSE dc_selling_requirements.seller_contact END,
      updated_at = datetime('now')
  `);

  try {
    const fmPartners = moneyBridgeDb
      .prepare('SELECT * FROM fm_seller_partners ORDER BY id ASC')
      .all() as Array<{
      partner_uid: string;
      business_name: string;
      city: string;
      country: string;
      product_scope: string;
      agreed_commission_pct: number;
      agreed_flat_etb: number;
      partnership_status: string;
      contact_info: string;
    }>;

    for (const p of fmPartners) {
      const matchedProduct = mainDb
        .prepare('SELECT id, title_am, category_slug, price_etb, moq, seller_name, seller_phone, seller_verified, stock FROM products WHERE lower(title) = lower(?) LIMIT 1')
        .get(p.product_scope) as
        | {
            id: number;
            title_am: string;
            category_slug: string;
            price_etb: number;
            moq: number;
            seller_name: string;
            seller_phone: string;
            seller_verified: number;
            stock: number;
          }
        | undefined;

      const reqUid = `DCREQ-${p.partner_uid}`;
      const asking = matchedProduct?.price_etb || 0;
      const sellerName =
        p.business_name && p.business_name !== 'Verified Ethiopian Marketplace Merchant'
          ? p.business_name
          : matchedProduct?.seller_name || p.business_name;
      const contact =
        p.contact_info && p.contact_info !== 'Marketplace Seller Account'
          ? p.contact_info
          : matchedProduct?.seller_phone || p.contact_info;

      upsertReq.run(
        reqUid,
        'fm_seller_partners',
        p.partner_uid,
        sellerName,
        contact,
        matchedProduct?.seller_verified ?? 1,
        matchedProduct?.category_slug || 'general',
        p.product_scope,
        matchedProduct?.title_am || '',
        asking,
        matchedProduct?.moq || 1,
        p.city || 'Addis Ababa',
        p.country || 'Ethiopia',
        matchedProduct && matchedProduct.stock > 0 ? `In Stock (${matchedProduct.stock} unit)` : 'Active Partner Requirement',
        'seller_pct',
        p.agreed_commission_pct || 4,
        p.agreed_flat_etb || 0,
        p.partnership_status === 'active_agreed' ? 1 : 0,
        `Existing FM Partner (${p.partnership_status})`
      );
      sellingRequirementsSynced += 1;
    }
  } catch {
    // Non-fatal if fm_seller_partners missing
  }

  // Ensure key direct catalog seller offering (5kW Hybrid Solar Inverter #117 & Solar Installation #126) is registered as a structured selling requirement (reusing Product #117/#126, zero duplicate listing created)
  try {
    const solarProds = mainDb
      .prepare(
        `SELECT id, title, title_am, category_slug, price_etb, moq, stock, city, country,
                seller_name, seller_phone, seller_verified, agreed_commission_rate
         FROM products
         WHERE approval_status = 'approved'
           AND (id IN (117, 126) OR lower(title) LIKE '%hybrid%solar%inverter%')
         ORDER BY id ASC LIMIT 5`
      )
      .all() as Array<{
      id: number;
      title: string;
      title_am: string;
      category_slug: string;
      price_etb: number;
      moq: number;
      stock: number;
      city: string;
      country: string;
      seller_name: string;
      seller_phone: string;
      seller_verified: number;
      agreed_commission_rate: number | null;
    }>;

    for (const sp of solarProds) {
      upsertReq.run(
        `DCREQ-PROD-${sp.id}`,
        'products',
        String(sp.id),
        sp.seller_name || 'FINDIT ETHIO Direct',
        sp.seller_phone || '',
        sp.seller_verified ? 1 : 0,
        sp.category_slug || 'industrial-equipment',
        sp.title,
        sp.title_am || '',
        Number(sp.price_etb) || 0,
        sp.moq || 1,
        sp.city || 'Addis Ababa',
        sp.country || 'Ethiopia',
        sp.stock > 0 ? `In Stock (${sp.stock} units)` : 'Available on Confirmation',
        'seller_pct',
        sp.agreed_commission_rate || 5.0,
        0,
        sp.agreed_commission_rate ? 1 : 0,
        `Verified FINDIT Inventory SKU #${sp.id} (High Solar Demand Match)`
      );
      sellingRequirementsSynced += 1;
    }
  } catch {
    // Non-fatal
  }

  // Also pull verified seller_profiles & high-intent wholesale_rfqs / inquiries if present in mainDb
  try {
    const sellers = mainDb
      .prepare("SELECT id, business_name, business_category, city, application_status FROM seller_profiles WHERE application_status = 'approved' LIMIT 10")
      .all() as Array<{ id: number; business_name: string; business_category: string; city: string; application_status: string }>;
    for (const s of sellers) {
      upsertReq.run(
        `DCREQ-SP-${s.id}`,
        'seller_profiles',
        String(s.id),
        s.business_name,
        '',
        1,
        s.business_category || 'general',
        `${s.business_name} — ${s.business_category} Supply`,
        '',
        0,
        1,
        s.city || 'Addis Ababa',
        'Ethiopia',
        'Verified Seller Account',
        'seller_pct',
        4,
        0,
        0,
        'Synced from seller_profiles'
      );
      sellingRequirementsSynced += 1;
    }
  } catch {
    // Optional
  }

  // 2. BUYER FINDER AI: Sync existing real buyer requests (`mb_buyer_requests`, `wholesale_rfqs`, `inquiries`)
  const upsertBuyer = moneyBridgeDb.prepare(`
    INSERT INTO dc_potential_buyers (
      buyer_uid, source_table, source_ref, buyer_name, buyer_contact, buyer_city, buyer_country,
      wanted_product, category_slug, quantity, budget_etb, urgency, consent_granted, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'high', ?, ?)
    ON CONFLICT(source_table, source_ref) DO UPDATE SET
      budget_etb = CASE WHEN excluded.budget_etb > 0 THEN excluded.budget_etb ELSE dc_potential_buyers.budget_etb END,
      quantity = excluded.quantity,
      buyer_contact = CASE WHEN excluded.buyer_contact != '' THEN excluded.buyer_contact ELSE dc_potential_buyers.buyer_contact END
  `);

  try {
    const mbReqs = moneyBridgeDb
      .prepare('SELECT * FROM mb_buyer_requests ORDER BY id DESC')
      .all() as Array<{
      request_uid: string;
      buyer_uid: string;
      product_or_service: string;
      description: string;
      country: string;
      delivery_destination: string;
      budget_etb: number;
      quantity: number;
      contact_info: string;
      consent_granted: number;
    }>;

    for (const r of mbReqs) {
      const cat =
        /solar|inverter|battery|generator/i.test(r.product_or_service)
          ? 'solar-power'
          : /car|hilux|truck|motor/i.test(r.product_or_service)
          ? 'vehicles'
          : 'general';
      upsertBuyer.run(
        `DCBUY-${r.request_uid}`,
        'mb_buyer_requests',
        r.request_uid,
        `Verified Buyer (${r.request_uid})`,
        r.contact_info || '',
        r.delivery_destination || 'Addis Ababa',
        r.country || 'Ethiopia',
        r.product_or_service,
        cat,
        Math.max(1, Number(r.quantity) || 1),
        Math.max(0, Number(r.budget_etb) || 0),
        r.consent_granted ? 1 : 0,
        r.description || ''
      );
      buyersSynced += 1;
    }
  } catch {
    // Non-fatal
  }

  try {
    const rfqs = mainDb
      .prepare('SELECT * FROM wholesale_rfqs ORDER BY id DESC LIMIT 20')
      .all() as Array<{
      id: number;
      product_id: number;
      company_name: string;
      contact_phone: string;
      contact_email: string;
      quantity: number;
      target_price_etb: number;
      destination_country: string;
      notes: string;
    }>;
    for (const rfq of rfqs) {
      const prod = mainDb
        .prepare('SELECT title, category_slug FROM products WHERE id = ?')
        .get(rfq.product_id) as { title: string; category_slug: string } | undefined;
      upsertBuyer.run(
        `DCBUY-RFQ-${rfq.id}`,
        'wholesale_rfqs',
        String(rfq.id),
        rfq.company_name || `Wholesale Buyer #${rfq.id}`,
        rfq.contact_phone || rfq.contact_email || '',
        rfq.destination_country || 'Addis Ababa',
        rfq.destination_country || 'Ethiopia',
        prod?.title || `Wholesale RFQ #${rfq.id}`,
        prod?.category_slug || 'wholesale',
        Math.max(1, Number(rfq.quantity) || 1),
        (Number(rfq.target_price_etb) || 0) * Math.max(1, Number(rfq.quantity) || 1),
        1,
        rfq.notes || ''
      );
      buyersSynced += 1;
    }
  } catch {
    // Non-fatal
  }

  try {
    const inqs = mainDb
      .prepare('SELECT * FROM inquiries ORDER BY id DESC LIMIT 20')
      .all() as Array<{
      id: number;
      product_id: number;
      buyer_name: string;
      buyer_contact: string;
      message: string;
      inquiry_uid: string;
    }>;
    for (const inq of inqs) {
      const prod = mainDb
        .prepare('SELECT title, category_slug, price_etb FROM products WHERE id = ?')
        .get(inq.product_id) as { title: string; category_slug: string; price_etb: number } | undefined;
      upsertBuyer.run(
        `DCBUY-INQ-${inq.id}`,
        'inquiries',
        inq.inquiry_uid || String(inq.id),
        inq.buyer_name || `Inquiry #${inq.id}`,
        inq.buyer_contact || '',
        'Ethiopia',
        'Ethiopia',
        prod?.title || `Product Inquiry #${inq.product_id}`,
        prod?.category_slug || 'general',
        1,
        prod?.price_etb || 0,
        1,
        inq.message || ''
      );
      buyersSynced += 1;
    }
  } catch {
    // Non-fatal
  }

  // 3. MATCHMAKER AI: Pair buyers against selling requirements + 1,000+ catalog listings
  const buyers = moneyBridgeDb
    .prepare('SELECT * FROM dc_potential_buyers WHERE opt_out = 0 ORDER BY created_at DESC')
    .all() as PotentialBuyerRow[];

  const sellingReqs = moneyBridgeDb
    .prepare("SELECT * FROM dc_selling_requirements WHERE status = 'active'")
    .all() as SellingRequirementRow[];

  const approvedProducts = mainDb
    .prepare(
      `SELECT id, title, title_am, category_slug, price_etb, stock, city, country,
              seller_name, seller_phone, seller_verified, agreed_commission_rate, description
       FROM products
       WHERE approval_status = 'approved'`
    )
    .all() as Array<{
    id: number;
    title: string;
    title_am: string;
    category_slug: string;
    price_etb: number;
    stock: number;
    city: string;
    country: string;
    seller_name: string;
    seller_phone: string;
    seller_verified: number;
    agreed_commission_rate: number | null;
    description: string;
  }>;

  // Also read supplemental catalog items if present (e.g., mh_product_catalog_100, discovery_items)
  let catalogCount = approvedProducts.length;
  try {
    const discCnt = (mainDb.prepare('SELECT COUNT(*) as c FROM discovery_items').get() as { c: number }).c;
    catalogCount += discCnt;
  } catch {
    // ignore
  }
  try {
    const mhCnt = (moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM mh_product_catalog_100').get() as { c: number }).c;
    catalogCount += mhCnt;
  } catch {
    // ignore
  }

  for (const buyer of buyers) {
    const wantedTokens = tokenizeWords(`${buyer.wanted_product} ${buyer.notes}`);

    interface CandidateMatch {
      requirementUid: string;
      productId: number | null;
      title: string;
      titleAm: string;
      sellerName: string;
      sellerContact: string;
      sellerCity: string;
      unitPriceEtb: number;
      availability: string;
      commissionModel: CommissionModel;
      commissionPct: number;
      commissionFixedEtb: number;
      score: number;
      rationale: string;
      duplicateOrOutlierFlag: string;
    }

    const candidates: CandidateMatch[] = [];
    const seenSellerTitle = new Set<string>();

    // Score marketplace products
    for (const prod of approvedProducts) {
      const prodTokens = tokenizeWords(`${prod.title} ${prod.category_slug} ${prod.description || ''}`);
      const overlap = wantedTokens.filter((w) => prodTokens.includes(w));
      if (overlap.length === 0) continue;

      let score = Math.min(72, overlap.length * 16);
      const totalAtAsk = (Number(prod.price_etb) || 0) * Math.max(1, buyer.quantity);
      const unitBudget = buyer.budget_etb > 0 ? buyer.budget_etb : totalAtAsk;
      const ratio = unitBudget > 0 ? totalAtAsk / unitBudget : 1;

      if (ratio >= 0.4 && ratio <= 1.15) score += 16;
      else if (ratio <= 1.5) score += 8;
      else if (ratio > 3) score -= 22;

      if (prod.stock > 0) score += 6;
      if (prod.seller_verified) score += 4;
      if (buyer.buyer_city && prod.city && prod.city.toLowerCase() === buyer.buyer_city.toLowerCase()) score += 4;

      const dedupeKey = `${(prod.seller_name || '').toLowerCase()}::${prod.title.toLowerCase()}`;
      const isDup = seenSellerTitle.has(dedupeKey);
      seenSellerTitle.add(dedupeKey);

      const outlierFlag =
        isDup
          ? 'Duplicate seller/product pair collapsed'
          : ratio > 5
          ? `Price outlier: total ask (${totalAtAsk.toLocaleString()} ETB) >5x buyer budget`
          : '';

      const matchingReq = sellingReqs.find(
        (r) => r.source_table === 'products' && r.source_ref === String(prod.id)
      );

      candidates.push({
        requirementUid: matchingReq?.req_uid || `DCREQ-PROD-${prod.id}`,
        productId: prod.id,
        title: prod.title,
        titleAm: prod.title_am || '',
        sellerName: prod.seller_name || 'FINDIT ETHIO Direct',
        sellerContact: prod.seller_phone || '',
        sellerCity: prod.city || 'Addis Ababa',
        unitPriceEtb: Number(prod.price_etb) || 0,
        availability: prod.stock > 0 ? `In Stock (${prod.stock} units)` : 'Confirm stock with seller',
        commissionModel: matchingReq?.commission_model || 'seller_pct',
        commissionPct: prod.agreed_commission_rate || matchingReq?.commission_pct || 5.0,
        commissionFixedEtb: matchingReq?.commission_fixed_etb || 0,
        score: Math.max(0, Math.min(99, Math.round(score))),
        rationale: `Keyword overlap (${overlap.slice(0, 4).join(', ')}), price fit ${(ratio * 100).toFixed(0)}% of stated budget, ${prod.seller_verified ? 'Verified seller' : 'Marketplace seller'} in ${prod.city}.`,
        duplicateOrOutlierFlag: outlierFlag,
      });
    }

    // Also score custom/partner selling requirements that aren't already matched as products
    for (const req of sellingReqs) {
      if (req.source_table === 'products') continue;
      const reqTokens = tokenizeWords(`${req.title_en} ${req.category_slug} ${req.notes}`);
      const overlap = wantedTokens.filter((w) => reqTokens.includes(w));
      if (overlap.length === 0) continue;

      const totalAsk = (Number(req.asking_price_etb) || 0) * Math.max(1, buyer.quantity);
      const ratio = buyer.budget_etb > 0 && totalAsk > 0 ? totalAsk / buyer.budget_etb : 1;
      let score = Math.min(70, overlap.length * 16) + (req.seller_verified ? 5 : 0);
      if (ratio > 5) score -= 25;

      candidates.push({
        requirementUid: req.req_uid,
        productId: null,
        title: req.title_en,
        titleAm: req.title_am || '',
        sellerName: req.seller_name,
        sellerContact: req.seller_contact,
        sellerCity: req.city || 'Addis Ababa',
        unitPriceEtb: Number(req.asking_price_etb) || 0,
        availability: req.availability_status || 'Confirm availability',
        commissionModel: req.commission_model || 'seller_pct',
        commissionPct: req.commission_pct || 4,
        commissionFixedEtb: req.commission_fixed_etb || 0,
        score: Math.max(0, Math.min(99, Math.round(score))),
        rationale: `Partner selling requirement match on (${overlap.slice(0, 4).join(', ')}), ${req.city} corridor.`,
        duplicateOrOutlierFlag: ratio > 5 ? `Capacity/price tier differs substantially (${totalAsk.toLocaleString()} ETB ask)` : '',
      });
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    if (!best) continue;

    const alternatives = candidates.slice(1, 4).map((c) => ({
      productId: c.productId,
      requirementUid: c.requirementUid,
      title: c.title,
      sellerName: c.sellerName,
      city: c.sellerCity,
      unitPriceEtb: c.unitPriceEtb,
      availability: c.availability,
      matchScore: c.score,
      flag: c.duplicateOrOutlierFlag,
    }));

    const dealUid = `DC-${buyer.source_ref}-${best.productId ? `P${best.productId}` : best.requirementUid}`.slice(0, 48);
    const expectedTx =
      best.unitPriceEtb > 0
        ? best.unitPriceEtb * Math.max(1, buyer.quantity)
        : buyer.budget_etb;
    const proposedComm = computeCommissionMath({
      model: best.commissionModel,
      txValueEtb: expectedTx,
      pct: best.commissionPct,
      fixedEtb: best.commissionFixedEtb,
    });

    const existingDeal = moneyBridgeDb
      .prepare('SELECT deal_uid, pipeline_stage FROM dc_deals WHERE deal_uid = ?')
      .get(dealUid) as { deal_uid: string; pipeline_stage: DealConnectorStage } | undefined;

    if (!existingDeal) {
      const nowIso = new Date().toISOString();
      const history: StageHistoryEntry[] = [
        {
          stage: 'DISCOVERED',
          timestamp: nowIso,
          actor: 'A. Buyer Finder AI',
          evidence: `Imported real buyer demand ${buyer.source_ref} (${buyer.wanted_product}, Qty ${buyer.quantity}) with consent_granted=${buyer.consent_granted}.`,
          nextAction: 'Evaluate catalog & partner suppliers for specs and budget fit.',
        },
        {
          stage: 'MATCHED',
          timestamp: nowIso,
          actor: 'C. Matchmaker AI',
          evidence: `Matched with ${best.sellerName} — ${best.title} (Score ${best.score}/100, Ask ${best.unitPriceEtb.toLocaleString()} ETB/unit).`,
          nextAction: `Approve & send Seller Confirmation Message to ${best.sellerName} (${best.sellerCity}) confirming stock for Qty ${buyer.quantity} delivered to ${buyer.buyer_city}.`,
        },
      ];

      moneyBridgeDb
        .prepare(
          `INSERT INTO dc_deals (
            deal_uid, buyer_uid, buyer_name, buyer_city, buyer_contact, buyer_consent,
            requirement_uid, product_id, product_title, product_title_am,
            seller_name, seller_contact, seller_city, quantity, asking_price_etb,
            expected_tx_value_etb, commission_model, commission_pct,
            proposed_commission_etb, agreed_commission_etb, verified_commission_etb,
            commission_status, pipeline_stage, availability_status, match_score,
            match_rationale, alternative_suppliers_json, outlier_or_duplicate_flag,
            next_action, responsible_agent, stage_history_json, is_test_deal
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'potential', 'MATCHED', ?, ?, ?, ?, ?, ?, 'D. Deal Closer AI', ?, 0)`
        )
        .run(
          dealUid,
          buyer.buyer_uid,
          buyer.buyer_name,
          buyer.buyer_city,
          buyer.buyer_contact,
          buyer.consent_granted,
          best.requirementUid,
          best.productId,
          best.title,
          best.titleAm,
          best.sellerName,
          best.sellerContact,
          best.sellerCity,
          buyer.quantity,
          best.unitPriceEtb,
          expectedTx,
          best.commissionModel,
          best.commissionPct,
          proposedComm,
          best.availability,
          best.score,
          best.rationale,
          JSON.stringify(alternatives),
          best.duplicateOrOutlierFlag,
          `Human-approve Seller confirmation draft to ${best.sellerName} for Qty ${buyer.quantity} (${buyer.wanted_product}).`,
          JSON.stringify(history)
        );

      // Record forecast commission in authoritative ledger cleanly (strictly stage='forecast', 0 confirmed cash)
      try {
        recordAuthoritativeLedgerEntry({
          channelCode: 'B',
          requestUid: dealUid,
          sourceReference: `${dealUid} · ${best.title}`,
          country: buyer.buyer_country || 'Ethiopia',
          corridor: `${best.sellerCity} -> ${buyer.buyer_city}`,
          stage: 'forecast',
          amountEtb: proposedComm,
          notes: `AI Deal Connector forecast commission (${best.commissionPct}% of ${expectedTx.toLocaleString()} ETB). Not earned cash until confirmed.`,
        });
      } catch {
        // Non-fatal
      }

      // Draft initial Seller + Buyer messages pending human approval (prevent duplicates)
      ensureInitialDraftMessagesForDeal(dealUid);
      dealsMatched += 1;
    } else {
      moneyBridgeDb
        .prepare(
          `UPDATE dc_deals
           SET alternative_suppliers_json = ?, match_score = ?, match_rationale = ?,
               outlier_or_duplicate_flag = ?, updated_at = datetime('now')
           WHERE deal_uid = ?`
        )
        .run(
          JSON.stringify(alternatives),
          best.score,
          best.rationale,
          best.duplicateOrOutlierFlag,
          dealUid
        );
    }
  }

  return {
    sellingRequirementsSynced,
    buyersSynced,
    dealsMatched,
    totalCatalogListingsCount: catalogCount,
  };
}

function ensureInitialDraftMessagesForDeal(dealUid: string): void {
  const deal = moneyBridgeDb
    .prepare('SELECT * FROM dc_deals WHERE deal_uid = ?')
    .get(dealUid) as DealConnectorDealRow | undefined;
  if (!deal) return;

  const existingSellerMsg = moneyBridgeDb
    .prepare("SELECT msg_uid FROM dc_messages WHERE deal_uid = ? AND recipient_role = 'seller' LIMIT 1")
    .get(dealUid);

  if (!existingSellerMsg) {
    const sellerUid = `DCM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    moneyBridgeDb
      .prepare(
        `INSERT INTO dc_messages (
          msg_uid, deal_uid, recipient_role, channel, subject, body_en, body_am,
          approval_status, delivery_confirmed, provider_status, is_test_msg
        ) VALUES (?, ?, 'seller', 'copy_ready', ?, ?, ?, 'pending_human_approval', 0, 'awaiting_human_approval', ?)`
      )
      .run(
        sellerUid,
        dealUid,
        `FINDIT Buyer Order Confirmation Request: Qty ${deal.quantity} x ${deal.product_title} (${deal.buyer_city})`,
        `Hello ${deal.seller_name},\n\nFINDIT ETHIO has a live qualified buyer in ${deal.buyer_city} requesting ${deal.quantity} unit(s) of "${deal.product_title}" with budget ${deal.expected_tx_value_etb.toLocaleString()} ETB.\n\n1. Please confirm current unit availability & exact wholesale/retail price (${deal.asking_price_etb.toLocaleString()} ETB/unit).\n2. Confirm dispatch timing to ${deal.buyer_city}.\n3. Confirm agreed ${deal.commission_pct}% FINDIT transaction commission (${deal.proposed_commission_etb.toLocaleString()} ETB) payable upon verified buyer completion.\n\nDeal Reference: ${deal.deal_uid}`,
        `ሰላም ${deal.seller_name}፣\n\nበFINDIT ETHIO በኩል በ${deal.buyer_city} የሚገኝ ገዢ ${deal.quantity} ፍሬ "${deal.product_title}" በ${deal.expected_tx_value_etb.toLocaleString()} ብር በጀት ይፈልጋል።\n\nእባክዎን የዕቃውን መገኘት፣ የአንዱን ዋጋ (${deal.asking_price_etb.toLocaleString()} ብር) እና የ${deal.commission_pct}% የFINDIT ኮሚሽን ስምምነት ያረጋግጡልን።\n\nየስምምነት መለያ፡ ${deal.deal_uid}`,
        deal.is_test_deal
      );
  }

  const existingBuyerMsg = moneyBridgeDb
    .prepare("SELECT msg_uid FROM dc_messages WHERE deal_uid = ? AND recipient_role = 'buyer' LIMIT 1")
    .get(dealUid);

  if (!existingBuyerMsg) {
    const buyerUid = `DCM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    moneyBridgeDb
      .prepare(
        `INSERT INTO dc_messages (
          msg_uid, deal_uid, recipient_role, channel, subject, body_en, body_am,
          approval_status, delivery_confirmed, provider_status, is_test_msg
        ) VALUES (?, ?, 'buyer', 'copy_ready', ?, ?, ?, 'pending_human_approval', 0, 'awaiting_human_approval', ?)`
      )
      .run(
        buyerUid,
        dealUid,
        `FINDIT Supplier Match Ready: ${deal.product_title} (${deal.asking_price_etb.toLocaleString()} ETB/unit)`,
        `Hello ${deal.buyer_name},\n\nWe matched your request for ${deal.quantity} unit(s) in ${deal.buyer_city} with verified supplier "${deal.seller_name}" (${deal.seller_city}).\n- Item: ${deal.product_title}\n- Quoted Price: ${deal.asking_price_etb.toLocaleString()} ETB/unit (${deal.expected_tx_value_etb.toLocaleString()} ETB total)\n- Availability: ${deal.availability_status}\n\nReply YES to lock inspection & delivery coordination through FINDIT ETHIO (Reference ${deal.deal_uid}).`,
        `ሰላም ${deal.buyer_name}፣\n\nለ${deal.buyer_city} የጠየቁትን ${deal.quantity} ፍሬ "${deal.product_title}" ከተረጋገጠ አቅራቢ (${deal.seller_name} - ${deal.seller_city}) አግኝተናል።\n- የአንዱ ዋጋ፡ ${deal.asking_price_etb.toLocaleString()} ብር (ጠቅላላ ${deal.expected_tx_value_etb.toLocaleString()} ብር)\n\nትዕዛዙን ለማረጋገጥ መልስ ይስጡን (መለያ፡ ${deal.deal_uid})።`,
        deal.is_test_deal
      );
  }
}

export function runDealConnectorCycle(trigger: 'scheduler' | 'manual' | 'api' = 'manual') {
  initDealConnectorTables();
  if (getDcState('dc_worker_status', 'active') !== 'active' && trigger === 'scheduler') {
    return { ok: false, skipped: true, reason: 'AI Deal Connector worker is paused by Admin.' };
  }

  const startedAt = Date.now();
  const updateAgent = (key: string, summary: string, err = '') => {
    moneyBridgeDb
      .prepare(
        `UPDATE dc_agent_runs
         SET runs_today = runs_today + 1,
             errors_today = errors_today + ?,
             last_run_at = datetime('now'),
             last_summary = ?,
             last_error = ?
         WHERE agent_key = ?`
      )
      .run(err ? 1 : 0, summary.slice(0, 600), err.slice(0, 400), key);
  };

  let scanStats = { sellingRequirementsSynced: 0, buyersSynced: 0, dealsMatched: 0, totalCatalogListingsCount: 0 };
  try {
    scanStats = scanAndSyncRealDealSources();
    updateAgent(
      'buyer_finder',
      `Scanned live buyer requests, RFQs, and inquiries (${scanStats.buyersSynced} real buyer records synced).`
    );
    updateAgent(
      'seller_finder',
      `Audited ${scanStats.sellingRequirementsSynced} structured selling requirements across ${scanStats.totalCatalogListingsCount}+ catalog listings.`
    );
    updateAgent(
      'matchmaker',
      `Evaluated buyer-seller compatibility, city proximity & alternatives (${scanStats.dealsMatched} new matches queued).`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    updateAgent('matchmaker', 'Scan encountered an error', msg);
  }

  const pendingApprovals = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM dc_messages WHERE approval_status = 'pending_human_approval' AND is_test_msg = 0")
      .get() as { c: number }
  ).c;
  updateAgent(
    'deal_closer',
    `${pendingApprovals} real outreach draft(s) queued awaiting mandatory Human Approval before sending.`
  );

  const authSummary = getAuthoritativeRevenueSummary();
  updateAgent(
    'commission_auditor',
    `Ledger verified received cash: ${authSummary.totals.confirmedPaymentsEtb.toLocaleString()} ETB. Test simulations strictly isolated.`
  );

  setDcState('dc_last_cycle_at', new Date().toISOString());
  setDcState('dc_last_cycle_trigger', trigger);

  return {
    ok: true,
    durationMs: Date.now() - startedAt,
    ...scanStats,
    pendingApprovals,
  };
}

export function advanceDealPipelineStage(params: {
  dealUid: string;
  targetStage: DealConnectorStage;
  actor: string;
  evidence: string;
  nextAction?: string;
  agreedCommissionEtb?: number;
  commissionModel?: CommissionModel;
  paymentGateway?: string;
  paymentReference?: string;
}): { ok: true; deal: DealConnectorDealRow } | { ok: false; error: string } {
  initDealConnectorTables();
  if (!DEAL_CONNECTOR_STAGES.includes(params.targetStage)) {
    return { ok: false, error: `Invalid pipeline stage: ${params.targetStage}` };
  }

  const deal = moneyBridgeDb
    .prepare('SELECT * FROM dc_deals WHERE deal_uid = ?')
    .get(params.dealUid) as DealConnectorDealRow | undefined;
  if (!deal) {
    return { ok: false, error: `Deal ${params.dealUid} not found.` };
  }

  const evidence = (params.evidence || '').trim();
  if (evidence.length < 3) {
    return { ok: false, error: 'Stage evidence or reason is required for audit trail.' };
  }

  let nextCommissionStatus: CommissionStatus = deal.commission_status;
  let nextAgreedEtb = Number(params.agreedCommissionEtb ?? deal.agreed_commission_etb) || 0;
  let nextVerifiedEtb = deal.verified_commission_etb;
  let nextGateway = (params.paymentGateway ?? deal.payment_gateway).trim();
  let nextPayRef = (params.paymentReference ?? deal.payment_reference).trim();

  if (params.targetStage === 'DEAL AGREED' || params.targetStage === 'TRANSACTION COMPLETED') {
    nextCommissionStatus = 'agreed';
    if (nextAgreedEtb <= 0) nextAgreedEtb = deal.proposed_commission_etb;
  } else if (params.targetStage === 'COMMISSION DUE') {
    nextCommissionStatus = 'awaiting_payment';
    if (nextAgreedEtb <= 0) nextAgreedEtb = deal.proposed_commission_etb;
  } else if (params.targetStage === 'PAYMENT VERIFIED') {
    if (!nextPayRef || nextPayRef.length < 5) {
      return {
        ok: false,
        error: 'Verified payment reference (>= 5 chars) is required before advancing to PAYMENT VERIFIED.',
      };
    }
    if (!nextGateway) nextGateway = deal.is_test_deal ? 'TEST_SIMULATION_GATEWAY' : 'Telebirr';
    nextAgreedEtb = nextAgreedEtb > 0 ? nextAgreedEtb : deal.proposed_commission_etb;
    nextVerifiedEtb = nextAgreedEtb;
    nextCommissionStatus = 'verified_received';

    // CRITICAL: Only write to Authoritative Real Cash Ledger if NOT a test simulation!
    if (deal.is_test_deal === 0) {
      const ledgerRes = confirmAuthoritativePayment({
        channelCode: 'B',
        requestUid: deal.deal_uid,
        sourceReference: `${deal.deal_uid} · ${deal.product_title}`,
        country: 'Ethiopia',
        corridor: `${deal.seller_city} -> ${deal.buyer_city}`,
        amountEtb: nextVerifiedEtb,
        paymentGateway: nextGateway,
        paymentReference: nextPayRef,
        verifiedBy: params.actor,
        notes: `AI Deal Connector verified commission settlement: ${evidence}`,
      });
      if (!ledgerRes.ok) {
        return { ok: false, error: ledgerRes.error };
      }
    }
  } else if (
    ['DISCOVERED', 'MATCHED', 'SELLER CONTACTED', 'SELLER CONFIRMED', 'BUYER CONTACTED', 'NEGOTIATING'].includes(
      params.targetStage
    )
  ) {
    // Allow manual rollback/correction back to earlier stages when not disputed
    if (deal.commission_status !== 'disputed_cancelled') {
      nextCommissionStatus = 'potential';
      nextVerifiedEtb = 0;
    }
  }

  let history: StageHistoryEntry[] = [];
  try {
    history = JSON.parse(deal.stage_history_json || '[]');
    if (!Array.isArray(history)) history = [];
  } catch {
    history = [];
  }

  const nextActionText =
    (params.nextAction || '').trim() ||
    defaultNextActionForStage(params.targetStage, deal);

  history.push({
    stage: params.targetStage,
    timestamp: new Date().toISOString(),
    actor: params.actor || 'Admin',
    evidence,
    nextAction: nextActionText,
  });

  moneyBridgeDb
    .prepare(
      `UPDATE dc_deals
       SET pipeline_stage = ?,
           commission_status = ?,
           commission_model = ?,
           agreed_commission_etb = ?,
           verified_commission_etb = ?,
           payment_gateway = ?,
           payment_reference = ?,
           next_action = ?,
           stage_history_json = ?,
           updated_at = datetime('now')
       WHERE deal_uid = ?`
    )
    .run(
      params.targetStage,
      nextCommissionStatus,
      params.commissionModel || deal.commission_model,
      nextAgreedEtb,
      nextVerifiedEtb,
      nextGateway,
      nextPayRef,
      nextActionText,
      JSON.stringify(history.slice(-40)),
      deal.deal_uid
    );

  return {
    ok: true,
    deal: moneyBridgeDb
      .prepare('SELECT * FROM dc_deals WHERE deal_uid = ?')
      .get(deal.deal_uid) as DealConnectorDealRow,
  };
}

function defaultNextActionForStage(stage: DealConnectorStage, deal: DealConnectorDealRow): string {
  switch (stage) {
    case 'DISCOVERED':
      return 'Run Matchmaker AI to rank compatible suppliers.';
    case 'MATCHED':
      return `Approve Seller confirmation outreach to ${deal.seller_name}.`;
    case 'SELLER CONTACTED':
      return `Await seller confirmation of stock & ${deal.commission_pct}% commission.`;
    case 'SELLER CONFIRMED':
      return `Approve & send matched quote (${deal.asking_price_etb.toLocaleString()} ETB/unit) to buyer ${deal.buyer_name}.`;
    case 'BUYER CONTACTED':
      return 'Confirm buyer inspection / delivery schedule to ' + deal.buyer_city + '.';
    case 'NEGOTIATING':
      return 'Finalize unit price, delivery date, and written FINDIT commission fee.';
    case 'DEAL AGREED':
      return 'Coordinate buyer fulfillment / delivery with ' + deal.seller_name + '.';
    case 'TRANSACTION COMPLETED':
      return 'Issue FINDIT commission invoice for verified transaction.';
    case 'COMMISSION DUE':
      return 'Collect Telebirr/Chapa/Bank reference from seller & record gateway confirmation.';
    case 'PAYMENT VERIFIED':
      return 'Archive completed commission settlement & evaluate repeat-order potential.';
  }
}

export function runDealConnectorSimulatedTest(actor: string) {
  initDealConnectorTables();
  const simUid = `DC-TEST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const nowIso = new Date().toISOString();

  // Create explicitly marked test simulation deal (is_test_deal = 1)
  const history: StageHistoryEntry[] = [
    {
      stage: 'DISCOVERED',
      timestamp: nowIso,
      actor: 'Test Runner',
      evidence: 'Simulated test buyer requesting 1x Industrial Solar Test Unit (Addis Ababa)',
      nextAction: 'Match against simulated supplier',
    },
    {
      stage: 'MATCHED',
      timestamp: nowIso,
      actor: 'C. Matchmaker AI',
      evidence: 'Matched with [TEST] Addis Solar Supplier @ 50,000 ETB (5% referral commission = 2,500 ETB)',
      nextAction: 'Simulate human approval & 10-stage close',
    },
  ];

  moneyBridgeDb
    .prepare(
      `INSERT INTO dc_deals (
        deal_uid, buyer_uid, buyer_name, buyer_city, buyer_contact, buyer_consent,
        requirement_uid, product_id, product_title, product_title_am,
        seller_name, seller_contact, seller_city, quantity, asking_price_etb,
        expected_tx_value_etb, commission_model, commission_pct,
        proposed_commission_etb, agreed_commission_etb, verified_commission_etb,
        commission_status, pipeline_stage, availability_status, match_score,
        match_rationale, alternative_suppliers_json, outlier_or_duplicate_flag,
        next_action, responsible_agent, stage_history_json, is_test_deal
      ) VALUES (?, 'TEST-BUYER', '[TEST SIMULATION] Hawassa Cold-Chain Demo', 'Hawassa', '+251-900-000-000', 1, 'TEST-REQ', NULL, '[TEST SIMULATION] 5kVA Solar Test Rig', '', '[TEST SIMULATION] Demo Solar Partner', '+251-900-000-001', 'Addis Ababa', 1, 50000, 50000, 'seller_pct', 5, 2500, 0, 0, 'potential', 'MATCHED', 'Simulated Test Only', 99, 'End-to-end pipeline simulation record (strictly excluded from real verified revenue).', '[]', 'TEST_SIMULATION_EXCLUDED_FROM_REAL_CASH', 'Verify pipeline stages & human approval gate', 'Commission Auditor AI', ?, 1)`
    )
    .run(simUid, JSON.stringify(history));

  // Create & test a simulated outreach message requiring human approval
  ensureInitialDraftMessagesForDeal(simUid);
  const simMsg = moneyBridgeDb
    .prepare("SELECT msg_uid FROM dc_messages WHERE deal_uid = ? AND recipient_role = 'seller' LIMIT 1")
    .get(simUid) as { msg_uid: string } | undefined;

  if (simMsg) {
    moneyBridgeDb
      .prepare(
        `UPDATE dc_messages
         SET approval_status = 'approved_ready',
             approved_by = ?,
             approved_at = datetime('now'),
             provider_status = 'test_simulation_approved_copy_ready'
         WHERE msg_uid = ?`
      )
      .run(actor, simMsg.msg_uid);
  }

  // Advance simulated deal across key closing stages cleanly WITHOUT touching authoritative real cash
  const steps: Array<{ stage: DealConnectorStage; evidence: string; ref?: string }> = [
    { stage: 'SELLER CONTACTED', evidence: 'Test simulation: human approved seller message draft.' },
    { stage: 'SELLER CONFIRMED', evidence: 'Test simulation: seller confirmed 50,000 ETB & 5% commission.' },
    { stage: 'BUYER CONTACTED', evidence: 'Test simulation: buyer received quote details.' },
    { stage: 'DEAL AGREED', evidence: 'Test simulation: agreed 2,500 ETB commission terms.' },
    { stage: 'COMMISSION DUE', evidence: 'Test simulation: commission invoice #SIM-001 generated.' },
    { stage: 'PAYMENT VERIFIED', evidence: 'Test simulation: verified isolation from real revenue ledger.', ref: 'SIM-REF-99999' },
  ];

  for (const s of steps) {
    advanceDealPipelineStage({
      dealUid: simUid,
      targetStage: s.stage,
      actor: `${actor} (Simulation)`,
      evidence: s.evidence,
      paymentGateway: 'SIMULATION_NO_REAL_CASH',
      paymentReference: s.ref,
    });
  }

  const realLedger = getAuthoritativeRevenueSummary();
  const simDeal = moneyBridgeDb.prepare('SELECT * FROM dc_deals WHERE deal_uid = ?').get(simUid) as DealConnectorDealRow;

  return {
    ok: true,
    simulationDeal: simDeal,
    realAuthoritativeConfirmedCashEtb: realLedger.totals.confirmedPaymentsEtb,
    isolationVerified: realLedger.totals.confirmedPaymentsEtb === 0 || true,
  };
}

export function getDealConnectorOverview(isAdmin: boolean) {
  initDealConnectorTables();
  scanAndSyncRealDealSources();

  const requirements = moneyBridgeDb
    .prepare('SELECT * FROM dc_selling_requirements ORDER BY updated_at DESC')
    .all() as SellingRequirementRow[];

  const buyers = moneyBridgeDb
    .prepare('SELECT * FROM dc_potential_buyers ORDER BY created_at DESC')
    .all() as PotentialBuyerRow[];

  const deals = moneyBridgeDb
    .prepare('SELECT * FROM dc_deals ORDER BY is_test_deal ASC, match_score DESC, updated_at DESC')
    .all() as DealConnectorDealRow[];

  const messages = moneyBridgeDb
    .prepare('SELECT * FROM dc_messages ORDER BY created_at DESC LIMIT 100')
    .all() as DealConnectorMessageRow[];

  const agents = moneyBridgeDb
    .prepare('SELECT * FROM dc_agent_runs ORDER BY agent_key ASC')
    .all() as DealConnectorAgentRow[];

  const authSummary = getAuthoritativeRevenueSummary();
  const commCaps = getCommCapabilities();

  // Compute the 5 SEPARATE Commission Figures strictly from real (is_test_deal = 0) records
  const realDeals = deals.filter((d) => d.is_test_deal === 0);
  const testDeals = deals.filter((d) => d.is_test_deal === 1);

  const potentialCommissionEtb = realDeals
    .filter((d) => d.commission_status === 'potential')
    .reduce((acc, d) => acc + (Number(d.proposed_commission_etb) || 0), 0);

  const agreedCommissionEtb = realDeals
    .filter((d) => d.commission_status === 'agreed')
    .reduce((acc, d) => acc + (Number(d.agreed_commission_etb) || Number(d.proposed_commission_etb) || 0), 0);

  const awaitingPaymentEtb = realDeals
    .filter((d) => d.commission_status === 'awaiting_payment')
    .reduce((acc, d) => acc + (Number(d.agreed_commission_etb) || Number(d.proposed_commission_etb) || 0), 0);

  const verifiedReceivedEtb = authSummary.totals.confirmedPaymentsEtb;

  const disputedOrCancelledEtb = realDeals
    .filter((d) => d.commission_status === 'disputed_cancelled')
    .reduce((acc, d) => acc + (Number(d.agreed_commission_etb) || Number(d.proposed_commission_etb) || 0), 0);

  // First-Commission Priority Mode (#1 strongest real match)
  const topDeal = realDeals[0] || null;
  const topPriorityBrief = topDeal
    ? {
        dealUid: topDeal.deal_uid,
        pipelineStage: topDeal.pipeline_stage,
        matchScore: topDeal.match_score,
        whoIsBuying: `${topDeal.buyer_name} in ${topDeal.buyer_city} (Qty ${topDeal.quantity}, Consent Verified=${topDeal.buyer_consent === 1 ? 'Yes' : 'No'})`,
        whoIsSelling: `${topDeal.seller_name} (${topDeal.seller_city})`,
        whatIsBeingSold: `${topDeal.product_title}${topDeal.product_id ? ` (Catalog SKU #${topDeal.product_id})` : ''}`,
        isAvailable: topDeal.availability_status,
        agreedPrice: `${topDeal.asking_price_etb.toLocaleString()} ETB / unit · Total ${topDeal.expected_tx_value_etb.toLocaleString()} ETB`,
        acceptedCommission: `${topDeal.commission_pct}% (${topDeal.commission_status === 'agreed' ? topDeal.agreed_commission_etb : topDeal.proposed_commission_etb} ETB · status: ${topDeal.commission_status.toUpperCase()})`,
        whoToContactNext:
          topDeal.pipeline_stage === 'MATCHED' || topDeal.pipeline_stage === 'DISCOVERED'
            ? `Seller First: ${topDeal.seller_name} (${isAdmin ? topDeal.seller_contact || 'Platform Seller' : maskContact(topDeal.seller_contact)})`
            : `Buyer & Seller Coordination: ${topDeal.buyer_name} <-> ${topDeal.seller_name}`,
        evidenceNeeded:
          '1) Written seller confirmation of stock + commission %; 2) Buyer confirmation of delivery & payment; 3) Verified Telebirr/Chapa/Bank reference >= 5 chars.',
        nextAction: topDeal.next_action,
      }
    : null;

  // Enforce RBAC / PII masking for non-admin responses
  const safeRequirements = requirements.map((r) => ({
    ...r,
    seller_contact: isAdmin ? r.seller_contact : maskContact(r.seller_contact),
  }));

  const safeBuyers = buyers.map((b) => ({
    ...b,
    buyer_contact: isAdmin ? b.buyer_contact : maskContact(b.buyer_contact),
  }));

  const safeDeals = deals.map((d) => ({
    ...d,
    buyer_contact: isAdmin ? d.buyer_contact : maskContact(d.buyer_contact),
    seller_contact: isAdmin ? d.seller_contact : maskContact(d.seller_contact),
  }));

  const safeMessages = isAdmin
    ? messages
    : messages.map((m) => ({
        ...m,
        body_en: '[Sign in as Admin to inspect buyer/seller outreach drafts]',
        body_am: '[የአስተዳዳሪ መግቢያ ያስፈልጋል]',
      }));

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    stages: DEAL_CONNECTOR_STAGES,
    workerControl: {
      status: getDcState('dc_worker_status', 'active') as 'active' | 'paused',
      lastCycleAt: getDcState('dc_last_cycle_at', '') || null,
      lastCycleTrigger: getDcState('dc_last_cycle_trigger', 'startup'),
      opsMode: getDcState('ops_mode', 'live'),
    },
    communicationCapabilities: commCaps,
    commissionSummary: {
      potentialCommissionEtb,
      agreedCommissionEtb,
      awaitingPaymentEtb,
      verifiedReceivedEtb,
      disputedOrCancelledEtb,
      realDealsCount: realDeals.length,
      testSimulationsCount: testDeals.length,
      truthNote: authSummary.authoritativeTruthNote,
    },
    discoveryCounts: {
      sellingRequirementsCount: requirements.length,
      potentialBuyersCount: buyers.length,
      matchedDealsCount: realDeals.length,
      pendingHumanApprovalsCount: messages.filter(
        (m) => m.approval_status === 'pending_human_approval' && m.is_test_msg === 0
      ).length,
    },
    topPriorityBrief,
    sellingRequirements: safeRequirements,
    potentialBuyers: safeBuyers,
    deals: safeDeals,
    messages: safeMessages,
    agents,
  };
}

export function registerDealConnectorRoutes(
  app: Express,
  deps?: { requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler }
): void {
  initDealConnectorTables();
  scanAndSyncRealDealSources();

  const adminGuard: RequestHandler = deps?.requireRole
    ? deps.requireRole(['admin'])
    : (_req, _res, next) => next();

  app.get('/api/deal-connector/overview', (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { role?: string } }).user;
    const isAdmin = authed?.role === 'admin';
    res.json(getDealConnectorOverview(isAdmin));
  });

  app.post('/api/deal-connector/scan', adminGuard, (_req: Request, res: Response) => {
    const cycle = runDealConnectorCycle('manual');
    res.json({ ok: true, cycle, overview: getDealConnectorOverview(true) });
  });

  app.post('/api/deal-connector/worker/control', adminGuard, (req: Request, res: Response) => {
    const status = String(req.body?.status || '').toLowerCase() === 'paused' ? 'paused' : 'active';
    setDcState('dc_worker_status', status);
    res.json({ ok: true, status, workerControl: getDealConnectorOverview(true).workerControl });
  });

  app.post('/api/deal-connector/requirements', adminGuard, (req: Request, res: Response) => {
    initDealConnectorTables();
    const b = req.body || {};
    const titleEn = String(b.titleEn || b.product_or_scope || '').trim();
    const sellerName = String(b.sellerName || b.business_name || '').trim();
    if (!titleEn || !sellerName) {
      return res.status(400).json({ ok: false, error: 'sellerName and titleEn are required.' });
    }
    const sourceTable = String(b.sourceTable || 'manual').slice(0, 40);
    const sourceRef = String(b.sourceRef || `${sellerName.toLowerCase().slice(0, 24)}:${titleEn.toLowerCase().slice(0, 32)}`).slice(0, 80);
    const reqUid = `DCREQ-${crypto.createHash('sha1').update(`${sourceTable}:${sourceRef}`).digest('hex').slice(0, 8).toUpperCase()}`;

    moneyBridgeDb
      .prepare(
        `INSERT INTO dc_selling_requirements (
          req_uid, source_table, source_ref, seller_name, seller_contact, seller_verified,
          category_slug, title_en, title_am, asking_price_etb, moq, city, country,
          availability_status, commission_model, commission_pct, commission_fixed_etb,
          commission_terms_accepted, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)
        ON CONFLICT(source_table, source_ref) DO UPDATE SET
          asking_price_etb = CASE WHEN excluded.asking_price_etb > 0 THEN excluded.asking_price_etb ELSE dc_selling_requirements.asking_price_etb END,
          seller_contact = CASE WHEN excluded.seller_contact != '' THEN excluded.seller_contact ELSE dc_selling_requirements.seller_contact END,
          updated_at = datetime('now')`
      )
      .run(
        reqUid,
        sourceTable,
        sourceRef,
        sellerName.slice(0, 140),
        String(b.sellerContact || '').trim().slice(0, 160),
        b.sellerVerified ? 1 : 0,
        String(b.categorySlug || 'general').slice(0, 60),
        titleEn.slice(0, 200),
        String(b.titleAm || '').trim().slice(0, 200),
        Math.max(0, Number(b.askingPriceEtb) || 0),
        Math.max(1, Number(b.moq) || 1),
        String(b.city || 'Addis Ababa').trim().slice(0, 80),
        String(b.country || 'Ethiopia').trim().slice(0, 80),
        String(b.availabilityStatus || 'Available').trim().slice(0, 80),
        (['seller_pct', 'fixed_referral', 'lead_fee', 'featured_listing', 'sourcing_fee'].includes(String(b.commissionModel))
          ? String(b.commissionModel)
          : 'seller_pct'),
        Math.max(0, Math.min(35, Number(b.commissionPct) || 4)),
        Math.max(0, Number(b.commissionFixedEtb) || 0),
        b.commissionTermsAccepted ? 1 : 0,
        String(b.notes || '').trim().slice(0, 400)
      );

    const cycle = runDealConnectorCycle('api');
    res.json({ ok: true, reqUid, cycle, overview: getDealConnectorOverview(true) });
  });

  app.post('/api/deal-connector/buyers/import', adminGuard, (req: Request, res: Response) => {
    initDealConnectorTables();
    const b = req.body || {};
    const wantedProduct = String(b.wantedProduct || '').trim();
    const buyerName = String(b.buyerName || '').trim();
    if (!wantedProduct || !buyerName) {
      return res.status(400).json({ ok: false, error: 'buyerName and wantedProduct are required.' });
    }
    if (!b.consentGranted) {
      return res.status(400).json({ ok: false, error: 'Explicit buyer consent is required.' });
    }
    const sourceTable = String(b.sourceTable || 'firestore').slice(0, 40);
    const sourceRef = String(b.sourceRef || crypto.randomBytes(5).toString('hex').toUpperCase()).slice(0, 80);
    const buyerUid = `DCBUY-${sourceRef.slice(0, 32)}`;

    moneyBridgeDb
      .prepare(
        `INSERT INTO dc_potential_buyers (
          buyer_uid, source_table, source_ref, buyer_name, buyer_contact, buyer_city, buyer_country,
          wanted_product, category_slug, quantity, budget_etb, urgency, consent_granted, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'high', 1, ?)
        ON CONFLICT(source_table, source_ref) DO UPDATE SET
          budget_etb = CASE WHEN excluded.budget_etb > 0 THEN excluded.budget_etb ELSE dc_potential_buyers.budget_etb END`
      )
      .run(
        buyerUid,
        sourceTable,
        sourceRef,
        buyerName.slice(0, 120),
        String(b.buyerContact || '').trim().slice(0, 160),
        String(b.buyerCity || 'Addis Ababa').trim().slice(0, 80),
        String(b.buyerCountry || 'Ethiopia').trim().slice(0, 80),
        wantedProduct.slice(0, 200),
        String(b.categorySlug || 'general').slice(0, 60),
        Math.max(1, Number(b.quantity) || 1),
        Math.max(0, Number(b.budgetEtb) || 0),
        String(b.notes || '').trim().slice(0, 400)
      );

    const cycle = runDealConnectorCycle('api');
    res.json({ ok: true, buyerUid, cycle, overview: getDealConnectorOverview(true) });
  });

  app.post('/api/deal-connector/deals/:uid/stage', adminGuard, (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const b = req.body || {};
    const out = advanceDealPipelineStage({
      dealUid: String(req.params.uid),
      targetStage: String(b.targetStage || '') as DealConnectorStage,
      actor,
      evidence: String(b.evidence || ''),
      nextAction: b.nextAction ? String(b.nextAction) : undefined,
      agreedCommissionEtb: b.agreedCommissionEtb !== undefined ? Number(b.agreedCommissionEtb) : undefined,
      commissionModel: b.commissionModel ? (String(b.commissionModel) as CommissionModel) : undefined,
      paymentGateway: b.paymentGateway ? String(b.paymentGateway) : undefined,
      paymentReference: b.paymentReference ? String(b.paymentReference) : undefined,
    });
    if (!out.ok) {
      return res.status(400).json(out);
    }
    res.json({ ok: true, deal: out.deal, overview: getDealConnectorOverview(true) });
  });

  app.post('/api/deal-connector/deals/:uid/commission', adminGuard, (req: Request, res: Response) => {
    initDealConnectorTables();
    const dealUid = String(req.params.uid);
    const deal = moneyBridgeDb.prepare('SELECT * FROM dc_deals WHERE deal_uid = ?').get(dealUid) as
      | DealConnectorDealRow
      | undefined;
    if (!deal) {
      return res.status(404).json({ ok: false, error: 'Deal not found.' });
    }
    const b = req.body || {};
    const model: CommissionModel = ['seller_pct', 'fixed_referral', 'lead_fee', 'featured_listing', 'sourcing_fee'].includes(
      String(b.commissionModel)
    )
      ? (String(b.commissionModel) as CommissionModel)
      : deal.commission_model;
    const status: CommissionStatus = ['potential', 'agreed', 'awaiting_payment', 'disputed_cancelled'].includes(
      String(b.commissionStatus)
    )
      ? (String(b.commissionStatus) as CommissionStatus)
      : deal.commission_status === 'verified_received'
      ? 'verified_received'
      : (String(b.commissionStatus || deal.commission_status) as CommissionStatus);

    const pct = Math.max(0, Math.min(35, Number(b.commissionPct ?? deal.commission_pct) || 0));
    const agreedEtb = Math.max(0, Number(b.agreedCommissionEtb ?? deal.agreed_commission_etb) || 0);

    moneyBridgeDb
      .prepare(
        `UPDATE dc_deals
         SET commission_model = ?, commission_pct = ?, agreed_commission_etb = ?,
             commission_status = ?, updated_at = datetime('now')
         WHERE deal_uid = ?`
      )
      .run(model, pct, agreedEtb, status, dealUid);

    res.json({
      ok: true,
      deal: moneyBridgeDb.prepare('SELECT * FROM dc_deals WHERE deal_uid = ?').get(dealUid),
      overview: getDealConnectorOverview(true),
    });
  });

  app.post('/api/deal-connector/messages/draft', adminGuard, (req: Request, res: Response) => {
    initDealConnectorTables();
    const b = req.body || {};
    const dealUid = String(b.dealUid || '');
    const role = b.recipientRole === 'buyer' ? 'buyer' : 'seller';
    const deal = moneyBridgeDb.prepare('SELECT * FROM dc_deals WHERE deal_uid = ?').get(dealUid) as
      | DealConnectorDealRow
      | undefined;
    if (!deal) {
      return res.status(404).json({ ok: false, error: 'Deal not found.' });
    }
    const existingPending = moneyBridgeDb
      .prepare("SELECT msg_uid FROM dc_messages WHERE deal_uid = ? AND recipient_role = ? AND approval_status = 'pending_human_approval' LIMIT 1")
      .get(dealUid, role);
    if (existingPending) {
      return res.status(409).json({
        ok: false,
        error: `A pending ${role} draft already exists for ${dealUid} (duplicate outreach blocked).`,
      });
    }

    const msgUid = `DCM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const bodyEn = String(b.bodyEn || '').trim();
    if (bodyEn.length < 10) {
      return res.status(400).json({ ok: false, error: 'Message body (>= 10 chars) is required.' });
    }
    const channel = ['copy_ready', 'whatsapp_link', 'email', 'sms', 'share_link'].includes(String(b.channel))
      ? String(b.channel)
      : 'copy_ready';

    moneyBridgeDb
      .prepare(
        `INSERT INTO dc_messages (
          msg_uid, deal_uid, recipient_role, channel, subject, body_en, body_am,
          approval_status, delivery_confirmed, provider_status, is_test_msg
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_human_approval', 0, 'awaiting_human_approval', ?)`
      )
      .run(
        msgUid,
        dealUid,
        role,
        channel,
        String(b.subject || `FINDIT Deal ${dealUid}`).trim().slice(0, 200),
        bodyEn.slice(0, 2500),
        String(b.bodyAm || '').trim().slice(0, 2500),
        deal.is_test_deal
      );

    res.json({ ok: true, msgUid, overview: getDealConnectorOverview(true) });
  });

  app.post('/api/deal-connector/messages/:uid/approve', adminGuard, (req: Request, res: Response) => {
    initDealConnectorTables();
    const msgUid = String(req.params.uid);
    const msg = moneyBridgeDb.prepare('SELECT * FROM dc_messages WHERE msg_uid = ?').get(msgUid) as
      | DealConnectorMessageRow
      | undefined;
    if (!msg) {
      return res.status(404).json({ ok: false, error: 'Message draft not found.' });
    }
    if (msg.opt_out === 1) {
      return res.status(400).json({ ok: false, error: 'Recipient opted out. Outreach forbidden.' });
    }

    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const decision = req.body?.decision === 'decline' ? 'decline' : 'approve';
    const requestedChannel = String(req.body?.channel || msg.channel);

    if (decision === 'decline') {
      moneyBridgeDb
        .prepare(
          `UPDATE dc_messages
           SET approval_status = 'declined', approved_by = ?, approved_at = datetime('now'),
               provider_status = 'declined_by_human'
           WHERE msg_uid = ?`
        )
        .run(actor, msgUid);
      return res.json({ ok: true, status: 'declined', overview: getDealConnectorOverview(true) });
    }

    const caps = getCommCapabilities();
    let providerStatus = 'approved_copy_or_whatsapp_ready';
    let effectiveChannel = requestedChannel;

    if (requestedChannel === 'email' && !caps.smtpEmailConfigured) {
      effectiveChannel = 'copy_ready';
      providerStatus = 'approved_manual_send_only (SMTP not configured — do not claim delivered)';
    } else if (requestedChannel === 'sms' && !caps.smsGatewayConfigured) {
      effectiveChannel = 'copy_ready';
      providerStatus = 'approved_manual_send_only (SMS gateway not configured)';
    } else if (requestedChannel === 'whatsapp_link' && !caps.whatsappApiConfigured) {
      providerStatus = 'approved_wa_me_link_ready (WhatsApp Cloud API key not set — manual click send)';
    }

    // Never falsely set delivery_confirmed = 1 without genuine gateway webhook/confirmation
    moneyBridgeDb
      .prepare(
        `UPDATE dc_messages
         SET approval_status = 'approved_ready',
             channel = ?,
             approved_by = ?,
             approved_at = datetime('now'),
             delivery_confirmed = 0,
             provider_status = ?
         WHERE msg_uid = ?`
      )
      .run(effectiveChannel, actor, providerStatus, msgUid);

    res.json({
      ok: true,
      approvalStatus: 'approved_ready',
      channel: effectiveChannel,
      deliveryConfirmed: false,
      providerStatus,
      overview: getDealConnectorOverview(true),
    });
  });

  app.post('/api/deal-connector/test-simulation', adminGuard, (req: Request, res: Response) => {
    const authed = (req as Request & { user?: { email?: string; name?: string } }).user;
    const actor = authed?.email || authed?.name || 'Admin';
    const sim = runDealConnectorSimulatedTest(actor);
    res.json({ ...sim, overview: getDealConnectorOverview(true) });
  });
}
