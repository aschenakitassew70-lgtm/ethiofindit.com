import crypto from 'node:crypto';
import { db } from './db.ts';
import { getAiControlStatus, runOrchestratedAi } from './aiEngine.ts';
import { assertSafeExternalUrl, fetchExternalProductMetadata } from './connectors.ts';
import {
  getIntelligenceOverview,
  runFirstIntelligenceLoop,
  type GeoPhase,
} from './intelligenceCore.ts';

export type FieAgentId =
  | 'global_research'
  | 'marketplace_intel'
  | 'seller_acquisition'
  | 'buyer_intelligence'
  | 'content_intelligence'
  | 'marketing_intelligence'
  | 'trust_safety'
  | 'business_development'
  | 'analytics_performance';

export type FieAutonomyLevel = 1 | 2 | 3 | 4;

export interface FieAgentMessage {
  id: number;
  message_id: string;
  sender_agent: string;
  recipient_agent: string;
  message_type: string;
  correlation_id: string;
  payload: Record<string, unknown>;
  status: string;
  created_at: string;
}

export interface FieResearchFinding {
  id: number;
  finding_id: string;
  source_type: string;
  source_url: string;
  source_title: string;
  city_focus: string;
  summary: string;
  opportunities: string[];
  confidence: number;
  fetched_at: string;
  created_at: string;
}

export interface FieSellerLead {
  id: number;
  lead_id: string;
  business_name: string;
  category_slug: string;
  city: string;
  country: string;
  public_contact: string;
  source_url: string;
  invitation_draft_en: string;
  invitation_draft_am: string;
  approval_status: 'pending_approval' | 'approved_sent' | 'rejected';
  response_notes: string;
  approved_by: number | null;
  approved_at: string | null;
  created_at: string;
}

export interface FieContentDraft {
  id: number;
  content_id: string;
  content_type: string;
  title: string;
  title_am: string;
  slug: string;
  target_city: string;
  target_category: string;
  body_en: string;
  body_am: string;
  seo_keywords: string;
  approval_status: 'pending_approval' | 'approved_published' | 'rejected';
  approved_by: number | null;
  published_at: string | null;
  created_at: string;
}

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
] as const;

const ADMIN_ROUTING_PHONE = '0900094852';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString().slice(-6)}_${crypto.randomBytes(3).toString('hex')}`;
}

function isGeminiReady(): boolean {
  const k = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(k && k !== 'MY_GEMINI_API_KEY');
}

async function runOptionalAiWithTimeout(prompt: string, systemInstruction: string, timeoutMs = 8000): Promise<string | null> {
  if (!isGeminiReady()) return null;
  try {
    return await Promise.race([
      runOrchestratedAi({
        taskType: 'fie_intelligence',
        prompt,
        systemInstruction,
        responseMimeType: 'application/json',
      }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('FIE AI timeout')), timeoutMs)),
    ]);
  } catch {
    return null;
  }
}

// ============================================================================
// STRUCTURED INTER-AGENT MESSAGE BUS
// ============================================================================

export function sendFieMessage(params: {
  senderAgent: FieAgentId;
  recipientAgent: FieAgentId | 'admin_desk' | 'all';
  messageType: string;
  correlationId?: string;
  payload: Record<string, unknown>;
}): FieAgentMessage {
  const messageId = makeId('msg');
  const corr = params.correlationId || makeId('corr');
  const info = db
    .prepare(
      `INSERT INTO fie_agent_messages (
        message_id, sender_agent, recipient_agent, message_type, correlation_id, payload_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, 'delivered')`
    )
    .run(
      messageId,
      params.senderAgent,
      params.recipientAgent,
      params.messageType,
      corr,
      JSON.stringify(params.payload || {})
    );

  const row = db.prepare('SELECT * FROM fie_agent_messages WHERE id = ?').get(info.lastInsertRowid) as any;
  return formatMessageRow(row);
}

function formatMessageRow(r: any): FieAgentMessage {
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(r.payload_json || '{}');
  } catch {
    payload = {};
  }
  return {
    id: r.id,
    message_id: r.message_id,
    sender_agent: r.sender_agent,
    recipient_agent: r.recipient_agent,
    message_type: r.message_type,
    correlation_id: r.correlation_id || '',
    payload,
    status: r.status,
    created_at: r.created_at,
  };
}

export function getFieMessages(limit = 40): FieAgentMessage[] {
  const rows = db.prepare('SELECT * FROM fie_agent_messages ORDER BY id DESC LIMIT ?').all(limit) as any[];
  return rows.map(formatMessageRow);
}

// ============================================================================
// SAFE ROBOTS.TXT-RESPECTFUL PUBLIC WEB RESEARCH HELPER
// ============================================================================

async function checkRobotsAllowed(origin: string, targetPath: string): Promise<{ allowed: boolean; note: string }> {
  try {
    const robotsUrl = `${origin}/robots.txt`;
    await assertSafeExternalUrl(robotsUrl);
    const res = await fetch(robotsUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(3500),
      headers: {
        'User-Agent': 'FinditEthioResearchBot/1.0 (+https://findit-ethio.ai.studio)',
      },
    });
    if (!res.ok) {
      return { allowed: true, note: `robots.txt returned HTTP ${res.status}; proceeding with single-page public fetch.` };
    }
    const text = (await res.text()).slice(0, 64_000);
    const lines = text.split(/\r?\n/);
    let appliesToUs = false;
    for (const rawLine of lines) {
      const line = rawLine.split('#')[0].trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const ua = line.slice('user-agent:'.length).trim().toLowerCase();
        appliesToUs = ua === '*' || ua.includes('findit');
      } else if (appliesToUs && lower.startsWith('disallow:')) {
        const rule = line.slice('disallow:'.length).trim();
        if (rule === '/' || (rule && targetPath.startsWith(rule))) {
          return {
            allowed: false,
            note: `Blocked respectfully by target site robots.txt rule ("Disallow: ${rule}").`,
          };
        }
      }
    }
    return { allowed: true, note: 'robots.txt permits public page inspection.' };
  } catch {
    return { allowed: true, note: 'robots.txt unavailable or timed out; single public page metadata check only.' };
  }
}

export async function researchPublicWebsite(rawUrl: string): Promise<{
  url: string;
  robotsAllowed: boolean;
  robotsNote: string;
  title: string;
  description: string;
  price: number | null;
  currency: string;
  sellerName: string;
  fetchStatus: string;
  fetchNote: string;
}> {
  const safeUrl = await assertSafeExternalUrl(rawUrl);
  const robots = await checkRobotsAllowed(safeUrl.origin, safeUrl.pathname || '/');
  if (!robots.allowed) {
    return {
      url: safeUrl.toString(),
      robotsAllowed: false,
      robotsNote: robots.note,
      title: '',
      description: '',
      price: null,
      currency: 'USD',
      sellerName: '',
      fetchStatus: 'robots_disallowed',
      fetchNote: robots.note,
    };
  }

  const meta = await fetchExternalProductMetadata(safeUrl.toString());
  return {
    url: meta.finalUrl || safeUrl.toString(),
    robotsAllowed: true,
    robotsNote: robots.note,
    title: meta.title,
    description: meta.description,
    price: meta.price,
    currency: meta.currency,
    sellerName: meta.sellerName,
    fetchStatus: meta.fetchStatus,
    fetchNote: meta.fetchNote,
  };
}

// ============================================================================
// AGENT A: GLOBAL RESEARCH AGENT (Level 1 — Research & Analyze)
// ============================================================================

export async function runGlobalResearchAgent(input: {
  url?: string;
  query?: string;
  cityFocus?: string;
  correlationId?: string;
} = {}) {
  const cityFocus = (input.cityFocus || 'Arba Minch & Ethiopia').trim();
  const correlationId = input.correlationId || makeId('corr');
  const findingId = makeId('res');

  let sourceType = 'internal_telemetry_and_gaps';
  let sourceUrl = '';
  let sourceTitle = `Ethiopian Market Supply & Demand Scan (${cityFocus})`;
  let externalData: Awaited<ReturnType<typeof researchPublicWebsite>> | null = null;

  if (input.url && input.url.trim()) {
    // Throws synchronously/rejects on SSRF or private/local IP!
    externalData = await researchPublicWebsite(input.url.trim());
    sourceType = externalData.robotsAllowed ? 'public_web_url' : 'robots_restricted_url';
    sourceUrl = externalData.url;
    sourceTitle = externalData.title || `Public URL Inspection: ${new URL(externalData.url).hostname}`;
  }

  const undersuppliedCats = db
    .prepare(
      `SELECT c.slug, c.name_en, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
       GROUP BY c.slug, c.name_en
       ORDER BY product_count ASC
       LIMIT 5`
    )
    .all() as Array<{ slug: string; name_en: string; product_count: number }>;

  const topSearches = db
    .prepare(
      `SELECT query_text, COUNT(*) as c
       FROM user_events
       WHERE event_type = 'search' AND TRIM(query_text) != ''
       GROUP BY query_text
       ORDER BY c DESC
       LIMIT 6`
    )
    .all() as Array<{ query_text: string; c: number }>;

  const openAlerts = db
    .prepare("SELECT product_sku, category_slug, notes, max_budget_etb FROM buyer_alerts WHERE status = 'new' ORDER BY id DESC LIMIT 5")
    .all() as Array<{ product_sku: string; category_slug: string; notes: string; max_budget_etb: number | null }>;

  const opportunities: string[] = [];
  if (externalData) {
    if (!externalData.robotsAllowed) {
      opportunities.push(`Respected robots.txt on ${externalData.url} (${externalData.robotsNote}).`);
    } else if (externalData.title) {
      opportunities.push(
        `Analyzed public listing "${externalData.title}" (${externalData.price ? `${externalData.price} ${externalData.currency}` : 'Price unparsed'}) for Ethiopian import/local parity.`
      );
    }
  }
  for (const cat of undersuppliedCats.slice(0, 3)) {
    opportunities.push(`Low catalog depth in "${cat.name_en}" (${cat.product_count} active listing(s)) — strong B2B/retail recruitment target.`);
  }
  if (openAlerts.length > 0) {
    opportunities.push(`${openAlerts.length} active buyer alert request(s) waiting for inventory matching.`);
  }
  if (topSearches.length > 0) {
    opportunities.push(`Top buyer search demand: ${topSearches.slice(0, 3).map((s) => `"${s.query_text}" (${s.c})`).join(', ')}.`);
  }

  let summary = externalData
    ? `Public web inspection for ${externalData.url} (${externalData.fetchStatus}): ${externalData.title || externalData.fetchNote}. Combined with internal Ethiopian catalog telemetry across ${undersuppliedCats.length} undersupplied categories.`
    : `Scanned live catalog across ${undersuppliedCats.length} low-supply categories, ${topSearches.length} search clusters, and ${openAlerts.length} active buyer alerts for ${cityFocus}.`;

  // Optional Gemini synthesis (bounded 8s timeout, safe fallback)
  if (input.query?.trim() || externalData?.title) {
    const aiRaw = await runOptionalAiWithTimeout(
      `Research topic: ${input.query || externalData?.title || cityFocus}
City focus: ${cityFocus}
External metadata: ${JSON.stringify(externalData)}
Undersupplied categories: ${JSON.stringify(undersuppliedCats)}
Return JSON: {"summary": string, "opportunities": string[]}`,
      'You are FINDIT ETHIO Global Research Agent. Summarize factual findings only. Never fabricate external URLs or metrics.'
    );
    if (aiRaw) {
      try {
        const parsed = JSON.parse(aiRaw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()) as {
          summary?: string;
          opportunities?: string[];
        };
        if (parsed.summary) summary = parsed.summary;
        if (Array.isArray(parsed.opportunities) && parsed.opportunities.length > 0) {
          opportunities.push(...parsed.opportunities.slice(0, 3));
        }
      } catch {
        // retain deterministic summary
      }
    }
  }

  const dedupedOpps = Array.from(new Set(opportunities)).slice(0, 6);
  const confidence = externalData?.fetchStatus === 'ok' ? 84 : 74;

  db.prepare(
    `INSERT INTO fie_research_findings (
      finding_id, source_type, source_url, source_title, city_focus, summary, opportunities_json, confidence
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    findingId,
    sourceType,
    sourceUrl,
    sourceTitle.slice(0, 200),
    cityFocus,
    summary,
    JSON.stringify(dedupedOpps),
    confidence
  );

  sendFieMessage({
    senderAgent: 'global_research',
    recipientAgent: 'marketplace_intel',
    messageType: 'RESEARCH_FINDING_READY',
    correlationId,
    payload: {
      findingId,
      cityFocus,
      undersuppliedSlugs: undersuppliedCats.map((c) => c.slug),
      sourceUrl,
    },
  });

  return {
    findingId,
    sourceType,
    sourceUrl,
    sourceTitle,
    cityFocus,
    summary,
    opportunities: dedupedOpps,
    confidence,
    externalData,
    correlationId,
  };
}

// ============================================================================
// AGENT B: MARKETPLACE INTELLIGENCE AGENT (Level 2 — Recommendations & Drafts)
// ============================================================================

export async function runMarketplaceIntelAgent(input: { correlationId?: string } = {}) {
  const correlationId = input.correlationId || makeId('corr');

  const products = db
    .prepare(
      `SELECT id, sku, title, title_am, category_slug, price_etb, city, image_url, specs_json
       FROM products
       WHERE approval_status = 'approved'`
    )
    .all() as Array<{
    id: number;
    sku: string;
    title: string;
    title_am: string;
    category_slug: string;
    price_etb: number;
    city: string;
    image_url: string;
    specs_json: string;
  }>;

  // 1. Category medians (excluding intentional 0 ETB Call-for-Price)
  const pricesByCat = new Map<string, number[]>();
  for (const p of products) {
    if (p.price_etb > 0) {
      const arr = pricesByCat.get(p.category_slug) || [];
      arr.push(p.price_etb);
      pricesByCat.set(p.category_slug, arr);
    }
  }
  const catMedians = new Map<string, number>();
  for (const [slug, arr] of pricesByCat.entries()) {
    const sorted = [...arr].sort((a, b) => a - b);
    catMedians.set(slug, sorted[Math.floor(sorted.length / 2)]);
  }

  const priceAnomalies: Array<{ id: number; sku: string; title: string; price_etb: number; median_etb: number; reason: string }> = [];
  for (const p of products) {
    if (p.price_etb <= 0) continue; // Call for Price is intentional
    const median = catMedians.get(p.category_slug);
    if (!median || median <= 0) continue;
    if (p.price_etb < median * 0.15) {
      priceAnomalies.push({
        id: p.id,
        sku: p.sku,
        title: p.title,
        price_etb: p.price_etb,
        median_etb: median,
        reason: `Price (${p.price_etb} ETB) is <15% of category median (${median} ETB)`,
      });
    } else if (p.price_etb > median * 12) {
      priceAnomalies.push({
        id: p.id,
        sku: p.sku,
        title: p.title,
        price_etb: p.price_etb,
        median_etb: median,
        reason: `Price (${p.price_etb} ETB) is >12x category median (${median} ETB)`,
      });
    }
  }

  // 2. Near-duplicate title scan within same category
  const duplicates: Array<{ idA: number; idB: number; titleA: string; titleB: string; similarity: number }> = [];
  const tokenSets = products.map((p) => ({
    ...p,
    tokens: new Set(
      p.title
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2)
    ),
  }));

  for (let i = 0; i < tokenSets.length; i++) {
    for (let j = i + 1; j < tokenSets.length; j++) {
      const a = tokenSets[i];
      const b = tokenSets[j];
      if (a.category_slug !== b.category_slug || a.tokens.size === 0 || b.tokens.size === 0) continue;
      let overlap = 0;
      for (const tok of a.tokens) {
        if (b.tokens.has(tok)) overlap++;
      }
      const union = a.tokens.size + b.tokens.size - overlap;
      const jaccard = union > 0 ? overlap / union : 0;
      if (jaccard >= 0.78) {
        duplicates.push({
          idA: a.id,
          idB: b.id,
          titleA: a.title,
          titleB: b.title,
          similarity: Number(jaccard.toFixed(2)),
        });
      }
    }
  }

  // 3. Underserved cities & categories
  const cityCounts = new Map<string, number>();
  for (const c of ETHIOPIAN_CITIES) cityCounts.set(c, 0);
  for (const p of products) {
    const matchedCity = ETHIOPIAN_CITIES.find((c) => p.city.toLowerCase().includes(c.toLowerCase()));
    if (matchedCity) {
      cityCounts.set(matchedCity, (cityCounts.get(matchedCity) || 0) + 1);
    }
  }
  const underservedCities = Array.from(cityCounts.entries())
    .map(([city, count]) => ({ city, productCount: count }))
    .sort((a, b) => a.productCount - b.productCount);

  const emptyOrLowCategories = db
    .prepare(
      `SELECT c.slug, c.name_en, COUNT(p.id) as count
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
       GROUP BY c.slug, c.name_en
       HAVING count <= 2
       ORDER BY count ASC`
    )
    .all() as Array<{ slug: string; name_en: string; count: number }>;

  const missingAmharicCount = products.filter((p) => !p.title_am || !p.title_am.trim()).length;
  const missingSpecsCount = products.filter((p) => !p.specs_json || p.specs_json === '[]').length;

  if (priceAnomalies.length > 0 || duplicates.length > 0) {
    sendFieMessage({
      senderAgent: 'marketplace_intel',
      recipientAgent: 'trust_safety',
      messageType: 'ANOMALY_SCAN_ALERT',
      correlationId,
      payload: {
        priceAnomalyIds: priceAnomalies.slice(0, 5).map((a) => a.id),
        duplicatePairsCount: duplicates.length,
      },
    });
  }

  sendFieMessage({
    senderAgent: 'marketplace_intel',
    recipientAgent: 'content_intelligence',
    messageType: 'TOPIC_GAP_RECOMMENDATION',
    correlationId,
    payload: {
      topUnderservedCity: underservedCities[0]?.city || 'Arba Minch',
      lowCategories: emptyOrLowCategories.slice(0, 3).map((c) => c.slug),
    },
  });

  return {
    scannedProducts: products.length,
    priceAnomaliesCount: priceAnomalies.length,
    priceAnomalies: priceAnomalies.slice(0, 10),
    nearDuplicatesCount: duplicates.length,
    nearDuplicates: duplicates.slice(0, 8),
    underservedCities,
    emptyOrLowCategories,
    bilingualCompleteness: {
      missingAmharicTitles: missingAmharicCount,
      missingStructuredSpecs: missingSpecsCount,
    },
    correlationId,
  };
}

// ============================================================================
// AGENT C: SELLER ACQUISITION AGENT (Level 4 — Strictly Held for Human Approval)
// ============================================================================

export async function runSellerAcquisitionAgent(input: {
  businessName?: string;
  categorySlug?: string;
  city?: string;
  publicContact?: string;
  sourceUrl?: string;
  correlationId?: string;
} = {}) {
  const correlationId = input.correlationId || makeId('corr');
  const city = (input.city || 'Arba Minch').trim();
  const categorySlug = (input.categorySlug || 'solar-energy-power').trim();

  let businessName = (input.businessName || '').trim();
  let publicContact = (input.publicContact || '').trim();
  let sourceUrl = (input.sourceUrl || '').trim();

  if (!businessName) {
    // Derive an uncontacted lead target from actual low-supply category gaps or RFQs
    const gapCat = db
      .prepare(
        `SELECT c.slug, c.name_en, COUNT(p.id) as c
         FROM categories c
         LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
         GROUP BY c.slug, c.name_en
         ORDER BY c ASC LIMIT 1`
      )
      .get() as { slug: string; name_en: string; c: number } | undefined;

    const targetCatName = gapCat?.name_en || 'Solar & Industrial Trade';
    businessName = `${city} ${targetCatName} Supplier Prospect`;
    publicContact = 'Pending public directory verification';
  }

  const leadId = makeId('lead');
  const invitationDraftEn = `Hello ${businessName} team, FINDIT ETHIO is expanding verified ${categorySlug.replace(/-/g, ' ')} listings in ${city}. Join with 0 ETB setup fee and pay only 8% commission on completed orders. Contact Admin Desk: ${ADMIN_ROUTING_PHONE}.`;
  const invitationDraftAm = `ሰላም ${businessName}፣ በFINDIT ETHIO የገበያ መድረክ ላይ በ${city} ከተማ የ${categorySlug.replace(/-/g, ' ')} ምርቶችዎን ያለምንም የመመዝገቢያ ክፍያ (0 ብር) ማስተዋወቅ ይችላሉ። ለበለጠ መረጃ በ${ADMIN_ROUTING_PHONE} ይደውሉ።`;

  db.prepare(
    `INSERT INTO fie_seller_leads (
      lead_id, business_name, category_slug, city, country, public_contact, source_url,
      invitation_draft_en, invitation_draft_am, approval_status
    ) VALUES (?, ?, ?, ?, 'Ethiopia', ?, ?, ?, ?, 'pending_approval')`
  ).run(
    leadId,
    businessName,
    categorySlug,
    city,
    publicContact,
    sourceUrl,
    invitationDraftEn,
    invitationDraftAm
  );

  sendFieMessage({
    senderAgent: 'seller_acquisition',
    recipientAgent: 'admin_desk',
    messageType: 'OUTREACH_APPROVAL_REQUIRED',
    correlationId,
    payload: {
      leadId,
      businessName,
      city,
      autonomyLevel: 4,
      note: 'Held in pending_approval; zero external message sent without Admin approval.',
    },
  });

  return {
    leadId,
    businessName,
    categorySlug,
    city,
    approvalStatus: 'pending_approval',
    invitationDraftEn,
    invitationDraftAm,
    guardrail: 'Level 4 Autonomy: Outbound seller invitation strictly held for human administrator approval.',
    correlationId,
  };
}

// ============================================================================
// AGENT D: BUYER INTELLIGENCE AGENT (Level 1 — Shopping Queries & Logistics)
// ============================================================================

export async function runBuyerIntelligenceAgent(input: {
  query?: string;
  language?: 'en' | 'am';
  city?: string;
  maxBudgetEtb?: number;
} = {}) {
  const cleanQuery = (input.query || '').trim();
  const lang = input.language === 'am' ? 'am' : 'en';
  const city = (input.city || 'Addis Ababa').trim();

  const approved = db
    .prepare(
      `SELECT id, sku, title, title_am, category_slug, price_etb, wholesale_price_etb, moq,
              stock, city, origin_type, is_digital, description, image_url
       FROM products
       WHERE approval_status = 'approved'
       ORDER BY is_featured DESC, views DESC`
    )
    .all() as Array<{
    id: number;
    sku: string;
    title: string;
    title_am: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    stock: number;
    city: string;
    origin_type: string;
    is_digital: number;
    description: string;
    image_url: string;
  }>;

  const isAddis = city.toLowerCase().includes('addis');
  const deliveryEstimate = isAddis
    ? {
        city,
        feeEtb: 150,
        eta: '2-4 hours (Addis Ababa Express Courier)',
        etaAm: '2-4 ሰዓት (አዲስ አበባ ፈጣን መልዕክተኛ)',
      }
    : {
        city,
        feeEtb: 350,
        eta: '24-48 hours (Regional Bus Cargo Dispatch)',
        etaAm: '24-48 ሰዓት (ወደ ክልል ከተሞች በባስ ካርጎ)',
      };

  const tokens = cleanQuery
    .toLowerCase()
    .split(/[\s,./-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const scored = approved.map((p) => {
    const hay = `${p.title} ${p.title_am || ''} ${p.category_slug} ${p.city} ${p.description} ${p.sku}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
    }
    if (p.city.toLowerCase().includes(city.toLowerCase())) score += 1;
    if (input.maxBudgetEtb && p.price_etb > 0 && p.price_etb <= input.maxBudgetEtb) score += 1;
    return { product: p, score };
  });

  const exactMatches = scored
    .filter((s) => (tokens.length === 0 ? true : s.score >= 2))
    .sort((a, b) => b.score - a.score || a.product.price_etb - b.product.price_etb)
    .slice(0, 5)
    .map((s) => s.product);

  const alternatives =
    exactMatches.length === 0
      ? approved.slice(0, 4)
      : approved
          .filter((p) => p.category_slug === exactMatches[0].category_slug && !exactMatches.some((m) => m.id === p.id))
          .slice(0, 3);

  const reply =
    exactMatches.length > 0
      ? lang === 'am'
        ? `ለ"${cleanQuery || 'ሁሉም ምርቶች'}" ${exactMatches.length} ተዛማጅ ምርቶች ተገኝተዋል። ወደ ${city} ማድረሻ፦ ${deliveryEstimate.etaAm}።`
        : `Found ${exactMatches.length} matching live catalog option(s)${cleanQuery ? ` for "${cleanQuery}"` : ''}. Delivery to ${city}: ${deliveryEstimate.eta} (${deliveryEstimate.feeEtb} ETB courier estimate).`
      : lang === 'am'
        ? `"${cleanQuery}" በቀጥታ አልተገኘም፤ ነገር ግን ${alternatives.length} ተመራጭ አማራጮችን አቅርበናል።`
        : `No exact match for "${cleanQuery}" right now. Showing ${alternatives.length} closest catalog alternatives, or submit a Buyer Alert ("Notify Me") for sourcing via ${ADMIN_ROUTING_PHONE}.`;

  return {
    query: cleanQuery,
    language: lang,
    deliveryEstimate,
    matches: exactMatches.map((m) => ({
      id: m.id,
      sku: m.sku,
      title: m.title,
      titleAm: m.title_am,
      priceEtb: m.price_etb,
      wholesalePriceEtb: m.wholesale_price_etb,
      moq: m.moq,
      city: m.city,
      isDigital: Boolean(m.is_digital),
    })),
    alternatives: alternatives.map((a) => ({
      id: a.id,
      sku: a.sku,
      title: a.title,
      priceEtb: a.price_etb,
      city: a.city,
    })),
    reply,
  };
}

// ============================================================================
// AGENT E: CONTENT INTELLIGENCE AGENT (Level 2 Draft -> Level 4 Publish Gate)
// ============================================================================

export async function runContentIntelligenceAgent(input: {
  topic?: string;
  contentType?: 'seo_guide' | 'business_spotlight' | 'category_guide';
  targetCity?: string;
  targetCategory?: string;
  correlationId?: string;
} = {}) {
  const correlationId = input.correlationId || makeId('corr');
  const contentType = input.contentType || 'seo_guide';
  const targetCity = (input.targetCity || 'Arba Minch').trim();
  const targetCategory = (input.targetCategory || 'vehicles').trim();

  const catRow = db
    .prepare('SELECT slug, name_en, name_am FROM categories WHERE slug = ?')
    .get(targetCategory) as { slug: string; name_en: string; name_am: string } | undefined;
  const catNameEn = catRow?.name_en || 'Ethiopian Trade & Equipment';
  const catNameAm = catRow?.name_am || 'የኢትዮጵያ ንግድ እና መሣሪያዎች';

  const topItem = db
    .prepare("SELECT sku, title, price_etb FROM products WHERE approval_status = 'approved' ORDER BY views DESC LIMIT 1")
    .get() as { sku: string; title: string; price_etb: number } | undefined;

  const title =
    input.topic?.trim() ||
    `${catNameEn} Buyer & Wholesale Guide in ${targetCity}, Ethiopia`;
  const titleAm = `${targetCity} እና ኢትዮጵያ የ${catNameAm} መግዣ እና ጅምላ መመሪያ`;

  let bodyEn = `Looking for verified ${catNameEn.toLowerCase()} in ${targetCity} or Addis Ababa? FINDIT ETHIO connects everyday buyers and B2B procurement teams with inspected local sellers and wholesale suppliers.

Key Buyer Checklist:
- Compare retail ETB pricing against bulk MOQ wholesale quotes.
- Choose Addis Ababa 2-4 hour express delivery or 24-48 hour regional bus cargo to ${targetCity}, Hawassa, Bahir Dar, and Adama.
- Pay securely via Telebirr (${ADMIN_ROUTING_PHONE}), CBE, or Cash on Delivery after inspection.${topItem ? `\n\nFeatured Highlight: ${topItem.title} (${topItem.price_etb > 0 ? `${Math.round(topItem.price_etb).toLocaleString()} ETB` : 'Call for Price'}) — /?item=${topItem.sku}` : ''}`;

  let bodyAm = `በ${targetCity} እና በአዲስ አበባ ጥራቱ የተረጋገጠ ${catNameAm} ይፈልጋሉ? FINDIT ETHIO ገዢዎችን እና ነጋዴዎችን ከታመኑ አቅራቢዎች ጋር በቀጥታ ያገናኛል።

ዋና ዋና ነጥቦች፦
- የችርቻሮ እና የጅምላ (MOQ) ዋጋዎችን በግልጽ ያወዳድሩ።
- በአዲስ አበባ ከ2-4 ሰዓት፣ ወደ ${targetCity} እና ክልል ከተሞች በ24-48 ሰዓት ፈጣን ማድረሻ ያግኙ።
- በቴሌብር (${ADMIN_ROUTING_PHONE})፣ በንግድ ባንክ ወይም እቃው ሲደርስ በጥሬ ገንዘብ (COD) ይክፈሉ።`;

  const aiRaw = await runOptionalAiWithTimeout(
    `Write a concise, original bilingual SEO marketplace guide for FINDIT ETHIO.
Title: ${title}
City: ${targetCity}
Category: ${catNameEn}
Admin routing phone: ${ADMIN_ROUTING_PHONE}
Return JSON: {"bodyEn": string, "bodyAm": string, "seoKeywords": string}`,
    'You are FINDIT ETHIO Content Intelligence Agent. Output accurate Ethiopian commerce guidance in English and Amharic. Never fabricate prices or links.'
  );

  let seoKeywords = `${catNameEn}, ${targetCity}, Ethiopia marketplace, FINDIT ETHIO, ${targetCategory}, wholesale Ethiopia`;
  if (aiRaw) {
    try {
      const parsed = JSON.parse(aiRaw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()) as {
        bodyEn?: string;
        bodyAm?: string;
        seoKeywords?: string;
      };
      if (parsed.bodyEn) bodyEn = parsed.bodyEn;
      if (parsed.bodyAm) bodyAm = parsed.bodyAm;
      if (parsed.seoKeywords) seoKeywords = parsed.seoKeywords;
    } catch {
      // keep fallback copy
    }
  }

  const contentId = makeId('cnt');
  const slugBase = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const slug = `${slugBase || 'findit-guide'}-${Date.now().toString().slice(-5)}`;

  db.prepare(
    `INSERT INTO fie_content_drafts (
      content_id, content_type, title, title_am, slug, target_city, target_category,
      body_en, body_am, seo_keywords, approval_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval')`
  ).run(
    contentId,
    contentType,
    title,
    titleAm,
    slug,
    targetCity,
    targetCategory,
    bodyEn,
    bodyAm,
    seoKeywords
  );

  sendFieMessage({
    senderAgent: 'content_intelligence',
    recipientAgent: 'admin_desk',
    messageType: 'CONTENT_PUBLISH_APPROVAL_REQUIRED',
    correlationId,
    payload: {
      contentId,
      slug,
      title,
      approvalStatus: 'pending_approval',
    },
  });

  return {
    contentId,
    slug,
    contentType,
    title,
    titleAm,
    targetCity,
    targetCategory,
    approvalStatus: 'pending_approval',
    guardrail: 'Level 4 Autonomy: Draft saved privately in fie_content_drafts; requires human approval before public release.',
    correlationId,
  };
}

// ============================================================================
// AGENT F: MARKETING INTELLIGENCE AGENT (Level 4 — Campaign Approval Gate)
// ============================================================================

export async function runMarketingIntelligenceAgent(input: { productId?: number | string; correlationId?: string } = {}) {
  const correlationId = input.correlationId || makeId('corr');
  const prod = (
    input.productId
      ? db
          .prepare('SELECT id, sku, title, title_am, price_etb, city, category_slug FROM products WHERE id = ? OR UPPER(sku) = UPPER(?)')
          .get(Number(input.productId) || -1, String(input.productId))
      : db
          .prepare("SELECT id, sku, title, title_am, price_etb, city, category_slug FROM products WHERE approval_status = 'approved' ORDER BY is_featured DESC, views DESC LIMIT 1")
          .get()
  ) as { id: number; sku: string; title: string; title_am: string; price_etb: number; city: string; category_slug: string } | undefined;

  const alertsNew = (db.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status = 'new'").get() as { c: number }).c;
  const leadsPending = (db.prepare("SELECT COUNT(*) as c FROM fie_seller_leads WHERE approval_status = 'pending_approval'").get() as { c: number }).c;

  const target = prod || {
    id: 101,
    sku: '101',
    title: 'FINDIT ETHIO Marketplace Showcase',
    title_am: 'የFINDIT ETHIO ገበያ ምርጥ ምርጫ',
    price_etb: 0,
    city: 'Addis Ababa',
    category_slug: 'electronics-gadgets',
  };

  const itemParam = encodeURIComponent(String(target.sku || target.id));
  const link = `https://findit-ethio.ai.studio/?item=${itemParam}`;
  const priceText = target.price_etb > 0 ? `${Math.round(target.price_etb).toLocaleString()} ETB` : 'Call for Price (ዋጋ ለማወቅ ይደውሉ)';

  const telegramDraft = `🔥 ${target.title_am || target.title}\n💰 ${priceText} | 📍 ${target.city}\n🔗 ${link}\n📞 WhatsApp / Telegram: ${ADMIN_ROUTING_PHONE}`;
  const whatsappStatus = `✨ ${target.title} — ${priceText} (${target.city}). Order via ${ADMIN_ROUTING_PHONE}: ${link}`;

  sendFieMessage({
    senderAgent: 'marketing_intelligence',
    recipientAgent: 'admin_desk',
    messageType: 'CAMPAIGN_APPROVAL_REQUIRED',
    correlationId,
    payload: {
      targetSku: target.sku,
      activeBuyerAlerts: alertsNew,
      pendingSellerLeads: leadsPending,
      note: 'External Telegram/Facebook/WhatsApp broadcast requires Level 4 Admin approval.',
    },
  });

  return {
    targetProduct: { id: target.id, sku: target.sku, title: target.title, priceEtb: target.price_etb },
    performanceSignals: {
      newBuyerAlerts: alertsNew,
      pendingSellerOutreachLeads: leadsPending,
    },
    recommendedAudience: `${target.city} retail buyers & Ethiopian regional wholesale resellers`,
    telegramDraft,
    whatsappStatus,
    seoLink: link,
    requiresHumanApproval: true,
    correlationId,
  };
}

// ============================================================================
// AGENT G: TRUST & SAFETY AGENT (Level 3 — Reversible Internal Operations)
// ============================================================================

export async function runFieTrustSafetyAgent(input: { correlationId?: string } = {}) {
  const correlationId = input.correlationId || makeId('corr');
  const products = db
    .prepare("SELECT id, sku, title, category_slug, price_etb, seller_id, seller_name FROM products WHERE approval_status = 'approved'")
    .all() as Array<{
    id: number;
    sku: string;
    title: string;
    category_slug: string;
    price_etb: number;
    seller_id: number | null;
    seller_name: string;
  }>;

  const openDisputes = db
    .prepare("SELECT id, type as target_type, target_id, reason, status FROM disputes_reports WHERE status IN ('open', 'investigating')")
    .all() as Array<{ id: number; target_type: string; target_id: number; reason: string; status: string }>;

  const seenTitles = new Map<string, number>();
  const createdFlags: Array<{ targetType: string; targetId: number; riskScore: number; reasons: string[] }> = [];

  for (const p of products) {
    const reasons: string[] = [];
    let riskScore = 0;

    if (p.price_etb > 0 && p.price_etb < 100) {
      reasons.push(`Suspiciously low non-zero price (${p.price_etb} ETB)`);
      riskScore += 55;
    }

    const normTitle = p.title.toLowerCase().replace(/\s+/g, ' ').trim();
    if (seenTitles.has(normTitle)) {
      reasons.push(`Duplicate listing title matching product #${seenTitles.get(normTitle)}`);
      riskScore += 45;
    } else {
      seenTitles.set(normTitle, p.id);
    }

    if (/official\s+findit|findit\s+admin/i.test(p.seller_name) && p.seller_id && p.seller_id > 1) {
      reasons.push('Potential platform impersonation signal in seller name');
      riskScore += 75;
    }

    if (reasons.length > 0) {
      const existingPending = db
        .prepare("SELECT id FROM ai_trust_reviews WHERE target_type = 'product' AND target_id = ? AND status = 'pending'")
        .get(p.id);
      if (!existingPending) {
        db.prepare(
          `INSERT INTO ai_trust_reviews (target_type, target_id, risk_score, risk_reasons_json, status)
           VALUES ('product', ?, ?, ?, 'pending')`
        ).run(p.id, Math.min(100, riskScore), JSON.stringify(reasons));
      }
      createdFlags.push({ targetType: 'product', targetId: p.id, riskScore: Math.min(100, riskScore), reasons });
    }
  }

  for (const d of openDisputes) {
    const existingPending = db
      .prepare("SELECT id FROM ai_trust_reviews WHERE target_type = 'dispute' AND target_id = ? AND status = 'pending'")
      .get(d.id);
    if (!existingPending) {
      db.prepare(
        `INSERT INTO ai_trust_reviews (target_type, target_id, risk_score, risk_reasons_json, status)
         VALUES ('dispute', ?, 75, ?, 'pending')`
      ).run(d.id, JSON.stringify([`Open dispute (${d.status}): ${d.reason}`]));
    }
    createdFlags.push({
      targetType: 'dispute',
      targetId: d.id,
      riskScore: 75,
      reasons: [`Open dispute: ${d.reason}`],
    });
  }

  const highRiskCount = createdFlags.filter((f) => f.riskScore >= 70).length;
  if (highRiskCount > 0) {
    sendFieMessage({
      senderAgent: 'trust_safety',
      recipientAgent: 'admin_desk',
      messageType: 'HIGH_RISK_ESCALATION',
      correlationId,
      payload: {
        highRiskCount,
        flaggedTargets: createdFlags.filter((f) => f.riskScore >= 70),
        policy: 'Reversible pending flags logged; no account banned automatically.',
      },
    });
  }

  return {
    scannedProducts: products.length,
    openDisputesAudited: openDisputes.length,
    flaggedCount: createdFlags.length,
    highRiskEscalations: highRiskCount,
    flaggedItems: createdFlags,
    guardrail: 'Level 3 Autonomy: Writes reversible pending flags only. Suspensions/bans strictly require human admin decision.',
    correlationId,
  };
}

// ============================================================================
// AGENT H: BUSINESS DEVELOPMENT AGENT (Level 3 — Integrates 2036 Intelligence Core)
// ============================================================================

export async function runBusinessDevelopmentAgent(input: {
  geoFocus?: GeoPhase;
  useAiSynthesis?: boolean;
  correlationId?: string;
} = {}) {
  const correlationId = input.correlationId || makeId('corr');
  const geoFocus: GeoPhase = input.geoFocus || 'arba_minch';

  const loopResult = await runFirstIntelligenceLoop({
    geoFocus,
    useAiSynthesis: Boolean(input.useAiSynthesis),
  });

  const ordersStats = db
    .prepare('SELECT COUNT(*) as total_orders, COALESCE(SUM(total_etb), 0) as gmv_etb FROM orders')
    .get() as { total_orders: number; gmv_etb: number };
  const commissionsTotal = (
    db.prepare('SELECT COALESCE(SUM(amount_etb), 0) as s FROM revenue_ledger').get() as { s: number }
  ).s;

  sendFieMessage({
    senderAgent: 'business_development',
    recipientAgent: 'analytics_performance',
    messageType: 'STRATEGIC_SNAPSHOT_RECORDED',
    correlationId,
    payload: {
      snapshotId: loopResult.snapshot.snapshot_id,
      geoFocus,
      opportunitiesCount: loopResult.opportunities.length,
      topOpportunity: loopResult.opportunities[0]?.title || '',
    },
  });

  return {
    snapshotId: loopResult.snapshot.snapshot_id,
    geoFocus,
    topOpportunities: loopResult.opportunities.slice(0, 4).map((o) => ({
      opportunityId: o.opportunity_id,
      title: o.title,
      opportunityScore: o.opportunity_score,
      revenueModel: o.potential_revenue_model,
    })),
    expansionRoadmap: ['Arba Minch (Phase 1)', 'Ethiopia Regional Hubs (Phase 2)', 'East Africa Cross-Border (Phase 3)', 'Global Commerce Mesh (Phase 4)'],
    verifiedFinancialBaseline: {
      totalOrders: Number(ordersStats.total_orders || 0),
      grossMarketplaceVolumeEtb: Math.round(ordersStats.gmv_etb || 0),
      recordedRevenueLedgerEtb: Math.round(commissionsTotal || 0),
    },
    correlationId,
  };
}

// ============================================================================
// AGENT I: ANALYTICS & PERFORMANCE AGENT (Level 1 — Honest Live Telemetry)
// ============================================================================

export async function runAnalyticsPerformanceAgent(_input: { correlationId?: string } = {}) {
  const aiStatus = getAiControlStatus();

  const listingStats = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END) as approved,
        SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) as pending
       FROM products`
    )
    .get() as { total: number; approved: number; pending: number };

  const orderStats = db
    .prepare('SELECT COUNT(*) as count, COALESCE(SUM(total_etb), 0) as volume FROM orders')
    .get() as { count: number; volume: number };

  const eventStats = db
    .prepare(
      `SELECT
        SUM(CASE WHEN event_type = 'search' THEN 1 ELSE 0 END) as searches,
        SUM(CASE WHEN event_type = 'view' THEN 1 ELSE 0 END) as views
       FROM user_events`
    )
    .get() as { searches: number; views: number };

  const failedTasksCount = (
    db.prepare("SELECT COUNT(*) as c FROM ai_agent_tasks WHERE status = 'FAILED'").get() as { c: number }
  ).c;

  const pendingPayouts = db
    .prepare("SELECT COUNT(*) as c, COALESCE(SUM(amount_etb), 0) as s FROM payout_requests WHERE status = 'pending'")
    .get() as { c: number; s: number };

  const conversionRatePercent =
    Number(eventStats?.views || 0) > 0 && Number(orderStats?.count || 0) > 0
      ? Number(((Number(orderStats.count) / Number(eventStats.views)) * 100).toFixed(2))
      : 0;

  return {
    measuredAt: new Date().toISOString(),
    catalog: {
      totalListings: Number(listingStats.total || 0),
      approvedListings: Number(listingStats.approved || 0),
      pendingListings: Number(listingStats.pending || 0),
    },
    commerceTruth: {
      totalOrders: Number(orderStats.count || 0),
      totalOrderVolumeEtb: Math.round(orderStats.volume || 0),
      searchEvents: Number(eventStats?.searches || 0),
      productViewEvents: Number(eventStats?.views || 0),
      viewToOrderConversionPercent: conversionRatePercent,
      honestyNote: Number(orderStats.count || 0) === 0 ? 'Zero completed orders recorded yet; 0% conversion reported honestly.' : 'Computed directly from orders and user_events.',
    },
    aiBudgetTelemetry: aiStatus.usageSummary,
    operationalBottlenecks: {
      failedAiTasksCount: failedTasksCount,
      pendingPayoutRequests: Number(pendingPayouts.c || 0),
      pendingPayoutVolumeEtb: Math.round(pendingPayouts.s || 0),
    },
  };
}

// ============================================================================
// COORDINATED MULTI-AGENT CYCLE & APPROVAL HANDLERS
// ============================================================================

export async function runCoordinatedFieCycle(options: {
  publicUrl?: string;
  cityFocus?: string;
  geoFocus?: GeoPhase;
} = {}) {
  const correlationId = makeId('cycle');
  const cityFocus = (options.cityFocus || 'Arba Minch').trim();
  const geoFocus: GeoPhase = options.geoFocus || 'arba_minch';

  const research = await runGlobalResearchAgent({
    url: options.publicUrl,
    cityFocus,
    correlationId,
  });

  const marketIntel = await runMarketplaceIntelAgent({ correlationId });
  const trustSafety = await runFieTrustSafetyAgent({ correlationId });
  const analytics = await runAnalyticsPerformanceAgent({ correlationId });
  const businessDev = await runBusinessDevelopmentAgent({ geoFocus, correlationId });

  const topGapCat = marketIntel.emptyOrLowCategories[0]?.slug || 'solar-energy-power';
  const topGapCity = marketIntel.underservedCities[0]?.city || cityFocus;

  const contentDraft = await runContentIntelligenceAgent({
    targetCity: topGapCity,
    targetCategory: topGapCat,
    correlationId,
  });

  const sellerLead = await runSellerAcquisitionAgent({
    city: topGapCity,
    categorySlug: topGapCat,
    correlationId,
  });

  const marketingProposal = await runMarketingIntelligenceAgent({ correlationId });
  const buyerIntelligence = await runBuyerIntelligenceAgent({ query: topGapCat.replace(/-/g, ' '), city: topGapCity });

  return {
    correlationId,
    completedAt: new Date().toISOString(),
    stages: {
      globalResearch: research,
      marketplaceIntel: marketIntel,
      buyerIntelligence,
      trustSafety,
      analyticsPerformance: analytics,
      businessDevelopment: businessDev,
      contentDraftStaged: contentDraft,
      sellerOutreachStaged: sellerLead,
      marketingProposalStaged: marketingProposal,
    },
  };
}

export function decideFieSellerLead(params: {
  leadId: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
  notes?: string;
}): FieSellerLead {
  const row = db.prepare('SELECT * FROM fie_seller_leads WHERE lead_id = ?').get(params.leadId) as any;
  if (!row) throw new Error(`Seller lead ${params.leadId} not found.`);

  const newStatus = params.decision === 'approve' ? 'approved_sent' : 'rejected';
  db.prepare(
    `UPDATE fie_seller_leads
     SET approval_status = ?, response_notes = ?, approved_by = ?, approved_at = datetime('now')
     WHERE lead_id = ?`
  ).run(newStatus, (params.notes || '').trim(), params.adminUserId, params.leadId);

  const updated = db.prepare('SELECT * FROM fie_seller_leads WHERE lead_id = ?').get(params.leadId) as any;
  return updated as FieSellerLead;
}

export function decideFieContentDraft(params: {
  contentId: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
}): FieContentDraft {
  const row = db.prepare('SELECT * FROM fie_content_drafts WHERE content_id = ?').get(params.contentId) as any;
  if (!row) throw new Error(`Content draft ${params.contentId} not found.`);

  const newStatus = params.decision === 'approve' ? 'approved_published' : 'rejected';
  const publishedAt = params.decision === 'approve' ? new Date().toISOString() : null;

  db.prepare(
    `UPDATE fie_content_drafts
     SET approval_status = ?, approved_by = ?, published_at = ?
     WHERE content_id = ?`
  ).run(newStatus, params.adminUserId, publishedAt, params.contentId);

  const updated = db.prepare('SELECT * FROM fie_content_drafts WHERE content_id = ?').get(params.contentId) as any;
  return updated as FieContentDraft;
}

export function decideFieTrustReview(params: {
  id: number;
  decision: 'dismiss' | 'escalate' | 'resolve';
  notes?: string;
}) {
  const row = db.prepare('SELECT * FROM ai_trust_reviews WHERE id = ?').get(params.id) as any;
  if (!row) throw new Error(`Trust review #${params.id} not found.`);

  const statusMap = {
    dismiss: 'dismissed',
    escalate: 'escalated',
    resolve: 'resolved',
  };
  const nextStatus = statusMap[params.decision];
  db.prepare('UPDATE ai_trust_reviews SET status = ?, reviewer_notes = ? WHERE id = ?').run(
    nextStatus,
    (params.notes || '').trim(),
    params.id
  );
  return db.prepare('SELECT * FROM ai_trust_reviews WHERE id = ?').get(params.id);
}

export function getPublishedFieContent(limit = 20): FieContentDraft[] {
  return db
    .prepare(
      `SELECT * FROM fie_content_drafts
       WHERE approval_status = 'approved_published'
       ORDER BY published_at DESC, id DESC
       LIMIT ?`
    )
    .all(limit) as FieContentDraft[];
}

export function getFieOverview() {
  const messages = getFieMessages(35);
  const findings = (db.prepare('SELECT * FROM fie_research_findings ORDER BY id DESC LIMIT 15').all() as any[]).map(
    (r) => {
      let opportunities: string[] = [];
      try {
        opportunities = JSON.parse(r.opportunities_json || '[]');
      } catch {
        opportunities = [];
      }
      return {
        id: r.id,
        finding_id: r.finding_id,
        source_type: r.source_type,
        source_url: r.source_url,
        source_title: r.source_title,
        city_focus: r.city_focus,
        summary: r.summary,
        opportunities,
        confidence: r.confidence,
        fetched_at: r.fetched_at,
        created_at: r.created_at,
      } satisfies FieResearchFinding;
    }
  );
  const sellerLeads = db.prepare('SELECT * FROM fie_seller_leads ORDER BY id DESC LIMIT 25').all() as FieSellerLead[];
  const contentDrafts = db.prepare('SELECT * FROM fie_content_drafts ORDER BY id DESC LIMIT 25').all() as FieContentDraft[];
  const trustReviews = (db.prepare('SELECT * FROM ai_trust_reviews ORDER BY id DESC LIMIT 25').all() as any[]).map((r) => {
    let reasons: string[] = [];
    try {
      reasons = JSON.parse(r.risk_reasons_json || '[]');
    } catch {
      reasons = [];
    }
    return {
      ...r,
      reasons,
    };
  });

  const intelOverview = getIntelligenceOverview();

  return {
    autonomyLevels: [
      { level: 1, label: 'Level 1 · Autonomous Research & Analytics', rule: 'Reads & analyzes internal DB and robots-checked public URLs automatically.' },
      { level: 2, label: 'Level 2 · Internal Recommendations & Drafts', rule: 'Prepares catalog suggestions and unpublished content drafts safely.' },
      { level: 3, label: 'Level 3 · Reversible Internal Operations', rule: 'Logs reversible pending safety flags and strategic snapshots; never bans users.' },
      { level: 4, label: 'Level 4 · Human Approval Required', rule: 'Strictly holds external seller outreach, content publishing, broadcasts, and financial actions.' },
    ],
    messages,
    findings,
    sellerLeads,
    contentDrafts,
    trustReviews,
    intelligenceSnapshot: intelOverview.latestSnapshot,
    counts: {
      pendingSellerLeads: sellerLeads.filter((l) => l.approval_status === 'pending_approval').length,
      pendingContentDrafts: contentDrafts.filter((c) => c.approval_status === 'pending_approval').length,
      publishedContent: contentDrafts.filter((c) => c.approval_status === 'approved_published').length,
      pendingTrustReviews: trustReviews.filter((t) => t.status === 'pending').length,
      messagesTotal: (db.prepare('SELECT COUNT(*) as c FROM fie_agent_messages').get() as { c: number }).c,
    },
  };
}

export async function dispatchFieAgentById(agentId: FieAgentId, input: Record<string, unknown> = {}) {
  switch (agentId) {
    case 'global_research':
      return runGlobalResearchAgent(input as any);
    case 'marketplace_intel':
      return runMarketplaceIntelAgent(input as any);
    case 'seller_acquisition':
      return runSellerAcquisitionAgent(input as any);
    case 'buyer_intelligence':
      return runBuyerIntelligenceAgent(input as any);
    case 'content_intelligence':
      return runContentIntelligenceAgent(input as any);
    case 'marketing_intelligence':
      return runMarketingIntelligenceAgent(input as any);
    case 'trust_safety':
      return runFieTrustSafetyAgent(input as any);
    case 'business_development':
      return runBusinessDevelopmentAgent(input as any);
    case 'analytics_performance':
      return runAnalyticsPerformanceAgent(input as any);
    default:
      throw new Error(`Unknown FIE agent: ${agentId}`);
  }
}
