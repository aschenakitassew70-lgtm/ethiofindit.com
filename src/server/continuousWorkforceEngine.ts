import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as mainDb } from './db.ts';
import { openSafeDatabase } from './safeSqlite.ts';
import { confirmAuthoritativePayment, type RevenueChannelCode } from './authoritativeRevenueLedger.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const CW_DB_PATH = path.join(DATA_DIR, 'continuous_workforce.db');
export const cwDb = openSafeDatabase(CW_DB_PATH, { foreignKeys: true, busyTimeoutMs: 5000 });

export type GlobalWorkforceMode = 'running' | 'paused' | 'stopped';
export type WorkerGroup = 'discovery' | 'intelligence' | 'verification' | 'outreach' | 'reporting';
export type WorkerStatus = 'idle' | 'running' | 'paused' | 'error' | 'stopped';
export type JobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'paused';
export type CommissionModel =
  | 'percentage'
  | 'fixed_referral'
  | 'featured_listing'
  | 'supplier_subscription'
  | 'qualified_lead'
  | 'affiliate'
  | 'sponsored_placement';

export type PipelineStage =
  | 'discovered'
  | 'verified'
  | 'analyzed'
  | 'matched'
  | 'awaiting_approval'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'outreach_approved'
  | 'converted'
  | 'revenue_confirmed';

interface AuthedReq extends Request {
  user?: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
}

interface WorkerSeed {
  worker_key: string;
  name: string;
  category_group: string;
  category_keywords: string[];
  worker_group: WorkerGroup;
  task_description: string;
  search_strategy: string;
  source_permissions: string;
  interval_minutes: number;
  priority: number;
}

const WORKER_CATALOG: WorkerSeed[] = [
  // 20 Specialized Continuous Discovery Workers
  {
    worker_key: 'disc_cars_sale',
    name: 'Cars for Sale Scout',
    category_group: 'Cars for sale',
    category_keywords: ['car', 'vehicle', 'auto', 'toyota', 'hyundai', 'suzuki', 'hilux', 'motors', 'sedan', 'suv'],
    worker_group: 'discovery',
    task_description: 'Continuously scan local and global vehicle listings relevant to Ethiopian buyers.',
    search_strategy: 'Match approved catalog, public discovery feeds, and demand keywords for passenger/commercial vehicles.',
    source_permissions: 'FINDIT catalog (RO), approved public discovery_items (RO), robots-compliant public feeds',
    interval_minutes: 15,
    priority: 1,
  },
  {
    worker_key: 'disc_car_rentals',
    name: 'Car Rentals Scout',
    category_group: 'Car rentals',
    category_keywords: ['rent', 'rental', 'lease', 'hire', 'fleet', 'car hire', 'airport transfer'],
    worker_group: 'discovery',
    task_description: 'Identify verified car rental offers and corporate/NGO fleet hire demand.',
    search_strategy: 'Cross-reference rental listings and Addis Ababa mobility search intent.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 2,
  },
  {
    worker_key: 'disc_motorcycles',
    name: 'Motorcycles for Sale Scout',
    category_group: 'Motorcycles for sale',
    category_keywords: ['motorcycle', 'motorbike', 'bajaj', 'tvs', 'scooter', 'bike', 'delivery bike', 'moto'],
    worker_group: 'discovery',
    task_description: 'Discover motorcycles and last-mile delivery bikes for couriers and individuals.',
    search_strategy: 'Scan motors & logistics feeds for commuter and cargo bikes with price benchmarks.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 1,
  },
  {
    worker_key: 'disc_houses_sale',
    name: 'Houses for Sale Scout',
    category_group: 'Houses for sale',
    category_keywords: ['house', 'villa', 'apartment', 'condominium', 'home', 'real estate', 'property', 'bole', 'cmc'],
    worker_group: 'discovery',
    task_description: 'Track residential villas, apartments, and condominiums for sale in Ethiopia and diaspora corridors.',
    search_strategy: 'Deduplicate real-estate listings by normalized title/URL and check price currency consistency.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 1,
  },
  {
    worker_key: 'disc_houses_rent',
    name: 'Houses for Rent Scout',
    category_group: 'Houses for rent',
    category_keywords: ['for rent', 'apartment rent', 'lease', 'furnished', 'office rent', 'studio', 'bedroom'],
    worker_group: 'discovery',
    task_description: 'Locate residential and commercial rental properties for local, expat, and NGO tenants.',
    search_strategy: 'Filter rental terms and monthly ETB/USD conversion benchmarks.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 2,
  },
  {
    worker_key: 'disc_land_realestate',
    name: 'Land & Real Estate Scout',
    category_group: 'Land and real estate',
    category_keywords: ['land', 'plot', 'acre', 'sqm', 'commercial building', 'warehouse', 'real-estate', 'estate'],
    worker_group: 'discovery',
    task_description: 'Monitor commercial plots, warehouse spaces, and development land listings.',
    search_strategy: 'Check verified property records and flag title-verification needs as UNVERIFIED when absent.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 2,
  },
  {
    worker_key: 'disc_electronics_phones',
    name: 'Electronics & Smartphones Scout',
    category_group: 'Electronics and smartphones',
    category_keywords: ['phone', 'smartphone', 'iphone', 'samsung', 'pixel', 'electronics', 'audio', 'watch', 'tv', 'charger', 'projector', 'microphone'],
    worker_group: 'discovery',
    task_description: 'Track retail and wholesale consumer electronics and smartphone demand.',
    search_strategy: 'Scan electronics-gadgets and smartphones-accessories with global price parity checks.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 1,
  },
  {
    worker_key: 'disc_computers_laptops',
    name: 'Computers & Laptops Scout',
    category_group: 'Computers and laptops',
    category_keywords: ['laptop', 'computer', 'macbook', 'dell', 'hp', 'lenovo', 'desktop', 'monitor', 'tablet', 'ssd', 'printer'],
    worker_group: 'discovery',
    task_description: 'Find commercial opportunities in laptops, workstations, and office IT hardware.',
    search_strategy: 'Match B2B IT procurement and university buyer demand signals against available supply.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 15,
    priority: 1,
  },
  {
    worker_key: 'disc_furniture_home',
    name: 'Furniture & Household Scout',
    category_group: 'Furniture and household goods',
    category_keywords: ['furniture', 'sofa', 'table', 'bed', 'chair', 'led', 'appliance', 'kitchen', 'fridge', 'lamp', 'interior'],
    worker_group: 'discovery',
    task_description: 'Discover home appliances, office furniture, and interior goods with margin potential.',
    search_strategy: 'Group household items by category commission rate and local fulfillment readiness.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 3,
  },
  {
    worker_key: 'disc_fashion_clothing',
    name: 'Fashion & Clothing Scout',
    category_group: 'Fashion and clothing',
    category_keywords: ['fashion', 'clothing', 'shoe', 'shoes', 'dress', 'jacket', 'bag', 'apparel', 'wear', 'accessory'],
    worker_group: 'discovery',
    task_description: 'Investigate retail, cultural, and wholesale apparel listings.',
    search_strategy: 'Track trending garments and footwear suitable for Ethiopian urban retail.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 3,
  },
  {
    worker_key: 'disc_beauty_care',
    name: 'Beauty & Personal Care Scout',
    category_group: 'Beauty and personal care',
    category_keywords: ['beauty', 'cosmetic', 'skincare', 'perfume', 'hair', 'makeup', 'lotion', 'personal care', 'grooming'],
    worker_group: 'discovery',
    task_description: 'Discover personal care, fragrance, and salon supply opportunities.',
    search_strategy: 'Monitor high-repeat-purchase beauty categories and wholesale bundle offers.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 3,
  },
  {
    worker_key: 'disc_agriculture',
    name: 'Agriculture & Farming Scout',
    category_group: 'Agriculture and farming',
    category_keywords: ['agriculture', 'farm', 'coffee', 'teff', 'sesame', 'honey', 'grain', 'seed', 'fertilizer', 'irrigation', 'agro'],
    worker_group: 'discovery',
    task_description: 'Connect agricultural producers, export buyers, and farm-equipment suppliers.',
    search_strategy: 'Compare bulk commodity listings and global import relevance for Ethiopian agri-goods.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 2,
  },
  {
    worker_key: 'disc_construction',
    name: 'Construction Materials Scout',
    category_group: 'Construction materials',
    category_keywords: ['construction', 'cement', 'rebar', 'steel', 'tile', 'paint', 'pipe', 'plumbing', 'electric', 'building', 'hardware'],
    worker_group: 'discovery',
    task_description: 'Identify bulk construction material supply and contractor procurement leads.',
    search_strategy: 'Prioritize high-ticket materials with clear wholesale brokerage margins.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 1,
  },
  {
    worker_key: 'disc_industrial',
    name: 'Industrial Equipment Scout',
    category_group: 'Industrial equipment',
    category_keywords: ['industrial', 'machine', 'machinery', 'generator', 'solar', 'inverter', 'battery', 'pump', 'engineering', 'compressor', 'factory'],
    worker_group: 'discovery',
    task_description: 'Track industrial machinery, solar power kits, and factory equipment.',
    search_strategy: 'Scan industrial-equipment and engineering records for verified specs and pricing.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 1,
  },
  {
    worker_key: 'disc_wholesale',
    name: 'Wholesale Products Scout',
    category_group: 'Wholesale products',
    category_keywords: ['wholesale', 'bulk', 'moq', 'carton', 'pallet', 'b2b', 'distributor', 'trading'],
    worker_group: 'discovery',
    task_description: 'Spot high-MOQ wholesale lots suitable for Ethiopian distributors and retailers.',
    search_strategy: 'Rank products that have wholesale_price_etb and MOQ tiers configured.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO), wholesale_rfqs (RO)',
    interval_minutes: 30,
    priority: 1,
  },
  {
    worker_key: 'disc_import_export',
    name: 'Import & Export Scout',
    category_group: 'Import and export opportunities',
    category_keywords: ['import', 'export', 'global', 'container', 'djibouti', 'dubai', 'china', 'fob', 'cif', 'customs', 'trade', 'alibaba'],
    worker_group: 'discovery',
    task_description: 'Identify cross-border trade opportunities connecting global suppliers and Ethiopian markets.',
    search_strategy: 'Analyze international-origin catalog items and global supplier feeds for Ethiopia relevance.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 2,
  },
  {
    worker_key: 'disc_local_services',
    name: 'Local Services Scout',
    category_group: 'Local services',
    category_keywords: ['service', 'installation', 'repair', 'design', 'architecture', 'logistics', 'delivery', 'consulting', 'engineering', 'plc'],
    worker_group: 'discovery',
    task_description: 'Discover B2B and local service providers eligible for verified referral commissions.',
    search_strategy: 'Scan local-services feeds and business directories for contactable public providers.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 2,
  },
  {
    worker_key: 'disc_jobs_recruitment',
    name: 'Jobs & Recruitment Scout',
    category_group: 'Jobs and recruitment',
    category_keywords: ['job', 'jobs', 'career', 'hiring', 'vacancy', 'recruit', 'talent', 'freelance', 'remote'],
    worker_group: 'discovery',
    task_description: 'Identify hiring employers and recruitment listing monetization opportunities.',
    search_strategy: 'Check job-related public discovery entries and featured placement eligibility.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 60,
    priority: 3,
  },
  {
    worker_key: 'disc_partnerships',
    name: 'Business Partnerships Scout',
    category_group: 'Business partnerships',
    category_keywords: ['partner', 'partnership', 'sponsor', 'agency', 'franchise', 'joint venture', 'plc', 'enterprise', 'company'],
    worker_group: 'discovery',
    task_description: 'Spot verified commercial businesses suited for FINDIT sponsorships and supplier plans.',
    search_strategy: 'Evaluate merchant records with public domains/contacts for subscription outreach prep.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 60,
    priority: 3,
  },
  {
    worker_key: 'disc_intl_suppliers',
    name: 'International Suppliers Scout',
    category_group: 'International supplier opportunities',
    category_keywords: ['supplier', 'manufacturer', 'factory', 'oem', 'china', 'uae', 'turkey', 'india', 'europe', 'usa', 'international'],
    worker_group: 'discovery',
    task_description: 'Discover international manufacturers and distributors relevant to Ethiopian importers.',
    search_strategy: 'Scan non-Ethiopia origin listings and public global sourcing feeds.',
    source_permissions: 'FINDIT catalog (RO), public discovery_items (RO)',
    interval_minutes: 30,
    priority: 2,
  },
  // 4 Continuous Pipeline Intelligence / Verification / Outreach / Reporting Workers
  {
    worker_key: 'intel_buyer_demand',
    name: 'Buyer Demand & Matching Analyzer',
    category_group: 'Buyer Demand',
    category_keywords: [],
    worker_group: 'intelligence',
    task_description: 'Analyze real marketplace searches, alerts, RFQs, and inquiries to match buyers with opportunities.',
    search_strategy: 'Read user_events search logs, buyer_alerts, wholesale_rfqs, and inquiries without exposing private buyer contacts.',
    source_permissions: 'FINDIT user_events/rfqs/inquiries/alerts (RO, aggregated)',
    interval_minutes: 30,
    priority: 1,
  },
  {
    worker_key: 'verify_prices_dupes',
    name: 'Price, Verification & Dedupe Auditor',
    category_group: 'Verification',
    category_keywords: [],
    worker_group: 'verification',
    task_description: 'Audit opportunities for missing prices/contacts, HTTP source status, and duplicate listings.',
    search_strategy: 'Re-check normalized title/URL hashes, mark unverified records UNVERIFIED, refresh last_checked_at.',
    source_permissions: 'cw_opportunities (RW), FINDIT discovery_items (RO)',
    interval_minutes: 60,
    priority: 1,
  },
  {
    worker_key: 'outreach_prep',
    name: 'Seller Outreach Preparation Worker',
    category_group: 'Outreach Prep',
    category_keywords: [],
    worker_group: 'outreach',
    task_description: 'Draft personalized, compliant seller invitation proposals for admin approval (never auto-sends).',
    search_strategy: 'Select top qualified opportunities with public business contact and prepare draft proposals.',
    source_permissions: 'cw_opportunities (RW — draft only, admin approval required before sending)',
    interval_minutes: 60,
    priority: 2,
  },
  {
    worker_key: 'report_market_revenue',
    name: 'Market Intelligence & Daily Revenue Reporter',
    category_group: 'Reporting',
    category_keywords: [],
    worker_group: 'reporting',
    task_description: 'Compile verified vs projected performance snapshots and category demand reports.',
    search_strategy: 'Aggregate live cw_opportunities, cw_jobs, cw_events, and actual paid orders strictly separated.',
    source_permissions: 'cw_* (RW), FINDIT orders/commissions (RO)',
    interval_minutes: 360,
    priority: 3,
  },
];

let schedulerHandle: NodeJS.Timeout | null = null;
let tickInFlight = false;

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sha256Short(input: string): string {
  return crypto.createHash('sha256').update(input.trim().toLowerCase()).digest('hex').slice(0, 24);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function initContinuousWorkforceDb(): void {
  cwDb.exec(`
    CREATE TABLE IF NOT EXISTS cw_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      global_mode TEXT NOT NULL DEFAULT 'running',
      max_concurrency INTEGER NOT NULL DEFAULT 2,
      daily_api_quota INTEGER NOT NULL DEFAULT 200,
      api_calls_today INTEGER NOT NULL DEFAULT 0,
      quota_reset_date TEXT NOT NULL DEFAULT (date('now')),
      max_retries INTEGER NOT NULL DEFAULT 3,
      usd_to_etb_rate REAL NOT NULL DEFAULT 125.0,
      eur_to_etb_rate REAL NOT NULL DEFAULT 135.0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_by TEXT NOT NULL DEFAULT 'system'
    );

    INSERT OR IGNORE INTO cw_settings (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS cw_workers (
      worker_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_group TEXT NOT NULL,
      worker_group TEXT NOT NULL,
      task_description TEXT NOT NULL,
      search_strategy TEXT NOT NULL,
      source_permissions TEXT NOT NULL,
      interval_minutes INTEGER NOT NULL DEFAULT 30,
      priority INTEGER NOT NULL DEFAULT 2,
      status TEXT NOT NULL DEFAULT 'idle',
      enabled INTEGER NOT NULL DEFAULT 1,
      last_run_at TEXT,
      last_success_at TEXT,
      next_run_at TEXT,
      last_error TEXT,
      total_runs INTEGER NOT NULL DEFAULT 0,
      successful_runs INTEGER NOT NULL DEFAULT 0,
      failed_runs INTEGER NOT NULL DEFAULT 0,
      opportunities_found INTEGER NOT NULL DEFAULT 0,
      avg_duration_ms INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cw_jobs (
      job_uid TEXT PRIMARY KEY,
      worker_key TEXT NOT NULL,
      job_type TEXT NOT NULL,
      dedupe_key TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      scheduled_by TEXT NOT NULL DEFAULT 'scheduler',
      next_retry_at TEXT,
      started_at TEXT,
      finished_at TEXT,
      duration_ms INTEGER,
      result_summary TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (worker_key) REFERENCES cw_workers(worker_key)
    );

    CREATE INDEX IF NOT EXISTS idx_cw_jobs_status ON cw_jobs(status, next_retry_at);
    CREATE INDEX IF NOT EXISTS idx_cw_jobs_worker ON cw_jobs(worker_key, created_at DESC);

    CREATE TABLE IF NOT EXISTS cw_opportunities (
      opportunity_uid TEXT PRIMARY KEY,
      dedupe_hash TEXT NOT NULL UNIQUE,
      worker_key TEXT NOT NULL,
      category_group TEXT NOT NULL,
      title TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_name TEXT NOT NULL,
      source_domain TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      seller_or_supplier_name TEXT NOT NULL DEFAULT 'UNVERIFIED',
      public_contact_info TEXT NOT NULL DEFAULT 'UNVERIFIED',
      price_amount REAL,
      price_currency TEXT NOT NULL DEFAULT 'ETB',
      price_etb REAL,
      location TEXT NOT NULL DEFAULT 'UNVERIFIED',
      delivery_availability TEXT NOT NULL DEFAULT 'UNVERIFIED',
      ethiopia_relevance TEXT NOT NULL DEFAULT 'high',
      potential_buyer_segment TEXT NOT NULL DEFAULT '',
      matched_listing_id INTEGER,
      matched_buyer_signal_count INTEGER NOT NULL DEFAULT 0,
      duplicate_status TEXT NOT NULL DEFAULT 'unique',
      duplicate_of_uid TEXT,
      verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED',
      pipeline_stage TEXT NOT NULL DEFAULT 'discovered',
      commission_model TEXT NOT NULL DEFAULT 'percentage',
      supplier_price_etb REAL NOT NULL DEFAULT 0,
      estimated_delivery_cost_etb REAL NOT NULL DEFAULT 0,
      transaction_cost_etb REAL NOT NULL DEFAULT 0,
      proposed_selling_price_etb REAL NOT NULL DEFAULT 0,
      gross_margin_etb REAL NOT NULL DEFAULT 0,
      commission_rate_pct REAL NOT NULL DEFAULT 0,
      fixed_fee_etb REAL NOT NULL DEFAULT 0,
      estimated_commission_etb REAL NOT NULL DEFAULT 0,
      estimated_net_revenue_etb REAL NOT NULL DEFAULT 0,
      fx_assumption TEXT NOT NULL DEFAULT '1 USD = 125 ETB',
      confidence_level TEXT NOT NULL DEFAULT 'low',
      outreach_draft TEXT NOT NULL DEFAULT '',
      outreach_status TEXT NOT NULL DEFAULT 'none',
      actual_revenue_etb REAL NOT NULL DEFAULT 0,
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_gateway TEXT NOT NULL DEFAULT '',
      admin_notes TEXT NOT NULL DEFAULT '',
      approved_by TEXT,
      approved_at TEXT,
      last_checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_cw_opps_stage ON cw_opportunities(pipeline_stage, estimated_commission_etb DESC);
    CREATE INDEX IF NOT EXISTS idx_cw_opps_cat ON cw_opportunities(category_group);

    CREATE TABLE IF NOT EXISTS cw_events (
      event_uid TEXT PRIMARY KEY,
      worker_key TEXT NOT NULL,
      job_uid TEXT,
      event_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      message TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_cw_events_created ON cw_events(created_at DESC);

    CREATE TABLE IF NOT EXISTS cw_reports (
      report_uid TEXT PRIMARY KEY,
      report_type TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const upsertWorker = cwDb.prepare(`
    INSERT INTO cw_workers (
      worker_key, name, category_group, worker_group, task_description,
      search_strategy, source_permissions, interval_minutes, priority,
      next_run_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(worker_key) DO UPDATE SET
      name = excluded.name,
      category_group = excluded.category_group,
      worker_group = excluded.worker_group,
      task_description = excluded.task_description,
      search_strategy = excluded.search_strategy,
      source_permissions = excluded.source_permissions
  `);

  const tx = cwDb.transaction(() => {
    for (const w of WORKER_CATALOG) {
      upsertWorker.run(
        w.worker_key,
        w.name,
        w.category_group,
        w.worker_group,
        w.task_description,
        w.search_strategy,
        w.source_permissions,
        w.interval_minutes,
        w.priority
      );
    }
  });
  tx();
}

function logEvent(params: {
  workerKey: string;
  jobUid?: string | null;
  eventType: string;
  severity?: 'info' | 'success' | 'warning' | 'error';
  message: string;
  metadata?: Record<string, unknown>;
}): void {
  cwDb
    .prepare(
      `INSERT INTO cw_events (event_uid, worker_key, job_uid, event_type, severity, message, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uid('EVT'),
      params.workerKey,
      params.jobUid ?? null,
      params.eventType,
      params.severity ?? 'info',
      params.message.slice(0, 500),
      JSON.stringify(params.metadata ?? {})
    );
}

function getSettings(): {
  global_mode: GlobalWorkforceMode;
  max_concurrency: number;
  daily_api_quota: number;
  api_calls_today: number;
  quota_reset_date: string;
  max_retries: number;
  usd_to_etb_rate: number;
  eur_to_etb_rate: number;
  updated_at: string;
  updated_by: string;
} {
  const row = cwDb.prepare('SELECT * FROM cw_settings WHERE id = 1').get() as {
    global_mode: GlobalWorkforceMode;
    max_concurrency: number;
    daily_api_quota: number;
    api_calls_today: number;
    quota_reset_date: string;
    max_retries: number;
    usd_to_etb_rate: number;
    eur_to_etb_rate: number;
    updated_at: string;
    updated_by: string;
  };
  const today = todayIsoDate();
  if (row.quota_reset_date !== today) {
    cwDb
      .prepare('UPDATE cw_settings SET api_calls_today = 0, quota_reset_date = ? WHERE id = 1')
      .run(today);
    row.api_calls_today = 0;
    row.quota_reset_date = today;
  }
  return row;
}

function getCategoryCommissionRates(): Map<string, number> {
  const map = new Map<string, number>();
  try {
    const rows = mainDb
      .prepare('SELECT slug, commission_rate FROM categories')
      .all() as Array<{ slug: string; commission_rate: number }>;
    for (const r of rows) {
      map.set(r.slug, Number(r.commission_rate) || 0.05);
    }
  } catch {
    // Fallback if categories table unavailable
  }
  return map;
}

export function calculateCommissionBreakdown(params: {
  supplierPriceEtb: number;
  deliveryCostEtb?: number;
  transactionCostEtb?: number;
  proposedSellingPriceEtb?: number;
  commissionModel: CommissionModel;
  commissionRatePct?: number;
  fixedFeeEtb?: number;
  usdToEtb?: number;
}) {
  const supplierPrice = Math.max(0, Number(params.supplierPriceEtb) || 0);
  const deliveryCost = Math.max(0, Number(params.deliveryCostEtb) || 0);
  const txCost = Math.max(0, Number(params.transactionCostEtb) || 0);
  const ratePct = Math.max(0, Math.min(50, Number(params.commissionRatePct) || 0));
  const fixedFee = Math.max(0, Number(params.fixedFeeEtb) || 0);
  const sellingPrice =
    params.proposedSellingPriceEtb && params.proposedSellingPriceEtb > 0
      ? Number(params.proposedSellingPriceEtb)
      : supplierPrice > 0
        ? Math.round(supplierPrice * 1.06 + deliveryCost)
        : 0;

  const grossMargin = sellingPrice > 0 && supplierPrice > 0 ? Math.max(0, sellingPrice - supplierPrice - deliveryCost) : 0;

  let estimatedCommission = 0;
  switch (params.commissionModel) {
    case 'percentage':
    case 'affiliate':
      estimatedCommission = Math.round(((supplierPrice > 0 ? supplierPrice : sellingPrice) * ratePct) / 100);
      break;
    case 'fixed_referral':
    case 'featured_listing':
    case 'supplier_subscription':
    case 'qualified_lead':
    case 'sponsored_placement':
      estimatedCommission = Math.round(fixedFee > 0 ? fixedFee : supplierPrice * (ratePct / 100));
      break;
  }

  const netRevenue = Math.max(0, Math.round(estimatedCommission - txCost));
  const fxRate = Number(params.usdToEtb) || 125;

  return {
    supplier_price_etb: Math.round(supplierPrice),
    estimated_delivery_cost_etb: Math.round(deliveryCost),
    transaction_cost_etb: Math.round(txCost),
    proposed_selling_price_etb: Math.round(sellingPrice),
    gross_margin_etb: Math.round(grossMargin),
    commission_rate_pct: ratePct,
    fixed_fee_etb: Math.round(fixedFee),
    estimated_commission_etb: Math.round(estimatedCommission),
    estimated_net_revenue_etb: netRevenue,
    fx_assumption: `1 USD = ${fxRate} ETB (admin-configurable)`,
  };
}

function toEtb(amount: number | null, currency: string, usdRate: number, eurRate: number): number | null {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return null;
  const cur = (currency || 'ETB').toUpperCase();
  if (cur === 'USD') return Math.round(amount * usdRate);
  if (cur === 'EUR') return Math.round(amount * eurRate);
  return Math.round(amount);
}

function matchWorkerKeywords(text: string, keywords: string[]): boolean {
  if (keywords.length === 0) return false;
  const hay = normalizeText(text);
  return keywords.some((kw) => {
    const clean = normalizeText(kw);
    if (!clean) return false;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`\\b${escaped}\\b`).test(hay);
  });
}

function executeDiscoveryWorker(worker: WorkerSeed, jobUid: string): { found: number; verified: number; dupes: number; summary: string } {
  const settings = getSettings();
  const catRates = getCategoryCommissionRates();

  logEvent({
    workerKey: worker.worker_key,
    jobUid,
    eventType: 'SCAN_STARTED',
    severity: 'info',
    message: `Scanning real catalog and permitted discovery feeds for ${worker.category_group}.`,
  });

  // Read REAL products from findit_ethio.db (read-only)
  const products = mainDb
    .prepare(
      `SELECT id, slug, title, category_slug, price_etb, price_currency, wholesale_price_etb,
              city, country, origin_type, seller_name, seller_phone, seller_verified,
              approval_status, agreed_commission_rate, delivery_options, affiliate_url
       FROM products
       WHERE approval_status = 'approved'
       LIMIT 250`
    )
    .all() as Array<Record<string, unknown>>;

  // Read REAL discovery_items from findit_ethio.db (read-only)
  const discoveryItems = mainDb
    .prepare(
      `SELECT id, slug, department_name, category_slug, title, seller_name, seller_contact,
              source_name, source_domain, source_url, canonical_url, price_amount, price_currency,
              price_etb, location, source_verified, http_status, status, duplicate_of_id
       FROM discovery_items
       ORDER BY id DESC
       LIMIT 250`
    )
    .all() as Array<Record<string, unknown>>;

  const seenTitleHashes = new Set<string>();
  const existingTitles = cwDb
    .prepare('SELECT opportunity_uid, title FROM cw_opportunities')
    .all() as Array<{ opportunity_uid: string; title: string }>;
  const existingTitleMap = new Map<string, string>();
  for (const e of existingTitles) {
    existingTitleMap.set(normalizeText(e.title), e.opportunity_uid);
  }

  let found = 0;
  let verified = 0;
  let dupes = 0;

  const insertOpp = cwDb.prepare(`
    INSERT INTO cw_opportunities (
      opportunity_uid, dedupe_hash, worker_key, category_group, title,
      source_type, source_name, source_domain, source_url,
      seller_or_supplier_name, public_contact_info,
      price_amount, price_currency, price_etb, location, delivery_availability,
      ethiopia_relevance, potential_buyer_segment, matched_listing_id,
      duplicate_status, duplicate_of_uid, verification_status, pipeline_stage,
      commission_model, supplier_price_etb, estimated_delivery_cost_etb,
      transaction_cost_etb, proposed_selling_price_etb, gross_margin_etb,
      commission_rate_pct, fixed_fee_etb, estimated_commission_etb,
      estimated_net_revenue_etb, fx_assumption, confidence_level,
      last_checked_at
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?,
      datetime('now')
    )
    ON CONFLICT(dedupe_hash) DO UPDATE SET
      last_checked_at = datetime('now'),
      updated_at = datetime('now')
  `);

  const upsertCandidate = (cand: {
    dedupeKey: string;
    title: string;
    sourceType: 'marketplace_listing' | 'discovery_item';
    sourceName: string;
    sourceDomain: string;
    sourceUrl: string;
    sellerName: string;
    publicContact: string;
    priceAmount: number | null;
    priceCurrency: string;
    priceEtb: number | null;
    location: string;
    delivery: string;
    ethiopiaRelevance: string;
    buyerSegment: string;
    matchedListingId: number | null;
    verified: boolean;
    commissionRatePct: number;
    commissionModel: CommissionModel;
    fixedFeeEtb?: number;
  }) => {
    const hash = sha256Short(cand.dedupeKey);
    const existsBefore = cwDb
      .prepare('SELECT opportunity_uid FROM cw_opportunities WHERE dedupe_hash = ?')
      .get(hash) as { opportunity_uid: string } | undefined;

    const normTitle = normalizeText(cand.title);
    let dupStatus = 'unique';
    let dupOfUid: string | null = null;
    if (!existsBefore && (seenTitleHashes.has(normTitle) || existingTitleMap.has(normTitle))) {
      dupStatus = 'duplicate_flagged';
      dupOfUid = existingTitleMap.get(normTitle) ?? null;
      dupes++;
    }
    seenTitleHashes.add(normTitle);

    const calc = calculateCommissionBreakdown({
      supplierPriceEtb: cand.priceEtb ?? 0,
      deliveryCostEtb: cand.priceEtb && cand.priceEtb > 0 ? Math.min(2500, Math.round(cand.priceEtb * 0.015)) : 0,
      transactionCostEtb: cand.priceEtb && cand.priceEtb > 0 ? Math.round(cand.priceEtb * 0.005) : 0,
      commissionModel: cand.commissionModel,
      commissionRatePct: cand.commissionRatePct,
      fixedFeeEtb: cand.fixedFeeEtb ?? 0,
      usdToEtb: settings.usd_to_etb_rate,
    });

    const isVerified = cand.verified && cand.priceEtb !== null && cand.priceEtb > 0;
    const verificationStatus = isVerified ? 'VERIFIED' : 'UNVERIFIED';
    const stage: PipelineStage = dupStatus === 'duplicate_flagged'
      ? 'discovered'
      : isVerified
        ? 'awaiting_approval'
        : 'discovered';
    const confidence = isVerified && cand.publicContact !== 'UNVERIFIED' ? 'high' : cand.priceEtb ? 'medium' : 'low';

    const oppUid = existsBefore?.opportunity_uid ?? uid('OPP');
    insertOpp.run(
      oppUid,
      hash,
      worker.worker_key,
      worker.category_group,
      cand.title.slice(0, 220),
      cand.sourceType,
      cand.sourceName.slice(0, 120),
      cand.sourceDomain.slice(0, 120),
      cand.sourceUrl.slice(0, 500),
      cand.sellerName.slice(0, 140),
      cand.publicContact.slice(0, 180),
      cand.priceAmount,
      cand.priceCurrency || 'ETB',
      cand.priceEtb,
      cand.location.slice(0, 140),
      cand.delivery.slice(0, 140),
      cand.ethiopiaRelevance,
      cand.buyerSegment,
      cand.matchedListingId,
      dupStatus,
      dupOfUid,
      verificationStatus,
      stage,
      cand.commissionModel,
      calc.supplier_price_etb,
      calc.estimated_delivery_cost_etb,
      calc.transaction_cost_etb,
      calc.proposed_selling_price_etb,
      calc.gross_margin_etb,
      calc.commission_rate_pct,
      calc.fixed_fee_etb,
      calc.estimated_commission_etb,
      calc.estimated_net_revenue_etb,
      calc.fx_assumption,
      confidence
    );

    if (!existsBefore) {
      found++;
      existingTitleMap.set(normTitle, oppUid);
      if (isVerified) verified++;
    }
  };

  for (const p of products) {
    const haystack = `${p.title ?? ''} ${p.category_slug ?? ''} ${p.origin_type ?? ''} ${p.country ?? ''}`;
    if (!matchWorkerKeywords(haystack, worker.category_keywords)) continue;

    const priceEtb = Number(p.price_etb) > 0 ? Math.round(Number(p.price_etb)) : null;
    const catSlug = String(p.category_slug ?? '');
    const agreedRate = Number(p.agreed_commission_rate);
    const rateFraction = agreedRate > 0 ? agreedRate : catRates.get(catSlug) ?? 0.05;
    const ratePct = Math.round((rateFraction <= 1 ? rateFraction * 100 : rateFraction) * 100) / 100;
    const country = String(p.country || 'Ethiopia');
    const isGlobal = country.toLowerCase() !== 'ethiopia';
    const contact = String(p.seller_phone || '').trim() || 'UNVERIFIED';
    const sellerName = String(p.seller_name || '').trim() || 'UNVERIFIED';

    upsertCandidate({
      dedupeKey: `product:${p.id}:${p.slug ?? ''}`,
      title: String(p.title || 'Untitled Listing'),
      sourceType: 'marketplace_listing',
      sourceName: 'FINDIT ETHIO Marketplace',
      sourceDomain: 'finditethio.local',
      sourceUrl: `/products/${String(p.slug || p.id)}`,
      sellerName,
      publicContact: contact,
      priceAmount: priceEtb,
      priceCurrency: String(p.price_currency || 'ETB'),
      priceEtb,
      location: `${String(p.city || 'Ethiopia')}, ${country}`,
      delivery: String(p.delivery_options || 'UNVERIFIED'),
      ethiopiaRelevance: isGlobal ? 'Global → Ethiopia import/buyer match' : 'Domestic Ethiopian demand',
      buyerSegment: Number(p.wholesale_price_etb) > 0 ? 'Wholesale / Retail B2B & B2C' : 'Retail Ethiopian buyers',
      matchedListingId: Number(p.id),
      verified: Boolean(Number(p.seller_verified) && priceEtb !== null),
      commissionRatePct: ratePct,
      commissionModel: p.affiliate_url ? 'affiliate' : 'percentage',
    });
  }

  for (const d of discoveryItems) {
    const haystack = `${d.title ?? ''} ${d.department_name ?? ''} ${d.category_slug ?? ''} ${d.location ?? ''} ${d.source_domain ?? ''}`;
    if (!matchWorkerKeywords(haystack, worker.category_keywords)) continue;

    const rawPrice = Number(d.price_amount);
    const priceAmount = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : null;
    const cur = String(d.price_currency || 'ETB');
    const priceEtb =
      Number(d.price_etb) > 0
        ? Math.round(Number(d.price_etb))
        : toEtb(priceAmount, cur, settings.usd_to_etb_rate, settings.eur_to_etb_rate);
    const catSlug = String(d.category_slug ?? '');
    const rateFraction = catRates.get(catSlug) ?? 0.04;
    const ratePct = Math.round((rateFraction <= 1 ? rateFraction * 100 : rateFraction) * 100) / 100;
    const location = String(d.location || '').trim() || 'UNVERIFIED';
    const isGlobal = !/ethiopia|addis|hawassa|bahir|mekelle|adama|dire|jimma|bishoftu/i.test(location);

    upsertCandidate({
      dedupeKey: `discovery:${d.canonical_url || d.source_url || d.id}`,
      title: String(d.title || 'Untitled Discovery Item'),
      sourceType: 'discovery_item',
      sourceName: String(d.source_name || d.source_domain || 'Public Discovery Feed'),
      sourceDomain: String(d.source_domain || ''),
      sourceUrl: String(d.source_url || d.canonical_url || ''),
      sellerName: String(d.seller_name || '').trim() || 'UNVERIFIED',
      publicContact: String(d.seller_contact || '').trim() || 'UNVERIFIED',
      priceAmount,
      priceCurrency: cur,
      priceEtb,
      location,
      delivery: 'UNVERIFIED',
      ethiopiaRelevance: isGlobal ? 'Global opportunity relevant to Ethiopian buyers' : 'Verified Ethiopian market source',
      buyerSegment: worker.category_group,
      matchedListingId: null,
      verified: Boolean(Number(d.source_verified) && Number(d.http_status) === 200),
      commissionRatePct: ratePct,
      commissionModel: priceEtb ? 'percentage' : 'qualified_lead',
      fixedFeeEtb: priceEtb ? 0 : 750,
    });
  }

  const summary = `${worker.category_group}: ${found} new real item(s) added (${verified} verified, ${dupes} duplicate(s) flagged).`;
  logEvent({
    workerKey: worker.worker_key,
    jobUid,
    eventType: found > 0 ? 'OPPORTUNITIES_DISCOVERED' : 'SCAN_NO_NEW',
    severity: found > 0 ? 'success' : 'info',
    message: summary,
    metadata: { found, verified, dupes },
  });

  return { found, verified, dupes, summary };
}

function executeBuyerDemandWorker(jobUid: string): { found: number; summary: string } {
  const events = mainDb
    .prepare(
      `SELECT query_text, category_slug, search_results_count
       FROM user_events
       WHERE event_type = 'search' AND query_text IS NOT NULL AND TRIM(query_text) != ''
       ORDER BY id DESC
       LIMIT 100`
    )
    .all() as Array<{ query_text: string; category_slug: string | null; search_results_count: number | null }>;

  const alertCount = (mainDb.prepare('SELECT COUNT(*) as c FROM buyer_alerts').get() as { c: number }).c;
  const rfqCount = (mainDb.prepare('SELECT COUNT(*) as c FROM wholesale_rfqs').get() as { c: number }).c;
  const inquiryCount = (mainDb.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c;

  // Match anonymized demand counts to opportunities (never exposing private buyer contacts)
  const opps = cwDb
    .prepare('SELECT opportunity_uid, title, category_group FROM cw_opportunities')
    .all() as Array<{ opportunity_uid: string; title: string; category_group: string }>;

  const updateMatch = cwDb.prepare(
    `UPDATE cw_opportunities
     SET matched_buyer_signal_count = ?,
         pipeline_stage = CASE WHEN pipeline_stage = 'discovered' AND ? > 0 THEN 'matched' ELSE pipeline_stage END,
         updated_at = datetime('now')
     WHERE opportunity_uid = ?`
  );

  let matchedTotal = 0;
  for (const o of opps) {
    const tokens = normalizeText(o.title)
      .split(' ')
      .filter((t) => t.length >= 4);
    let score = 0;
    for (const ev of events) {
      const q = normalizeText(ev.query_text);
      if (q && tokens.some((tok) => q.includes(tok))) {
        score++;
      }
    }
    if (score > 0) matchedTotal++;
    updateMatch.run(score, score, o.opportunity_uid);
  }

  const summary = `Analyzed ${events.length} search event(s), ${alertCount} alert(s), ${rfqCount} RFQ(s), ${inquiryCount} inquiry(ies); matched ${matchedTotal} opportunity(ies).`;
  logEvent({
    workerKey: 'intel_buyer_demand',
    jobUid,
    eventType: 'DEMAND_ANALYZED',
    severity: 'success',
    message: summary,
    metadata: { searchesAnalyzed: events.length, alertCount, rfqCount, inquiryCount, matchedTotal },
  });
  return { found: matchedTotal, summary };
}

function executeVerificationWorker(jobUid: string): { summary: string } {
  const opps = cwDb
    .prepare('SELECT opportunity_uid, title, price_etb, public_contact_info, source_url FROM cw_opportunities')
    .all() as Array<{
    opportunity_uid: string;
    title: string;
    price_etb: number | null;
    public_contact_info: string;
    source_url: string;
  }>;

  const seen = new Map<string, string>();
  let dupes = 0;
  let unverified = 0;

  const upd = cwDb.prepare(
    `UPDATE cw_opportunities
     SET duplicate_status = ?, duplicate_of_uid = ?, verification_status = ?, last_checked_at = datetime('now'), updated_at = datetime('now')
     WHERE opportunity_uid = ?`
  );

  for (const o of opps) {
    const key = normalizeText(o.title);
    const first = seen.get(key);
    let dupStatus = 'unique';
    let dupOf: string | null = null;
    if (first && first !== o.opportunity_uid) {
      dupStatus = 'duplicate_flagged';
      dupOf = first;
      dupes++;
    } else {
      seen.set(key, o.opportunity_uid);
    }
    const verStatus = o.price_etb && o.price_etb > 0 && o.source_url ? 'VERIFIED' : 'UNVERIFIED';
    if (verStatus === 'UNVERIFIED') unverified++;
    upd.run(dupStatus, dupOf, verStatus, o.opportunity_uid);
  }

  const summary = `Audited ${opps.length} opportunity(ies): ${dupes} duplicate(s) flagged, ${unverified} marked UNVERIFIED pending price/source confirmation.`;
  logEvent({
    workerKey: 'verify_prices_dupes',
    jobUid,
    eventType: 'VERIFICATION_AUDIT',
    severity: 'info',
    message: summary,
    metadata: { audited: opps.length, dupes, unverified },
  });
  return { summary };
}

function executeOutreachPrepWorker(jobUid: string): { summary: string } {
  const candidates = cwDb
    .prepare(
      `SELECT opportunity_uid, title, seller_or_supplier_name, public_contact_info, category_group, estimated_commission_etb, commission_rate_pct
       FROM cw_opportunities
       WHERE outreach_status = 'none'
         AND public_contact_info != 'UNVERIFIED'
         AND duplicate_status = 'unique'
       ORDER BY estimated_commission_etb DESC
       LIMIT 10`
    )
    .all() as Array<{
    opportunity_uid: string;
    title: string;
    seller_or_supplier_name: string;
    public_contact_info: string;
    category_group: string;
    estimated_commission_etb: number;
    commission_rate_pct: number;
  }>;

  const upd = cwDb.prepare(
    `UPDATE cw_opportunities
     SET outreach_draft = ?, outreach_status = 'draft_prepared', updated_at = datetime('now')
     WHERE opportunity_uid = ?`
  );

  for (const c of candidates) {
    const draft =
      `Hello ${c.seller_or_supplier_name === 'UNVERIFIED' ? 'Partner' : c.seller_or_supplier_name}, ` +
      `we noticed your listing "${c.title}" in ${c.category_group}. ` +
      `FINDIT ETHIO connects verified sellers with active Ethiopian and regional buyers. ` +
      `If you would like us to feature or broker this listing (transparent disclosed rate: ${c.commission_rate_pct || 4}% or agreed referral fee), ` +
      `please confirm availability and updated terms. [ADMIN APPROVAL REQUIRED BEFORE SENDING]`;
    upd.run(draft, c.opportunity_uid);
  }

  const summary = `Prepared ${candidates.length} seller outreach draft(s) held behind mandatory admin approval.`;
  logEvent({
    workerKey: 'outreach_prep',
    jobUid,
    eventType: 'OUTREACH_PREPARED',
    severity: candidates.length > 0 ? 'success' : 'info',
    message: summary,
    metadata: { drafted: candidates.length },
  });
  return { summary };
}

function executeReportingWorker(jobUid: string): { summary: string } {
  const perf = buildPerformanceMetrics();
  const reportUid = uid('RPT');
  cwDb
    .prepare('INSERT INTO cw_reports (report_uid, report_type, summary_json) VALUES (?, ?, ?)')
    .run(reportUid, 'market_and_revenue_snapshot', JSON.stringify(perf));

  const summary = `Report ${reportUid}: ${perf.totalOpportunities} tracked opportunities, ${perf.actualRevenueCollectedEtb.toLocaleString()} ETB actual collected revenue, ${perf.estimatedCommissionPipelineEtb.toLocaleString()} ETB estimated pipeline (not earned).`;
  logEvent({
    workerKey: 'report_market_revenue',
    jobUid,
    eventType: 'REPORT_GENERATED',
    severity: 'info',
    message: summary,
    metadata: { reportUid, actualRevenue: perf.actualRevenueCollectedEtb },
  });
  return { summary };
}

function enqueueJob(workerKey: string, jobType: string, scheduledBy: 'scheduler' | 'admin_manual' | 'recovery'): string | null {
  const dedupeKey = `${workerKey}:${jobType}`;
  const existing = cwDb
    .prepare("SELECT job_uid FROM cw_jobs WHERE dedupe_key = ? AND status IN ('pending', 'running')")
    .get(dedupeKey) as { job_uid: string } | undefined;
  if (existing) return null;

  const settings = getSettings();
  const jobUid = uid('JOB');
  cwDb
    .prepare(
      `INSERT INTO cw_jobs (job_uid, worker_key, job_type, dedupe_key, status, max_attempts, scheduled_by)
       VALUES (?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(jobUid, workerKey, jobType, dedupeKey, settings.max_retries, scheduledBy);
  return jobUid;
}

function runSingleJob(jobUid: string): void {
  const job = cwDb.prepare('SELECT * FROM cw_jobs WHERE job_uid = ?').get(jobUid) as {
    job_uid: string;
    worker_key: string;
    attempts: number;
    max_attempts: number;
  } | undefined;
  if (!job) return;

  const workerSeed = WORKER_CATALOG.find((w) => w.worker_key === job.worker_key);
  if (!workerSeed) return;

  const settings = getSettings();
  if (settings.api_calls_today >= settings.daily_api_quota) {
    cwDb
      .prepare("UPDATE cw_jobs SET status = 'paused', error_message = 'Daily API quota reached' WHERE job_uid = ?")
      .run(job.job_uid);
    logEvent({
      workerKey: job.worker_key,
      jobUid: job.job_uid,
      eventType: 'QUOTA_PAUSED',
      severity: 'warning',
      message: `Job paused because daily quota (${settings.daily_api_quota}) was reached.`,
    });
    return;
  }

  const startedAt = Date.now();
  cwDb
    .prepare("UPDATE cw_jobs SET status = 'running', attempts = attempts + 1, started_at = datetime('now') WHERE job_uid = ?")
    .run(job.job_uid);
  cwDb
    .prepare("UPDATE cw_workers SET status = 'running', last_run_at = datetime('now'), updated_at = datetime('now') WHERE worker_key = ?")
    .run(job.worker_key);
  cwDb.prepare('UPDATE cw_settings SET api_calls_today = api_calls_today + 1 WHERE id = 1').run();

  try {
    let summary = '';
    let found = 0;

    if (workerSeed.worker_group === 'discovery') {
      const res = executeDiscoveryWorker(workerSeed, job.job_uid);
      summary = res.summary;
      found = res.found;
    } else if (workerSeed.worker_key === 'intel_buyer_demand') {
      const res = executeBuyerDemandWorker(job.job_uid);
      summary = res.summary;
      found = res.found;
    } else if (workerSeed.worker_key === 'verify_prices_dupes') {
      summary = executeVerificationWorker(job.job_uid).summary;
    } else if (workerSeed.worker_key === 'outreach_prep') {
      summary = executeOutreachPrepWorker(job.job_uid).summary;
    } else {
      summary = executeReportingWorker(job.job_uid).summary;
    }

    const durationMs = Math.max(1, Date.now() - startedAt);
    cwDb
      .prepare(
        `UPDATE cw_jobs
         SET status = 'completed', finished_at = datetime('now'), duration_ms = ?, result_summary = ?, error_message = NULL
         WHERE job_uid = ?`
      )
      .run(durationMs, summary, job.job_uid);

    const wRow = cwDb
      .prepare('SELECT interval_minutes, total_runs, avg_duration_ms FROM cw_workers WHERE worker_key = ?')
      .get(job.worker_key) as { interval_minutes: number; total_runs: number; avg_duration_ms: number };
    const nextRuns = (wRow.total_runs || 0) + 1;
    const nextAvg = Math.round(((wRow.avg_duration_ms || 0) * (wRow.total_runs || 0) + durationMs) / nextRuns);

    cwDb
      .prepare(
        `UPDATE cw_workers
         SET status = CASE WHEN status = 'paused' OR status = 'stopped' THEN status ELSE 'idle' END,
             last_success_at = datetime('now'),
             next_run_at = datetime('now', '+' || interval_minutes || ' minutes'),
             last_error = NULL,
             total_runs = total_runs + 1,
             successful_runs = successful_runs + 1,
             opportunities_found = opportunities_found + ?,
             avg_duration_ms = ?,
             updated_at = datetime('now')
         WHERE worker_key = ?`
      )
      .run(found, nextAvg, job.worker_key);
  } catch (err) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const errMsg = err instanceof Error ? err.message : String(err);
    const nextAttempt = job.attempts + 1;
    const canRetry = nextAttempt < job.max_attempts;
    const backoffSeconds = Math.min(3600, Math.pow(2, nextAttempt) * 30);

    if (canRetry) {
      cwDb
        .prepare(
          `UPDATE cw_jobs
           SET status = 'pending', next_retry_at = datetime('now', '+' || ? || ' seconds'), duration_ms = ?, error_message = ?
           WHERE job_uid = ?`
        )
        .run(backoffSeconds, durationMs, errMsg.slice(0, 400), job.job_uid);
    } else {
      cwDb
        .prepare(
          `UPDATE cw_jobs
           SET status = 'failed', finished_at = datetime('now'), duration_ms = ?, error_message = ?
           WHERE job_uid = ?`
        )
        .run(durationMs, errMsg.slice(0, 400), job.job_uid);
    }

    cwDb
      .prepare(
        `UPDATE cw_workers
         SET status = 'error', last_error = ?, total_runs = total_runs + 1, failed_runs = failed_runs + 1,
             next_run_at = datetime('now', '+' || interval_minutes || ' minutes'), updated_at = datetime('now')
         WHERE worker_key = ?`
      )
      .run(errMsg.slice(0, 300), job.worker_key);

    logEvent({
      workerKey: job.worker_key,
      jobUid: job.job_uid,
      eventType: canRetry ? 'JOB_RETRY_SCHEDULED' : 'JOB_FAILED',
      severity: 'error',
      message: `${errMsg.slice(0, 220)}${canRetry ? ` (retry in ${backoffSeconds}s)` : ' (max retries reached)'}`,
    });
  }
}

export function recoverInterruptedJobs(): number {
  initContinuousWorkforceDb();
  const stuck = cwDb
    .prepare("SELECT job_uid, worker_key FROM cw_jobs WHERE status = 'running'")
    .all() as Array<{ job_uid: string; worker_key: string }>;
  if (stuck.length === 0) return 0;

  for (const s of stuck) {
    cwDb
      .prepare("UPDATE cw_jobs SET status = 'pending', next_retry_at = datetime('now'), error_message = 'Recovered after server restart' WHERE job_uid = ?")
      .run(s.job_uid);
    cwDb
      .prepare("UPDATE cw_workers SET status = 'idle' WHERE worker_key = ? AND status = 'running'")
      .run(s.worker_key);
    logEvent({
      workerKey: s.worker_key,
      jobUid: s.job_uid,
      eventType: 'JOB_RECOVERED',
      severity: 'warning',
      message: 'Recovered unfinished job after server restart.',
    });
  }
  return stuck.length;
}

export function runWorkforceSchedulerTick(): void {
  if (tickInFlight) return;
  tickInFlight = true;
  try {
    initContinuousWorkforceDb();
    const settings = getSettings();
    if (settings.global_mode !== 'running') return;

    // Enqueue due enabled workers
    const dueWorkers = cwDb
      .prepare(
        `SELECT worker_key, worker_group
         FROM cw_workers
         WHERE enabled = 1
           AND status NOT IN ('paused', 'stopped')
           AND (next_run_at IS NULL OR next_run_at <= datetime('now'))
         ORDER BY priority ASC, COALESCE(last_run_at, '1970-01-01') ASC
         LIMIT 6`
      )
      .all() as Array<{ worker_key: string; worker_group: string }>;

    for (const w of dueWorkers) {
      enqueueJob(w.worker_key, w.worker_group, 'scheduler');
    }

    // Execute up to max_concurrency ready pending jobs
    const runningCount = (cwDb.prepare("SELECT COUNT(*) as c FROM cw_jobs WHERE status = 'running'").get() as { c: number }).c;
    const capacity = Math.max(0, settings.max_concurrency - runningCount);
    if (capacity <= 0) return;

    const readyJobs = cwDb
      .prepare(
        `SELECT job_uid FROM cw_jobs
         WHERE status = 'pending' AND (next_retry_at IS NULL OR next_retry_at <= datetime('now'))
         ORDER BY created_at ASC
         LIMIT ?`
      )
      .all(capacity) as Array<{ job_uid: string }>;

    for (const j of readyJobs) {
      runSingleJob(j.job_uid);
    }
  } finally {
    tickInFlight = false;
  }
}

export function startContinuousWorkforceScheduler(): void {
  initContinuousWorkforceDb();
  const recovered = recoverInterruptedJobs();
  if (recovered > 0) {
    console.log(`[ContinuousWorkforce] Recovered ${recovered} interrupted job(s) on boot.`);
  }
  if (schedulerHandle) return;

  // Initial non-blocking sweep 2.5s after boot so real backend data populates immediately
  setTimeout(() => {
    try {
      runWorkforceSchedulerTick();
    } catch (err) {
      console.error('[ContinuousWorkforce] Initial tick error:', err);
    }
  }, 2500);

  // Continuous background execution every 30 seconds (no browser tab required)
  schedulerHandle = setInterval(() => {
    try {
      runWorkforceSchedulerTick();
    } catch (err) {
      console.error('[ContinuousWorkforce] Scheduler tick error:', err);
    }
  }, 30_000);
}

function buildPerformanceMetrics() {
  const oppAgg = cwDb
    .prepare(
      `SELECT
        COUNT(*) as totalOpportunities,
        SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END) as discoveredToday,
        SUM(CASE WHEN verification_status = 'VERIFIED' THEN 1 ELSE 0 END) as verifiedTotal,
        SUM(CASE WHEN verification_status = 'VERIFIED' AND date(created_at) = date('now') THEN 1 ELSE 0 END) as verifiedToday,
        SUM(CASE WHEN seller_or_supplier_name != 'UNVERIFIED' THEN 1 ELSE 0 END) as suppliersFound,
        SUM(CASE WHEN matched_buyer_signal_count > 0 THEN 1 ELSE 0 END) as potentialBuyersMatched,
        SUM(CASE WHEN outreach_status IN ('draft_prepared', 'approved_to_send', 'sent') THEN 1 ELSE 0 END) as outreachPrepared,
        SUM(CASE WHEN outreach_status = 'sent' THEN 1 ELSE 0 END) as outreachSent,
        SUM(CASE WHEN pipeline_stage = 'awaiting_approval' THEN 1 ELSE 0 END) as awaitingApproval,
        SUM(CASE WHEN pipeline_stage IN ('approved', 'published', 'outreach_approved') THEN 1 ELSE 0 END) as approvedOrPublished,
        SUM(CASE WHEN pipeline_stage = 'revenue_confirmed' THEN 1 ELSE 0 END) as confirmedTransactions,
        COALESCE(SUM(CASE WHEN duplicate_status = 'unique' THEN estimated_commission_etb ELSE 0 END), 0) as estimatedCommissionPipelineEtb,
        COALESCE(SUM(actual_revenue_etb), 0) as actualRevenueCollectedEtb
      FROM cw_opportunities`
    )
    .get() as Record<string, number | null>;

  const qualifiedLeads = (mainDb.prepare('SELECT COUNT(*) as c FROM seller_leads').get() as { c: number }).c;
  const sellerResponses = (mainDb.prepare("SELECT COUNT(*) as c FROM inquiries WHERE seller_reply IS NOT NULL AND TRIM(seller_reply) != ''").get() as { c: number }).c;

  return {
    totalOpportunities: Number(oppAgg.totalOpportunities || 0),
    discoveredToday: Number(oppAgg.discoveredToday || 0),
    verifiedTotal: Number(oppAgg.verifiedTotal || 0),
    verifiedToday: Number(oppAgg.verifiedToday || 0),
    suppliersFound: Number(oppAgg.suppliersFound || 0),
    potentialBuyersMatched: Number(oppAgg.potentialBuyersMatched || 0),
    outreachPrepared: Number(oppAgg.outreachPrepared || 0),
    outreachSent: Number(oppAgg.outreachSent || 0),
    responsesReceived: sellerResponses,
    qualifiedLeads,
    awaitingApproval: Number(oppAgg.awaitingApproval || 0),
    approvedOrPublished: Number(oppAgg.approvedOrPublished || 0),
    confirmedTransactions: Number(oppAgg.confirmedTransactions || 0),
    estimatedCommissionPipelineEtb: Math.round(Number(oppAgg.estimatedCommissionPipelineEtb || 0)),
    actualRevenueCollectedEtb: Math.round(Number(oppAgg.actualRevenueCollectedEtb || 0)),
  };
}

export function registerContinuousWorkforceRoutes(
  app: Express,
  deps: { requireRole: (roles: Array<'admin' | 'seller' | 'buyer'>) => RequestHandler }
): void {
  initContinuousWorkforceDb();
  const requireAdmin = deps.requireRole(['admin']);

  // ADMIN-ONLY: Overview of settings, workers, pipeline, performance, jobs, events, reports
  app.get('/api/admin/continuous-workforce/overview', requireAdmin, (_req: Request, res: Response) => {
    try {
      const settings = getSettings();
      const workers = cwDb
        .prepare('SELECT * FROM cw_workers ORDER BY priority ASC, worker_group ASC, name ASC')
        .all() as Array<Record<string, unknown>>;

      const workerSummary = {
        total: workers.length,
        executing: workers.filter((w) => w.status === 'running').length,
        waiting: workers.filter((w) => w.status === 'idle').length,
        paused: workers.filter((w) => w.status === 'paused' || w.status === 'stopped').length,
        errors: workers.filter((w) => w.status === 'error').length,
        lastSuccessfulExecution:
          workers
            .map((w) => (w.last_success_at ? String(w.last_success_at) : ''))
            .filter(Boolean)
            .sort()
            .pop() || null,
        nextScheduledExecution:
          workers
            .filter((w) => w.enabled === 1 && w.next_run_at)
            .map((w) => String(w.next_run_at))
            .sort()[0] || null,
      };

      const jobCounts = cwDb
        .prepare(
          `SELECT status, COUNT(*) as count FROM cw_jobs GROUP BY status`
        )
        .all() as Array<{ status: string; count: number }>;

      const recentEvents = cwDb
        .prepare('SELECT * FROM cw_events ORDER BY created_at DESC, rowid DESC LIMIT 40')
        .all();

      const recentReports = cwDb
        .prepare('SELECT * FROM cw_reports ORDER BY created_at DESC LIMIT 8')
        .all()
        .map((r: any) => ({
          ...r,
          summary: (() => {
            try {
              return JSON.parse(r.summary_json);
            } catch {
              return {};
            }
          })(),
        }));

      const pipelineStages = cwDb
        .prepare('SELECT pipeline_stage, COUNT(*) as count FROM cw_opportunities GROUP BY pipeline_stage')
        .all();

      res.json({
        ok: true,
        settings,
        workerSummary,
        workers,
        jobCounts,
        pipelineStages,
        performance: buildPerformanceMetrics(),
        recentEvents,
        recentReports,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load workforce overview.' });
    }
  });

  // ADMIN-ONLY: Filterable opportunities pipeline
  app.get('/api/admin/continuous-workforce/opportunities', requireAdmin, (req: Request, res: Response) => {
    try {
      const stage = String(req.query.stage || 'all').trim();
      const category = String(req.query.category || 'all').trim();
      const verification = String(req.query.verification || 'all').trim();
      const search = String(req.query.search || '').trim();

      const clauses: string[] = ['1=1'];
      const args: Array<string | number> = [];

      if (stage && stage !== 'all') {
        clauses.push('pipeline_stage = ?');
        args.push(stage);
      }
      if (category && category !== 'all') {
        clauses.push('category_group = ?');
        args.push(category);
      }
      if (verification && verification !== 'all') {
        clauses.push('verification_status = ?');
        args.push(verification);
      }
      if (search) {
        clauses.push('(LOWER(title) LIKE ? OR LOWER(seller_or_supplier_name) LIKE ? OR LOWER(source_name) LIKE ?)');
        const q = `%${search.toLowerCase()}%`;
        args.push(q, q, q);
      }

      const rows = cwDb
        .prepare(
          `SELECT * FROM cw_opportunities WHERE ${clauses.join(' AND ')} ORDER BY estimated_commission_etb DESC, updated_at DESC LIMIT 200`
        )
        .all(...args);

      res.json({ ok: true, opportunities: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load opportunities.' });
    }
  });

  // ADMIN-ONLY: Persistent job queue
  app.get('/api/admin/continuous-workforce/jobs', requireAdmin, (_req: Request, res: Response) => {
    try {
      const jobs = cwDb
        .prepare('SELECT * FROM cw_jobs ORDER BY created_at DESC, rowid DESC LIMIT 100')
        .all();
      res.json({ ok: true, jobs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load job queue.' });
    }
  });

  // ADMIN-ONLY: Worker logs / events
  app.get('/api/admin/continuous-workforce/logs', requireAdmin, (req: Request, res: Response) => {
    try {
      const workerKey = String(req.query.workerKey || '').trim();
      const rows = workerKey
        ? cwDb
            .prepare('SELECT * FROM cw_events WHERE worker_key = ? ORDER BY created_at DESC, rowid DESC LIMIT 120')
            .all(workerKey)
        : cwDb
            .prepare('SELECT * FROM cw_events ORDER BY created_at DESC, rowid DESC LIMIT 120')
            .all();
      res.json({ ok: true, logs: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load worker logs.' });
    }
  });

  // ADMIN-ONLY: Global workforce control
  app.post('/api/admin/continuous-workforce/control', requireAdmin, (req: AuthedReq, res: Response) => {
    try {
      const action = String(req.body?.action || '').trim();
      const actor = req.user?.email || 'admin';

      if (action === 'start_all' || action === 'resume_all') {
        cwDb
          .prepare("UPDATE cw_settings SET global_mode = 'running', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb
          .prepare("UPDATE cw_workers SET status = 'idle', enabled = 1, updated_at = datetime('now') WHERE status IN ('paused', 'stopped')")
          .run();
        logEvent({
          workerKey: 'system',
          eventType: action === 'start_all' ? 'WORKFORCE_STARTED' : 'WORKFORCE_RESUMED',
          severity: 'success',
          message: `Administrator ${actor} executed ${action.toUpperCase()}.`,
        });
        runWorkforceSchedulerTick();
        return res.json({ ok: true, global_mode: 'running' });
      }

      if (action === 'pause_all') {
        cwDb
          .prepare("UPDATE cw_settings SET global_mode = 'paused', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb
          .prepare("UPDATE cw_workers SET status = 'paused', updated_at = datetime('now') WHERE status = 'idle'")
          .run();
        logEvent({
          workerKey: 'system',
          eventType: 'WORKFORCE_PAUSED',
          severity: 'warning',
          message: `Administrator ${actor} paused all scheduled workers.`,
        });
        return res.json({ ok: true, global_mode: 'paused' });
      }

      if (action === 'stop_all') {
        cwDb
          .prepare("UPDATE cw_settings SET global_mode = 'stopped', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb
          .prepare("UPDATE cw_workers SET status = 'stopped', enabled = 0, updated_at = datetime('now')")
          .run();
        cwDb
          .prepare("UPDATE cw_jobs SET status = 'paused' WHERE status = 'pending'")
          .run();
        logEvent({
          workerKey: 'system',
          eventType: 'WORKFORCE_STOPPED',
          severity: 'warning',
          message: `Administrator ${actor} stopped all workers and paused pending jobs.`,
        });
        return res.json({ ok: true, global_mode: 'stopped' });
      }

      if (action === 'run_tick') {
        cwDb
          .prepare("UPDATE cw_settings SET global_mode = 'running', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        runWorkforceSchedulerTick();
        return res.json({ ok: true, message: 'Scheduler cycle executed.' });
      }

      if (action === 'update_settings') {
        const maxConcurrency = Math.max(1, Math.min(8, Number(req.body?.max_concurrency) || 2));
        const dailyApiQuota = Math.max(10, Math.min(5000, Number(req.body?.daily_api_quota) || 200));
        const maxRetries = Math.max(1, Math.min(6, Number(req.body?.max_retries) || 3));
        const usdToEtb = Math.max(50, Math.min(1000, Number(req.body?.usd_to_etb_rate) || 125));
        const eurToEtb = Math.max(50, Math.min(1000, Number(req.body?.eur_to_etb_rate) || 135));
        cwDb
          .prepare(
            `UPDATE cw_settings
             SET max_concurrency = ?, daily_api_quota = ?, max_retries = ?, usd_to_etb_rate = ?, eur_to_etb_rate = ?, updated_at = datetime('now'), updated_by = ?
             WHERE id = 1`
          )
          .run(maxConcurrency, dailyApiQuota, maxRetries, usdToEtb, eurToEtb, actor);
        logEvent({
          workerKey: 'system',
          eventType: 'SETTINGS_UPDATED',
          severity: 'info',
          message: `Admin updated concurrency=${maxConcurrency}, quota=${dailyApiQuota}/day, 1 USD=${usdToEtb} ETB.`,
        });
        return res.json({ ok: true, settings: getSettings() });
      }

      return res.status(400).json({ error: `Unsupported action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Control action failed.' });
    }
  });

  // ADMIN-ONLY: Individual worker controls
  app.post('/api/admin/continuous-workforce/workers/:workerKey/control', requireAdmin, (req: AuthedReq, res: Response) => {
    try {
      const workerKey = String(req.params.workerKey || '').trim();
      const action = String(req.body?.action || '').trim();
      const actor = req.user?.email || 'admin';

      const worker = cwDb.prepare('SELECT * FROM cw_workers WHERE worker_key = ?').get(workerKey) as
        | { worker_key: string; worker_group: string; name: string }
        | undefined;
      if (!worker) return res.status(404).json({ error: 'Worker not found.' });

      if (action === 'start_now') {
        cwDb.prepare("UPDATE cw_workers SET enabled = 1, status = 'idle' WHERE worker_key = ?").run(workerKey);
        const jobUid = enqueueJob(workerKey, worker.worker_group, 'admin_manual');
        if (jobUid) {
          runSingleJob(jobUid);
        }
        return res.json({ ok: true, jobUid });
      }

      if (action === 'pause') {
        cwDb.prepare("UPDATE cw_workers SET status = 'paused', updated_at = datetime('now') WHERE worker_key = ?").run(workerKey);
        logEvent({ workerKey, eventType: 'WORKER_PAUSED', severity: 'warning', message: `Paused by ${actor}.` });
        return res.json({ ok: true, status: 'paused' });
      }

      if (action === 'resume') {
        cwDb.prepare("UPDATE cw_workers SET status = 'idle', enabled = 1, updated_at = datetime('now') WHERE worker_key = ?").run(workerKey);
        logEvent({ workerKey, eventType: 'WORKER_RESUMED', severity: 'success', message: `Resumed by ${actor}.` });
        return res.json({ ok: true, status: 'idle' });
      }

      if (action === 'stop') {
        cwDb.prepare("UPDATE cw_workers SET status = 'stopped', enabled = 0, updated_at = datetime('now') WHERE worker_key = ?").run(workerKey);
        logEvent({ workerKey, eventType: 'WORKER_STOPPED', severity: 'warning', message: `Stopped by ${actor}.` });
        return res.json({ ok: true, status: 'stopped' });
      }

      if (action === 'update_interval') {
        const mins = Math.max(5, Math.min(1440, Math.round(Number(req.body?.interval_minutes) || 30)));
        cwDb
          .prepare(
            `UPDATE cw_workers
             SET interval_minutes = ?, next_run_at = datetime('now', '+' || ? || ' minutes'), updated_at = datetime('now')
             WHERE worker_key = ?`
          )
          .run(mins, mins, workerKey);
        logEvent({ workerKey, eventType: 'SCHEDULE_UPDATED', severity: 'info', message: `Execution interval set to every ${mins} minute(s) by ${actor}.` });
        return res.json({ ok: true, interval_minutes: mins });
      }

      return res.status(400).json({ error: `Unsupported worker action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Worker control failed.' });
    }
  });

  // ADMIN-ONLY: Opportunity approval, outreach approval, commission recalculation & revenue confirmation
  app.post('/api/admin/continuous-workforce/opportunities/:uid/action', requireAdmin, (req: AuthedReq, res: Response) => {
    try {
      const oppUid = String(req.params.uid || '').trim();
      const action = String(req.body?.action || '').trim();
      const actor = req.user?.email || 'admin';

      const opp = cwDb.prepare('SELECT * FROM cw_opportunities WHERE opportunity_uid = ?').get(oppUid) as
        | Record<string, unknown>
        | undefined;
      if (!opp) return res.status(404).json({ error: 'Opportunity not found.' });

      if (action === 'approve') {
        cwDb
          .prepare(
            `UPDATE cw_opportunities
             SET pipeline_stage = 'approved', approved_by = ?, approved_at = datetime('now'), admin_notes = ?, updated_at = datetime('now')
             WHERE opportunity_uid = ?`
          )
          .run(actor, String(req.body?.notes || '').slice(0, 400), oppUid);
        logEvent({
          workerKey: String(opp.worker_key),
          eventType: 'OPPORTUNITY_APPROVED',
          severity: 'success',
          message: `Approved by ${actor}: ${String(opp.title).slice(0, 80)}`,
        });
        return res.json({ ok: true, pipeline_stage: 'approved' });
      }

      if (action === 'reject') {
        cwDb
          .prepare(
            `UPDATE cw_opportunities
             SET pipeline_stage = 'rejected', approved_by = ?, approved_at = datetime('now'), admin_notes = ?, updated_at = datetime('now')
             WHERE opportunity_uid = ?`
          )
          .run(actor, String(req.body?.notes || '').slice(0, 400), oppUid);
        logEvent({
          workerKey: String(opp.worker_key),
          eventType: 'OPPORTUNITY_REJECTED',
          severity: 'warning',
          message: `Rejected by ${actor}: ${String(opp.title).slice(0, 80)}`,
        });
        return res.json({ ok: true, pipeline_stage: 'rejected' });
      }

      if (action === 'approve_outreach') {
        const draft = String(req.body?.outreach_draft || opp.outreach_draft || '').trim();
        cwDb
          .prepare(
            `UPDATE cw_opportunities
             SET outreach_status = 'approved_to_send', outreach_draft = ?, pipeline_stage = 'outreach_approved',
                 approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
             WHERE opportunity_uid = ?`
          )
          .run(draft.slice(0, 1200), actor, oppUid);
        logEvent({
          workerKey: 'outreach_prep',
          eventType: 'OUTREACH_APPROVED',
          severity: 'success',
          message: `Seller outreach approved by ${actor} for ${String(opp.title).slice(0, 80)}. Ready for manual dispatch.`,
        });
        return res.json({ ok: true, outreach_status: 'approved_to_send' });
      }

      if (action === 'recalculate_commission') {
        const settings = getSettings();
        const model = String(req.body?.commission_model || opp.commission_model || 'percentage') as CommissionModel;
        const calc = calculateCommissionBreakdown({
          supplierPriceEtb: Number(req.body?.supplier_price_etb ?? opp.supplier_price_etb ?? 0),
          deliveryCostEtb: Number(req.body?.estimated_delivery_cost_etb ?? opp.estimated_delivery_cost_etb ?? 0),
          transactionCostEtb: Number(req.body?.transaction_cost_etb ?? opp.transaction_cost_etb ?? 0),
          proposedSellingPriceEtb: Number(req.body?.proposed_selling_price_etb ?? opp.proposed_selling_price_etb ?? 0),
          commissionModel: model,
          commissionRatePct: Number(req.body?.commission_rate_pct ?? opp.commission_rate_pct ?? 4),
          fixedFeeEtb: Number(req.body?.fixed_fee_etb ?? opp.fixed_fee_etb ?? 0),
          usdToEtb: settings.usd_to_etb_rate,
        });
        const confidence = String(req.body?.confidence_level || opp.confidence_level || 'medium');
        cwDb
          .prepare(
            `UPDATE cw_opportunities
             SET commission_model = ?, supplier_price_etb = ?, estimated_delivery_cost_etb = ?,
                 transaction_cost_etb = ?, proposed_selling_price_etb = ?, gross_margin_etb = ?,
                 commission_rate_pct = ?, fixed_fee_etb = ?, estimated_commission_etb = ?,
                 estimated_net_revenue_etb = ?, fx_assumption = ?, confidence_level = ?,
                 updated_at = datetime('now')
             WHERE opportunity_uid = ?`
          )
          .run(
            model,
            calc.supplier_price_etb,
            calc.estimated_delivery_cost_etb,
            calc.transaction_cost_etb,
            calc.proposed_selling_price_etb,
            calc.gross_margin_etb,
            calc.commission_rate_pct,
            calc.fixed_fee_etb,
            calc.estimated_commission_etb,
            calc.estimated_net_revenue_etb,
            calc.fx_assumption,
            confidence,
            oppUid
          );
        return res.json({ ok: true, calculation: calc });
      }

      if (action === 'confirm_revenue') {
        const gateway = String(req.body?.payment_gateway || '').trim();
        const reference = String(req.body?.payment_reference || '').trim();
        const amountEtb = Number(req.body?.amount_etb || 0);

        if (!gateway || gateway.length < 2) {
          return res.status(400).json({ error: 'Payment gateway name (e.g., Telebirr, Chapa, CBE) is required.' });
        }
        if (!reference || reference.length < 5) {
          return res.status(400).json({ error: 'Genuine payment transaction reference (>= 5 characters) is required.' });
        }
        if (!Number.isFinite(amountEtb) || amountEtb <= 0) {
          return res.status(400).json({ error: 'Confirmed payment amount must be greater than 0 ETB.' });
        }

        const channelMap: Record<CommissionModel, RevenueChannelCode> = {
          percentage: 'B',
          fixed_referral: 'A',
          featured_listing: 'D',
          supplier_subscription: 'E',
          qualified_lead: 'C',
          affiliate: 'A',
          sponsored_placement: 'H',
        };
        const chCode = channelMap[String(opp.commission_model) as CommissionModel] || 'A';

        const ledgerRes = confirmAuthoritativePayment({
          channelCode: chCode,
          requestUid: oppUid,
          sourceReference: String(opp.title),
          amountEtb,
          paymentGateway: gateway,
          paymentReference: reference,
          verifiedBy: actor,
          notes: `Confirmed from Continuous AI Workforce opportunity ${oppUid}.`,
        });

        if (!ledgerRes.ok) {
          return res.status(400).json({ error: ledgerRes.error });
        }

        cwDb
          .prepare(
            `UPDATE cw_opportunities
             SET pipeline_stage = 'revenue_confirmed', actual_revenue_etb = ?, payment_gateway = ?,
                 payment_reference = ?, approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now')
             WHERE opportunity_uid = ?`
          )
          .run(amountEtb, gateway, reference, actor, oppUid);

        logEvent({
          workerKey: String(opp.worker_key),
          eventType: 'REVENUE_CONFIRMED',
          severity: 'success',
          message: `Confirmed ${amountEtb.toLocaleString()} ETB via ${gateway} (ref ${reference}) by ${actor}.`,
        });
        return res.json({ ok: true, actual_revenue_etb: amountEtb, ledgerEntry: ledgerRes.entry });
      }

      return res.status(400).json({ error: `Unsupported opportunity action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Opportunity action failed.' });
    }
  });
}
