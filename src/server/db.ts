import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { openSafeDatabase } from './safeSqlite.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'findit_ethio.db');
export const db = openSafeDatabase(DB_PATH, { foreignKeys: true });

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'buyer',
      phone TEXT DEFAULT '',
      city TEXT DEFAULT 'Addis Ababa',
      country TEXT DEFAULT 'Ethiopia',
      subscription_tier TEXT NOT NULL DEFAULT 'free',
      seller_verified INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'none',
      suspended INTEGER NOT NULL DEFAULT 0,
      referral_code TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_am TEXT NOT NULL,
      group_name TEXT NOT NULL,
      description TEXT NOT NULL,
      commission_rate REAL NOT NULL DEFAULT 0.08
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_am TEXT DEFAULT '',
      brand TEXT DEFAULT 'FINDIT Curated',
      sku TEXT DEFAULT '',
      category_slug TEXT NOT NULL,
      subcategory TEXT DEFAULT '',
      price_etb REAL NOT NULL,
      old_price_etb REAL DEFAULT NULL,
      wholesale_price_etb REAL DEFAULT NULL,
      moq INTEGER NOT NULL DEFAULT 1,
      stock INTEGER NOT NULL DEFAULT 10,
      condition TEXT NOT NULL DEFAULT 'Brand New',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      origin_type TEXT NOT NULL DEFAULT 'global',
      image_url TEXT DEFAULT '',
      emoji TEXT DEFAULT '📦',
      tag TEXT DEFAULT '',
      description TEXT NOT NULL,
      description_am TEXT DEFAULT '',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      is_digital INTEGER NOT NULL DEFAULT 0,
      digital_delivery_note TEXT DEFAULT '',
      affiliate_url TEXT DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'approved',
      seller_id INTEGER DEFAULT NULL,
      seller_name TEXT NOT NULL DEFAULT 'FINDIT ETHIO Direct',
      seller_verified INTEGER NOT NULL DEFAULT 1,
      seller_phone TEXT NOT NULL DEFAULT '0716904480',
      views INTEGER NOT NULL DEFAULT 0,
      sales_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (category_slug) REFERENCES categories(slug),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      buyer_id INTEGER DEFAULT NULL,
      buyer_name TEXT NOT NULL,
      buyer_phone TEXT NOT NULL,
      buyer_email TEXT DEFAULT '',
      delivery_city TEXT NOT NULL,
      delivery_country TEXT NOT NULL DEFAULT 'Ethiopia',
      delivery_address TEXT NOT NULL,
      shipping_method TEXT NOT NULL DEFAULT 'Standard Local Courier',
      shipping_fee_etb REAL NOT NULL DEFAULT 0,
      tax_etb REAL NOT NULL DEFAULT 0,
      discount_etb REAL NOT NULL DEFAULT 0,
      promo_code TEXT DEFAULT '',
      subtotal_etb REAL NOT NULL,
      total_etb REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      payment_method TEXT NOT NULL DEFAULT 'cod',
      payment_reference TEXT DEFAULT '',
      payment_status TEXT NOT NULL DEFAULT 'cod_confirmed',
      order_status TEXT NOT NULL DEFAULT 'placed',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_title TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_etb REAL NOT NULL,
      is_digital INTEGER NOT NULL DEFAULT 0,
      digital_delivery_note TEXT DEFAULT '',
      seller_id INTEGER DEFAULT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wholesale_rfqs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      buyer_id INTEGER DEFAULT NULL,
      company_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      quantity INTEGER NOT NULL,
      target_price_etb REAL NOT NULL,
      destination_country TEXT NOT NULL DEFAULT 'Ethiopia',
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      quoted_price_etb REAL DEFAULT NULL,
      seller_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER DEFAULT NULL,
      author_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS disputes_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      reporter_id INTEGER DEFAULT NULL,
      reason TEXT NOT NULL,
      details TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolution_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS revenue_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      reference_id TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      code TEXT PRIMARY KEY,
      discount_type TEXT NOT NULL,
      discount_value REAL NOT NULL,
      min_order_etb REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      uses_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS abandoned_carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact TEXT NOT NULL,
      items_json TEXT NOT NULL,
      total_etb REAL NOT NULL,
      recovered INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS viral_traffic_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campaign_code TEXT NOT NULL UNIQUE,
      campaign_type TEXT NOT NULL,
      target_audience TEXT NOT NULL,
      target_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      headline_en TEXT NOT NULL,
      headline_am TEXT NOT NULL,
      promo_code TEXT NOT NULL DEFAULT 'VIP500',
      whatsapp_text TEXT NOT NULL,
      telegram_text TEXT NOT NULL,
      sms_text TEXT NOT NULL,
      estimated_reach INTEGER NOT NULL DEFAULT 5000,
      projected_revenue_etb REAL NOT NULL DEFAULT 25000,
      shares_count INTEGER NOT NULL DEFAULT 0,
      clicks_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS seller_profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      business_name TEXT NOT NULL,
      business_category TEXT NOT NULL,
      seller_description TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      address TEXT NOT NULL DEFAULT '',
      logo_url TEXT DEFAULT '',
      verification_docs_json TEXT NOT NULL DEFAULT '[]',
      phone_verified INTEGER NOT NULL DEFAULT 0,
      phone_verification_code TEXT DEFAULT '',
      application_status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT DEFAULT '',
      approved_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS product_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_primary INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS seller_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      master_order_id INTEGER NOT NULL,
      seller_order_number TEXT NOT NULL UNIQUE,
      seller_id INTEGER DEFAULT NULL,
      seller_name TEXT NOT NULL,
      subtotal_etb REAL NOT NULL,
      shipping_etb REAL NOT NULL DEFAULT 0,
      commission_rate REAL NOT NULL DEFAULT 0.08,
      commission_etb REAL NOT NULL DEFAULT 0,
      net_seller_etb REAL NOT NULL DEFAULT 0,
      fulfillment_status TEXT NOT NULL DEFAULT 'pending_acceptance',
      tracking_note TEXT DEFAULT '',
      accepted_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (master_order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      method TEXT NOT NULL,
      reference TEXT DEFAULT '',
      amount_etb REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'ETB',
      status TEXT NOT NULL DEFAULT 'pending_verification',
      verified_by INTEGER DEFAULT NULL,
      verified_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_order_id INTEGER NOT NULL UNIQUE,
      seller_id INTEGER DEFAULT NULL,
      gross_amount_etb REAL NOT NULL,
      commission_rate REAL NOT NULL,
      commission_amount_etb REAL NOT NULL,
      net_payout_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      earned_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_order_id) REFERENCES seller_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'system',
      read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      seller_id INTEGER DEFAULT NULL,
      buyer_id INTEGER DEFAULT NULL,
      buyer_name TEXT NOT NULL,
      buyer_contact TEXT NOT NULL,
      message TEXT NOT NULL,
      seller_reply TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER DEFAULT NULL,
      admin_name TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sourcing_cache (
      cache_key TEXT PRIMARY KEY,
      query TEXT NOT NULL,
      sources_json TEXT NOT NULL DEFAULT '[]',
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sourcing_imports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      source_site TEXT NOT NULL,
      source_url TEXT NOT NULL,
      data_mode TEXT NOT NULL DEFAULT 'url_extracted',
      draft_json TEXT NOT NULL,
      product_id INTEGER DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );
    CREATE TABLE IF NOT EXISTS escrow_holds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      seller_order_id INTEGER NOT NULL UNIQUE,
      seller_id INTEGER DEFAULT NULL,
      gross_etb REAL NOT NULL,
      commission_etb REAL NOT NULL,
      net_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'held',
      released_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_order_id) REFERENCES seller_orders(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS seller_wallets (
      seller_id INTEGER PRIMARY KEY,
      held_balance_etb REAL NOT NULL DEFAULT 0,
      available_balance_etb REAL NOT NULL DEFAULT 0,
      total_earned_etb REAL NOT NULL DEFAULT 0,
      total_withdrawn_etb REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      reference_id TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payout_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id INTEGER NOT NULL,
      amount_etb REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'telebirr',
      account_details TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT DEFAULT '',
      processed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS listing_promotions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER DEFAULT NULL,
      seller_id INTEGER NOT NULL,
      boost_type TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 14,
      payment_reference TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_verification',
      activated_at TEXT DEFAULT NULL,
      expires_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_threads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      buyer_id INTEGER NOT NULL,
      seller_id INTEGER NOT NULL,
      last_message_preview TEXT DEFAULT '',
      last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(product_id, buyer_id, seller_id),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      thread_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'text',
      body TEXT NOT NULL,
      offer_price_etb REAL DEFAULT NULL,
      offer_status TEXT NOT NULL DEFAULT 'none',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (thread_id) REFERENCES chat_threads(id) ON DELETE CASCADE,
      FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS seller_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      seller_id INTEGER DEFAULT NULL,
      buyer_id INTEGER DEFAULT NULL,
      channel TEXT NOT NULL,
      contact_info TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS user_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      user_id INTEGER DEFAULT NULL,
      event_type TEXT NOT NULL,
      product_id INTEGER DEFAULT NULL,
      category_slug TEXT DEFAULT '',
      query_text TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS transactional_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recipient TEXT NOT NULL,
      channel TEXT NOT NULL,
      template_key TEXT NOT NULL,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      support_phone TEXT NOT NULL DEFAULT '0716904480',
      support_email TEXT NOT NULL DEFAULT 'aschenaki.tassew70@gmail.com',
      status TEXT NOT NULL DEFAULT 'queued',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_partners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'Motorbike',
      license_plate TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      status TEXT NOT NULL DEFAULT 'active',
      rating REAL NOT NULL DEFAULT 5.0,
      total_deliveries INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      seller_order_id INTEGER DEFAULT NULL,
      buyer_name TEXT NOT NULL,
      buyer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      delivery_city TEXT NOT NULL,
      pickup_address TEXT NOT NULL,
      driver_id INTEGER DEFAULT NULL,
      driver_name TEXT DEFAULT '',
      driver_phone TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'unassigned',
      delivery_fee_etb REAL NOT NULL DEFAULT 150,
      distance_km REAL NOT NULL DEFAULT 5.0,
      estimated_delivery_time TEXT NOT NULL DEFAULT '2-4 Hours',
      proof_of_delivery_url TEXT DEFAULT '',
      proof_notes TEXT DEFAULT '',
      delivered_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (driver_id) REFERENCES delivery_partners(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS marketing_campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      platform TEXT NOT NULL,
      caption_en TEXT NOT NULL,
      caption_am TEXT NOT NULL,
      product_id INTEGER DEFAULT NULL,
      clicks INTEGER NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS launch_checklist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      day_number INTEGER NOT NULL,
      task_title TEXT NOT NULL,
      task_description TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS launch_sellers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      published_products INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'onboarded',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS subscription_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      requested_tier TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      payment_reference TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT DEFAULT '',
      reviewed_by INTEGER DEFAULT NULL,
      reviewed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_events_session ON user_events(session_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, id);
    CREATE INDEX IF NOT EXISTS idx_seller_leads_seller ON seller_leads(seller_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries(status);
    CREATE INDEX IF NOT EXISTS idx_subscription_requests_status ON subscription_requests(status, created_at);

    CREATE TABLE IF NOT EXISTS ai_agent_registry (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role_description TEXT NOT NULL,
      system_instructions TEXT NOT NULL,
      permission_level INTEGER NOT NULL DEFAULT 1,
      deployment_status TEXT NOT NULL DEFAULT 'ready',
      enabled INTEGER NOT NULL DEFAULT 1,
      allowed_tools_json TEXT NOT NULL DEFAULT '[]',
      execution_limits_json TEXT NOT NULL DEFAULT '{"max_daily_runs": 100, "max_tokens_per_run": 4000}',
      total_runs INTEGER NOT NULL DEFAULT 0,
      failed_runs INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_agent_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id TEXT NOT NULL UNIQUE,
      agent_id TEXT NOT NULL,
      agent_type TEXT NOT NULL,
      task_type TEXT NOT NULL DEFAULT 'general',
      task_title TEXT NOT NULL,
      input_data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      approval_status TEXT NOT NULL DEFAULT 'none',
      permission_level INTEGER NOT NULL DEFAULT 1,
      requires_approval INTEGER NOT NULL DEFAULT 0,
      approver_id INTEGER DEFAULT NULL,
      approver_notes TEXT DEFAULT '',
      approved_at TEXT DEFAULT NULL,
      result_data TEXT DEFAULT '',
      error_details TEXT DEFAULT '',
      retry_count INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      idempotency_key TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      executed_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_market_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_date TEXT NOT NULL,
      high_demand_categories_json TEXT NOT NULL,
      zero_result_searches_json TEXT NOT NULL,
      recommended_products_json TEXT NOT NULL,
      executive_summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_trust_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_type TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      risk_score INTEGER NOT NULL,
      risk_reasons_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      reviewer_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_ai_agent_tasks_status ON ai_agent_tasks(status, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_agent_tasks_agent ON ai_agent_tasks(agent_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_ai_trust_reviews_status ON ai_trust_reviews(status, created_at);

    CREATE TABLE IF NOT EXISTS buyer_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER DEFAULT NULL,
      product_sku TEXT DEFAULT '',
      category_slug TEXT DEFAULT '',
      contact TEXT NOT NULL,
      max_budget_etb REAL DEFAULT NULL,
      notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_buyer_alerts_status ON buyer_alerts(status, created_at);

    CREATE TABLE IF NOT EXISTS saved_searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER DEFAULT NULL,
      session_id TEXT DEFAULT '',
      contact TEXT DEFAULT '',
      query_text TEXT DEFAULT '',
      category_slug TEXT DEFAULT 'All',
      city TEXT DEFAULT 'All',
      max_price_etb REAL DEFAULT NULL,
      verified_only INTEGER NOT NULL DEFAULT 0,
      notify_enabled INTEGER NOT NULL DEFAULT 1,
      last_matched_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON saved_searches(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      old_price_etb REAL NOT NULL,
      new_price_etb REAL NOT NULL,
      changed_by INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_price_history_prod ON price_history(product_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS intelligence_snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      snapshot_id TEXT NOT NULL UNIQUE,
      geo_focus TEXT NOT NULL DEFAULT 'arba_minch',
      metrics_json TEXT NOT NULL,
      data_gaps_json TEXT NOT NULL DEFAULT '[]',
      external_access_status TEXT NOT NULL DEFAULT 'internal_only',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS intelligence_opportunities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id TEXT NOT NULL UNIQUE,
      snapshot_id TEXT NOT NULL,
      title TEXT NOT NULL,
      title_am TEXT DEFAULT '',
      opportunity_type TEXT NOT NULL,
      geo_phase TEXT NOT NULL DEFAULT 'arba_minch',
      category_slug TEXT DEFAULT '',
      evidence_basis TEXT NOT NULL DEFAULT 'internal_marketplace_data',
      evidence_points_json TEXT NOT NULL DEFAULT '[]',
      data_gaps_json TEXT NOT NULL DEFAULT '[]',
      customer_problem TEXT NOT NULL,
      target_market TEXT NOT NULL,
      existing_competitors TEXT NOT NULL,
      potential_revenue_model TEXT NOT NULL,
      required_investment_estimate TEXT NOT NULL,
      operational_difficulty TEXT NOT NULL DEFAULT 'Low',
      risks_and_uncertainties TEXT NOT NULL,
      first_validation_experiment TEXT NOT NULL,
      confidence_score INTEGER NOT NULL DEFAULT 50,
      opportunity_score INTEGER NOT NULL DEFAULT 50,
      status TEXT NOT NULL DEFAULT 'ranked',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS intelligence_blueprints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      blueprint_id TEXT NOT NULL UNIQUE,
      opportunity_id TEXT NOT NULL,
      blueprint_type TEXT NOT NULL DEFAULT 'product_listing_draft',
      business_concept TEXT NOT NULL,
      business_plan_json TEXT NOT NULL DEFAULT '{}',
      website_app_spec_json TEXT NOT NULL DEFAULT '{}',
      catalog_draft_json TEXT NOT NULL DEFAULT '{}',
      marketing_strategy_json TEXT NOT NULL DEFAULT '{}',
      validation_experiment_json TEXT NOT NULL DEFAULT '{}',
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      approved_by INTEGER DEFAULT NULL,
      approver_notes TEXT DEFAULT '',
      approved_at TEXT DEFAULT NULL,
      created_product_id INTEGER DEFAULT NULL,
      linked_task_id TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS intelligence_outcomes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      opportunity_id TEXT NOT NULL,
      blueprint_id TEXT DEFAULT '',
      outcome_status TEXT NOT NULL,
      measured_leads INTEGER NOT NULL DEFAULT 0,
      measured_views INTEGER NOT NULL DEFAULT 0,
      measured_orders INTEGER NOT NULL DEFAULT 0,
      measured_revenue_etb REAL NOT NULL DEFAULT 0,
      learnings_summary TEXT NOT NULL DEFAULT '',
      recorded_by INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_intel_opp_snapshot ON intelligence_opportunities(snapshot_id, opportunity_score DESC);
    CREATE INDEX IF NOT EXISTS idx_intel_blueprints_status ON intelligence_blueprints(approval_status, created_at);
    CREATE INDEX IF NOT EXISTS idx_intel_outcomes_opp ON intelligence_outcomes(opportunity_id, created_at);

    CREATE TABLE IF NOT EXISTS fie_agent_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id TEXT NOT NULL UNIQUE,
      sender_agent TEXT NOT NULL,
      recipient_agent TEXT NOT NULL,
      message_type TEXT NOT NULL,
      correlation_id TEXT DEFAULT '',
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'delivered',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fie_research_findings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      finding_id TEXT NOT NULL UNIQUE,
      source_type TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      source_title TEXT NOT NULL,
      city_focus TEXT NOT NULL DEFAULT 'Ethiopia',
      summary TEXT NOT NULL,
      opportunities_json TEXT NOT NULL DEFAULT '[]',
      confidence INTEGER NOT NULL DEFAULT 70,
      fetched_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fie_seller_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id TEXT NOT NULL UNIQUE,
      business_name TEXT NOT NULL,
      category_slug TEXT DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      public_contact TEXT DEFAULT '',
      source_url TEXT DEFAULT '',
      invitation_draft_en TEXT NOT NULL DEFAULT '',
      invitation_draft_am TEXT NOT NULL DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      response_notes TEXT DEFAULT '',
      approved_by INTEGER DEFAULT NULL,
      approved_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS fie_content_drafts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content_id TEXT NOT NULL UNIQUE,
      content_type TEXT NOT NULL DEFAULT 'seo_guide',
      title TEXT NOT NULL,
      title_am TEXT DEFAULT '',
      slug TEXT NOT NULL UNIQUE,
      target_city TEXT DEFAULT 'Ethiopia',
      target_category TEXT DEFAULT '',
      body_en TEXT NOT NULL,
      body_am TEXT NOT NULL DEFAULT '',
      seo_keywords TEXT DEFAULT '',
      approval_status TEXT NOT NULL DEFAULT 'pending_approval',
      approved_by INTEGER DEFAULT NULL,
      published_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_fie_messages_corr ON fie_agent_messages(correlation_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_fie_messages_recip ON fie_agent_messages(recipient_agent, created_at);
    CREATE INDEX IF NOT EXISTS idx_fie_research_created ON fie_research_findings(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_fie_seller_leads_status ON fie_seller_leads(approval_status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_fie_content_status ON fie_content_drafts(approval_status, created_at DESC);

    CREATE TABLE IF NOT EXISTS governance_authorizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id TEXT NOT NULL UNIQUE,
      action_category TEXT NOT NULL CHECK(action_category IN ('A', 'B', 'C')),
      protected_domain TEXT NOT NULL,
      action_title TEXT NOT NULL,
      action_payload_json TEXT NOT NULL DEFAULT '{}',
      requested_by_user_id INTEGER DEFAULT NULL,
      requested_by_agent TEXT NOT NULL DEFAULT 'system',
      status TEXT NOT NULL DEFAULT 'pending_approval',
      approved_by_user_id INTEGER DEFAULT NULL,
      executed_by_user_id INTEGER DEFAULT NULL,
      approver_notes TEXT DEFAULT '',
      requested_at TEXT NOT NULL DEFAULT (datetime('now')),
      approved_at TEXT DEFAULT NULL,
      executed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS knowledge_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id TEXT NOT NULL UNIQUE,
      knowledge_type TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      verification_status TEXT NOT NULL DEFAULT 'unverified_ai_output',
      access_scope TEXT NOT NULL DEFAULT 'admin_only',
      geo_phase TEXT NOT NULL DEFAULT 'ethiopia',
      category_slug TEXT DEFAULT '',
      source_ref TEXT DEFAULT '',
      created_by TEXT NOT NULL DEFAULT 'system',
      verified_by INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workflow_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workflow_id TEXT NOT NULL UNIQUE,
      request_title TEXT NOT NULL,
      request_notes TEXT DEFAULT '',
      geo_phase TEXT NOT NULL DEFAULT 'arba_minch',
      target_category TEXT DEFAULT '',
      requested_by INTEGER DEFAULT NULL,
      current_stage TEXT NOT NULL DEFAULT 'REQUEST',
      research_finding_id TEXT DEFAULT '',
      snapshot_id TEXT DEFAULT '',
      opportunity_id TEXT DEFAULT '',
      governance_request_id TEXT DEFAULT '',
      next_action_type TEXT DEFAULT 'prepare_blueprint',
      next_action_payload_json TEXT NOT NULL DEFAULT '{}',
      execution_log_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'in_progress',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_gov_auth_status ON governance_authorizations(status, action_category);
    CREATE INDEX IF NOT EXISTS idx_knowledge_scope_verif ON knowledge_entries(verification_status, access_scope, knowledge_type);
    CREATE INDEX IF NOT EXISTS idx_workflow_runs_status ON workflow_runs(status, created_at DESC);
  `);

  seedLaunchCampaignData();

  // Idempotent column migrations for existing databases
  const safeAlter = (sql: string) => {
    try {
      db.exec(sql);
    } catch {
      // column already exists
    }
  };
  safeAlter("ALTER TABLE products ADD COLUMN model TEXT DEFAULT ''");
  safeAlter("ALTER TABLE products ADD COLUMN specs_json TEXT DEFAULT '[]'");
  safeAlter("ALTER TABLE products ADD COLUMN delivery_options TEXT DEFAULT 'Addis Ababa Courier & Regional Bus Cargo'");
  safeAlter("ALTER TABLE products ADD COLUMN price_currency TEXT DEFAULT 'ETB'");
  safeAlter('ALTER TABLE products ADD COLUMN base_price_amount REAL DEFAULT 0');
  safeAlter("ALTER TABLE products ADD COLUMN listing_type TEXT DEFAULT 'retail'");
  safeAlter("ALTER TABLE products ADD COLUMN promotion_tier TEXT DEFAULT 'none'");
  safeAlter('ALTER TABLE products ADD COLUMN promotion_expires_at TEXT DEFAULT NULL');
  safeAlter('ALTER TABLE products ADD COLUMN negotiable INTEGER DEFAULT 1');
  safeAlter('ALTER TABLE products ADD COLUMN call_clicks INTEGER DEFAULT 0');
  safeAlter('ALTER TABLE products ADD COLUMN email_clicks INTEGER DEFAULT 0');
  safeAlter('ALTER TABLE products ADD COLUMN expires_at TEXT DEFAULT NULL');
  safeAlter('ALTER TABLE order_items ADD COLUMN seller_order_id INTEGER DEFAULT NULL');
  safeAlter("ALTER TABLE orders ADD COLUMN escrow_status TEXT DEFAULT 'pending'");
  safeAlter('ALTER TABLE orders ADD COLUMN buyer_confirmed_at TEXT DEFAULT NULL');
  safeAlter("ALTER TABLE ai_agent_tasks ADD COLUMN agent_id TEXT DEFAULT 'research'");
  safeAlter("ALTER TABLE ai_agent_tasks ADD COLUMN task_type TEXT DEFAULT 'general'");
  safeAlter('ALTER TABLE ai_agent_tasks ADD COLUMN permission_level INTEGER DEFAULT 1');
  safeAlter('ALTER TABLE ai_agent_tasks ADD COLUMN requires_approval INTEGER DEFAULT 0');
  safeAlter('ALTER TABLE ai_agent_tasks ADD COLUMN approver_id INTEGER DEFAULT NULL');
  safeAlter("ALTER TABLE ai_agent_tasks ADD COLUMN approver_notes TEXT DEFAULT ''");
  safeAlter('ALTER TABLE ai_agent_tasks ADD COLUMN approved_at TEXT DEFAULT NULL');
  safeAlter('ALTER TABLE ai_agent_tasks ADD COLUMN completed_at TEXT DEFAULT NULL');
  safeAlter("ALTER TABLE ai_agent_tasks ADD COLUMN idempotency_key TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN referrer_source TEXT DEFAULT 'direct'");
  safeAlter("ALTER TABLE user_events ADD COLUMN utm_source TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN page_path TEXT DEFAULT '/'");
  safeAlter("ALTER TABLE user_events ADD COLUMN utm_medium TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN utm_campaign TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN city TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN country TEXT DEFAULT 'Ethiopia'");
  safeAlter('ALTER TABLE user_events ADD COLUMN search_results_count INTEGER DEFAULT NULL');
  safeAlter('ALTER TABLE user_events ADD COLUMN duration_sec INTEGER DEFAULT 0');
  safeAlter("ALTER TABLE user_events ADD COLUMN dedupe_key TEXT DEFAULT ''");
  safeAlter("ALTER TABLE user_events ADD COLUMN brand_tag TEXT DEFAULT ''");
  safeAlter('ALTER TABLE user_events ADD COLUMN seller_id_target INTEGER DEFAULT NULL');
  safeAlter('ALTER TABLE products ADD COLUMN agreed_commission_rate REAL DEFAULT NULL');
  safeAlter("ALTER TABLE orders ADD COLUMN referral_code TEXT DEFAULT ''");
  safeAlter("ALTER TABLE orders ADD COLUMN payment_evidence TEXT DEFAULT ''");
  safeAlter("ALTER TABLE payments ADD COLUMN payment_evidence TEXT DEFAULT ''");
  safeAlter("ALTER TABLE payments ADD COLUMN receipt_number TEXT DEFAULT ''");
  safeAlter("ALTER TABLE inquiries ADD COLUMN inquiry_uid TEXT DEFAULT ''");
  safeAlter("ALTER TABLE inquiries ADD COLUMN quality_status TEXT DEFAULT 'qualified'");
  safeAlter("ALTER TABLE seller_leads ADD COLUMN lead_uid TEXT DEFAULT ''");
  safeAlter("ALTER TABLE seller_leads ADD COLUMN lead_status TEXT DEFAULT 'new'");
  safeAlter("ALTER TABLE seller_leads ADD COLUMN quality_status TEXT DEFAULT 'qualified'");
  safeAlter('ALTER TABLE seller_leads ADD COLUMN is_billable INTEGER DEFAULT 0');
  safeAlter('ALTER TABLE seller_leads ADD COLUMN billed_etb REAL DEFAULT 0');
  safeAlter('ALTER TABLE seller_leads ADD COLUMN consent_verified INTEGER DEFAULT 0');
  safeAlter("ALTER TABLE seller_leads ADD COLUMN session_key TEXT DEFAULT ''");
  safeAlter("ALTER TABLE listing_promotions ADD COLUMN payment_evidence TEXT DEFAULT ''");
  safeAlter("ALTER TABLE listing_promotions ADD COLUMN receipt_number TEXT DEFAULT ''");
  safeAlter("ALTER TABLE subscription_requests ADD COLUMN payment_evidence TEXT DEFAULT ''");
  safeAlter("ALTER TABLE subscription_requests ADD COLUMN receipt_number TEXT DEFAULT ''");

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_user_events_created_type ON user_events(created_at DESC, event_type);
    CREATE INDEX IF NOT EXISTS idx_user_events_dedupe ON user_events(dedupe_key, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_user_events_query ON user_events(event_type, query_text);

    CREATE TABLE IF NOT EXISTS lead_billing_accounts (
      seller_id INTEGER PRIMARY KEY,
      pay_per_lead_enabled INTEGER NOT NULL DEFAULT 0,
      consent_accepted_at TEXT DEFAULT NULL,
      lead_credits_balance INTEGER NOT NULL DEFAULT 0,
      price_per_lead_etb REAL NOT NULL DEFAULT 75,
      total_qualified_leads_billed INTEGER NOT NULL DEFAULT 0,
      total_spent_etb REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lead_credit_purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_uid TEXT NOT NULL UNIQUE,
      seller_id INTEGER NOT NULL,
      credits_count INTEGER NOT NULL,
      amount_etb REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'telebirr_manual',
      payment_reference TEXT NOT NULL,
      payment_evidence TEXT DEFAULT '',
      receipt_number TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending_verification',
      verified_by INTEGER DEFAULT NULL,
      verified_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (seller_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS referral_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      owner_user_id INTEGER NOT NULL,
      product_id INTEGER DEFAULT NULL,
      label TEXT NOT NULL DEFAULT 'Storefront Referral',
      commission_rate REAL NOT NULL DEFAULT 0.03,
      clicks INTEGER NOT NULL DEFAULT 0,
      orders_count INTEGER NOT NULL DEFAULT 0,
      delivered_sales_etb REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (owner_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS referral_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      referral_link_id INTEGER NOT NULL,
      promoter_user_id INTEGER NOT NULL,
      order_id INTEGER NOT NULL,
      order_number TEXT NOT NULL,
      order_total_etb REAL NOT NULL,
      commission_rate REAL NOT NULL,
      commission_etb REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending_delivery',
      paid_reference TEXT DEFAULT '',
      paid_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (referral_link_id) REFERENCES referral_links(id) ON DELETE CASCADE,
      FOREIGN KEY (promoter_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_referral_commissions_promoter ON referral_commissions(promoter_user_id, status);
    CREATE INDEX IF NOT EXISTS idx_lead_credit_purchases_seller ON lead_credit_purchases(seller_id, status);

    CREATE TABLE IF NOT EXISTS discovery_sources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      domain TEXT NOT NULL,
      base_url TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      category_focus TEXT NOT NULL DEFAULT '',
      source_type TEXT NOT NULL DEFAULT 'public_web',
      robots_status TEXT NOT NULL DEFAULT 'unchecked',
      robots_rules_summary TEXT DEFAULT '',
      robots_checked_at TEXT DEFAULT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      rate_limit_ms INTEGER NOT NULL DEFAULT 1200,
      total_checked INTEGER NOT NULL DEFAULT 0,
      total_verified INTEGER NOT NULL DEFAULT 0,
      last_error TEXT DEFAULT '',
      last_checked_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS discovery_runs (
      id TEXT PRIMARY KEY,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT DEFAULT NULL,
      status TEXT NOT NULL DEFAULT 'running',
      trigger_type TEXT NOT NULL DEFAULT 'manual',
      department_filter TEXT NOT NULL DEFAULT 'all',
      sources_checked INTEGER NOT NULL DEFAULT 0,
      items_found INTEGER NOT NULL DEFAULT 0,
      items_verified INTEGER NOT NULL DEFAULT 0,
      duplicates_skipped INTEGER NOT NULL DEFAULT 0,
      expired_removed INTEGER NOT NULL DEFAULT 0,
      failed_jobs INTEGER NOT NULL DEFAULT 0,
      error_summary TEXT DEFAULT '',
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS discovery_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_id TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      department_slug TEXT NOT NULL,
      department_name TEXT NOT NULL,
      department_name_am TEXT NOT NULL DEFAULT '',
      category_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      title_am TEXT DEFAULT '',
      description TEXT DEFAULT '',
      specs_json TEXT DEFAULT '[]',
      image_url TEXT DEFAULT '',
      image_verified INTEGER NOT NULL DEFAULT 0,
      price_amount REAL DEFAULT NULL,
      price_currency TEXT NOT NULL DEFAULT 'ETB',
      price_etb REAL DEFAULT NULL,
      price_display TEXT NOT NULL DEFAULT 'Price not published by source',
      seller_name TEXT NOT NULL,
      seller_contact TEXT DEFAULT '',
      source_name TEXT NOT NULL,
      source_domain TEXT NOT NULL,
      source_url TEXT NOT NULL,
      canonical_url TEXT NOT NULL,
      canonical_url_hash TEXT NOT NULL,
      normalized_title_hash TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT 'Ethiopia',
      listing_type TEXT NOT NULL DEFAULT 'physical',
      source_verified INTEGER NOT NULL DEFAULT 0,
      http_status INTEGER NOT NULL DEFAULT 200,
      freshness_label TEXT NOT NULL DEFAULT 'Verified today',
      status TEXT NOT NULL DEFAULT 'pending_review',
      duplicate_of_id INTEGER DEFAULT NULL,
      invite_sent_at TEXT DEFAULT NULL,
      seller_verification_requested INTEGER NOT NULL DEFAULT 0,
      click_count INTEGER NOT NULL DEFAULT 0,
      search_impressions INTEGER NOT NULL DEFAULT 0,
      discovered_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_verified_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS discovery_approvals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discovery_item_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      previous_status TEXT NOT NULL,
      new_status TEXT NOT NULL,
      admin_name TEXT NOT NULL,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (discovery_item_id) REFERENCES discovery_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS discovery_control_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      is_paused INTEGER NOT NULL DEFAULT 0,
      schedule_hours INTEGER NOT NULL DEFAULT 24,
      last_scheduled_run_at TEXT DEFAULT NULL,
      next_scheduled_run_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT OR IGNORE INTO discovery_control_state (id, is_paused, schedule_hours) VALUES (1, 0, 24);

    CREATE INDEX IF NOT EXISTS idx_discovery_items_dept_status ON discovery_items(department_slug, status, last_verified_at DESC);
    CREATE INDEX IF NOT EXISTS idx_discovery_items_canonical ON discovery_items(canonical_url_hash);
    CREATE INDEX IF NOT EXISTS idx_discovery_items_titlehash ON discovery_items(normalized_title_hash);
    CREATE INDEX IF NOT EXISTS idx_discovery_runs_started ON discovery_runs(started_at DESC);
  `);

  try {
    db.exec("ALTER TABLE earn_referral_links ADD COLUMN link_role TEXT NOT NULL DEFAULT 'promoter';");
  } catch {
    // column already exists
  }

  seedCategories();
  seedProducts();
  seedShowcaseProducts();
  seedRequestedCatalogListings();
  backfillProductAmharicTitles();
  db.exec("UPDATE products SET expires_at = datetime('now', '+21 days') WHERE expires_at IS NULL;");
  db.exec("UPDATE products SET price_etb = 145000000, tag = 'Verified Commercial' WHERE sku = 'FE-RE-004' AND price_etb <= 0;");
  seedProductImages();
  seedPromoCodes();
  seedSettings();
  seedClientOutreachData();
}

function seedProductImages(): void {
  const rows = db
    .prepare(
      `SELECT p.id, p.image_url
       FROM products p
       WHERE p.image_url != ''
         AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id)`
    )
    .all() as Array<{ id: number; image_url: string }>;
  const ins = db.prepare(
    'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, 0, 1)'
  );
  for (const r of rows) {
    ins.run(r.id, r.image_url);
  }
}

function seedSettings(): void {
  const insert = db.prepare('INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)');
  insert.run('featured_listing_fee_etb', '950');
  insert.run('sponsored_ad_fee_etb', '1800');
  insert.run('top_category_boost_fee_etb', '1200');
  insert.run('highlight_boost_fee_etb', '600');
  insert.run('verified_badge_fee_etb', '1500');
  insert.run('free_tier_listing_limit', '5');
  insert.run('pro_tier_monthly_etb', '1500');
  insert.run('business_tier_monthly_etb', '4500');
  insert.run('usd_rate_etb', '125');
  insert.run('eur_rate_etb', '135');
  insert.run('support_phone', '0716904480');
  insert.run('support_email', 'aschenaki.tassew70@gmail.com');
  insert.run('analytics_retention_days', '90');
}

function seedPromoCodes(): void {
  const insert = db.prepare(
    'INSERT OR IGNORE INTO promo_codes (code, discount_type, discount_value, min_order_etb, active) VALUES (?, ?, ?, ?, 1)'
  );
  insert.run('SELAM10', 'percent', 10, 1000);
  insert.run('ADDISFREE', 'shipping', 100, 1500);
  insert.run('VIP500', 'fixed', 500, 2500);
  insert.run('VIRAL10', 'percent', 10, 800);
  insert.run('ARBAFREE', 'shipping', 150, 1000);
}

function seedCategories(): void {
  const categories = [
    ['electronics-gadgets', 'Electronics & Gadgets', 'ኤሌክትሮኒክስ እና ጋጀቶች', 'Tech & Hardware', 'Projectors, smart audio, streaming sticks, and power systems', 0.08],
    ['smartphones-accessories', 'Smartphones & Accessories', 'ስማርት ስልኮች እና መለዋወጫዎች', 'Tech & Hardware', 'Fast chargers, wireless docks, microphones, and mobile tech', 0.07],
    ['computers-technology', 'Computers & Technology', 'ኮምፒውተሮች እና ቴክኖሎጂ', 'Tech & Hardware', 'Laptops, stands, peripherals, and networking gear', 0.07],
    ['home-appliances', 'Home Appliances', 'የቤት ውስጥ መገልገያዎች', 'Home & Living', 'Smart dispensers, compact appliances, and daily home tech', 0.08],
    ['furniture-interior', 'Furniture & Interior', 'የቤት ዕቃዎች እና ውበት', 'Home & Living', 'Ambient lighting, desks, woven textiles, and interior decor', 0.10],
    ['fashion-clothing', 'Fashion & Clothing', 'ፋሽን እና አልባሳት', 'Style & Wear', 'Modern apparel, Ethiopian handwoven fashion, and outerwear', 0.12],
    ['shoes-accessories', 'Shoes & Accessories', 'ጫማዎች እና ተጨማሪ ዕቃዎች', 'Style & Wear', 'Smartwatches, leather goods, footwear, and eyewear', 0.11],
    ['beauty-personal-care', 'Beauty & Personal Care', 'ውበት እና የግል እንክብካቤ', 'Style & Wear', 'Skincare, Ethiopian botanical oils, and grooming tools', 0.12],
    ['construction-materials', 'Construction Materials', 'የግንባታ ቁሳቁሶች', 'Industry & Trade', 'Hardware tools, solar lighting, and building supplies', 0.06],
    ['automotive-motorcycle', 'Automotive & Motorcycle', 'የመኪና እና ሞተር ዕቃዎች', 'Industry & Trade', 'Car vacuums, dash tech, diagnostics, and travel gear', 0.09],
    ['industrial-equipment', 'Industrial Equipment', 'የኢንዱስትሪ መሳሪያዎች', 'Industry & Trade', 'Solar inverters, commercial machinery, and workshop equipment', 0.06],
    ['agriculture-farming', 'Agriculture & Farming', 'ግብርና እና እርሻ', 'Industry & Trade', 'Ethiopian coffee exports, irrigation kits, and farm tools', 0.05],
    ['sports-fitness', 'Sports & Fitness', 'ስፖርት እና የአካል ብቃት', 'Lifestyle', 'Running gear, smart trackers, and home training kits', 0.10],
    ['toys-entertainment', 'Toys & Entertainment', 'መጫወቻዎች እና መዝናኛ', 'Lifestyle', 'Gaming accessories, STEM kits, and family entertainment', 0.10],
    ['kitchen-household', 'Kitchen & Household', 'የወጥ ቤት እና የቤት ዕቃዎች', 'Home & Living', 'Coffee brewing equipment, jebena sets, and kitchen tools', 0.09],
    ['unique-gadgets', 'Unique & Innovative Gadgets', 'ልዩ እና ዘመናዊ ጋጀቶች', 'Tech & Hardware', 'Pocket inkless printers and trending global innovations', 0.10],
    ['office-equipment', 'Office Equipment', 'የቢሮ መሳሪያዎች', 'Business & B2B', 'Ergonomic workstations, conference audio, and POS tools', 0.08],
    ['art-handmade', 'Art & Handmade Products', 'ኪነጥበብ እና የእጅ ሥራዎች', 'Ethiopian Craft', 'Handcrafted Ethiopian ceramics, basketry, and fine art', 0.12],
    ['digital-products', 'Digital Products', 'ዲጂታል ምርቶች', 'Digital & Services', 'Software templates, Ethiopian business kits, and e-guides', 0.15],
    ['wholesale-bulk', 'Wholesale & Bulk Products', 'የጅምላ ምርቶች', 'Business & B2B', 'Direct supplier bulk lots with MOQ and export quoting', 0.05],
    ['coffee-spices', 'Coffee, Honey & Wine', 'ቡና፣ ማር እና ወይን', 'Ethiopian Export', 'Yirgacheffe Grade-1 coffee, Arba Minch white honey, Rift Valley wine, and spices', 0.06],
    ['vehicles', 'Vehicles', 'ተሽከርካሪዎች', 'Mobility & Property', 'Electric cars, pickups, city SUVs, and certified auto sales', 0.04],
    ['real-estate', 'Real Estate', 'ሪል እስቴት', 'Mobility & Property', 'Bole apartments, villas, commercial spaces, and furnished rentals', 0.03],
    ['local-services', 'Local Services', 'የአገር ውስጥ አገልግሎቶች', 'Digital & Services', 'Solar installation, export customs logistics, and certified trades', 0.08],
  ] as const;

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO categories (slug, name_en, name_am, group_name, description, commission_rate)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const row of categories) {
    stmt.run(...row);
  }
  db.prepare(
    `UPDATE categories SET name_en = ?, name_am = ?, description = ? WHERE slug = 'coffee-spices'`
  ).run(
    'Coffee, Honey & Wine',
    'ቡና፣ ማር እና ወይን',
    'Yirgacheffe Grade-1 coffee, Arba Minch white honey, Rift Valley wine, and spices'
  );
}

function seedProducts(): void {
  const countRow = db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number };
  if (countRow.c > 0) return;

  const products = [
    // Original 12 FINDIT ETHIO catalog items preserved with upgraded metadata & studio images
    {
      id: 101,
      slug: 'hy300-portable-mini-smart-cinema-projector',
      title: 'HY300 Portable Mini Smart Cinema Projector',
      brand: 'HY300 Cinema',
      sku: 'FE-101',
      category_slug: 'electronics-gadgets',
      subcategory: 'Projectors',
      price_etb: 7800,
      old_price_etb: 9500,
      wholesale_price_etb: 6100,
      moq: 5,
      stock: 18,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
      emoji: '📽️',
      tag: 'Best Seller',
      description: '180-degree rotatable HD mini projector with dual-band Wi-Fi, HDMI and USB inputs. Turn any bedroom or cafe wall into a cinema screen.',
      is_featured: 1,
      is_sponsored: 1,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 102,
      slug: '3-in-1-foldable-magnetic-wireless-charging-dock',
      title: '3-in-1 Foldable Magnetic Wireless Charging Dock',
      brand: 'MagVolt',
      sku: 'FE-102',
      category_slug: 'smartphones-accessories',
      subcategory: 'Wireless Chargers',
      price_etb: 4600,
      old_price_etb: 5500,
      wholesale_price_etb: 3500,
      moq: 10,
      stock: 24,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_charging_dock_1795604607987.jpg',
      emoji: '🔋',
      tag: 'Desk Upgrade',
      description: 'Charge smartphone, smartwatch, and earbuds simultaneously on a compact foldable stand with USB-C fast delivery.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 103,
      slug: 'dual-wireless-lavalier-clip-microphone',
      title: 'Dual Wireless Lavalier Clip Microphone (USB-C / Lightning)',
      brand: 'LarkAudio',
      sku: 'FE-103',
      category_slug: 'smartphones-accessories',
      subcategory: 'Creator Audio',
      price_etb: 2200,
      old_price_etb: 2800,
      wholesale_price_etb: 1650,
      moq: 10,
      stock: 35,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_charging_dock_1795604607987.jpg',
      emoji: '🎙️',
      tag: 'Creator Pick',
      description: 'Plug-and-play noise-cancelling dual wireless lapel mic built for podcasts, TikTok, YouTube, and street interviews.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 104,
      slug: 'smart-rgb-music-sync-ambient-led-light-bars',
      title: 'Smart Ambient Architectural LED Light Bars (Pair)',
      brand: 'LumaStudio',
      sku: 'FE-104',
      category_slug: 'furniture-interior',
      subcategory: 'Ambient Lighting',
      price_etb: 2900,
      old_price_etb: 3500,
      wholesale_price_etb: 2150,
      moq: 8,
      stock: 16,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '💡',
      tag: 'Interior Light',
      description: 'App and remote-controlled warm and RGB ambient light bars with music sync for desk setups, living rooms, and studios.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 105,
      slug: 'amoled-ultra-smart-watch-dual-straps',
      title: 'AMOLED Ultra Titanium Smart Watch + 2 Straps',
      brand: 'ChronoFit',
      sku: 'FE-105',
      category_slug: 'shoes-accessories',
      subcategory: 'Smartwatches',
      price_etb: 4900,
      old_price_etb: 6000,
      wholesale_price_etb: 3700,
      moq: 6,
      stock: 19,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_watch_1795604608033.jpg',
      emoji: '⌚',
      tag: 'Trending',
      description: 'Always-on AMOLED display, Bluetooth calling, heart-rate and sleep monitoring, and 7-day battery life with woven and leather straps.',
      is_featured: 1,
      is_sponsored: 1,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 106,
      slug: 'portable-mini-thermal-inkless-pocket-printer',
      title: 'Portable Mini Thermal Inkless Pocket Printer',
      brand: 'PrintGo',
      sku: 'FE-106',
      category_slug: 'unique-gadgets',
      subcategory: 'Smart Printers',
      price_etb: 3400,
      old_price_etb: 4100,
      wholesale_price_etb: 2600,
      moq: 10,
      stock: 14,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
      emoji: '🖨️',
      tag: 'Zero Ink',
      description: 'Print study notes, shipping labels, receipts, and stickers directly from your smartphone over Bluetooth without ink cartridges.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 107,
      slug: '4k-android-smart-tv-streaming-stick',
      title: '4K Android Smart TV Streaming Stick + Voice Remote',
      brand: 'StreamBox',
      sku: 'FE-107',
      category_slug: 'electronics-gadgets',
      subcategory: 'Streaming Devices',
      price_etb: 5800,
      old_price_etb: 6800,
      wholesale_price_etb: 4500,
      moq: 6,
      stock: 12,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/hero_ethio_marketplace_1795604606003.jpg',
      emoji: '📺',
      tag: 'Smart TV',
      description: 'Upgrade any HDMI television into a responsive 4K Smart TV with casting, streaming apps, and voice search remote.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 108,
      slug: 'ergonomic-foldable-aluminum-laptop-stand',
      title: 'Ergonomic Brushed Aluminum Laptop Stand',
      brand: 'DeskCraft',
      sku: 'FE-108',
      category_slug: 'computers-technology',
      subcategory: 'Workstation Stands',
      price_etb: 1650,
      old_price_etb: 2100,
      wholesale_price_etb: 1150,
      moq: 12,
      stock: 42,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '💻',
      tag: 'Work Smarter',
      description: '6-level adjustable cooling aluminum riser for 10 to 16-inch laptops that improves posture and airflow.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 109,
      slug: '3-in-1-cordless-car-vacuum-air-blower',
      title: '3-in-1 Cordless Car Vacuum & Air Blower',
      brand: 'AutoClean',
      sku: 'FE-109',
      category_slug: 'automotive-motorcycle',
      subcategory: 'Car Care',
      price_etb: 3100,
      old_price_etb: 3800,
      wholesale_price_etb: 2400,
      moq: 8,
      stock: 15,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
      emoji: '🚘',
      tag: 'Auto Essential',
      description: 'High-suction USB-C rechargeable handheld car vacuum and dust blower for interiors, seats, and keyboards.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 110,
      slug: '65w-gan-fast-wall-charger',
      title: '65W GaN Fast Wall Charger (2x USB-C + USB-A)',
      brand: 'VoltGaN',
      sku: 'FE-110',
      category_slug: 'smartphones-accessories',
      subcategory: 'Power Adapters',
      price_etb: 2400,
      old_price_etb: 2900,
      wholesale_price_etb: 1800,
      moq: 15,
      stock: 38,
      condition: 'Brand New',
      city: 'Hawassa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_charging_dock_1795604607987.jpg',
      emoji: '⚡',
      tag: 'Fast Charge',
      description: 'Compact Gallium Nitride 65W charger engineered to power USB-C laptops, iPhones, and Samsung devices safely.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 111,
      slug: 'rechargeable-automatic-water-dispenser-pump',
      title: 'Rechargeable Automatic Touchless Water Dispenser Pump',
      brand: 'PureFlow',
      sku: 'FE-111',
      category_slug: 'home-appliances',
      subcategory: 'Water Dispensers',
      price_etb: 1150,
      old_price_etb: 1650,
      wholesale_price_etb: 850,
      moq: 20,
      stock: 48,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '💧',
      tag: 'Under $10',
      description: 'Fits standard 20L water jars with one-touch dispensing and long-lasting USB rechargeable battery for homes and offices.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 112,
      slug: 'solar-usbc-rechargeable-emergency-lantern',
      title: 'Solar & USB-C Rechargeable Emergency Lantern',
      brand: 'SunBeam ET',
      sku: 'FE-112',
      category_slug: 'construction-materials',
      subcategory: 'Solar Lighting',
      price_etb: 2600,
      old_price_etb: 3200,
      wholesale_price_etb: 1950,
      moq: 12,
      stock: 30,
      condition: 'Brand New',
      city: 'Bahir Dar',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '🔦',
      tag: 'Power Backup',
      description: 'Bright LED lantern with built-in solar panel and phone power-bank output for homes, farms, and field trips.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    // Ethiopian local & international wholesale / digital / multi-category expansion
    {
      id: 113,
      slug: 'handcrafted-black-clay-jebena-coffee-ceremony-set',
      title: 'Handcrafted Ethiopian Black Clay Jebena & Cup Set',
      brand: 'Shewa Artisan Guild',
      sku: 'FE-113',
      category_slug: 'art-handmade',
      subcategory: 'Ceramics',
      price_etb: 2850,
      old_price_etb: 3400,
      wholesale_price_etb: 2100,
      moq: 10,
      stock: 25,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/hero_ethio_marketplace_1795604606003.jpg',
      emoji: '☕',
      tag: 'Ethiopian Made',
      description: 'Authentic kiln-fired Ethiopian clay jebena with woven straw mat and matching espresso cups, export-packed for global delivery.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 114,
      slug: 'yirgacheffe-grade-1-specialty-coffee-lot-wholesale',
      title: 'Yirgacheffe Grade-1 Washed Coffee Beans (5kg / Export Bulk)',
      brand: 'Gedeb Highlands Co-op',
      sku: 'FE-114',
      category_slug: 'agriculture-farming',
      subcategory: 'Specialty Coffee',
      price_etb: 6400,
      old_price_etb: null,
      wholesale_price_etb: 5100,
      moq: 20,
      stock: 80,
      condition: 'Brand New',
      city: 'Hawassa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/hero_ethio_marketplace_1795604606003.jpg',
      emoji: '🌱',
      tag: 'Export Grade',
      description: 'Single-origin Grade 1 Yirgacheffe green or medium-roast coffee beans with floral bergamot notes. Available for local cafes and international wholesale.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 115,
      slug: 'handwoven-cotton-geometric-table-runner-shawl',
      title: 'Handwoven Ethiopian Cotton Geometric Runner & Throw',
      brand: 'Dorze Weavers Studio',
      sku: 'FE-115',
      category_slug: 'fashion-clothing',
      subcategory: 'Handwoven Textiles',
      price_etb: 3200,
      old_price_etb: 3900,
      wholesale_price_etb: 2350,
      moq: 15,
      stock: 22,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/hero_ethio_marketplace_1795604606003.jpg',
      emoji: '🧵',
      tag: 'Artisan Craft',
      description: 'Loom-woven pure Ethiopian highland cotton textile featuring traditional geometric embroidery in indigo, crimson, and gold.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 116,
      slug: 'ethiopian-ecommerce-accounting-inventory-toolkit-digital',
      title: 'Ethiopian SME Inventory, VAT & Retail POS Template Pack (Digital)',
      brand: 'Addis Digital Systems',
      sku: 'FE-116',
      category_slug: 'digital-products',
      subcategory: 'Business Templates',
      price_etb: 950,
      old_price_etb: 1400,
      wholesale_price_etb: null,
      moq: 1,
      stock: 999,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '📄',
      tag: 'Instant Download',
      description: 'Automated Excel & Google Sheets toolkit with ETB/USD conversion, 15% VAT calculation, supplier purchase orders, and profit ledger.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 1,
      digital_delivery_note: 'Download Link Ready: /api/digital/download/FE-116 — Includes XLSX + Google Sheets Template + Setup PDF.',
      affiliate_url: '',
    },
    {
      id: 117,
      slug: '5kw-hybrid-solar-inverter-mppt-industrial-kit',
      title: '5kW Hybrid Pure Sine Wave Solar Inverter (MPPT 48V)',
      brand: 'Helios Power Systems',
      sku: 'FE-117',
      category_slug: 'industrial-equipment',
      subcategory: 'Solar & Power',
      price_etb: 68500,
      old_price_etb: 75000,
      wholesale_price_etb: 59000,
      moq: 3,
      stock: 7,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
      emoji: '🔌',
      tag: 'Wholesale Ready',
      description: 'Commercial-grade 5kW hybrid inverter with built-in 100A MPPT solar charge controller for clinics, offices, and agro-processing.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 118,
      slug: 'cold-pressed-moringa-frankincense-skincare-elixir',
      title: 'Ethiopian Frankincense & Moringa Cold-Pressed Facial Serum',
      brand: 'Rift Valley Botanicals',
      sku: 'FE-118',
      category_slug: 'beauty-personal-care',
      subcategory: 'Organic Skincare',
      price_etb: 1100,
      old_price_etb: 1450,
      wholesale_price_etb: 780,
      moq: 24,
      stock: 40,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '🌿',
      tag: 'Under $10',
      description: '100% pure cold-pressed Ethiopian moringa seed oil infused with Tigray boswellia frankincense resin in UV amber glass.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 119,
      slug: 'executive-ergonomic-mesh-office-chair-lumbar',
      title: 'Executive Mesh Ergonomic Office Chair with Adjustable Lumbar',
      brand: 'WorkWell Addis',
      sku: 'FE-119',
      category_slug: 'office-equipment',
      subcategory: 'Office Seating',
      price_etb: 14800,
      old_price_etb: 17500,
      wholesale_price_etb: 11900,
      moq: 5,
      stock: 11,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
      emoji: '🪑',
      tag: 'Office Bulk',
      description: 'Breathable tension mesh office chair with 3D armrests, tilt lock, and heavy-duty aluminum base for teams and home offices.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 120,
      slug: 'wholesale-usb-c-fast-cable-retail-pack-50pcs',
      title: 'Wholesale Braided USB-C 100W Cables (Box of 50 Units)',
      brand: 'VoltGaN Wholesale',
      sku: 'FE-120',
      category_slug: 'wholesale-bulk',
      subcategory: 'Bulk Electronics',
      price_etb: 18500,
      old_price_etb: 22500,
      wholesale_price_etb: 16500,
      moq: 2,
      stock: 20,
      condition: 'Brand New',
      city: 'Adama',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_charging_dock_1795604607987.jpg',
      emoji: '📦',
      tag: 'Bulk Lot',
      description: 'Retail-ready 50-piece master carton of 1.5m nylon braided 100W PD cables for electronics shops across Ethiopia.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 121,
      slug: 'stainless-steel-pour-over-kettle-coffee-scale-kit',
      title: 'Gooseneck Pour-Over Kettle & Digital Precision Coffee Scale',
      brand: 'BunaLab',
      sku: 'FE-121',
      category_slug: 'kitchen-household',
      subcategory: 'Coffee Gear',
      price_etb: 4200,
      old_price_etb: 5000,
      wholesale_price_etb: 3150,
      moq: 6,
      stock: 14,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/hero_ethio_marketplace_1795604606003.jpg',
      emoji: '🫖',
      tag: 'Cafe Pick',
      description: 'Matte stainless gooseneck kettle paired with a 0.1g timer coffee scale for specialty Ethiopian pour-over brewing.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
    {
      id: 122,
      slug: 'amharic-english-kids-stem-robotics-starter-kit',
      title: 'STEM Programmable Robotics & Circuit Explorer Kit',
      brand: 'BrightMinds',
      sku: 'FE-122',
      category_slug: 'toys-entertainment',
      subcategory: 'STEM Kits',
      price_etb: 3900,
      old_price_etb: 4600,
      wholesale_price_etb: 2950,
      moq: 10,
      stock: 16,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
      emoji: '🤖',
      tag: 'STEM Gift',
      description: 'Hands-on snap-together solar and battery robotics kit teaching electronics and coding fundamentals for ages 8+.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
    },
  ];

  const stmt = db.prepare(`
    INSERT INTO products (
      id, slug, title, brand, sku, category_slug, subcategory,
      price_etb, old_price_etb, wholesale_price_etb, moq, stock,
      condition, city, country, origin_type, image_url, emoji, tag,
      description, is_featured, is_sponsored, is_digital, digital_delivery_note, affiliate_url
    ) VALUES (
      @id, @slug, @title, @brand, @sku, @category_slug, @subcategory,
      @price_etb, @old_price_etb, @wholesale_price_etb, @moq, @stock,
      @condition, @city, @country, @origin_type, @image_url, @emoji, @tag,
      @description, @is_featured, @is_sponsored, @is_digital, @digital_delivery_note, @affiliate_url
    )
  `);

  const insertMany = db.transaction(() => {
    for (const p of products) {
      stmt.run(p);
    }
  });
  insertMany();
}

function seedShowcaseProducts(): void {
  const showcase = [
    {
      id: 123,
      slug: 'abyssinian-gold-yirgacheffe-coffee-berbere-export-box',
      title: 'Abyssinian Gold Yirgacheffe Coffee & Berbere Spice Export Pack',
      brand: 'Abyssinian Gold',
      sku: 'FE-123',
      category_slug: 'coffee-spices',
      subcategory: 'Coffee & Spices',
      price_etb: 3850,
      old_price_etb: 4500,
      wholesale_price_etb: 2950,
      moq: 10,
      stock: 45,
      condition: 'Brand New',
      city: 'Bole, Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_coffee_spices_1795614471843.jpg',
      emoji: '☕',
      tag: 'Export Ready',
      description:
        'Single-origin washed Yirgacheffe 1kg whole bean roast paired with small-batch sun-dried Ethiopian berbere spice blend. Sealed for local courier and worldwide air cargo.',
      is_featured: 1,
      is_sponsored: 1,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
      listing_type: 'retail',
      promotion_tier: 'top_category',
    },
    {
      id: 124,
      slug: '2025-compact-city-electric-crossover-addis-ababa',
      title: '2025 Compact City Electric Crossover EV (400km Range)',
      brand: 'Addis EV Mobility',
      sku: 'FE-124',
      category_slug: 'vehicles',
      subcategory: 'Electric Vehicles',
      price_etb: 3250000,
      old_price_etb: 3450000,
      wholesale_price_etb: null,
      moq: 1,
      stock: 3,
      condition: 'Brand New',
      city: 'Bole, Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'global',
      image_url: '/src/assets/images/prod_electric_suv_1795614472412.jpg',
      emoji: '🚗',
      tag: 'Zero Duty EV',
      description:
        'Customs-cleared electric compact SUV ready in Bole showroom with 400km range, 7kW home wallbox charger, 360 camera, and Ethiopian warranty support.',
      is_featured: 1,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
      listing_type: 'classified',
      promotion_tier: 'highlight',
    },
    {
      id: 125,
      slug: 'bole-atlas-modern-3-bedroom-furnished-apartment',
      title: 'Bole Atlas Furnished 3-Bedroom Luxury Residence (Monthly / Sale)',
      brand: 'Addis Prime Realty',
      sku: 'FE-125',
      category_slug: 'real-estate',
      subcategory: 'Apartments',
      price_etb: 145000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Brand New',
      city: 'Bole, Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_modern_apartment_1795614472254.jpg',
      emoji: '🏢',
      tag: 'Bole Prime',
      description:
        'Bright corner 3-bedroom residence in Bole Atlas featuring floor-to-ceiling skyline views, backup generator, high-speed fiber internet, and 24/7 security.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
      listing_type: 'classified',
      promotion_tier: 'none',
    },
    {
      id: 126,
      slug: 'certified-rooftop-solar-inverter-installation-service',
      title: 'Certified Rooftop Solar & Hybrid Inverter Installation Service',
      brand: 'Helios Engineering ET',
      sku: 'FE-126',
      category_slug: 'local-services',
      subcategory: 'Solar & Electrical',
      price_etb: 9500,
      old_price_etb: 11500,
      wholesale_price_etb: null,
      moq: 1,
      stock: 20,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_local_services_1795614473485.jpg',
      emoji: '🛠️',
      tag: 'Certified Team',
      description:
        'On-site solar assessment, roof mounting, MPPT inverter wiring, and lithium battery commissioning across Addis Ababa, Hawassa, Adama, and Bahir Dar.',
      is_featured: 0,
      is_sponsored: 0,
      is_digital: 0,
      digital_delivery_note: '',
      affiliate_url: '',
      listing_type: 'classified',
      promotion_tier: 'none',
    },
  ];

  const stmt = db.prepare(`
    INSERT OR IGNORE INTO products (
      id, slug, title, brand, sku, category_slug, subcategory,
      price_etb, old_price_etb, wholesale_price_etb, moq, stock,
      condition, city, country, origin_type, image_url, emoji, tag,
      description, is_featured, is_sponsored, is_digital, digital_delivery_note, affiliate_url,
      listing_type, promotion_tier
    ) VALUES (
      @id, @slug, @title, @brand, @sku, @category_slug, @subcategory,
      @price_etb, @old_price_etb, @wholesale_price_etb, @moq, @stock,
      @condition, @city, @country, @origin_type, @image_url, @emoji, @tag,
      @description, @is_featured, @is_sponsored, @is_digital, @digital_delivery_note, @affiliate_url,
      @listing_type, @promotion_tier
    )
  `);

  const tx = db.transaction(() => {
    for (const item of showcase) {
      stmt.run(item);
    }
  });
  tx();
}

function seedRequestedCatalogListings(): void {
  const listings = [
    {
      slug: 'fe-veh-001-2023-toyota-hilux-adventure-double-cabin',
      sku: 'FE-VEH-001',
      title: '2023 Toyota Hilux Adventure (Double Cabin)',
      title_am: '2023 ቶዮታ ሃይሉክስ አድቬንቸር (ደብል ካቢን)',
      brand: 'Toyota',
      model: 'Hilux Adventure Double Cabin',
      category_slug: 'vehicles',
      subcategory: 'Pickups & 4x4',
      price_etb: 19200000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Clean / Urgent Sale',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/hilux_adventure_2023_1795778355341.jpg',
      emoji: '🚙',
      tag: 'Urgent Sale',
      description:
        'Urgent sale clean 2023 Toyota Hilux Adventure Double Cabin, automatic, 18,000 km, Code 2 (AA) plate, 19,200,000 ETB fixed price. Dual-channel WhatsApp & Telegram inquiry routing via 0900094852.',
      description_am:
        'አስቸኳይ የሚሸጥ 2023 Toyota Hilux Adventure Double Cabin፣ Automatic፣ 18ሺ km፣ ኮድ 2 (AA)፣ 19,200,000 ብር Fixed Price።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2023' },
        { label: 'Transmission', value: 'Automatic' },
        { label: 'Mileage', value: '18,000 km' },
        { label: 'Plate', value: 'Code 2 (AA)' },
        { label: 'Condition', value: 'Clean / Urgent Sale' },
        { label: 'Pricing', value: 'Fixed Price (19,200,000 ETB)' },
        { label: 'Contact Phone', value: '0911222066' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Addis Ababa Inspection & Name Transfer Ready',
      listing_type: 'classified',
      negotiable: 0,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'FINDIT Auto Verified',
      seller_phone: '0911222066',
    },
    {
      slug: 'fe-ind-002-industrial-iveco-diesel-generator-400kva',
      sku: 'FE-IND-002',
      title: 'Industrial Iveco Diesel Generator 400 kVA / 320 kW (Cursor 13 TE3A1)',
      title_am: 'የኢንዱስትሪ Iveco ዲዝል ጄነሬተር 400 kVA / 320 kW (Cursor 13 TE3A1)',
      brand: 'FPT Iveco / F.lli Stamegna',
      model: 'Cursor 13 TE3A1',
      category_slug: 'industrial-equipment',
      subcategory: 'Generators & Power',
      price_etb: 7500000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Used - 1,500 hrs',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/iveco_generator_400kva_1795778357021.jpg',
      emoji: '⚡',
      tag: 'Silent 400 kVA',
      description:
        'F.lli Stamegna S.n.c. 400 kVA / 320 kW sound-attenuated industrial diesel generator (Serial 0710Q371799, 400/230 V), FPT Iveco Cursor 13 TE3A1 engine (Italian brand made in France), 2007 model with 1,500 operating hours. Fixed price 7,500,000 ETB.',
      description_am:
        '400 kVA / 320 kW ድምፅ አልባ የኢንዱስትሪ Iveco Cursor 13 TE3A1 ዲዝል ጄነሬተር፣ 2007 ሞዴል፣ 1,500 ሰዓት ብቻ የሰራ፣ 400/230 V፣ 7,500,000 ብር Fixed Price።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2007' },
        { label: 'Operating Hours', value: '1,500 hours' },
        { label: 'Engine', value: 'FPT Iveco Cursor 13 TE3A1' },
        { label: 'Output / Voltage', value: '400 kVA / 320 kW · 400/230 V' },
        { label: 'Builder / Serial', value: 'F.lli Stamegna S.n.c. · 0710Q371799' },
        { label: 'Origin', value: 'Italian brand made in France' },
        { label: 'Enclosure', value: 'Sound-attenuated / Silent' },
        { label: 'Pricing', value: 'Fixed Price (7,500,000 ETB)' },
        { label: 'Contact Phone', value: '0911222066' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Addis Ababa Warehouse Inspection & Crane Loading Coordination',
      listing_type: 'classified',
      negotiable: 0,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'FINDIT Industrial Power',
      seller_phone: '0911222066',
    },
    {
      slug: 'fe-veh-003-2022-peugeot-5008-gt-line-7-seater',
      sku: 'FE-VEH-003',
      title: '2022 Peugeot 5008 GT Line (7-Seater SUV)',
      title_am: '2022 ፔጆ 5008 GT Line (ባለ 7 መቀመጫ SUV)',
      brand: 'Peugeot',
      model: '5008 GT Line',
      category_slug: 'vehicles',
      subcategory: 'SUVs & Crossovers',
      price_etb: 4900000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Excellent (Full Option)',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/peugeot_5008_gtline_1795778355855.jpg',
      emoji: '🚘',
      tag: 'Full Option SUV',
      description:
        'Excellent full-option 2022 Peugeot 5008 GT Line 7-seater SUV, benzine, 8-speed automatic transmission, 54,000 km, plate 2 C16***, cash payment 4,900,000 ETB.',
      description_am:
        'እጅግ በጣም ንፁህ 2022 Peugeot 5008 GT Line ባለ 7 መቀመጫ SUV፣ ቤንዚን፣ 8-ፍጥነት Automatic፣ 54,000 km፣ ታርጋ 2 C16***፣ በካሽ 4,900,000 ብር።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2022' },
        { label: 'Transmission', value: '8-Speed Automatic' },
        { label: 'Mileage', value: '54,000 km' },
        { label: 'Fuel', value: 'Benzine' },
        { label: 'Body Type', value: 'SUV (7 seats)' },
        { label: 'Plate', value: '2 C16***' },
        { label: 'Condition', value: 'Excellent (Full Option)' },
        { label: 'Payment', value: 'Cash' },
        { label: 'Contact Phone', value: '0911222066' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Addis Ababa Viewing & Physical Inspection',
      listing_type: 'classified',
      negotiable: 0,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'FINDIT Auto Verified',
      seller_phone: '0911222066',
    },
    {
      slug: 'fe-re-004-kality-cheraliya-commercial-building',
      sku: 'FE-RE-004',
      title: 'Commercial Building for Sale — Kality Cheraliya (Asphalt Frontage)',
      title_am: 'ለንግድ የሚሆን ህንፃ ሽያጭ — ቃሊቲ ቸራሊያ (አስፋልት ፊት ለፊት)',
      brand: 'Kality Prime Realty',
      model: 'G+3 Front / G+4 Rear',
      category_slug: 'real-estate',
      subcategory: 'Commercial Buildings',
      price_etb: 145000000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Active Commercial Tenant',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/kality_commercial_building_1795778358038.jpg',
      emoji: '🏢',
      tag: 'Verified Commercial',
      description:
        'Asphalt-frontage commercial building for sale in Kality Cheraliya, Addis Ababa: 500 m² plot (+150 m² extendable), G+3 front / G+4 rear structure with 70 shops, ground-floor bank tenant, and dedicated parking. Listed upfront at 145,000,000 ETB (Negotiable). Call 0911222066 / 0911260593 or Admin Desk 0900094852.',
      description_am:
        'በቃሊቲ ቸራሊያ አስፋልት ዳር 500 ካሬ ሜትር (+150 ካሬ መስፋፋት የሚችል)፣ ከፊት G+3 ከኋላ G+4፣ 70 ሱቆች፣ ከስር የባንክ ተከራይ እና የመኪና ማቆሚያ ያለው የንግድ ህንፃ። ዋጋ 145,000,000 ብር (በድርድር)።',
      specs_json: JSON.stringify([
        { label: 'Location', value: 'Kality Cheraliya (Asphalt frontage), Addis Ababa' },
        { label: 'Area', value: '500 m² + 150 m² extendable' },
        { label: 'Structure', value: 'G+3 front / G+4 rear' },
        { label: 'Units & Tenants', value: '70 shops + ground floor bank tenant + parking' },
        { label: 'Pricing', value: '145,000,000 ETB (Negotiable)' },
        { label: 'Contact Phones', value: '0911222066 / 0911260593' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'On-Site Property Tour & Title Deed Verification',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'FINDIT Real Estate Desk',
      seller_phone: '0911222066',
    },
    {
      slug: 'fe-elc-005-43-inch-konka-smart-tv',
      sku: 'FE-ELC-005',
      title: '43-Inch Konka Smart TV',
      title_am: '43 ኢንች ኮንካ ስማርት ቲቪ (Konka Smart TV)',
      brand: 'Konka',
      model: '43-Inch Smart TV',
      category_slug: 'electronics-gadgets',
      subcategory: 'Smart TVs',
      price_etb: 35000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Slightly Used',
      city: 'Figa, Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/konka_smart_tv_43_1795778357132.jpg',
      emoji: '📺',
      tag: 'Slightly Used',
      description:
        'Clean slightly used 43-inch Konka Smart TV located in Figa, Addis Ababa. 35,000 ETB. Direct seller contact 0985427286 / @adeyused (t.me/adeymarket3) or admin desk 0900094852.',
      description_am:
        'በጣም ንፁህ በጥቂቱ ያገለገለ 43 ኢንች Konka Smart TV በፊጋ አዲስ አበባ። ዋጋ 35,000 ብር።',
      specs_json: JSON.stringify([
        { label: 'Screen Size', value: '43-Inch Smart TV' },
        { label: 'Condition', value: 'Slightly Used' },
        { label: 'Location', value: 'Figa, Addis Ababa' },
        { label: 'Contact Phone', value: '0985427286' },
        { label: 'Telegram Handle', value: '@adeyused' },
        { label: 'Telegram Channel', value: 'https://t.me/adeymarket3' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Figa Addis Ababa Pickup or Same-Day Courier',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 0,
      is_sponsored: 0,
      seller_name: 'Adey Used Market',
      seller_phone: '0985427286',
    },
    {
      slug: 'fe-veh-006-2001-11-toyota-platz',
      sku: 'FE-VEH-006',
      title: '2001/11 Toyota Platz',
      title_am: '2001/11 ቶዮታ ፕላትዝ (Toyota Platz)',
      brand: 'Toyota',
      model: 'Platz (2001/11)',
      category_slug: 'vehicles',
      subcategory: 'Sedans',
      price_etb: 1900000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Very Excellent (Engine Renewed)',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/toyota_platz_sedan_1795778359099.jpg',
      emoji: '🚗',
      tag: '2% Commission',
      description:
        '2001/11 Toyota Platz automatic sedan, Code 2 plate, very excellent condition with renewed engine (ሞተር አድሰዋል). 1,900,000 ETB (2% commission). Contacts: 0993306604 / 0906946733 · t.me/Enatcar3 · Admin Desk 0900094852.',
      description_am:
        '2001/11 Toyota Platz Automatic፣ ኮድ 2፣ ሞተር አድሰዋል በጣም ንፁህ። ዋጋ 1,900,000 ብር (2% ኮሚሽን)።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2001/11' },
        { label: 'Transmission', value: 'Automatic' },
        { label: 'Plate', value: 'Code 2' },
        { label: 'Condition', value: 'Very Excellent (ሞተር አድሰዋል)' },
        { label: 'Terms', value: '2% Commission' },
        { label: 'Contact Phones', value: '0993306604 / 0906946733' },
        { label: 'Telegram Channel', value: 'https://t.me/Enatcar3' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Addis Ababa Inspection & Libre Verification',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 0,
      is_sponsored: 0,
      seller_name: 'Enat Car Market',
      seller_phone: '0993306604',
    },
    {
      slug: 'fe-veh-007-2008-kinjit-public-bus-isuzu',
      sku: 'FE-VEH-007',
      title: '2008 Kinjit Public Bus (Isuzu / Big Mekina)',
      title_am: '2008 ቅንጅት የህዝብ አውቶቡስ (Isuzu / Big Mekina)',
      brand: 'Isuzu / Kinjit',
      model: '2008 Public Bus',
      category_slug: 'vehicles',
      subcategory: 'Buses & Commercial',
      price_etb: 3500000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Clean / Inspection Ready',
      city: 'Mojo',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/kinjit_public_bus_1795778358549.jpg',
      emoji: '🚌',
      tag: 'Negotiable',
      description:
        '2008 Kinjit Public Bus (Isuzu / Big Mekina) in Mojo, manual transmission, Plate 3 Oromia 9***, clean chassis, body & drivetrain, inspection and name transfer ready (ይፈተሻል / ስም ይዞራል). Agent: Henok Kebede Gebre. 3,500,000 ETB negotiable (2% commission).',
      description_am:
        '2008 ቅንጅት የህዝብ ማመላለሻ አውቶቡስ (ሞጆ)፣ Manual፣ ታርጋ 3 ኦሮሚያ 9***፣ ንፁህ ቻሲስ እና ቦዲ፣ ይፈተሻል / ስም ይዞራል። 3,500,000 ብር (በድርድር / 2% ኮሚሽን)።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2008' },
        { label: 'Transmission', value: 'Manual' },
        { label: 'Plate', value: '3 Oromia 9***' },
        { label: 'Location', value: 'Mojo' },
        { label: 'Condition', value: 'Clean chassis/body/drivetrain (ይፈተሻል / ስም ይዞራል)' },
        { label: 'Terms', value: 'Negotiable / 2% Commission' },
        { label: 'Agent', value: 'Henok Kebede Gebre' },
        { label: 'Contact Phones', value: '0912605665 / 0962069119' },
        { label: 'Telegram Channel', value: 'https://telegram.me/bigmekina' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Mojo Inspection & Title Transfer Ready',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Henok Kebede Gebre (Big Mekina)',
      seller_phone: '0912605665',
    },
    {
      slug: 'fe-veh-008-2022-suzuki-s-presso',
      sku: 'FE-VEH-008',
      title: '2022 Suzuki S-Presso (Bank 1.6M Amigos / Cash 2.1M)',
      title_am: '2022 ሱዙኪ ኤስ-ፕሬሶ (Suzuki S-Presso) — ባንክ 1.6 ሚሊዮን አሚጎስ',
      brand: 'Suzuki',
      model: 'S-Presso',
      category_slug: 'vehicles',
      subcategory: 'Hatchbacks & Compact Cars',
      price_etb: 3700000,
      old_price_etb: null,
      wholesale_price_etb: null,
      moq: 1,
      stock: 1,
      condition: 'Clean / Scratch-Free (በመጠኑ ያገለገለ)',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/assets/aistudio/FB_IMG_1795790836182_39064527.jpg',
      emoji: '🚗',
      tag: 'Bank + Cash · 2% Comm',
      description:
        '2022 Suzuki S-Presso 1.0L (998cc) 3-cylinder benzine, 5-speed manual, 180mm ground clearance, 5 seats, 27L tank (19 km/L), 26,500 km, Plate 2-A.A-C13*** transferable, scratch-free like-new condition. Total price 3,700,000 ETB (Cash in hand 2,100,000 ETB + Amigos bank loan 1,600,000 ETB at 36,000 ETB/month, negotiable, 2% commission). Contact Tesfu Car Network: 0919 910 121 / t.me/tesfucarnetwork or Admin Desk 0900094852.',
      description_am:
        '2022 Suzuki S-Presso 1.0L (998cc) 3-ሲሊንደር ቤንዚን፣ 5-ፍጥነት ማኑዋል፣ 180 ሚሜ የመሬት ከፍታ፣ 5 መቀመጫ፣ 26,500 ኪ.ሜ፣ ሰሌዳ 2-A.A-C13*** ከተላላፊ፣ ምንም ጭረት የሌለው። አጠቃላይ ዋጋ 3,700,000 ብር (ካሽ 2,100,000 + ባንክ 1,600,000 አሚጎስ / ወርሀዊ 36,000 ብር፣ ቀርበው መደራደር ይችላሉ፣ 2% ኮሚሽን)።',
      specs_json: JSON.stringify([
        { label: 'Year', value: '2022' },
        { label: 'Engine', value: '1.0L (998cc) · 3-Cylinder Benzine' },
        { label: 'Transmission', value: '5-Speed Manual' },
        { label: 'Fuel Economy & Tank', value: '19 km/L · 27 Liters' },
        { label: 'Ground Clearance & Seats', value: '180 mm · 5 Seats (incl. driver)' },
        { label: 'Mileage', value: '26,500 km' },
        { label: 'Plate', value: '2 - A.A - C13*** (ከተላላፊ / Transferable)' },
        { label: 'Condition', value: 'Scratch-free, moderately used like new' },
        { label: 'Total Price', value: '3,700,000 ETB (Negotiable)' },
        { label: 'Cash in Hand', value: '2,100,000 ETB' },
        { label: 'Bank Loan (Amigos)', value: '1,600,000 ETB · 36,000 ETB/month' },
        { label: 'Commission', value: '2% Commission' },
        { label: 'Seller', value: 'Tesfu Car Network (ተስፉ መኪና ገዢ እና ሻጭ አገናኝ)' },
        { label: 'Contact Phone', value: '0919910121' },
        { label: 'Telegram Channel', value: 'https://t.me/tesfucarnetwork' },
        { label: 'Facebook Page', value: 'https://www.facebook.com/share/187BgbUUeb/' },
        { label: 'Admin Routing (WA/TG)', value: '0900094852' },
      ]),
      delivery_options: 'Addis Ababa Inspection, Amigos Bank Transfer & Libre Handover',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Tesfu Car Network',
      seller_phone: '0919910121',
    },
    {
      slug: 'fe-veh-009-2026-wuling-ev-smart-crossover',
      sku: 'FE-VEH-009',
      title: '2026 Wuling EV Electric Crossover (Zero KM · Addis Ready)',
      title_am: '2026 ዉሊንግ ኢቪ (Wuling EV) ሙሉ በሙሉ ኤሌክትሪክ መኪና — ዜሮ ኪሎሜትር',
      brand: 'Wuling',
      model: '2026 EV Smart Crossover (410km Range)',
      category_slug: 'vehicles',
      subcategory: 'Electric Vehicles',
      price_etb: 6650000,
      old_price_etb: 6950000,
      wholesale_price_etb: null,
      moq: 1,
      stock: 3,
      condition: 'Brand New (Zero KM)',
      city: 'Bole, Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/prod_electric_suv_1795614472412.jpg',
      emoji: '⚡',
      tag: 'Zero KM EV · 2% Comm',
      description:
        'Featured Deal ready for immediate handover in Addis Ababa! 2026 Wuling EV 100% Electric Crossover, Zero KM brand new, 410 km range, 30-min fast charging, 360-degree vision camera, smart touch infotainment with Apple CarPlay/Android, 7kW home charger included, full duty-free customs clearance. Libre transfer & inspection ready in Bole Addis Ababa showroom. Total price 6,650,000 ETB. Promoters earn 2% (133,000 ETB) referral commission. Direct desk: 0716904480 / WhatsApp 251716904480.',
      description_am:
        'በአዲስ አበባ ዝግጁ የሆነ 2026 ዉሊንግ ኢቪ (Wuling EV) 100% ሙሉ በሙሉ ኤሌክትሪክ መኪና። ዜሮ ኪሎሜትር፣ 410 ኪ.ሜ በአንድ ቻርጅ፣ ፈጣን ቻርጀር፣ የቤት 7kW ቻርጀር፣ 360 ካሜራ። ቀረጥ የተከፈለበት እና ሊብሬው ዝግጁ የሆነ። ዋጋ 6,650,000 ብር። አስተዋዋቂዎች 2% (133,000 ብር) ኮሚሽን ያገኛሉ። ቀጥታ ይደውሉ፡ 0716904480 ወይም በዋትስአፕ ያግኙን።',
      specs_json: JSON.stringify([
        { label: 'Year & Model', value: '2026 Wuling EV Smart Crossover' },
        { label: 'Condition & Mileage', value: 'Brand New · Zero KM (0 km)' },
        { label: 'Range', value: '410 km per single charge' },
        { label: 'Charging', value: '30-min DC Fast Charge + 7kW Home Wallbox' },
        { label: 'Location', value: 'Bole, Addis Ababa Showroom' },
        { label: 'Price', value: '6,650,000 ETB (Immediate Libre Transfer)' },
        { label: 'Referral Commission', value: '2% Payout (133,000 ETB)' },
        { label: 'Direct Desk & WhatsApp', value: '0716904480 / 251716904480' },
      ]),
      delivery_options: 'Bole Showroom Inspection, Immediate Title Transfer & Libre Handover',
      listing_type: 'classified',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 1,
      seller_name: 'FINDIT Auto Verified Showroom',
      seller_phone: '0716904480',
    },
    {
      slug: 'fe-mkt-001-fiji-ethiopia-highland-artesian-water',
      sku: 'FE-MKT-001',
      title: 'Fiji Ethiopia — Highland Artesian Mineral Water (12 × 750ml)',
      title_am: 'ፊጂ ኢትዮጵያ — የደጋማ አካባቢ የተፈጥሮ ማዕድን ውኃ (12 × 750ml)',
      brand: 'Ethiopian Highland Springs',
      model: '750ml Crystal Square Case',
      category_slug: 'kitchen-household',
      subcategory: 'Artisan Beverages',
      price_etb: 1850,
      old_price_etb: 2200,
      wholesale_price_etb: 1500,
      moq: 10,
      stock: 120,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/market_fiji_ethiopia_water_1796055120819.jpg',
      emoji: '💧',
      tag: 'In Stock',
      description:
        'Bottled at the source in the pristine Ethiopian highlands near Arba Minch 40 Springs. Naturally filtered through volcanic mineral rock for crisp alkalinity and pure hydration. Available for Addis Ababa same-day delivery and hotel/corporate wholesale.',
      description_am:
        'ከአርባምንጭ 40 ምንጮች እና ደጋማ አካባቢ በቀጥታ የተቀዳ የተፈጥሮ ማዕድን ውኃ። ለሆቴሎች፣ ለቢሮዎች እና ለቤት አገልግሎት ዝግጁ።',
      specs_json: JSON.stringify([
        { label: 'Volume', value: 'Case of 12 × 750ml Crystal Square Bottles' },
        { label: 'Source', value: 'Ethiopian Highland Artesian Aquifer (Arba Minch)' },
        { label: 'pH Level', value: '7.7 Natural Alkaline Balance' },
        { label: 'Wholesale MOQ', value: '10 Cases (1,500 ETB / Case)' },
      ]),
      delivery_options: 'Addis Ababa Same-Day Courier & Regional Bus Cargo',
      listing_type: 'retail',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Arba Minch Springs Direct',
      seller_phone: '0716904480',
    },
    {
      slug: 'fe-mkt-002-arba-minch-wildflower-forest-honey',
      sku: 'FE-MKT-002',
      title: 'Arba Minch Pure White Honey (500g Export Reserve)',
      title_am: 'የአርባምንጭ ንፁህ ነጭ የተፈጥሮ ማር (500 ግራም)',
      brand: 'Nechisar Apiary Collective',
      model: 'Lot #AM-212 · Export Lic #ET-EXP-212',
      category_slug: 'coffee-spices',
      subcategory: 'Highland White Honey',
      price_etb: 950,
      old_price_etb: 1150,
      wholesale_price_etb: 780,
      moq: 12,
      stock: 140,
      condition: 'Brand New',
      city: 'Arba Minch',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
      emoji: '🍯',
      tag: 'Lab Verified',
      description:
        'Raw, unfiltered highland white honey harvested by smallholders along the Nechisar foothills in Arba Minch (1,850m). Moisture 17.2%, purity 99.4%, sealed in export glass jars with Feresegna Escrow protection.',
      description_am:
        'ከአርባምንጭ ነጭ ሳር ደን የተሰበሰበ 100% ንፁህ እና ያልተጣራ ነጭ የተፈጥሮ ማር። በላብራቶሪ የተረጋገጠ እና ለኤክስፖርት ዝግጁ።',
      specs_json: JSON.stringify([
        { label: 'Lot & License', value: 'Lot #AM-212 · Export Lic #ET-EXP-212' },
        { label: 'Purity & Moisture', value: '99.4% Raw Unfiltered · 17.2% Moisture' },
        { label: 'Origin Altitude', value: 'Nechisar Foothills, Arba Minch (1,850m)' },
        { label: 'Wholesale MOQ', value: '12 Jars (780 ETB / Jar)' },
      ]),
      delivery_options: 'Addis Ababa Courier, Mojo Dry Port & Global Air Export',
      listing_type: 'retail',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Nechisar Apiary Collective',
      seller_phone: '0716904480',
    },
    {
      slug: 'fe-mkt-003-yirgacheffe-single-origin-arabica-340g',
      sku: 'FE-MKT-003',
      title: 'Ethiopian Yirgacheffe Single-Origin Arabica Coffee (340g)',
      title_am: 'የኢትዮጵያ ይርጋጨፌ ልዩ ቡና (340 ግራም)',
      brand: 'FINDIT Highland Roasters',
      model: 'Lot #ET-804 · ECTA Lic #ET-EXP-804',
      category_slug: 'coffee-spices',
      subcategory: 'Specialty Coffee',
      price_etb: 1250,
      old_price_etb: 1450,
      wholesale_price_etb: 980,
      moq: 12,
      stock: 210,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/market_yirgacheffe_coffee_1796055121453.jpg',
      emoji: '☕',
      tag: 'Grade 1',
      description:
        'Single-origin Grade 1 washed heirloom Arabica from Gedeb/Yirgacheffe (2,050m). SCA Cupping Score 88.5 pts, 10.8% moisture, bright jasmine and bergamot notes. Cleared via Addis Ababa ECX & Djibouti corridor.',
      description_am:
        'ከይርጋጨፌ የተመረጠ ደረጃ 1 የታጠበ አረቢካ ቡና (SCA 88.5) በልዩ ጥራት የታሸገ።',
      specs_json: JSON.stringify([
        { label: 'Lot & License', value: 'Lot #ET-804 · ECTA Lic #ET-EXP-804' },
        { label: 'Lab Grading', value: 'SCA 88.5 pts · 10.8% Moisture' },
        { label: 'Tasting Notes', value: 'Jasmine, Bergamot, Citrus' },
        { label: 'Wholesale MOQ', value: '12 Bags (980 ETB / Bag)' },
      ]),
      delivery_options: 'Addis Ababa Same-Day Courier, Mojo Dry Port & Djibouti Sea Freight',
      listing_type: 'retail',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'FINDIT Highland Roasters',
      seller_phone: '0900094852',
    },
    {
      slug: 'fe-mkt-004-ethiopian-berbere-turmeric-korarima-trio',
      sku: 'FE-MKT-004',
      title: 'Ethiopian Heritage Spice Trio (Berbere, Turmeric & Korarima)',
      title_am: 'የኢትዮጵያ ባህላዊ የቅመማ ቅመም ስብስብ (በርበሬ፣ እርድ እና ኮረሪማ)',
      brand: 'Mercato Spice Artisans',
      model: '3 × 250g Culinary Pack',
      category_slug: 'coffee-spices',
      subcategory: 'Ethiopian Spices',
      price_etb: 1100,
      old_price_etb: 1350,
      wholesale_price_etb: 890,
      moq: 12,
      stock: 95,
      condition: 'Brand New',
      city: 'Addis Ababa',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/market_ethio_spices_basket_1796055122409.jpg',
      emoji: '🌶️',
      tag: 'Sun Dried',
      description:
        'Authentic sun-dried crimson Berbere chili blend, golden Ethiopian turmeric, and whole green Korarima (black cardamom) pods sourced from Mercato and Southern Ethiopian growers.',
      description_am:
        'በፀሐይ የደረቀ ጥራት ያለው በርበሬ፣ እርድ እና ኮረሪማ በአንድ ስብስብ።',
      specs_json: JSON.stringify([
        { label: 'Contents', value: 'Berbere (250g), Turmeric (250g), Whole Korarima (150g)' },
        { label: 'Origin', value: 'Addis Ababa & Southern Ethiopia' },
        { label: 'Wholesale MOQ', value: '12 Packs (890 ETB / Pack)' },
      ]),
      delivery_options: 'Addis Ababa Courier & Worldwide Export Parcel',
      listing_type: 'retail',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Mercato Spice Artisans',
      seller_phone: '0900094852',
    },
    {
      slug: 'fe-mkt-005-rift-valley-reserve-estate-red-wine',
      sku: 'FE-MKT-005',
      title: 'Rift Valley Reserve Estate Red Wine (750ml · Export Reserve)',
      title_am: 'የሪፍት ቫሊ ልዩ ሪዘርቭ ቀይ ወይን (750ml)',
      brand: 'Castel Rift Valley Vineyards',
      model: 'Lot #RV-109 · Export Lic #ET-EXP-109',
      category_slug: 'coffee-spices',
      subcategory: 'Reserve Estate Wine',
      price_etb: 1650,
      old_price_etb: 1950,
      wholesale_price_etb: 1320,
      moq: 12,
      stock: 180,
      condition: 'Brand New',
      city: 'Ziway / Rift Valley',
      country: 'Ethiopia',
      origin_type: 'local',
      image_url: '/src/assets/images/market_rift_valley_wine_1796057889393.jpg',
      emoji: '🍷',
      tag: '2026 Reserve',
      description:
        'High-altitude Ethiopian Syrah & Cabernet Reserve grown in mineral-rich Rift Valley volcanic soils at 1,640m near Lake Ziway. Oak-aged 14 months with blackberry and warm highland spice notes. Cleared for Addis hospitality & international export via Mojo Dry Port.',
      description_am:
        'በዝዋይ ሪፍት ቫሊ በ1,640 ሜትር ከፍታ ላይ የተመረተ የ2026 ልዩ ሪዘርቭ ቀይ ወይን። በኦክ በርሜል የበሰለ እና ለኤክስፖርት ዝግጁ።',
      specs_json: JSON.stringify([
        { label: 'Lot & License', value: 'Lot #RV-109 · Export Lic #ET-EXP-109' },
        { label: 'Cellar Profile', value: '13.8% ABV · 14 Months French Oak · 1,640m ASL' },
        { label: 'Export Hub', value: 'Ziway → Addis Ababa → Mojo Dry Port' },
        { label: 'Wholesale MOQ', value: '12 Bottles / 1 Export Case (1,320 ETB / Bottle)' },
      ]),
      delivery_options: 'Addis Ababa Cellar Courier, Mojo Dry Port & Global Air/Sea Export',
      listing_type: 'retail',
      negotiable: 1,
      is_featured: 1,
      is_sponsored: 0,
      seller_name: 'Rift Valley Estate Cellars',
      seller_phone: '0900094852',
    },
  ];

  const upsert = db.prepare(`
    INSERT INTO products (
      slug, title, title_am, brand, model, sku, category_slug, subcategory,
      price_etb, old_price_etb, wholesale_price_etb, moq, stock,
      condition, city, country, origin_type, image_url, emoji, tag,
      description, description_am, specs_json, delivery_options,
      listing_type, negotiable, is_featured, is_sponsored, approval_status,
      seller_name, seller_verified, seller_phone
    ) VALUES (
      @slug, @title, @title_am, @brand, @model, @sku, @category_slug, @subcategory,
      @price_etb, @old_price_etb, @wholesale_price_etb, @moq, @stock,
      @condition, @city, @country, @origin_type, @image_url, @emoji, @tag,
      @description, @description_am, @specs_json, @delivery_options,
      @listing_type, @negotiable, @is_featured, @is_sponsored, 'approved',
      @seller_name, 1, @seller_phone
    )
    ON CONFLICT(slug) DO UPDATE SET
      title = excluded.title,
      title_am = excluded.title_am,
      brand = excluded.brand,
      model = excluded.model,
      sku = excluded.sku,
      category_slug = excluded.category_slug,
      subcategory = excluded.subcategory,
      price_etb = excluded.price_etb,
      old_price_etb = excluded.old_price_etb,
      wholesale_price_etb = excluded.wholesale_price_etb,
      moq = excluded.moq,
      condition = excluded.condition,
      city = excluded.city,
      image_url = excluded.image_url,
      tag = excluded.tag,
      description = excluded.description,
      description_am = excluded.description_am,
      specs_json = excluded.specs_json,
      delivery_options = excluded.delivery_options,
      listing_type = excluded.listing_type,
      negotiable = excluded.negotiable,
      is_featured = excluded.is_featured,
      seller_name = excluded.seller_name,
      seller_phone = excluded.seller_phone,
      approval_status = 'approved'
  `);

  const tx = db.transaction(() => {
    for (const item of listings) {
      upsert.run(item);
    }

    // Ensure multi-image gallery is populated for FE-VEH-008
    const spresso = db
      .prepare("SELECT id FROM products WHERE slug = 'fe-veh-008-2022-suzuki-s-presso'")
      .get() as { id: number } | undefined;
    if (spresso) {
      const existingImgs = (
        db.prepare('SELECT image_url FROM product_images WHERE product_id = ?').all(spresso.id) as Array<{
          image_url: string;
        }>
      ).map((r) => r.image_url);
      const spressoImages = [
        { url: '/assets/aistudio/FB_IMG_1795790836182_39064527.jpg', sort: 0, primary: 1 },
        { url: '/assets/aistudio/FB_IMG_1795790833758_1c2aa9ef.jpg', sort: 1, primary: 0 },
      ];
      for (const img of spressoImages) {
        if (!existingImgs.includes(img.url)) {
          db.prepare(
            'INSERT INTO product_images (product_id, image_url, sort_order, is_primary) VALUES (?, ?, ?, ?)'
          ).run(spresso.id, img.url, img.sort, img.primary);
        }
      }
    }
  });
  tx();
}

function backfillProductAmharicTitles(): void {
  const translations: Array<[number, string]> = [
    [101, 'HY300 ተንቀሳቃሽ ስማርት ሚኒ ሲኒማ ፕሮጀክተር'],
    [102, '3-በ-1 የሚታጠፍ ማግኔቲክ ገመድ አልባ ቻርጀር'],
    [103, 'ባለሁለት ገመድ አልባ ላቫሊየር ማይክሮፎን (USB-C / Lightning)'],
    [104, 'ስማርት የግድግዳ ኤልኢዲ መብራቶች (ጥንድ)'],
    [105, 'AMOLED አልትራ ታይታኒየም ስማርት ሰዓት + 2 ማሰሪያዎች'],
    [106, 'ተንቀሳቃሽ ሚኒ ቀለም አልባ የኪስ ማተሚያ'],
    [107, '4K አንድሮይድ ስማርት ቲቪ ስቲክ + የድምፅ ሪሞት'],
    [108, 'የአልሙኒየም ላፕቶፕ ማቆሚያ'],
    [109, '3-በ-1 ገመድ አልባ የመኪና ቫክዩም እና አየር መንፊያ'],
    [110, '65W GaN ፈጣን የግድግዳ ቻርጀር (2x USB-C + USB-A)'],
    [111, 'ቻርጅ የሚደረግ አውቶማቲክ የውሃ መቅጃ ፓምፕ'],
    [112, 'በፀሐይ እና በUSB-C የሚሞላ የአደጋ ጊዜ ፋኖስ'],
    [113, 'በእጅ የተሰራ የኢትዮጵያ ጥቁር ሸክላ ጀበና እና የቡና ሲኒ ስብስብ'],
    [114, 'የይርጋጨፌ ደረጃ-1 የታጠበ የቡና ፍሬ (5 ኪ.ግ / ኤክስፖርት)'],
    [115, 'በእጅ የተሸመነ የኢትዮጵያ ጥጥ የጠረጴዛ እና የቤት ጨርቅ'],
    [116, 'የኢትዮጵያ SME ክምችት፣ ቫት እና ሽያጭ POS ዲጂታል ቴምፕሌት'],
    [117, '5kW ሃይብሪድ የሶላር ኢንቨርተር (MPPT 48V)'],
    [118, 'የኢትዮጵያ እጣን እና ሞሪንጋ የተፈጥሮ የፊት ሴረም'],
    [119, 'ለጀርባ ምቹ የሆነ የቢሮ ወንበር'],
    [120, 'የጅምላ 100W USB-C ገመዶች (50 ፍሬ ሳጥን)'],
    [121, 'የቡና ማፍያ ማንቆርቆሪያ እና ዲጂታል ሚዛን'],
    [122, 'STEM ሮቦቲክስ እና የኤሌክትሮኒክስ መማሪያ ስብስብ'],
    [123, 'አቢሲኒያን ጎልድ የይርጋጨፌ ቡና እና በርበሬ ኤክስፖርት ጥቅል'],
    [124, '2025 የከተማ ኤሌክትሪክ SUV መኪና (400 ኪ.ሜ ርቀት)'],
    [125, 'ቦሌ አትላስ የተሟላ ባለ 3 መኝታ ቤት አፓርታማ (ኪራይ / ሽያጭ)'],
    [126, 'የተረጋገጠ የጣሪያ ሶላር እና ኢንቨርተር ተከላ አገልግሎት'],
  ];

  const stmt = db.prepare("UPDATE products SET title_am = ? WHERE id = ? AND (title_am IS NULL OR title_am = '')");
  const tx = db.transaction(() => {
    for (const [id, titleAm] of translations) {
      stmt.run(titleAm, id);
    }
  });
  tx();
}

function seedLaunchCampaignData(): void {
  const checkCount = db.prepare('SELECT COUNT(*) as c FROM launch_checklist').get() as { c: number };
  if (checkCount.c === 0) {
    const insertCheck = db.prepare(
      'INSERT INTO launch_checklist (day_number, task_title, task_description, completed) VALUES (?, ?, ?, ?)'
    );
    insertCheck.run(1, 'Setup & Initial Seller Outreach', 'Contact local merchants in Addis Ababa, Bole, and Mercato to introduce FINDIT ETHIO.', 0);
    insertCheck.run(2, 'Onboard 10 Real Sellers', 'Register and verify business profiles for 10 active retail and B2B sellers.', 0);
    insertCheck.run(3, 'Publish 3 Approved Listings Each', 'Assist each recruited seller in publishing at least 3 verified product listings with images.', 0);
    insertCheck.run(4, 'Share Products via Viral Links', 'Distribute shareable product links across WhatsApp, Telegram, and Facebook groups.', 0);
    insertCheck.run(5, 'Offer Featured Listing Service', 'Promote clearly priced 950 ETB featured listings for top sellers.', 0);
    insertCheck.run(6, 'Track Inquiries & WhatsApp Sales', 'Monitor customer inquiries, WhatsApp chat offers, and order placements.', 0);
    insertCheck.run(7, 'First Verified Payment & Settlement', 'Secure and verify the first confirmed marketplace payment and release delivery settlement hold.', 0);
  } else {
    const migrated = db
      .prepare("SELECT value FROM platform_settings WHERE key = 'launch_checklist_truth_migrated'")
      .get() as { value: string } | undefined;
    if (!migrated) {
      const approvedSellers = (
        db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved'").get() as { c: number }
      ).c;
      const paidOrders = (
        db.prepare("SELECT COUNT(*) as c FROM orders WHERE payment_status = 'paid'").get() as { c: number }
      ).c;
      if (approvedSellers === 0 && paidOrders === 0) {
        db.prepare('UPDATE launch_checklist SET completed = 0').run();
      }
      db.prepare("INSERT OR REPLACE INTO platform_settings (key, value) VALUES ('launch_checklist_truth_migrated', '1')").run();
    }
  }
}

function seedClientOutreachData(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS client_outreach_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      is_active INTEGER NOT NULL DEFAULT 0,
      frequency TEXT NOT NULL DEFAULT '4h',
      agency_name TEXT NOT NULL DEFAULT 'FINDIT ETHIO Growth & Digital Studio',
      service_offered TEXT NOT NULL DEFAULT 'Website Design, E-Commerce & Local SEO',
      target_audience TEXT NOT NULL DEFAULT 'Local clinics, restaurants, and hotels',
      target_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      auto_send_approved INTEGER NOT NULL DEFAULT 0,
      daily_limit INTEGER NOT NULL DEFAULT 20,
      last_run_at TEXT DEFAULT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_outreach_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_name TEXT NOT NULL,
      category TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      website_url TEXT DEFAULT '',
      has_modern_website INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'drafted',
      subject TEXT DEFAULT '',
      body TEXT DEFAULT '',
      word_count INTEGER DEFAULT 0,
      skip_reason TEXT DEFAULT '',
      sent_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS client_outreach_daily_stats (
      date TEXT PRIMARY KEY,
      emails_sent INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_outreach_lead_status ON client_outreach_leads(status, created_at DESC);
  `);

  db.prepare(`
    INSERT OR IGNORE INTO client_outreach_config (
      id, is_active, frequency, agency_name, service_offered, target_audience, target_city, auto_send_approved, daily_limit
    ) VALUES (
      1, 1, '4h', 'FINDIT ETHIO Growth & Digital Studio', 'Website Design, E-Commerce & Local SEO', 'Local clinics, restaurants, and hotels', 'Addis Ababa', 0, 20
    )
  `).run();

  const countRow = db.prepare('SELECT COUNT(*) as c FROM client_outreach_leads').get() as { c: number };
  if (countRow.c === 0) {
    const insertLead = db.prepare(`
      INSERT INTO client_outreach_leads (
        business_name, category, city, address, email, phone, website_url, has_modern_website, status, subject, body, word_count, skip_reason, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertLead.run(
      'Ethio-American Specialty Clinic',
      'Healthcare / Clinic',
      'Addis Ababa',
      'Bole Rwanda, Near Embassy Row',
      'info@ethioamericanclinic.et',
      '+251 91 124 5580',
      '',
      0,
      'drafted',
      'Quick question regarding online patient appointments at Ethio-American Clinic',
      'Hi Dr. Amare, I noticed Ethio-American Clinic provides specialized pediatric & cardiology care in Bole, but patients currently have no way to book consultations online. We build fast, mobile-friendly appointment booking websites for clinics in Addis Ababa that integrate Telebirr deposits and reduce front-desk phone congestion. Would you be open to seeing a 2-minute mockup of how an automated booking portal would look for your clinic?',
      69,
      '',
      null
    );

    insertLead.run(
      'Habesha Spice Garden Restaurant',
      'Restaurant & Hospitality',
      'Addis Ababa',
      'Kazanchis, Behind UNECA',
      'contact@habeshaspicegarden.com',
      '+251 92 345 6789',
      'http://habeshaspice.angelfire.com',
      0,
      'drafted',
      'Digital table reservations & QR menu for Habesha Spice Garden',
      'Dear Habesha Spice Garden team, congratulations on your glowing reviews in Kazanchis! I noticed your current web listing lacks a mobile-friendly menu and instant table booking for tourists & conference guests. We design high-converting restaurant websites featuring photo menus, WhatsApp ordering, and Google Maps ranking. Are you free for a quick 5-minute call this Thursday to explore this?',
      60,
      '',
      null
    );

    insertLead.run(
      'Blue Nile Grand Hotel & Resort',
      'Hotel & Lodging',
      'Bahir Dar',
      'Lake Tana Waterfront Boulevard',
      'reservations@bluenilegrandhotel.et',
      '+251 58 220 1144',
      'https://bluenilegrandhotel.et',
      1,
      'skipped',
      '',
      '',
      0,
      'Skipped: Verified active, modern responsive portal with direct booking engine and SSL certificate detected.',
      null
    );

    insertLead.run(
      'Abyssinia Advanced Dental Surgery',
      'Dental Clinic',
      'Addis Ababa',
      'Sarbet, Near South Africa Embassy',
      'care@abyssiniadental.com',
      '+251 91 333 4455',
      '',
      0,
      'drafted',
      'Website inquiries & cosmetic booking for Abyssinia Dental Surgery',
      'Hello Abyssinia Dental team, your dental clinic in Sarbet has an incredible reputation for gentle oral care, but you are missing out on high-intent diaspora patients searching Google for verified dentists. We develop elegant clinic websites that showcase before/after treatments and accept digital appointments. Could I send you a 1-page sample layout of what we could build for you?',
      61,
      '',
      null
    );

    insertLead.run(
      'Lucy Traditional Artisan Silk & Coffee',
      'Retail & Hospitality',
      'Addis Ababa',
      'Piazza Churchill Avenue',
      'lucyartisanethiopia@gmail.com',
      '+251 91 190 2030',
      '',
      0,
      'sent',
      'Online store for Lucy Traditional Artisan goods',
      'Hi Lucy team, loved your handwoven scarves in Piazza! We build fast e-commerce stores for Ethiopian artisans to sell directly to local shoppers and diaspora buyers with integrated Telebirr & Stripe payments. Would you be open to reviewing a free website demo for your collection this week?',
      49,
      '',
      new Date().toISOString()
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    db.prepare('INSERT OR REPLACE INTO client_outreach_daily_stats (date, emails_sent) VALUES (?, 1)').run(todayStr);
  }
}


