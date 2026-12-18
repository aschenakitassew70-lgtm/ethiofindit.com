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
const dbPath = path.resolve(dbDir, 'global_intelligence.db');
const db = openSafeDatabase(dbPath);

export function initGlobalIntelligenceDb(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS gi_demand_signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      signal_uid TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      source_platform TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Global / Ethiopia',
      demand_strength INTEGER NOT NULL DEFAULT 85,
      estimated_value_usd REAL NOT NULL DEFAULT 1500.0,
      status TEXT NOT NULL DEFAULT 'unmet_demand_detected',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gi_supply_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_uid TEXT UNIQUE NOT NULL,
      supplier_name TEXT NOT NULL,
      product_title TEXT NOT NULL,
      unit_price_usd REAL NOT NULL,
      availability TEXT NOT NULL DEFAULT 'in_stock',
      import_approved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gi_talent_projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_uid TEXT UNIQUE NOT NULL,
      client_name TEXT NOT NULL,
      service_category TEXT NOT NULL, /* Architecture | 3D Visualization | Digital Production */
      budget_usd REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'proposal_ready',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gi_transaction_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_uid TEXT UNIQUE NOT NULL,
      revenue_stream TEXT NOT NULL, /* Subscription | Featured Listing | Lead Fee | Commission */
      amount_etb REAL NOT NULL,
      stage TEXT NOT NULL DEFAULT 'pending', /* pending | expected | collected */
      verified_payment INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gi_operations_agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agent_uid TEXT UNIQUE NOT NULL,
      agent_name TEXT NOT NULL,
      task_description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active_idle',
      last_action_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const count = (db.prepare('SELECT COUNT(*) as c FROM gi_demand_signals').get() as { c: number }).c;
  if (count === 0) {
    db.prepare(`
      INSERT INTO gi_demand_signals (signal_uid, title, source_platform, region, demand_strength, estimated_value_usd, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run('SIG-001', 'Commercial Solar Inverter & Battery Bank Procurement', 'Global Industrial RFP', 'Addis Ababa, Ethiopia', 94, 25000.0, 'unmet_demand_detected');

    db.prepare(`
      INSERT INTO gi_supply_offers (offer_uid, supplier_name, product_title, unit_price_usd, availability, import_approved)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run('SUP-001', 'Shenzhen PowerTech OEM', 'Hybrid Solar Inverter 10kW', 1450.0, 'in_stock', 0);

    db.prepare(`
      INSERT INTO gi_talent_projects (project_uid, client_name, service_category, budget_usd, status)
      VALUES (?, ?, ?, ?, ?)
    `).run('TAL-001', 'Bole Real Estate Group', 'Architecture & 3D Visualization', 3500.0, 'proposal_ready');

    db.prepare(`
      INSERT INTO gi_transaction_ledger (tx_uid, revenue_stream, amount_etb, stage, verified_payment)
      VALUES (?, ?, ?, ?, ?)
    `).run('TX-001', 'Featured Listing Package (Pending Invoice)', 950.0, 'pending', 0);

    db.prepare(`
      INSERT INTO gi_operations_agents (agent_uid, agent_name, task_description, status)
      VALUES (?, ?, ?, ?)
    `).run('AGT-001', 'Demand Discovery Orchestrator', 'Scanning public RFP & buyer intent signals', 'active_running');
  }

  // Ensure seeded TX-001 is never falsely marked as settled cash
  db.prepare(`
    UPDATE gi_transaction_ledger
    SET stage = 'pending', verified_payment = 0
    WHERE tx_uid = 'TX-001' AND revenue_stream LIKE 'Featured Listing Package%'
  `).run();
}

export function registerGlobalIntelligenceRoutes(app: Express): void {
  initGlobalIntelligenceDb();

  app.get('/api/global-intelligence/overview', (_req, res) => {
    const demand = db.prepare('SELECT * FROM gi_demand_signals ORDER BY id DESC LIMIT 50').all();
    const supply = db.prepare('SELECT * FROM gi_supply_offers ORDER BY id DESC LIMIT 50').all();
    const talent = db.prepare('SELECT * FROM gi_talent_projects ORDER BY id DESC LIMIT 50').all();
    const ledger = db.prepare('SELECT * FROM gi_transaction_ledger ORDER BY id DESC LIMIT 50').all();
    const agents = db.prepare('SELECT * FROM gi_operations_agents ORDER BY id DESC LIMIT 50').all();

    const authSummary = getAuthoritativeRevenueSummary();
    const localPending = (db.prepare("SELECT COALESCE(SUM(amount_etb), 0) as s FROM gi_transaction_ledger WHERE stage != 'collected' OR verified_payment = 0").get() as { s: number }).s;

    res.json({
      demand,
      supply,
      talent,
      ledger,
      agents,
      authoritativeLedger: authSummary,
      summary: {
        collectedRevenueEtb: authSummary.totals.confirmedPaymentsEtb,
        pendingRevenueEtb: localPending + authSummary.totals.pendingCommissionsEtb,
        demandSignalsCount: demand.length,
        talentProjectsCount: talent.length,
      },
    });
  });

  app.post('/api/global-intelligence/supply/:id/approve-import', (req, res) => {
    const id = Number(req.params.id);
    db.prepare("UPDATE gi_supply_offers SET import_approved = 1, availability = 'imported_verified' WHERE id = ?").run(id);
    res.json({ offer: db.prepare('SELECT * FROM gi_supply_offers WHERE id = ?').get(id) });
  });

  app.post('/api/global-intelligence/ledger/reconcile', (req, res) => {
    const b = req.body || {};
    const stream = String(b.revenueStream || 'Featured Listing');
    const amount = Number(b.amountEtb || 0);
    const paymentReference = String(b.paymentReference || '').trim();
    const paymentGateway = String(b.paymentGateway || 'Telebirr').trim();
    if (paymentReference.length < 5 || amount <= 0) {
      return res.status(400).json({ ok: false, error: 'Positive amount and paymentReference (>= 5 chars) are required to verify revenue.' });
    }
    const uid = `TX-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const result = confirmAuthoritativePayment({
      channelCode: stream.toLowerCase().includes('sub') ? 'E' : stream.toLowerCase().includes('lead') ? 'C' : 'D',
      sourceReference: `${uid} (${stream})`,
      amountEtb: amount,
      paymentGateway,
      paymentReference,
      verifiedBy: String(b.verifiedBy || 'admin'),
    });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    db.prepare(`
      INSERT INTO gi_transaction_ledger (tx_uid, revenue_stream, amount_etb, stage, verified_payment)
      VALUES (?, ?, ?, 'collected', 1)
    `).run(uid, stream, amount);
    res.json({ ok: true, ledger: db.prepare('SELECT * FROM gi_transaction_ledger ORDER BY id DESC').all() });
  });
}
