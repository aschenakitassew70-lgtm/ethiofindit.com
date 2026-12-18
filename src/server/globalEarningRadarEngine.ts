import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import type { Express } from 'express';
import { openSafeDatabase } from './safeSqlite.ts';

const dbDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}
const dbPath = path.resolve(dbDir, 'earning_radar.db');
const radarDb = openSafeDatabase(dbPath);

export function initEarningRadarDb(): void {
  radarDb.exec(`
    CREATE TABLE IF NOT EXISTS global_earning_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_uid TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      platform_name TEXT NOT NULL,
      official_url TEXT NOT NULL,
      opportunity_type TEXT NOT NULL, /* remote_work | creator_campaign | ai_data_task | affiliate_program | digital_service */
      eligible_countries TEXT NOT NULL, /* JSON array or comma separated, e.g. ["Ethiopia", "Global"] */
      ethiopia_eligible INTEGER NOT NULL DEFAULT 1,
      required_skills TEXT NOT NULL,
      application_requirements TEXT NOT NULL,
      payment_method TEXT NOT NULL, /* Wire, PayPal, Payoneer, Crypto (flagged), Telebirr */
      min_withdrawal_usd REAL NOT NULL DEFAULT 10.0,
      platform_fee_pct REAL NOT NULL DEFAULT 0.0,
      task_availability TEXT NOT NULL DEFAULT 'open',
      deadline TEXT,
      verification_status TEXT NOT NULL DEFAULT 'verified', /* verified | unverified | flagged */
      flag_reason TEXT,
      source_ref TEXT NOT NULL,
      last_checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS earning_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      app_uid TEXT UNIQUE NOT NULL,
      opportunity_id INTEGER NOT NULL,
      proposal_text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft_pending_review', /* draft_pending_review | submitted | accepted | work_in_progress | approved | paid */
      earnings_pending_usd REAL NOT NULL DEFAULT 0.0,
      money_received_usd REAL NOT NULL DEFAULT 0.0,
      net_earnings_usd REAL NOT NULL DEFAULT 0.0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY(opportunity_id) REFERENCES global_earning_opportunities(id)
    );
  `);

  // Seed sample verified opportunities with Ethiopia eligibility
  const count = (radarDb.prepare('SELECT COUNT(*) as c FROM global_earning_opportunities').get() as { c: number }).c;
  if (count === 0) {
    const insert = radarDb.prepare(`
      INSERT INTO global_earning_opportunities (
        opportunity_uid, title, platform_name, official_url, opportunity_type, eligible_countries,
        ethiopia_eligible, required_skills, application_requirements, payment_method, min_withdrawal_usd,
        platform_fee_pct, task_availability, deadline, verification_status, source_ref
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insert.run(
      'OPP-001',
      'AI Multilingual Transcription & Data Annotation (English & Amharic)',
      'Scale AI / Remotasks',
      'https://scale.com/remotasks',
      'ai_data_task',
      JSON.stringify(['Ethiopia', 'Kenya', 'Global']),
      1,
      'Amharic & English fluency, data labeling, attention to detail',
      'ID verification & short baseline assessment',
      'Payoneer / Direct Wire',
      20.0,
      0.0,
      'continuous',
      '2026-12-31',
      'verified',
      'Official Scale AI Global Partner Feed'
    );

    insert.run(
      'OPP-002',
      'Full-Stack Architecture & E-Commerce Integration Task',
      'Upwork Enterprise',
      'https://www.upwork.com',
      'remote_work',
      JSON.stringify(['Ethiopia', 'Global']),
      1,
      'TypeScript, React, Node.js, SQLite, API design',
      'Portfolio submission & proposal pitch',
      'Upwork Direct / Wire',
      50.0,
      10.0,
      'urgent',
      '2026-12-25',
      'verified',
      'Upwork Authorized Enterprise API'
    );

    insert.run(
      'OPP-003',
      'Ethiopian Artisan Coffee & Export Affiliate Program',
      'FINDIT Global Export Hub',
      'https://findit.et/wholesale',
      'affiliate_program',
      JSON.stringify(['Ethiopia', 'Global']),
      1,
      'Social media distribution, content creation, community promotion',
      'Partner registration & unique ref code generation',
      'Telebirr / Local Bank / Wire',
      10.0,
      0.0,
      'active',
      '2027-06-30',
      'verified',
      'FINDIT Internal Direct Affiliate Channel'
    );
  }
}

export function registerEarningRadarRoutes(app: Express): void {
  initEarningRadarDb();

  app.get('/api/earning-radar/opportunities', (req, res) => {
    const ethiopiaOnly = req.query.ethiopiaOnly === 'true';
    const query = ethiopiaOnly
      ? 'SELECT * FROM global_earning_opportunities WHERE ethiopia_eligible = 1 ORDER BY id DESC'
      : 'SELECT * FROM global_earning_opportunities ORDER BY id DESC';
    res.json({ opportunities: radarDb.prepare(query).all() });
  });

  app.post('/api/earning-radar/opportunities', (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const platform = String(b.platformName || '').trim();
    if (!title || !platform) {
      res.status(400).json({ error: 'title and platformName are required.' });
      return;
    }
    const uid = `OPP-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const ins = radarDb.prepare(`
      INSERT INTO global_earning_opportunities (
        opportunity_uid, title, platform_name, official_url, opportunity_type, eligible_countries,
        ethiopia_eligible, required_skills, application_requirements, payment_method, min_withdrawal_usd,
        platform_fee_pct, task_availability, deadline, verification_status, flag_reason, source_ref
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      uid,
      title,
      platform,
      String(b.officialUrl || 'https://example.com'),
      String(b.opportunityType || 'remote_work'),
      JSON.stringify(Array.isArray(b.eligibleCountries) ? b.eligibleCountries : ['Ethiopia', 'Global']),
      b.ethiopiaEligible !== false ? 1 : 0,
      String(b.requiredSkills || 'General Tech / Writing'),
      String(b.applicationRequirements || 'Standard application'),
      String(b.paymentMethod || 'Wire / Payoneer'),
      Number(b.minWithdrawalUsd || 10),
      Number(b.platformFeePct || 0),
      String(b.taskAvailability || 'open'),
      String(b.deadline || 'Ongoing'),
      String(b.verificationStatus || 'verified'),
      String(b.flagReason || ''),
      String(b.sourceRef || 'Manual Owner Discovery')
    );
    res.status(201).json({ opportunity: radarDb.prepare('SELECT * FROM global_earning_opportunities WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.get('/api/earning-radar/applications', (_req, res) => {
    const apps = radarDb.prepare(`
      SELECT a.*, o.title as opportunity_title, o.platform_name, o.official_url
      FROM earning_applications a
      JOIN global_earning_opportunities o ON o.id = a.opportunity_id
      ORDER BY a.id DESC
    `).all();
    res.json({ applications: apps });
  });

  app.post('/api/earning-radar/applications', (req, res) => {
    const b = req.body || {};
    const opportunityId = Number(b.opportunityId);
    const proposalText = String(b.proposalText || '').trim();
    if (!opportunityId || !proposalText) {
      res.status(400).json({ error: 'opportunityId and proposalText are required.' });
      return;
    }
    const uid = `APP-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const ins = radarDb.prepare(`
      INSERT INTO earning_applications (app_uid, opportunity_id, proposal_text, status)
      VALUES (?, ?, ?, 'draft_pending_review')
    `).run(uid, opportunityId, proposalText);
    res.status(201).json({ application: radarDb.prepare('SELECT * FROM earning_applications WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/earning-radar/applications/:id/review', (req, res) => {
    const id = Number(req.params.id);
    const decision = String(req.body?.decision || 'submit'); // submit | accept | approve | pay
    let newStatus = 'submitted';
    if (decision === 'accept') newStatus = 'accepted';
    if (decision === 'work') newStatus = 'work_in_progress';
    if (decision === 'approve') newStatus = 'approved';
    if (decision === 'pay') newStatus = 'paid';

    radarDb.prepare('UPDATE earning_applications SET status = ? WHERE id = ?').run(newStatus, id);
    res.json({ application: radarDb.prepare('SELECT * FROM earning_applications WHERE id = ?').get(id) });
  });
}
