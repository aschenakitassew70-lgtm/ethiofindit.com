import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import {
  confirmAuthoritativePayment,
  getAuthoritativeRevenueSummary,
  initAuthoritativeRevenueLedger,
  moneyBridgeDb,
} from './authoritativeRevenueLedger.ts';
import { db as mainDb } from './db.ts';

let fmInitialized = false;

export function initFirstMoneyDb(): void {
  if (fmInitialized) return;
  initAuthoritativeRevenueLedger();

  moneyBridgeDb.exec(`
    CREATE TABLE IF NOT EXISTS fm_seller_partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_uid TEXT NOT NULL UNIQUE,
      business_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      product_scope TEXT NOT NULL DEFAULT '',
      referral_code TEXT NOT NULL UNIQUE,
      agreed_commission_pct REAL NOT NULL DEFAULT 4.0,
      agreed_flat_etb REAL NOT NULL DEFAULT 0,
      commission_payer TEXT NOT NULL DEFAULT 'Seller / Supplier',
      payable_trigger TEXT NOT NULL DEFAULT 'Verified Paid Delivery or Escrow Release',
      verification_method TEXT NOT NULL DEFAULT 'Telebirr / Chapa / Bank Escrow Reference',
      partnership_status TEXT NOT NULL DEFAULT 'draft_pending_approval',
      human_approved_by TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL DEFAULT '',
      agreement_signed_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fm_shareable_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opp_slug TEXT NOT NULL UNIQUE,
      opp_uid TEXT NOT NULL UNIQUE,
      source_product_id INTEGER,
      request_uid TEXT NOT NULL DEFAULT '',
      partner_uid TEXT NOT NULL DEFAULT '',
      referral_code TEXT NOT NULL DEFAULT '',
      title_en TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      description_am TEXT NOT NULL DEFAULT '',
      category_name TEXT NOT NULL DEFAULT 'General Marketplace',
      supplier_name TEXT NOT NULL,
      supplier_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      supplier_verified INTEGER NOT NULL DEFAULT 0,
      price_etb REAL NOT NULL DEFAULT 0,
      delivery_estimate_etb REAL NOT NULL DEFAULT 0,
      availability_status TEXT NOT NULL DEFAULT 'In Stock',
      commercial_terms TEXT NOT NULL DEFAULT '',
      potential_commission_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft_pending_approval',
      human_approved_by TEXT NOT NULL DEFAULT '',
      visits_count INTEGER NOT NULL DEFAULT 0,
      inquiries_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fm_customer_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_uid TEXT NOT NULL UNIQUE,
      opp_slug TEXT NOT NULL DEFAULT '',
      partner_uid TEXT NOT NULL DEFAULT '',
      referral_code TEXT NOT NULL DEFAULT '',
      buyer_name TEXT NOT NULL DEFAULT '',
      buyer_location TEXT NOT NULL DEFAULT 'Addis Ababa',
      quantity INTEGER NOT NULL DEFAULT 1,
      budget_etb REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      contact_info TEXT NOT NULL DEFAULT '',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      closing_stage TEXT NOT NULL DEFAULT 'inquiry_received',
      payment_reference TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fm_campaign_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      draft_uid TEXT NOT NULL UNIQUE,
      opp_slug TEXT NOT NULL DEFAULT '',
      channel TEXT NOT NULL DEFAULT 'whatsapp',
      headline_en TEXT NOT NULL,
      headline_am TEXT NOT NULL DEFAULT '',
      body_copy_en TEXT NOT NULL,
      body_copy_am TEXT NOT NULL DEFAULT '',
      target_url TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending_human_approval',
      approved_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fm_customer_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_uid TEXT NOT NULL UNIQUE,
      query_text TEXT NOT NULL,
      preferred_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      max_price_etb REAL NOT NULL DEFAULT 0,
      alert_type TEXT NOT NULL DEFAULT 'restock',
      contact_info TEXT NOT NULL DEFAULT '',
      consent_granted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fm_daily_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL UNIQUE,
      report_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  fmInitialized = true;
  seedRealCatalogCandidates();
}

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `opp-${crypto.randomBytes(3).toString('hex')}`
  );
}

/**
 * Inspects REAL approved listings in mainDb (`products`) and prepares transparent,
 * non-fabricated draft opportunities (pending human approval). Never invents fake buyers or sales.
 */
function seedRealCatalogCandidates(): void {
  try {
    const existingCount = moneyBridgeDb
      .prepare('SELECT COUNT(*) as c FROM fm_shareable_opportunities')
      .get() as { c: number };
    if (existingCount.c > 0) return;

    const realProducts = mainDb
      .prepare(
        `SELECT p.id, p.title, p.title_am, p.description, p.description_am, p.price_etb,
                p.city, p.category_slug, p.stock, p.seller_verified,
                COALESCE(u.name, 'Verified Ethiopian Marketplace Merchant') as seller_name
         FROM products p
         LEFT JOIN users u ON u.id = p.seller_id
         WHERE p.approval_status = 'approved' AND p.price_etb > 0 AND p.stock > 0
         ORDER BY p.seller_verified DESC, p.is_featured DESC, p.price_etb DESC
         LIMIT 3`
      )
      .all() as Array<{
      id: number;
      title: string;
      title_am: string | null;
      description: string | null;
      description_am: string | null;
      price_etb: number;
      city: string | null;
      category_slug: string | null;
      stock: number;
      seller_verified: number;
      seller_name: string;
    }>;

    for (const p of realProducts) {
      const oppSlug = `${slugify(p.title)}-${p.id}`;
      const partnerUid = `FMP-CAT-${p.id}`;
      const refCode = `REF-CAT-${p.id}`;
      const oppUid = `FMO-CAT-${p.id}`;
      const estCommission = Math.round(Number(p.price_etb) * 0.04);

      moneyBridgeDb
        .prepare(
          `INSERT OR IGNORE INTO fm_seller_partners (
            partner_uid, business_name, city, country, product_scope, referral_code,
            agreed_commission_pct, commission_payer, payable_trigger, verification_method,
            partnership_status, contact_info
          ) VALUES (?, ?, ?, 'Ethiopia', ?, ?, 4.0, 'Seller / Supplier', 'Verified Paid Delivery or Escrow Release', 'Telebirr / Chapa / Bank Escrow Reference', 'draft_pending_approval', 'Marketplace Seller Account')`
        )
        .run(
          partnerUid,
          p.seller_name.slice(0, 140),
          p.city || 'Addis Ababa',
          p.title.slice(0, 200),
          refCode
        );

      moneyBridgeDb
        .prepare(
          `INSERT OR IGNORE INTO fm_shareable_opportunities (
            opp_slug, opp_uid, source_product_id, partner_uid, referral_code,
            title_en, title_am, description_en, description_am, category_name,
            supplier_name, supplier_city, supplier_verified, price_etb,
            delivery_estimate_etb, availability_status, commercial_terms,
            potential_commission_etb, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft_pending_approval')`
        )
        .run(
          oppSlug,
          oppUid,
          p.id,
          partnerUid,
          refCode,
          p.title.slice(0, 200),
          (p.title_am || p.title).slice(0, 200),
          (p.description || 'Verified listing from FINDIT ETHIO marketplace catalog.').slice(0, 1500),
          (p.description_am || p.description || '').slice(0, 1500),
          p.category_slug || 'marketplace',
          p.seller_name.slice(0, 140),
          p.city || 'Addis Ababa',
          p.seller_verified ? 1 : 0,
          Number(p.price_etb) || 0,
          Math.min(1500, Math.round(Number(p.price_etb) * 0.015)),
          p.stock > 0 ? `In Stock (${p.stock} available)` : 'Call to Confirm',
          'Success-based 4% referral commission payable strictly upon verified payment confirmation & buyer receipt.',
          estCommission
        );
    }
  } catch {
    // Fail-safe if catalog table unavailable during isolated unit tests
  }
}

export function buildDaily9PointReport(): {
  reportDate: string;
  itemsDiscoveredCount: number;
  suppliersVerifiedCount: number;
  customersAcquiredCount: number;
  offersSharedCount: number;
  inquiriesReceivedCount: number;
  transactionsProgressedCount: number;
  commissionsAgreedEtb: number;
  moneyActuallyReceivedEtb: number;
  nextHighestProbabilityAction: string;
  nextActionTargetSlug: string;
  nextActionRoute: string;
} {
  initFirstMoneyDb();
  const reportDate = new Date().toISOString().slice(0, 10);
  const authSummary = getAuthoritativeRevenueSummary();

  const oppsCount = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM fm_shareable_opportunities').get() as { c: number }
  ).c;
  const mbReqsCount = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM mb_buyer_requests').get() as { c: number }
  ).c;
  const verifiedSuppliers = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM fm_seller_partners WHERE partnership_status = 'partner_signed'")
      .get() as { c: number }
  ).c;
  const signedPartnersComm = moneyBridgeDb
    .prepare(
      `SELECT COALESCE(SUM(o.potential_commission_etb), 0) as total
       FROM fm_shareable_opportunities o
       JOIN fm_seller_partners p ON p.partner_uid = o.partner_uid
       WHERE p.partnership_status = 'partner_signed'`
    )
    .get() as { total: number };
  const approvedOppsCount = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM fm_shareable_opportunities WHERE status = 'approved'")
      .get() as { c: number }
  ).c;
  const approvedCampaignsCount = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM fm_campaign_drafts WHERE approval_status IN ('approved_ready', 'published')")
      .get() as { c: number }
  ).c;
  const inquiriesCount = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM fm_customer_inquiries').get() as { c: number }
  ).c;
  const progressedTxCount = (
    moneyBridgeDb
      .prepare("SELECT COUNT(*) as c FROM fm_customer_inquiries WHERE closing_stage != 'inquiry_received'")
      .get() as { c: number }
  ).c;

  // Determine exact single next highest-probability action
  const pendingInquiry = moneyBridgeDb
    .prepare("SELECT inquiry_uid, opp_slug, buyer_name FROM fm_customer_inquiries WHERE closing_stage IN ('inquiry_received', 'supplier_notified', 'quote_sent', 'buyer_accepted') ORDER BY id ASC LIMIT 1")
    .get() as { inquiry_uid: string; opp_slug: string; buyer_name: string } | undefined;

  const unsignedPartner = moneyBridgeDb
    .prepare("SELECT partner_uid, business_name FROM fm_seller_partners WHERE partnership_status != 'partner_signed' ORDER BY id ASC LIMIT 1")
    .get() as { partner_uid: string; business_name: string } | undefined;

  const draftOpp = moneyBridgeDb
    .prepare("SELECT opp_slug, title_en FROM fm_shareable_opportunities WHERE status = 'draft_pending_approval' ORDER BY potential_commission_etb DESC LIMIT 1")
    .get() as { opp_slug: string; title_en: string } | undefined;

  const topApprovedOpp = moneyBridgeDb
    .prepare("SELECT opp_slug, title_en FROM fm_shareable_opportunities WHERE status = 'approved' ORDER BY potential_commission_etb DESC LIMIT 1")
    .get() as { opp_slug: string; title_en: string } | undefined;

  let nextAction = 'Submit or inspect a real buyer request ("REQUEST ANYTHING — FIND IT FOR ME") or approve an existing catalog opportunity.';
  let nextSlug = topApprovedOpp?.opp_slug || draftOpp?.opp_slug || '';
  let nextRoute = 'overview';

  if (pendingInquiry) {
    nextAction = `Follow up & confirm payment settlement for buyer inquiry ${pendingInquiry.inquiry_uid} (${pendingInquiry.buyer_name}).`;
    nextSlug = pendingInquiry.opp_slug;
    nextRoute = 'closing';
  } else if (unsignedPartner) {
    nextAction = `Approve & finalize Commission Protection Agreement with supplier "${unsignedPartner.business_name}" before promoting.`;
    nextRoute = 'partners';
  } else if (draftOpp) {
    nextAction = `Review & approve Shareable Opportunity Page for "${draftOpp.title_en}" so buyers can inquire directly.`;
    nextSlug = draftOpp.opp_slug;
    nextRoute = 'opportunities';
  } else if (topApprovedOpp && approvedCampaignsCount === 0) {
    nextAction = `Approve WhatsApp / Facebook launch copy for "${topApprovedOpp.title_en}" and share with target buyers.`;
    nextSlug = topApprovedOpp.opp_slug;
    nextRoute = 'campaigns';
  }

  const report = {
    reportDate,
    itemsDiscoveredCount: oppsCount + mbReqsCount,
    suppliersVerifiedCount: verifiedSuppliers,
    customersAcquiredCount: inquiriesCount + mbReqsCount,
    offersSharedCount: approvedOppsCount + approvedCampaignsCount,
    inquiriesReceivedCount: inquiriesCount,
    transactionsProgressedCount: progressedTxCount,
    commissionsAgreedEtb: Math.max(
      Number(signedPartnersComm?.total || 0),
      authSummary.totals.negotiatedDealsEtb
    ),
    moneyActuallyReceivedEtb: authSummary.totals.confirmedPaymentsEtb,
    nextHighestProbabilityAction: nextAction,
    nextActionTargetSlug: nextSlug,
    nextActionRoute: nextRoute,
  };

  moneyBridgeDb
    .prepare(
      `INSERT INTO fm_daily_reports (report_date, report_json, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(report_date) DO UPDATE SET report_json = excluded.report_json, updated_at = datetime('now')`
    )
    .run(reportDate, JSON.stringify(report));

  return report;
}

export function runFirstMoneyCycle(): {
  opportunitiesScanned: number;
  dailyReportDate: string;
} {
  initFirstMoneyDb();
  seedRealCatalogCandidates();
  const report = buildDaily9PointReport();
  const opps = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM fm_shareable_opportunities').get() as { c: number }
  ).c;
  return {
    opportunitiesScanned: opps,
    dailyReportDate: report.reportDate,
  };
}

function generateCampaignDraftsForOpportunity(opp: {
  opp_slug: string;
  title_en: string;
  title_am: string;
  supplier_name: string;
  supplier_city: string;
  price_etb: number;
  referral_code: string;
}): void {
  const existing = moneyBridgeDb
    .prepare('SELECT COUNT(*) as c FROM fm_campaign_drafts WHERE opp_slug = ?')
    .get(opp.opp_slug) as { c: number };
  if (existing.c > 0) return;

  const targetUrl = `/opportunity/${opp.opp_slug}${opp.referral_code ? `?ref=${encodeURIComponent(opp.referral_code)}` : ''}`;
  const priceText = `${Number(opp.price_etb).toLocaleString()} ETB`;

  const drafts = [
    {
      channel: 'whatsapp',
      headline_en: `Verified Offer in ${opp.supplier_city}: ${opp.title_en}`,
      headline_am: `በ${opp.supplier_city} የተረጋገጠ አቅርቦት: ${opp.title_am || opp.title_en}`,
      body_copy_en: `Available via verified FINDIT partner (${opp.supplier_name}, ${opp.supplier_city}) at upfront ${priceText}. Compare terms or request a direct quote here: ${targetUrl}`,
      body_copy_am: `በተረጋገጠው የFINDIT አቅራቢ (${opp.supplier_name} · ${opp.supplier_city}) በ${priceText} ዝግጁ ነው። ዝርዝር ለማየት እና ዋጋ ለመጠየቅ ይጫኑ፡ ${targetUrl}`,
    },
    {
      channel: 'facebook',
      headline_en: `${opp.title_en} — Direct Verified Supply (${priceText})`,
      headline_am: `${opp.title_am || opp.title_en} — የተረጋገጠ አቅርቦት (${priceText})`,
      body_copy_en: `Looking for ${opp.title_en} in ${opp.supplier_city}? Verified supplier terms, transparent ETB pricing (${priceText}), and buyer quote support via FINDIT ETHIO: ${targetUrl}`,
      body_copy_am: `${opp.title_am || opp.title_en} በ${opp.supplier_city} ይፈልጋሉ? ግልጽ የብር ዋጋ (${priceText}) እና የተረጋገጠ አቅራቢ በFINDIT ETHIO: ${targetUrl}`,
    },
    {
      channel: 'seo',
      headline_en: `Buy ${opp.title_en} in ${opp.supplier_city}, Ethiopia | Upfront ETB Quote`,
      headline_am: `${opp.title_am || opp.title_en} በ${opp.supplier_city} ኢትዮጵያ ይግዙ`,
      body_copy_en: `SEO Target Keywords: ${opp.title_en} Ethiopia, ${opp.supplier_city} price ETB, verified supplier quote. Landing URL: ${targetUrl}`,
      body_copy_am: `የፍለጋ ቃላት: ${opp.title_am || opp.title_en}, ኢትዮጵያ, የብር ዋጋ. ገጽ: ${targetUrl}`,
    },
  ];

  const insertStmt = moneyBridgeDb.prepare(
    `INSERT INTO fm_campaign_drafts (
      draft_uid, opp_slug, channel, headline_en, headline_am, body_copy_en, body_copy_am, target_url, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_human_approval')`
  );

  for (const d of drafts) {
    const draftUid = `FMC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    insertStmt.run(
      draftUid,
      opp.opp_slug,
      d.channel,
      d.headline_en,
      d.headline_am,
      d.body_copy_en,
      d.body_copy_am,
      targetUrl
    );
  }
}

export interface GoldenPriorityItem {
  rank: number;
  sourceType: 'active_inquiry' | 'buyer_request' | 'catalog_opportunity';
  idRef: string;
  title: string;
  whoWillPay: string;
  whatWillTheyBuy: string;
  whoWillSupplyIt: string;
  whyChooseFindit: string;
  howWillFinditEarn: string;
  nextAction: string;
  evidence: string;
  priorityScore: number;
  estimatedCommissionEtb: number;
  shortSalesCycleDays: number;
  closerToNextPayingCustomer: string;
}

function buildGoldenOpportunityAnalysis(
  opportunities: Array<Record<string, unknown>>,
  inquiries: Array<Record<string, unknown>>,
  partners: Array<Record<string, unknown>>,
  confirmedCashEtb: number
): {
  goldenRuleChecklist: GoldenPriorityItem | null;
  firstPaymentPriorityList: GoldenPriorityItem[];
  lowValueTaskStopRecommendation: string;
} {
  const priorityList: GoldenPriorityItem[] = [];

  // 1. Highest priority: active real inquiries where a buyer already expressed demand
  for (const inq of inquiries.slice(0, 6)) {
    const budget = Number(inq.budget_etb || 0);
    const estComm = Math.round(budget * 0.05);
    const slug = String(inq.opp_slug || '');
    const linkedOpp = opportunities.find((o) => String(o.opp_slug) === slug);
    priorityList.push({
      rank: 0,
      sourceType: 'active_inquiry',
      idRef: String(inq.inquiry_uid || ''),
      title: String(linkedOpp?.title_en || slug || 'Direct Buyer Inquiry'),
      whoWillPay: `${String(inq.buyer_name || 'Real Buyer')} (${String(inq.buyer_location || 'Ethiopia')})`,
      whatWillTheyBuy: `Qty ${Number(inq.quantity || 1)} · ${String(linkedOpp?.title_en || slug)}`,
      whoWillSupplyIt: String(linkedOpp?.supplier_name || 'Verified Partner Supplier'),
      whyChooseFindit: 'Direct vetted supplier availability, transparent ETB pricing, and Telebirr/COD settlement protection.',
      howWillFinditEarn: `5% agreed supplier commission (~${estComm.toLocaleString()} ETB) payable strictly after verified payment ref.`,
      nextAction: `Contact buyer ${String(inq.buyer_name || '')} & confirm supplier fulfillment for ${String(inq.inquiry_uid || '')} (stage: ${String(inq.closing_stage)}).`,
      evidence: `Recorded Buyer Inquiry ${String(inq.inquiry_uid)} created ${String(inq.created_at || '')} with consent_granted=1.`,
      priorityScore: 95,
      estimatedCommissionEtb: estComm,
      shortSalesCycleDays: 1,
      closerToNextPayingCustomer: 'YES — Live consenting buyer waiting for quote confirmation and settlement.',
    });
  }

  // 2. Active Money Bridge Buyer Requests waiting for supplier fulfillment
  try {
    const mbReqs = moneyBridgeDb
      .prepare(
        `SELECT request_uid, product_or_service, country, delivery_destination, budget_etb, quantity, pipeline_stage, created_at
         FROM mb_buyer_requests
         WHERE pipeline_stage NOT IN ('COMPLETED', 'COMMISSION RECEIVED')
         ORDER BY id DESC LIMIT 6`
      )
      .all() as Array<Record<string, unknown>>;

    for (const r of mbReqs) {
      const budget = Number(r.budget_etb || 0);
      const estComm = Math.round(budget * 0.05);
      priorityList.push({
        rank: 0,
        sourceType: 'buyer_request',
        idRef: String(r.request_uid || ''),
        title: String(r.product_or_service || 'Buyer Sourcing Request'),
        whoWillPay: `Sourcing Buyer (${String(r.delivery_destination || r.country || 'Ethiopia')})`,
        whatWillTheyBuy: `Qty ${Number(r.quantity || 1)} · ${String(r.product_or_service || '')}`,
        whoWillSupplyIt: 'Matched local verified seller or approved partner wholesaler (0 FINDIT inventory risk).',
        whyChooseFindit: 'AI matched request against available Ethiopian & regional inventory with clear commission agreement.',
        howWillFinditEarn: `Est. 5% bridge commission (~${estComm.toLocaleString()} ETB) on verified closing.`,
        nextAction: `Send approved supplier quote for ${String(r.request_uid)} and attach Commission Protection Agreement.`,
        evidence: `Real Money Bridge Request ${String(r.request_uid)} logged ${String(r.created_at || '')} (stage: ${String(r.pipeline_stage)}).`,
        priorityScore: 86,
        estimatedCommissionEtb: estComm,
        shortSalesCycleDays: 2,
        closerToNextPayingCustomer: 'YES — Explicit buyer purchase intent already captured in DB.',
      });
    }
  } catch {
    // Money Bridge table may not exist yet in isolated call
  }

  // 3. Verified/Available Catalog Opportunities (shortest acquisition cost & zero inventory)
  const signedPartnersCount = partners.filter((p) => p.partnership_status === 'partner_signed').length;
  for (const opp of opportunities.slice(0, 6)) {
    const isApproved = opp.status === 'approved';
    const isVerified = Number(opp.supplier_verified || 0) === 1;
    const estComm = Number(opp.potential_commission_etb || 0);
    const visits = Number(opp.visits_count || 0);
    const score = (isApproved ? 72 : 58) + (isVerified ? 10 : 0) + (signedPartnersCount > 0 ? 5 : 0) + Math.min(8, visits);

    priorityList.push({
      rank: 0,
      sourceType: 'catalog_opportunity',
      idRef: String(opp.opp_slug || ''),
      title: String(opp.title_en || ''),
      whoWillPay: `Ethiopian retail/B2B buyer in ${String(opp.supplier_city || 'Addis Ababa')} seeking immediate delivery`,
      whatWillTheyBuy: String(opp.title_en || ''),
      whoWillSupplyIt: `${String(opp.supplier_name || 'Partner Merchant')} (${String(opp.supplier_city || 'Addis Ababa')})`,
      whyChooseFindit: 'Upfront local ETB pricing, zero search guesswork, and local payment / COD verification.',
      howWillFinditEarn: `5% supplier commission (~${estComm.toLocaleString()} ETB per unit) with zero upfront ad spend.`,
      nextAction: isApproved
        ? `Share /opportunity/${String(opp.opp_slug)} directly with targeted WhatsApp/Facebook buyers.`
        : `Approve /opportunity/${String(opp.opp_slug)} & finalize supplier Commission Protection Agreement first.`,
      evidence: `Live catalog SKU ID ${String(opp.source_product_id || opp.opp_uid)} in stock at ${Number(opp.price_etb || 0).toLocaleString()} ETB.`,
      priorityScore: score,
      estimatedCommissionEtb: estComm,
      shortSalesCycleDays: isVerified ? 2 : 4,
      closerToNextPayingCustomer: isApproved
        ? 'YES — Ready for direct buyer link sharing right now.'
        : 'NEEDS 1-CLICK ADMIN APPROVAL — Publish opportunity link & sign supplier terms before outreach.',
    });
  }

  priorityList.sort((a, b) => b.priorityScore - a.priorityScore || b.estimatedCommissionEtb - a.estimatedCommissionEtb);
  const rankedList = priorityList.slice(0, 8).map((item, idx) => ({ ...item, rank: idx + 1 }));
  const top = rankedList[0] || null;

  const lowValueTaskStopRecommendation =
    confirmedCashEtb <= 0
      ? 'STOP adding new UI dashboards, cosmetic animations, or unverified bulk listings. Direct 100% of effort to closing Priority #1: confirm supplier agreement, share the live /opportunity link with 5 targeted real buyers, and collect verified payment ref.'
      : 'Focus exclusively on highest-conversion repeat buyers and closing open inquiries before expanding new product verticals.';

  return {
    goldenRuleChecklist: top,
    firstPaymentPriorityList: rankedList,
    lowValueTaskStopRecommendation,
  };
}

export function getFirstMoneyOverview(isAdmin: boolean) {
  initFirstMoneyDb();
  const authSummary = getAuthoritativeRevenueSummary();
  const dailyReport9Points = buildDaily9PointReport();

  const partnersRaw = moneyBridgeDb
    .prepare('SELECT * FROM fm_seller_partners ORDER BY id DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;
  const partners = partnersRaw.map((p) => ({
    ...p,
    contact_info: isAdmin ? p.contact_info : '*** (Protected — Admin Only)',
  }));

  const opportunities = moneyBridgeDb
    .prepare('SELECT * FROM fm_shareable_opportunities ORDER BY potential_commission_etb DESC, id DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;

  const inquiriesRaw = moneyBridgeDb
    .prepare('SELECT * FROM fm_customer_inquiries ORDER BY id DESC LIMIT 60')
    .all() as Array<Record<string, unknown>>;
  const inquiries = inquiriesRaw.map((inq) => ({
    ...inq,
    contact_info: isAdmin ? inq.contact_info : '*** (Protected — Admin Only)',
  }));

  const campaigns = moneyBridgeDb
    .prepare('SELECT * FROM fm_campaign_drafts ORDER BY id DESC LIMIT 80')
    .all() as Array<Record<string, unknown>>;

  const alertsCount = (
    moneyBridgeDb.prepare('SELECT COUNT(*) as c FROM fm_customer_alerts').get() as { c: number }
  ).c;

  const attributionStats = moneyBridgeDb
    .prepare(
      `SELECT COALESCE(SUM(visits_count), 0) as totalVisits,
              COALESCE(SUM(inquiries_count), 0) as totalInquiries
       FROM fm_shareable_opportunities`
    )
    .get() as { totalVisits: number; totalInquiries: number };

  const strongestOpportunity = opportunities[0] || null;
  const firstPaymentModeActive = authSummary.totals.confirmedPaymentsEtb <= 0;
  const goldenAnalysis = buildGoldenOpportunityAnalysis(
    opportunities,
    inquiriesRaw,
    partnersRaw,
    authSummary.totals.confirmedPaymentsEtb
  );

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    firstPaymentModeActive,
    daysSinceLaunch: 1,
    authoritativeSummary: authSummary,
    strongestOpportunity,
    dailyReport9Points,
    goldenOpportunity: goldenAnalysis.goldenRuleChecklist,
    firstPaymentPriorityList: goldenAnalysis.firstPaymentPriorityList,
    lowValueTaskStopRecommendation: goldenAnalysis.lowValueTaskStopRecommendation,
    attribution: {
      totalVisits: attributionStats.totalVisits,
      totalInquiries: attributionStats.totalInquiries,
      conversionRatePct:
        attributionStats.totalVisits > 0
          ? Math.round((attributionStats.totalInquiries / attributionStats.totalVisits) * 1000) / 10
          : 0,
      confirmedOrdersCount: authSummary.totals.verifiedMarketplacePaidOrdersCount,
      confirmedRevenueEtb: authSummary.totals.confirmedPaymentsEtb,
    },
    partners,
    opportunities,
    inquiries,
    campaigns,
    alertsCount,
  };
}

const inquiryRateBuckets = new Map<string, { count: number; resetAt: number }>();

export function registerFirstMoneyRoutes(
  app: Express,
  deps?: {
    requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  }
): void {
  initFirstMoneyDb();

  const adminGuard: RequestHandler = deps?.requireRole
    ? deps.requireRole(['admin'])
    : (_req, _res, next) => next();

  app.get('/api/first-money/overview', (req: Request, res: Response) => {
    const isAdmin = (req as Request & { user?: { role?: string } }).user?.role === 'admin';
    res.json(getFirstMoneyOverview(isAdmin));
  });

  // Public Shareable Opportunity Page payload (SEO friendly, Zero PII)
  app.get('/api/first-money/opportunities/:slug', (req: Request, res: Response) => {
    initFirstMoneyDb();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    if (!/^[a-z0-9\-]+$/.test(slug)) {
      return res.status(400).json({ ok: false, error: 'Invalid opportunity slug.' });
    }
    const opp = moneyBridgeDb
      .prepare('SELECT * FROM fm_shareable_opportunities WHERE opp_slug = ?')
      .get(slug) as Record<string, unknown> | undefined;

    if (!opp) {
      return res.status(404).json({ ok: false, error: 'Opportunity page not found.' });
    }

    const isAdmin = (req as Request & { user?: { role?: string } }).user?.role === 'admin';
    if (opp.status !== 'approved' && !isAdmin) {
      return res.status(404).json({ ok: false, error: 'This opportunity page is pending admin verification.' });
    }

    if (opp.status === 'approved') {
      moneyBridgeDb
        .prepare("UPDATE fm_shareable_opportunities SET visits_count = visits_count + 1, updated_at = datetime('now') WHERE opp_slug = ?")
        .run(slug);
    }

    const fresh = moneyBridgeDb
      .prepare('SELECT * FROM fm_shareable_opportunities WHERE opp_slug = ?')
      .get(slug);

    res.json({ ok: true, opportunity: fresh });
  });

  // Public Free Seller Partnership Application (Pending Admin Approval & Commission Agreement)
  app.post('/api/first-money/partners', (req: Request, res: Response) => {
    initFirstMoneyDb();
    const b = req.body || {};
    const businessName = String(b.businessName || '').trim();
    const city = String(b.city || 'Addis Ababa').trim();
    const country = String(b.country || 'Ethiopia').trim();
    const productScope = String(b.productScope || '').trim();
    const agreedCommissionPct = Math.min(25, Math.max(0.5, Number(b.agreedCommissionPct) || 4.0));
    const commissionPayer = String(b.commissionPayer || 'Seller / Supplier').trim();
    const contactInfo = String(b.contactInfo || '').trim();

    if (businessName.length < 2) {
      return res.status(400).json({ ok: false, error: 'Business name is required (min 2 characters).' });
    }
    if (contactInfo.length < 4) {
      return res.status(400).json({ ok: false, error: 'Phone number or email contact is required.' });
    }

    const partnerUid = `FMP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const referralCode = `REF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    moneyBridgeDb
      .prepare(
        `INSERT INTO fm_seller_partners (
          partner_uid, business_name, city, country, product_scope, referral_code,
          agreed_commission_pct, commission_payer, partnership_status, contact_info
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft_pending_approval', ?)`
      )
      .run(
        partnerUid,
        businessName.slice(0, 140),
        city.slice(0, 80),
        country.slice(0, 80),
        productScope.slice(0, 300),
        referralCode,
        agreedCommissionPct,
        commissionPayer.slice(0, 60),
        contactInfo.slice(0, 160)
      );

    res.status(201).json({
      ok: true,
      partnerUid,
      referralCode,
      status: 'draft_pending_approval',
      message: 'Partnership application submitted. Admin approval activates your commission agreement and tracking link.',
    });
  });

  // Admin: Approve / Sign Commission Protection Agreement
  app.post('/api/first-money/partners/:uid/decide', adminGuard, (req: Request, res: Response) => {
    initFirstMoneyDb();
    const uid = String(req.params.uid || '').trim();
    const status = ['approved_to_invite', 'partner_signed', 'declined'].includes(String(req.body?.status))
      ? String(req.body.status)
      : 'partner_signed';
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const actor = authedUser?.email || 'admin';

    const existing = moneyBridgeDb
      .prepare('SELECT * FROM fm_seller_partners WHERE partner_uid = ?')
      .get(uid) as { partner_uid: string } | undefined;

    if (!existing) {
      return res.status(404).json({ ok: false, error: 'Partner record not found.' });
    }

    moneyBridgeDb
      .prepare(
        `UPDATE fm_seller_partners
         SET partnership_status = ?,
             human_approved_by = ?,
             agreement_signed_at = CASE WHEN ? = 'partner_signed' THEN datetime('now') ELSE agreement_signed_at END,
             updated_at = datetime('now')
         WHERE partner_uid = ?`
      )
      .run(status, actor, status, uid);

    res.json({ ok: true, partnerUid: uid, status });
  });

  // Admin: Approve & Publish Shareable Opportunity Page + Generate Campaign Drafts
  app.post('/api/first-money/opportunities/:slug/approve', adminGuard, (req: Request, res: Response) => {
    initFirstMoneyDb();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const actor = authedUser?.email || 'admin';

    const opp = moneyBridgeDb
      .prepare('SELECT * FROM fm_shareable_opportunities WHERE opp_slug = ?')
      .get(slug) as {
      opp_slug: string;
      title_en: string;
      title_am: string;
      supplier_name: string;
      supplier_city: string;
      price_etb: number;
      referral_code: string;
    } | undefined;

    if (!opp) {
      return res.status(404).json({ ok: false, error: 'Opportunity not found.' });
    }

    moneyBridgeDb
      .prepare(
        `UPDATE fm_shareable_opportunities
         SET status = 'approved', human_approved_by = ?, updated_at = datetime('now')
         WHERE opp_slug = ?`
      )
      .run(actor, slug);

    generateCampaignDraftsForOpportunity(opp);

    res.json({
      ok: true,
      oppSlug: slug,
      publicUrl: `/opportunity/${slug}`,
      status: 'approved',
    });
  });

  // Public Buyer Inquiry Submission on Opportunity Page or Hunter Form (Consent Mandatory)
  app.post('/api/first-money/opportunities/:slug/inquire', (req: Request, res: Response) => {
    initFirstMoneyDb();
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const bkt = inquiryRateBuckets.get(ip);
    if (bkt && bkt.resetAt > now && bkt.count >= 15) {
      return res.status(429).json({ ok: false, error: 'Too many inquiries submitted. Please try again later.' });
    }
    if (!bkt || bkt.resetAt <= now) {
      inquiryRateBuckets.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    } else {
      bkt.count += 1;
    }

    const slug = String(req.params.slug || '').trim().toLowerCase();
    const b = req.body || {};
    const buyerName = String(b.buyerName || '').trim();
    const buyerLocation = String(b.buyerLocation || 'Addis Ababa').trim();
    const quantity = Math.max(1, Math.floor(Number(b.quantity) || 1));
    const budgetEtb = Math.max(0, Number(b.budgetEtb) || 0);
    const notes = String(b.notes || '').trim();
    const contactInfo = String(b.contactInfo || '').trim();
    const referralCode = String(b.referralCode || '').trim();
    const consentGranted = b.consentGranted === true;

    if (!consentGranted) {
      return res.status(400).json({ ok: false, error: 'Consent is required before submitting your contact details.' });
    }
    if (buyerName.length < 2 || contactInfo.length < 4) {
      return res.status(400).json({ ok: false, error: 'Please provide your name and valid phone or email.' });
    }

    const opp = moneyBridgeDb
      .prepare('SELECT opp_slug, partner_uid, referral_code, price_etb FROM fm_shareable_opportunities WHERE opp_slug = ?')
      .get(slug) as { opp_slug: string; partner_uid: string; referral_code: string; price_etb: number } | undefined;

    if (!opp) {
      return res.status(404).json({ ok: false, error: 'Opportunity not found.' });
    }

    const inquiryUid = `FMI-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    moneyBridgeDb
      .prepare(
        `INSERT INTO fm_customer_inquiries (
          inquiry_uid, opp_slug, partner_uid, referral_code, buyer_name, buyer_location,
          quantity, budget_etb, notes, contact_info, consent_granted, closing_stage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'inquiry_received')`
      )
      .run(
        inquiryUid,
        opp.opp_slug,
        opp.partner_uid,
        (referralCode || opp.referral_code || '').slice(0, 64),
        buyerName.slice(0, 120),
        buyerLocation.slice(0, 120),
        quantity,
        budgetEtb > 0 ? budgetEtb : Number(opp.price_etb) * quantity,
        notes.slice(0, 1000),
        contactInfo.slice(0, 160)
      );

    moneyBridgeDb
      .prepare("UPDATE fm_shareable_opportunities SET inquiries_count = inquiries_count + 1, updated_at = datetime('now') WHERE opp_slug = ?")
      .run(opp.opp_slug);

    res.status(201).json({
      ok: true,
      inquiryUid,
      closingStage: 'inquiry_received',
      message: `Inquiry ${inquiryUid} received! A verified supplier quote will be prepared for you shortly.`,
    });
  });

  // Admin: Advance Customer Closing Agent Stage (Payment Reference Mandatory for Cash)
  app.post('/api/first-money/inquiries/:uid/advance', adminGuard, (req: Request, res: Response) => {
    initFirstMoneyDb();
    const uid = String(req.params.uid || '').trim();
    const nextStage = String(req.body?.closingStage || '').trim();
    const paymentReference = String(req.body?.paymentReference || '').trim();
    const paymentGateway = String(req.body?.paymentGateway || 'Telebirr Escrow').trim();
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const actor = authedUser?.email || 'admin';

    const validStages = ['inquiry_received', 'supplier_notified', 'quote_sent', 'buyer_accepted', 'payment_confirmed', 'commission_received'];
    if (!validStages.includes(nextStage)) {
      return res.status(400).json({ ok: false, error: 'Invalid closing stage.' });
    }

    const inq = moneyBridgeDb
      .prepare('SELECT * FROM fm_customer_inquiries WHERE inquiry_uid = ?')
      .get(uid) as {
      inquiry_uid: string;
      opp_slug: string;
      partner_uid: string;
      buyer_location: string;
      budget_etb: number;
    } | undefined;

    if (!inq) {
      return res.status(404).json({ ok: false, error: 'Inquiry not found.' });
    }

    if (nextStage === 'payment_confirmed' || nextStage === 'commission_received') {
      if (paymentReference.length < 5) {
        return res.status(400).json({
          ok: false,
          error: 'A genuine payment transaction reference (>= 5 chars) is required before confirming cash revenue.',
        });
      }
      const partner = moneyBridgeDb
        .prepare('SELECT agreed_commission_pct FROM fm_seller_partners WHERE partner_uid = ?')
        .get(inq.partner_uid) as { agreed_commission_pct: number } | undefined;
      const commPct = (partner?.agreed_commission_pct || 4.0) / 100;
      const commissionEtb = Math.round(Number(inq.budget_etb || 0) * commPct);

      if (commissionEtb > 0) {
        const confirmRes = confirmAuthoritativePayment({
          channelCode: 'A',
          requestUid: inq.inquiry_uid,
          sourceReference: `${inq.opp_slug} (${inq.inquiry_uid})`,
          country: 'Ethiopia',
          corridor: inq.buyer_location || 'Addis Ababa',
          amountEtb: commissionEtb,
          paymentGateway,
          paymentReference,
          verifiedBy: actor,
          notes: `Verified First Money Commission settlement for ${inq.inquiry_uid}`,
        });
        if (!confirmRes.ok) {
          return res.status(400).json({ ok: false, error: confirmRes.error });
        }
      }
    }

    moneyBridgeDb
      .prepare(
        `UPDATE fm_customer_inquiries
         SET closing_stage = ?,
             payment_reference = CASE WHEN ? != '' THEN ? ELSE payment_reference END,
             updated_at = datetime('now')
         WHERE inquiry_uid = ?`
      )
      .run(nextStage, paymentReference, paymentReference, uid);

    res.json({ ok: true, inquiryUid: uid, closingStage: nextStage });
  });

  // Admin: Approve Campaign Distribution Draft (Human Gate before publishing WhatsApp / Facebook / SEO)
  app.post('/api/first-money/campaigns/:uid/approve', adminGuard, (req: Request, res: Response) => {
    initFirstMoneyDb();
    const uid = String(req.params.uid || '').trim();
    const authedUser = (req as Request & { user?: { email?: string } }).user;
    const actor = authedUser?.email || 'admin';

    const draft = moneyBridgeDb
      .prepare('SELECT draft_uid FROM fm_campaign_drafts WHERE draft_uid = ?')
      .get(uid);
    if (!draft) {
      return res.status(404).json({ ok: false, error: 'Campaign draft not found.' });
    }

    moneyBridgeDb
      .prepare("UPDATE fm_campaign_drafts SET approval_status = 'approved_ready', approved_by = ? WHERE draft_uid = ?")
      .run(actor, uid);

    res.json({ ok: true, draftUid: uid, approvalStatus: 'approved_ready' });
  });

  // Opt-In Repeat Customer / Price Alert / Abandoned Demand Recovery Subscription
  app.post('/api/first-money/alerts', (req: Request, res: Response) => {
    initFirstMoneyDb();
    const b = req.body || {};
    const queryText = String(b.queryText || '').trim();
    const preferredCity = String(b.preferredCity || 'Addis Ababa').trim();
    const maxPriceEtb = Math.max(0, Number(b.maxPriceEtb) || 0);
    const alertType = ['price_drop', 'restock', 'abandoned_demand', 'repeat_order'].includes(String(b.alertType))
      ? String(b.alertType)
      : 'restock';
    const contactInfo = String(b.contactInfo || '').trim();
    const consentGranted = b.consentGranted === true;

    if (!consentGranted) {
      return res.status(400).json({ ok: false, error: 'Opt-in consent is required for notifications.' });
    }
    if (queryText.length < 2 || contactInfo.length < 4) {
      return res.status(400).json({ ok: false, error: 'Search query and phone/email contact are required.' });
    }

    const alertUid = `FMA-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    moneyBridgeDb
      .prepare(
        `INSERT INTO fm_customer_alerts (
          alert_uid, query_text, preferred_city, max_price_etb, alert_type, contact_info, consent_granted
        ) VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(alertUid, queryText.slice(0, 200), preferredCity.slice(0, 80), maxPriceEtb, alertType, contactInfo.slice(0, 160));

    res.status(201).json({ ok: true, alertUid, message: 'Alert registered. You will only be notified when a verified match appears.' });
  });
}
