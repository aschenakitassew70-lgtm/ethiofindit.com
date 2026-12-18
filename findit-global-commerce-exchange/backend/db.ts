import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type FgcxDatabase = Database.Database;

export function resolveFgcxDbPath(): string {
  const configured = process.env.FGCX_DB_PATH?.trim();
  if (configured) {
    return path.isAbsolute(configured) ? configured : path.resolve(process.cwd(), configured);
  }
  return path.resolve(process.cwd(), 'findit-global-commerce-exchange/data/fgcx.db');
}

export function createFgcxDb(customPath?: string): FgcxDatabase {
  const dbPath = customPath || resolveFgcxDbPath();
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const conn = new Database(dbPath);
  conn.pragma('journal_mode = WAL');
  conn.pragma('foreign_keys = ON');
  initFgcxSchema(conn);
  return conn;
}

export function makeUid(prefix: string): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export function initFgcxSchema(db: FgcxDatabase): void {
  db.exec(`
    -- 1. buyer_accounts
    CREATE TABLE IF NOT EXISTS buyer_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      account_type TEXT NOT NULL DEFAULT 'business' CHECK (account_type IN ('individual','business','enterprise')),
      organization_name TEXT NOT NULL DEFAULT '',
      contact_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      preferred_language TEXT NOT NULL DEFAULT 'en',
      preferred_currency TEXT NOT NULL DEFAULT 'ETB',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 2. buyer_requests
    CREATE TABLE IF NOT EXISTS buyer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_ref TEXT NOT NULL UNIQUE,
      buyer_account_id INTEGER NOT NULL REFERENCES buyer_accounts(id),
      language TEXT NOT NULL DEFAULT 'en',
      natural_language_prompt TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Commercial Coffee & Agro-Processing Equipment',
      quantity INTEGER NOT NULL DEFAULT 1,
      budget_amount REAL,
      budget_currency TEXT NOT NULL DEFAULT 'ETB',
      destination_country TEXT NOT NULL DEFAULT 'Ethiopia',
      destination_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      delivery_requirements TEXT NOT NULL DEFAULT '',
      quality_requirements TEXT NOT NULL DEFAULT '',
      warranty_requirements TEXT NOT NULL DEFAULT '',
      installation_service_requirements TEXT NOT NULL DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      voice_transcript TEXT NOT NULL DEFAULT '',
      missing_fields_json TEXT NOT NULL DEFAULT '[]',
      clarification_status TEXT NOT NULL DEFAULT 'needs_clarification' CHECK (clarification_status IN ('needs_clarification','validated')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','matching','rfq_sent','in_deal','ordered','completed','cancelled')),
      consent_granted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 3. request_specifications
    CREATE TABLE IF NOT EXISTS request_specifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      buyer_request_id INTEGER NOT NULL REFERENCES buyer_requests(id) ON DELETE CASCADE,
      version INTEGER NOT NULL DEFAULT 1,
      product_name TEXT NOT NULL,
      structured_specs_json TEXT NOT NULL DEFAULT '{}',
      compliance_standards TEXT NOT NULL DEFAULT '',
      target_unit_price REAL,
      target_currency TEXT NOT NULL DEFAULT 'ETB',
      validated_by TEXT NOT NULL DEFAULT 'system',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 4. suppliers
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      legal_name TEXT NOT NULL,
      trade_name TEXT NOT NULL DEFAULT '',
      supplier_type TEXT NOT NULL DEFAULT 'manufacturer' CHECK (supplier_type IN ('manufacturer','wholesaler','distributor','reseller','service_provider')),
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      primary_category TEXT NOT NULL DEFAULT 'Commercial Coffee & Agro-Processing Equipment',
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      website TEXT NOT NULL DEFAULT '',
      source_connector TEXT NOT NULL DEFAULT 'direct_registry',
      verification_level INTEGER NOT NULL DEFAULT 0 CHECK (verification_level BETWEEN 0 AND 5),
      fulfillment_success_rate REAL NOT NULL DEFAULT 0,
      completed_orders_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 5. supplier_verifications
    CREATE TABLE IF NOT EXISTS supplier_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      target_level INTEGER NOT NULL CHECK (target_level BETWEEN 0 AND 5),
      verified_by TEXT NOT NULL,
      verified_at TEXT NOT NULL DEFAULT (datetime('now')),
      evidence_summary TEXT NOT NULL,
      evidence_reference TEXT NOT NULL DEFAULT '',
      challenge_status TEXT NOT NULL DEFAULT 'none' CHECK (challenge_status IN ('none','challenged','resolved')),
      challenge_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 6. supplier_products
    CREATE TABLE IF NOT EXISTS supplier_products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      sku TEXT NOT NULL,
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '{}',
      unit_price REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      moq INTEGER NOT NULL DEFAULT 1,
      origin_country TEXT NOT NULL DEFAULT 'Ethiopia',
      lead_time_days INTEGER NOT NULL DEFAULT 14,
      warranty_months INTEGER NOT NULL DEFAULT 12,
      installation_included INTEGER NOT NULL DEFAULT 0,
      source_id TEXT NOT NULL DEFAULT 'direct_registry',
      attribution_text TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 7. supplier_inventory_snapshots
    CREATE TABLE IF NOT EXISTS supplier_inventory_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      supplier_product_id INTEGER NOT NULL REFERENCES supplier_products(id) ON DELETE CASCADE,
      available_qty INTEGER NOT NULL DEFAULT 0,
      warehouse_city TEXT NOT NULL DEFAULT '',
      freshness_verified_at TEXT NOT NULL DEFAULT (datetime('now')),
      evidence_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 8. supplier_offers
    CREATE TABLE IF NOT EXISTS supplier_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      buyer_request_id INTEGER NOT NULL REFERENCES buyer_requests(id) ON DELETE CASCADE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      supplier_product_id INTEGER REFERENCES supplier_products(id),
      product_match_score REAL NOT NULL,
      supplier_trust_score REAL NOT NULL,
      estimated_landed_cost REAL NOT NULL,
      landed_cost_currency TEXT NOT NULL DEFAULT 'ETB',
      shipping_tax_status TEXT NOT NULL DEFAULT 'estimated' CHECK (shipping_tax_status IN ('verified','estimated','unknown')),
      delivery_feasibility REAL NOT NULL,
      offer_completeness REAL NOT NULL,
      overall_match_score REAL NOT NULL,
      reasons_json TEXT NOT NULL DEFAULT '[]',
      fx_source_timestamp TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 9. quotation_requests (RFQs)
    CREATE TABLE IF NOT EXISTS quotation_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rfq_ref TEXT NOT NULL UNIQUE,
      buyer_request_id INTEGER NOT NULL REFERENCES buyer_requests(id) ON DELETE CASCADE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      invited_by TEXT NOT NULL DEFAULT 'rfq_manager',
      due_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent','responded','declined','expired')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 10. quotations
    CREATE TABLE IF NOT EXISTS quotations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_ref TEXT NOT NULL UNIQUE,
      rfq_id INTEGER NOT NULL REFERENCES quotation_requests(id) ON DELETE CASCADE,
      buyer_request_id INTEGER NOT NULL REFERENCES buyer_requests(id) ON DELETE CASCADE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      version INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      shipping_cost REAL,
      taxes_duties REAL,
      shipping_tax_label TEXT NOT NULL DEFAULT 'estimated' CHECK (shipping_tax_label IN ('verified','estimated','unknown')),
      total_quoted REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      lead_time_days INTEGER NOT NULL DEFAULT 14,
      warranty_terms TEXT NOT NULL DEFAULT '',
      incoterms TEXT NOT NULL DEFAULT 'EXW',
      payment_terms TEXT NOT NULL DEFAULT 'Bank Transfer / Verified Milestone',
      valid_until TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','superseded','buyer_approved','seller_confirmed','rejected')),
      human_approved_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 11. deal_rooms
    CREATE TABLE IF NOT EXISTS deal_rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_ref TEXT NOT NULL UNIQUE,
      buyer_request_id INTEGER NOT NULL REFERENCES buyer_requests(id) ON DELETE CASCADE,
      buyer_account_id INTEGER NOT NULL REFERENCES buyer_accounts(id),
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      selected_quote_id INTEGER REFERENCES quotations(id),
      buyer_approved INTEGER NOT NULL DEFAULT 0,
      seller_confirmed INTEGER NOT NULL DEFAULT 0,
      agreed_terms_json TEXT NOT NULL DEFAULT '{}',
      milestone_status TEXT NOT NULL DEFAULT 'negotiating' CHECK (milestone_status IN ('negotiating','terms_agreed','contracted','in_fulfillment','completed','disputed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 12. deal_messages
    CREATE TABLE IF NOT EXISTS deal_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      deal_room_id INTEGER NOT NULL REFERENCES deal_rooms(id) ON DELETE CASCADE,
      sender_role TEXT NOT NULL CHECK (sender_role IN ('buyer','supplier','operator','ai_draft')),
      sender_name TEXT NOT NULL,
      body TEXT NOT NULL,
      attachment_url TEXT NOT NULL DEFAULT '',
      requires_human_approval INTEGER NOT NULL DEFAULT 0,
      human_approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 13. negotiations
    CREATE TABLE IF NOT EXISTS negotiations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      deal_room_id INTEGER NOT NULL REFERENCES deal_rooms(id) ON DELETE CASCADE,
      proposed_by TEXT NOT NULL,
      proposed_unit_price REAL NOT NULL,
      proposed_currency TEXT NOT NULL DEFAULT 'ETB',
      proposed_lead_days INTEGER NOT NULL DEFAULT 14,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed','accepted','countered','rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 14. contracts
    CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contract_ref TEXT NOT NULL UNIQUE,
      deal_room_id INTEGER NOT NULL REFERENCES deal_rooms(id) ON DELETE CASCADE,
      quote_id INTEGER NOT NULL REFERENCES quotations(id),
      contract_summary TEXT NOT NULL,
      buyer_signed_by TEXT NOT NULL DEFAULT '',
      supplier_signed_by TEXT NOT NULL DEFAULT '',
      operator_verified_by TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','terminated')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 15. orders
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT NOT NULL UNIQUE,
      deal_room_id INTEGER NOT NULL REFERENCES deal_rooms(id),
      contract_id INTEGER REFERENCES contracts(id),
      buyer_account_id INTEGER NOT NULL REFERENCES buyer_accounts(id),
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      total_amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      order_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (order_status IN ('confirmed','in_production','shipped','delivered','completed','cancelled')),
      payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','partial_verified','paid_verified','refunded')),
      commission_status TEXT NOT NULL DEFAULT 'pending' CHECK (commission_status IN ('pending','approved','invoiced','settled','waived')),
      refund_status TEXT NOT NULL DEFAULT 'none' CHECK (refund_status IN ('none','requested','refunded')),
      shipment_status TEXT NOT NULL DEFAULT 'pending_dispatch' CHECK (shipment_status IN ('pending_dispatch','in_transit','customs_clearance','delivered')),
      dispute_status TEXT NOT NULL DEFAULT 'none' CHECK (dispute_status IN ('none','open','resolved')),
      completion_evidence TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      deleted_at TEXT
    );

    -- 16. shipment_events
    CREATE TABLE IF NOT EXISTS shipment_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      location TEXT NOT NULL,
      milestone TEXT NOT NULL,
      carrier_reference TEXT NOT NULL DEFAULT '',
      evidence_note TEXT NOT NULL DEFAULT '',
      occurred_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 17. payment_records (NEVER stores card PAN/CVV; screenshot alone cannot verify)
    CREATE TABLE IF NOT EXISTS payment_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      payment_ref TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      provider TEXT NOT NULL CHECK (provider IN ('bank_wire','telebirr_merchant','chapa_verified','letter_of_credit','licensed_escrow_partner')),
      provider_transaction_id TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      evidence_type TEXT NOT NULL CHECK (evidence_type IN ('bank_settlement_advice','provider_webhook','cleared_statement','screenshot_only')),
      reconciliation_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (reconciliation_status IN ('pending_verification','verified_settled','rejected','refunded')),
      verified_by TEXT NOT NULL DEFAULT '',
      verified_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 18. commission_agreements
    CREATE TABLE IF NOT EXISTS commission_agreements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      agreement_ref TEXT NOT NULL UNIQUE,
      deal_room_id INTEGER REFERENCES deal_rooms(id),
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
      fee_type TEXT NOT NULL CHECK (fee_type IN ('deal_commission','supplier_subscription','featured_profile','qualified_lead','procurement_software','verified_research','affiliate_commission','api_enterprise')),
      rate_pct REAL NOT NULL DEFAULT 3.0,
      fixed_fee REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'ETB',
      accepted_by_human TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','superseded')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 19. revenue_records
    CREATE TABLE IF NOT EXISTS revenue_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      revenue_ref TEXT NOT NULL UNIQUE,
      source TEXT NOT NULL CHECK (source IN ('supplier_subscription','featured_profile','qualified_lead','deal_commission','procurement_software','verified_research','affiliate_commission','api_enterprise')),
      party_type TEXT NOT NULL CHECK (party_type IN ('buyer','supplier','enterprise')),
      party_id INTEGER NOT NULL,
      agreement_id INTEGER REFERENCES commission_agreements(id),
      order_id INTEGER REFERENCES orders(id),
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      stage TEXT NOT NULL CHECK (stage IN ('forecast','pending_commission','approved_commission','invoice_issued','payment_received','refunded')),
      due_date TEXT NOT NULL DEFAULT '',
      confirmation_reference TEXT NOT NULL DEFAULT '',
      payment_provider TEXT NOT NULL DEFAULT '',
      reversal_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 20. disputes
    CREATE TABLE IF NOT EXISTS disputes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dispute_ref TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      opened_by TEXT NOT NULL,
      reason TEXT NOT NULL,
      evidence_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','resolved','escalated')),
      resolution_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 21. reviews
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      buyer_account_id INTEGER NOT NULL REFERENCES buyer_accounts(id),
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      verified_transaction INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 22. agent_tasks
    CREATE TABLE IF NOT EXISTS agent_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_uid TEXT NOT NULL UNIQUE,
      agent_key TEXT NOT NULL,
      task_type TEXT NOT NULL,
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed','paused_quota','awaiting_human')),
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      requires_human_approval INTEGER NOT NULL DEFAULT 0,
      next_run_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_error TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 23. agent_execution_logs
    CREATE TABLE IF NOT EXISTS agent_execution_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      task_id INTEGER NOT NULL REFERENCES agent_tasks(id) ON DELETE CASCADE,
      agent_key TEXT NOT NULL,
      outcome TEXT NOT NULL CHECK (outcome IN ('started','succeeded','failed','blocked_human','paused_quota')),
      duration_ms INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 24. source_permissions
    CREATE TABLE IF NOT EXISTS source_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_id TEXT NOT NULL UNIQUE,
      source_name TEXT NOT NULL,
      source_type TEXT NOT NULL CHECK (source_type IN ('official_api','manufacturer_catalog','authorized_affiliate','wholesaler_feed','supplier_submitted','public_directory','open_procurement')),
      permission_basis TEXT NOT NULL,
      rate_limit_per_hour INTEGER NOT NULL DEFAULT 60,
      freshness_ttl_hours INTEGER NOT NULL DEFAULT 24,
      attribution_required TEXT NOT NULL,
      removal_procedure TEXT NOT NULL,
      allowed_url_pattern TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1,
      last_checked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 25. consent_records
    CREATE TABLE IF NOT EXISTS consent_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      subject_type TEXT NOT NULL CHECK (subject_type IN ('buyer','supplier','agent_client')),
      subject_id INTEGER NOT NULL,
      purpose TEXT NOT NULL,
      granted INTEGER NOT NULL DEFAULT 1,
      ip_hash TEXT NOT NULL DEFAULT '',
      recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 26. audit_events
    CREATE TABLE IF NOT EXISTS audit_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      uid TEXT NOT NULL UNIQUE,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 27. integration_connections (includes scoped API clients & webhooks)
    CREATE TABLE IF NOT EXISTS integration_connections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      connection_uid TEXT NOT NULL UNIQUE,
      partner_name TEXT NOT NULL,
      connection_type TEXT NOT NULL CHECK (connection_type IN ('ai_agent_api','payment_provider','fx_feed','supplier_api','delivery_carrier')),
      api_key_hash TEXT NOT NULL DEFAULT '',
      scopes_json TEXT NOT NULL DEFAULT '[]',
      rate_limit_per_min INTEGER NOT NULL DEFAULT 30,
      webhook_url TEXT NOT NULL DEFAULT '',
      health_status TEXT NOT NULL DEFAULT 'configured' CHECK (health_status IN ('configured','healthy','degraded','disabled')),
      last_heartbeat_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- 28. platform_configuration
    CREATE TABLE IF NOT EXISTS platform_configuration (
      config_key TEXT PRIMARY KEY,
      config_value TEXT NOT NULL,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_fgcx_requests_status ON buyer_requests(status, deleted_at);
    CREATE INDEX IF NOT EXISTS idx_fgcx_offers_req ON supplier_offers(buyer_request_id, overall_match_score DESC);
    CREATE INDEX IF NOT EXISTS idx_fgcx_tasks_queue ON agent_tasks(status, next_run_at);
    CREATE INDEX IF NOT EXISTS idx_fgcx_revenue_stage ON revenue_records(stage, currency);
    CREATE INDEX IF NOT EXISTS idx_fgcx_audit_created ON audit_events(created_at DESC);
  `);
}

export function seedFgcxConfiguration(db: FgcxDatabase): void {
  const defaults: Array<[string, string]> = [
    ['zero_budget_mode', 'true'],
    ['pilot_category', 'Commercial Coffee & Agro-Processing Equipment'],
    ['daily_ai_quota_limit', String(Number(process.env.FGCX_DAILY_AI_QUOTA || 250))],
    ['daily_ai_quota_used', '0'],
    ['daily_ai_quota_date', new Date().toISOString().slice(0, 10)],
    ['matching_weights', JSON.stringify({ spec: 0.30, landed_cost: 0.25, reliability: 0.20, delivery: 0.15, warranty: 0.10 })],
    [
      'fx_rates_snapshot',
      JSON.stringify({
        base: 'USD',
        rates: { USD: 1, ETB: 128.5, EUR: 0.92, AED: 3.67, CNY: 7.25 },
        source: 'FGCX Timestamped Reference Table (Update via Authorized FX Feed)',
        capturedAt: new Date().toISOString(),
      }),
    ],
  ];

  const insertCfg = db.prepare(
    `INSERT OR IGNORE INTO platform_configuration (config_key, config_value, updated_by) VALUES (?, ?, 'bootstrap')`
  );
  for (const [k, v] of defaults) insertCfg.run(k, v);

  const insertSource = db.prepare(
    `INSERT OR IGNORE INTO source_permissions (
      source_id, source_name, source_type, permission_basis, rate_limit_per_hour, freshness_ttl_hours, attribution_required, removal_procedure, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  insertSource.run(
    'direct_registry',
    'FGCX Direct Verified Supplier Registry',
    'supplier_submitted',
    'Explicit supplier onboarding & consent acceptance',
    1000,
    24,
    'Submitted directly by supplier via FGCX Registry',
    'Supplier may archive any SKU immediately via REST DELETE/soft-delete.'
  );
  insertSource.run(
    'authorized_wholesaler_feed',
    'Permitted East Africa Agro-Industrial Wholesaler Feed',
    'wholesaler_feed',
    'Partner feed submission & catalog attribution agreement',
    120,
    12,
    'Source attribution displayed on all wholesale quotations',
    'Disable source active=0 in source_permissions to purge feed indexing.'
  );
  insertSource.run(
    'open_procurement_notice',
    'Public Trade & Open Procurement Directories',
    'open_procurement',
    'Publicly published open procurement & manufacturer specifications (no login/CAPTCHA bypass)',
    60,
    48,
    'Public source URL & publication date preserved per listing',
    'Instant removal via admin source takedown endpoint.'
  );
}
