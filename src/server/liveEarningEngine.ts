import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import type { Express } from 'express';
import {
  confirmAuthoritativePayment,
  getAuthoritativeRevenueSummary,
} from './authoritativeRevenueLedger.ts';
import { openSafeDatabase } from './safeSqlite.ts';

const dbDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const dbPath = path.resolve(dbDir, 'live_earning.db');
const earningDb = openSafeDatabase(dbPath);

export function initLiveEarningDb(): void {
  earningDb.exec(`
    CREATE TABLE IF NOT EXISTS lee_demand_scouts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scout_uid TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      source TEXT NOT NULL, /* buyer_request | marketplace_search | rfq | architecture_inquiry */
      intent_level TEXT NOT NULL DEFAULT 'high', /* high | medium | low */
      budget_etb REAL NOT NULL DEFAULT 0,
      contact_info TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new', /* new | matched | offer_sent | converted | closed */
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lee_matches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      match_uid TEXT UNIQUE NOT NULL,
      demand_id INTEGER NOT NULL,
      matched_entity TEXT NOT NULL,
      match_score INTEGER NOT NULL DEFAULT 90,
      status TEXT NOT NULL DEFAULT 'pending_approval', /* pending_approval | approved | contacted */
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(demand_id) REFERENCES lee_demand_scouts(id)
    );

    CREATE TABLE IF NOT EXISTS lee_architecture_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_uid TEXT UNIQUE NOT NULL,
      client_name TEXT NOT NULL,
      project_scope TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT 'Addis Ababa',
      estimated_fee_etb REAL NOT NULL DEFAULT 50000,
      status TEXT NOT NULL DEFAULT 'consultation_requested', /* consultation_requested | proposal_sent | deposit_received */
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lee_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_uid TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      service_type TEXT NOT NULL, /* featured_promotion | paid_lead | architecture_service | affiliate_commission */
      price_etb REAL NOT NULL,
      deliverables TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', /* active | paused */
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lee_revenue_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ledger_uid TEXT UNIQUE NOT NULL,
      source_reference TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      stage TEXT NOT NULL DEFAULT 'pending', /* pending | expected | verified_received */
      payment_method TEXT NOT NULL DEFAULT 'Telebirr / Bank Wire',
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const count = (earningDb.prepare('SELECT COUNT(*) as c FROM lee_demand_scouts').get() as { c: number }).c;
  if (count === 0) {
    earningDb.prepare(`
      INSERT INTO lee_demand_scouts (scout_uid, title, source, intent_level, budget_etb, contact_info, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('SCT-001', 'Commercial Coffee Roasting Equipment Bulk Inquiry', 'buyer_request', 'high', 450000, 'buyer.addis@coffee-exporter.et', 'new');

    earningDb.prepare(`
      INSERT INTO lee_architecture_leads (lead_uid, client_name, project_scope, location, estimated_fee_etb, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('ARC-001', 'Bole Luxury Apartment Complex Architectural Design', 'Full 3D Render & Structural Blueprints', 'Bole, Addis Ababa', 120000, 'consultation_requested');

    earningDb.prepare(`
      INSERT INTO lee_offers (offer_uid, title, service_type, price_etb, deliverables, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('OFF-001', 'FIRST 950 ETB Featured Homepage Spotlight', 'featured_promotion', 950, '7-Day Top Placement & Verified Merchant Badge', 'active');
  }
}

export function registerLiveEarningRoutes(app: Express): void {
  initLiveEarningDb();

  app.get('/api/live-earning/overview', (_req, res) => {
    const scouts = earningDb.prepare('SELECT * FROM lee_demand_scouts ORDER BY id DESC LIMIT 50').all();
    const matches = earningDb.prepare('SELECT m.*, d.title as demand_title FROM lee_matches m JOIN lee_demand_scouts d ON d.id = m.demand_id ORDER BY m.id DESC LIMIT 50').all();
    const archLeads = earningDb.prepare('SELECT * FROM lee_architecture_leads ORDER BY id DESC LIMIT 50').all();
    const offers = earningDb.prepare('SELECT * FROM lee_offers ORDER BY id DESC LIMIT 50').all();
    const ledger = earningDb.prepare('SELECT * FROM lee_revenue_ledger ORDER BY id DESC LIMIT 50').all();

    const sumStage = (st: string) =>
      (earningDb.prepare('SELECT COALESCE(SUM(amount_etb), 0) as s FROM lee_revenue_ledger WHERE stage = ?').get(st) as { s: number }).s;

    const authSummary = getAuthoritativeRevenueSummary();
    const summary = {
      pendingRevenueEtb: sumStage('pending') + authSummary.totals.pendingCommissionsEtb,
      expectedRevenueEtb: sumStage('expected') + authSummary.totals.negotiatedDealsEtb,
      verifiedReceivedRevenueEtb: authSummary.totals.confirmedPaymentsEtb,
      scoutsCount: scouts.length,
      archLeadsCount: archLeads.length,
    };

    res.json({ scouts, matches, archLeads, offers, ledger, authoritativeLedger: authSummary, summary });
  });

  app.post('/api/live-earning/scouts', (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Demand title required.' });
      return;
    }
    const uid = `SCT-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const ins = earningDb.prepare(`
      INSERT INTO lee_demand_scouts (scout_uid, title, source, intent_level, budget_etb, contact_info, status)
      VALUES (?, ?, ?, ?, ?, ?, 'new')
    `).run(
      uid,
      title,
      String(b.source || 'buyer_request'),
      String(b.intentLevel || 'high'),
      Number(b.budgetEtb || 10000),
      String(b.contactInfo || 'Verified Lead')
    );
    res.status(201).json({ scout: earningDb.prepare('SELECT * FROM lee_demand_scouts WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/live-earning/ledger/reconcile', (req, res) => {
    const b = req.body || {};
    const ref = String(b.sourceReference || '').trim();
    const amount = Number(b.amountEtb || 0);
    const verifiedBy = String(b.verifiedBy || '').trim();
    const paymentReference = String(b.paymentReference || '').trim();
    const paymentGateway = String(b.paymentGateway || 'Telebirr').trim();
    if (!ref || amount <= 0 || !verifiedBy || paymentReference.length < 5) {
      res.status(400).json({ error: 'sourceReference, positive amountEtb, verifiedBy, and paymentReference (>= 5 chars) are required.' });
      return;
    }
    const authConfirm = confirmAuthoritativePayment({
      channelCode: 'B',
      sourceReference: ref,
      amountEtb: amount,
      paymentGateway,
      paymentReference,
      verifiedBy,
    });
    if (!authConfirm.ok) {
      res.status(400).json({ error: authConfirm.error });
      return;
    }
    const uid = `LED-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const ins = earningDb.prepare(`
      INSERT INTO lee_revenue_ledger (ledger_uid, source_reference, amount_etb, stage, payment_method, verified_at)
      VALUES (?, ?, ?, 'verified_received', ?, datetime('now'))
    `).run(uid, ref, amount, `${paymentGateway} (${paymentReference})`);
    res.status(201).json({ entry: earningDb.prepare('SELECT * FROM lee_revenue_ledger WHERE id = ?').get(ins.lastInsertRowid) });
  });
}
