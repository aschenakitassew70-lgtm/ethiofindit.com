import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as mainDb } from './db.ts';
import { openSafeDatabase } from './safeSqlite.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const moneyBridgeDb = openSafeDatabase(path.join(DATA_DIR, 'money_bridge.db'), {
  foreignKeys: true,
});

export type RevenueChannelCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';

export type RevenueStage =
  | 'forecast'
  | 'pending_commission'
  | 'negotiated_deal'
  | 'invoice_issued'
  | 'confirmed_payment'
  | 'withdrawable_balance';

export interface RevenueChannelConfig {
  channel_code: RevenueChannelCode;
  name: string;
  name_am: string;
  description: string;
  fee_model: 'percentage' | 'flat_etb' | 'monthly_etb' | 'hybrid';
  default_rate_pct: number;
  default_flat_etb: number;
  enabled: number;
  requires_explicit_consent: number;
  notes: string;
  updated_at: string;
}

export interface AuthoritativeLedgerRow {
  id: number;
  ledger_uid: string;
  channel_code: RevenueChannelCode;
  request_uid: string;
  source_reference: string;
  country: string;
  corridor: string;
  stage: RevenueStage;
  amount_etb: number;
  payment_gateway: string;
  payment_reference: string;
  verified_by: string;
  is_verified_real: number;
  notes: string;
  created_at: string;
  verified_at: string | null;
}

const DEFAULT_CHANNELS: Array<Omit<RevenueChannelConfig, 'updated_at'>> = [
  {
    channel_code: 'A',
    name: 'Supplier Referral Commissions',
    name_am: 'የአቅራቢ ሪፈራል ኮሚሽን',
    description: 'Commission earned when a buyer referred by FINDIT completes a verified purchase with an external or onboarded supplier.',
    fee_model: 'percentage',
    default_rate_pct: 4.0,
    default_flat_etb: 0,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Disclosed transparently in every supplier outreach & agreement.',
  },
  {
    channel_code: 'B',
    name: 'Buyer-to-Seller Transaction Commissions',
    name_am: 'የግብይት ኮሚሽን',
    description: 'Standard marketplace commission charged on verified retail and escrow orders settled on FINDIT.',
    fee_model: 'percentage',
    default_rate_pct: 5.0,
    default_flat_etb: 0,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Category-aligned transparent fee disclosed prior to checkout.',
  },
  {
    channel_code: 'C',
    name: 'Qualified Business Lead Fees',
    name_am: 'የተረጋገጠ የንግድ እድል ክፍያ',
    description: 'Pay-per-verified B2B introduction fee collected only after explicit buyer and supplier opt-in.',
    fee_model: 'flat_etb',
    default_rate_pct: 0,
    default_flat_etb: 750,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Requires mutual consent before contact details are shared.',
  },
  {
    channel_code: 'D',
    name: 'Featured Product Placements',
    name_am: 'ተለይተው የቀረቡ ምርቶች ክፍያ',
    description: 'Time-boxed sponsored homepage or category spotlight placements purchased by verified sellers.',
    fee_model: 'flat_etb',
    default_rate_pct: 0,
    default_flat_etb: 950,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Always labeled clearly as Sponsored / Featured.',
  },
  {
    channel_code: 'E',
    name: 'Premium Seller Subscriptions',
    name_am: 'የሻጭ ወርሃዊ አባልነት',
    description: 'Recurring monthly Pro/Enterprise merchant plans providing priority RFQ access and analytics.',
    fee_model: 'monthly_etb',
    default_rate_pct: 0,
    default_flat_etb: 1500,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Counts toward MRR only when active subscription payment is confirmed.',
  },
  {
    channel_code: 'F',
    name: 'Wholesale Sourcing Services',
    name_am: 'የጅምላ አቅርቦት አገልግሎት',
    description: 'B2B procurement coordination, MOQ negotiation, and bulk supplier matching across corridors.',
    fee_model: 'percentage',
    default_rate_pct: 3.5,
    default_flat_etb: 0,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Requires written RFQ acceptance & admin approval.',
  },
  {
    channel_code: 'G',
    name: 'Verified Service-Provider Referrals',
    name_am: 'የባለሙያ አገልግሎት ሪፈራል',
    description: 'Referral fees on architecture, 3D visualization, engineering, installation, or logistics contracts.',
    fee_model: 'percentage',
    default_rate_pct: 6.0,
    default_flat_etb: 0,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Paid upon verified milestone or contract initiation.',
  },
  {
    channel_code: 'H',
    name: 'Business Advertising & Sponsorship Placements',
    name_am: 'የንግድ ማስታወቂያ እና ስፖንሰርሺፕ',
    description: 'Transparent banner and corridor sponsorship slots for industrial suppliers and financial partners.',
    fee_model: 'flat_etb',
    default_rate_pct: 0,
    default_flat_etb: 2500,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Clearly distinguished from organic rankings.',
  },
  {
    channel_code: 'I',
    name: 'Repeat-Order Commissions',
    name_am: 'የተደጋጋሚ ትዕዛዝ ኮሚሽን',
    description: 'Ongoing fulfillment commission when commercial buyers reorder restock consumables or spare parts.',
    fee_model: 'percentage',
    default_rate_pct: 2.5,
    default_flat_etb: 0,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Tracked via customer-approved reorder relationship.',
  },
  {
    channel_code: 'J',
    name: 'Premium Sourcing & Procurement Assistance',
    name_am: 'ልዩ የግዥ ድጋፍ አገልግሎት',
    description: 'Dedicated human-supervised inspection, customs-doc readiness check, and supplier validation service.',
    fee_model: 'hybrid',
    default_rate_pct: 2.0,
    default_flat_etb: 1200,
    enabled: 1,
    requires_explicit_consent: 1,
    notes: 'Requires upfront customer agreement on service scope.',
  },
];

let initialized = false;

export function initAuthoritativeRevenueLedger(): void {
  if (initialized) return;

  moneyBridgeDb.exec(`
    CREATE TABLE IF NOT EXISTS mb_revenue_channels (
      channel_code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_am TEXT NOT NULL,
      description TEXT NOT NULL,
      fee_model TEXT NOT NULL,
      default_rate_pct REAL NOT NULL DEFAULT 0,
      default_flat_etb REAL NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      requires_explicit_consent INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS mb_authoritative_revenue_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ledger_uid TEXT UNIQUE NOT NULL,
      channel_code TEXT NOT NULL,
      request_uid TEXT NOT NULL DEFAULT '',
      source_reference TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      corridor TEXT NOT NULL DEFAULT 'Addis Ababa',
      stage TEXT NOT NULL,
      amount_etb REAL NOT NULL DEFAULT 0,
      payment_gateway TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      verified_by TEXT NOT NULL DEFAULT '',
      is_verified_real INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      verified_at TEXT DEFAULT NULL
    );
  `);

  const upsertCh = moneyBridgeDb.prepare(`
    INSERT INTO mb_revenue_channels (
      channel_code, name, name_am, description, fee_model, default_rate_pct,
      default_flat_etb, enabled, requires_explicit_consent, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(channel_code) DO NOTHING
  `);

  for (const ch of DEFAULT_CHANNELS) {
    upsertCh.run(
      ch.channel_code,
      ch.name,
      ch.name_am,
      ch.description,
      ch.fee_model,
      ch.default_rate_pct,
      ch.default_flat_etb,
      ch.enabled,
      ch.requires_explicit_consent,
      ch.notes
    );
  }

  initialized = true;
}

export function getAuthoritativeChannels(): RevenueChannelConfig[] {
  initAuthoritativeRevenueLedger();
  return moneyBridgeDb
    .prepare('SELECT * FROM mb_revenue_channels ORDER BY channel_code ASC')
    .all() as RevenueChannelConfig[];
}

export function updateAuthoritativeChannel(
  channelCode: string,
  updates: {
    enabled?: boolean;
    default_rate_pct?: number;
    default_flat_etb?: number;
    notes?: string;
  }
): RevenueChannelConfig | null {
  initAuthoritativeRevenueLedger();
  const code = channelCode.trim().toUpperCase();
  const existing = moneyBridgeDb
    .prepare('SELECT * FROM mb_revenue_channels WHERE channel_code = ?')
    .get(code) as RevenueChannelConfig | undefined;
  if (!existing) return null;

  const nextEnabled =
    typeof updates.enabled === 'boolean' ? (updates.enabled ? 1 : 0) : existing.enabled;
  const nextRate =
    typeof updates.default_rate_pct === 'number' && Number.isFinite(updates.default_rate_pct)
      ? Math.max(0, Math.min(35, updates.default_rate_pct))
      : existing.default_rate_pct;
  const nextFlat =
    typeof updates.default_flat_etb === 'number' && Number.isFinite(updates.default_flat_etb)
      ? Math.max(0, updates.default_flat_etb)
      : existing.default_flat_etb;
  const nextNotes =
    typeof updates.notes === 'string' ? updates.notes.trim().slice(0, 400) : existing.notes;

  moneyBridgeDb
    .prepare(
      `UPDATE mb_revenue_channels
       SET enabled = ?, default_rate_pct = ?, default_flat_etb = ?, notes = ?, updated_at = datetime('now')
       WHERE channel_code = ?`
    )
    .run(nextEnabled, nextRate, nextFlat, nextNotes, code);

  return moneyBridgeDb
    .prepare('SELECT * FROM mb_revenue_channels WHERE channel_code = ?')
    .get(code) as RevenueChannelConfig;
}

export function recordAuthoritativeLedgerEntry(params: {
  channelCode: RevenueChannelCode;
  requestUid?: string;
  sourceReference: string;
  country?: string;
  corridor?: string;
  stage: Exclude<RevenueStage, 'confirmed_payment' | 'withdrawable_balance'>;
  amountEtb: number;
  notes?: string;
}): AuthoritativeLedgerRow {
  initAuthoritativeRevenueLedger();
  const uid = `ARL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const amt = Math.max(0, Math.round((Number(params.amountEtb) || 0) * 100) / 100);
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_authoritative_revenue_ledger (
        ledger_uid, channel_code, request_uid, source_reference, country, corridor,
        stage, amount_etb, is_verified_real, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(
      uid,
      params.channelCode,
      params.requestUid || '',
      params.sourceReference.trim().slice(0, 160),
      (params.country || 'Ethiopia').trim().slice(0, 80),
      (params.corridor || 'Addis Ababa').trim().slice(0, 120),
      params.stage,
      amt,
      (params.notes || '').trim().slice(0, 500)
    );
  return moneyBridgeDb
    .prepare('SELECT * FROM mb_authoritative_revenue_ledger WHERE ledger_uid = ?')
    .get(uid) as AuthoritativeLedgerRow;
}

export function confirmAuthoritativePayment(params: {
  ledgerUid?: string;
  channelCode: RevenueChannelCode;
  requestUid?: string;
  sourceReference: string;
  country?: string;
  corridor?: string;
  amountEtb: number;
  paymentGateway: string;
  paymentReference: string;
  verifiedBy: string;
  notes?: string;
}): { ok: true; entry: AuthoritativeLedgerRow } | { ok: false; error: string } {
  initAuthoritativeRevenueLedger();
  const gateway = (params.paymentGateway || '').trim();
  const ref = (params.paymentReference || '').trim();
  const verifiedBy = (params.verifiedBy || '').trim();
  const amount = Number(params.amountEtb) || 0;

  if (!gateway || gateway.length < 2) {
    return { ok: false, error: 'Payment gateway name (e.g., Telebirr, Chapa, CBE, Stripe) is required.' };
  }
  if (!ref || ref.length < 5) {
    return { ok: false, error: 'Genuine payment transaction reference (>= 5 chars) is required before confirming cash revenue.' };
  }
  if (!verifiedBy) {
    return { ok: false, error: 'Admin verifier identity is required.' };
  }
  if (amount <= 0) {
    return { ok: false, error: 'Confirmed payment amount must be positive.' };
  }

  if (params.ledgerUid) {
    const existing = moneyBridgeDb
      .prepare('SELECT * FROM mb_authoritative_revenue_ledger WHERE ledger_uid = ?')
      .get(params.ledgerUid) as AuthoritativeLedgerRow | undefined;
    if (existing) {
      moneyBridgeDb
        .prepare(
          `UPDATE mb_authoritative_revenue_ledger
           SET stage = 'confirmed_payment',
               amount_etb = ?,
               payment_gateway = ?,
               payment_reference = ?,
               verified_by = ?,
               is_verified_real = 1,
               verified_at = datetime('now'),
               notes = COALESCE(NULLIF(?, ''), notes)
           WHERE ledger_uid = ?`
        )
        .run(amount, gateway, ref, verifiedBy, params.notes || '', params.ledgerUid);
      return {
        ok: true,
        entry: moneyBridgeDb
          .prepare('SELECT * FROM mb_authoritative_revenue_ledger WHERE ledger_uid = ?')
          .get(params.ledgerUid) as AuthoritativeLedgerRow,
      };
    }
  }

  const uid = `ARL-PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  moneyBridgeDb
    .prepare(
      `INSERT INTO mb_authoritative_revenue_ledger (
        ledger_uid, channel_code, request_uid, source_reference, country, corridor,
        stage, amount_etb, payment_gateway, payment_reference, verified_by, is_verified_real, notes, verified_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'confirmed_payment', ?, ?, ?, ?, 1, ?, datetime('now'))`
    )
    .run(
      uid,
      params.channelCode,
      params.requestUid || '',
      params.sourceReference.trim().slice(0, 160),
      (params.country || 'Ethiopia').trim().slice(0, 80),
      (params.corridor || 'Addis Ababa').trim().slice(0, 120),
      amount,
      gateway,
      ref,
      verifiedBy,
      (params.notes || '').trim().slice(0, 500)
    );

  return {
    ok: true,
    entry: moneyBridgeDb
      .prepare('SELECT * FROM mb_authoritative_revenue_ledger WHERE ledger_uid = ?')
      .get(uid) as AuthoritativeLedgerRow,
  };
}

export interface RevenueSummaryFilters {
  startDate?: string;
  endDate?: string;
  country?: string;
  channelCode?: string;
}

export function getAuthoritativeRevenueSummary(filters: RevenueSummaryFilters = {}) {
  initAuthoritativeRevenueLedger();

  const clauses: string[] = [];
  const args: unknown[] = [];

  if (filters.startDate) {
    clauses.push('date(created_at) >= date(?)');
    args.push(filters.startDate);
  }
  if (filters.endDate) {
    clauses.push('date(created_at) <= date(?)');
    args.push(filters.endDate);
  }
  if (filters.country && filters.country !== 'ALL') {
    clauses.push('lower(country) = lower(?)');
    args.push(filters.country.trim());
  }
  if (filters.channelCode && filters.channelCode !== 'ALL') {
    clauses.push('channel_code = ?');
    args.push(filters.channelCode.trim().toUpperCase());
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = moneyBridgeDb
    .prepare(`SELECT * FROM mb_authoritative_revenue_ledger ${whereSql} ORDER BY id DESC`)
    .all(...args) as AuthoritativeLedgerRow[];

  // Also inspect main marketplace paid orders (strictly verified real paid orders only; exclude synthetic test users)
  let verifiedMarketplacePaidOrdersCount = 0;
  let verifiedMarketplaceCommissionEtb = 0;
  let excludedTestEntries: Array<{ source: string; ref: string; reason: string; amountEtb: number }> = [];

  try {
    const paidOrders = mainDb
      .prepare(
        `SELECT order_number, total_etb, commission_etb, payment_status, buyer_name, created_at
         FROM orders
         WHERE payment_status = 'paid'`
      )
      .all() as Array<{
      order_number: string;
      total_etb: number;
      commission_etb: number;
      payment_status: string;
      buyer_name: string;
      created_at: string;
    }>;

    for (const o of paidOrders) {
      if ((o.buyer_name || '').toLowerCase().includes('test')) {
        excludedTestEntries.push({
          source: 'findit_ethio.orders',
          ref: o.order_number,
          reason: 'Excluded test buyer account',
          amountEtb: Number(o.commission_etb) || 0,
        });
      } else {
        verifiedMarketplacePaidOrdersCount += 1;
        verifiedMarketplaceCommissionEtb += Number(o.commission_etb) || 0;
      }
    }

    const legacyLedger = mainDb
      .prepare(
        `SELECT entry_type, amount_etb, reference_id, notes
         FROM revenue_ledger`
      )
      .all() as Array<{ entry_type: string; amount_etb: number; reference_id: string; notes: string }>;

    for (const l of legacyLedger) {
      if ((l.notes || '').toLowerCase().includes('test') || l.reference_id === 'SUB-REF-8821') {
        excludedTestEntries.push({
          source: 'findit_ethio.revenue_ledger',
          ref: l.reference_id || 'legacy',
          reason: 'Test seller subscription verification record (excluded from live commercial revenue)',
          amountEtb: Number(l.amount_etb) || 0,
        });
      }
    }
  } catch {
    // Main DB might not have paid orders table yet
  }

  // Disclose illustrative seed rows from findit_2070 / global_intelligence without counting them as realized cash
  try {
    const db2070Path = path.join(DATA_DIR, 'findit_2070.db');
    if (fs.existsSync(db2070Path)) {
      const db2070 = new Database(db2070Path, { readonly: true });
      const sampleRows = db2070
        .prepare("SELECT transaction_ref, title, findit_earned_commission_etb, lead_fee_etb, status FROM f2070_foundry_ledger WHERE status IN ('sample_blueprint_simulation', 'verified_collected')")
        .all() as Array<{
        transaction_ref: string;
        title: string;
        findit_earned_commission_etb: number;
        lead_fee_etb: number;
        status: string;
      }>;
      for (const r of sampleRows) {
        if (r.transaction_ref === 'MS-2070-001' || r.status === 'sample_blueprint_simulation') {
          excludedTestEntries.push({
            source: 'findit_2070.f2070_foundry_ledger',
            ref: r.transaction_ref,
            reason: 'Blueprint illustration sample (not a settled gateway payment)',
            amountEtb: (Number(r.findit_earned_commission_etb) || 0) + (Number(r.lead_fee_etb) || 0),
          });
        }
      }
      db2070.close();
    }
  } catch {
    // Ignore optional read errors
  }

  const stageTotals: Record<RevenueStage, number> = {
    forecast: 0,
    pending_commission: 0,
    negotiated_deal: 0,
    invoice_issued: 0,
    confirmed_payment: 0,
    withdrawable_balance: 0,
  };

  for (const r of rows) {
    if (r.stage === 'confirmed_payment' || r.stage === 'withdrawable_balance') {
      if (r.is_verified_real === 1 && r.payment_reference.trim().length >= 5) {
        stageTotals[r.stage] += Number(r.amount_etb) || 0;
      }
    } else if (r.stage in stageTotals) {
      stageTotals[r.stage as RevenueStage] += Number(r.amount_etb) || 0;
    }
  }

  // Only include genuinely paid non-test marketplace orders
  const confirmedPaymentsEtb = stageTotals.confirmed_payment + verifiedMarketplaceCommissionEtb;
  const withdrawableBalanceEtb = Math.min(confirmedPaymentsEtb, stageTotals.withdrawable_balance + verifiedMarketplaceCommissionEtb);

  // Per-channel breakdown across all 10 channels (A-J)
  const channels = getAuthoritativeChannels();
  const channelBreakdown = channels.map((ch) => {
    const matching = rows.filter((r) => r.channel_code === ch.channel_code);
    const confirmed = matching
      .filter((r) => r.stage === 'confirmed_payment' && r.is_verified_real === 1)
      .reduce((acc, r) => acc + (Number(r.amount_etb) || 0), 0);
    const pending = matching
      .filter((r) => r.stage === 'pending_commission' || r.stage === 'negotiated_deal' || r.stage === 'invoice_issued')
      .reduce((acc, r) => acc + (Number(r.amount_etb) || 0), 0);
    const forecast = matching
      .filter((r) => r.stage === 'forecast')
      .reduce((acc, r) => acc + (Number(r.amount_etb) || 0), 0);
    return {
      ...ch,
      confirmedEtb: confirmed,
      pendingEtb: pending,
      forecastEtb: forecast,
      entriesCount: matching.length,
    };
  });

  // MRR comes strictly from verified paid subscription entries in channel E
  const verifiedMrrEtb = rows
    .filter((r) => r.channel_code === 'E' && r.stage === 'confirmed_payment' && r.is_verified_real === 1)
    .reduce((acc, r) => acc + (Number(r.amount_etb) || 0), 0);

  return {
    ok: true,
    generatedAt: new Date().toISOString(),
    authoritativeTruthNote:
      confirmedPaymentsEtb === 0
        ? 'No external payment gateway settlements (Telebirr/Chapa/Stripe) have settled yet. Confirmed received revenue is accurately 0 ETB; forecast and pending figures are strictly separated below.'
        : `Authoritative confirmed cash received across verified payment references: ${confirmedPaymentsEtb.toLocaleString()} ETB.`,
    totals: {
      forecastEtb: stageTotals.forecast,
      pendingCommissionsEtb: stageTotals.pending_commission,
      negotiatedDealsEtb: stageTotals.negotiated_deal,
      invoicesIssuedEtb: stageTotals.invoice_issued,
      confirmedPaymentsEtb,
      withdrawableBalanceEtb,
      verifiedMrrEtb,
      verifiedMarketplacePaidOrdersCount,
    },
    channels: channelBreakdown,
    entries: rows.slice(0, 100),
    excludedTestAndSampleDisclosures: excludedTestEntries,
  };
}

export function registerAuthoritativeRevenueRoutes(
  app: Express,
  deps?: { requireRole?: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler }
): void {
  initAuthoritativeRevenueLedger();

  app.get('/api/revenue-ledger/summary', (req: Request, res: Response) => {
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : undefined;
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : undefined;
    const country = typeof req.query.country === 'string' ? req.query.country : undefined;
    const channelCode = typeof req.query.channelCode === 'string' ? req.query.channelCode : undefined;
    res.json(getAuthoritativeRevenueSummary({ startDate, endDate, country, channelCode }));
  });

  app.get('/api/revenue-ledger/entries', (_req: Request, res: Response) => {
    const summary = getAuthoritativeRevenueSummary();
    res.json({ ok: true, entries: summary.entries, excludedTestAndSampleDisclosures: summary.excludedTestAndSampleDisclosures });
  });

  app.get('/api/revenue-ledger/channels', (_req: Request, res: Response) => {
    res.json({ ok: true, channels: getAuthoritativeChannels() });
  });

  const adminGuard: RequestHandler = deps?.requireRole
    ? deps.requireRole(['admin'])
    : (_req, res, next) => {
        // Fallback only if mounted without auth deps (must be explicit)
        next();
      };

  app.patch('/api/revenue-ledger/channels/:code', adminGuard, (req: Request, res: Response) => {
    const updated = updateAuthoritativeChannel(String(req.params.code), req.body || {});
    if (!updated) {
      return res.status(404).json({ ok: false, error: 'Revenue channel code not found (expected A–J).' });
    }
    res.json({ ok: true, channel: updated });
  });

  app.post('/api/revenue-ledger/confirm-payment', adminGuard, (req: Request, res: Response) => {
    const b = req.body || {};
    const authedUser = (req as Request & { user?: { email?: string; name?: string } }).user;
    const verifier = authedUser?.email || authedUser?.name || String(b.verifiedBy || '').trim();
    const result = confirmAuthoritativePayment({
      ledgerUid: b.ledgerUid ? String(b.ledgerUid) : undefined,
      channelCode: (String(b.channelCode || 'B').toUpperCase() as RevenueChannelCode),
      requestUid: b.requestUid ? String(b.requestUid) : undefined,
      sourceReference: String(b.sourceReference || ''),
      country: b.country ? String(b.country) : 'Ethiopia',
      corridor: b.corridor ? String(b.corridor) : 'Addis Ababa',
      amountEtb: Number(b.amountEtb || 0),
      paymentGateway: String(b.paymentGateway || ''),
      paymentReference: String(b.paymentReference || ''),
      verifiedBy: verifier,
      notes: b.notes ? String(b.notes) : '',
    });

    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json(result);
  });
}
