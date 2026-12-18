import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type FgdanDatabase = Database.Database;

export function resolveFgdanDbPath(): string {
  const configured = process.env.FGDAN_DB_PATH?.trim();
  if (configured) return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  return path.resolve(process.cwd(), 'findit-global-demand-acquisition/data/fgdan.db');
}

export function makeFgdanUid(prefix: string): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function createFgdanDb(customPath?: string): FgdanDatabase {
  const dbPath = customPath || resolveFgdanDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  conn.pragma('journal_mode = WAL');
  conn.pragma('foreign_keys = ON');
  initFgdanSchema(conn);
  return conn;
}

export function initFgdanSchema(db: FgdanDatabase): void {
  db.exec(`
    -- 1. Partner Network
    CREATE TABLE IF NOT EXISTS acquisition_partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      partner_uid TEXT NOT NULL UNIQUE,
      partner_type TEXT NOT NULL CHECK (partner_type IN ('affiliate_publisher','content_creator','influencer','blogger','community_promoter','business_referral')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      primary_channel TEXT NOT NULL DEFAULT 'whatsapp',
      ref_code TEXT NOT NULL UNIQUE,
      commission_split_pct REAL NOT NULL DEFAULT 75,
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending','approved','suspended')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. Autonomous Campaign Manager & Persistent Campaigns
    CREATE TABLE IF NOT EXISTS acquisition_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_uid TEXT NOT NULL UNIQUE,
      partner_id INTEGER NOT NULL REFERENCES acquisition_partners(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      channel TEXT NOT NULL,
      landing_page TEXT NOT NULL,
      attribution_window_days INTEGER NOT NULL DEFAULT 30,
      refund_hold_days INTEGER NOT NULL DEFAULT 7,
      ad_spend_limit_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('pending_approval','approved_active','paused','failed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. AI Content Distribution (Human Approval Gate Before Publishing)
    CREATE TABLE IF NOT EXISTS distribution_content_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_uid TEXT NOT NULL UNIQUE,
      campaign_id INTEGER REFERENCES acquisition_campaigns(id),
      content_type TEXT NOT NULL CHECK (content_type IN ('comparison_article','buying_guide','supplier_intro','category_page','social_post','newsletter','video_script')),
      title TEXT NOT NULL,
      body_text TEXT NOT NULL,
      authorized_channel TEXT NOT NULL DEFAULT 'telegram_official',
      human_approved INTEGER NOT NULL DEFAULT 0,
      approved_by TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_human_approval' CHECK (status IN ('pending_human_approval','approved_ready','published','rejected')),
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 4. Purchase Intent Discovery (Permitted Public Sources, Zero PII Scraping)
    CREATE TABLE IF NOT EXISTS purchase_intent_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      intent_uid TEXT NOT NULL UNIQUE,
      source_type TEXT NOT NULL CHECK (source_type IN ('buyer_request','public_procurement','permitted_forum','search_trend','authorized_lead_provider','findit_inquiry')),
      topic TEXT NOT NULL,
      region TEXT NOT NULL DEFAULT 'Ethiopia',
      evidence_note TEXT NOT NULL,
      commercial_permission TEXT NOT NULL,
      spam_free_verified INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. Fraud-Resistant Referral Tracking & Conversions
    CREATE TABLE IF NOT EXISTS referral_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      click_uid TEXT NOT NULL UNIQUE,
      partner_id INTEGER NOT NULL REFERENCES acquisition_partners(id),
      campaign_id INTEGER REFERENCES acquisition_campaigns(id),
      ref_code TEXT NOT NULL,
      referral_source TEXT NOT NULL DEFAULT 'direct',
      landing_page TEXT NOT NULL DEFAULT '/',
      ip_hash TEXT NOT NULL,
      is_unique INTEGER NOT NULL DEFAULT 1,
      fraud_blocked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS referral_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      inquiry_uid TEXT NOT NULL UNIQUE,
      partner_id INTEGER NOT NULL REFERENCES acquisition_partners(id),
      campaign_id INTEGER REFERENCES acquisition_campaigns(id),
      ref_code TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_contact_masked TEXT NOT NULL,
      contact_hash TEXT NOT NULL,
      qualified INTEGER NOT NULL DEFAULT 1,
      fraud_blocked INTEGER NOT NULL DEFAULT 0,
      fraud_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 6. Revenue Sharing, Commission Calculation & Reversals
    CREATE TABLE IF NOT EXISTS partner_conversions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversion_uid TEXT NOT NULL UNIQUE,
      partner_id INTEGER NOT NULL REFERENCES acquisition_partners(id),
      campaign_id INTEGER REFERENCES acquisition_campaigns(id),
      inquiry_id INTEGER REFERENCES referral_inquiries(id),
      order_reference TEXT NOT NULL UNIQUE,
      order_amount_etb REAL NOT NULL,
      commission_rate_pct REAL NOT NULL,
      partner_commission_etb REAL NOT NULL,
      findit_share_etb REAL NOT NULL,
      refund_window_ends_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification','verified_approved','paid','reversed_refunded')),
      verified_by TEXT NOT NULL DEFAULT '',
      reversal_reason TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 7. Autonomous Worker Jobs & Reports
    CREATE TABLE IF NOT EXISTS campaign_worker_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_uid TEXT NOT NULL UNIQUE,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      report_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
