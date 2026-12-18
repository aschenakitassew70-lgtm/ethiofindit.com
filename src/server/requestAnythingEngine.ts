import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import { createGeminiClient, logAiUsage } from './aiEngine.ts';
import { isGeminiConfigured } from './ai.ts';

export const PILOT_FOCUS_CATEGORIES = [
  {
    id: 'electronics-smartphones',
    labelEn: 'Electronics & Smartphones',
    labelAm: 'ኤሌክትሮኒክስ እና ስማርት ስልኮች',
    categorySlugs: ['electronics-gadgets', 'smartphones-accessories', 'computers-technology'],
    description: 'Laptops, smartphones, office workstations, accessories, and commercial electronics.',
  },
  {
    id: 'construction-materials',
    labelEn: 'Construction Materials & Equipment',
    labelAm: 'የግንባታ ቁሳቁሶች እና መሳሪያዎች',
    categorySlugs: ['construction-materials', 'industrial-equipment'],
    description: 'Cement, rebar/steel, finishing hardware, tools, and residential/commercial site supplies.',
  },
  {
    id: 'solar-power',
    labelEn: 'Solar & Power Equipment',
    labelAm: 'የሶላር እና የኃይል መሳሪያዎች',
    categorySlugs: ['industrial-equipment', 'construction-materials'],
    description: 'Solar panels, MPPT hybrid inverters, LiFePO4 batteries, backup lanterns, and kits.',
  },
] as const;

export interface RequestAnythingAuthUser {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'buyer' | 'seller' | 'admin';
  seller_verified: number | boolean;
}

export interface RequestAnythingRequest extends Request {
  user?: RequestAnythingAuthUser | null;
}

export interface RequestAnythingDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requireAuth: (req: any, res: Response, next: NextFunction) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => (req: any, res: Response, next: NextFunction) => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  attachUser: (req: any, res: Response, next: NextFunction) => void;
  getPublicBaseUrl: (req: Request) => string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  logAudit?: (admin: any, action: string, targetType: string, targetId: string | number, details: string) => void;
  notifyUser?: (userId: number | null, title: string, message: string, type?: string) => void;
}

export interface MatchedNetworkOption {
  sourceType: 'catalog_product' | 'verified_seller' | 'verified_discovery';
  refId: number;
  title: string;
  sellerName: string;
  sellerVerified: boolean;
  priceEtb: number | null;
  currency: string;
  city: string;
  matchScore: number;
  url: string;
  verificationNote: string;
}

export interface AiQualificationResult {
  aiMode: 'gemini_4_hydrogen' | 'deterministic_catalog_match';
  pilotCategory: string;
  categorySlug: string;
  normalizedTitle: string;
  missingDetails: string[];
  comparisonSummary: string;
  potentialValueEtb: number;
  matches: MatchedNetworkOption[];
}

let reqTablesInitialized = false;

export function initRequestAnythingTables(): void {
  if (reqTablesInitialized) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS request_monetization_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      pilot_free_mode INTEGER NOT NULL DEFAULT 1,
      commission_rate REAL NOT NULL DEFAULT 0.05,
      lead_fee_etb REAL NOT NULL DEFAULT 0,
      featured_supplier_fee_etb REAL NOT NULL DEFAULT 0,
      premium_seller_monthly_etb REAL NOT NULL DEFAULT 0,
      sourcing_service_fee_etb REAL NOT NULL DEFAULT 0,
      affiliate_rate REAL NOT NULL DEFAULT 0.03,
      sponsored_placement_fee_etb REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT OR IGNORE INTO request_monetization_settings (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS buyer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_uid TEXT NOT NULL UNIQUE,
      buyer_user_id INTEGER,
      buyer_name TEXT NOT NULL DEFAULT '',
      buyer_phone TEXT NOT NULL DEFAULT '',
      buyer_email TEXT NOT NULL DEFAULT '',
      pilot_category TEXT NOT NULL DEFAULT 'Electronics & Smartphones',
      category_slug TEXT NOT NULL DEFAULT 'electronics-gadgets',
      title TEXT NOT NULL,
      specifications TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      budget_amount REAL,
      budget_currency TEXT NOT NULL DEFAULT 'ETB',
      delivery_city TEXT NOT NULL DEFAULT 'Addis Ababa',
      delivery_date TEXT NOT NULL DEFAULT '',
      reference_image_url TEXT NOT NULL DEFAULT '',
      consent_to_share_contact INTEGER NOT NULL DEFAULT 0,
      ai_missing_info_json TEXT NOT NULL DEFAULT '[]',
      ai_comparison_summary TEXT NOT NULL DEFAULT '',
      ai_matches_json TEXT NOT NULL DEFAULT '[]',
      ai_mode TEXT NOT NULL DEFAULT 'deterministic_catalog_match',
      matched_suppliers_count INTEGER NOT NULL DEFAULT 0,
      quotes_count INTEGER NOT NULL DEFAULT 0,
      accepted_quote_id INTEGER,
      status TEXT NOT NULL DEFAULT 'open',
      transaction_status TEXT NOT NULL DEFAULT 'open',
      potential_commission_etb REAL NOT NULL DEFAULT 0,
      confirmed_commission_etb REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS request_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_uid TEXT NOT NULL UNIQUE,
      request_id INTEGER NOT NULL,
      seller_user_id INTEGER,
      seller_name TEXT NOT NULL DEFAULT '',
      seller_verified INTEGER NOT NULL DEFAULT 0,
      unit_price REAL NOT NULL DEFAULT 0,
      total_price REAL NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'ETB',
      product_specs TEXT NOT NULL DEFAULT '',
      availability TEXT NOT NULL DEFAULT 'In Stock',
      delivery_cost REAL NOT NULL DEFAULT 0,
      estimated_delivery TEXT NOT NULL DEFAULT '2-5 days',
      warranty_return_terms TEXT NOT NULL DEFAULT '',
      valid_until TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      terms_accepted INTEGER NOT NULL DEFAULT 1,
      commission_rate REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS request_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_uid TEXT NOT NULL UNIQUE,
      request_id INTEGER NOT NULL,
      quote_id INTEGER,
      sender_user_id INTEGER,
      sender_role TEXT NOT NULL DEFAULT 'buyer',
      sender_name TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phoenix_demand_signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      signal_uid TEXT NOT NULL UNIQUE,
      signal_type TEXT NOT NULL DEFAULT 'unfulfilled_search',
      source_channel TEXT NOT NULL DEFAULT 'site_search_analytics',
      query_or_title TEXT NOT NULL,
      category_slug TEXT NOT NULL DEFAULT '',
      pilot_category TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      estimated_quantity INTEGER NOT NULL DEFAULT 1,
      confidence_score REAL NOT NULL DEFAULT 60,
      commercial_potential_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phoenix_workforce_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_uid TEXT NOT NULL UNIQUE,
      worker_role TEXT NOT NULL,
      target_ref TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'queued',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      result_summary TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      last_run_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phoenix_distribution_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_uid TEXT NOT NULL UNIQUE,
      asset_type TEXT NOT NULL DEFAULT 'supplier_call',
      request_id INTEGER,
      title_en TEXT NOT NULL DEFAULT '',
      title_am TEXT NOT NULL DEFAULT '',
      body_en TEXT NOT NULL DEFAULT '',
      body_am TEXT NOT NULL DEFAULT '',
      share_url TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS phoenix_executive_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cmd_uid TEXT NOT NULL UNIQUE,
      admin_user_id INTEGER,
      command_text TEXT NOT NULL,
      action_taken TEXT NOT NULL DEFAULT '',
      requires_authorization INTEGER NOT NULL DEFAULT 0,
      authorized INTEGER NOT NULL DEFAULT 1,
      summary_en TEXT NOT NULL DEFAULT '',
      result_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS earn_referral_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      commission_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER,
      order_id INTEGER,
      findit_share_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_seller_confirmation',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  reqTablesInitialized = true;
}

function getMonetizationSettings() {
  initRequestAnythingTables();
  const row = db
    .prepare('SELECT * FROM request_monetization_settings WHERE id = 1')
    .get() as Record<string, unknown> | undefined;
  return {
    pilot_free_mode: row ? Boolean(row.pilot_free_mode) : true,
    commission_rate: row ? Number(row.commission_rate ?? 0.05) : 0.05,
    lead_fee_etb: row ? Number(row.lead_fee_etb ?? 0) : 0,
    featured_supplier_fee_etb: row ? Number(row.featured_supplier_fee_etb ?? 0) : 0,
    premium_seller_monthly_etb: row ? Number(row.premium_seller_monthly_etb ?? 0) : 0,
    sourcing_service_fee_etb: row ? Number(row.sourcing_service_fee_etb ?? 0) : 0,
    affiliate_rate: row ? Number(row.affiliate_rate ?? 0.03) : 0.03,
    sponsored_placement_fee_etb: row ? Number(row.sponsored_placement_fee_etb ?? 0) : 0,
    updated_at: String(row?.updated_at || new Date().toISOString()),
  };
}

function inferPilotCategory(text: string, explicitCategory?: string): { pilotCategory: string; categorySlug: string } {
  const cleanExplicit = (explicitCategory || '').trim();
  const matchedPilot = PILOT_FOCUS_CATEGORIES.find(
    (c) => c.labelEn.toLowerCase() === cleanExplicit.toLowerCase() || c.id === cleanExplicit.toLowerCase()
  );
  if (matchedPilot) {
    return { pilotCategory: matchedPilot.labelEn, categorySlug: matchedPilot.categorySlugs[0] };
  }
  const lower = `${cleanExplicit} ${text}`.toLowerCase();
  if (/(solar|panel|inverter|battery|lithium|mppt|generator|power|ሶላር|ኢንቨርተር)/.test(lower)) {
    return { pilotCategory: 'Solar & Power Equipment', categorySlug: 'industrial-equipment' };
  }
  if (/(cement|rebar|steel|brick|construction|sand|aggregate|tile|paint|scaffold|excavator|ሲሚንቶ|ግንባታ)/.test(lower)) {
    return { pilotCategory: 'Construction Materials & Equipment', categorySlug: 'construction-materials' };
  }
  if (/(phone|smartphone|iphone|samsung|laptop|macbook|computer|tablet|router|monitor|tv|electronics|ስልክ|ላፕቶፕ)/.test(lower)) {
    return { pilotCategory: 'Electronics & Smartphones', categorySlug: 'electronics-gadgets' };
  }
  if (/(motorcycle|bajaj|tvs|apache|bike|car|vehicle|suv|ሞተር|መኪና)/.test(lower)) {
    return { pilotCategory: cleanExplicit || 'Vehicles & Motorcycles', categorySlug: 'automotive-motorcycle' };
  }
  return {
    pilotCategory: cleanExplicit || 'Electronics & Smartphones',
    categorySlug: 'electronics-gadgets',
  };
}

function scoreTokens(haystack: string, tokens: string[]): number {
  const h = haystack.toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (h.includes(t)) score += t.length >= 5 ? 3 : 2;
  }
  return score;
}

export function findNetworkMatchesForDemand(input: {
  title: string;
  specifications?: string;
  categorySlug?: string;
  deliveryCity?: string;
}): MatchedNetworkOption[] {
  const rawQuery = `${input.title} ${input.specifications || ''}`.trim();
  const tokens = Array.from(
    new Set(
      rawQuery
        .toLowerCase()
        .split(/[\s,.;:/()-]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
    )
  ).slice(0, 12);

  const options: MatchedNetworkOption[] = [];

  // 1. Live products inventory
  const products = db
    .prepare(
      `SELECT id, slug, title, brand, model, category_slug, price_etb, wholesale_price_etb, moq, city, seller_name, seller_verified, description
       FROM products
       WHERE approval_status = 'approved'
       ORDER BY seller_verified DESC, is_featured DESC, id DESC
       LIMIT 160`
    )
    .all() as Array<{
    id: number;
    slug: string;
    title: string;
    brand: string;
    model: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    city: string;
    seller_name: string;
    seller_verified: number;
    description: string;
  }>;

  for (const p of products) {
    const hay = `${p.title} ${p.brand} ${p.model} ${p.category_slug} ${p.description} ${p.city}`;
    let score = scoreTokens(hay, tokens);
    if (input.categorySlug && p.category_slug === input.categorySlug) score += 2;
    if (input.deliveryCity && p.city.toLowerCase().includes(input.deliveryCity.toLowerCase())) score += 1;
    if (score > 0) {
      options.push({
        sourceType: 'catalog_product',
        refId: p.id,
        title: p.title,
        sellerName: p.seller_name || 'FINDIT Seller',
        sellerVerified: Boolean(p.seller_verified),
        priceEtb: p.price_etb > 0 ? p.price_etb : null,
        currency: 'ETB',
        city: p.city || 'Addis Ababa',
        matchScore: score,
        url: `/product/${encodeURIComponent(p.slug || String(p.id))}`,
        verificationNote: p.seller_verified ? 'ID-Verified Marketplace Seller' : 'Listed Seller — Verify Stock & Quote',
      });
    }
  }

  // 2. Registered verified sellers matching business category
  const sellers = db
    .prepare(
      `SELECT sp.user_id, sp.business_name, sp.business_category, sp.city, sp.seller_description, u.seller_verified
       FROM seller_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE sp.application_status = 'approved' AND u.suspended = 0
       ORDER BY u.seller_verified DESC, sp.id DESC
       LIMIT 60`
    )
    .all() as Array<{
    user_id: number;
    business_name: string;
    business_category: string;
    city: string;
    seller_description: string;
    seller_verified: number;
  }>;

  for (const s of sellers) {
    const hay = `${s.business_name} ${s.business_category} ${s.seller_description} ${s.city}`;
    let score = scoreTokens(hay, tokens);
    if (input.deliveryCity && s.city.toLowerCase().includes(input.deliveryCity.toLowerCase())) score += 1;
    if (score >= 2) {
      options.push({
        sourceType: 'verified_seller',
        refId: s.user_id,
        title: `${s.business_name} (${s.business_category || 'Supplier'})`,
        sellerName: s.business_name,
        sellerVerified: Boolean(s.seller_verified),
        priceEtb: null,
        currency: 'ETB',
        city: s.city || 'Addis Ababa',
        matchScore: score,
        url: `/seller/${s.user_id}`,
        verificationNote: s.seller_verified ? 'Approved Verified Supplier Profile' : 'Registered Supplier',
      });
    }
  }

  // 3. Verified external public discovery items
  const discoveries = db
    .prepare(
      `SELECT id, slug, title, department_name, category_slug, price_etb, price_currency, seller_name, source_name, location, source_url
       FROM discovery_items
       WHERE status = 'approved'
       ORDER BY last_verified_at DESC
       LIMIT 80`
    )
    .all() as Array<{
    id: number;
    slug: string;
    title: string;
    department_name: string;
    category_slug: string;
    price_etb: number | null;
    price_currency: string;
    seller_name: string;
    source_name: string;
    location: string;
    source_url: string;
  }>;

  for (const d of discoveries) {
    const hay = `${d.title} ${d.department_name} ${d.category_slug} ${d.seller_name} ${d.location}`;
    const score = scoreTokens(hay, tokens);
    if (score >= 2) {
      options.push({
        sourceType: 'verified_discovery',
        refId: d.id,
        title: `${d.title} (Public Discovery: ${d.source_name})`,
        sellerName: d.seller_name || d.source_name,
        sellerVerified: false,
        priceEtb: d.price_etb,
        currency: d.price_currency || 'ETB',
        city: d.location || 'Ethiopia',
        matchScore: score,
        url: `/discovery/${encodeURIComponent(d.slug || String(d.id))}`,
        verificationNote: `Public verified source (${d.source_name}) — Request formal seller quote`,
      });
    }
  }

  return options.sort((a, b) => b.matchScore - a.matchScore || (b.sellerVerified ? 1 : 0) - (a.sellerVerified ? 1 : 0)).slice(0, 12);
}

function deterministicMissingDetails(input: {
  title: string;
  specifications?: string;
  quantity?: number;
  budgetAmount?: number | null;
  deliveryCity?: string;
  deliveryDate?: string;
}): string[] {
  const missing: string[] = [];
  const combined = `${input.title} ${input.specifications || ''}`.toLowerCase();
  if (!input.specifications || input.specifications.trim().length < 12) {
    missing.push('Technical model, wattage, brand grade, or packaging specifications');
  }
  if (!input.quantity || input.quantity <= 0) {
    missing.push('Exact required unit quantity');
  }
  if (!input.budgetAmount || input.budgetAmount <= 0) {
    missing.push('Target unit or total budget range (ETB / USD / EUR)');
  }
  if (!input.deliveryCity || !input.deliveryCity.trim()) {
    missing.push('Delivery city or drop-off hub in Ethiopia');
  }
  if (!input.deliveryDate || !input.deliveryDate.trim()) {
    missing.push('Preferred delivery deadline or urgency');
  }
  if (/(solar|inverter|battery)/.test(combined) && !/(watt|kw|kva|volt|v|ah)/.test(combined)) {
    missing.push('System wattage / voltage capacity (e.g., 450W–550W panels, 24V/48V inverter)');
  }
  if (/(cement|rebar|steel|construction)/.test(combined) && !/(grade|mm|kg|opc|ppc|dangote|derba|mugs)/.test(combined)) {
    missing.push('Material grade / diameter / brand standard (e.g., OPC vs PPC cement, rebar mm)');
  }
  if (/(laptop|phone|smartphone)/.test(combined) && !/(ram|gb|ssd|storage|core|ryzen|warranty)/.test(combined)) {
    missing.push('Minimum RAM/storage configuration and new vs refurbished preference');
  }
  return Array.from(new Set(missing)).slice(0, 6);
}

export async function runAiDemandQualification(input: {
  promptOrTitle: string;
  specifications?: string;
  quantity?: number;
  budgetAmount?: number | null;
  budgetCurrency?: string;
  deliveryCity?: string;
  deliveryDate?: string;
  pilotCategory?: string;
}): Promise<AiQualificationResult> {
  const { pilotCategory, categorySlug } = inferPilotCategory(`${input.promptOrTitle} ${input.specifications || ''}`, input.pilotCategory);
  const qty = Math.max(1, Number(input.quantity || 1));
  const matches = findNetworkMatchesForDemand({
    title: input.promptOrTitle,
    specifications: input.specifications,
    categorySlug,
    deliveryCity: input.deliveryCity,
  });
  const baseMissing = deterministicMissingDetails({
    title: input.promptOrTitle,
    specifications: input.specifications,
    quantity: qty,
    budgetAmount: input.budgetAmount,
    deliveryCity: input.deliveryCity,
    deliveryDate: input.deliveryDate,
  });

  const pricedMatch = matches.find((m) => m.priceEtb && m.priceEtb > 0);
  const potentialValueEtb =
    input.budgetAmount && input.budgetAmount > 0
      ? Math.round(
          input.budgetAmount *
            (input.budgetCurrency === 'USD' ? 125 : input.budgetCurrency === 'EUR' ? 135 : 1)
        )
      : pricedMatch?.priceEtb
        ? Math.round(pricedMatch.priceEtb * qty)
        : 0;

  const fallbackSummary =
    matches.length > 0
      ? `Found ${matches.length} potential network match${matches.length === 1 ? '' : 'es'} across live inventory, registered sellers, and verified public discoveries for "${input.promptOrTitle}".${
          baseMissing.length > 0
            ? ` Confirm ${baseMissing.length} key detail(s) (${baseMissing[0]}) so suppliers can submit binding quotes.`
            : ' Ready for direct seller quotation comparison.'
        }`
      : `No exact instant match is currently stocked in catalog for "${input.promptOrTitle}". Your request is queued in the FINDIT Seller Opportunity Network so verified Ethiopian and B2B suppliers can bid competitively.`;

  if (!isGeminiConfigured()) {
    return {
      aiMode: 'deterministic_catalog_match',
      pilotCategory,
      categorySlug,
      normalizedTitle: input.promptOrTitle.trim().slice(0, 180),
      missingDetails: baseMissing,
      comparisonSummary: fallbackSummary,
      potentialValueEtb,
      matches,
    };
  }

  const startedAt = Date.now();
  try {
    const ai = createGeminiClient(process.env.GEMINI_API_KEY!.trim());
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      system_instruction:
        'You are the FINDIT ETHIO AI Procurement & Matching Agent. Analyze the buyer demand request and ONLY reference the supplied real network matches JSON. Never invent supplier names, prices, or stock. Identify missing technical specifications, normalize the product title cleanly, and write a concise, buyer-friendly comparison summary.',
      input: `Buyer Demand: "${input.promptOrTitle}"\nSpecs: "${input.specifications || 'None provided'}"\nQuantity: ${qty}\nBudget: ${input.budgetAmount ?? 'Not specified'} ${input.budgetCurrency || 'ETB'}\nCity: ${input.deliveryCity || 'Addis Ababa'}\nReal Network Matches JSON:\n${JSON.stringify(matches.slice(0, 8))}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            normalizedTitle: { type: 'string' },
            missingDetails: { type: 'array', items: { type: 'string' } },
            comparisonSummary: { type: 'string' },
          },
          required: ['normalizedTitle', 'missingDetails', 'comparisonSummary'],
        },
      },
    });
    logAiUsage({
      providerId: 'gemini',
      taskType: 'request_anything_qualify',
      modelName: 'gemini-4-hydrogen',
      latencyMs: Date.now() - startedAt,
      tokensUsed: 420,
      costUsd: 0,
      status: 'success',
    });
    const parsed = JSON.parse(interaction.output_text || '{}') as {
      normalizedTitle?: string;
      missingDetails?: string[];
      comparisonSummary?: string;
    };
    return {
      aiMode: 'gemini_4_hydrogen',
      pilotCategory,
      categorySlug,
      normalizedTitle: parsed.normalizedTitle?.trim() || input.promptOrTitle.trim().slice(0, 180),
      missingDetails:
        Array.isArray(parsed.missingDetails) && parsed.missingDetails.length > 0
          ? parsed.missingDetails.slice(0, 6).map((s) => String(s))
          : baseMissing,
      comparisonSummary: parsed.comparisonSummary?.trim() || fallbackSummary,
      potentialValueEtb,
      matches,
    };
  } catch (err) {
    logAiUsage({
      providerId: 'gemini',
      taskType: 'request_anything_qualify',
      modelName: 'gemini-4-hydrogen',
      latencyMs: Date.now() - startedAt,
      tokensUsed: 0,
      costUsd: 0,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'gemini_error',
    });
    return {
      aiMode: 'deterministic_catalog_match',
      pilotCategory,
      categorySlug,
      normalizedTitle: input.promptOrTitle.trim().slice(0, 180),
      missingDetails: baseMissing,
      comparisonSummary: fallbackSummary,
      potentialValueEtb,
      matches,
    };
  }
}

export function harvestRealDemandSignalsFromAnalytics(): number {
  const topUnfulfilled = db
    .prepare(
      `SELECT query_text, COUNT(*) as search_count, MIN(search_results_count) as min_res, MAX(city) as city
       FROM user_events
       WHERE event_type = 'search' AND query_text != '' AND created_at >= datetime('now', '-14 days')
       GROUP BY LOWER(TRIM(query_text))
       ORDER BY search_count DESC
       LIMIT 15`
    )
    .all() as Array<{ query_text: string; search_count: number; min_res: number | null; city: string }>;

  let inserted = 0;
  const ins = db.prepare(
    `INSERT OR IGNORE INTO phoenix_demand_signals (
      signal_uid, signal_type, source_channel, query_or_title, category_slug, pilot_category, city, estimated_quantity, confidence_score, commercial_potential_etb, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`
  );
  for (const row of topUnfulfilled) {
    const cleanQ = (row.query_text || '').trim();
    if (cleanQ.length < 2) continue;
    const { pilotCategory, categorySlug } = inferPilotCategory(cleanQ);
    const uid = `SIG-SRCH-${crypto.createHash('sha1').update(cleanQ.toLowerCase()).digest('hex').slice(0, 10).toUpperCase()}`;
    const signalType = row.min_res === 0 ? 'unfulfilled_search' : 'high_intent_search';
    const conf = Math.min(95, 55 + Number(row.search_count || 1) * 5);
    const res = ins.run(uid, signalType, 'site_search_analytics', cleanQ, categorySlug, pilotCategory, row.city || 'Addis Ababa', 1, conf, 0);
    if (res.changes > 0) inserted += 1;
  }
  return inserted;
}

export function executePhoenixWorkerJob(jobId?: number): { processed: number; results: Array<{ job_uid: string; worker_role: string; summary: string }> } {
  initRequestAnythingTables();
  const jobs = (
    jobId
      ? db.prepare("SELECT * FROM phoenix_workforce_queue WHERE id = ? AND status IN ('queued', 'failed')").all(jobId)
      : db.prepare("SELECT * FROM phoenix_workforce_queue WHERE status = 'queued' ORDER BY id ASC LIMIT 5").all()
  ) as Array<{
    id: number;
    job_uid: string;
    worker_role: string;
    target_ref: string;
    payload_json: string;
    attempts: number;
    max_attempts: number;
  }>;

  const results: Array<{ job_uid: string; worker_role: string; summary: string }> = [];
  for (const j of jobs) {
    db.prepare("UPDATE phoenix_workforce_queue SET status = 'running', attempts = attempts + 1, last_run_at = datetime('now') WHERE id = ?").run(j.id);
    try {
      let summary = '';
      if (j.worker_role === 'demand_discovery') {
        const added = harvestRealDemandSignalsFromAnalytics();
        summary = `Scanned site search logs and recorded ${added} new verified demand signal(s).`;
      } else if (j.worker_role === 'supplier_matching' && j.target_ref) {
        const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE request_uid = ? OR id = ?').get(j.target_ref, Number(j.target_ref) || -1) as
          | { id: number; title: string; specifications: string; category_slug: string; delivery_city: string }
          | undefined;
        if (reqRow) {
          const matches = findNetworkMatchesForDemand({
            title: reqRow.title,
            specifications: reqRow.specifications,
            categorySlug: reqRow.category_slug,
            deliveryCity: reqRow.delivery_city,
          });
          db.prepare('UPDATE buyer_requests SET ai_matches_json = ?, matched_suppliers_count = ?, updated_at = datetime(\'now\') WHERE id = ?')
            .run(JSON.stringify(matches), matches.length, reqRow.id);
          summary = `Updated supplier matches (${matches.length} real candidate matches found).`;
        } else {
          summary = 'Target buyer request not found; skipped.';
        }
      } else if (j.worker_role === 'duplicate_check') {
        const dupRows = db
          .prepare('SELECT LOWER(TRIM(title)) as t, COUNT(*) as c FROM products WHERE approval_status = \'approved\' GROUP BY LOWER(TRIM(title)) HAVING c > 1')
          .all() as Array<{ t: string; c: number }>;
        summary = `Checked active catalog for duplicate titles: found ${dupRows.length} overlapping group(s).`;
      } else if (j.worker_role === 'distribution_seo') {
        const pendingReqs = db.prepare("SELECT * FROM buyer_requests WHERE status IN ('open', 'matched', 'quoted') ORDER BY id DESC LIMIT 3").all() as Array<{
          id: number;
          request_uid: string;
          title: string;
          pilot_category: string;
          quantity: number;
          delivery_city: string;
        }>;
        let createdDrafts = 0;
        for (const r of pendingReqs) {
          const uid = `DIST-${r.request_uid}`;
          const exists = db.prepare('SELECT id FROM phoenix_distribution_assets WHERE asset_uid = ?').get(uid);
          if (!exists) {
            db.prepare(
              `INSERT INTO phoenix_distribution_assets (asset_uid, asset_type, request_id, title_en, title_am, body_en, body_am, share_url, status)
               VALUES (?, 'supplier_call', ?, ?, ?, ?, ?, ?, 'draft')`
            ).run(
              uid,
              r.id,
              `Supplier Call: ${r.quantity}x ${r.title} (${r.delivery_city})`,
              `የአቅራቢ ጥሪ፦ ${r.quantity} ${r.title} (${r.delivery_city})`,
              `Active buyer request in ${r.pilot_category}: ${r.quantity} units needed in ${r.delivery_city}. Verified Ethiopian & B2B suppliers can submit itemized competitive quotes inside FINDIT Request Anything.`,
              `በ${r.pilot_category} ዘርፍ ${r.quantity} ${r.title} ወደ ${r.delivery_city} እንፈልጋለን። የተረጋገጡ አቅራቢዎች ዋጋቸውን በFINDIT ይላኩ።`,
              `/request-anything?req=${encodeURIComponent(r.request_uid)}`
            );
            createdDrafts += 1;
          }
        }
        summary = `Prepared ${createdDrafts} English/Amharic organic supplier call draft(s) awaiting review.`;
      } else {
        const stats = computeRequestOwnerDashboard();
        summary = `Flywheel snapshot verified: ${stats.kpis.requestsReceived} requests, ${stats.kpis.quotesReceived} quotes, ${stats.kpis.completedTransactions} completed deals, ${stats.kpis.confirmedRevenueEtb} ETB confirmed.`;
      }
      db.prepare("UPDATE phoenix_workforce_queue SET status = 'completed', result_summary = ?, error_message = '' WHERE id = ?").run(summary, j.id);
      results.push({ job_uid: j.job_uid, worker_role: j.worker_role, summary });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'worker_error';
      const nextStatus = j.attempts + 1 >= j.max_attempts ? 'failed' : 'queued';
      db.prepare('UPDATE phoenix_workforce_queue SET status = ?, error_message = ? WHERE id = ?').run(nextStatus, msg, j.id);
      results.push({ job_uid: j.job_uid, worker_role: j.worker_role, summary: `Error: ${msg}` });
    }
  }
  return { processed: results.length, results };
}

export function computeRequestOwnerDashboard() {
  initRequestAnythingTables();
  const settings = getMonetizationSettings();
  const requestsReceived = (db.prepare('SELECT COUNT(*) as c FROM buyer_requests').get() as { c: number }).c;
  const qualifiedRequests = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_requests WHERE matched_suppliers_count > 0 OR length(specifications) >= 12").get() as { c: number }
  ).c;
  const matchedSuppliers = (
    db.prepare('SELECT COALESCE(SUM(matched_suppliers_count), 0) as s FROM buyer_requests').get() as { s: number }
  ).s;
  const quotesReceived = (db.prepare('SELECT COUNT(*) as c FROM request_quotes').get() as { c: number }).c;
  const buyerSellerConnections = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_requests WHERE status IN ('accepted', 'completed')").get() as { c: number }
  ).c;
  const completedTransactions = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_requests WHERE status = 'completed'").get() as { c: number }
  ).c;
  const potentialCommissionsEtb = (
    db.prepare("SELECT COALESCE(SUM(potential_commission_etb), 0) as s FROM buyer_requests WHERE status IN ('quoted', 'accepted')").get() as { s: number }
  ).s;
  const confirmedRequestRevenueEtb = (
    db.prepare("SELECT COALESCE(SUM(confirmed_commission_etb), 0) as s FROM buyer_requests WHERE status = 'completed'").get() as { s: number }
  ).s;
  const ledgerRevenueEtb = (
    db.prepare('SELECT COALESCE(SUM(amount_etb), 0) as s FROM revenue_ledger').get() as { s: number }
  ).s;
  const earnPlatformRevenueEtb = (
    db.prepare("SELECT COALESCE(SUM(findit_share_etb), 0) as s FROM earn_referral_commissions WHERE status IN ('approved_earned', 'paid')").get() as { s: number }
  ).s;
  const outstandingOpportunities = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_requests WHERE status IN ('open', 'matched', 'quoted')").get() as { c: number }
  ).c;
  const totalSearchEvents = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'search' AND created_at >= datetime('now', '-30 days')").get() as { c: number }
  ).c;
  const availableVerifiedSellers = (
    db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved'").get() as { c: number }
  ).c;
  const pendingBuyerDecisions = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_requests WHERE status = 'quoted'").get() as { c: number }
  ).c;
  const aiOperatingCostUsd = (
    db.prepare('SELECT COALESCE(SUM(cost_usd), 0) as s FROM ai_usage_logs').get() as { s: number }
  ).s;

  // Real category performance analytics for Self-Improving Prioritization
  const catRows = db
    .prepare(
      `SELECT pilot_category,
              COUNT(*) as total_requests,
              SUM(CASE WHEN quotes_count > 0 THEN 1 ELSE 0 END) as quoted_requests,
              SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_deals,
              COALESCE(SUM(quotes_count), 0) as total_quotes,
              COALESCE(SUM(potential_commission_etb), 0) as pipeline_commission_etb,
              COALESCE(SUM(confirmed_commission_etb), 0) as confirmed_revenue_etb
       FROM buyer_requests
       GROUP BY pilot_category
       ORDER BY completed_deals DESC, total_quotes DESC, total_requests DESC`
    )
    .all() as Array<{
    pilot_category: string;
    total_requests: number;
    quoted_requests: number;
    completed_deals: number;
    total_quotes: number;
    pipeline_commission_etb: number;
    confirmed_revenue_etb: number;
  }>;

  const categoryPerformance = catRows.map((c) => {
    const responseRatePct = c.total_requests > 0 ? Math.round((c.quoted_requests / c.total_requests) * 100) : 0;
    const conversionRatePct = c.total_requests > 0 ? Math.round((c.completed_deals / c.total_requests) * 100) : 0;
    return {
      ...c,
      responseRatePct,
      conversionRatePct,
      recommendedFocus: responseRatePct >= 40 || c.completed_deals > 0 ? 'Scale Seller Supply & SEO' : 'Onboard Category Suppliers',
    };
  });

  // Opportunities Waiting For The Owner
  const waitingOpportunities: Array<{
    id: string;
    priority: 'high' | 'medium';
    type: string;
    title: string;
    detail: string;
    actionLabel: string;
    actionEndpoint: string;
  }> = [];

  const unquotedReqs = db
    .prepare("SELECT id, request_uid, title, quantity, delivery_city FROM buyer_requests WHERE status IN ('open', 'matched') AND quotes_count = 0 ORDER BY id DESC LIMIT 5")
    .all() as Array<{ id: number; request_uid: string; title: string; quantity: number; delivery_city: string }>;
  for (const r of unquotedReqs) {
    waitingOpportunities.push({
      id: `opp-req-${r.id}`,
      priority: 'high',
      type: 'unquoted_buyer_demand',
      title: `Buyer wants ${r.quantity}x ${r.title} (${r.delivery_city})`,
      detail: 'No supplier quotes submitted yet — notify verified sellers or draft distributor call.',
      actionLabel: 'Queue Supplier Match Worker',
      actionEndpoint: `/api/request-anything/phoenix/workforce/run`,
    });
  }

  const acceptedAwaitingCompletion = db
    .prepare("SELECT id, request_uid, title, potential_commission_etb FROM buyer_requests WHERE status = 'accepted' ORDER BY id DESC LIMIT 5")
    .all() as Array<{ id: number; request_uid: string; title: string; potential_commission_etb: number }>;
  for (const r of acceptedAwaitingCompletion) {
    waitingOpportunities.push({
      id: `opp-acc-${r.id}`,
      priority: 'high',
      type: 'accepted_awaiting_verification',
      title: `Accepted Offer: ${r.title} (${r.request_uid})`,
      detail: `Buyer accepted supplier quote. Pipeline commission: ${Math.round(r.potential_commission_etb)} ETB awaiting delivery verification.`,
      actionLabel: 'Verify Completion',
      actionEndpoint: `/api/request-anything/requests/${r.id}/complete`,
    });
  }

  const unverifiedProducts = db
    .prepare("SELECT id, title, seller_name, price_etb FROM products WHERE approval_status = 'approved' AND seller_verified = 0 ORDER BY id DESC LIMIT 3")
    .all() as Array<{ id: number; title: string; seller_name: string; price_etb: number }>;
  for (const p of unverifiedProducts) {
    waitingOpportunities.push({
      id: `opp-prod-${p.id}`,
      priority: 'medium',
      type: 'pending_seller_verification',
      title: `Verify seller & photos: ${p.title} (${p.seller_name})`,
      detail: `Listed at ${Math.round(p.price_etb).toLocaleString()} ETB. Contact seller to obtain verified photos & warranty confirmation.`,
      actionLabel: 'Open Admin Moderation',
      actionEndpoint: `/api/products/${p.id}`,
    });
  }

  const flywheel = {
    searches: totalSearchEvents,
    requestsReceived,
    supplierMatches: matchedSuppliers,
    quotesReceived,
    acceptedOffers: buyerSellerConnections,
    completedTransactions,
    confirmedCommissionsEtb: confirmedRequestRevenueEtb,
  };

  return {
    kpis: {
      requestsReceived,
      qualifiedRequests,
      matchedSuppliers,
      quotesReceived,
      buyerSellerConnections,
      completedTransactions,
      potentialCommissionsEtb,
      confirmedRevenueEtb: confirmedRequestRevenueEtb + earnPlatformRevenueEtb,
      totalPlatformLedgerEtb: ledgerRevenueEtb,
      outstandingOpportunities,
      availableVerifiedSellers,
      pendingBuyerDecisions,
      aiOperatingCostUsd: Number(aiOperatingCostUsd.toFixed(4)),
    },
    flywheel,
    categoryPerformance,
    waitingOpportunities,
    monetization: settings,
    pilotCategories: PILOT_FOCUS_CATEGORIES,
  };
}

function sanitizeRequestForViewer(row: Record<string, unknown>, viewer: RequestAnythingAuthUser | null | undefined, viewerHasQuoted = false) {
  const consent = Boolean(row.consent_to_share_contact);
  const isOwnerOrAdmin = Boolean(
    viewer && (viewer.role === 'admin' || (row.buyer_user_id && Number(row.buyer_user_id) === Number(viewer.id)))
  );
  const canRevealContact = isOwnerOrAdmin || (consent && Boolean(viewer && (viewer.role === 'seller' || viewerHasQuoted)));

  let missingInfo: string[] = [];
  let matches: MatchedNetworkOption[] = [];
  try {
    missingInfo = JSON.parse(String(row.ai_missing_info_json || '[]'));
  } catch {
    missingInfo = [];
  }
  try {
    matches = JSON.parse(String(row.ai_matches_json || '[]'));
  } catch {
    matches = [];
  }

  return {
    id: Number(row.id),
    request_uid: String(row.request_uid),
    buyer_user_id: row.buyer_user_id ? Number(row.buyer_user_id) : null,
    buyer_name: String(row.buyer_name || 'Buyer'),
    buyer_phone: canRevealContact ? String(row.buyer_phone || '') : '',
    buyer_email: canRevealContact ? String(row.buyer_email || '') : '',
    contact_protected: !canRevealContact,
    consent_to_share_contact: consent,
    pilot_category: String(row.pilot_category || ''),
    category_slug: String(row.category_slug || ''),
    title: String(row.title || ''),
    specifications: String(row.specifications || ''),
    quantity: Number(row.quantity || 1),
    budget_amount: row.budget_amount !== null && row.budget_amount !== undefined ? Number(row.budget_amount) : null,
    budget_currency: String(row.budget_currency || 'ETB'),
    delivery_city: String(row.delivery_city || 'Addis Ababa'),
    delivery_date: String(row.delivery_date || ''),
    reference_image_url: String(row.reference_image_url || ''),
    ai_missing_info: missingInfo,
    ai_comparison_summary: String(row.ai_comparison_summary || ''),
    ai_matches: matches,
    ai_mode: String(row.ai_mode || 'deterministic_catalog_match'),
    matched_suppliers_count: Number(row.matched_suppliers_count || matches.length || 0),
    quotes_count: Number(row.quotes_count || 0),
    accepted_quote_id: row.accepted_quote_id ? Number(row.accepted_quote_id) : null,
    status: String(row.status || 'open'),
    transaction_status: String(row.transaction_status || 'open'),
    potential_commission_etb: Number(row.potential_commission_etb || 0),
    confirmed_commission_etb: Number(row.confirmed_commission_etb || 0),
    created_at: String(row.created_at || ''),
    updated_at: String(row.updated_at || ''),
  };
}

export function registerRequestAnythingRoutes(app: Express, deps: RequestAnythingDeps): void {
  initRequestAnythingTables();
  const { requireAuth, requireRole, attachUser, getPublicBaseUrl, logAudit, notifyUser } = deps;

  // 1. Public Pilot & Monetization Config
  app.get('/api/request-anything/config', (_req, res) => {
    res.json({
      pilotCategories: PILOT_FOCUS_CATEGORIES,
      monetization: getMonetizationSettings(),
      geminiConfigured: isGeminiConfigured(),
    });
  });

  // 2. AI Procurement Assistant Qualification (no purchase or login needed)
  app.post('/api/request-anything/ai-qualify', async (req, res) => {
    const {
      prompt,
      specifications,
      quantity,
      budgetAmount,
      budgetCurrency,
      deliveryCity,
      deliveryDate,
      pilotCategory,
    } = req.body as {
      prompt?: string;
      specifications?: string;
      quantity?: number;
      budgetAmount?: number | null;
      budgetCurrency?: string;
      deliveryCity?: string;
      deliveryDate?: string;
      pilotCategory?: string;
    };
    if (!prompt?.trim() || prompt.trim().length < 2) {
      res.status(400).json({ error: 'Describe the product or service you need.' });
      return;
    }
    const result = await runAiDemandQualification({
      promptOrTitle: prompt.trim(),
      specifications,
      quantity,
      budgetAmount,
      budgetCurrency,
      deliveryCity,
      deliveryDate,
      pilotCategory,
    });
    res.json(result);
  });

  // 3. Submit Buyer Request (Open to visitors & registered buyers, NO purchase required)
  app.post('/api/request-anything/requests', attachUser, async (req: RequestAnythingRequest, res) => {
    const {
      title,
      specifications,
      quantity,
      budgetAmount,
      budgetCurrency,
      deliveryCity,
      deliveryDate,
      referenceImageUrl,
      buyerName,
      buyerPhone,
      buyerEmail,
      consentToShareContact,
      pilotCategory,
    } = req.body as {
      title?: string;
      specifications?: string;
      quantity?: number;
      budgetAmount?: number | null;
      budgetCurrency?: 'ETB' | 'USD' | 'EUR';
      deliveryCity?: string;
      deliveryDate?: string;
      referenceImageUrl?: string;
      buyerName?: string;
      buyerPhone?: string;
      buyerEmail?: string;
      consentToShareContact?: boolean;
      pilotCategory?: string;
    };

    if (!title?.trim() || title.trim().length < 2) {
      res.status(400).json({ error: 'Please tell us what product or service you need.' });
      return;
    }
    if (!buyerName?.trim() && !req.user?.name) {
      res.status(400).json({ error: 'Please enter your name or sign in.' });
      return;
    }
    const cleanPhone = (buyerPhone || req.user?.phone || '').trim();
    const cleanEmail = (buyerEmail || req.user?.email || '').trim();
    if (!cleanPhone && !cleanEmail) {
      res.status(400).json({ error: 'Provide a phone number or email so quotations can reach you.' });
      return;
    }
    if (consentToShareContact !== true) {
      res.status(400).json({ error: 'Please confirm explicit consent before sharing your request with FINDIT suppliers.' });
      return;
    }

    const cleanImg = (referenceImageUrl || '').trim();
    if (cleanImg && !/^https?:\/\/|^\/assets\/|^\/src\/assets\//i.test(cleanImg)) {
      res.status(400).json({ error: 'Reference image must be a valid http(s) URL or uploaded asset path.' });
      return;
    }

    const qty = Math.max(1, Math.min(10000000, Math.round(Number(quantity || 1))));
    const curr = ['ETB', 'USD', 'EUR'].includes(String(budgetCurrency || '').toUpperCase())
      ? String(budgetCurrency).toUpperCase()
      : 'ETB';
    const parsedBudget =
      budgetAmount !== undefined && budgetAmount !== null && String(budgetAmount).trim() !== ''
        ? Math.max(0, Number(budgetAmount))
        : null;

    const aiQual = await runAiDemandQualification({
      promptOrTitle: title.trim(),
      specifications: (specifications || '').trim(),
      quantity: qty,
      budgetAmount: parsedBudget,
      budgetCurrency: curr,
      deliveryCity: (deliveryCity || 'Addis Ababa').trim(),
      deliveryDate: (deliveryDate || '').trim(),
      pilotCategory,
    });

    const settings = getMonetizationSettings();
    const requestUid = `REQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const potentialComm =
      aiQual.potentialValueEtb > 0
        ? Math.round(aiQual.potentialValueEtb * (settings.pilot_free_mode ? 0 : settings.commission_rate))
        : 0;

    const ins = db.prepare(
      `INSERT INTO buyer_requests (
        request_uid, buyer_user_id, buyer_name, buyer_phone, buyer_email,
        pilot_category, category_slug, title, specifications, quantity,
        budget_amount, budget_currency, delivery_city, delivery_date, reference_image_url,
        consent_to_share_contact, ai_missing_info_json, ai_comparison_summary, ai_matches_json,
        ai_mode, matched_suppliers_count, status, potential_commission_etb
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      requestUid,
      req.user?.id || null,
      (buyerName || req.user?.name || 'Guest Buyer').trim(),
      cleanPhone,
      cleanEmail,
      aiQual.pilotCategory,
      aiQual.categorySlug,
      aiQual.normalizedTitle,
      (specifications || '').trim(),
      qty,
      parsedBudget,
      curr,
      (deliveryCity || 'Addis Ababa').trim(),
      (deliveryDate || '').trim(),
      cleanImg,
      consentToShareContact ? 1 : 0,
      JSON.stringify(aiQual.missingDetails),
      aiQual.comparisonSummary,
      JSON.stringify(aiQual.matches),
      aiQual.aiMode,
      aiQual.matches.length,
      aiQual.matches.length > 0 ? 'matched' : 'open',
      potentialComm
    );

    const requestId = Number(ins.lastInsertRowid);

    // Log into Engine 1 Demand Signals + Engine 4 Workforce Queue
    db.prepare(
      `INSERT OR IGNORE INTO phoenix_demand_signals (
        signal_uid, signal_type, source_channel, query_or_title, category_slug, pilot_category, city, estimated_quantity, confidence_score, commercial_potential_etb, status
      ) VALUES (?, 'buyer_request', 'request_anything_form', ?, ?, ?, ?, ?, 92, ?, 'qualified')`
    ).run(
      `SIG-${requestUid}`,
      aiQual.normalizedTitle,
      aiQual.categorySlug,
      aiQual.pilotCategory,
      (deliveryCity || 'Addis Ababa').trim(),
      qty,
      aiQual.potentialValueEtb
    );

    db.prepare(
      `INSERT OR IGNORE INTO phoenix_workforce_queue (job_uid, worker_role, target_ref, status)
       VALUES (?, 'supplier_matching', ?, 'queued')`
    ).run(`JOB-MATCH-${requestUid}`, requestUid);

    // Notify matched verified sellers in-app (never leaking raw phone/email unless consented)
    const matchedSellerIds = Array.from(
      new Set(
        aiQual.matches
          .filter((m) => m.sourceType === 'verified_seller')
          .map((m) => Number(m.refId))
          .filter((id) => id > 0)
      )
    );
    for (const sUid of matchedSellerIds.slice(0, 6)) {
      notifyUser?.(
        sUid,
        `New Buyer Request (${aiQual.pilotCategory})`,
        `${qty}x ${aiQual.normalizedTitle} needed in ${(deliveryCity || 'Addis Ababa').trim()}. Submit a competitive quotation inside FINDIT Request Anything.`,
        'buyer_request'
      );
    }

    const row = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(requestId) as Record<string, unknown>;
    res.status(201).json({
      request: sanitizeRequestForViewer(row, req.user),
      aiQualification: aiQual,
      baseUrl: getPublicBaseUrl(req),
    });
  });

  // 4. List Requests (Buyers see own + open non-PII summaries; Sellers see open opportunities; Admins see all)
  app.get('/api/request-anything/requests', attachUser, (req: RequestAnythingRequest, res) => {
    const scope = String(req.query.scope || '').trim();
    const category = String(req.query.category || '').trim();
    const params: Array<string | number> = [];
    const where: string[] = [];

    if (category && category !== 'All') {
      where.push('(pilot_category = ? OR category_slug = ?)');
      params.push(category, category);
    }

    if (scope === 'mine' && req.user) {
      where.push('buyer_user_id = ?');
      params.push(req.user.id);
    } else if (req.user?.role === 'admin' && scope === 'all') {
      // Admin sees all
    } else {
      if (req.user) {
        where.push("(status IN ('open', 'matched', 'quoted', 'accepted', 'completed') OR buyer_user_id = ?)");
        params.push(req.user.id);
      } else {
        where.push("status IN ('open', 'matched', 'quoted')");
      }
    }

    const sql = `SELECT * FROM buyer_requests ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 100`;
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;

    const quotedRequestIds = new Set<number>();
    if (req.user && (req.user.role === 'seller' || req.user.role === 'admin')) {
      const qRows = db
        .prepare('SELECT DISTINCT request_id FROM request_quotes WHERE seller_user_id = ?')
        .all(req.user.id) as Array<{ request_id: number }>;
      qRows.forEach((qr) => quotedRequestIds.add(qr.request_id));
    }

    const requests = rows.map((r) => sanitizeRequestForViewer(r, req.user, quotedRequestIds.has(Number(r.id))));
    res.json({ requests });
  });

  // 5. Request Details (Quotes Comparison Matrix + Messages + Consent-Gated Buyer Contact)
  app.get('/api/request-anything/requests/:id', attachUser, (req: RequestAnythingRequest, res) => {
    const idParam = String(req.params.id || '').trim();
    const row = db
      .prepare('SELECT * FROM buyer_requests WHERE id = ? OR request_uid = ? LIMIT 1')
      .get(Number(idParam) || -1, idParam) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Buyer request not found.' });
      return;
    }

    const requestId = Number(row.id);
    const quotes = db
      .prepare('SELECT * FROM request_quotes WHERE request_id = ? ORDER BY unit_price ASC, seller_verified DESC, id DESC')
      .all(requestId) as Array<Record<string, unknown>>;

    const viewerHasQuoted = Boolean(
      req.user && quotes.some((q) => Number(q.seller_user_id) === Number(req.user!.id))
    );
    const messages =
      req.user &&
      (req.user.role === 'admin' ||
        Number(row.buyer_user_id) === req.user.id ||
        viewerHasQuoted ||
        req.user.role === 'seller')
        ? (db
            .prepare('SELECT * FROM request_messages WHERE request_id = ? ORDER BY id ASC LIMIT 100')
            .all(requestId) as Array<Record<string, unknown>>)
        : [];

    res.json({
      request: sanitizeRequestForViewer(row, req.user, viewerHasQuoted),
      quotes,
      messages,
    });
  });

  // 6. Seller Accepts Opportunity & Submits Competitive Quotation (Engine 3)
  app.post('/api/request-anything/requests/:id/quotes', requireRole(['seller', 'admin']), (req: RequestAnythingRequest, res) => {
    const reqId = Number(req.params.id);
    const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(reqId) as
      | { id: number; request_uid: string; title: string; quantity: number; buyer_user_id: number | null; status: string }
      | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Buyer request not found.' });
      return;
    }
    if (reqRow.status === 'cancelled' || reqRow.status === 'completed') {
      res.status(400).json({ error: 'This request is already closed.' });
      return;
    }

    const {
      unitPrice,
      totalPrice,
      currency,
      productSpecs,
      availability,
      deliveryCost,
      estimatedDelivery,
      warrantyReturnTerms,
      validUntil,
      notes,
      termsAccepted,
    } = req.body as {
      unitPrice?: number;
      totalPrice?: number;
      currency?: 'ETB' | 'USD' | 'EUR';
      productSpecs?: string;
      availability?: string;
      deliveryCost?: number;
      estimatedDelivery?: string;
      warrantyReturnTerms?: string;
      validUntil?: string;
      notes?: string;
      termsAccepted?: boolean;
    };

    const parsedUnit = Number(unitPrice);
    if (!Number.isFinite(parsedUnit) || parsedUnit <= 0) {
      res.status(400).json({ error: 'Enter a positive unit price.' });
      return;
    }
    if (termsAccepted !== true) {
      res.status(400).json({ error: 'You must explicitly accept platform quotation and fee terms before submitting.' });
      return;
    }

    const settings = getMonetizationSettings();
    const effectiveCommRate = settings.pilot_free_mode ? 0 : settings.commission_rate;
    const computedTotal =
      totalPrice && Number(totalPrice) > 0 ? Number(totalPrice) : Math.round(parsedUnit * Number(reqRow.quantity || 1));
    const cleanCurr = ['ETB', 'USD', 'EUR'].includes(String(currency || '').toUpperCase())
      ? String(currency).toUpperCase()
      : 'ETB';
    const profile = db
      .prepare('SELECT business_name FROM seller_profiles WHERE user_id = ?')
      .get(req.user!.id) as { business_name: string } | undefined;

    const sellerName = profile?.business_name || req.user!.name;
    const quoteUid = `QT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const ins = db.prepare(
      `INSERT INTO request_quotes (
        quote_uid, request_id, seller_user_id, seller_name, seller_verified,
        unit_price, total_price, currency, product_specs, availability,
        delivery_cost, estimated_delivery, warranty_return_terms, valid_until,
        notes, terms_accepted, commission_rate, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'submitted')`
    ).run(
      quoteUid,
      reqId,
      req.user!.id,
      sellerName,
      req.user!.seller_verified ? 1 : 0,
      parsedUnit,
      computedTotal,
      cleanCurr,
      (productSpecs || '').trim().slice(0, 800),
      (availability || 'In Stock').trim().slice(0, 120),
      Math.max(0, Number(deliveryCost || 0)),
      (estimatedDelivery || '2-5 days').trim().slice(0, 120),
      (warrantyReturnTerms || 'Confirm manufacturer warranty on handover').trim().slice(0, 300),
      (validUntil || '').trim().slice(0, 64),
      (notes || '').trim().slice(0, 1500),
      effectiveCommRate
    );

    const quotesCount = (
      db.prepare('SELECT COUNT(*) as c FROM request_quotes WHERE request_id = ?').get(reqId) as { c: number }
    ).c;
    db.prepare(
      `UPDATE buyer_requests
       SET quotes_count = ?, status = CASE WHEN status IN ('open', 'matched') THEN 'quoted' ELSE status END, updated_at = datetime('now')
       WHERE id = ?`
    ).run(quotesCount, reqId);

    if (reqRow.buyer_user_id) {
      notifyUser?.(
        reqRow.buyer_user_id,
        `New Supplier Quote on "${reqRow.title}"`,
        `${sellerName} submitted a competitive quote of ${Math.round(parsedUnit).toLocaleString()} ${cleanCurr}/unit (${Math.round(computedTotal).toLocaleString()} ${cleanCurr} total).`,
        'request_quote'
      );
    }

    const quote = db.prepare('SELECT * FROM request_quotes WHERE id = ?').get(ins.lastInsertRowid);
    res.status(201).json({ quote });
  });

  // 7. Seller Updates Own Quotation (price, availability, terms, status)
  app.patch('/api/request-anything/quotes/:quoteId', requireRole(['seller', 'admin']), (req: RequestAnythingRequest, res) => {
    const quoteId = Number(req.params.quoteId);
    const existing = db.prepare('SELECT * FROM request_quotes WHERE id = ?').get(quoteId) as
      | { id: number; seller_user_id: number | null; status: string; request_id: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && existing.seller_user_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only update your own quotations.' });
      return;
    }

    const b = req.body as {
      unitPrice?: number;
      totalPrice?: number;
      availability?: string;
      deliveryCost?: number;
      estimatedDelivery?: string;
      warrantyReturnTerms?: string;
      validUntil?: string;
      notes?: string;
      status?: string;
    };
    const updates: string[] = [];
    const params: Array<string | number> = [];

    if (b.unitPrice !== undefined && Number(b.unitPrice) > 0) {
      updates.push('unit_price = ?');
      params.push(Number(b.unitPrice));
    }
    if (b.totalPrice !== undefined && Number(b.totalPrice) > 0) {
      updates.push('total_price = ?');
      params.push(Number(b.totalPrice));
    }
    if (typeof b.availability === 'string') {
      updates.push('availability = ?');
      params.push(b.availability.trim().slice(0, 120));
    }
    if (b.deliveryCost !== undefined && Number(b.deliveryCost) >= 0) {
      updates.push('delivery_cost = ?');
      params.push(Number(b.deliveryCost));
    }
    if (typeof b.estimatedDelivery === 'string') {
      updates.push('estimated_delivery = ?');
      params.push(b.estimatedDelivery.trim().slice(0, 120));
    }
    if (typeof b.warrantyReturnTerms === 'string') {
      updates.push('warranty_return_terms = ?');
      params.push(b.warrantyReturnTerms.trim().slice(0, 300));
    }
    if (typeof b.validUntil === 'string') {
      updates.push('valid_until = ?');
      params.push(b.validUntil.trim().slice(0, 64));
    }
    if (typeof b.notes === 'string') {
      updates.push('notes = ?');
      params.push(b.notes.trim().slice(0, 1500));
    }
    if (typeof b.status === 'string' && ['submitted', 'shortlisted', 'withdrawn'].includes(b.status)) {
      updates.push('status = ?');
      params.push(b.status);
    }

    if (!updates.length) {
      res.status(400).json({ error: 'No valid fields to update.' });
      return;
    }

    updates.push("updated_at = datetime('now')");
    params.push(quoteId);
    db.prepare(`UPDATE request_quotes SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    const updated = db.prepare('SELECT * FROM request_quotes WHERE id = ?').get(quoteId);
    res.json({ quote: updated });
  });

  // 8. Buyer / Seller Request Communication Thread
  app.post('/api/request-anything/requests/:id/messages', requireAuth, (req: RequestAnythingRequest, res) => {
    const reqId = Number(req.params.id);
    const { body, quoteId } = req.body as { body?: string; quoteId?: number | null };
    if (!body?.trim()) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    const reqRow = db.prepare('SELECT id, buyer_user_id FROM buyer_requests WHERE id = ?').get(reqId) as
      | { id: number; buyer_user_id: number | null }
      | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    const msgUid = `MSG-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const ins = db.prepare(
      `INSERT INTO request_messages (message_uid, request_id, quote_id, sender_user_id, sender_role, sender_name, body)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(msgUid, reqId, quoteId || null, req.user!.id, req.user!.role, req.user!.name, body.trim().slice(0, 1200));
    const msg = db.prepare('SELECT * FROM request_messages WHERE id = ?').get(ins.lastInsertRowid);
    res.status(201).json({ message: msg });
  });

  // 9. Buyer Accepts Winning Supplier Quotation
  app.post('/api/request-anything/requests/:id/accept-quote', attachUser, (req: RequestAnythingRequest, res) => {
    const reqId = Number(req.params.id);
    const { quoteId } = req.body as { quoteId?: number };
    const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(reqId) as
      | { id: number; request_uid: string; buyer_user_id: number | null; title: string; status: string }
      | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (reqRow.buyer_user_id && (!req.user || (req.user.role !== 'admin' && req.user.id !== reqRow.buyer_user_id))) {
      res.status(403).json({ error: 'Only the request owner or Admin can accept a quotation.' });
      return;
    }
    const quoteRow = db.prepare('SELECT * FROM request_quotes WHERE id = ? AND request_id = ?').get(Number(quoteId), reqId) as
      | {
          id: number;
          seller_user_id: number | null;
          seller_name: string;
          total_price: number;
          currency: string;
          terms_accepted: number;
          commission_rate: number;
        }
      | undefined;
    if (!quoteRow) {
      res.status(404).json({ error: 'Quotation not found for this request.' });
      return;
    }

    const mult = quoteRow.currency === 'USD' ? 125 : quoteRow.currency === 'EUR' ? 135 : 1;
    const totalEtb = Math.round(Number(quoteRow.total_price) * mult);
    const potentialComm = quoteRow.terms_accepted ? Math.round(totalEtb * Number(quoteRow.commission_rate || 0)) : 0;

    const tx = db.transaction(() => {
      db.prepare("UPDATE request_quotes SET status = 'accepted', updated_at = datetime('now') WHERE id = ?").run(quoteRow.id);
      db.prepare("UPDATE request_quotes SET status = 'declined', updated_at = datetime('now') WHERE request_id = ? AND id != ? AND status = 'submitted'").run(reqId, quoteRow.id);
      db.prepare(
        `UPDATE buyer_requests
         SET accepted_quote_id = ?, status = 'accepted', transaction_status = 'awaiting_fulfillment', potential_commission_etb = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(quoteRow.id, potentialComm, reqId);
    });
    tx();

    if (quoteRow.seller_user_id) {
      notifyUser?.(
        quoteRow.seller_user_id,
        `Quotation Accepted: ${reqRow.title}`,
        `Your quotation for ${reqRow.request_uid} was accepted! Proceed with fulfillment and delivery verification.`,
        'quote_accepted'
      );
    }

    const updated = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(reqId) as Record<string, unknown>;
    res.json({ request: sanitizeRequestForViewer(updated, req.user, true), acceptedQuoteId: quoteRow.id });
  });

  // 10. Confirm Completed Transaction & Revenue Verification (Admin verifies delivery & records earned commission)
  app.post('/api/request-anything/requests/:id/complete', requireRole(['admin']), (req: RequestAnythingRequest, res) => {
    const reqId = Number(req.params.id);
    const { confirmedAmountEtb } = req.body as { confirmedAmountEtb?: number };
    const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(reqId) as
      | { id: number; request_uid: string; accepted_quote_id: number | null; potential_commission_etb: number; status: string }
      | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    const quoteRow = reqRow.accepted_quote_id
      ? (db.prepare('SELECT * FROM request_quotes WHERE id = ?').get(reqRow.accepted_quote_id) as
          | { id: number; terms_accepted: number; commission_rate: number; total_price: number; currency: string }
          | undefined)
      : undefined;

    const settings = getMonetizationSettings();
    let earnedCommission = 0;
    if (confirmedAmountEtb !== undefined && Number(confirmedAmountEtb) >= 0) {
      earnedCommission = Math.round(Number(confirmedAmountEtb));
    } else if (quoteRow && quoteRow.terms_accepted && !settings.pilot_free_mode) {
      const mult = quoteRow.currency === 'USD' ? 125 : quoteRow.currency === 'EUR' ? 135 : 1;
      earnedCommission = Math.round(quoteRow.total_price * mult * Number(quoteRow.commission_rate || settings.commission_rate));
    } else {
      earnedCommission = Math.round(Number(reqRow.potential_commission_etb || 0));
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE buyer_requests
         SET status = 'completed', transaction_status = 'verified_completed', confirmed_commission_etb = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(earnedCommission, reqId);
      if (quoteRow) {
        db.prepare("UPDATE request_quotes SET status = 'completed', updated_at = datetime('now') WHERE id = ?").run(quoteRow.id);
      }
      if (earnedCommission > 0) {
        db.prepare(
          `INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
           VALUES ('request_anything_commission', ?, ?, ?)`
        ).run(earnedCommission, reqRow.request_uid, `Verified Request Anything completion for ${reqRow.request_uid}`);
      }
    });
    tx();

    logAudit?.(req.user!, 'request_anything_completed', 'buyer_request', reqId, `Verified completion (${earnedCommission} ETB fee recorded)`);
    const updated = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(reqId) as Record<string, unknown>;
    res.json({ request: sanitizeRequestForViewer(updated, req.user, true), confirmedCommissionEtb: earnedCommission });
  });

  // 11. Owner Control Center & Commercial Flywheel Dashboard (Real numbers only!)
  app.get('/api/request-anything/owner-dashboard', requireRole(['admin']), (_req, res) => {
    const dashboard = computeRequestOwnerDashboard();
    const signals = db.prepare('SELECT * FROM phoenix_demand_signals ORDER BY id DESC LIMIT 30').all();
    const queue = db.prepare('SELECT * FROM phoenix_workforce_queue ORDER BY id DESC LIMIT 30').all();
    const distributionAssets = db.prepare('SELECT * FROM phoenix_distribution_assets ORDER BY id DESC LIMIT 20').all();
    const executiveLogs = db.prepare('SELECT * FROM phoenix_executive_logs ORDER BY id DESC LIMIT 20').all();
    res.json({
      ...dashboard,
      demandSignals: signals,
      workforceQueue: queue,
      distributionAssets,
      executiveLogs,
    });
  });

  // 12. Admin Configurable Monetization & Pilot Toggles
  app.patch('/api/request-anything/admin/monetization', requireRole(['admin']), (req: RequestAnythingRequest, res) => {
    const b = req.body as Partial<ReturnType<typeof getMonetizationSettings>>;
    const current = getMonetizationSettings();
    const next = {
      pilot_free_mode: b.pilot_free_mode !== undefined ? (b.pilot_free_mode ? 1 : 0) : current.pilot_free_mode ? 1 : 0,
      commission_rate: b.commission_rate !== undefined ? Math.min(0.5, Math.max(0, Number(b.commission_rate))) : current.commission_rate,
      lead_fee_etb: b.lead_fee_etb !== undefined ? Math.max(0, Number(b.lead_fee_etb)) : current.lead_fee_etb,
      featured_supplier_fee_etb:
        b.featured_supplier_fee_etb !== undefined ? Math.max(0, Number(b.featured_supplier_fee_etb)) : current.featured_supplier_fee_etb,
      premium_seller_monthly_etb:
        b.premium_seller_monthly_etb !== undefined ? Math.max(0, Number(b.premium_seller_monthly_etb)) : current.premium_seller_monthly_etb,
      sourcing_service_fee_etb:
        b.sourcing_service_fee_etb !== undefined ? Math.max(0, Number(b.sourcing_service_fee_etb)) : current.sourcing_service_fee_etb,
      affiliate_rate: b.affiliate_rate !== undefined ? Math.min(0.5, Math.max(0, Number(b.affiliate_rate))) : current.affiliate_rate,
      sponsored_placement_fee_etb:
        b.sponsored_placement_fee_etb !== undefined ? Math.max(0, Number(b.sponsored_placement_fee_etb)) : current.sponsored_placement_fee_etb,
    };
    db.prepare(
      `UPDATE request_monetization_settings
       SET pilot_free_mode = ?, commission_rate = ?, lead_fee_etb = ?, featured_supplier_fee_etb = ?,
           premium_seller_monthly_etb = ?, sourcing_service_fee_etb = ?, affiliate_rate = ?,
           sponsored_placement_fee_etb = ?, updated_at = datetime('now')
       WHERE id = 1`
    ).run(
      next.pilot_free_mode,
      next.commission_rate,
      next.lead_fee_etb,
      next.featured_supplier_fee_etb,
      next.premium_seller_monthly_etb,
      next.sourcing_service_fee_etb,
      next.affiliate_rate,
      next.sponsored_placement_fee_etb
    );
    logAudit?.(req.user!, 'monetization_config_update', 'request_monetization_settings', 1, JSON.stringify(next));
    res.json({ monetization: getMonetizationSettings() });
  });

  // 13. Project Phoenix Workforce Runner & Distribution Generator
  app.post('/api/request-anything/phoenix/workforce/run', requireRole(['admin']), (req, res) => {
    const { workerRole, targetRef } = req.body as { workerRole?: string; targetRef?: string };
    if (workerRole) {
      const uid = `JOB-MAN-${Date.now().toString(36).toUpperCase()}`;
      const ins = db
        .prepare("INSERT INTO phoenix_workforce_queue (job_uid, worker_role, target_ref, status) VALUES (?, ?, ?, 'queued')")
        .run(uid, workerRole, targetRef || '');
      const runRes = executePhoenixWorkerJob(Number(ins.lastInsertRowid));
      res.json(runRes);
      return;
    }
    const uid1 = `JOB-SIG-${Date.now().toString(36).toUpperCase()}`;
    const uid2 = `JOB-SEO-${Date.now().toString(36).toUpperCase()}`;
    db.prepare("INSERT OR IGNORE INTO phoenix_workforce_queue (job_uid, worker_role, status) VALUES (?, 'demand_discovery', 'queued')").run(uid1);
    db.prepare("INSERT OR IGNORE INTO phoenix_workforce_queue (job_uid, worker_role, status) VALUES (?, 'distribution_seo', 'queued')").run(uid2);
    const runRes = executePhoenixWorkerJob();
    res.json(runRes);
  });

  app.post('/api/request-anything/phoenix/distribution/:assetId/approve', requireRole(['admin']), (req, res) => {
    const id = Number(req.params.assetId);
    db.prepare("UPDATE phoenix_distribution_assets SET status = 'published' WHERE id = ?").run(id);
    const asset = db.prepare('SELECT * FROM phoenix_distribution_assets WHERE id = ?').get(id);
    res.json({ asset });
  });

  // 14. Project Phoenix Engine 8: Self-Operating Executive Director Command Interface
  app.post('/api/request-anything/phoenix/executive-command', requireRole(['admin']), async (req: RequestAnythingRequest, res) => {
    const { command } = req.body as { command?: string };
    if (!command?.trim()) {
      res.status(400).json({ error: 'Enter an Executive Director command.' });
      return;
    }
    const cmdText = command.trim();
    const lower = cmdText.toLowerCase();
    const dash = computeRequestOwnerDashboard();
    let actionTaken = 'executive_analysis';
    let requiresAuth = false;
    let summary = '';
    const details: Record<string, unknown> = {};

    if (lower.includes('strongest commercial opportunities') || lower.includes('fastest route')) {
      actionTaken = 'ranked_opportunities_and_fastest_commission_route';
      const pendingEarn = db
        .prepare("SELECT COUNT(*) as c, COALESCE(SUM(findit_share_etb), 0) as s FROM earn_referral_commissions WHERE status IN ('pending_seller_confirmation', 'pending_admin_approval')")
        .get() as { c: number; s: number };
      details.waitingOpportunities = dash.waitingOpportunities;
      details.pendingEarnCommissions = pendingEarn;
      summary = `Found ${dash.waitingOpportunities.length} active owner opportunities and ${pendingEarn.c} pending EARN WITH FINDIT commissions (${Math.round(pendingEarn.s)} ETB platform share). Fastest route to verified revenue: approve verified deliveries and assign verified sellers to ${dash.kpis.outstandingOpportunities} open buyer requests.`;
    } else if (lower.includes('20 potential suppliers') || lower.includes('suppliers for')) {
      actionTaken = 'matched_registered_and_discovery_suppliers';
      const matches = findNetworkMatchesForDemand({ title: cmdText });
      details.matches = matches;
      summary = `Identified ${matches.length} real supplier/catalog matches currently indexed in FINDIT. Additional external outreach or supplier invitations require Admin approval before external sending.`;
      requiresAuth = matches.length < 20;
    } else if (lower.includes('construction') || lower.includes('solar') || lower.includes('smartphone')) {
      actionTaken = 'filtered_buyer_demand_by_pilot_category';
      const cat = lower.includes('construction')
        ? 'Construction Materials & Equipment'
        : lower.includes('solar')
          ? 'Solar & Power Equipment'
          : 'Electronics & Smartphones';
      const matchingReqs = db
        .prepare('SELECT id, request_uid, title, quantity, delivery_city, status, quotes_count FROM buyer_requests WHERE pilot_category = ? ORDER BY id DESC LIMIT 15')
        .all(cat);
      details.requests = matchingReqs;
      summary = `Found ${matchingReqs.length} live buyer request(s) in ${cat}.`;
    } else if (lower.includes('quotations') || lower.includes('pending requests')) {
      actionTaken = 'ran_workforce_matching_and_distribution_prep';
      const jobRes = executePhoenixWorkerJob();
      details.workforceResult = jobRes;
      summary = `Executed ${jobRes.processed} sourcing workforce job(s) to refresh matches and prepare English/Amharic supplier quotation call drafts. Binding seller quotes require each verified seller to accept terms and submit prices.`;
      requiresAuth = true;
    } else if (lower.includes('categories') || lower.includes('making money') || lower.includes('conversion')) {
      actionTaken = 'flywheel_conversion_and_category_roi_audit';
      details.flywheel = dash.flywheel;
      details.categoryPerformance = dash.categoryPerformance;
      summary = `Category flywheel audited across ${dash.categoryPerformance.length} active category buckets. Overall conversion: ${dash.kpis.requestsReceived} requests -> ${dash.kpis.quotesReceived} quotes -> ${dash.kpis.completedTransactions} completed deals (${Math.round(dash.kpis.confirmedRevenueEtb)} ETB confirmed).`;
    } else {
      actionTaken = 'tomorrow_operating_plan';
      const addedSignals = harvestRealDemandSignalsFromAnalytics();
      details.newDemandSignals = addedSignals;
      details.kpis = dash.kpis;
      summary = `Tomorrow's Phoenix Plan: 1) Harvested ${addedSignals} search-demand signals. 2) Follow up on ${dash.kpis.outstandingOpportunities} open buyer requests. 3) Verify seller photos & warranty for pending listings (e.g., TVS Apache RR 310). 4) Keep pilot free while building seller response density.`;
    }

    const cmdUid = `CMD-${Date.now().toString(36).toUpperCase()}`;
    db.prepare(
      `INSERT INTO phoenix_executive_logs (cmd_uid, admin_user_id, command_text, action_taken, requires_authorization, authorized, summary_en, result_json)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    ).run(cmdUid, req.user!.id, cmdText, actionTaken, requiresAuth ? 1 : 0, summary, JSON.stringify(details));

    res.json({
      cmdUid,
      command: cmdText,
      actionTaken,
      requiresAuthorization: requiresAuth,
      summary,
      details,
    });
  });
}

let phoenixTimer: NodeJS.Timeout | null = null;
export function startPhoenixWorkforceScheduler(): void {
  if (phoenixTimer) return;
  // Low-budget zero-cost hourly pass when server is idle
  phoenixTimer = setInterval(() => {
    try {
      harvestRealDemandSignalsFromAnalytics();
      executePhoenixWorkerJob();
    } catch {
      // safe no-op
    }
  }, 60 * 60 * 1000);
}
