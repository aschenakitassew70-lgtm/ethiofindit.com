import crypto from 'node:crypto';
import { db } from './db.ts';
import { runOrchestratedAi } from './aiEngine.ts';
import { enqueueOrchestratorTask } from './aiOrchestrator.ts';

export type GeoPhase = 'arba_minch' | 'ethiopia' | 'east_africa' | 'global';

export type OpportunityType =
  | 'geo_supply_gap'
  | 'buyer_alert_demand'
  | 'zero_result_demand'
  | 'low_supply_category'
  | 'listing_quality_gap'
  | 'b2b_wholesale_gap';

export interface MarketplaceSnapshotMetrics {
  collectedAt: string;
  geoFocus: GeoPhase;
  totals: {
    approvedProducts: number;
    pendingProducts: number;
    totalCategories: number;
    verifiedSellers: number;
    pendingSellers: number;
    totalOrders: number;
    totalSearchEvents: number;
    totalProductViewsEvents: number;
    openInquiries: number;
    openBuyerAlerts: number;
    openWholesaleRfqs: number;
    sellerLeadsCount: number;
  };
  geographyBreakdown: Array<{ city: string; country: string; productCount: number }>;
  arbaMinchMetrics: {
    approvedListings: number;
    verifiedSellers: number;
    inquiriesOrAlertsMentioningArbaMinch: number;
  };
  undersuppliedCategories: Array<{
    slug: string;
    name_en: string;
    name_am: string;
    productCount: number;
  }>;
  zeroResultSearches: Array<{ query: string; count: number }>;
  topSearches: Array<{ query: string; count: number; matchCount: number }>;
  buyerAlertsSummary: Array<{
    id: number;
    product_sku: string;
    category_slug: string;
    max_budget_etb: number | null;
    notes: string;
  }>;
  highInterestLowConversionListings: Array<{
    id: number;
    sku: string;
    title: string;
    city: string;
    views: number;
    sales_count: number;
    missingAmharic: boolean;
    missingSpecs: boolean;
  }>;
  incompleteListingsSummary: {
    missingAmharicTitle: number;
    missingSpecs: number;
    missingImage: number;
  };
  wholesaleSummary: {
    wholesaleCapableProducts: number;
    openRfqsCount: number;
  };
  pastOutcomesSummary: Array<{
    opportunity_type: string;
    validated_count: number;
    invalidated_count: number;
    avg_measured_leads: number;
  }>;
}

export interface IntelligenceSnapshot {
  snapshot_id: string;
  geo_focus: GeoPhase;
  metrics: MarketplaceSnapshotMetrics;
  data_gaps: string[];
  external_access_status: 'internal_only' | 'gemini_configured_unverified_web' | 'external_api_plus_internal';
  external_access_note: string;
  created_at: string;
}

export interface RankedOpportunity {
  opportunity_id: string;
  snapshot_id: string;
  title: string;
  title_am: string;
  opportunity_type: OpportunityType;
  geo_phase: GeoPhase;
  category_slug: string;
  evidence_basis: 'internal_marketplace_data' | 'internal_plus_ai_synthesis';
  evidence_points: string[];
  data_gaps: string[];
  customer_problem: string;
  target_market: string;
  existing_competitors: string;
  potential_revenue_model: string;
  required_investment_estimate: string;
  operational_difficulty: 'Low' | 'Medium' | 'High';
  risks_and_uncertainties: string;
  first_validation_experiment: string;
  confidence_score: number;
  opportunity_score: number;
  status: string;
  created_at: string;
}

export interface ImplementationBlueprint {
  blueprint_id: string;
  opportunity_id: string;
  blueprint_type: 'product_listing_draft' | 'category_launch_plan' | 'b2b_sourcing_playbook' | 'landing_page_spec';
  business_concept: string;
  business_plan: {
    problem: string;
    targetMarket: string;
    geoPhase: GeoPhase;
    revenueModel: string;
    estimatedInvestment: string;
    keyRisks: string;
  };
  website_app_spec: {
    targetRoute: string;
    pageTitle: string;
    bilingualHeadlineEn: string;
    bilingualHeadlineAm: string;
    requiredModules: string[];
    conversionCta: string;
  };
  catalog_draft: {
    title: string;
    titleAm: string;
    categorySlug: string;
    city: string;
    country: string;
    suggestedPriceEtb: number;
    wholesalePriceEtb: number;
    moq: number;
    description: string;
    descriptionAm: string;
    note: string;
  };
  marketing_strategy: {
    channels: string[];
    telegramDraft: string;
    whatsappDraft: string;
    localOutreachPlan: string;
    publishGuardrail: string;
  };
  validation_experiment: {
    hypothesis: string;
    experimentSteps: string[];
    budgetEstimate: string;
    durationDays: number;
    successMetric: string;
  };
  approval_status: 'pending_approval' | 'approved' | 'rejected';
  approved_by: number | null;
  approver_notes: string;
  approved_at: string | null;
  created_product_id: number | null;
  linked_task_id: string;
  created_at: string;
}

export interface IntelligenceOutcome {
  id: number;
  opportunity_id: string;
  blueprint_id: string;
  outcome_status: 'approved' | 'rejected' | 'experiment_running' | 'validated' | 'invalidated';
  measured_leads: number;
  measured_views: number;
  measured_orders: number;
  measured_revenue_etb: number;
  learnings_summary: string;
  recorded_by: number | null;
  created_at: string;
}

export const INTEL_2036_ARCHITECTURE = {
  geoRoadmap: [
    { phase: 1, id: 'arba_minch', label: 'Arba Minch Launch Hub', status: 'Active Focus' },
    { phase: 2, id: 'ethiopia', label: 'National Ethiopia Expansion', status: 'Active Catalog' },
    { phase: 3, id: 'east_africa', label: 'East Africa Cross-Border', status: 'Schema Ready' },
    { phase: 4, id: 'global', label: 'Global Intelligence Platform', status: 'Architecture Ready' },
  ],
  eightRoleAlignment: [
    { role: 'Research Agent', orchestratorId: 'research', permissionLevel: 1, scope: 'Internal telemetry + gap detection' },
    { role: 'Market Opportunity Agent', orchestratorId: 'research', permissionLevel: 1, scope: '8-dimension opportunity scoring & validation design' },
    { role: 'Product Discovery Agent', orchestratorId: 'product', permissionLevel: 2, scope: 'Draft catalog & wholesale sourcing preparation (human-gated)' },
    { role: 'Business Planning Agent', orchestratorId: 'operations', permissionLevel: 2, scope: 'Lean business plans & investment estimates (explicitly labeled)' },
    { role: 'Website & App Dev Agent', orchestratorId: 'product', permissionLevel: 2, scope: 'Modular storefront route/SEO/UI spec preparation' },
    { role: 'Marketing Research Agent', orchestratorId: 'marketing', permissionLevel: 2, scope: 'Bilingual EN/AM validation copy drafts (no auto-send)' },
    { role: 'Seller Support Agent', orchestratorId: 'seller_training', permissionLevel: 1, scope: 'Listing quality audits & merchant onboarding guidance' },
    { role: 'Business Analytics Agent', orchestratorId: 'finance_analytics', permissionLevel: 3, scope: 'Outcome tracking, revenue ledger & Founder-gated financial checks' },
  ],
};

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

export function getExternalResearchStatus(): {
  status: IntelligenceSnapshot['external_access_status'];
  note: string;
} {
  const hasGemini = Boolean(
    (process.env.GEMINI_API_KEY || '').trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
  );
  const hasEbay = Boolean(process.env.EBAY_CLIENT_ID?.trim() && process.env.EBAY_CLIENT_SECRET?.trim());
  if (hasEbay && hasGemini) {
    return {
      status: 'external_api_plus_internal',
      note: 'Internal SQLite telemetry active. Live eBay Browse API + Gemini configured (live web search optional via sourcing connectors).',
    };
  }
  if (hasGemini) {
    return {
      status: 'gemini_configured_unverified_web',
      note: 'Internal SQLite telemetry active. Gemini API key is present on server; external Ethiopian competitor pricing/volumes remain unverified estimates unless checked via live sourcing.',
    };
  }
  return {
    status: 'internal_only',
    note: 'External research access unavailable or unconfigured. Analysis uses verified internal FINDIT ETHIO marketplace records only.',
  };
}

// ============================================================================
// STEP 1: COLLECT AUTHORIZED MARKETPLACE DATA (STRICTLY REAL DB QUERIES)
// ============================================================================
export function collectAuthorizedMarketplaceSnapshot(geoFocus: GeoPhase = 'arba_minch'): IntelligenceSnapshot {
  const snapshotId = makeId('snap');
  const collectedAt = new Date().toISOString();

  const approvedProducts = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }
  ).c;
  const pendingProducts = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'pending'").get() as { c: number }
  ).c;
  const totalCategories = (db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number }).c;
  const verifiedSellers = (
    db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved'").get() as { c: number }
  ).c;
  const pendingSellers = (
    db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'pending'").get() as { c: number }
  ).c;
  const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  const totalSearchEvents = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'search'").get() as { c: number }
  ).c;
  const totalProductViewsEvents = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'product_view'").get() as { c: number }
  ).c;
  const openInquiries = (
    db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'open'").get() as { c: number }
  ).c;
  const openBuyerAlerts = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status IN ('new', 'contacted')").get() as { c: number }
  ).c;
  const openWholesaleRfqs = (
    db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c: number }
  ).c;
  const sellerLeadsCount = (db.prepare('SELECT COUNT(*) as c FROM seller_leads').get() as { c: number }).c;

  const geographyBreakdown = db
    .prepare(
      `SELECT city, country, COUNT(*) as productCount
       FROM products
       WHERE approval_status = 'approved'
       GROUP BY city, country
       ORDER BY productCount DESC`
    )
    .all() as Array<{ city: string; country: string; productCount: number }>;

  const arbaMinchListings = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND LOWER(city) LIKE '%arba%minch%'"
      )
      .get() as { c: number }
  ).c;
  const arbaMinchSellers = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved' AND LOWER(city) LIKE '%arba%minch%'"
      )
      .get() as { c: number }
  ).c;
  const arbaMinchDemandMentions =
    (
      db
        .prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE LOWER(notes) LIKE '%arba%minch%'")
        .get() as { c: number }
    ).c +
    (
      db
        .prepare("SELECT COUNT(*) as c FROM inquiries WHERE LOWER(message) LIKE '%arba%minch%'")
        .get() as { c: number }
    ).c;

  const undersuppliedCategories = db
    .prepare(
      `SELECT c.slug, c.name_en, c.name_am, COUNT(p.id) as productCount
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
       GROUP BY c.slug, c.name_en, c.name_am
       HAVING productCount <= 1
       ORDER BY productCount ASC, c.name_en ASC`
    )
    .all() as Array<{ slug: string; name_en: string; name_am: string; productCount: number }>;

  const rawSearches = db
    .prepare(
      `SELECT TRIM(query_text) as query, COUNT(*) as count
       FROM user_events
       WHERE event_type = 'search' AND TRIM(query_text) != ''
       GROUP BY LOWER(TRIM(query_text))
       ORDER BY count DESC
       LIMIT 25`
    )
    .all() as Array<{ query: string; count: number }>;

  const topSearches: Array<{ query: string; count: number; matchCount: number }> = [];
  const zeroResultSearches: Array<{ query: string; count: number }> = [];
  for (const s of rawSearches) {
    const matchCount = (
      db
        .prepare(
          `SELECT COUNT(*) as c FROM products
           WHERE approval_status = 'approved'
             AND (title LIKE ? OR title_am LIKE ? OR description LIKE ? OR category_slug LIKE ?)`
        )
        .get(`%${s.query}%`, `%${s.query}%`, `%${s.query}%`, `%${s.query}%`) as { c: number }
    ).c;
    topSearches.push({ query: s.query, count: s.count, matchCount });
    if (matchCount === 0) {
      zeroResultSearches.push({ query: s.query, count: s.count });
    }
  }

  const buyerAlertsSummary = db
    .prepare(
      `SELECT id, product_sku, category_slug, max_budget_etb, notes
       FROM buyer_alerts
       WHERE status IN ('new', 'contacted')
       ORDER BY id DESC
       LIMIT 15`
    )
    .all() as Array<{
    id: number;
    product_sku: string;
    category_slug: string;
    max_budget_etb: number | null;
    notes: string;
  }>;

  const highInterestRaw = db
    .prepare(
      `SELECT id, sku, title, city, views, sales_count, title_am, specs_json
       FROM products
       WHERE approval_status = 'approved'
       ORDER BY views DESC, id ASC
       LIMIT 12`
    )
    .all() as Array<{
    id: number;
    sku: string;
    title: string;
    city: string;
    views: number;
    sales_count: number;
    title_am: string;
    specs_json: string;
  }>;

  const highInterestLowConversionListings = highInterestRaw
    .filter((p) => p.sales_count === 0 && (p.views >= 3 || !p.title_am?.trim() || !p.specs_json || p.specs_json === '[]'))
    .slice(0, 6)
    .map((p) => ({
      id: p.id,
      sku: p.sku || String(p.id),
      title: p.title,
      city: p.city,
      views: p.views,
      sales_count: p.sales_count,
      missingAmharic: !p.title_am || p.title_am.trim() === '',
      missingSpecs: !p.specs_json || p.specs_json.trim() === '[]' || p.specs_json.trim() === '',
    }));

  const missingAmharicTitle = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (title_am IS NULL OR TRIM(title_am) = '')"
      )
      .get() as { c: number }
  ).c;
  const missingSpecs = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (specs_json IS NULL OR TRIM(specs_json) = '' OR TRIM(specs_json) = '[]')"
      )
      .get() as { c: number }
  ).c;
  const missingImage = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (image_url IS NULL OR TRIM(image_url) = '')"
      )
      .get() as { c: number }
  ).c;

  const wholesaleCapableProducts = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND (wholesale_price_etb IS NOT NULL OR moq > 1 OR listing_type IN ('wholesale', 'both'))"
      )
      .get() as { c: number }
  ).c;

  const pastOutcomesSummary = db
    .prepare(
      `SELECT
        o.opportunity_type,
        SUM(CASE WHEN out.outcome_status = 'validated' THEN 1 ELSE 0 END) as validated_count,
        SUM(CASE WHEN out.outcome_status = 'invalidated' THEN 1 ELSE 0 END) as invalidated_count,
        COALESCE(AVG(out.measured_leads), 0) as avg_measured_leads
       FROM intelligence_outcomes out
       JOIN intelligence_opportunities o ON o.opportunity_id = out.opportunity_id
       GROUP BY o.opportunity_type`
    )
    .all() as Array<{
    opportunity_type: string;
    validated_count: number;
    invalidated_count: number;
    avg_measured_leads: number;
  }>;

  const dataGaps: string[] = [];
  if (totalSearchEvents === 0) {
    dataGaps.push('Search telemetry (user_events where event_type="search") currently has 0 recorded buyer queries; capture storefront searches to quantify exact unmet search demand.');
  }
  if (totalOrders === 0) {
    dataGaps.push('Orders table currently has 0 completed checkout transactions; conversion-rate baselines cannot be computed until live orders or inquiry-to-close tracking are recorded.');
  }
  if (arbaMinchListings === 0) {
    dataGaps.push('Arba Minch currently has 0 approved product listings; local merchant onboarding and price/supply surveys in Arba Minch must be collected.');
  }
  if (arbaMinchSellers === 0) {
    dataGaps.push('Arba Minch currently has 0 approved seller profiles; recruit and verify at least 3-5 Arba Minch suppliers/merchants.');
  }
  if (openBuyerAlerts === 0 && openInquiries === 0 && openWholesaleRfqs === 0) {
    dataGaps.push('No active buyer alerts, open inquiries, or open B2B RFQs recorded yet; collect demand signals via storefront "Notify Me" and RFQ forms.');
  }

  const ext = getExternalResearchStatus();

  const metrics: MarketplaceSnapshotMetrics = {
    collectedAt,
    geoFocus,
    totals: {
      approvedProducts,
      pendingProducts,
      totalCategories,
      verifiedSellers,
      pendingSellers,
      totalOrders,
      totalSearchEvents,
      totalProductViewsEvents,
      openInquiries,
      openBuyerAlerts,
      openWholesaleRfqs,
      sellerLeadsCount,
    },
    geographyBreakdown,
    arbaMinchMetrics: {
      approvedListings: arbaMinchListings,
      verifiedSellers: arbaMinchSellers,
      inquiriesOrAlertsMentioningArbaMinch: arbaMinchDemandMentions,
    },
    undersuppliedCategories,
    zeroResultSearches,
    topSearches,
    buyerAlertsSummary,
    highInterestLowConversionListings,
    incompleteListingsSummary: {
      missingAmharicTitle,
      missingSpecs,
      missingImage,
    },
    wholesaleSummary: {
      wholesaleCapableProducts,
      openRfqsCount: openWholesaleRfqs,
    },
    pastOutcomesSummary,
  };

  db.prepare(
    `INSERT INTO intelligence_snapshots (
      snapshot_id, geo_focus, metrics_json, data_gaps_json, external_access_status
    ) VALUES (?, ?, ?, ?, ?)`
  ).run(snapshotId, geoFocus, JSON.stringify(metrics), JSON.stringify(dataGaps), ext.status);

  return {
    snapshot_id: snapshotId,
    geo_focus: geoFocus,
    metrics,
    data_gaps: dataGaps,
    external_access_status: ext.status,
    external_access_note: ext.note,
    created_at: collectedAt,
  };
}

// ============================================================================
// STEP 2 & 3: ANALYZE GAPS & PRODUCE RANKED OPPORTUNITY REPORT
// ============================================================================
function getOutcomeLearningAdjustment(
  type: OpportunityType,
  pastOutcomes: MarketplaceSnapshotMetrics['pastOutcomesSummary']
): { delta: number; note: string | null } {
  const row = pastOutcomes.find((p) => p.opportunity_type === type);
  if (!row) return { delta: 0, note: null };
  const delta = Math.max(-12, Math.min(15, row.validated_count * 6 - row.invalidated_count * 6));
  const note = `Historical outcome learning: ${row.validated_count} validated vs ${row.invalidated_count} invalidated experiment(s), avg ${Math.round(row.avg_measured_leads)} lead(s).`;
  return { delta, note };
}

export async function analyzeAndRankOpportunities(
  snapshot: IntelligenceSnapshot,
  options?: { useAiSynthesis?: boolean }
): Promise<RankedOpportunity[]> {
  const m = snapshot.metrics;
  const candidates: Array<Omit<RankedOpportunity, 'opportunity_id' | 'snapshot_id' | 'status' | 'created_at'>> = [];

  // 1. Arba Minch Geographic Supply Gap (Phase 1 Strategy Anchor)
  const arbaMinchWeight = snapshot.geo_focus === 'arba_minch' ? 12 : 4;
  const arbaLearn = getOutcomeLearningAdjustment('geo_supply_gap', m.pastOutcomesSummary);
  if (m.arbaMinchMetrics.approvedListings < 3 || snapshot.geo_focus === 'arba_minch') {
    const amEvidence = [
      `[OBSERVED DB] Arba Minch currently has ${m.arbaMinchMetrics.approvedListings} approved listing(s) and ${m.arbaMinchMetrics.verifiedSellers} verified seller profile(s), compared to ${m.totals.approvedProducts} total approved marketplace listings.`,
      `[OBSERVED DB] Buyer inquiries/alerts mentioning Arba Minch: ${m.arbaMinchMetrics.inquiriesOrAlertsMentioningArbaMinch}.`,
      ...(arbaLearn.note ? [`[LEARNING LOOP] ${arbaLearn.note}`] : []),
    ];
    const amGaps = [
      'Local Arba Minch merchant inventory counts and retail price benchmarks are not yet recorded.',
      ...(m.arbaMinchMetrics.verifiedSellers === 0 ? ['Need at least 3 verified Arba Minch local suppliers/merchants onboarded.'] : []),
    ];
    candidates.push({
      title: 'Arba Minch Local Supply & Fulfillment Hub Onboarding (Phase 1 Anchor)',
      title_am: 'የአርባ ምንጭ የአካባቢ አቅራቢዎች እና የገበያ ማዕከል ማስጀመሪያ',
      opportunity_type: 'geo_supply_gap',
      geo_phase: 'arba_minch',
      category_slug: 'agriculture-farming',
      evidence_basis: 'internal_marketplace_data',
      evidence_points: amEvidence,
      data_gaps: amGaps,
      customer_problem:
        'Shoppers and small businesses in Arba Minch must pay regional bus cargo fees and wait 24–48 hours for items shipped from Addis Ababa because local Arba Minch stock is unrepresented on FINDIT ETHIO.',
      target_market:
        'Arba Minch urban households, university students, hotels/lodges, and agricultural/fishery SMEs (Phase 1 launch city before national scaling).',
      existing_competitors:
        'Informal Telegram channels, Facebook local buy/sell groups, and physical Sikela/Shecha market stalls (exact competitor GMV unverified externally).',
      potential_revenue_model:
        'Standard 5–8% marketplace commission on fulfilled local orders + optional 950 ETB featured placement for verified Arba Minch merchants.',
      required_investment_estimate:
        '[ESTIMATE - NOT VERIFIED] ~0–3,500 ETB (no software spend; optional local field onboarding visits & printed QR flyers in Sikela/Shecha).',
      operational_difficulty: 'Low',
      risks_and_uncertainties:
        'Low initial seller digital literacy; unverified local demand volume until search/alert telemetry from Arba Minch shoppers is collected.',
      first_validation_experiment:
        'Onboard 3 existing Arba Minch merchants (e.g., farm inputs, electronics accessories, or local produce/textiles) as pending listings, share clean ?city=Arba+Minch links in local Telegram/WhatsApp groups for 7 days, and track inquiries/buyer alerts.',
      confidence_score: Math.min(88, 58 + (m.arbaMinchMetrics.inquiriesOrAlertsMentioningArbaMinch > 0 ? 14 : 0)),
      opportunity_score: Math.max(40, Math.min(98, 78 + arbaMinchWeight + arbaLearn.delta)),
    });
  }

  // 2. Active Buyer Alerts ("Notify Me") Unfulfilled Demand
  if (m.buyerAlertsSummary.length > 0) {
    const alertLearn = getOutcomeLearningAdjustment('buyer_alert_demand', m.pastOutcomesSummary);
    const firstAlert = m.buyerAlertsSummary[0];
    const budgeted = m.buyerAlertsSummary.filter((a) => (a.max_budget_etb || 0) > 0);
    candidates.push({
      title: `Fulfill Captured Buyer Alert Demand (${m.buyerAlertsSummary.length} Active Requests)`,
      title_am: `የተመዘገቡ የገዢ ጥያቄዎችን ማሟላት (${m.buyerAlertsSummary.length} ጥያቄዎች)`,
      opportunity_type: 'buyer_alert_demand',
      geo_phase: snapshot.geo_focus,
      category_slug: firstAlert.category_slug || 'vehicles',
      evidence_basis: 'internal_marketplace_data',
      evidence_points: [
        `[OBSERVED DB] ${m.buyerAlertsSummary.length} active "Notify Me" buyer alert lead(s) stored in buyer_alerts.`,
        `[OBSERVED DB] ${budgeted.length} request(s) specify an explicit max ETB budget (latest SKU/category: ${firstAlert.product_sku || firstAlert.category_slug || 'general'}).`,
        ...(alertLearn.note ? [`[LEARNING LOOP] ${alertLearn.note}`] : []),
      ],
      data_gaps: ['Supplier quote response time and close-rate per buyer alert are not yet measured.'],
      customer_problem:
        'High-intent buyers left phone/Telegram contacts asking to be notified when matching stock or better prices become available, but no matching verified offer has been dispatched yet.',
      target_market: 'High-intent Ethiopian buyers who already submitted direct budget and contact alerts.',
      existing_competitors: 'Traditional brokers (delala) charging 2% commission and Jiji/Telegram classified channels.',
      potential_revenue_model:
        '2%–8% brokerage/marketplace commission on matched deals routed through admin desk 0900094852.',
      required_investment_estimate:
        '[ESTIMATE - NOT VERIFIED] ~0 ETB software cost (uses existing buyer_alerts inbox and manual Telebirr/Telegram follow-up).',
      operational_difficulty: 'Low',
      risks_and_uncertainties:
        'Buyers may purchase from offline brokers if response takes longer than 24 hours.',
      first_validation_experiment:
        'Source 2 competing supplier quotes for the top buyer alert category, prepare 1 draft listing for admin approval, and message the waiting alert leads manually after approval.',
      confidence_score: 84,
      opportunity_score: Math.max(45, Math.min(97, 82 + Math.min(12, m.buyerAlertsSummary.length * 3) + alertLearn.delta)),
    });
  }

  // 3. Zero-Result Search Demand Gap
  if (m.zeroResultSearches.length > 0) {
    const searchLearn = getOutcomeLearningAdjustment('zero_result_demand', m.pastOutcomesSummary);
    const topZero = m.zeroResultSearches[0];
    candidates.push({
      title: `Source Zero-Result Search Query: "${topZero.query}"`,
      title_am: `በፍለጋ ያልተገኘ ምርት አቅርቦት: "${topZero.query}"`,
      opportunity_type: 'zero_result_demand',
      geo_phase: snapshot.geo_focus,
      category_slug: 'electronics-gadgets',
      evidence_basis: 'internal_marketplace_data',
      evidence_points: [
        `[OBSERVED DB] Query "${topZero.query}" searched ${topZero.count} time(s) with 0 matching approved products.`,
        `[OBSERVED DB] ${m.zeroResultSearches.length} distinct zero-result search query/ies logged in user_events.`,
        ...(searchLearn.note ? [`[LEARNING LOOP] ${searchLearn.note}`] : []),
      ],
      data_gaps: ['External supplier landed cost in Ethiopia (import duty + transport) is not yet verified for this query.'],
      customer_problem: `Active visitors searched for "${topZero.query}" on FINDIT ETHIO and received zero matching listings.`,
      target_market: 'Active FINDIT ETHIO shoppers searching for this exact item in Ethiopia.',
      existing_competitors: 'Local Addis Ababa retail shops and Telegram gadget/auto channels (prices unverified).',
      potential_revenue_model: 'Direct retail margin or 8% marketplace commission from a verified local stockist.',
      required_investment_estimate:
        '[ESTIMATE - NOT VERIFIED] ~0 ETB upfront if partnered with an existing Addis/Arba Minch stockist on commission.',
      operational_difficulty: 'Low',
      risks_and_uncertainties: 'Small sample size of search events may not yet represent broad recurring demand.',
      first_validation_experiment:
        `Prepare 1 bilingual draft listing for "${topZero.query}" via an existing local supplier (no inventory purchase required) and measure views & inquiries over 7 days.`,
      confidence_score: Math.min(82, 55 + topZero.count * 8),
      opportunity_score: Math.max(40, Math.min(95, 76 + Math.min(14, topZero.count * 4) + searchLearn.delta)),
    });
  }

  // 4. Undersupplied Categories Gap (Categories with 0 or 1 product)
  if (m.undersuppliedCategories.length > 0) {
    const catLearn = getOutcomeLearningAdjustment('low_supply_category', m.pastOutcomesSummary);
    const zeroCats = m.undersuppliedCategories.filter((c) => c.productCount === 0);
    const targetCat = zeroCats[0] || m.undersuppliedCategories[0];
    candidates.push({
      title: `Fill Undersupplied Category: ${targetCat.name_en} (${targetCat.productCount} listing)`,
      title_am: `አነስተኛ አቅርቦት ያለበት ዘርፍ: ${targetCat.name_am}`,
      opportunity_type: 'low_supply_category',
      geo_phase: snapshot.geo_focus === 'east_africa' ? 'east_africa' : 'ethiopia',
      category_slug: targetCat.slug,
      evidence_basis: 'internal_marketplace_data',
      evidence_points: [
        `[OBSERVED DB] Category "${targetCat.name_en}" (${targetCat.slug}) has ${targetCat.productCount} approved listing(s).`,
        `[OBSERVED DB] ${m.undersuppliedCategories.length} out of ${m.totals.totalCategories} marketplace categories have <= 1 approved listing (${zeroCats.length} have 0).`,
        ...(catLearn.note ? [`[LEARNING LOOP] ${catLearn.note}`] : []),
      ],
      data_gaps: [
        'Category-level search impression counts and external local market demand for this category require live visitor telemetry.',
      ],
      customer_problem: `Buyers browsing "${targetCat.name_en}" find ${targetCat.productCount === 0 ? 'an empty category page' : 'only one option'}, reducing trust and repeat visits.`,
      target_market: `Ethiopian retail & SME buyers seeking ${targetCat.name_en} across Addis Ababa and regional hubs (Arba Minch, Hawassa, Bahir Dar).`,
      existing_competitors: 'Fragmented offline specialty stores and social-media sellers without searchable specs or ETB comparison.',
      potential_revenue_model: 'Category commission (5–12% depending on category) + seller subscription upgrades.',
      required_investment_estimate:
        '[ESTIMATE - NOT VERIFIED] ~0–2,000 ETB (manual supplier outreach & photo/spec verification using existing platform tools).',
      operational_difficulty: 'Medium',
      risks_and_uncertainties: 'Empty categories do not automatically prove high buyer demand; requires small supply test first.',
      first_validation_experiment:
        `Prepare 2 curated supplier listings in "${targetCat.name_en}" with bilingual EN/AM specs and run a 7-day organic ?category=${targetCat.slug} landing test.`,
      confidence_score: 64,
      opportunity_score: Math.max(38, Math.min(90, 68 + (zeroCats.length > 0 ? 8 : 2) + catLearn.delta)),
    });
  }

  // 5. High-Interest / Incomplete Bilingual Presentation Gap
  if (m.highInterestLowConversionListings.length > 0 || m.incompleteListingsSummary.missingSpecs > 0) {
    const qualLearn = getOutcomeLearningAdjustment('listing_quality_gap', m.pastOutcomesSummary);
    const topItem = m.highInterestLowConversionListings[0];
    candidates.push({
      title: topItem
        ? `Listing Conversion Optimization: "${topItem.title}" (${topItem.views} views, 0 sales)`
        : `Catalog Bilingual & Spec Completeness Upgrade (${m.incompleteListingsSummary.missingSpecs} missing specs)`,
      title_am: 'የምርት መግለጫ፣ የአማርኛ ርዕስ እና የሽያጭ መለወጫ ማሻሻያ',
      opportunity_type: 'listing_quality_gap',
      geo_phase: 'ethiopia',
      category_slug: 'electronics-gadgets',
      evidence_basis: 'internal_marketplace_data',
      evidence_points: [
        `[OBSERVED DB] ${m.incompleteListingsSummary.missingAmharicTitle} approved listing(s) lack Amharic titles; ${m.incompleteListingsSummary.missingSpecs} lack structured specs; ${m.incompleteListingsSummary.missingImage} lack photos.`,
        ...(topItem
          ? [`[OBSERVED DB] "${topItem.title}" (${topItem.sku}) has ${topItem.views} views and 0 recorded platform orders.`]
          : []),
        ...(qualLearn.note ? [`[LEARNING LOOP] ${qualLearn.note}`] : []),
      ],
      data_gaps: ['WhatsApp/Telegram direct inquiry clicks vs checkout abandonments are only partially instrumented across all cards.'],
      customer_problem:
        'Visitors view listings but hesitate to inquire or order when Amharic copy, clear technical specs, or transparent delivery notes are incomplete.',
      target_market: 'Existing high-intent FINDIT ETHIO catalog browsers across Ethiopia.',
      existing_competitors: 'Unstructured Telegram channels that lack filterable specs and bilingual search.',
      potential_revenue_model: 'Zero-acquisition-cost conversion lift on existing catalog traffic (5–8% commission or 2% brokerage).',
      required_investment_estimate: '[ESTIMATE - NOT VERIFIED] 0 ETB (uses built-in bilingual drafting & Seller Training audit tools).',
      operational_difficulty: 'Low',
      risks_and_uncertainties: 'High-ticket items (vehicles/industrial/real estate) naturally close via phone inspection rather than cart checkout.',
      first_validation_experiment:
        'Select top 3 viewed listings missing specs or Amharic copy, generate bilingual enrichment drafts for admin approval, and compare 7-day inquiry/view conversion.',
      confidence_score: 76,
      opportunity_score: Math.max(40, Math.min(89, 71 + qualLearn.delta)),
    });
  }

  // 6. Wholesale / B2B & East Africa Trade Readiness
  const b2bLearn = getOutcomeLearningAdjustment('b2b_wholesale_gap', m.pastOutcomesSummary);
  candidates.push({
    title: 'Ethiopian-to-East-Africa B2B Wholesale & Export RFQ Pipeline',
    title_am: 'የጅምላ እና የንግድ ለንግድ (B2B) አቅርቦት ትስስር',
    opportunity_type: 'b2b_wholesale_gap',
    geo_phase: snapshot.geo_focus === 'global' ? 'global' : 'east_africa',
    category_slug: 'wholesale-bulk',
    evidence_basis: 'internal_marketplace_data',
    evidence_points: [
      `[OBSERVED DB] ${m.wholesaleSummary.wholesaleCapableProducts} approved product(s) currently support MOQ/wholesale pricing.`,
      `[OBSERVED DB] ${m.wholesaleSummary.openRfqsCount} open B2B wholesale RFQ(s) currently awaiting supplier quotes.`,
      ...(b2bLearn.note ? [`[LEARNING LOOP] ${b2bLearn.note}`] : []),
    ],
    data_gaps: [
      'Cross-border East Africa (Kenya/Djibouti/Uganda) freight tariffs and buyer demand are not yet collected in database.',
    ],
    customer_problem:
      'Regional shops in Arba Minch, Hawassa, and neighboring East African corridors struggle to compare verified MOQ wholesale pricing and request bulk quotes reliably.',
    target_market: 'Ethiopian regional retail shops, agro-processors, coffee/spice buyers, and Phase 3 East Africa trade partners.',
    existing_competitors: 'Mercato wholesale middlemen and offline export brokers.',
    potential_revenue_model: '3–5% wholesale facilitation commission + 4,500 ETB/month Business tier supplier subscriptions.',
    required_investment_estimate:
      '[ESTIMATE - NOT VERIFIED] ~0–5,000 ETB (manual B2B supplier verification in Addis & Arba Minch before Phase 3 cross-border logistics).',
    operational_difficulty: 'High',
    risks_and_uncertainties:
      'Cross-border customs, FX conversion, and supplier fulfillment consistency require strict vetting before Phase 3 scaling.',
    first_validation_experiment:
      'Pick 3 existing Ethiopian wholesale products (e.g., Yirgacheffe coffee, solar kits, construction tools), publish verified MOQ tiers, and outreach 10 regional shops via approved WhatsApp/Telegram copy.',
    confidence_score: m.wholesaleSummary.openRfqsCount > 0 ? 74 : 52,
    opportunity_score: Math.max(35, Math.min(92, 62 + (m.wholesaleSummary.openRfqsCount > 0 ? 15 : 0) + b2bLearn.delta)),
  });

  // Optional bounded AI synthesis (only if configured and explicitly requested)
  const ext = getExternalResearchStatus();
  if (options?.useAiSynthesis && ext.status !== 'internal_only' && candidates.length > 0) {
    try {
      const topThree = candidates.slice(0, 3);
      const aiRaw = await Promise.race([
        runOrchestratedAi({
          taskType: 'intelligence_opportunity_synthesis',
          prompt: `Review this REAL FINDIT ETHIO database telemetry and refine the first validation experiments cleanly without inventing any numbers or claiming estimates are facts.
Geo Focus: ${snapshot.geo_focus}
Real Totals: ${JSON.stringify(m.totals)}
Arba Minch: ${JSON.stringify(m.arbaMinchMetrics)}
Data Gaps: ${JSON.stringify(snapshot.data_gaps)}
Candidate Opportunities: ${JSON.stringify(
            topThree.map((c) => ({
              type: c.opportunity_type,
              title: c.title,
              customer_problem: c.customer_problem,
              first_validation_experiment: c.first_validation_experiment,
            }))
          )}

Return JSON:
{
  "refinements": [
    {
      "opportunity_type": "string",
      "refined_experiment": "string (concrete 7-day low-cost test using FINDIT ETHIO)",
      "refined_risks": "string"
    }
  ]
}`,
          systemInstruction:
            'You are FINDIT ETHIO 2036 Opportunity Intelligence Core. Never invent metrics, sales, or competitor revenues. Prefix any estimate clearly as [ESTIMATE]. Keep experiments practical, low-cost, and grounded in Ethiopian commerce.',
          responseMimeType: 'application/json',
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Intelligence AI timeout')), 8000)),
      ]);
      const parsed = JSON.parse(aiRaw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()) as {
        refinements?: Array<{ opportunity_type?: string; refined_experiment?: string; refined_risks?: string }>;
      };
      if (Array.isArray(parsed?.refinements)) {
        for (const ref of parsed.refinements) {
          const match = candidates.find((c) => c.opportunity_type === ref.opportunity_type);
          if (match) {
            if (ref.refined_experiment?.trim()) {
              match.first_validation_experiment = ref.refined_experiment.trim();
            }
            if (ref.refined_risks?.trim()) {
              match.risks_and_uncertainties = ref.refined_risks.trim();
            }
            match.evidence_basis = 'internal_plus_ai_synthesis';
          }
        }
      }
    } catch {
      // Clean deterministic fallback — never fail the intelligence loop if AI is unavailable/slow
    }
  }

  candidates.sort((a, b) => b.opportunity_score - a.opportunity_score);

  const insStmt = db.prepare(
    `INSERT INTO intelligence_opportunities (
      opportunity_id, snapshot_id, title, title_am, opportunity_type, geo_phase, category_slug,
      evidence_basis, evidence_points_json, data_gaps_json, customer_problem, target_market,
      existing_competitors, potential_revenue_model, required_investment_estimate,
      operational_difficulty, risks_and_uncertainties, first_validation_experiment,
      confidence_score, opportunity_score, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ranked')`
  );

  const nowIso = new Date().toISOString();
  const saved: RankedOpportunity[] = [];
  for (const c of candidates) {
    const oppId = makeId('opp');
    insStmt.run(
      oppId,
      snapshot.snapshot_id,
      c.title,
      c.title_am,
      c.opportunity_type,
      c.geo_phase,
      c.category_slug,
      c.evidence_basis,
      JSON.stringify(c.evidence_points),
      JSON.stringify(c.data_gaps),
      c.customer_problem,
      c.target_market,
      c.existing_competitors,
      c.potential_revenue_model,
      c.required_investment_estimate,
      c.operational_difficulty,
      c.risks_and_uncertainties,
      c.first_validation_experiment,
      c.confidence_score,
      c.opportunity_score
    );
    saved.push({
      ...c,
      opportunity_id: oppId,
      snapshot_id: snapshot.snapshot_id,
      status: 'ranked',
      created_at: nowIso,
    });
  }

  return saved;
}

// ============================================================================
// STEP 5: PREPARE BUSINESS CREATION & IMPLEMENTATION BLUEPRINT (HUMAN-GATED)
// ============================================================================
export function prepareImplementationBlueprint(opportunityId: string): ImplementationBlueprint {
  const row = db.prepare('SELECT * FROM intelligence_opportunities WHERE opportunity_id = ?').get(opportunityId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    throw new Error(`Opportunity "${opportunityId}" not found.`);
  }

  const oppType = String(row.opportunity_type) as OpportunityType;
  const geoPhase = String(row.geo_phase || 'arba_minch') as GeoPhase;
  const catSlug = String(row.category_slug || 'electronics-gadgets');
  const title = String(row.title || '');
  const titleAm = String(row.title_am || title);

  const cityLabel =
    geoPhase === 'arba_minch'
      ? 'Arba Minch'
      : geoPhase === 'east_africa'
        ? 'Addis Ababa / Nairobi Corridor'
        : 'Addis Ababa';
  const countryLabel = geoPhase === 'east_africa' ? 'Ethiopia / East Africa' : 'Ethiopia';

  const blueprintType: ImplementationBlueprint['blueprint_type'] =
    oppType === 'b2b_wholesale_gap'
      ? 'b2b_sourcing_playbook'
      : oppType === 'low_supply_category'
        ? 'category_launch_plan'
        : oppType === 'geo_supply_gap'
          ? 'landing_page_spec'
          : 'product_listing_draft';

  const blueprintId = makeId('bp');
  const catalogTitle =
    oppType === 'geo_supply_gap'
      ? 'Arba Minch Verified Local Supply Pilot Bundle (Farm & Solar Essentials)'
      : oppType === 'zero_result_demand'
        ? title.replace(/^Source Zero-Result Search Query:\s*"?/i, '').replace(/"$/, '')
        : `${title.slice(0, 72)} — Verified Pilot Listing`;

  const businessConcept =
    oppType === 'geo_supply_gap'
      ? `Phase 1 Arba Minch Hub Pilot: Connect verified local Arba Minch merchants directly to FINDIT ETHIO buyers with 0 ETB upfront software spend and local pickup/delivery.`
      : `Targeted ${geoPhase.replace('_', ' ')} marketplace expansion addressing: ${String(row.customer_problem)}`;

  const businessPlan: ImplementationBlueprint['business_plan'] = {
    problem: String(row.customer_problem),
    targetMarket: String(row.target_market),
    geoPhase,
    revenueModel: String(row.potential_revenue_model),
    estimatedInvestment: String(row.required_investment_estimate),
    keyRisks: String(row.risks_and_uncertainties),
  };

  const websiteAppSpec: ImplementationBlueprint['website_app_spec'] = {
    targetRoute:
      geoPhase === 'arba_minch'
        ? '/?city=Arba%20Minch'
        : `/?category=${encodeURIComponent(catSlug)}`,
    pageTitle: `FINDIT ETHIO — ${cityLabel} | ${catSlug.replace(/-/g, ' ')}`,
    bilingualHeadlineEn: `${cityLabel} Verified Commerce & Direct Sourcing`,
    bilingualHeadlineAm: `${cityLabel} የተረጋገጠ ገበያ እና ቀጥታ አቅርቦት`,
    requiredModules: [
      'Bilingual EN/AM category & city filter route',
      'Direct WhatsApp & Telegram routing (0900094852)',
      'Buyer Alert ("Notify Me") lead capture for unmet searches',
      'RFQ / Wholesale MOQ inquiry card for local businesses',
    ],
    conversionCta: 'Inquire via WhatsApp / Telegram or Request Notify-Me Alert',
  };

  const catalogDraft: ImplementationBlueprint['catalog_draft'] = {
    title: catalogTitle,
    titleAm: `${titleAm} (የሙከራ አቅርቦት)`,
    categorySlug: catSlug,
    city: cityLabel,
    country: countryLabel,
    suggestedPriceEtb: oppType === 'b2b_wholesale_gap' ? 18500 : 4500,
    wholesalePriceEtb: oppType === 'b2b_wholesale_gap' ? 15000 : 3800,
    moq: oppType === 'b2b_wholesale_gap' ? 5 : 1,
    description: `Draft prepared by FINDIT 2036 Intelligence Core for human validation. [ESTIMATE PRICING - VERIFY SUPPLIER QUOTE BEFORE PUBLISHING]. Target problem: ${String(row.customer_problem)}`,
    descriptionAm: `በFINDIT 2036 ኢንተለጀንስ የተዘጋጀ የሙከራ ዝርዝር። ከመታተሙ በፊት የአቅራቢ ዋጋ እና ክምችት መረጋገጥ አለበት።`,
    note: 'Staged safely as a draft ONLY. Does NOT publish to storefront without explicit admin approval.',
  };

  const marketingStrategy: ImplementationBlueprint['marketing_strategy'] = {
    channels: ['Telegram Channel (manual approval)', 'WhatsApp Status / Local Business Groups', 'Direct Buyer Alert Follow-up'],
    telegramDraft: `📢 FINDIT ETHIO (${cityLabel} Pilot)\n${catalogDraft.title}\n${catalogDraft.titleAm}\n📞 Admin & Sourcing Desk: 0900094852\n🔗 https://findit-ethio.ai.studio${websiteAppSpec.targetRoute}`,
    whatsappDraft: `FINDIT ETHIO ${cityLabel}: ${catalogDraft.title} — Verify availability & quote at 0900094852.`,
    localOutreachPlan: `Contact 3 local suppliers in ${cityLabel} to confirm real stock and ETB price before launching the 7-day validation test.`,
    publishGuardrail: 'CONTROLLED AUTONOMY: Drafts are NEVER auto-broadcast or published without admin approval.',
  };

  const validationExperiment: ImplementationBlueprint['validation_experiment'] = {
    hypothesis: `If we list verified ${cityLabel} supply for "${catSlug}" and capture inquiries via ?item/category links + Notify Me, we will measure genuine buyer demand without holding inventory.`,
    experimentSteps: [
      '1. Admin reviews & approves this blueprint.',
      `2. Verify 1–3 real local supplier prices/photos in ${cityLabel} (0 ETB inventory purchase).`,
      '3. Publish the verified listing and share the ?item=SKU link in 1 targeted local group.',
      '4. Track views, WhatsApp/Telegram inquiries, and Buyer Alerts for 7 days, then record outcome.',
    ],
    budgetEstimate: String(row.required_investment_estimate),
    durationDays: 7,
    successMetric: '>= 3 qualified buyer inquiries or >= 1 verified order/RFQ within 7 days.',
  };

  // Link to controlled AI Orchestrator Level-2 approval queue so approvals stay unified
  let linkedTaskId = '';
  try {
    const task = enqueueOrchestratorTask({
      agentId: 'research',
      taskType: 'intelligence_blueprint_review',
      taskTitle: `2036 Blueprint Approval: ${catalogTitle.slice(0, 80)}`,
      inputData: { opportunityId, blueprintId, geoPhase, catSlug, source: 'intelligence_core' },
      idempotencyKey: `bp_${blueprintId}`,
    });
    linkedTaskId = task.task_id;
    db.prepare(
      `UPDATE ai_agent_tasks
       SET status = 'AWAITING_APPROVAL', approval_status = 'pending', permission_level = 2, requires_approval = 1,
           result_data = ?, executed_at = datetime('now')
       WHERE task_id = ?`
    ).run(JSON.stringify({ blueprintId, opportunityId, businessConcept }), linkedTaskId);
  } catch {
    // Non-fatal if orchestrator task table unavailable
  }

  db.prepare(
    `INSERT INTO intelligence_blueprints (
      blueprint_id, opportunity_id, blueprint_type, business_concept,
      business_plan_json, website_app_spec_json, catalog_draft_json,
      marketing_strategy_json, validation_experiment_json,
      approval_status, linked_task_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval', ?)`
  ).run(
    blueprintId,
    opportunityId,
    blueprintType,
    businessConcept,
    JSON.stringify(businessPlan),
    JSON.stringify(websiteAppSpec),
    JSON.stringify(catalogDraft),
    JSON.stringify(marketingStrategy),
    JSON.stringify(validationExperiment),
    linkedTaskId
  );

  db.prepare("UPDATE intelligence_opportunities SET status = 'blueprint_prepared' WHERE opportunity_id = ?").run(
    opportunityId
  );

  return formatBlueprintRow(
    db.prepare('SELECT * FROM intelligence_blueprints WHERE blueprint_id = ?').get(blueprintId) as Record<
      string,
      unknown
    >
  );
}

// ============================================================================
// STEP 6: HUMAN APPROVAL GATE (NO UNAPPROVED PUBLISHING OR SPEND)
// ============================================================================
export function reviewBlueprintAndApply(params: {
  blueprintId: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
  notes?: string;
  createPendingProductDraft?: boolean;
}): ImplementationBlueprint {
  const row = db.prepare('SELECT * FROM intelligence_blueprints WHERE blueprint_id = ?').get(params.blueprintId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    throw new Error(`Blueprint "${params.blueprintId}" not found.`);
  }

  const bp = formatBlueprintRow(row);
  const cleanNotes = (params.notes || '').trim();
  let createdProductId = bp.created_product_id;

  if (params.decision === 'approve') {
    if (params.createPendingProductDraft && !createdProductId) {
      const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(bp.catalog_draft.categorySlug);
      const safeCat = catExists ? bp.catalog_draft.categorySlug : 'electronics-gadgets';
      const slugBase = bp.catalog_draft.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      const slug = `${slugBase || 'intel-draft'}-${Date.now().toString().slice(-4)}`;
      const sku = `FE-INT-${Date.now().toString().slice(-4)}`;

      const info = db
        .prepare(
          `INSERT INTO products (
            slug, sku, title, title_am, category_slug, price_etb, wholesale_price_etb,
            moq, stock, condition, city, country, origin_type, description, description_am,
            approval_status, seller_id, seller_name, seller_phone, is_featured, is_sponsored, tag
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'Verified Pilot', ?, ?, 'local', ?, ?, 'pending', NULL, 'FINDIT 2036 Intelligence Pilot', '0900094852', 0, 0, 'Validation Pilot')`
        )
        .run(
          slug,
          sku,
          bp.catalog_draft.title,
          bp.catalog_draft.titleAm,
          safeCat,
          bp.catalog_draft.suggestedPriceEtb,
          bp.catalog_draft.wholesalePriceEtb,
          bp.catalog_draft.moq,
          bp.catalog_draft.city,
          bp.catalog_draft.country,
          bp.catalog_draft.description,
          bp.catalog_draft.descriptionAm
        );
      createdProductId = Number(info.lastInsertRowid);
    }

    db.prepare(
      `UPDATE intelligence_blueprints
       SET approval_status = 'approved', approved_by = ?, approver_notes = ?,
           approved_at = datetime('now'), created_product_id = ?
       WHERE blueprint_id = ?`
    ).run(params.adminUserId, cleanNotes || 'Approved by Admin', createdProductId, params.blueprintId);

    db.prepare("UPDATE intelligence_opportunities SET status = 'experiment_active' WHERE opportunity_id = ?").run(
      bp.opportunity_id
    );

    if (bp.linked_task_id) {
      db.prepare(
        `UPDATE ai_agent_tasks
         SET status = 'COMPLETED', approval_status = 'approved', approver_id = ?,
             approver_notes = ?, approved_at = datetime('now'), completed_at = datetime('now')
         WHERE task_id = ?`
      ).run(params.adminUserId, cleanNotes || 'Approved via 2036 Intelligence Core', bp.linked_task_id);
    }

    db.prepare(
      `INSERT INTO intelligence_outcomes (
        opportunity_id, blueprint_id, outcome_status, learnings_summary, recorded_by
      ) VALUES (?, ?, 'approved', ?, ?)`
    ).run(
      bp.opportunity_id,
      bp.blueprint_id,
      cleanNotes || 'Blueprint approved for low-cost validation experiment.',
      params.adminUserId
    );
  } else {
    db.prepare(
      `UPDATE intelligence_blueprints
       SET approval_status = 'rejected', approved_by = ?, approver_notes = ?, approved_at = datetime('now')
       WHERE blueprint_id = ?`
    ).run(params.adminUserId, cleanNotes || 'Rejected by Admin', params.blueprintId);

    db.prepare("UPDATE intelligence_opportunities SET status = 'rejected' WHERE opportunity_id = ?").run(
      bp.opportunity_id
    );

    if (bp.linked_task_id) {
      db.prepare(
        `UPDATE ai_agent_tasks
         SET status = 'CANCELLED', approval_status = 'rejected', approver_id = ?,
             approver_notes = ?, approved_at = datetime('now')
         WHERE task_id = ?`
      ).run(params.adminUserId, cleanNotes || 'Rejected via 2036 Intelligence Core', bp.linked_task_id);
    }

    db.prepare(
      `INSERT INTO intelligence_outcomes (
        opportunity_id, blueprint_id, outcome_status, learnings_summary, recorded_by
      ) VALUES (?, ?, 'rejected', ?, ?)`
    ).run(
      bp.opportunity_id,
      bp.blueprint_id,
      cleanNotes || 'Rejected by human supervisor before external action.',
      params.adminUserId
    );
  }

  return formatBlueprintRow(
    db.prepare('SELECT * FROM intelligence_blueprints WHERE blueprint_id = ?').get(params.blueprintId) as Record<
      string,
      unknown
    >
  );
}

// ============================================================================
// STEP 7: RECORD OUTCOME TO IMPROVE FUTURE RECOMMENDATIONS
// ============================================================================
export function recordExperimentOutcome(params: {
  opportunityId: string;
  blueprintId?: string;
  outcomeStatus: 'experiment_running' | 'validated' | 'invalidated';
  measuredLeads?: number;
  measuredViews?: number;
  measuredOrders?: number;
  measuredRevenueEtb?: number;
  learningsSummary: string;
  recordedBy: number;
}): IntelligenceOutcome {
  const opp = db
    .prepare('SELECT opportunity_id FROM intelligence_opportunities WHERE opportunity_id = ?')
    .get(params.opportunityId);
  if (!opp) {
    throw new Error(`Opportunity "${params.opportunityId}" not found.`);
  }

  const leads = Math.max(0, Math.round(Number(params.measuredLeads || 0)));
  const views = Math.max(0, Math.round(Number(params.measuredViews || 0)));
  const orders = Math.max(0, Math.round(Number(params.measuredOrders || 0)));
  const revenue = Math.max(0, Number(params.measuredRevenueEtb || 0));
  const summary = (params.learningsSummary || '').trim() || `Outcome recorded as ${params.outcomeStatus}.`;

  const info = db
    .prepare(
      `INSERT INTO intelligence_outcomes (
        opportunity_id, blueprint_id, outcome_status, measured_leads,
        measured_views, measured_orders, measured_revenue_etb, learnings_summary, recorded_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.opportunityId,
      (params.blueprintId || '').trim(),
      params.outcomeStatus,
      leads,
      views,
      orders,
      revenue,
      summary,
      params.recordedBy
    );

  const oppStatus =
    params.outcomeStatus === 'validated'
      ? 'validated'
      : params.outcomeStatus === 'invalidated'
        ? 'invalidated'
        : 'experiment_active';
  db.prepare('UPDATE intelligence_opportunities SET status = ? WHERE opportunity_id = ?').run(
    oppStatus,
    params.opportunityId
  );

  return db.prepare('SELECT * FROM intelligence_outcomes WHERE id = ?').get(info.lastInsertRowid) as IntelligenceOutcome;
}

// ============================================================================
// COMPLETE LOOP RUNNER & OVERVIEW READERS
// ============================================================================
export async function runFirstIntelligenceLoop(params?: {
  geoFocus?: GeoPhase;
  useAiSynthesis?: boolean;
}): Promise<{
  snapshot: IntelligenceSnapshot;
  opportunities: RankedOpportunity[];
  preparedBlueprint: ImplementationBlueprint | null;
}> {
  const geoFocus = params?.geoFocus || 'arba_minch';
  const snapshot = collectAuthorizedMarketplaceSnapshot(geoFocus);
  const opportunities = await analyzeAndRankOpportunities(snapshot, {
    useAiSynthesis: Boolean(params?.useAiSynthesis),
  });
  const preparedBlueprint =
    opportunities.length > 0 ? prepareImplementationBlueprint(opportunities[0].opportunity_id) : null;

  return { snapshot, opportunities, preparedBlueprint };
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  try {
    return JSON.parse(String(raw || '')) as T;
  } catch {
    return fallback;
  }
}

function formatOpportunityRow(r: Record<string, unknown>): RankedOpportunity {
  return {
    opportunity_id: String(r.opportunity_id),
    snapshot_id: String(r.snapshot_id),
    title: String(r.title),
    title_am: String(r.title_am || ''),
    opportunity_type: String(r.opportunity_type) as OpportunityType,
    geo_phase: String(r.geo_phase) as GeoPhase,
    category_slug: String(r.category_slug || ''),
    evidence_basis: String(r.evidence_basis) as RankedOpportunity['evidence_basis'],
    evidence_points: safeJsonParse<string[]>(r.evidence_points_json, []),
    data_gaps: safeJsonParse<string[]>(r.data_gaps_json, []),
    customer_problem: String(r.customer_problem),
    target_market: String(r.target_market),
    existing_competitors: String(r.existing_competitors),
    potential_revenue_model: String(r.potential_revenue_model),
    required_investment_estimate: String(r.required_investment_estimate),
    operational_difficulty: String(r.operational_difficulty) as RankedOpportunity['operational_difficulty'],
    risks_and_uncertainties: String(r.risks_and_uncertainties),
    first_validation_experiment: String(r.first_validation_experiment),
    confidence_score: Number(r.confidence_score || 50),
    opportunity_score: Number(r.opportunity_score || 50),
    status: String(r.status || 'ranked'),
    created_at: String(r.created_at),
  };
}

function formatBlueprintRow(r: Record<string, unknown>): ImplementationBlueprint {
  return {
    blueprint_id: String(r.blueprint_id),
    opportunity_id: String(r.opportunity_id),
    blueprint_type: String(r.blueprint_type) as ImplementationBlueprint['blueprint_type'],
    business_concept: String(r.business_concept),
    business_plan: safeJsonParse(r.business_plan_json, {
      problem: '',
      targetMarket: '',
      geoPhase: 'arba_minch',
      revenueModel: '',
      estimatedInvestment: '',
      keyRisks: '',
    }),
    website_app_spec: safeJsonParse(r.website_app_spec_json, {
      targetRoute: '/',
      pageTitle: '',
      bilingualHeadlineEn: '',
      bilingualHeadlineAm: '',
      requiredModules: [],
      conversionCta: '',
    }),
    catalog_draft: safeJsonParse(r.catalog_draft_json, {
      title: '',
      titleAm: '',
      categorySlug: 'electronics-gadgets',
      city: 'Arba Minch',
      country: 'Ethiopia',
      suggestedPriceEtb: 0,
      wholesalePriceEtb: 0,
      moq: 1,
      description: '',
      descriptionAm: '',
      note: '',
    }),
    marketing_strategy: safeJsonParse(r.marketing_strategy_json, {
      channels: [],
      telegramDraft: '',
      whatsappDraft: '',
      localOutreachPlan: '',
      publishGuardrail: '',
    }),
    validation_experiment: safeJsonParse(r.validation_experiment_json, {
      hypothesis: '',
      experimentSteps: [],
      budgetEstimate: '',
      durationDays: 7,
      successMetric: '',
    }),
    approval_status: String(r.approval_status) as ImplementationBlueprint['approval_status'],
    approved_by: r.approved_by ? Number(r.approved_by) : null,
    approver_notes: String(r.approver_notes || ''),
    approved_at: r.approved_at ? String(r.approved_at) : null,
    created_product_id: r.created_product_id ? Number(r.created_product_id) : null,
    linked_task_id: String(r.linked_task_id || ''),
    created_at: String(r.created_at),
  };
}

export function getIntelligenceOverview() {
  const latestSnapRow = db
    .prepare('SELECT * FROM intelligence_snapshots ORDER BY id DESC LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  const ext = getExternalResearchStatus();
  const latestSnapshot: IntelligenceSnapshot | null = latestSnapRow
    ? {
        snapshot_id: String(latestSnapRow.snapshot_id),
        geo_focus: String(latestSnapRow.geo_focus) as GeoPhase,
        metrics: safeJsonParse<MarketplaceSnapshotMetrics>(latestSnapRow.metrics_json, {} as MarketplaceSnapshotMetrics),
        data_gaps: safeJsonParse<string[]>(latestSnapRow.data_gaps_json, []),
        external_access_status: String(latestSnapRow.external_access_status) as IntelligenceSnapshot['external_access_status'],
        external_access_note: ext.note,
        created_at: String(latestSnapRow.created_at),
      }
    : null;

  const opportunities = (
    db.prepare('SELECT * FROM intelligence_opportunities ORDER BY id DESC LIMIT 30').all() as Array<
      Record<string, unknown>
    >
  ).map(formatOpportunityRow);

  const blueprints = (
    db.prepare('SELECT * FROM intelligence_blueprints ORDER BY id DESC LIMIT 25').all() as Array<
      Record<string, unknown>
    >
  ).map(formatBlueprintRow);

  const outcomes = db
    .prepare('SELECT * FROM intelligence_outcomes ORDER BY id DESC LIMIT 30')
    .all() as IntelligenceOutcome[];

  return {
    architecture: INTEL_2036_ARCHITECTURE,
    externalResearch: ext,
    latestSnapshot,
    opportunities,
    blueprints,
    outcomes,
  };
}
