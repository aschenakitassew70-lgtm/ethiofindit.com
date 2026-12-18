import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db as mainDb } from './db.ts';
import { cwDb, calculateCommissionBreakdown } from './continuousWorkforceEngine.ts';

interface AuthedReq extends Request {
  user?: {
    id: number;
    name: string;
    email: string;
    role: string;
  };
}

export type AcquisitionSourceType =
  | 'supplier_feed'
  | 'approved_affiliate'
  | 'partner_api'
  | 'seller_submitted'
  | 'public_discovery';

export type AcquisitionScheduleTier =
  | 'high_demand'
  | 'general'
  | 'international'
  | 'freshness'
  | 'expiry';

export type AcquisitionListingStatus =
  | 'awaiting_admin_approval'
  | 'auto_published'
  | 'published_to_marketplace'
  | 'rejected'
  | 'stale_flagged'
  | 'expired';

interface AcquisitionAgentSeed {
  agent_key: string;
  name: string;
  category_slug: string;
  display_category: string;
  schedule_tier: AcquisitionScheduleTier;
  interval_minutes: number;
  keywords: string[];
  default_commission_pct: number;
}

// 17 Dedicated Category Product Acquisition Agents + 2 Maintenance Agents (Freshness & Expiry)
const ACQUISITION_AGENTS: AcquisitionAgentSeed[] = [
  // High-demand categories (15 minutes)
  { agent_key: 'acq_cars', name: 'Cars Acquisition Agent', category_slug: 'cars-vehicles', display_category: 'Cars', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['car', 'vehicle', 'auto', 'toyota', 'hyundai', 'suzuki', 'hilux', 'sedan', 'suv', 'motors'], default_commission_pct: 2.0 },
  { agent_key: 'acq_motorcycles', name: 'Motorcycles Acquisition Agent', category_slug: 'cars-vehicles', display_category: 'Motorcycles', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['motorcycle', 'motorbike', 'bajaj', 'tvs', 'scooter', 'bike', 'moto'], default_commission_pct: 3.5 },
  { agent_key: 'acq_houses_rent', name: 'Houses for Rent Acquisition Agent', category_slug: 'real-estate', display_category: 'Houses for rent', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['for rent', 'rental', 'lease', 'furnished', 'apartment rent', 'studio', 'bedroom'], default_commission_pct: 4.0 },
  { agent_key: 'acq_houses_sale', name: 'Houses for Sale Acquisition Agent', category_slug: 'real-estate', display_category: 'Houses for sale', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['house', 'villa', 'apartment', 'condominium', 'home', 'real estate', 'property'], default_commission_pct: 1.5 },
  { agent_key: 'acq_smartphones', name: 'Smartphones Acquisition Agent', category_slug: 'smartphones-accessories', display_category: 'Smartphones', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['phone', 'smartphone', 'iphone', 'samsung', 'pixel', 'charger', 'microphone', 'earbuds', 'cable'], default_commission_pct: 6.0 },
  { agent_key: 'acq_laptops', name: 'Laptops Acquisition Agent', category_slug: 'computers-technology', display_category: 'Laptops', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['laptop', 'macbook', 'dell', 'hp', 'lenovo', 'computer', 'desktop', 'monitor', 'ssd', 'tablet'], default_commission_pct: 5.5 },
  { agent_key: 'acq_electronics', name: 'Electronics Acquisition Agent', category_slug: 'electronics-gadgets', display_category: 'Electronics', schedule_tier: 'high_demand', interval_minutes: 15, keywords: ['electronics', 'projector', 'tv', 'audio', 'camera', 'speaker', 'watch', 'smart', 'led', 'gadget'], default_commission_pct: 6.0 },

  // General categories (30 minutes)
  { agent_key: 'acq_land', name: 'Land Acquisition Agent', category_slug: 'real-estate', display_category: 'Land', schedule_tier: 'general', interval_minutes: 30, keywords: ['land', 'plot', 'acre', 'sqm', 'warehouse', 'estate', 'commercial building'], default_commission_pct: 1.5 },
  { agent_key: 'acq_furniture', name: 'Furniture Acquisition Agent', category_slug: 'furniture-interior', display_category: 'Furniture', schedule_tier: 'general', interval_minutes: 30, keywords: ['furniture', 'sofa', 'table', 'bed', 'chair', 'interior', 'light', 'lamp', 'kitchen', 'appliance', 'fridge'], default_commission_pct: 6.5 },
  { agent_key: 'acq_clothing', name: 'Clothing Acquisition Agent', category_slug: 'fashion-apparel', display_category: 'Clothing', schedule_tier: 'general', interval_minutes: 30, keywords: ['clothing', 'fashion', 'shoe', 'shoes', 'dress', 'jacket', 'bag', 'apparel', 'wear', 'shirt'], default_commission_pct: 8.0 },
  { agent_key: 'acq_beauty', name: 'Beauty Products Acquisition Agent', category_slug: 'beauty-personal-care', display_category: 'Beauty products', schedule_tier: 'general', interval_minutes: 30, keywords: ['beauty', 'cosmetic', 'skincare', 'perfume', 'hair', 'makeup', 'lotion', 'grooming'], default_commission_pct: 8.5 },
  { agent_key: 'acq_agriculture', name: 'Agriculture Acquisition Agent', category_slug: 'agriculture-food', display_category: 'Agriculture', schedule_tier: 'general', interval_minutes: 30, keywords: ['agriculture', 'farm', 'coffee', 'teff', 'honey', 'sesame', 'grain', 'seed', 'agro', 'irrigation'], default_commission_pct: 3.5 },
  { agent_key: 'acq_construction', name: 'Construction Materials Acquisition Agent', category_slug: 'construction-materials', display_category: 'Construction materials', schedule_tier: 'general', interval_minutes: 30, keywords: ['construction', 'cement', 'rebar', 'steel', 'tile', 'paint', 'pipe', 'plumbing', 'hardware', 'building'], default_commission_pct: 3.0 },
  { agent_key: 'acq_machinery', name: 'Machinery Acquisition Agent', category_slug: 'industrial-equipment', display_category: 'Machinery', schedule_tier: 'general', interval_minutes: 30, keywords: ['machinery', 'machine', 'industrial', 'generator', 'solar', 'inverter', 'battery', 'pump', 'engineering', 'compressor'], default_commission_pct: 4.0 },
  { agent_key: 'acq_wholesale', name: 'Wholesale Goods Acquisition Agent', category_slug: 'wholesale-b2b', display_category: 'Wholesale goods', schedule_tier: 'general', interval_minutes: 30, keywords: ['wholesale', 'bulk', 'moq', 'carton', 'pallet', 'b2b', 'distributor', 'trading'], default_commission_pct: 4.0 },
  { agent_key: 'acq_local_services', name: 'Local Services Acquisition Agent', category_slug: 'local-services', display_category: 'Local services', schedule_tier: 'general', interval_minutes: 30, keywords: ['service', 'installation', 'repair', 'design', 'architecture', 'logistics', 'delivery', 'consulting', 'plc'], default_commission_pct: 6.0 },

  // International supplier discovery (60 minutes)
  { agent_key: 'acq_international', name: 'International Products Acquisition Agent', category_slug: 'global-imports', display_category: 'International products', schedule_tier: 'international', interval_minutes: 60, keywords: ['import', 'export', 'global', 'international', 'china', 'dubai', 'uae', 'turkey', 'europe', 'usa', 'alibaba', 'oem', 'factory'], default_commission_pct: 4.5 },

  // Listing freshness & expired listing monitors
  { agent_key: 'maint_freshness', name: 'Listing Freshness Re-Check Agent', category_slug: 'maintenance', display_category: 'Freshness Checks', schedule_tier: 'freshness', interval_minutes: 360, keywords: [], default_commission_pct: 0 },
  { agent_key: 'maint_expiry', name: 'Expired Listing Cleanup Agent', category_slug: 'maintenance', display_category: 'Expiry Checks', schedule_tier: 'expiry', interval_minutes: 1440, keywords: [], default_commission_pct: 0 },
];

const DEFAULT_SOURCES: Array<{
  source_key: string;
  name: string;
  source_type: AcquisitionSourceType;
  base_url: string;
  is_authorized: number;
  auto_publish_allowed: number;
  rate_limit_per_min: number;
  notes: string;
}> = [
  {
    source_key: 'findit_seller_catalog',
    name: 'FINDIT ETHIO Seller-Submitted Catalog',
    source_type: 'seller_submitted',
    base_url: 'internal://products',
    is_authorized: 1,
    auto_publish_allowed: 0, // Already live on marketplace; tracked for freshness & enrichment
    rate_limit_per_min: 120,
    notes: 'Existing approved merchant listings. Never duplicated or represented as FINDIT-owned.',
  },
  {
    source_key: 'findit_discovery_feed',
    name: 'FINDIT Public Discovery Feed Queue',
    source_type: 'public_discovery',
    base_url: 'internal://discovery_items',
    is_authorized: 1,
    auto_publish_allowed: 0, // Externally sourced: always routed to Admin Approval unless upgraded
    rate_limit_per_min: 60,
    notes: 'Permitted, robots-compliant public discovery records queued for verification and admin review.',
  },
  {
    source_key: 'approved_affiliate_registry',
    name: 'Approved Affiliate Catalogs Registry',
    source_type: 'approved_affiliate',
    base_url: 'internal://affiliate_products',
    is_authorized: 1,
    auto_publish_allowed: 1, // Authorized affiliate feeds with verified URL + price can auto-publish
    rate_limit_per_min: 60,
    notes: 'Marketplace listings containing verified affiliate_url and confirmed seller attribution.',
  },
];

let acqLoopTimer: NodeJS.Timeout | null = null;
let acqTickRunning = false;

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function hashKey(val: string): string {
  return crypto.createHash('sha256').update(val.trim().toLowerCase()).digest('hex').slice(0, 28);
}

function normalizeTitle(val: unknown): string {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function initProductAcquisitionDb(): void {
  cwDb.exec(`
    CREATE TABLE IF NOT EXISTS pa_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      loop_mode TEXT NOT NULL DEFAULT 'running',
      batch_size INTEGER NOT NULL DEFAULT 50,
      max_batches_per_tick INTEGER NOT NULL DEFAULT 3,
      rate_limit_ms INTEGER NOT NULL DEFAULT 250,
      freshness_max_age_hours INTEGER NOT NULL DEFAULT 72,
      expiry_max_age_days INTEGER NOT NULL DEFAULT 30,
      auto_publish_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_by TEXT NOT NULL DEFAULT 'system'
    );

    INSERT OR IGNORE INTO pa_settings (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS pa_sources (
      source_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      source_type TEXT NOT NULL,
      base_url TEXT NOT NULL,
      is_authorized INTEGER NOT NULL DEFAULT 0,
      auto_publish_allowed INTEGER NOT NULL DEFAULT 0,
      rate_limit_per_min INTEGER NOT NULL DEFAULT 30,
      cursor_offset INTEGER NOT NULL DEFAULT 0,
      last_item_id INTEGER NOT NULL DEFAULT 0,
      total_synced INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT '',
      last_synced_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pa_agents (
      agent_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      display_category TEXT NOT NULL,
      schedule_tier TEXT NOT NULL,
      interval_minutes INTEGER NOT NULL,
      default_commission_pct REAL NOT NULL DEFAULT 4.0,
      status TEXT NOT NULL DEFAULT 'idle',
      enabled INTEGER NOT NULL DEFAULT 1,
      cursor_products INTEGER NOT NULL DEFAULT 0,
      cursor_discovery INTEGER NOT NULL DEFAULT 0,
      cycle_count INTEGER NOT NULL DEFAULT 0,
      total_discovered INTEGER NOT NULL DEFAULT 0,
      total_auto_published INTEGER NOT NULL DEFAULT 0,
      total_pending_approval INTEGER NOT NULL DEFAULT 0,
      total_duplicates_skipped INTEGER NOT NULL DEFAULT 0,
      total_stale_flagged INTEGER NOT NULL DEFAULT 0,
      total_expired_flagged INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT,
      last_success_at TEXT,
      next_run_at TEXT,
      last_error TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pa_acquired_listings (
      listing_uid TEXT PRIMARY KEY,
      dedupe_hash TEXT NOT NULL UNIQUE,
      agent_key TEXT NOT NULL,
      source_key TEXT NOT NULL,
      source_type TEXT NOT NULL,
      ownership_disclosure TEXT NOT NULL DEFAULT 'Third-party seller/source inventory — NOT owned by FINDIT',
      display_category TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      normalized_title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      seller_or_supplier TEXT NOT NULL DEFAULT 'UNVERIFIED',
      public_contact TEXT NOT NULL DEFAULT 'UNVERIFIED',
      location TEXT NOT NULL DEFAULT 'UNVERIFIED',
      price_amount REAL,
      price_currency TEXT NOT NULL DEFAULT 'ETB',
      price_etb REAL,
      estimated_findit_revenue_etb REAL NOT NULL DEFAULT 0,
      commission_rate_pct REAL NOT NULL DEFAULT 4.0,
      source_verified INTEGER NOT NULL DEFAULT 0,
      source_authorized INTEGER NOT NULL DEFAULT 0,
      duplicate_status TEXT NOT NULL DEFAULT 'unique',
      duplicate_of_uid TEXT,
      status TEXT NOT NULL DEFAULT 'awaiting_admin_approval',
      marketplace_product_id INTEGER,
      freshness_state TEXT NOT NULL DEFAULT 'fresh',
      last_checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      approved_by TEXT,
      approved_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pa_listings_status ON pa_acquired_listings(status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_pa_listings_cat ON pa_acquired_listings(display_category);
    CREATE INDEX IF NOT EXISTS idx_pa_listings_norm ON pa_acquired_listings(normalized_title);

    CREATE TABLE IF NOT EXISTS pa_run_logs (
      log_uid TEXT PRIMARY KEY,
      agent_key TEXT NOT NULL,
      cycle_number INTEGER NOT NULL DEFAULT 1,
      stage_summary TEXT NOT NULL,
      items_scanned INTEGER NOT NULL DEFAULT 0,
      items_added INTEGER NOT NULL DEFAULT 0,
      items_auto_published INTEGER NOT NULL DEFAULT 0,
      items_pending_approval INTEGER NOT NULL DEFAULT 0,
      items_duplicates INTEGER NOT NULL DEFAULT 0,
      items_flagged INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_pa_logs_created ON pa_run_logs(created_at DESC);
  `);

  const insSource = cwDb.prepare(`
    INSERT INTO pa_sources (source_key, name, source_type, base_url, is_authorized, auto_publish_allowed, rate_limit_per_min, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(source_key) DO UPDATE SET
      name = excluded.name,
      source_type = excluded.source_type,
      base_url = excluded.base_url,
      notes = excluded.notes
  `);

  const insAgent = cwDb.prepare(`
    INSERT INTO pa_agents (
      agent_key, name, category_slug, display_category, schedule_tier, interval_minutes, default_commission_pct, next_run_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(agent_key) DO UPDATE SET
      name = excluded.name,
      category_slug = excluded.category_slug,
      display_category = excluded.display_category,
      schedule_tier = excluded.schedule_tier,
      default_commission_pct = excluded.default_commission_pct
  `);

  const tx = cwDb.transaction(() => {
    for (const s of DEFAULT_SOURCES) {
      insSource.run(s.source_key, s.name, s.source_type, s.base_url, s.is_authorized, s.auto_publish_allowed, s.rate_limit_per_min, s.notes);
    }
    for (const a of ACQUISITION_AGENTS) {
      insAgent.run(a.agent_key, a.name, a.category_slug, a.display_category, a.schedule_tier, a.interval_minutes, a.default_commission_pct);
    }
  });
  tx();
}

function getPaSettings() {
  return cwDb.prepare('SELECT * FROM pa_settings WHERE id = 1').get() as {
    loop_mode: 'running' | 'paused' | 'stopped';
    batch_size: number;
    max_batches_per_tick: number;
    rate_limit_ms: number;
    freshness_max_age_hours: number;
    expiry_max_age_days: number;
    auto_publish_enabled: number;
    updated_at: string;
    updated_by: string;
  };
}

function logPaRun(params: {
  agentKey: string;
  cycleNumber: number;
  summary: string;
  scanned?: number;
  added?: number;
  autoPublished?: number;
  pendingApproval?: number;
  duplicates?: number;
  flagged?: number;
  status?: 'completed' | 'failed' | 'checkpoint_reset';
  error?: string | null;
}): void {
  cwDb
    .prepare(
      `INSERT INTO pa_run_logs (
        log_uid, agent_key, cycle_number, stage_summary, items_scanned, items_added,
        items_auto_published, items_pending_approval, items_duplicates, items_flagged, status, error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      makeId('PAL'),
      params.agentKey,
      params.cycleNumber,
      params.summary.slice(0, 500),
      params.scanned ?? 0,
      params.added ?? 0,
      params.autoPublished ?? 0,
      params.pendingApproval ?? 0,
      params.duplicates ?? 0,
      params.flagged ?? 0,
      params.status ?? 'completed',
      params.error ? params.error.slice(0, 400) : null
    );
}

function matchesAgent(text: string, keywords: string[]): boolean {
  const hay = normalizeTitle(text);
  return keywords.some((kw) => {
    const clean = normalizeTitle(kw);
    if (!clean) return false;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`\\b${escaped}\\b`).test(hay);
  });
}

function executeCategoryAcquisitionAgent(agentSeed: AcquisitionAgentSeed): void {
  const settings = getPaSettings();
  const batchSize = Math.max(10, Math.min(200, settings.batch_size || 50));

  const agentRow = cwDb.prepare('SELECT * FROM pa_agents WHERE agent_key = ?').get(agentSeed.agent_key) as {
    cursor_products: number;
    cursor_discovery: number;
    cycle_count: number;
    interval_minutes: number;
    retry_count: number;
  };

  cwDb
    .prepare("UPDATE pa_agents SET status = 'running', last_run_at = datetime('now'), updated_at = datetime('now') WHERE agent_key = ?")
    .run(agentSeed.agent_key);

  const cycleNumber = (agentRow.cycle_count || 0) + 1;
  const prodOffset = agentRow.cursor_products || 0;
  const discOffset = agentRow.cursor_discovery || 0;

  try {
    // Incremental pagination over real tables — NO artificial 10 or 100 ceiling!
    const prodBatch = mainDb
      .prepare(
        `SELECT id, slug, title, description, category_slug, price_etb, price_currency, image_url,
                seller_name, seller_phone, seller_verified, city, country, affiliate_url,
                approval_status, agreed_commission_rate, expires_at
         FROM products
         WHERE approval_status = 'approved'
         ORDER BY id ASC
         LIMIT ? OFFSET ?`
      )
      .all(batchSize, prodOffset) as Array<Record<string, unknown>>;

    const discBatch = mainDb
      .prepare(
        `SELECT id, slug, title, description, category_slug, department_name, image_url,
                source_name, source_domain, source_url, canonical_url, seller_name, seller_contact,
                location, price_amount, price_currency, price_etb, source_verified, http_status,
                expires_at, status
         FROM discovery_items
         ORDER BY id ASC
         LIMIT ? OFFSET ?`
      )
      .all(batchSize, discOffset) as Array<Record<string, unknown>>;

    // Wrap checkpoint back to 0 when end of source is reached so the loop perpetually re-scans new items
    const nextProdOffset = prodBatch.length < batchSize ? 0 : prodOffset + prodBatch.length;
    const nextDiscOffset = discBatch.length < batchSize ? 0 : discOffset + discBatch.length;

    const existingTitles = new Map<string, string>();
    const existingRows = cwDb
      .prepare('SELECT listing_uid, normalized_title FROM pa_acquired_listings')
      .all() as Array<{ listing_uid: string; normalized_title: string }>;
    for (const r of existingRows) existingTitles.set(r.normalized_title, r.listing_uid);

    const insListing = cwDb.prepare(`
      INSERT INTO pa_acquired_listings (
        listing_uid, dedupe_hash, agent_key, source_key, source_type, ownership_disclosure,
        display_category, category_slug, title, normalized_title, description, image_url,
        source_url, seller_or_supplier, public_contact, location, price_amount, price_currency,
        price_etb, estimated_findit_revenue_etb, commission_rate_pct, source_verified,
        source_authorized, duplicate_status, duplicate_of_uid, status, marketplace_product_id,
        freshness_state, expires_at, last_checked_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        'fresh', ?, datetime('now')
      )
      ON CONFLICT(dedupe_hash) DO UPDATE SET
        last_checked_at = datetime('now'),
        freshness_state = 'fresh',
        updated_at = datetime('now')
    `);

    const cwSettings = cwDb.prepare('SELECT usd_to_etb_rate, eur_to_etb_rate FROM cw_settings WHERE id = 1').get() as
      | { usd_to_etb_rate: number; eur_to_etb_rate: number }
      | undefined;
    const usdRate = cwSettings?.usd_to_etb_rate || 125;
    const eurRate = cwSettings?.eur_to_etb_rate || 135;

    let added = 0;
    let autoPublished = 0;
    let pendingApproval = 0;
    let duplicates = 0;

    const handleRecord = (rec: {
      dedupeKey: string;
      sourceKey: string;
      sourceType: AcquisitionSourceType;
      title: string;
      description: string;
      imageUrl: string;
      sourceUrl: string;
      sellerName: string;
      publicContact: string;
      location: string;
      priceAmount: number | null;
      priceCurrency: string;
      priceEtb: number | null;
      commissionPct: number;
      sourceVerified: boolean;
      sourceAuthorized: boolean;
      marketplaceProductId: number | null;
      expiresAt: string | null;
      ownershipDisclosure: string;
    }) => {
      const dHash = hashKey(rec.dedupeKey);
      const exists = cwDb
        .prepare('SELECT listing_uid FROM pa_acquired_listings WHERE dedupe_hash = ?')
        .get(dHash) as { listing_uid: string } | undefined;

      const normTitle = normalizeTitle(rec.title);
      let dupStatus = 'unique';
      let dupOf: string | null = null;
      if (!exists && existingTitles.has(normTitle)) {
        dupStatus = 'duplicate_flagged';
        dupOf = existingTitles.get(normTitle) ?? null;
        duplicates++;
      }

      const calc = calculateCommissionBreakdown({
        supplierPriceEtb: rec.priceEtb ?? 0,
        commissionModel: rec.sourceType === 'approved_affiliate' ? 'affiliate' : 'percentage',
        commissionRatePct: rec.commissionPct,
        usdToEtb: usdRate,
      });

      const meetsAutoPublishGate =
        settings.auto_publish_enabled === 1 &&
        rec.sourceAuthorized &&
        rec.sourceVerified &&
        rec.priceEtb !== null &&
        rec.priceEtb > 0 &&
        Boolean(rec.sourceUrl) &&
        dupStatus === 'unique' &&
        rec.sourceType === 'approved_affiliate';

      const status: AcquisitionListingStatus = rec.marketplaceProductId
        ? 'published_to_marketplace'
        : meetsAutoPublishGate
          ? 'auto_published'
          : 'awaiting_admin_approval';

      const uid = exists?.listing_uid ?? makeId('ACQ');
      insListing.run(
        uid,
        dHash,
        agentSeed.agent_key,
        rec.sourceKey,
        rec.sourceType,
        rec.ownershipDisclosure,
        agentSeed.display_category,
        agentSeed.category_slug,
        rec.title.slice(0, 220),
        normTitle,
        rec.description.slice(0, 600),
        rec.imageUrl.slice(0, 500),
        rec.sourceUrl.slice(0, 500),
        rec.sellerName.slice(0, 140),
        rec.publicContact.slice(0, 180),
        rec.location.slice(0, 140),
        rec.priceAmount,
        rec.priceCurrency,
        rec.priceEtb,
        calc.estimated_commission_etb,
        rec.commissionPct,
        rec.sourceVerified ? 1 : 0,
        rec.sourceAuthorized ? 1 : 0,
        dupStatus,
        dupOf,
        status,
        rec.marketplaceProductId,
        rec.expiresAt
      );

      if (!exists) {
        added++;
        existingTitles.set(normTitle, uid);
        if (status === 'auto_published') autoPublished++;
        if (status === 'awaiting_admin_approval') pendingApproval++;
      }
    };

    for (const p of prodBatch) {
      const hay = `${p.title ?? ''} ${p.category_slug ?? ''} ${p.country ?? ''}`;
      if (!matchesAgent(hay, agentSeed.keywords)) continue;
      const isAffiliate = Boolean(String(p.affiliate_url || '').trim());
      const priceEtb = Number(p.price_etb) > 0 ? Math.round(Number(p.price_etb)) : null;
      const agreed = Number(p.agreed_commission_rate);
      const commPct = agreed > 0 ? (agreed <= 1 ? agreed * 100 : agreed) : agentSeed.default_commission_pct;

      handleRecord({
        dedupeKey: `prod:${p.id}:${p.slug ?? ''}`,
        sourceKey: isAffiliate ? 'approved_affiliate_registry' : 'findit_seller_catalog',
        sourceType: isAffiliate ? 'approved_affiliate' : 'seller_submitted',
        title: String(p.title || 'Untitled'),
        description: String(p.description || ''),
        imageUrl: String(p.image_url || ''),
        sourceUrl: isAffiliate ? String(p.affiliate_url) : `/products/${String(p.slug || p.id)}`,
        sellerName: String(p.seller_name || 'UNVERIFIED'),
        publicContact: String(p.seller_phone || '').trim() || 'UNVERIFIED',
        location: `${String(p.city || 'Ethiopia')}, ${String(p.country || 'Ethiopia')}`,
        priceAmount: priceEtb,
        priceCurrency: String(p.price_currency || 'ETB'),
        priceEtb,
        commissionPct: Math.round(commPct * 100) / 100,
        sourceVerified: Boolean(Number(p.seller_verified)),
        sourceAuthorized: true,
        marketplaceProductId: isAffiliate ? null : Number(p.id),
        expiresAt: p.expires_at ? String(p.expires_at) : null,
        ownershipDisclosure: isAffiliate
          ? 'Approved affiliate partner listing — NOT FINDIT-owned inventory'
          : 'Seller-submitted marketplace listing — owned by listed seller',
      });
    }

    for (const d of discBatch) {
      const hay = `${d.title ?? ''} ${d.category_slug ?? ''} ${d.department_name ?? ''} ${d.location ?? ''}`;
      if (!matchesAgent(hay, agentSeed.keywords)) continue;
      const rawAmt = Number(d.price_amount);
      const cur = String(d.price_currency || 'ETB').toUpperCase();
      let priceEtb: number | null = Number(d.price_etb) > 0 ? Math.round(Number(d.price_etb)) : null;
      if (!priceEtb && Number.isFinite(rawAmt) && rawAmt > 0) {
        priceEtb = cur === 'USD' ? Math.round(rawAmt * usdRate) : cur === 'EUR' ? Math.round(rawAmt * eurRate) : Math.round(rawAmt);
      }

      handleRecord({
        dedupeKey: `disc:${d.canonical_url || d.source_url || d.id}`,
        sourceKey: 'findit_discovery_feed',
        sourceType: 'public_discovery',
        title: String(d.title || 'Untitled Discovery Item'),
        description: String(d.description || ''),
        imageUrl: String(d.image_url || ''),
        sourceUrl: String(d.source_url || d.canonical_url || ''),
        sellerName: String(d.seller_name || '').trim() || 'UNVERIFIED',
        publicContact: String(d.seller_contact || '').trim() || 'UNVERIFIED',
        location: String(d.location || '').trim() || 'UNVERIFIED',
        priceAmount: Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : null,
        priceCurrency: cur,
        priceEtb,
        commissionPct: agentSeed.default_commission_pct,
        sourceVerified: Boolean(Number(d.source_verified) && Number(d.http_status) === 200),
        sourceAuthorized: false, // External discovery always routed to Admin Approval unless upgraded by source registry
        marketplaceProductId: null,
        expiresAt: d.expires_at ? String(d.expires_at) : null,
        ownershipDisclosure: 'External public source listing — NOT FINDIT-owned inventory (Admin review required)',
      });
    }

    cwDb
      .prepare(
        `UPDATE pa_agents
         SET status = 'idle', cursor_products = ?, cursor_discovery = ?, cycle_count = ?,
             total_discovered = total_discovered + ?, total_auto_published = total_auto_published + ?,
             total_pending_approval = total_pending_approval + ?, total_duplicates_skipped = total_duplicates_skipped + ?,
             last_success_at = datetime('now'), next_run_at = datetime('now', '+' || interval_minutes || ' minutes'),
             last_error = NULL, retry_count = 0, updated_at = datetime('now')
         WHERE agent_key = ?`
      )
      .run(nextProdOffset, nextDiscOffset, cycleNumber, added, autoPublished, pendingApproval, duplicates, agentSeed.agent_key);

    cwDb
      .prepare("UPDATE pa_sources SET last_synced_at = datetime('now'), cursor_offset = ?, total_synced = total_synced + ? WHERE source_key IN ('findit_seller_catalog', 'findit_discovery_feed')")
      .run(nextDiscOffset, prodBatch.length + discBatch.length);

    logPaRun({
      agentKey: agentSeed.agent_key,
      cycleNumber,
      summary: `${agentSeed.display_category} cycle #${cycleNumber} [offset P:${prodOffset}→${nextProdOffset}, D:${discOffset}→${nextDiscOffset}]: +${added} new (${autoPublished} auto-published, ${pendingApproval} awaiting approval, ${duplicates} dupes).`,
      scanned: prodBatch.length + discBatch.length,
      added,
      autoPublished,
      pendingApproval,
      duplicates,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const retries = (agentRow.retry_count || 0) + 1;
    const backoffMins = Math.min(240, Math.pow(2, retries) * 2);
    cwDb
      .prepare(
        `UPDATE pa_agents
         SET status = 'error', last_error = ?, retry_count = ?,
             next_run_at = datetime('now', '+' || ? || ' minutes'), updated_at = datetime('now')
         WHERE agent_key = ?`
      )
      .run(msg.slice(0, 300), retries, backoffMins, agentSeed.agent_key);
    logPaRun({
      agentKey: agentSeed.agent_key,
      cycleNumber,
      summary: `${agentSeed.display_category} failed (retry in ${backoffMins}m).`,
      status: 'failed',
      error: msg,
    });
  }
}

function executeFreshnessCheckAgent(): void {
  const settings = getPaSettings();
  const maxAgeHours = Math.max(6, settings.freshness_max_age_hours || 72);
  const res = cwDb
    .prepare(
      `UPDATE pa_acquired_listings
       SET freshness_state = 'stale',
           status = CASE WHEN status IN ('auto_published', 'awaiting_admin_approval') THEN 'stale_flagged' ELSE status END,
           updated_at = datetime('now')
       WHERE freshness_state = 'fresh'
         AND last_checked_at < datetime('now', '-' || ? || ' hours')`
    )
    .run(maxAgeHours);

  cwDb
    .prepare(
      `UPDATE pa_agents
       SET status = 'idle', cycle_count = cycle_count + 1, total_stale_flagged = total_stale_flagged + ?,
           last_run_at = datetime('now'), last_success_at = datetime('now'),
           next_run_at = datetime('now', '+' || interval_minutes || ' minutes'), updated_at = datetime('now')
       WHERE agent_key = 'maint_freshness'`
    )
    .run(res.changes);

  logPaRun({
    agentKey: 'maint_freshness',
    cycleNumber: 1,
    summary: `Freshness check (>${maxAgeHours}h threshold): flagged ${res.changes} stale listing(s).`,
    flagged: res.changes,
  });
}

function executeExpiryCheckAgent(): void {
  const settings = getPaSettings();
  const maxAgeDays = Math.max(7, settings.expiry_max_age_days || 30);
  const res = cwDb
    .prepare(
      `UPDATE pa_acquired_listings
       SET freshness_state = 'expired',
           status = 'expired',
           updated_at = datetime('now')
       WHERE status != 'expired'
         AND (
           (expires_at IS NOT NULL AND expires_at != '' AND expires_at < datetime('now'))
           OR (last_checked_at < datetime('now', '-' || ? || ' days'))
         )`
    )
    .run(maxAgeDays);

  cwDb
    .prepare(
      `UPDATE pa_agents
       SET status = 'idle', cycle_count = cycle_count + 1, total_expired_flagged = total_expired_flagged + ?,
           last_run_at = datetime('now'), last_success_at = datetime('now'),
           next_run_at = datetime('now', '+' || interval_minutes || ' minutes'), updated_at = datetime('now')
       WHERE agent_key = 'maint_expiry'`
    )
    .run(res.changes);

  logPaRun({
    agentKey: 'maint_expiry',
    cycleNumber: 1,
    summary: `Daily expiry check (>${maxAgeDays}d): flagged ${res.changes} expired listing(s).`,
    flagged: res.changes,
  });
}

export function runProductAcquisitionTick(): void {
  if (acqTickRunning) return;
  acqTickRunning = true;
  try {
    initProductAcquisitionDb();
    const settings = getPaSettings();
    if (settings.loop_mode !== 'running') return;

    const maxBatches = Math.max(1, Math.min(8, settings.max_batches_per_tick || 3));
    const due = cwDb
      .prepare(
        `SELECT agent_key
         FROM pa_agents
         WHERE enabled = 1
           AND status NOT IN ('paused', 'stopped')
           AND (next_run_at IS NULL OR next_run_at <= datetime('now'))
         ORDER BY
           CASE schedule_tier
             WHEN 'high_demand' THEN 1
             WHEN 'general' THEN 2
             WHEN 'international' THEN 3
             WHEN 'freshness' THEN 4
             ELSE 5
           END,
           COALESCE(last_run_at, '1970-01-01') ASC
         LIMIT ?`
      )
      .all(maxBatches) as Array<{ agent_key: string }>;

    for (const row of due) {
      if (row.agent_key === 'maint_freshness') {
        executeFreshnessCheckAgent();
      } else if (row.agent_key === 'maint_expiry') {
        executeExpiryCheckAgent();
      } else {
        const seed = ACQUISITION_AGENTS.find((a) => a.agent_key === row.agent_key);
        if (seed) executeCategoryAcquisitionAgent(seed);
      }
    }
  } finally {
    acqTickRunning = false;
  }
}

export function startProductAcquisitionLoop(): void {
  initProductAcquisitionDb();
  // Recover any running agents interrupted during server restart
  cwDb
    .prepare("UPDATE pa_agents SET status = 'idle' WHERE status = 'running'")
    .run();

  if (acqLoopTimer) return;

  setTimeout(() => {
    try {
      runProductAcquisitionTick();
    } catch (err) {
      console.error('[ProductAcquisition] Initial tick error:', err);
    }
  }, 4000);

  // Recurring backend loop every 30 seconds (no browser tab required)
  acqLoopTimer = setInterval(() => {
    try {
      runProductAcquisitionTick();
    } catch (err) {
      console.error('[ProductAcquisition] Loop tick error:', err);
    }
  }, 30_000);
}

export function registerProductAcquisitionRoutes(
  app: Express,
  deps: { requireRole: (roles: Array<'admin' | 'seller' | 'buyer'>) => RequestHandler }
): void {
  initProductAcquisitionDb();
  const requireAdmin = deps.requireRole(['admin']);

  // ADMIN-ONLY: Acquisition Engine Overview
  app.get('/api/admin/product-acquisition/overview', requireAdmin, (_req: Request, res: Response) => {
    try {
      const settings = getPaSettings();
      const agents = cwDb
        .prepare('SELECT * FROM pa_agents ORDER BY schedule_tier ASC, display_category ASC')
        .all();
      const sources = cwDb.prepare('SELECT * FROM pa_sources ORDER BY name ASC').all();
      const logs = cwDb.prepare('SELECT * FROM pa_run_logs ORDER BY created_at DESC, rowid DESC LIMIT 40').all();
      const stats = cwDb
        .prepare(
          `SELECT
            COUNT(*) as totalAcquired,
            SUM(CASE WHEN status = 'awaiting_admin_approval' THEN 1 ELSE 0 END) as awaitingApproval,
            SUM(CASE WHEN status = 'auto_published' THEN 1 ELSE 0 END) as autoPublished,
            SUM(CASE WHEN status = 'published_to_marketplace' THEN 1 ELSE 0 END) as publishedToMarketplace,
            SUM(CASE WHEN status = 'stale_flagged' THEN 1 ELSE 0 END) as staleFlagged,
            SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) as expiredCount,
            SUM(CASE WHEN duplicate_status = 'duplicate_flagged' THEN 1 ELSE 0 END) as duplicatesFlagged,
            COALESCE(SUM(CASE WHEN duplicate_status = 'unique' THEN estimated_findit_revenue_etb ELSE 0 END), 0) as estimatedRevenueEtb
           FROM pa_acquired_listings`
        )
        .get();

      res.json({ ok: true, settings, stats, agents, sources, logs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load acquisition overview.' });
    }
  });

  // ADMIN-ONLY: Paginated acquired listings queue
  app.get('/api/admin/product-acquisition/listings', requireAdmin, (req: Request, res: Response) => {
    try {
      const status = String(req.query.status || 'all').trim();
      const category = String(req.query.category || 'all').trim();
      const search = String(req.query.search || '').trim();
      const limit = Math.max(10, Math.min(200, Number(req.query.limit) || 60));
      const offset = Math.max(0, Number(req.query.offset) || 0);

      const clauses: string[] = ['1=1'];
      const args: Array<string | number> = [];

      if (status !== 'all') {
        clauses.push('status = ?');
        args.push(status);
      }
      if (category !== 'all') {
        clauses.push('display_category = ?');
        args.push(category);
      }
      if (search) {
        clauses.push('(LOWER(title) LIKE ? OR LOWER(seller_or_supplier) LIKE ?)');
        const q = `%${search.toLowerCase()}%`;
        args.push(q, q);
      }

      const total = (cwDb
        .prepare(`SELECT COUNT(*) as c FROM pa_acquired_listings WHERE ${clauses.join(' AND ')}`)
        .get(...args) as { c: number }).c;

      const listings = cwDb
        .prepare(
          `SELECT * FROM pa_acquired_listings WHERE ${clauses.join(' AND ')} ORDER BY updated_at DESC LIMIT ? OFFSET ?`
        )
        .all(...args, limit, offset);

      res.json({ ok: true, total, limit, offset, listings });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load acquired listings.' });
    }
  });

  // ADMIN-ONLY: Loop global controls & settings
  app.post('/api/admin/product-acquisition/control', requireAdmin, (req: AuthedReq, res: Response) => {
    try {
      const action = String(req.body?.action || '').trim();
      const actor = req.user?.email || 'admin';

      if (action === 'start' || action === 'resume') {
        cwDb
          .prepare("UPDATE pa_settings SET loop_mode = 'running', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb
          .prepare("UPDATE pa_agents SET status = 'idle', enabled = 1 WHERE status IN ('paused', 'stopped')")
          .run();
        runProductAcquisitionTick();
        return res.json({ ok: true, loop_mode: 'running' });
      }
      if (action === 'pause') {
        cwDb
          .prepare("UPDATE pa_settings SET loop_mode = 'paused', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb.prepare("UPDATE pa_agents SET status = 'paused' WHERE status = 'idle'").run();
        return res.json({ ok: true, loop_mode: 'paused' });
      }
      if (action === 'stop') {
        cwDb
          .prepare("UPDATE pa_settings SET loop_mode = 'stopped', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        cwDb.prepare("UPDATE pa_agents SET status = 'stopped', enabled = 0").run();
        return res.json({ ok: true, loop_mode: 'stopped' });
      }
      if (action === 'run_batch_now') {
        cwDb
          .prepare("UPDATE pa_settings SET loop_mode = 'running', updated_at = datetime('now'), updated_by = ? WHERE id = 1")
          .run(actor);
        runProductAcquisitionTick();
        return res.json({ ok: true, message: 'Acquisition batch completed.' });
      }
      if (action === 'update_settings') {
        const batchSize = Math.max(10, Math.min(200, Number(req.body?.batch_size) || 50));
        const autoPublish = req.body?.auto_publish_enabled ? 1 : 0;
        const freshHours = Math.max(6, Math.min(720, Number(req.body?.freshness_max_age_hours) || 72));
        const expiryDays = Math.max(7, Math.min(365, Number(req.body?.expiry_max_age_days) || 30));
        cwDb
          .prepare(
            `UPDATE pa_settings
             SET batch_size = ?, auto_publish_enabled = ?, freshness_max_age_hours = ?, expiry_max_age_days = ?, updated_at = datetime('now'), updated_by = ?
             WHERE id = 1`
          )
          .run(batchSize, autoPublish, freshHours, expiryDays, actor);
        return res.json({ ok: true, settings: getPaSettings() });
      }
      return res.status(400).json({ error: `Unsupported action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Acquisition control failed.' });
    }
  });

  // ADMIN-ONLY: Run or schedule individual acquisition agent
  app.post('/api/admin/product-acquisition/agents/:agentKey/control', requireAdmin, (req: Request, res: Response) => {
    try {
      const agentKey = String(req.params.agentKey || '').trim();
      const action = String(req.body?.action || '').trim();
      const seed = ACQUISITION_AGENTS.find((a) => a.agent_key === agentKey);
      if (!seed) return res.status(404).json({ error: 'Acquisition agent not found.' });

      if (action === 'run_now') {
        cwDb.prepare("UPDATE pa_agents SET enabled = 1, status = 'idle' WHERE agent_key = ?").run(agentKey);
        if (agentKey === 'maint_freshness') executeFreshnessCheckAgent();
        else if (agentKey === 'maint_expiry') executeExpiryCheckAgent();
        else executeCategoryAcquisitionAgent(seed);
        return res.json({ ok: true });
      }
      if (action === 'update_interval') {
        const mins = Math.max(5, Math.min(1440, Number(req.body?.interval_minutes) || seed.interval_minutes));
        cwDb
          .prepare("UPDATE pa_agents SET interval_minutes = ?, next_run_at = datetime('now', '+' || ? || ' minutes') WHERE agent_key = ?")
          .run(mins, mins, agentKey);
        return res.json({ ok: true, interval_minutes: mins });
      }
      if (action === 'pause') {
        cwDb.prepare("UPDATE pa_agents SET status = 'paused' WHERE agent_key = ?").run(agentKey);
        return res.json({ ok: true });
      }
      if (action === 'resume') {
        cwDb.prepare("UPDATE pa_agents SET status = 'idle', enabled = 1 WHERE agent_key = ?").run(agentKey);
        return res.json({ ok: true });
      }
      return res.status(400).json({ error: `Unsupported action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Agent control failed.' });
    }
  });

  // ADMIN-ONLY: Register or update an authorized supplier / affiliate / API feed
  app.post('/api/admin/product-acquisition/sources', requireAdmin, (req: Request, res: Response) => {
    try {
      const sourceKey = String(req.body?.source_key || makeId('SRC').toLowerCase()).trim().slice(0, 64);
      const name = String(req.body?.name || '').trim().slice(0, 120);
      const sourceType = String(req.body?.source_type || 'supplier_feed') as AcquisitionSourceType;
      const baseUrl = String(req.body?.base_url || '').trim().slice(0, 300);
      const isAuthorized = req.body?.is_authorized ? 1 : 0;
      const autoPublishAllowed = isAuthorized && req.body?.auto_publish_allowed ? 1 : 0;
      const notes = String(req.body?.notes || '').trim().slice(0, 300);

      if (!name || !baseUrl) {
        return res.status(400).json({ error: 'Source name and base URL are required.' });
      }

      cwDb
        .prepare(
          `INSERT INTO pa_sources (source_key, name, source_type, base_url, is_authorized, auto_publish_allowed, notes, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
           ON CONFLICT(source_key) DO UPDATE SET
             name = excluded.name, source_type = excluded.source_type, base_url = excluded.base_url,
             is_authorized = excluded.is_authorized, auto_publish_allowed = excluded.auto_publish_allowed,
             notes = excluded.notes, updated_at = datetime('now')`
        )
        .run(sourceKey, name, sourceType, baseUrl, isAuthorized, autoPublishAllowed, notes);

      return res.json({ ok: true, source_key: sourceKey });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save source.' });
    }
  });

  // ADMIN-ONLY: Approve, Publish to Marketplace (preserving ownership attribution!), Reject, or Re-verify acquired listing
  app.post('/api/admin/product-acquisition/listings/:uid/action', requireAdmin, (req: AuthedReq, res: Response) => {
    try {
      const uid = String(req.params.uid || '').trim();
      const action = String(req.body?.action || '').trim();
      const actor = req.user?.email || 'admin';

      const row = cwDb.prepare('SELECT * FROM pa_acquired_listings WHERE listing_uid = ?').get(uid) as
        | Record<string, unknown>
        | undefined;
      if (!row) return res.status(404).json({ error: 'Acquired listing not found.' });

      if (action === 'reject') {
        cwDb
          .prepare("UPDATE pa_acquired_listings SET status = 'rejected', approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now') WHERE listing_uid = ?")
          .run(actor, uid);
        return res.json({ ok: true, status: 'rejected' });
      }

      if (action === 'flag_expired') {
        cwDb
          .prepare("UPDATE pa_acquired_listings SET status = 'expired', freshness_state = 'expired', updated_at = datetime('now') WHERE listing_uid = ?")
          .run(uid);
        return res.json({ ok: true, status: 'expired' });
      }

      if (action === 'approve_publish') {
        if (row.marketplace_product_id) {
          cwDb
            .prepare("UPDATE pa_acquired_listings SET status = 'published_to_marketplace', approved_by = ?, approved_at = datetime('now') WHERE listing_uid = ?")
            .run(actor, uid);
          return res.json({ ok: true, status: 'published_to_marketplace', productId: row.marketplace_product_id });
        }

        // Insert into main products table ONLY upon explicit Admin approval, strictly attributing external seller!
        const slugBase = normalizeTitle(row.title).replace(/\s+/g, '-').slice(0, 60) || 'acquired-item';
        const slug = `${slugBase}-${uid.slice(-5).toLowerCase()}`;
        const sku = `ACQ-${uid.slice(-6)}`;
        const priceEtb = Number(row.price_etb) > 0 ? Number(row.price_etb) : 0;
        const catSlug = String(row.category_slug || 'wholesale-b2b');
        const catExists = mainDb.prepare('SELECT slug FROM categories WHERE slug = ?').get(catSlug);
        const safeCatSlug = catExists ? catSlug : 'wholesale-b2b';
        const sellerLabel = String(row.seller_or_supplier || 'External Source (UNVERIFIED)');

        const inserted = mainDb
          .prepare(
            `INSERT INTO products (
              slug, title, title_am, brand, sku, category_slug, price_etb, stock, condition,
              city, country, origin_type, image_url, description, approval_status,
              seller_name, seller_verified, seller_phone, affiliate_url, agreed_commission_rate
            ) VALUES (?, ?, '', '', ?, ?, ?, 1, 'new', ?, 'Ethiopia', 'local', ?, ?, 'approved', ?, ?, ?, ?, ?)`
          )
          .run(
            slug,
            String(row.title).slice(0, 180),
            sku,
            safeCatSlug,
            priceEtb,
            String(row.location || 'Ethiopia').slice(0, 80),
            String(row.image_url || ''),
            `${String(row.description || '')}\n\n[Source Attribution: ${String(row.ownership_disclosure)} · Origin: ${String(row.source_url || 'UNVERIFIED')}]`.trim(),
            sellerLabel,
            Number(row.source_verified) ? 1 : 0,
            String(row.public_contact || '') === 'UNVERIFIED' ? '' : String(row.public_contact || ''),
            String(row.source_type) === 'approved_affiliate' ? String(row.source_url || '') : '',
            (Number(row.commission_rate_pct) || 4) / 100
          );

        const newProductId = Number(inserted.lastInsertRowid);
        cwDb
          .prepare(
            "UPDATE pa_acquired_listings SET status = 'published_to_marketplace', marketplace_product_id = ?, approved_by = ?, approved_at = datetime('now'), updated_at = datetime('now') WHERE listing_uid = ?"
          )
          .run(newProductId, actor, uid);

        return res.json({ ok: true, status: 'published_to_marketplace', productId: newProductId });
      }

      return res.status(400).json({ error: `Unsupported listing action "${action}".` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Listing action failed.' });
    }
  });
}
