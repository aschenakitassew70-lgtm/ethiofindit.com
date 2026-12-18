import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openSafeDatabase } from '../../src/server/safeSqlite.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const OMNIVERSE_DB_PATH = path.join(DATA_DIR, 'findit_omniverse.db');
export const LEGACY_MARKETPLACE_DB_PATH = path.join(DATA_DIR, 'findit_ethio.db');

export const omniverseDb = openSafeDatabase(OMNIVERSE_DB_PATH, {
  foreignKeys: true,
  busyTimeoutMs: 5000,
});

/**
 * Opens the existing FINDIT ETHIO marketplace database in strict READ-ONLY mode.
 * Guarantees Omniverse never alters, migrates, or deletes any existing marketplace data.
 */
export function openReadOnlyMarketplaceDb(): Database.Database | null {
  if (!fs.existsSync(LEGACY_MARKETPLACE_DB_PATH)) return null;
  try {
    return new Database(LEGACY_MARKETPLACE_DB_PATH, { readonly: true, fileMustExist: true });
  } catch {
    return null;
  }
}

export type OmniverseAgentKey =
  | 'product_discovery_agent'
  | 'supplier_research_agent'
  | 'seller_acquisition_agent'
  | 'email_preparation_agent'
  | 'listing_preparation_agent'
  | 'seo_research_agent'
  | 'buyer_matching_agent'
  | 'revenue_intelligence_agent'
  | 'business_analytics_agent'
  | 'chief_ai_operations_manager';

export const OMNIVERSE_AGENT_CATALOG: Array<{
  agent_key: OmniverseAgentKey;
  display_name: string;
  department: string;
  permission_tier: 'research' | 'draft' | 'revenue_guarded' | 'orchestrator';
  description: string;
  schedule_minutes: number;
}> = [
  {
    agent_key: 'product_discovery_agent',
    display_name: 'Product Discovery Agent',
    department: 'Global Discovery Lab',
    permission_tier: 'research',
    description: 'Discovers real products from permitted public sources, captures prices, specs, URLs, freshness, and detects duplicates.',
    schedule_minutes: 15,
  },
  {
    agent_key: 'supplier_research_agent',
    display_name: 'Supplier Research Agent',
    department: 'Global Supplier Network',
    permission_tier: 'research',
    description: 'Identifies verified manufacturers, wholesalers, and distributors with publicly published contact channels.',
    schedule_minutes: 60,
  },
  {
    agent_key: 'seller_acquisition_agent',
    display_name: 'Seller Acquisition Agent',
    department: 'Business Development',
    permission_tier: 'draft',
    description: 'Classifies commercial prospects and manages the DISCOVERED -> ACTIVE SELLER pipeline.',
    schedule_minutes: 60,
  },
  {
    agent_key: 'email_preparation_agent',
    display_name: 'Email Preparation Agent',
    department: 'Email Operations',
    permission_tier: 'revenue_guarded',
    description: 'Prepares personalized business invitations, enforces unsubscribe/suppression rules, and awaits Admin approval before Gmail send.',
    schedule_minutes: 120,
  },
  {
    agent_key: 'listing_preparation_agent',
    display_name: 'Listing Preparation Agent',
    department: 'Listing Production',
    permission_tier: 'draft',
    description: 'Cleans product specs, writes English + Amharic copy, builds SEO metadata, and stages unverified items for review.',
    schedule_minutes: 30,
  },
  {
    agent_key: 'seo_research_agent',
    display_name: 'SEO Research Agent',
    department: 'SEO Operations',
    permission_tier: 'research',
    description: 'Researches real search demand gaps, validates structured data, and proposes non-spam indexable pages.',
    schedule_minutes: 360,
  },
  {
    agent_key: 'buyer_matching_agent',
    display_name: 'Buyer Matching Agent',
    department: 'Customer Sales',
    permission_tier: 'draft',
    description: 'Matches real buyer inquiries against live verified inventory and prepares follow-up recommendations.',
    schedule_minutes: 15,
  },
  {
    agent_key: 'revenue_intelligence_agent',
    display_name: 'Revenue Intelligence Agent',
    department: 'Revenue Center',
    permission_tier: 'revenue_guarded',
    description: 'Tracks featured placements, referrals, lead matching, and separates collected vs projected revenue with owner approval gates.',
    schedule_minutes: 60,
  },
  {
    agent_key: 'business_analytics_agent',
    display_name: 'Business Analytics Agent',
    department: 'Market Intelligence',
    permission_tier: 'research',
    description: 'Computes real funnel conversion rates, unmet demand queries, AI token/cost tracking, and daily executive reports.',
    schedule_minutes: 60,
  },
  {
    agent_key: 'chief_ai_operations_manager',
    display_name: 'Chief AI Operations Manager',
    department: 'Central Operations',
    permission_tier: 'orchestrator',
    description: 'Coordinates all 9 specialist agents, verifies actual DB outcomes, recovers failed checkpoints, and enforces budget & safety caps.',
    schedule_minutes: 15,
  },
];

let omniverseSchemaReady = false;

export function initOmniverseDatabase(): void {
  if (omniverseSchemaReady) return;

  omniverseDb.exec(`
    CREATE TABLE IF NOT EXISTS omniverse_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_agents (
      agent_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      department TEXT NOT NULL,
      permission_tier TEXT NOT NULL,
      description TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'idle',
      schedule_minutes INTEGER NOT NULL DEFAULT 60,
      last_run_at TEXT DEFAULT NULL,
      next_run_at TEXT DEFAULT NULL,
      last_success_at TEXT DEFAULT NULL,
      last_error TEXT DEFAULT NULL,
      total_runs INTEGER NOT NULL DEFAULT 0,
      successful_runs INTEGER NOT NULL DEFAULT 0,
      failed_runs INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_uid TEXT NOT NULL UNIQUE,
      dedupe_key TEXT DEFAULT NULL,
      agent_key TEXT NOT NULL,
      task_type TEXT NOT NULL,
      title TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'queued',
      payload_json TEXT NOT NULL DEFAULT '{}',
      checkpoint_json TEXT NOT NULL DEFAULT '{}',
      result_json TEXT NOT NULL DEFAULT '{}',
      error_message TEXT DEFAULT NULL,
      retry_count INTEGER NOT NULL DEFAULT 0,
      max_retries INTEGER NOT NULL DEFAULT 3,
      requires_approval INTEGER NOT NULL DEFAULT 0,
      approval_status TEXT NOT NULL DEFAULT 'not_required',
      approved_by TEXT DEFAULT NULL,
      scheduled_for TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_omniverse_tasks_dedupe_active
      ON omniverse_tasks(dedupe_key)
      WHERE dedupe_key IS NOT NULL AND status IN ('queued', 'running', 'retry_wait', 'awaiting_approval');

    CREATE TABLE IF NOT EXISTS omniverse_dead_letter_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_uid TEXT NOT NULL,
      agent_key TEXT NOT NULL,
      task_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      checkpoint_json TEXT NOT NULL DEFAULT '{}',
      error_message TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      resolved INTEGER NOT NULL DEFAULT 0,
      resolved_notes TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_workers (
      worker_id TEXT PRIMARY KEY,
      hostname TEXT NOT NULL,
      pid INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'stopped',
      current_task_uid TEXT DEFAULT NULL,
      processed_count INTEGER NOT NULL DEFAULT 0,
      recovered_count INTEGER NOT NULL DEFAULT 0,
      failed_count INTEGER NOT NULL DEFAULT 0,
      last_heartbeat_at TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_uid TEXT NOT NULL UNIQUE,
      canonical_hash TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      brand TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT '',
      category_slug TEXT NOT NULL DEFAULT 'general',
      listed_price REAL DEFAULT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      estimated_price_etb REAL DEFAULT NULL,
      cost_known REAL DEFAULT NULL,
      potential_margin_etb REAL DEFAULT NULL,
      condition TEXT NOT NULL DEFAULT 'new',
      specs_json TEXT NOT NULL DEFAULT '[]',
      seo_title TEXT NOT NULL DEFAULT '',
      seo_keywords TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      description_am TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      seller_info TEXT NOT NULL DEFAULT '',
      availability_status TEXT NOT NULL DEFAULT 'unverified',
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      approved_by TEXT DEFAULT NULL,
      last_checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_uid TEXT NOT NULL UNIQUE,
      canonical_hash TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      city TEXT NOT NULL DEFAULT '',
      specialization TEXT NOT NULL DEFAULT '',
      public_email TEXT NOT NULL DEFAULT '',
      public_phone TEXT NOT NULL DEFAULT '',
      website_url TEXT NOT NULL DEFAULT '',
      contact_source TEXT NOT NULL DEFAULT '',
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      partnership_status TEXT NOT NULL DEFAULT 'discovered',
      reliability_score REAL NOT NULL DEFAULT 0,
      price_history_json TEXT NOT NULL DEFAULT '[]',
      communication_history_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_prospects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prospect_uid TEXT NOT NULL UNIQUE,
      canonical_hash TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      industry TEXT NOT NULL DEFAULT '',
      product_category TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      city TEXT NOT NULL DEFAULT '',
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      website_url TEXT NOT NULL DEFAULT '',
      contact_source TEXT NOT NULL DEFAULT '',
      relevance_score INTEGER NOT NULL DEFAULT 50,
      pipeline_stage TEXT NOT NULL DEFAULT 'DISCOVERED',
      last_contacted_at TEXT DEFAULT NULL,
      reply_classification TEXT DEFAULT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_uid TEXT NOT NULL UNIQUE,
      prospect_id INTEGER DEFAULT NULL,
      recipient_email TEXT NOT NULL,
      recipient_name TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      body_text TEXT NOT NULL,
      unsubscribe_token TEXT NOT NULL UNIQUE,
      channel TEXT NOT NULL DEFAULT 'gmail_oauth',
      status TEXT NOT NULL DEFAULT 'awaiting_approval',
      approved_by TEXT DEFAULT NULL,
      approved_at TEXT DEFAULT NULL,
      sent_at TEXT DEFAULT NULL,
      provider_message_id TEXT DEFAULT NULL,
      bounce_reason TEXT DEFAULT NULL,
      reply_status TEXT DEFAULT NULL,
      follow_up_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (prospect_id) REFERENCES omniverse_prospects(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS omniverse_suppression_list (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      reason TEXT NOT NULL DEFAULT 'unsubscribed',
      source_token TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_uid TEXT NOT NULL UNIQUE,
      source_channel TEXT NOT NULL DEFAULT 'marketplace_inquiry',
      buyer_name TEXT NOT NULL DEFAULT '',
      buyer_contact TEXT NOT NULL DEFAULT '',
      query_or_need TEXT NOT NULL,
      matched_product_id INTEGER DEFAULT NULL,
      matched_product_title TEXT NOT NULL DEFAULT '',
      matched_seller_name TEXT NOT NULL DEFAULT '',
      match_confidence REAL NOT NULL DEFAULT 0,
      recommendation_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      follow_up_status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_revenue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      revenue_uid TEXT NOT NULL UNIQUE,
      stream_type TEXT NOT NULL,
      title TEXT NOT NULL,
      counterparty_name TEXT NOT NULL DEFAULT '',
      amount_etb REAL NOT NULL DEFAULT 0,
      revenue_classification TEXT NOT NULL DEFAULT 'projected',
      approval_status TEXT NOT NULL DEFAULT 'pending_owner_approval',
      payment_channel TEXT NOT NULL DEFAULT 'manual_verification',
      payment_reference TEXT NOT NULL DEFAULT '',
      approved_by TEXT DEFAULT NULL,
      collected_at TEXT DEFAULT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_analytics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      metric_date TEXT NOT NULL,
      metric_key TEXT NOT NULL,
      metric_value REAL NOT NULL DEFAULT 0,
      dimensions_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(metric_date, metric_key)
    );

    CREATE TABLE IF NOT EXISTS omniverse_ai_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      agent_key TEXT NOT NULL,
      task_uid TEXT DEFAULT NULL,
      input_tokens INTEGER NOT NULL DEFAULT 0,
      output_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ok',
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_seo_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      keyword_slug TEXT NOT NULL UNIQUE,
      search_query TEXT NOT NULL,
      demand_count INTEGER NOT NULL DEFAULT 1,
      target_city TEXT NOT NULL DEFAULT 'Ethiopia',
      recommended_title_en TEXT NOT NULL,
      recommended_title_am TEXT NOT NULL DEFAULT '',
      content_outline TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'proposed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS omniverse_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const insertSetting = omniverseDb.prepare(
    `INSERT OR IGNORE INTO omniverse_settings (key, value) VALUES (?, ?)`
  );
  const defaultSettings: Array<[string, string]> = [
    ['factory_state', 'running'],
    ['emergency_stop', '0'],
    ['ai_daily_budget_usd', '0'],
    ['ai_monthly_budget_usd', '0'],
    ['email_daily_send_limit', '15'],
    ['scout_interval_minutes', '15'],
    ['max_concurrent_workers', '2'],
    ['auto_grounded_discovery', '1'],
    ['auto_prepare_campaigns', '1'],
    ['auto_stage_revenue_proposals', '1'],
    ['auto_send_approved_emails', '0'],
    ['last_reconciliation_at', ''],
    ['quota_pause_reason', ''],
  ];
  for (const [k, v] of defaultSettings) {
    insertSetting.run(k, v);
  }

  const upsertAgent = omniverseDb.prepare(`
    INSERT OR IGNORE INTO omniverse_agents
      (agent_key, display_name, department, permission_tier, description, schedule_minutes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const agent of OMNIVERSE_AGENT_CATALOG) {
    upsertAgent.run(
      agent.agent_key,
      agent.display_name,
      agent.department,
      agent.permission_tier,
      agent.description,
      agent.schedule_minutes
    );
  }

  omniverseSchemaReady = true;
}

export function getOmniverseSetting(key: string, fallback = ''): string {
  initOmniverseDatabase();
  const row = omniverseDb.prepare('SELECT value FROM omniverse_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setOmniverseSetting(key: string, value: string): void {
  initOmniverseDatabase();
  omniverseDb
    .prepare(
      `INSERT INTO omniverse_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .run(key, value);
}

export function computeCanonicalHash(...parts: Array<string | number | null | undefined>): string {
  const normalized = parts
    .map((p) => String(p ?? '').trim().toLowerCase().replace(/\s+/g, ' '))
    .join('|');
  return crypto.createHash('sha256').update(normalized).digest('hex');
}

export function logOmniverseAudit(params: {
  actor: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}): void {
  initOmniverseDatabase();
  omniverseDb
    .prepare(
      `INSERT INTO omniverse_audit_logs (actor, actor_role, action, entity_type, entity_id, details_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.actor,
      params.actorRole,
      params.action,
      params.entityType,
      params.entityId,
      JSON.stringify(params.details || {})
    );
}
