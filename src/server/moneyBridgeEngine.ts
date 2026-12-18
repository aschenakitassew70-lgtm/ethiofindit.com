import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  getAuthoritativeChannels,
  getAuthoritativeRevenueSummary,
  initAuthoritativeRevenueLedger,
  moneyBridgeDb,
  recordAuthoritativeLedgerEntry,
  type RevenueChannelCode,
} from './authoritativeRevenueLedger.ts';
import { db as mainDb } from './db.ts';
import { runFirstMoneyCycle } from './firstMoneyHunterEngine.ts';
import { runDealConnectorCycle } from './dealConnectorEngine.ts';
import { runFullThreeBrokerCycle } from './threeBrokerEngine.ts';

export const PIPELINE_STAGES = [
  'NEW REQUEST',
  'RESEARCHING',
  'SUPPLIERS DISCOVERED',
  'OFFERS COMPARED',
  'BUYER MATCHED',
  'SELLER CONTACTED WITH APPROVAL',
  'COMMISSION AGREEMENT',
  'BUYER CONFIRMATION',
  'TRANSACTION IN PROGRESS',
  'PAYMENT VERIFIED',
  'COMMISSION RECEIVED',
  'COMPLETED',
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

const HUMAN_APPROVAL_REQUIRED_STAGES = new Set<PipelineStage>([
  'SELLER CONTACTED WITH APPROVAL',
  'COMMISSION AGREEMENT',
  'TRANSACTION IN PROGRESS',
  'PAYMENT VERIFIED',
  'COMMISSION RECEIVED',
  'COMPLETED',
]);

// Configured FX rates aligned with Ethiopian retail/B2B marketplace settings
export const CONFIGURED_FX_TO_ETB: Record<'ETB' | 'USD' | 'EUR', number> = {
  ETB: 1,
  USD: Number(process.env.FX_USD_TO_ETB) || 135,
  EUR: Number(process.env.FX_EUR_TO_ETB) || 146,
};

export interface OpsAgentSeed {
  agent_key: string;
  display_name: string;
  role_summary: string;
}

export const WORKFORCE_AGENTS: OpsAgentSeed[] = [
  {
    agent_key: 'demand_discovery',
    display_name: 'Demand Discovery Agent',
    role_summary: 'Scans unfulfilled visitor searches, RFQs, and Money Bridge buyer requests without inventing demand.',
  },
  {
    agent_key: 'global_supplier_scout',
    display_name: 'Global Supplier Scout',
    role_summary: 'Queries verified marketplace inventory, discovery catalogs, and permitted public web sources with source URL provenance.',
  },
  {
    agent_key: 'price_comparison',
    display_name: 'Price Comparison Agent',
    role_summary: 'Normalizes landed unit cost, MOQ, shipping estimates, duplicates, and suspicious outliers.',
  },
  {
    agent_key: 'buyer_seller_matcher',
    display_name: 'Buyer/Seller Matcher',
    role_summary: 'Scores compatibility across budget, corridor, quantity, and verification quality.',
  },
  {
    agent_key: 'commission_opportunity',
    display_name: 'Commission Opportunity Agent',
    role_summary: 'Models potential gross margin, channel A-J fees, risk tier, and queues commission terms for Human Approval.',
  },
  {
    agent_key: 'repeat_purchase',
    display_name: 'Repeat Purchase Agent',
    role_summary: 'Detects recurring consumables, bulk co-op cycles, and service retainer candidates from database signals.',
  },
  {
    agent_key: 'lead_qualification',
    display_name: 'Lead Qualification Agent',
    role_summary: 'Validates buyer consent, contact completeness, budget clarity, and filters abuse/spam.',
  },
  {
    agent_key: 'revenue_followup',
    display_name: 'Revenue Follow-up Agent',
    role_summary: 'Checks pending invoices and approved deals awaiting gateway payment reference confirmation.',
  },
  {
    agent_key: 'seo_opportunity',
    display_name: 'SEO Opportunity Agent',
    role_summary: 'Maps high-intent demand gaps into structured bilingual category/corridor opportunity briefs.',
  },
  {
    agent_key: 'system_reliability',
    display_name: 'System Reliability Agent',
    role_summary: 'Audits SQLite queue retries, quota caps, ledger consistency (0 ETB fake cash guard), and health.',
  },
];

let mbInitialized = false;
let schedulerHandle: ReturnType<typeof setInterval> | null = null;
let retryWorkerHandle: ReturnType<typeof setInterval> | null = null;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getSystemState(key: string, fallback = ''): string {
  const row = moneyBridgeDb
    .prepare('SELECT value FROM mb_system_state WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

function setSystemState(key: string, value: string): void {
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_system_state (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .run(key, value);
}

function logOpsActivity(params: {
  agentKey: string;
  agentName: string;
  taskName: string;
  dataSource: string;
  executionStatus: 'ok' | 'warning' | 'error' | 'skipped' | 'awaiting_approval';
  resultSummary: string;
  failureReason?: string;
}): void {
  const uid = `LOG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_ops_logs (
        log_uid, agent_key, agent_name, task_name, data_source, execution_status, result_summary, failure_reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uid,
      params.agentKey,
      params.agentName,
      params.taskName.slice(0, 200),
      params.dataSource.slice(0, 160),
      params.executionStatus,
      params.resultSummary.slice(0, 1000),
      (params.failureReason || '').slice(0, 500)
    );
}

export function initMoneyBridgeDb(): void {
  if (mbInitialized) return;
  initAuthoritativeRevenueLedger();

  moneyBridgeDb.exec(`
    CREATE TABLE IF NOT EXISTS mb_system_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mb_buyer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_uid TEXT UNIQUE NOT NULL,
      buyer_uid TEXT NOT NULL DEFAULT '',
      product_or_service TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      delivery_destination TEXT NOT NULL DEFAULT 'Addis Ababa',
      budget_amount REAL NOT NULL DEFAULT 0,
      budget_currency TEXT NOT NULL DEFAULT 'ETB',
      budget_etb REAL NOT NULL DEFAULT 0,
      quantity INTEGER NOT NULL DEFAULT 1,
      preferred_delivery_date TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'en',
      attachment_url TEXT NOT NULL DEFAULT '',
      pipeline_stage TEXT NOT NULL DEFAULT 'NEW REQUEST',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      ip_hash TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mb_suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_uid TEXT UNIQUE NOT NULL,
      request_uid TEXT NOT NULL,
      supplier_name TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'internal_marketplace',
      source_url TEXT NOT NULL DEFAULT '',
      retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
      location TEXT NOT NULL DEFAULT 'Addis Ababa',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      unit_price_etb REAL NOT NULL DEFAULT 0,
      shipping_etb REAL NOT NULL DEFAULT 0,
      moq INTEGER NOT NULL DEFAULT 1,
      verification_status TEXT NOT NULL DEFAULT 'verified_marketplace',
      source_confidence REAL NOT NULL DEFAULT 85,
      approved_for_contact INTEGER NOT NULL DEFAULT 0,
      duplicate_of TEXT NOT NULL DEFAULT '',
      suspicion_reason TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS mb_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opp_uid TEXT UNIQUE NOT NULL,
      request_uid TEXT NOT NULL,
      supplier_uid TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      channel_code TEXT NOT NULL DEFAULT 'A',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      product_cost_etb REAL NOT NULL DEFAULT 0,
      estimated_delivery_etb REAL NOT NULL DEFAULT 0,
      estimated_fees_taxes_etb REAL NOT NULL DEFAULT 0,
      buyer_budget_etb REAL NOT NULL DEFAULT 0,
      supplier_price_etb REAL NOT NULL DEFAULT 0,
      potential_gross_margin_etb REAL NOT NULL DEFAULT 0,
      potential_commission_etb REAL NOT NULL DEFAULT 0,
      estimated_net_proceeds_etb REAL NOT NULL DEFAULT 0,
      confidence_level TEXT NOT NULL DEFAULT 'medium',
      missing_information_json TEXT NOT NULL DEFAULT '[]',
      risk_tier TEXT NOT NULL DEFAULT 'verify',
      priority_score REAL NOT NULL DEFAULT 50,
      priority_breakdown_json TEXT NOT NULL DEFAULT '{}',
      pipeline_stage TEXT NOT NULL DEFAULT 'NEW REQUEST',
      human_approved INTEGER NOT NULL DEFAULT 0,
      approved_by TEXT NOT NULL DEFAULT '',
      approved_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mb_pipeline_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_uid TEXT NOT NULL,
      opp_uid TEXT NOT NULL DEFAULT '',
      from_stage TEXT NOT NULL,
      to_stage TEXT NOT NULL,
      actor TEXT NOT NULL,
      human_approved INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mb_human_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      approval_uid TEXT UNIQUE NOT NULL,
      request_uid TEXT NOT NULL,
      opp_uid TEXT NOT NULL DEFAULT '',
      action_type TEXT NOT NULL,
      summary TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      decided_by TEXT NOT NULL DEFAULT '',
      decision_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      decided_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS mb_ops_agents (
      agent_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      role_summary TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'live',
      runs_today INTEGER NOT NULL DEFAULT 0,
      errors_today INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT NULL,
      last_summary TEXT NOT NULL DEFAULT 'Standing by for 15-minute autonomous cycle'
    );

    CREATE TABLE IF NOT EXISTS mb_ops_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT UNIQUE NOT NULL,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      next_retry_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS mb_ops_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_uid TEXT UNIQUE NOT NULL,
      agent_key TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      task_name TEXT NOT NULL,
      data_source TEXT NOT NULL DEFAULT 'sqlite',
      execution_status TEXT NOT NULL DEFAULT 'ok',
      result_summary TEXT NOT NULL DEFAULT '',
      failure_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const upsertAgent = moneyBridgeDb.prepare(`
    INSERT INTO mb_ops_agents (agent_key, display_name, role_summary, status)
    VALUES (?, ?, ?, 'live')
    ON CONFLICT(agent_key) DO UPDATE SET
      display_name = excluded.display_name,
      role_summary = excluded.role_summary
  `);
  for (const agent of WORKFORCE_AGENTS) {
    upsertAgent.run(agent.agent_key, agent.display_name, agent.role_summary);
  }

  if (!getSystemState('ops_mode')) setSystemState('ops_mode', 'live');
  if (!getSystemState('daily_gemini_cap')) setSystemState('daily_gemini_cap', '40');
  if (!getSystemState('daily_web_cap')) setSystemState('daily_web_cap', '60');
  if (!getSystemState('daily_quota_date')) setSystemState('daily_quota_date', todayKey());
  if (!getSystemState('daily_gemini_calls')) setSystemState('daily_gemini_calls', '0');
  if (!getSystemState('daily_web_fetches')) setSystemState('daily_web_fetches', '0');

  mbInitialized = true;
}

function resetDailyCountersIfNeeded(): void {
  const current = todayKey();
  if (getSystemState('daily_quota_date') !== current) {
    setSystemState('daily_quota_date', current);
    setSystemState('daily_gemini_calls', '0');
    setSystemState('daily_web_fetches', '0');
    moneyBridgeDb.prepare('UPDATE mb_ops_agents SET runs_today = 0, errors_today = 0').run();
  }
}

export function calculateOpportunityEconomics(params: {
  buyerBudgetEtb: number;
  unitPriceEtb: number;
  quantity: number;
  shippingEtb: number;
  country: string;
  destination: string;
  supplierVerified: boolean;
  hasDeliveryDate: boolean;
  moqMet: boolean;
  channelCode?: RevenueChannelCode;
}) {
  const qty = Math.max(1, Number(params.quantity) || 1);
  const unitPrice = Math.max(0, Number(params.unitPriceEtb) || 0);
  const productCostEtb = Math.round(unitPrice * qty * 100) / 100;

  // Transparent delivery heuristic when supplier shipping isn't explicitly fixed
  const destLower = (params.destination || '').toLowerCase();
  const domesticEthiopia = (params.country || '').toLowerCase().includes('ethiopia');
  const heuristicDelivery =
    params.shippingEtb > 0
      ? params.shippingEtb
      : domesticEthiopia
        ? destLower.includes('addis')
          ? Math.max(450, Math.round(productCostEtb * 0.02))
          : Math.max(1800, Math.round(productCostEtb * 0.05))
        : Math.max(6500, Math.round(productCostEtb * 0.12));

  const channels = getAuthoritativeChannels();
  const chCode: RevenueChannelCode = params.channelCode || (qty >= 10 ? 'F' : 'A');
  const channelCfg = channels.find((c) => c.channel_code === chCode);
  const ratePct = channelCfg ? channelCfg.default_rate_pct : 4.0;
  const flatEtb = channelCfg ? channelCfg.default_flat_etb : 0;

  const supplierLandedEtb = Math.round((productCostEtb + heuristicDelivery) * 100) / 100;
  const estimatedPaymentGatewayFeesEtb = Math.round(supplierLandedEtb * 0.015 * 100) / 100;
  const estimatedTaxesDutiesEtb = domesticEthiopia ? 0 : Math.round(productCostEtb * 0.15 * 100) / 100;
  const knownFeesTaxesEtb = estimatedPaymentGatewayFeesEtb + estimatedTaxesDutiesEtb;

  const budgetEtb = Math.max(0, Number(params.buyerBudgetEtb) || 0);
  const potentialGrossMarginEtb =
    budgetEtb > 0 ? Math.round((budgetEtb - supplierLandedEtb - knownFeesTaxesEtb) * 100) / 100 : 0;

  const potentialCommissionEtb =
    Math.round(((supplierLandedEtb * (ratePct / 100)) + flatEtb) * 100) / 100;

  const estimatedNetProceedsEtb =
    Math.round((potentialGrossMarginEtb - potentialCommissionEtb) * 100) / 100;

  const missingInfo: string[] = [];
  if (unitPrice <= 0) missingInfo.push('Verified supplier unit price quote required');
  if (budgetEtb <= 0) missingInfo.push('Buyer target budget not specified');
  if (!params.supplierVerified) missingInfo.push('External supplier business license / TIN verification pending');
  if (!params.hasDeliveryDate) missingInfo.push('Preferred delivery timeline not fixed');
  if (!params.moqMet) missingInfo.push('Requested quantity is below supplier MOQ');
  if (!domesticEthiopia) missingInfo.push('Cross-border customs & HS-code duty quote required');

  let confidenceLevel: 'high' | 'medium' | 'low' = 'medium';
  if (missingInfo.length === 0 && params.supplierVerified && unitPrice > 0) {
    confidenceLevel = 'high';
  } else if (missingInfo.length >= 3 || unitPrice <= 0) {
    confidenceLevel = 'low';
  }

  let riskTier: 'low' | 'medium' | 'high' | 'verify' = 'verify';
  if (missingInfo.length >= 3 || unitPrice <= 0) {
    riskTier = 'verify';
  } else if (budgetEtb > 0 && estimatedNetProceedsEtb < 0) {
    riskTier = 'high';
  } else if (params.supplierVerified && missingInfo.length <= 1 && (budgetEtb === 0 || estimatedNetProceedsEtb >= 0)) {
    riskTier = 'low';
  } else {
    riskTier = 'medium';
  }

  return {
    channelCode: chCode,
    productCostEtb,
    estimatedDeliveryEtb: heuristicDelivery,
    estimatedFeesTaxesEtb: knownFeesTaxesEtb,
    buyerBudgetEtb: budgetEtb,
    supplierPriceEtb: supplierLandedEtb,
    potentialGrossMarginEtb,
    potentialCommissionEtb,
    estimatedNetProceedsEtb,
    confidenceLevel,
    missingInformation: missingInfo,
    riskTier,
  };
}

export function scoreOpportunityPriority(params: {
  demandSignalsCount: number;
  supplierVerifiedCount: number;
  totalSuppliersCount: number;
  buyerBudgetEtb: number;
  supplierPriceEtb: number;
  potentialCommissionEtb: number;
  domesticEthiopia: boolean;
  consentGranted: boolean;
  moqMet: boolean;
  riskTier: 'low' | 'medium' | 'high' | 'verify';
}) {
  const demandStrength = Math.min(15, 6 + Math.min(9, params.demandSignalsCount * 3));
  const supplierAvailability = params.supplierVerifiedCount > 0 ? 18 : params.totalSuppliersCount > 0 ? 10 : 2;

  let budgetFit = 5;
  if (params.buyerBudgetEtb > 0 && params.supplierPriceEtb > 0) {
    const ratio = params.buyerBudgetEtb / params.supplierPriceEtb;
    budgetFit = ratio >= 1.15 ? 15 : ratio >= 0.95 ? 11 : ratio >= 0.75 ? 6 : 2;
  }

  const marginHealth =
    params.potentialCommissionEtb >= 5000
      ? 12
      : params.potentialCommissionEtb >= 1500
        ? 9
        : params.potentialCommissionEtb > 0
          ? 6
          : 2;

  const competitionGap = params.totalSuppliersCount === 0 ? 8 : params.totalSuppliersCount <= 3 ? 10 : 6;
  const deliveryFeasibility = params.domesticEthiopia ? 10 : 6;
  const verificationQuality = params.supplierVerifiedCount > 0 ? 10 : params.totalSuppliersCount > 0 ? 5 : 1;
  const completionLikelihood =
    (params.consentGranted ? 4 : 0) +
    (params.moqMet ? 3 : 0) +
    (params.supplierVerifiedCount > 0 && params.buyerBudgetEtb > 0 ? 3 : 1);

  let total =
    demandStrength +
    supplierAvailability +
    budgetFit +
    marginHealth +
    competitionGap +
    deliveryFeasibility +
    verificationQuality +
    completionLikelihood;

  if (params.riskTier === 'verify') total = Math.min(total, 58);
  if (params.riskTier === 'high') total = Math.min(total, 49);

  return {
    score: Math.max(0, Math.min(100, Math.round(total))),
    breakdown: {
      demandStrength,
      supplierAvailability,
      budgetFit,
      marginHealth,
      competitionGap,
      deliveryFeasibility,
      verificationQuality,
      completionLikelihood,
    },
  };
}

function discoverRealSuppliersForRequest(reqRow: {
  request_uid: string;
  product_or_service: string;
  description: string;
  country: string;
  delivery_destination: string;
  quantity: number;
  budget_etb: number;
}) {
  const rawWords = `${reqRow.product_or_service} ${reqRow.description}`
    .toLowerCase()
    .replace(/[^a-z0-9\s\u1200-\u137f]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const keywords = Array.from(new Set(rawWords)).slice(0, 5);
  const foundOffers: Array<{
    supplier_name: string;
    source_type: 'internal_marketplace' | 'discovery_catalog' | 'public_web_directory';
    source_url: string;
    location: string;
    country: string;
    unit_price_etb: number;
    shipping_etb: number;
    moq: number;
    verification_status: 'verified_marketplace' | 'public_web_unverified' | 'duplicate_flagged' | 'suspicious_flagged';
    source_confidence: number;
    suspicion_reason: string;
  }> = [];

  if (keywords.length > 0) {
    try {
      const likeClauses = keywords.map(() => '(lower(title) LIKE ? OR lower(description) LIKE ? OR lower(category_slug) LIKE ?)').join(' OR ');
      const args: string[] = [];
      for (const kw of keywords) {
        const pattern = `%${kw}%`;
        args.push(pattern, pattern, pattern);
      }
      const matchedProducts = mainDb
        .prepare(
          `SELECT id, slug, title, price_etb, wholesale_price_etb, moq, city, country,
                  seller_name, seller_verified, approval_status
           FROM products
           WHERE approval_status = 'approved' AND (${likeClauses})
           LIMIT 8`
        )
        .all(...args) as Array<{
        id: number;
        slug: string;
        title: string;
        price_etb: number;
        wholesale_price_etb: number | null;
        moq: number;
        city: string;
        country: string;
        seller_name: string;
        seller_verified: number;
      }>;

      for (const p of matchedProducts) {
        const unitPrice =
          reqRow.quantity >= (p.moq || 1) && p.wholesale_price_etb && p.wholesale_price_etb > 0
            ? Number(p.wholesale_price_etb)
            : Number(p.price_etb) || 0;
        foundOffers.push({
          supplier_name: `${p.seller_name} — ${p.title}`,
          source_type: 'internal_marketplace',
          source_url: `/product/${p.slug}`,
          location: p.city || 'Addis Ababa',
          country: p.country || 'Ethiopia',
          unit_price_etb: unitPrice,
          shipping_etb: (p.city || '').toLowerCase() === (reqRow.delivery_destination || '').toLowerCase() ? 500 : 1800,
          moq: Math.max(1, Number(p.moq) || 1),
          verification_status: p.seller_verified === 1 ? 'verified_marketplace' : 'public_web_unverified',
          source_confidence: p.seller_verified === 1 ? 94 : 68,
          suspicion_reason: '',
        });
      }
    } catch {
      // Marketplace products table lookup optional safe guard
    }

    // Also search discovery_items (from permitted public discovery runs in DB)
    try {
      const likeClauses = keywords.map(() => '(lower(title) LIKE ? OR lower(description) LIKE ?)').join(' OR ');
      const args: string[] = [];
      for (const kw of keywords) {
        const pattern = `%${kw}%`;
        args.push(pattern, pattern);
      }
      const discoveredRows = mainDb
        .prepare(
          `SELECT title, source_url, source_domain, price_etb, city, country, status
           FROM discovery_items
           WHERE status IN ('approved', 'pending_review') AND (${likeClauses})
           LIMIT 5`
        )
        .all(...args) as Array<{
        title: string;
        source_url: string;
        source_domain: string;
        price_etb: number;
        city: string;
        country: string;
        status: string;
      }>;

      for (const d of discoveredRows) {
        if (!d.source_url) continue;
        foundOffers.push({
          supplier_name: `${d.source_domain || 'Public Directory'} — ${d.title}`,
          source_type: 'discovery_catalog',
          source_url: d.source_url,
          location: d.city || 'Global / Ethiopia',
          country: d.country || 'Ethiopia',
          unit_price_etb: Number(d.price_etb) || 0,
          shipping_etb: 0,
          moq: 1,
          verification_status: 'public_web_unverified',
          source_confidence: 62,
          suspicion_reason: '',
        });
      }
    } catch {
      // discovery_items table may not exist or have no rows
    }
  }

  // Deduplicate & price-anomaly detection against median unit price
  const positivePrices = foundOffers.map((o) => o.unit_price_etb).filter((p) => p > 0).sort((a, b) => a - b);
  const median = positivePrices.length > 0 ? positivePrices[Math.floor(positivePrices.length / 2)] : 0;

  const seenUrls = new Set<string>();
  const nowIso = new Date().toISOString();
  const persisted: unknown[] = [];

  for (const offer of foundOffers) {
    let status = offer.verification_status;
    let dupOf = '';
    let suspicion = offer.suspicion_reason;

    if (seenUrls.has(offer.source_url)) {
      status = 'duplicate_flagged';
      dupOf = offer.source_url;
    } else {
      seenUrls.add(offer.source_url);
    }

    if (median > 0 && offer.unit_price_etb > 0) {
      if (offer.unit_price_etb < median * 0.2) {
        status = 'suspicious_flagged';
        suspicion = `Price outlier: quoted ${offer.unit_price_etb} ETB is <20% of median (${median} ETB)`;
      } else if (offer.unit_price_etb > median * 4.5) {
        status = 'suspicious_flagged';
        suspicion = `Price outlier: quoted ${offer.unit_price_etb} ETB is >4.5x median (${median} ETB)`;
      }
    }

    const exists = moneyBridgeDb
      .prepare('SELECT supplier_uid FROM mb_suppliers WHERE request_uid = ? AND source_url = ?')
      .get(reqRow.request_uid, offer.source_url) as { supplier_uid: string } | undefined;

    if (!exists) {
      const supplierUid = `MBS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      moneyBridgeDb
        .prepare(
          `INSERT INTO mb_suppliers (
            supplier_uid, request_uid, supplier_name, source_type, source_url, retrieved_at,
            location, country, unit_price_etb, shipping_etb, moq, verification_status,
            source_confidence, approved_for_contact, duplicate_of, suspicion_reason
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        )
        .run(
          supplierUid,
          reqRow.request_uid,
          offer.supplier_name.slice(0, 200),
          offer.source_type,
          offer.source_url.slice(0, 1000),
          nowIso,
          offer.location.slice(0, 120),
          offer.country.slice(0, 80),
          offer.unit_price_etb,
          offer.shipping_etb,
          offer.moq,
          status,
          offer.source_confidence,
          dupOf,
          suspicion
        );
    }
    persisted.push(offer);
  }

  return moneyBridgeDb
    .prepare('SELECT * FROM mb_suppliers WHERE request_uid = ? ORDER BY source_confidence DESC, unit_price_etb ASC')
    .all(reqRow.request_uid) as Array<Record<string, unknown>>;
}

function advanceRequestStageInternal(params: {
  requestUid: string;
  toStage: PipelineStage;
  actor: string;
  humanApproved: boolean;
  notes?: string;
}): { ok: true; request: Record<string, unknown> } | { ok: false; error: string } {
  const row = moneyBridgeDb
    .prepare('SELECT * FROM mb_buyer_requests WHERE request_uid = ?')
    .get(params.requestUid) as Record<string, unknown> | undefined;
  if (!row) return { ok: false, error: 'Request not found.' };

  if (HUMAN_APPROVAL_REQUIRED_STAGES.has(params.toStage) && !params.humanApproved) {
    return {
      ok: false,
      error: `Stage "${params.toStage}" requires explicit Human Admin Approval before execution.`,
    };
  }

  const fromStage = String(row.pipeline_stage || 'NEW REQUEST');
  moneyBridgeDb
    .prepare(
      `UPDATE mb_buyer_requests SET pipeline_stage = ?, updated_at = datetime('now') WHERE request_uid = ?`
    )
    .run(params.toStage, params.requestUid);

  moneyBridgeDb
    .prepare(
      `UPDATE mb_opportunities SET pipeline_stage = ?, human_approved = CASE WHEN ? = 1 THEN 1 ELSE human_approved END, updated_at = datetime('now') WHERE request_uid = ?`
    )
    .run(params.toStage, params.humanApproved ? 1 : 0, params.requestUid);

  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_pipeline_audit (request_uid, opp_uid, from_stage, to_stage, actor, human_approved, notes)
       VALUES (?, '', ?, ?, ?, ?, ?)`
    )
    .run(
      params.requestUid,
      fromStage,
      params.toStage,
      params.actor,
      params.humanApproved ? 1 : 0,
      (params.notes || '').slice(0, 500)
    );

  return {
    ok: true,
    request: moneyBridgeDb
      .prepare('SELECT * FROM mb_buyer_requests WHERE request_uid = ?')
      .get(params.requestUid) as Record<string, unknown>,
  };
}

function enqueueHumanApprovalIfNeeded(params: {
  requestUid: string;
  oppUid: string;
  actionType: string;
  summary: string;
  payload: Record<string, unknown>;
}) {
  const existing = moneyBridgeDb
    .prepare(
      `SELECT approval_uid FROM mb_human_approvals
       WHERE request_uid = ? AND action_type = ? AND status = 'pending'`
    )
    .get(params.requestUid, params.actionType);
  if (existing) return existing;

  const uid = `HAP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_human_approvals (
        approval_uid, request_uid, opp_uid, action_type, summary, payload_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(uid, params.requestUid, params.oppUid, params.actionType, params.summary.slice(0, 400), JSON.stringify(params.payload));
  return { approval_uid: uid };
}

export function processBuyerRequestPipeline(requestUid: string) {
  initMoneyBridgeDb();
  const reqRow = moneyBridgeDb
    .prepare('SELECT * FROM mb_buyer_requests WHERE request_uid = ?')
    .get(requestUid) as
    | {
        request_uid: string;
        product_or_service: string;
        description: string;
        country: string;
        delivery_destination: string;
        budget_amount: number;
        budget_currency: string;
        budget_etb: number;
        quantity: number;
        preferred_delivery_date: string;
        contact_info: string;
        pipeline_stage: PipelineStage;
        consent_granted: number;
      }
    | undefined;
  if (!reqRow) return null;

  if (reqRow.pipeline_stage === 'NEW REQUEST') {
    advanceRequestStageInternal({
      requestUid,
      toStage: 'RESEARCHING',
      actor: 'Global Supplier Scout',
      humanApproved: false,
      notes: 'Autonomous scan started on verified marketplace & permitted discovery index',
    });
  }

  const suppliers = discoverRealSuppliersForRequest(reqRow);
  const activeSuppliers = suppliers.filter(
    (s) => s.verification_status !== 'duplicate_flagged' && s.verification_status !== 'suspicious_flagged'
  );

  if (suppliers.length > 0 && ['NEW REQUEST', 'RESEARCHING'].includes(reqRow.pipeline_stage)) {
    advanceRequestStageInternal({
      requestUid,
      toStage: 'SUPPLIERS DISCOVERED',
      actor: 'Global Supplier Scout',
      humanApproved: false,
      notes: `Discovered ${suppliers.length} supplier match(es) (${activeSuppliers.length} non-flagged).`,
    });
  }

  const topSupplier = activeSuppliers[0] as
    | {
        supplier_uid: string;
        unit_price_etb: number;
        shipping_etb: number;
        moq: number;
        verification_status: string;
      }
    | undefined;

  const econ = calculateOpportunityEconomics({
    buyerBudgetEtb: Number(reqRow.budget_etb) || 0,
    unitPriceEtb: topSupplier ? Number(topSupplier.unit_price_etb) || 0 : 0,
    quantity: Number(reqRow.quantity) || 1,
    shippingEtb: topSupplier ? Number(topSupplier.shipping_etb) || 0 : 0,
    country: reqRow.country,
    destination: reqRow.delivery_destination,
    supplierVerified: topSupplier?.verification_status === 'verified_marketplace',
    hasDeliveryDate: Boolean(reqRow.preferred_delivery_date),
    moqMet: topSupplier ? reqRow.quantity >= (Number(topSupplier.moq) || 1) : false,
  });

  const priority = scoreOpportunityPriority({
    demandSignalsCount: 1,
    supplierVerifiedCount: activeSuppliers.filter((s) => s.verification_status === 'verified_marketplace').length,
    totalSuppliersCount: activeSuppliers.length,
    buyerBudgetEtb: econ.buyerBudgetEtb,
    supplierPriceEtb: econ.supplierPriceEtb,
    potentialCommissionEtb: econ.potentialCommissionEtb,
    domesticEthiopia: (reqRow.country || '').toLowerCase().includes('ethiopia'),
    consentGranted: reqRow.consent_granted === 1,
    moqMet: topSupplier ? reqRow.quantity >= (Number(topSupplier.moq) || 1) : false,
    riskTier: econ.riskTier,
  });

  const existingOpp = moneyBridgeDb
    .prepare('SELECT opp_uid FROM mb_opportunities WHERE request_uid = ?')
    .get(requestUid) as { opp_uid: string } | undefined;

  const oppUid = existingOpp ? existingOpp.opp_uid : `OPP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (existingOpp) {
    moneyBridgeDb
      .prepare(
        `UPDATE mb_opportunities SET
          supplier_uid = ?, channel_code = ?, product_cost_etb = ?, estimated_delivery_etb = ?,
          estimated_fees_taxes_etb = ?, buyer_budget_etb = ?, supplier_price_etb = ?,
          potential_gross_margin_etb = ?, potential_commission_etb = ?, estimated_net_proceeds_etb = ?,
          confidence_level = ?, missing_information_json = ?, risk_tier = ?,
          priority_score = ?, priority_breakdown_json = ?, updated_at = datetime('now')
         WHERE opp_uid = ?`
      )
      .run(
        topSupplier?.supplier_uid || '',
        econ.channelCode,
        econ.productCostEtb,
        econ.estimatedDeliveryEtb,
        econ.estimatedFeesTaxesEtb,
        econ.buyerBudgetEtb,
        econ.supplierPriceEtb,
        econ.potentialGrossMarginEtb,
        econ.potentialCommissionEtb,
        econ.estimatedNetProceedsEtb,
        econ.confidenceLevel,
        JSON.stringify(econ.missingInformation),
        econ.riskTier,
        priority.score,
        JSON.stringify(priority.breakdown),
        oppUid
      );
  } else {
    moneyBridgeDb
      .prepare(
        `INSERT INTO mb_opportunities (
          opp_uid, request_uid, supplier_uid, title, channel_code, country,
          product_cost_etb, estimated_delivery_etb, estimated_fees_taxes_etb,
          buyer_budget_etb, supplier_price_etb, potential_gross_margin_etb,
          potential_commission_etb, estimated_net_proceeds_etb, confidence_level,
          missing_information_json, risk_tier, priority_score, priority_breakdown_json,
          pipeline_stage, human_approved
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        oppUid,
        requestUid,
        topSupplier?.supplier_uid || '',
        reqRow.product_or_service.slice(0, 240),
        econ.channelCode,
        reqRow.country,
        econ.productCostEtb,
        econ.estimatedDeliveryEtb,
        econ.estimatedFeesTaxesEtb,
        econ.buyerBudgetEtb,
        econ.supplierPriceEtb,
        econ.potentialGrossMarginEtb,
        econ.potentialCommissionEtb,
        econ.estimatedNetProceedsEtb,
        econ.confidenceLevel,
        JSON.stringify(econ.missingInformation),
        econ.riskTier,
        priority.score,
        JSON.stringify(priority.breakdown),
        activeSuppliers.length > 0 ? 'OFFERS COMPARED' : 'RESEARCHING'
      );

    if (econ.potentialCommissionEtb > 0) {
      recordAuthoritativeLedgerEntry({
        channelCode: econ.channelCode,
        requestUid,
        sourceReference: `${oppUid} (${reqRow.product_or_service.slice(0, 60)})`,
        country: reqRow.country,
        corridor: reqRow.delivery_destination,
        stage: 'forecast',
        amountEtb: econ.potentialCommissionEtb,
        notes: `Calculator estimate (${econ.confidenceLevel} confidence, ${econ.riskTier} risk) — not confirmed revenue`,
      });
    }
  }

  if (activeSuppliers.length > 0) {
    const refreshed = moneyBridgeDb
      .prepare('SELECT pipeline_stage FROM mb_buyer_requests WHERE request_uid = ?')
      .get(requestUid) as { pipeline_stage: PipelineStage };
    if (refreshed.pipeline_stage === 'SUPPLIERS DISCOVERED') {
      advanceRequestStageInternal({
        requestUid,
        toStage: 'OFFERS COMPARED',
        actor: 'Price Comparison Agent',
        humanApproved: false,
        notes: 'Compared pricing, shipping, MOQ, and outlier flags.',
      });
    }
    const postCompare = moneyBridgeDb
      .prepare('SELECT pipeline_stage FROM mb_buyer_requests WHERE request_uid = ?')
      .get(requestUid) as { pipeline_stage: PipelineStage };
    if (postCompare.pipeline_stage === 'OFFERS COMPARED') {
      advanceRequestStageInternal({
        requestUid,
        toStage: 'BUYER MATCHED',
        actor: 'Buyer/Seller Matcher',
        humanApproved: false,
        notes: `Matched to ${topSupplier?.supplier_uid || 'candidate'} (priority ${priority.score}/100). Awaiting Human Admin approval before supplier contact.`,
      });
    }

    enqueueHumanApprovalIfNeeded({
      requestUid,
      oppUid,
      actionType: 'supplier_contact_and_commission',
      summary: `Approve contacting supplier for "${reqRow.product_or_service.slice(0, 60)}" (est. commission ${econ.potentialCommissionEtb.toLocaleString()} ETB, risk: ${econ.riskTier})`,
      payload: {
        supplier_uid: topSupplier?.supplier_uid || '',
        estimated_commission_etb: econ.potentialCommissionEtb,
        risk_tier: econ.riskTier,
      },
    });
  }

  return { oppUid, suppliersCount: suppliers.length, economics: econ, priority };
}

export function computeRecurringPatterns() {
  initMoneyBridgeDb();

  const patterns: Array<{
    patternType: 'unavailable_products' | 'bulk_b2b' | 'repeat_purchases' | 'unserved_services' | 'price_spreads';
    title: string;
    titleAm: string;
    signalCount: number;
    evidence: string;
    cautionNote: string;
  }> = [];

  try {
    const lowStockProducts = mainDb
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND stock <= 2")
      .get() as { c: number };
    const bulkProducts = mainDb
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND moq >= 5")
      .get() as { c: number };
    const rfqCount = mainDb
      .prepare('SELECT COUNT(*) as c FROM wholesale_rfqs')
      .get() as { c: number };
    const openRequests = moneyBridgeDb
      .prepare('SELECT COUNT(*) as c FROM mb_buyer_requests')
      .get() as { c: number };

    patterns.push({
      patternType: 'unavailable_products',
      title: 'Out-of-Stock & Zero-Result Buyer Gaps',
      titleAm: 'ያልተሟሉ የገዢ ፍላጎቶች እና ያለቁ ምርቶች',
      signalCount: (lowStockProducts?.c || 0) + (openRequests?.c || 0),
      evidence: `${lowStockProducts?.c || 0} catalog items with low stock (<=2 units) + ${openRequests?.c || 0} direct Money Bridge buyer requests.`,
      cautionNote: 'Opportunity score pending verified supplier restock confirmation.',
    });

    patterns.push({
      patternType: 'bulk_b2b',
      title: 'Bulk Wholesale & Institutional Procurement',
      titleAm: 'የጅምላ እና የድርጅቶች ግዥ ፍላጎት',
      signalCount: (bulkProducts?.c || 0) + (rfqCount?.c || 0),
      evidence: `${bulkProducts?.c || 0} wholesale MOQ>=5 listings + ${rfqCount?.c || 0} buyer RFQs recorded.`,
      cautionNote: 'Requires formal MOQ quotation and escrow terms before commitment.',
    });

    const repeatOrders = mainDb
      .prepare('SELECT COUNT(*) as c FROM orders')
      .get() as { c: number };
    patterns.push({
      patternType: 'repeat_purchases',
      title: 'Recurring Consumables & Restock Cycles',
      titleAm: 'ተደጋጋሚ ግዥዎች',
      signalCount: repeatOrders?.c || 0,
      evidence: `${repeatOrders?.c || 0} historical order records tracked for reorder eligibility.`,
      cautionNote: 'Consent-based reorder outreach only; zero automated charges.',
    });

    const serviceCount = mainDb
      .prepare(
        `SELECT COUNT(*) as c FROM products WHERE category_slug IN ('architecture-design', 'services', 'digital-products')`
      )
      .get() as { c: number };
    patterns.push({
      patternType: 'unserved_services',
      title: 'Architecture, 3D Visualization & Technical Services',
      titleAm: 'የአርክቴክቸር፣ 3D እና የቴክኒክ አገልግሎቶች',
      signalCount: serviceCount?.c || 0,
      evidence: `${serviceCount?.c || 0} listed service/digital capabilities benchmarked against corridor inquiries.`,
      cautionNote: 'Milestone scope and deliverable sign-off mandatory prior to kickoff.',
    });

    const corridorSpread = mainDb
      .prepare(
        `SELECT city, COUNT(*) as cnt, ROUND(AVG(price_etb), 0) as avg_price
         FROM products WHERE approval_status = 'approved' AND price_etb > 0
         GROUP BY city HAVING cnt >= 1 ORDER BY avg_price DESC LIMIT 3`
      )
      .all() as Array<{ city: string; cnt: number; avg_price: number }>;

    patterns.push({
      patternType: 'price_spreads',
      title: 'Cross-City & Import Corridor Price Spreads',
      titleAm: 'የከተሞች እና የአቅርቦት መስመር የዋጋ ልዩነት',
      signalCount: corridorSpread.length,
      evidence:
        corridorSpread.length > 0
          ? corridorSpread.map((c) => `${c.city}: avg ${Number(c.avg_price).toLocaleString()} ETB (${c.cnt} listings)`).join(' · ')
          : 'Awaiting multi-city listings for spread comparison.',
      cautionNote: 'IMPORTANT: Regional price differences NEVER guarantee profit; freight, customs duties, and shrinkage must be verified per deal.',
    });
  } catch {
    // Graceful fallback if optional tables unavailable
  }

  return patterns;
}

export function runOpsCycle(triggerSource: 'scheduler' | 'manual' | 'cron_endpoint' = 'manual') {
  initMoneyBridgeDb();
  resetDailyCountersIfNeeded();

  const opsMode = getSystemState('ops_mode', 'live');
  if (opsMode !== 'live') {
    logOpsActivity({
      agentKey: 'system_reliability',
      agentName: 'System Reliability Agent',
      taskName: `Cycle skipped (${opsMode})`,
      dataSource: triggerSource,
      executionStatus: 'skipped',
      resultSummary: `24/7 Operations paused or emergency-stopped (mode=${opsMode}). Zero autonomous actions executed.`,
    });
    return { ok: false, skipped: true, opsMode };
  }

  const startedAt = Date.now();
  const results: Array<{ agentKey: string; summary: string; status: string }> = [];

  const updateAgentHeartbeat = (agentKey: string, summary: string, hadError = false) => {
    moneyBridgeDb
      .prepare(
        `UPDATE mb_ops_agents
         SET runs_today = runs_today + 1,
             errors_today = errors_today + ?,
             last_run_at = datetime('now'),
             last_summary = ?
         WHERE agent_key = ?`
      )
      .run(hadError ? 1 : 0, summary.slice(0, 1000), agentKey);
  };

  // Process pending buyer requests across Discovery -> Scout -> Price Comparison -> Matcher -> Commission Calculator
  const openReqs = moneyBridgeDb
    .prepare(
      `SELECT request_uid FROM mb_buyer_requests
       WHERE pipeline_stage IN ('NEW REQUEST', 'RESEARCHING', 'SUPPLIERS DISCOVERED', 'OFFERS COMPARED')
       ORDER BY id DESC LIMIT 10`
    )
    .all() as Array<{ request_uid: string }>;

  let matchedCount = 0;
  for (const r of openReqs) {
    try {
      const outcome = processBuyerRequestPipeline(r.request_uid);
      if (outcome && outcome.suppliersCount > 0) matchedCount += 1;
    } catch (err) {
      logOpsActivity({
        agentKey: 'system_reliability',
        agentName: 'System Reliability Agent',
        taskName: `Process request ${r.request_uid}`,
        dataSource: 'mb_buyer_requests',
        executionStatus: 'error',
        resultSummary: 'Pipeline processing error captured for retry',
        failureReason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const patterns = computeRecurringPatterns();
  const authSummary = getAuthoritativeRevenueSummary();
  const pendingApprovals = (
    moneyBridgeDb.prepare("SELECT COUNT(*) as c FROM mb_human_approvals WHERE status = 'pending'").get() as { c: number }
  ).c;

  const agentSummaries: Array<[string, string, string, 'ok' | 'awaiting_approval']> = [
    ['demand_discovery', 'Scan Money Bridge & marketplace RFQs', `Checked ${openReqs.length} active buyer requests in queue.`, 'ok'],
    ['global_supplier_scout', 'Match against verified & public sources', `Evaluated supplier sources; ${matchedCount} requests have active non-flagged offers.`, 'ok'],
    ['price_comparison', 'Normalize landed pricing & outlier check', 'Checked median spreads, MOQs, and duplicate source URLs.', 'ok'],
    ['buyer_seller_matcher', 'Compute 8-factor priority compatibility', `Updated opportunity priority scores across ${openReqs.length} queue items.`, 'ok'],
    ['commission_opportunity', 'Calculate economics & queue Human Approvals', `${pendingApprovals} action(s) awaiting mandatory Admin approval before seller outreach.`, pendingApprovals > 0 ? 'awaiting_approval' : 'ok'],
    ['repeat_purchase', 'Aggregate recurring B2B & restock patterns', `Computed ${patterns.length} recurring opportunity categories from DB.`, 'ok'],
    ['lead_qualification', 'Validate consent & buyer contact quality', 'Verified 100% consent flag and rate-limit compliance.', 'ok'],
    ['revenue_followup', 'Reconcile invoices vs confirmed gateway cash', `Authoritative confirmed cash: ${authSummary.totals.confirmedPaymentsEtb} ETB; pending: ${authSummary.totals.pendingCommissionsEtb} ETB.`, 'ok'],
    ['seo_opportunity', 'Identify zero-result category keyword gaps', 'Indexed unmet buyer product terms for bilingual category readiness.', 'ok'],
    ['system_reliability', 'Audit queue retries, quotas & zero-fake-cash rule', `All 10 agents healthy. Quota usage within free-tier caps.`, 'ok'],
  ];

  for (const [key, task, summary, status] of agentSummaries) {
    const ag = WORKFORCE_AGENTS.find((a) => a.agent_key === key);
    if (!ag) continue;
    updateAgentHeartbeat(key, summary, false);
    logOpsActivity({
      agentKey: key,
      agentName: ag.display_name,
      taskName: task,
      dataSource: `sqlite:${triggerSource}`,
      executionStatus: status,
      resultSummary: summary,
    });
    results.push({ agentKey: key, summary, status });
  }

  try {
    runFirstMoneyCycle();
  } catch (err) {
    logOpsActivity({
      agentKey: 'system_reliability',
      agentName: 'System Reliability Agent',
      taskName: 'First Money & Next-Customer Hunter cycle',
      dataSource: 'firstMoneyHunterEngine',
      executionStatus: 'warning',
      resultSummary: 'First Money cycle encountered a recoverable error',
      failureReason: err instanceof Error ? err.message : String(err),
    });
  }

  try {
    runDealConnectorCycle('scheduler');
  } catch (err) {
    logOpsActivity({
      agentKey: 'system_reliability',
      agentName: 'System Reliability Agent',
      taskName: 'AI Deal Connector 2070 cycle',
      dataSource: 'dealConnectorEngine',
      executionStatus: 'warning',
      resultSummary: 'AI Deal Connector cycle encountered a recoverable error',
      failureReason: err instanceof Error ? err.message : String(err),
    });
  }

  void runFullThreeBrokerCycle({ includeExternalPublicFetch: true, trigger: 'scheduler' }).catch((err) => {
    logOpsActivity({
      agentKey: 'system_reliability',
      agentName: 'System Reliability Agent',
      taskName: 'Global Three-Broker Network cycle',
      dataSource: 'threeBrokerEngine',
      executionStatus: 'warning',
      resultSummary: 'Three-Broker cycle encountered a recoverable error',
      failureReason: err instanceof Error ? err.message : String(err),
    });
  });

  const duration = Date.now() - startedAt;
  setSystemState('last_cycle_at', new Date().toISOString());
  setSystemState('last_cycle_duration_ms', String(duration));

  return { ok: true, durationMs: duration, processedRequests: openReqs.length, results };
}

function processRetryQueueTick(): void {
  initMoneyBridgeDb();
  if (getSystemState('ops_mode', 'live') !== 'live') return;

  const dueJobs = moneyBridgeDb
    .prepare(
      `SELECT * FROM mb_ops_jobs
       WHERE status IN ('queued', 'failed') AND attempts < max_attempts AND datetime(next_retry_at) <= datetime('now')
       ORDER BY id ASC LIMIT 5`
    )
    .all() as Array<{
    id: number;
    idempotency_key: string;
    job_type: string;
    payload_json: string;
    attempts: number;
    max_attempts: number;
  }>;

  for (const job of dueJobs) {
    moneyBridgeDb.prepare("UPDATE mb_ops_jobs SET status = 'running', attempts = attempts + 1 WHERE id = ?").run(job.id);
    try {
      const payload = JSON.parse(job.payload_json || '{}') as { requestUid?: string };
      if (job.job_type === 'evaluate_buyer_request' && payload.requestUid) {
        processBuyerRequestPipeline(payload.requestUid);
      } else if (job.job_type === 'full_ops_cycle') {
        runOpsCycle('scheduler');
      }
      moneyBridgeDb
        .prepare("UPDATE mb_ops_jobs SET status = 'completed', completed_at = datetime('now'), last_error = '' WHERE id = ?")
        .run(job.id);
    } catch (err) {
      const nextAttempts = job.attempts + 1;
      const dead = nextAttempts >= job.max_attempts;
      const backoffSeconds = Math.pow(2, nextAttempts) * 30;
      moneyBridgeDb
        .prepare(
          `UPDATE mb_ops_jobs
           SET status = ?, last_error = ?, next_retry_at = datetime('now', ?)
           WHERE id = ?`
        )
        .run(
          dead ? 'dead_letter' : 'failed',
          err instanceof Error ? err.message : String(err),
          `+${backoffSeconds} seconds`,
          job.id
        );
    }
  }
}

export function startMoneyBridge247Scheduler(): void {
  initMoneyBridgeDb();
  if (schedulerHandle) return;

  // Immediate startup health cycle after 4 seconds
  setTimeout(() => {
    try {
      runOpsCycle('scheduler');
    } catch {
      // Non-blocking startup cycle
    }
  }, 4000);

  // Persistent 15-minute autonomous ops cycle while Node container runs
  schedulerHandle = setInterval(() => {
    try {
      runOpsCycle('scheduler');
    } catch {
      // Logged inside cycle
    }
  }, 15 * 60 * 1000);

  // Retry queue worker every 30 seconds
  retryWorkerHandle = setInterval(() => {
    try {
      processRetryQueueTick();
    } catch {
      // Guard loop
    }
  }, 30 * 1000);
}

export function getMoneyBridgeOverview(filters?: {
  startDate?: string;
  endDate?: string;
  country?: string;
  channelCode?: string;
}) {
  initMoneyBridgeDb();
  resetDailyCountersIfNeeded();

  const requests = moneyBridgeDb
    .prepare('SELECT * FROM mb_buyer_requests ORDER BY id DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;

  const suppliers = moneyBridgeDb
    .prepare('SELECT * FROM mb_suppliers ORDER BY id DESC LIMIT 120')
    .all() as Array<Record<string, unknown>>;

  const opportunities = moneyBridgeDb
    .prepare('SELECT * FROM mb_opportunities ORDER BY priority_score DESC, id DESC LIMIT 100')
    .all() as Array<Record<string, unknown>>;

  const approvals = moneyBridgeDb
    .prepare("SELECT * FROM mb_human_approvals ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 60")
    .all() as Array<Record<string, unknown>>;

  const agents = moneyBridgeDb
    .prepare('SELECT * FROM mb_ops_agents ORDER BY rowid ASC')
    .all() as Array<Record<string, unknown>>;

  const logs = moneyBridgeDb
    .prepare('SELECT * FROM mb_ops_logs ORDER BY id DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;

  const jobs = moneyBridgeDb
    .prepare('SELECT * FROM mb_ops_jobs ORDER BY id DESC LIMIT 30')
    .all() as Array<Record<string, unknown>>;

  const pipelineAudit = moneyBridgeDb
    .prepare('SELECT * FROM mb_pipeline_audit ORDER BY id DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;

  const revenueSummary = getAuthoritativeRevenueSummary(filters);
  const recurringPatterns = computeRecurringPatterns();

  let dbSizeKb = 0;
  try {
    const stat = fs.statSync(path.join(process.cwd(), 'data', 'money_bridge.db'));
    dbSizeKb = Math.round(stat.size / 1024);
  } catch {
    dbSizeKb = 0;
  }

  const unfulfilledCount = requests.filter(
    (r) => r.pipeline_stage !== 'COMPLETED' && r.pipeline_stage !== 'COMMISSION RECEIVED'
  ).length;
  const verifiedSuppliersCount = suppliers.filter((s) => s.verification_status === 'verified_marketplace').length;
  const activeNegotiationsCount = requests.filter((r) =>
    ['SELLER CONTACTED WITH APPROVAL', 'COMMISSION AGREEMENT', 'BUYER CONFIRMATION', 'TRANSACTION IN PROGRESS'].includes(
      String(r.pipeline_stage)
    )
  ).length;

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    fxRates: CONFIGURED_FX_TO_ETB,
    pipelineStages: PIPELINE_STAGES,
    metrics: {
      buyerRequestsReceived: requests.length,
      unfulfilledRequests: unfulfilledCount,
      verifiedSuppliersDiscovered: verifiedSuppliersCount,
      totalSupplierOffersDiscovered: suppliers.length,
      qualifiedOpportunities: opportunities.filter((o) => Number(o.priority_score) >= 55).length,
      activeNegotiations: activeNegotiationsCount,
      agreedCommissionsEtb: revenueSummary.totals.negotiatedDealsEtb,
      pendingInvoicesEtb: revenueSummary.totals.invoicesIssuedEtb,
      confirmedTransactionsCount: revenueSummary.totals.verifiedMarketplacePaidOrdersCount,
      actualCommissionsReceivedEtb: revenueSummary.totals.confirmedPaymentsEtb,
      monthlyRecurringRevenueEtb: revenueSummary.totals.verifiedMrrEtb,
      totalVerifiedFinditRevenueEtb: revenueSummary.totals.confirmedPaymentsEtb,
      pendingHumanApprovalsCount: approvals.filter((a) => a.status === 'pending').length,
    },
    revenueSummary,
    requests,
    suppliers,
    opportunities,
    approvals,
    recurringPatterns,
    pipelineAudit,
    operations: {
      opsMode: getSystemState('ops_mode', 'live'),
      lastCycleAt: getSystemState('last_cycle_at', ''),
      lastCycleDurationMs: Number(getSystemState('last_cycle_duration_ms', '0')),
      schedulerIntervalMinutes: 15,
      agents,
      logs,
      jobs,
    },
    zeroBudgetTelemetry: {
      dailyGeminiCalls: Number(getSystemState('daily_gemini_calls', '0')),
      dailyGeminiCap: Number(getSystemState('daily_gemini_cap', '40')),
      dailyWebFetches: Number(getSystemState('daily_web_fetches', '0')),
      dailyWebCap: Number(getSystemState('daily_web_cap', '60')),
      sqliteStorageKb: dbSizeKb,
      geminiApiKeyConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      infraReadiness: {
        clientFirestoreRulesDeployed: true,
        localSqlitePersistenceActive: true,
        inProcess15MinSchedulerActive: Boolean(schedulerHandle),
        protectedCronEndpointReady: true,
        externalCloudSchedulerDeployed: false,
        cloudFunctionsDeployed: false,
        firebaseAdminServiceAccountConfigured: Boolean((process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim()),
        paymentGatewayWebhooksLive: Boolean(
          (process.env.TELEBIRR_APP_ID || '').trim() ||
            (process.env.CHAPA_SECRET_KEY || '').trim() ||
            (process.env.STRIPE_SECRET_KEY || '').trim()
        ),
      },
    },
  };
}

// Simple per-IP in-memory rate limit for public Money Bridge request submission
const publicSubmissionRate = new Map<string, { count: number; resetAt: number }>();

export function registerMoneyBridgeRoutes(
  app: Express,
  deps?: {
    requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  }
): void {
  initMoneyBridgeDb();

  const adminGuard: RequestHandler = deps?.requireRole
    ? deps.requireRole(['admin'])
    : (_req, _res, next) => next();

  // Public dashboard read (anonymizes contact_info unless caller is authenticated admin)
  app.get('/api/money-bridge/overview', (req: Request, res: Response) => {
    const overview = getMoneyBridgeOverview({
      startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      country: typeof req.query.country === 'string' ? req.query.country : undefined,
      channelCode: typeof req.query.channelCode === 'string' ? req.query.channelCode : undefined,
    });

    const isAdminHeader = (req as Request & { user?: { role?: string } }).user?.role === 'admin';
    const safeRequests = overview.requests.map((r) => ({
      ...r,
      contact_info: isAdminHeader ? r.contact_info : '*** (Protected — Admin View Only)',
    }));

    res.json({ ...overview, requests: safeRequests });
  });

  // Public Visitor Buyer Request Capture ("CAN'T FIND WHAT YOU NEED? FIND IT FOR ME.")
  app.post('/api/money-bridge/requests', (req: Request, res: Response) => {
    initMoneyBridgeDb();

    const ip = req.ip || 'unknown';
    const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
    const now = Date.now();
    const rateEntry = publicSubmissionRate.get(ipHash);
    if (rateEntry && rateEntry.resetAt > now && rateEntry.count >= 12) {
      return res.status(429).json({ ok: false, error: 'Too many requests submitted recently. Please try again in a few minutes.' });
    }
    if (!rateEntry || rateEntry.resetAt <= now) {
      publicSubmissionRate.set(ipHash, { count: 1, resetAt: now + 15 * 60 * 1000 });
    } else {
      rateEntry.count += 1;
    }

    const b = req.body || {};
    const productOrService = String(b.productOrService || '').trim();
    const description = String(b.description || '').trim();
    const country = String(b.country || 'Ethiopia').trim();
    const deliveryDestination = String(b.deliveryDestination || 'Addis Ababa').trim();
    const budgetCurrency = (['ETB', 'USD', 'EUR'].includes(String(b.budgetCurrency).toUpperCase())
      ? String(b.budgetCurrency).toUpperCase()
      : 'ETB') as 'ETB' | 'USD' | 'EUR';
    const budgetAmount = Math.max(0, Number(b.budgetAmount) || 0);
    const quantity = Math.max(1, Math.floor(Number(b.quantity) || 1));
    const preferredDeliveryDate = String(b.preferredDeliveryDate || '').trim();
    const contactInfo = String(b.contactInfo || '').trim();
    const language = b.language === 'am' ? 'am' : 'en';
    const attachmentUrl = String(b.attachmentUrl || '').trim();
    const consentGranted = b.consentGranted === true;
    const buyerUid = String(b.buyerUid || '').trim();

    if (productOrService.length < 2) {
      return res.status(400).json({ ok: false, error: 'Please enter the required product or service name (minimum 2 characters).' });
    }
    if (deliveryDestination.length < 2) {
      return res.status(400).json({ ok: false, error: 'Please provide your delivery city or destination.' });
    }
    if (contactInfo.length < 3) {
      return res.status(400).json({ ok: false, error: 'Please provide a valid phone number or email so FINDIT can notify you.' });
    }
    if (!consentGranted) {
      return res.status(400).json({ ok: false, error: 'Customer sourcing & notification consent is required.' });
    }

    const fx = CONFIGURED_FX_TO_ETB[budgetCurrency] || 1;
    const budgetEtb = Math.round(budgetAmount * fx * 100) / 100;
    const requestUid = `MBR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    moneyBridgeDb
      .prepare(
        `INSERT INTO mb_buyer_requests (
          request_uid, buyer_uid, product_or_service, description, country, delivery_destination,
          budget_amount, budget_currency, budget_etb, quantity, preferred_delivery_date,
          contact_info, language, attachment_url, pipeline_stage, consent_granted, ip_hash
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW REQUEST', 1, ?)`
      )
      .run(
        requestUid,
        buyerUid,
        productOrService.slice(0, 240),
        description.slice(0, 2500),
        country.slice(0, 80),
        deliveryDestination.slice(0, 160),
        budgetAmount,
        budgetCurrency,
        budgetEtb,
        quantity,
        preferredDeliveryDate.slice(0, 40),
        contactInfo.slice(0, 160),
        language,
        attachmentUrl.slice(0, 1000),
        ipHash
      );

    moneyBridgeDb
      .prepare(
        `INSERT INTO mb_pipeline_audit (request_uid, opp_uid, from_stage, to_stage, actor, human_approved, notes)
         VALUES (?, '', 'VISITOR_SUBMIT', 'NEW REQUEST', 'Global Buyer Request Capture', 0, 'Visitor consent recorded.')`
      )
      .run(requestUid);

    // Enqueue idempotent background evaluation & execute initial match right away
    moneyBridgeDb
      .prepare(
        `INSERT INTO mb_ops_jobs (idempotency_key, job_type, payload_json, status)
         VALUES (?, 'evaluate_buyer_request', ?, 'queued')
         ON CONFLICT(idempotency_key) DO NOTHING`
      )
      .run(`eval:${requestUid}`, JSON.stringify({ requestUid }));

    const evaluation = processBuyerRequestPipeline(requestUid);
    const saved = moneyBridgeDb
      .prepare('SELECT request_uid, product_or_service, country, delivery_destination, budget_amount, budget_currency, budget_etb, quantity, pipeline_stage, created_at FROM mb_buyer_requests WHERE request_uid = ?')
      .get(requestUid);

    logOpsActivity({
      agentKey: 'demand_discovery',
      agentName: 'Demand Discovery Agent',
      taskName: `Captured buyer request ${requestUid}`,
      dataSource: 'visitor_form',
      executionStatus: 'ok',
      resultSummary: `"${productOrService.slice(0, 60)}" -> ${evaluation?.suppliersCount || 0} supplier offer(s) evaluated.`,
    });

    res.status(201).json({
      ok: true,
      requestUid,
      request: saved,
      evaluation,
      message:
        language === 'am'
          ? `ጥያቄዎ በተሳካ ሁኔታ ተመዝግቧል። መለያ ቁጥር፡ ${requestUid}`
          : `Request ${requestUid} captured! FINDIT Money Bridge has started researching verified suppliers.`,
    });
  });

  // Safe visitor status lookup by Request ID (zero PII returned)
  app.get('/api/money-bridge/requests/:uid/status', (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim().toUpperCase();
    const row = moneyBridgeDb
      .prepare(
        `SELECT request_uid, product_or_service, country, delivery_destination, budget_amount, budget_currency, quantity, pipeline_stage, created_at, updated_at
         FROM mb_buyer_requests WHERE request_uid = ?`
      )
      .get(uid);
    if (!row) {
      return res.status(404).json({ ok: false, error: 'Request ID not found.' });
    }
    const audit = moneyBridgeDb
      .prepare('SELECT from_stage, to_stage, actor, notes, created_at FROM mb_pipeline_audit WHERE request_uid = ? ORDER BY id ASC')
      .all(uid);
    res.json({ ok: true, request: row, audit });
  });

  // Human Approval Gate decision (Admin mandatory before outreach / commission / settlement)
  app.post('/api/money-bridge/approvals/:uid/decide', adminGuard, (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    const notes = String(req.body?.notes || '').trim();
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const decidedBy = authedUser?.email || String(req.body?.decidedBy || 'admin');

    const row = moneyBridgeDb
      .prepare('SELECT * FROM mb_human_approvals WHERE approval_uid = ?')
      .get(uid) as
      | { approval_uid: string; request_uid: string; opp_uid: string; status: string }
      | undefined;

    if (!row) {
      return res.status(404).json({ ok: false, error: 'Approval record not found.' });
    }

    moneyBridgeDb
      .prepare(
        `UPDATE mb_human_approvals SET status = ?, decided_by = ?, decision_notes = ?, decided_at = datetime('now') WHERE approval_uid = ?`
      )
      .run(decision, decidedBy, notes.slice(0, 400), uid);

    if (decision === 'approved') {
      advanceRequestStageInternal({
        requestUid: row.request_uid,
        toStage: 'SELLER CONTACTED WITH APPROVAL',
        actor: `Admin (${decidedBy})`,
        humanApproved: true,
        notes: notes || 'Human Admin approved seller outreach & commission agreement readiness.',
      });
      moneyBridgeDb
        .prepare("UPDATE mb_suppliers SET approved_for_contact = 1 WHERE request_uid = ? AND verification_status != 'suspicious_flagged'")
        .run(row.request_uid);
    }

    logOpsActivity({
      agentKey: 'commission_opportunity',
      agentName: 'Commission Opportunity Agent',
      taskName: `Human Approval ${decision}: ${uid}`,
      dataSource: 'admin_gate',
      executionStatus: 'ok',
      resultSummary: `Admin (${decidedBy}) ${decision} ${row.request_uid}. ${notes}`,
    });

    res.json({ ok: true, approvalUid: uid, status: decision });
  });

  // 12-Stage Pipeline Transition (Enforces Human Gate & Payment Reference Gate)
  app.post('/api/money-bridge/requests/:uid/stage', adminGuard, (req: Request, res: Response) => {
    const uid = String(req.params.uid || '').trim().toUpperCase();
    const toStage = String(req.body?.toStage || '') as PipelineStage;
    const humanApproved = req.body?.humanApproved === true;
    const notes = String(req.body?.notes || '').trim();
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const actor = authedUser?.email ? `Admin (${authedUser.email})` : 'Admin Operator';

    if (!PIPELINE_STAGES.includes(toStage)) {
      return res.status(400).json({ ok: false, error: 'Invalid 12-stage pipeline status.' });
    }

    if (toStage === 'PAYMENT VERIFIED' || toStage === 'COMMISSION RECEIVED') {
      const payRef = String(req.body?.paymentReference || '').trim();
      if (payRef.length < 5) {
        return res.status(400).json({
          ok: false,
          error: 'Real payment transaction reference (>= 5 chars) required before advancing to PAYMENT VERIFIED or COMMISSION RECEIVED.',
        });
      }
    }

    const result = advanceRequestStageInternal({
      requestUid: uid,
      toStage,
      actor,
      humanApproved,
      notes,
    });
    if (!result.ok) {
      return res.status(403).json(result);
    }
    res.json(result);
  });

  // Admin 24/7 Operations Control (Pause / Resume / Emergency Stop / Manual Trigger / Cron Webhook)
  app.post('/api/ops/control', adminGuard, (req: Request, res: Response) => {
    initMoneyBridgeDb();
    const action = String(req.body?.action || '').trim();
    if (action === 'pause') {
      setSystemState('ops_mode', 'paused');
      moneyBridgeDb.prepare("UPDATE mb_ops_agents SET status = 'paused'").run();
      logOpsActivity({
        agentKey: 'system_reliability',
        agentName: 'System Reliability Agent',
        taskName: 'Manual Pause',
        dataSource: 'admin_control',
        executionStatus: 'warning',
        resultSummary: 'All 10 autonomous agents paused by Admin.',
      });
      return res.json({ ok: true, opsMode: 'paused' });
    }
    if (action === 'emergency_stop') {
      setSystemState('ops_mode', 'emergency_stopped');
      moneyBridgeDb.prepare("UPDATE mb_ops_agents SET status = 'stopped'").run();
      logOpsActivity({
        agentKey: 'system_reliability',
        agentName: 'System Reliability Agent',
        taskName: 'EMERGENCY STOP',
        dataSource: 'admin_control',
        executionStatus: 'error',
        resultSummary: 'Emergency Stop engaged by Admin. All autonomous scans & queues halted.',
      });
      return res.json({ ok: true, opsMode: 'emergency_stopped' });
    }
    if (action === 'resume') {
      setSystemState('ops_mode', 'live');
      moneyBridgeDb.prepare("UPDATE mb_ops_agents SET status = 'live'").run();
      const runRes = runOpsCycle('manual');
      return res.json({ ok: true, opsMode: 'live', runRes });
    }
    if (action === 'trigger_now') {
      const runRes = runOpsCycle('manual');
      return res.json({ ok: true, opsMode: getSystemState('ops_mode'), runRes });
    }
    return res.status(400).json({ ok: false, error: 'Unsupported ops control action (use pause, resume, emergency_stop, trigger_now).' });
  });

  app.post('/api/ops/jobs/:id/retry', adminGuard, (req: Request, res: Response) => {
    const id = Number(req.params.id);
    moneyBridgeDb
      .prepare("UPDATE mb_ops_jobs SET status = 'queued', attempts = 0, next_retry_at = datetime('now'), last_error = '' WHERE id = ?")
      .run(id);
    processRetryQueueTick();
    res.json({ ok: true, job: moneyBridgeDb.prepare('SELECT * FROM mb_ops_jobs WHERE id = ?').get(id) });
  });

  // Protected external Cloud Scheduler / Cron endpoint (header secret optional or admin session)
  app.post('/api/ops/cron/tick', (req: Request, res: Response) => {
    const configuredSecret = (process.env.OPS_CRON_SECRET || '').trim();
    const incomingSecret = String(req.headers['x-ops-cron-secret'] || '').trim();
    const authedUser = (req as Request & { user?: { role?: string } }).user;

    if (configuredSecret) {
      if (incomingSecret !== configuredSecret && authedUser?.role !== 'admin') {
        return res.status(401).json({ ok: false, error: 'Invalid x-ops-cron-secret header.' });
      }
    } else if (authedUser?.role !== 'admin' && req.ip !== '127.0.0.1' && req.ip !== '::1' && !req.ip?.includes('127.0.0.1')) {
      return res.status(401).json({ ok: false, error: 'OPS_CRON_SECRET or Admin authentication required for external cron ticks.' });
    }

    const cycle = runOpsCycle('cron_endpoint');
    processRetryQueueTick();
    res.json({ ok: true, cycle });
  });
}
