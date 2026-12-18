import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type FgeeDatabase = Database.Database;

export function resolveFgeeDbPath(): string {
  const configured = process.env.FGEE_DB_PATH?.trim();
  if (configured) return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  return path.resolve(process.cwd(), 'findit-global-ai-economic-engine/data/fg_economic_engine.db');
}

export function makeFgeeUid(prefix: string): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function createFgeeDb(customPath?: string): FgeeDatabase {
  const dbPath = customPath || resolveFgeeDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  conn.pragma('journal_mode = WAL');
  conn.pragma('foreign_keys = ON');
  initFgeeSchema(conn);
  seedEnterprisePlans(conn);
  return conn;
}

export function initFgeeSchema(db: FgeeDatabase): void {
  db.exec(`
    -- 1. Global Demand Radar
    CREATE TABLE IF NOT EXISTS radar_discoveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discovery_uid TEXT NOT NULL UNIQUE,
      source_name TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK (source_type IN ('public_procurement','authorized_marketplace','public_trend','supplier_catalog','buyer_requirement','market_research','business_listing','approved_affiliate')),
      observed_at TEXT NOT NULL,
      signal_category TEXT NOT NULL CHECK (signal_category IN ('rising_demand','insufficient_supply','underserved_location','price_arbitrage','supplier_shortage','new_opportunity','repeated_problem')),
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      region_city TEXT NOT NULL DEFAULT 'Ethiopia / Global',
      evidence_summary TEXT NOT NULL,
      evidence_count INTEGER NOT NULL DEFAULT 1,
      confidence_score REAL NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
      commercial_permissions TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 2. AI Opportunity Factory & Pilot Plans
    CREATE TABLE IF NOT EXISTS opportunity_blueprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_uid TEXT NOT NULL UNIQUE,
      discovery_id INTEGER REFERENCES radar_discoveries(id),
      title TEXT NOT NULL,
      estimated_addressable_demand TEXT NOT NULL,
      evidence_potential_customers INTEGER NOT NULL DEFAULT 0,
      supplier_availability TEXT NOT NULL,
      competitive_pricing_band TEXT NOT NULL,
      logistics_feasibility TEXT NOT NULL,
      regulatory_requirements TEXT NOT NULL,
      expected_cost_etb REAL NOT NULL DEFAULT 0,
      potential_revenue_etb REAL NOT NULL DEFAULT 0,
      risk_factors TEXT NOT NULL,
      required_human_investment TEXT NOT NULL,
      evidence_quality_score REAL NOT NULL DEFAULT 0,
      feasibility_score REAL NOT NULL DEFAULT 0,
      profit_guarantee_disclaimer TEXT NOT NULL DEFAULT 'Estimates strictly grounded in observed signals; zero profit guarantees.',
      opportunity_brief TEXT NOT NULL,
      pilot_plan TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved_pilot','archived')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 3. Global Buyer & Seller Network
    CREATE TABLE IF NOT EXISTS network_entities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_uid TEXT NOT NULL UNIQUE,
      entity_type TEXT NOT NULL CHECK (entity_type IN ('business','individual','reseller','manufacturer','distributor')),
      company_name TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      categories_json TEXT NOT NULL DEFAULT '[]',
      verified_transactions_count INTEGER NOT NULL DEFAULT 0,
      repeat_relationships_count INTEGER NOT NULL DEFAULT 0,
      consent_directory_listed INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS network_offerings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offering_uid TEXT NOT NULL UNIQUE,
      entity_id INTEGER NOT NULL REFERENCES network_entities(id) ON DELETE CASCADE,
      offering_type TEXT NOT NULL CHECK (offering_type IN ('product','service')),
      title TEXT NOT NULL,
      unit_price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      moq INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS network_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      req_uid TEXT NOT NULL UNIQUE,
      buyer_entity_id INTEGER NOT NULL REFERENCES network_entities(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      target_budget REAL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 4. AI-to-AI Commerce (Keys, Webhooks, Human Approval Gate & Audit Logs)
    CREATE TABLE IF NOT EXISTS ai2ai_clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_uid TEXT NOT NULL UNIQUE,
      organization_name TEXT NOT NULL,
      api_key_hash TEXT NOT NULL,
      scopes_json TEXT NOT NULL,
      rate_limit_per_min INTEGER NOT NULL DEFAULT 30,
      webhook_url TEXT NOT NULL DEFAULT '',
      webhook_secret TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai2ai_commitments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commitment_uid TEXT NOT NULL UNIQUE,
      client_id INTEGER NOT NULL REFERENCES ai2ai_clients(id),
      commitment_type TEXT NOT NULL CHECK (commitment_type IN ('binding_offer','contract','payment_release')),
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'awaiting_human_approval' CHECK (status IN ('awaiting_human_approval','human_approved','rejected')),
      approved_by_human TEXT NOT NULL DEFAULT '',
      approved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai2ai_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      client_uid TEXT NOT NULL,
      action TEXT NOT NULL,
      scope_used TEXT NOT NULL,
      outcome TEXT NOT NULL,
      webhook_signature TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 5. Global Opportunity Distribution
    CREATE TABLE IF NOT EXISTS distribution_promoters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      promoter_uid TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      approved INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS distribution_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_uid TEXT NOT NULL UNIQUE,
      offer_type TEXT NOT NULL CHECK (offer_type IN ('product_offer','supplier_opportunity','business_service','digital_product','verified_research')),
      title TEXT NOT NULL,
      reward_etb REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS distribution_attributions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attr_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL REFERENCES distribution_promoters(id),
      offer_id INTEGER NOT NULL REFERENCES distribution_offers(id),
      event_type TEXT NOT NULL CHECK (event_type IN ('click','lead','verified_conversion')),
      ip_hash TEXT NOT NULL DEFAULT '',
      contact_hash TEXT NOT NULL DEFAULT '',
      fraud_blocked INTEGER NOT NULL DEFAULT 0,
      fraud_reason TEXT NOT NULL DEFAULT '',
      commission_etb REAL NOT NULL DEFAULT 0,
      payout_eligible INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 6. Commercial Intelligence Graph (Confidential Company Quotations Protected)
    CREATE TABLE IF NOT EXISTS graph_nodes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      node_uid TEXT NOT NULL UNIQUE,
      node_type TEXT NOT NULL CHECK (node_type IN ('Buyer','Demand','Product','Supplier','Quotation','Deal','Order','Delivery','Transaction','Performance')),
      owner_company_id INTEGER,
      confidential INTEGER NOT NULL DEFAULT 0,
      label TEXT NOT NULL,
      properties_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS graph_edges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      edge_uid TEXT NOT NULL UNIQUE,
      from_node_id INTEGER NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
      to_node_id INTEGER NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
      relation TEXT NOT NULL,
      provenance TEXT NOT NULL,
      outcome_score REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 7. Enterprise Commercial Intelligence Plans & Usage
    CREATE TABLE IF NOT EXISTS enterprise_plans (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      monthly_price_usd REAL NOT NULL,
      monthly_query_limit INTEGER NOT NULL,
      tools_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enterprise_subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sub_uid TEXT NOT NULL UNIQUE,
      entity_id INTEGER NOT NULL REFERENCES network_entities(id),
      plan_slug TEXT NOT NULL REFERENCES enterprise_plans(slug),
      queries_used INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 8. Autonomous Operations Queue
    CREATE TABLE IF NOT EXISTS autonomous_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_uid TEXT NOT NULL UNIQUE,
      job_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','paused_quota')),
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export function seedEnterprisePlans(db: FgeeDatabase): void {
  const ins = db.prepare(
    `INSERT OR IGNORE INTO enterprise_plans (slug, name, monthly_price_usd, monthly_query_limit, tools_json)
     VALUES (?, ?, ?, ?, ?)`
  );
  ins.run('free_explorer', 'Free Explorer', 0, 25, JSON.stringify(['supplier_discovery', 'market_opportunity_preview']));
  ins.run('growth_intel', 'Growth Intel', 49, 500, JSON.stringify(['supplier_discovery', 'price_intelligence', 'lead_management', 'procurement_analysis']));
  ins.run(
    'enterprise_api',
    'Enterprise Procurement & API',
    249,
    10000,
    JSON.stringify(['supplier_discovery', 'procurement_analysis', 'price_intelligence', 'supplier_performance', 'repeated_purchasing', 'authorized_api_access'])
  );
}
