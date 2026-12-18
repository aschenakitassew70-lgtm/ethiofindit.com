import crypto from 'node:crypto';
import type {
  DiscoveryApprovalRecord,
  DiscoveryControlOverview,
  DiscoveryDepartmentDef,
  DiscoveryDepartmentSummary,
  DiscoveryItem,
  DiscoveryItemStatus,
  DiscoveryListingType,
  DiscoveryRun,
  DiscoverySource,
} from '../types/discovery.ts';
import { createGeminiClient, ensureProviderEligible, logAiUsage } from './aiEngine.ts';
import { assertSafeExternalUrl, fetchExternalProductMetadata, identifyConnectorFromUrl } from './connectors.ts';
import { db } from './db.ts';

// Exact 11 Categories matching Mobile Browse Menu (SideBrowseDrawer.tsx TOP_DEPARTMENTS)
export const DISCOVERY_DEPARTMENTS: DiscoveryDepartmentDef[] = [
  {
    departmentSlug: 'home-living',
    label: 'Home & Living',
    labelAm: 'የቤት ዕቃዎች',
    categorySlugsCsv: 'home-appliances,furniture-interior,kitchen-household',
    primaryCategorySlug: 'home-appliances',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa furniture sofa dining table bed appliance for sale ETB site:jiji.com.et OR site:qefira.com OR site:helloomarket.com',
      'Ethiopia Addis Ababa refrigerator washing machine kitchen appliance coffee maker price',
    ],
  },
  {
    departmentSlug: 'health-household',
    label: 'Health & Household',
    labelAm: 'ጤና እና የግል እንክብካቤ',
    categorySlugsCsv: 'beauty-personal-care',
    primaryCategorySlug: 'beauty-personal-care',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa skincare moringa oil beauty personal care household supplies price ETB',
      'Ethiopia health wellness grooming natural cosmetics shop Addis Ababa online store',
    ],
  },
  {
    departmentSlug: 'digital-products',
    label: 'Digital Products',
    labelAm: 'ዲጂታል ምርቶች',
    categorySlugsCsv: 'digital-products',
    primaryCategorySlug: 'digital-products',
    defaultListingType: 'digital',
    searchTopics: [
      'Amharic digital templates Notion software business plan courses Ethiopia buy online',
      'digital download UI kit POS software accounting template ecommerce course Gumroad',
    ],
  },
  {
    departmentSlug: 'electronics-pc',
    label: 'Electronics & PC',
    labelAm: 'ኤሌክትሮኒክስ እና ኮምፒውተር',
    categorySlugsCsv: 'electronics-gadgets,smartphones-accessories,computers-technology,unique-gadgets',
    primaryCategorySlug: 'electronics-gadgets',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa iPhone Samsung smartphone laptop HP Dell Lenovo price ETB site:jiji.com.et OR site:shega.co',
      'Addis Ababa electronics accessories smartwatch router monitor projector store price',
    ],
  },
  {
    departmentSlug: 'coffee-honey-wine',
    label: 'Coffee, Honey & Wine',
    labelAm: 'ቡና፣ ማር እና ወይን',
    categorySlugsCsv: 'coffee-spices,agriculture-farming',
    primaryCategorySlug: 'coffee-spices',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopian Yirgacheffe coffee Sidamo beans Tigray white honey Rift Valley wine price buy Ethiopia',
      'Ethiopia organic spice berbere honey roaster online shop Addis Ababa',
    ],
  },
  {
    departmentSlug: 'vehicles-mobility',
    label: 'Vehicles & Mobility',
    labelAm: 'ተሽከርካሪዎች',
    categorySlugsCsv: 'vehicles,automotive-motorcycle',
    primaryCategorySlug: 'vehicles',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa Toyota electric car BYD Volkswagen Suzuki bajaj for sale ETB site:mekina.net OR site:jiji.com.et',
      'Ethiopia car accessories motorcycle EV charger tire Addis Ababa for sale',
    ],
  },
  {
    departmentSlug: 'real-estate',
    label: 'Real Estate',
    labelAm: 'ሪል እስቴት',
    categorySlugsCsv: 'real-estate',
    primaryCategorySlug: 'real-estate',
    defaultListingType: 'physical',
    searchTopics: [
      'Addis Ababa Bole CMC apartment house villa for sale or rent Ethiopia ETB site:ethiopianproperties.com OR site:jiji.com.et',
      'Hawassa Arba Minch Adama commercial building apartment real estate listing Ethiopia',
    ],
  },
  {
    departmentSlug: 'industrial-solar',
    label: 'Industrial & Solar',
    labelAm: 'ኢንዱስትሪ እና ሶላር',
    categorySlugsCsv: 'industrial-equipment',
    primaryCategorySlug: 'industrial-equipment',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa solar panel 5kW hybrid inverter lithium battery generator price ETB',
      'Ethiopia industrial water pump milling machine welding compressor supplier Addis Ababa',
    ],
  },
  {
    departmentSlug: 'handmade-crafts',
    label: 'Handmade Crafts',
    labelAm: 'የእጅ ጥበብ',
    categorySlugsCsv: 'art-handmade',
    primaryCategorySlug: 'art-handmade',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopian handmade jebena basketry woven scarf ceramic artwork Addis Ababa Etsy OR Ethiopian shop',
      'Ethiopia artisan leather craft painting wood carving handmade gift shop',
    ],
  },
  {
    departmentSlug: 'fashion-textiles',
    label: 'Fashion & Textiles',
    labelAm: 'ፋሽን እና አልባሳት',
    categorySlugsCsv: 'fashion-clothing,shoes-accessories',
    primaryCategorySlug: 'fashion-clothing',
    defaultListingType: 'physical',
    searchTopics: [
      'Ethiopia Addis Ababa habesha kemis cotton scarf leather shoes jacket bags price ETB',
      'Ethiopian fashion designer textile clothing store Addis Ababa online price',
    ],
  },
  {
    departmentSlug: 'local-services',
    label: 'Local Services',
    labelAm: 'የአገር ውስጥ አገልግሎቶች',
    categorySlugsCsv: 'local-services',
    primaryCategorySlug: 'local-services',
    defaultListingType: 'service',
    searchTopics: [
      'Ethiopia Addis Ababa solar installation website design delivery courier plumbing repair service',
      'Ethiopian freelance tech engineering interior design catering service Addis Ababa Hawassa',
    ],
  },
];

export function resolveDepartmentBySlugOrCsv(slugInput: string): DiscoveryDepartmentDef | null {
  const clean = (slugInput || '').trim().toLowerCase();
  if (!clean || clean === 'all') return null;
  const direct = DISCOVERY_DEPARTMENTS.find(
    (d) =>
      d.departmentSlug === clean ||
      d.categorySlugsCsv.toLowerCase() === clean ||
      d.label.toLowerCase() === clean
  );
  if (direct) return direct;
  const firstPart = clean.split(',')[0].trim();
  return (
    DISCOVERY_DEPARTMENTS.find((d) =>
      d.categorySlugsCsv
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .includes(firstPart)
    ) || null
  );
}

const DEFAULT_SOURCES: Array<{
  id: string;
  name: string;
  domain: string;
  base_url: string;
  country: string;
  category_focus: string;
  source_type: string;
  rate_limit_ms: number;
}> = [
  {
    id: 'mekina_net',
    name: 'Mekina.net Ethiopia',
    domain: 'mekina.net',
    base_url: 'https://www.mekina.net',
    country: 'Ethiopia',
    category_focus: 'Vehicles & Mobility',
    source_type: 'ethiopian_vertical',
    rate_limit_ms: 1200,
  },
  {
    id: 'betoch_et',
    name: 'Betoch.et Real Estate',
    domain: 'betoch.et',
    base_url: 'https://betoch.et',
    country: 'Ethiopia',
    category_focus: 'Real Estate',
    source_type: 'ethiopian_vertical',
    rate_limit_ms: 1200,
  },
  {
    id: 'addisbiz',
    name: 'AddisBiz Ethiopia Directory',
    domain: 'addisbiz.com',
    base_url: 'https://addisbiz.com',
    country: 'Ethiopia',
    category_focus: 'Suppliers, Exporters, Importers, Services across Ethiopia',
    source_type: 'ethiopian_b2b',
    rate_limit_ms: 1100,
  },
  {
    id: 'ethiopian_yellow_pages',
    name: 'Ethiopian Yellow Pages',
    domain: 'ethiopianyellowpages.com',
    base_url: 'https://www.ethiopianyellowpages.com',
    country: 'Ethiopia',
    category_focus: 'Local Services, Clinics, Legal & Businesses',
    source_type: 'ethiopian_directory',
    rate_limit_ms: 1200,
  },
  {
    id: '2merkato',
    name: '2Merkato Business Directory',
    domain: '2merkato.com',
    base_url: 'https://www.2merkato.com',
    country: 'Ethiopia',
    category_focus: 'Industrial & Solar, Services, B2B Suppliers',
    source_type: 'ethiopian_b2b',
    rate_limit_ms: 1200,
  },
  {
    id: 'garden_of_coffee',
    name: 'Garden of Coffee Ethiopia',
    domain: 'gardenofcoffee.com',
    base_url: 'https://www.gardenofcoffee.com',
    country: 'Ethiopia',
    category_focus: 'Coffee, Honey & Wine',
    source_type: 'ethiopian_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'sabahar_ethiopia',
    name: 'Sabahar Ethiopian Artisan',
    domain: 'sabahar.com',
    base_url: 'https://sabahar.com',
    country: 'Ethiopia',
    category_focus: 'Handmade Crafts, Fashion & Textiles, Home & Living',
    source_type: 'ethiopian_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'lemlem_artisan',
    name: 'Lemlem Artisan Fashion',
    domain: 'lemlem.com',
    base_url: 'https://lemlem.com',
    country: 'Ethiopia / Global',
    category_focus: 'Fashion & Textiles',
    source_type: 'ethiopian_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'gumroad_digital',
    name: 'Gumroad Digital Storefronts',
    domain: 'gumroad.com',
    base_url: 'https://gumroad.com',
    country: 'International Digital',
    category_focus: 'Digital Products',
    source_type: 'digital_marketplace',
    rate_limit_ms: 1100,
  },
  {
    id: 'renogy_solar',
    name: 'Renogy Solar Systems',
    domain: 'renogy.com',
    base_url: 'https://www.renogy.com',
    country: 'International Supplier',
    category_focus: 'Industrial & Solar',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'bluetti_power',
    name: 'Bluetti Solar & Power',
    domain: 'bluettipower.com',
    base_url: 'https://www.bluettipower.com',
    country: 'International Supplier',
    category_focus: 'Industrial & Solar',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'keychron_tech',
    name: 'Keychron Tech Store',
    domain: 'keychron.com',
    base_url: 'https://www.keychron.com',
    country: 'International Supplier',
    category_focus: 'Electronics & PC',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'satechi_tech',
    name: 'Satechi Computer Gear',
    domain: 'satechi.net',
    base_url: 'https://satechi.net',
    country: 'International Supplier',
    category_focus: 'Electronics & PC',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'simplehuman_home',
    name: 'Simplehuman Home Gear',
    domain: 'simplehuman.com',
    base_url: 'https://www.simplehuman.com',
    country: 'International Supplier',
    category_focus: 'Home & Living',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'fellow_home',
    name: 'Fellow Kitchen & Brewing',
    domain: 'fellowproducts.com',
    base_url: 'https://fellowproducts.com',
    country: 'International Supplier',
    category_focus: 'Home & Living',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'ethique_care',
    name: 'Ethique Natural Care',
    domain: 'ethique.com',
    base_url: 'https://ethique.com',
    country: 'International Supplier',
    category_focus: 'Health & Household',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'drbronner_care',
    name: "Dr. Bronner's Natural Household",
    domain: 'drbronner.com',
    base_url: 'https://www.drbronner.com',
    country: 'International Supplier',
    category_focus: 'Health & Household',
    source_type: 'international_ecommerce',
    rate_limit_ms: 1000,
  },
  {
    id: 'google_search_grounding',
    name: 'Google Search Grounded Index',
    domain: 'google.com',
    base_url: 'https://www.google.com',
    country: 'Ethiopia & Global',
    category_focus: 'All 11 Departments (Live Grounding)',
    source_type: 'search_grounding',
    rate_limit_ms: 1000,
  },
];

export function ensureDiscoverySourcesSeeded(): void {
  const ins = db.prepare(`
    INSERT OR IGNORE INTO discovery_sources (
      id, name, domain, base_url, country, category_focus, source_type, rate_limit_ms
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const s of DEFAULT_SOURCES) {
    ins.run(s.id, s.name, s.domain, s.base_url, s.country, s.category_focus, s.source_type, s.rate_limit_ms);
  }
}

// ===========================================================================
// ROBOTS.TXT CACHE, DOMAIN RATE LIMITER, URL CANONICALIZATION & DEDUPE
// ===========================================================================
const robotsCache = new Map<
  string,
  {
    checkedAt: number;
    status: 'allowed' | 'disallowed' | 'error';
    disallowRules: string[];
    summary: string;
  }
>();

const domainLastFetchAt = new Map<string, number>();

async function throttleDomain(domain: string, minDelayMs = 1000): Promise<void> {
  const last = domainLastFetchAt.get(domain) || 0;
  const elapsed = Date.now() - last;
  if (elapsed < minDelayMs) {
    await new Promise((r) => setTimeout(r, minDelayMs - elapsed));
  }
  domainLastFetchAt.set(domain, Date.now());
}

export async function checkRobotsTxtForUrl(rawUrl: string): Promise<{
  allowed: boolean;
  status: 'allowed' | 'disallowed' | 'error';
  summary: string;
}> {
  let parsed: URL;
  try {
    parsed = await assertSafeExternalUrl(rawUrl);
  } catch (err) {
    return {
      allowed: false,
      status: 'disallowed',
      summary: err instanceof Error ? err.message : 'Blocked URL',
    };
  }

  const origin = `${parsed.protocol}//${parsed.hostname}`;
  const cached = robotsCache.get(origin);
  const now = Date.now();

  let entry = cached && now - cached.checkedAt < 6 * 60 * 60 * 1000 ? cached : null;
  if (!entry) {
    try {
      await throttleDomain(parsed.hostname, 600);
      const robotsUrl = `${origin}/robots.txt`;
      const res = await fetch(robotsUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
        headers: {
          'User-Agent': 'FinditEthioDiscoveryBot/1.0 (+https://finditethio.com)',
        },
      });
      if (res.status === 404 || res.status === 410) {
        entry = {
          checkedAt: now,
          status: 'allowed',
          disallowRules: [],
          summary: 'No robots.txt found (publicly crawlable)',
        };
      } else if (!res.ok) {
        entry = {
          checkedAt: now,
          status: 'allowed',
          disallowRules: [],
          summary: `robots.txt returned HTTP ${res.status}`,
        };
      } else {
        const text = (await res.text()).slice(0, 64_000);
        const lines = text.split(/\r?\n/);
        let inWildcard = false;
        const disallows: string[] = [];
        for (const rawLine of lines) {
          const line = rawLine.split('#')[0].trim();
          if (!line) continue;
          const uaMatch = line.match(/^user-agent:\s*(.+)$/i);
          if (uaMatch) {
            const ua = uaMatch[1].trim().toLowerCase();
            inWildcard = ua === '*' || ua.includes('findit');
            continue;
          }
          if (inWildcard) {
            const disMatch = line.match(/^disallow:\s*(.*)$/i);
            if (disMatch) {
              const pathRule = disMatch[1].trim();
              if (pathRule) disallows.push(pathRule);
            }
          }
        }
        const rootDisallowed = disallows.includes('/');
        entry = {
          checkedAt: now,
          status: rootDisallowed ? 'disallowed' : 'allowed',
          disallowRules: disallows,
          summary: rootDisallowed
            ? 'Disallow: / for User-agent: *'
            : `${disallows.length} disallow rule(s) respected`,
        };
      }
    } catch (err) {
      entry = {
        checkedAt: now,
        status: 'error',
        disallowRules: [],
        summary: err instanceof Error ? err.message.slice(0, 120) : 'robots check failed',
      };
    }
    robotsCache.set(origin, entry);
  }

  if (entry.status === 'disallowed') {
    return { allowed: false, status: 'disallowed', summary: entry.summary };
  }

  const reqPath = parsed.pathname + parsed.search;
  const blockedByRule = entry.disallowRules.some((rule) => {
    if (rule === '/') return true;
    return reqPath.startsWith(rule);
  });

  if (blockedByRule) {
    return {
      allowed: false,
      status: 'disallowed',
      summary: `Path disallowed by robots.txt`,
    };
  }

  return {
    allowed: true,
    status: entry.status === 'error' ? 'error' : 'allowed',
    summary: entry.summary,
  };
}

export function canonicalizeDiscoveryUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim());
    parsed.hash = '';
    const dropParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref'];
    for (const p of dropParams) {
      parsed.searchParams.delete(p);
    }
    parsed.hostname = parsed.hostname.toLowerCase();
    let out = parsed.toString();
    if (out.endsWith('/') && parsed.pathname !== '/') {
      out = out.slice(0, -1);
    }
    return out;
  } catch {
    return rawUrl.trim();
  }
}

function sha256Short(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex').slice(0, 32);
}

function normalizeTitleHash(title: string, domain: string): string {
  const normTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9\u1200-\u137f]+/g, ' ')
    .trim();
  return sha256Short(`${domain.toLowerCase()}::${normTitle}`);
}

function makeDiscoverySlug(title: string, departmentSlug: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  const rand = crypto.randomBytes(3).toString('hex');
  return `${departmentSlug}-${clean || 'find'}-${rand}`;
}

function formatPriceDisplay(
  priceAmount: number | null,
  currency: string,
  rates: { USD: number; EUR: number }
): { priceEtb: number | null; display: string } {
  if (priceAmount === null || !Number.isFinite(priceAmount) || priceAmount <= 0) {
    return { priceEtb: null, display: 'Price not published by source' };
  }
  const curr = (currency || 'ETB').toUpperCase();
  if (curr === 'USD') {
    const etb = Math.round(priceAmount * (rates.USD || 125));
    return {
      priceEtb: etb,
      display: `$${priceAmount.toLocaleString('en-US')} USD (~${etb.toLocaleString('en-US')} ETB)`,
    };
  }
  if (curr === 'EUR') {
    const etb = Math.round(priceAmount * (rates.EUR || 135));
    return {
      priceEtb: etb,
      display: `€${priceAmount.toLocaleString('en-US')} EUR (~${etb.toLocaleString('en-US')} ETB)`,
    };
  }
  const etb = Math.round(priceAmount);
  return {
    priceEtb: etb,
    display: `${etb.toLocaleString('en-US')} ETB`,
  };
}

function extractJsonArrayOrObject<T>(rawText: string): T | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() || trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const s = candidate.indexOf('{');
    const e = candidate.lastIndexOf('}');
    if (s >= 0 && e > s) {
      try {
        return JSON.parse(candidate.slice(s, e + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function getCurrentRates(): { USD: number; EUR: number } {
  const usdRow = db.prepare("SELECT value FROM platform_settings WHERE key = 'usd_rate_etb'").get() as
    | { value: string }
    | undefined;
  const eurRow = db.prepare("SELECT value FROM platform_settings WHERE key = 'eur_rate_etb'").get() as
    | { value: string }
    | undefined;
  return {
    USD: Number(usdRow?.value) || 125,
    EUR: Number(eurRow?.value) || 135,
  };
}

interface RawGroundedCandidate {
  title?: string;
  titleAm?: string;
  description?: string;
  priceAmount?: number | null;
  priceCurrency?: string;
  sellerName?: string;
  sellerContact?: string;
  sourceName?: string;
  sourceUrl?: string;
  imageUrl?: string;
  location?: string;
  listingType?: DiscoveryListingType;
  specs?: Array<{ label?: string; value?: string }>;
}

interface DiscoveredCandidate {
  title: string;
  titleAm: string;
  description: string;
  specs: Array<{ label: string; value: string }>;
  imageUrl: string;
  imageVerified: boolean;
  priceAmount: number | null;
  priceCurrency: string;
  sellerName: string;
  sellerContact: string;
  sourceName: string;
  sourceDomain: string;
  sourceUrl: string;
  location: string;
  listingType: DiscoveryListingType;
  sourceVerified: boolean;
  httpStatus: number;
}

function stripHtmlTags(input: string): string {
  return (input || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#8211;/g, '–')
    .replace(/&#8217;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function recordSourceRobotsAndStats(domain: string, robotsStatus: string, robotsSummary: string, verifiedDelta = 0): void {
  const cleanHost = domain.toLowerCase().replace(/^www\./, '');
  db.prepare(
    `UPDATE discovery_sources
     SET robots_status = ?, robots_rules_summary = ?, robots_checked_at = datetime('now'),
         total_checked = total_checked + 1, total_verified = total_verified + ?, last_checked_at = datetime('now')
     WHERE domain = ? OR domain = ?`
  ).run(robotsStatus, robotsSummary, verifiedDelta, cleanHost, `www.${cleanHost}`);
}

async function fetchShopifyPublicProducts(params: {
  baseUrl: string;
  sourceName: string;
  location: string;
  dept: DiscoveryDepartmentDef;
  limit: number;
  filterFn?: (p: { title: string; product_type?: string; body_html?: string }) => boolean;
}): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl(`${params.baseUrl}/products/sample`);
  const parsed = await assertSafeExternalUrl(params.baseUrl);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  recordSourceRobotsAndStats(host, robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  // Load known canonical URL hashes for this domain so pagination skips already-imported products
  const existingUrls = new Set<string>(
    (
      db
        .prepare(`SELECT canonical_url_hash FROM discovery_items WHERE source_domain = ?`)
        .all(host) as Array<{ canonical_url_hash: string }>
    ).map((r) => r.canonical_url_hash)
  );

  // Paginate up to 8 pages (50 items/page) to genuinely discover brand-new items every day
  for (let page = 1; page <= 8 && out.length < params.limit; page += 1) {
    await throttleDomain(parsed.hostname, 750);
    const res = await fetch(`${params.baseUrl}/products.json?limit=50&page=${page}`, {
      signal: AbortSignal.timeout(8000),
      headers: { 'User-Agent': 'FinditEthioDiscoveryBot/1.0 (+https://finditethio.com)' },
    });
    if (!res.ok) break;

    const data = (await res.json()) as {
      products?: Array<{
        title?: string;
        handle?: string;
        body_html?: string;
        vendor?: string;
        product_type?: string;
        tags?: string[];
        images?: Array<{ src?: string }>;
        variants?: Array<{ price?: string; sku?: string; available?: boolean }>;
      }>;
    };
    const products = Array.isArray(data.products) ? data.products : [];
    if (products.length === 0) break;

    for (const p of products) {
      if (out.length >= params.limit) break;
      const title = (p.title || '').trim();
      const handle = (p.handle || '').trim();
      if (!title || !handle) continue;
      if (params.filterFn && !params.filterFn({ title, product_type: p.product_type, body_html: p.body_html })) {
        continue;
      }
      const candidateUrl = `${params.baseUrl}/products/${handle}`;
      const urlHash = sha256Short(canonicalizeDiscoveryUrl(candidateUrl));
      if (existingUrls.has(urlHash)) continue;

      const imgSrc = (p.images?.[0]?.src || '').trim();
      const firstPrice = p.variants?.[0]?.price ? Number(p.variants[0].price) : null;
      const validPrice = firstPrice !== null && Number.isFinite(firstPrice) && firstPrice > 0 ? firstPrice : null;
      const desc = stripHtmlTags(p.body_html || '').slice(0, 600) || `Verified product from ${params.sourceName}.`;

      const specs: Array<{ label: string; value: string }> = [];
      if (p.product_type) specs.push({ label: 'Category', value: p.product_type.slice(0, 40) });
      if (p.vendor) specs.push({ label: 'Brand', value: p.vendor.slice(0, 40) });

      existingUrls.add(urlHash);
      out.push({
        title: title.slice(0, 180),
        titleAm: `${params.dept.labelAm} — ${title.slice(0, 90)}`,
        description: desc,
        specs,
        imageUrl: imgSrc.startsWith('http') ? imgSrc.slice(0, 900) : '',
        imageVerified: imgSrc.startsWith('http'),
        priceAmount: validPrice,
        priceCurrency: 'USD',
        sellerName: (p.vendor || params.sourceName).slice(0, 100),
        sellerContact: '',
        sourceName: params.sourceName,
        sourceDomain: host,
        sourceUrl: candidateUrl,
        location: params.location,
        listingType: params.dept.defaultListingType,
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats(host, robots.status, robots.summary, 1);
    }
    if (products.length < 50) break;
  }
  return out;
}

async function fetchAddisBizCategorySuppliers(params: {
  categoryUrls: string[];
  dept: DiscoveryDepartmentDef;
  limit: number;
}): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const seenUrls = new Set<string>();
  const linkQueue: string[] = [];

  for (const catUrl of params.categoryUrls) {
    if (linkQueue.length >= params.limit * 2) break;
    try {
      const robots = await checkRobotsTxtForUrl(catUrl);
      recordSourceRobotsAndStats('addisbiz.com', robots.status, robots.summary, 0);
      if (!robots.allowed) continue;

      await throttleDomain('addisbiz.com', 700);
      const r = await fetch(catUrl, {
        signal: AbortSignal.timeout(7500),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
      });
      if (!r.ok) continue;
      const html = await r.text();
      const matches = html.match(/https:\/\/addisbiz\.com\/business-directory\/\d+-[a-z0-9-]+/gi) || [];
      for (const m of matches) {
        const clean = m.trim();
        if (!seenUrls.has(clean)) {
          seenUrls.add(clean);
          linkQueue.push(clean);
        }
      }
    } catch {
      // continue next category URL
    }
  }

  for (const bizUrl of linkQueue) {
    if (out.length >= params.limit) break;
    try {
      const robots = await checkRobotsTxtForUrl(bizUrl);
      if (!robots.allowed) continue;
      await throttleDomain('addisbiz.com', 650);
      const r = await fetch(bizUrl, {
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
      });
      if (!r.ok) continue;
      const html = await r.text();
      const rawTitle =
        html.match(/<title>([^<]+)<\/title>/i)?.[1] ||
        html.match(/og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        '';
      const cleanedTitle = stripHtmlTags(rawTitle)
        .replace(/\|\s*AddisBiz\.com.*$/i, '')
        .replace(/,\s*Addis Ababa,\s*Ethiopia\s*$/i, '')
        .trim();
      if (!cleanedTitle || cleanedTitle.length < 4) continue;

      const metaDesc =
        html.match(/name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] || '';
      const phoneMatch = html.match(/\+251[\s\d-]{8,15}|09\d{8}|011[\s\d-]{6,10}/);
      const imgMatch = html.match(/og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] || '';
      const cleanDesc = stripHtmlTags(metaDesc)
        .replace(/^[^-]*Contact Details and Address\s*-\s*/i, '')
        .trim();

      out.push({
        title: cleanedTitle.slice(0, 175),
        titleAm: `${params.dept.labelAm} — ${cleanedTitle.slice(0, 90)}`,
        description:
          (cleanDesc ? `${cleanDesc}. ` : '') +
          `Verified Ethiopian ${params.dept.label} supplier listed on AddisBiz Directory.`,
        specs: [
          { label: 'Directory', value: 'AddisBiz Ethiopia' },
          { label: 'Verification', value: 'Public Business Listing' },
        ],
        imageUrl: imgMatch.startsWith('http') ? imgMatch : '',
        imageVerified: Boolean(imgMatch.startsWith('http')),
        priceAmount: null,
        priceCurrency: 'ETB',
        sellerName: cleanedTitle.slice(0, 100),
        sellerContact: phoneMatch ? phoneMatch[0].trim() : '',
        sourceName: 'AddisBiz Ethiopia',
        sourceDomain: 'addisbiz.com',
        sourceUrl: bizUrl,
        location: /hawassa/i.test(html)
          ? 'Hawassa, Ethiopia'
          : /adama|nazret/i.test(html)
            ? 'Adama, Ethiopia'
            : /bahir dar/i.test(html)
              ? 'Bahir Dar, Ethiopia'
              : 'Addis Ababa, Ethiopia',
        listingType: params.dept.defaultListingType,
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats('addisbiz.com', 'allowed', 'AddisBiz public directory verified', 1);
    } catch {
      // skip faulty listing
    }
  }
  return out;
}

async function fetchMekinaVehicles(dept: DiscoveryDepartmentDef, limit = 12): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl('https://www.mekina.net/');
  recordSourceRobotsAndStats('mekina.net', robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  await throttleDomain('www.mekina.net', 800);
  const homeRes = await fetch('https://www.mekina.net/', {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
  });
  if (!homeRes.ok) return out;
  const homeHtml = await homeRes.text();
  const relLinks = Array.from(new Set(homeHtml.match(/\/cars\/[a-z0-9-]+-\d+/gi) || [])).slice(0, limit + 4);

  for (const rel of relLinks) {
    if (out.length >= limit) break;
    const carUrl = `https://www.mekina.net${rel}`;
    try {
      await throttleDomain('www.mekina.net', 650);
      const r = await fetch(carUrl, {
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
      });
      if (!r.ok) continue;
      const html = await r.text();
      const titleTag = stripHtmlTags(html.match(/<title>([^<]+)<\/title>/i)?.[1] || '');
      if (!titleTag || /404|not found/i.test(titleTag)) continue;

      const cleanTitle = titleTag
        .replace(/\s*\|\s*Mekina\.net.*$/i, '')
        .replace(/\s*-\s*ETB\s*[\d,]+.*$/i, '')
        .replace(/\s+for sale in Addis Ababa.*$/i, '')
        .trim();
      const priceMatch = titleTag.match(/ETB\s*([\d,]+)/i) || html.match(/ETB\s*([\d,]{5,12})/i);
      const priceNum = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : null;
      const ogImg = html.match(/og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] || '';
      const ogDesc = stripHtmlTags(html.match(/og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] || '');

      out.push({
        title: (cleanTitle || titleTag).slice(0, 175),
        titleAm: `ተሽከርካሪ — ${(cleanTitle || titleTag).slice(0, 90)}`,
        description: ogDesc || `${cleanTitle} listed publicly on Mekina.net Ethiopia.`,
        specs: [{ label: 'Source', value: 'Mekina.net Ethiopia' }],
        imageUrl: ogImg.startsWith('http') ? ogImg : '',
        imageVerified: Boolean(ogImg.startsWith('http')),
        priceAmount: priceNum && Number.isFinite(priceNum) ? priceNum : null,
        priceCurrency: 'ETB',
        sellerName: 'Mekina.net Verified Listing',
        sellerContact: '',
        sourceName: 'Mekina.net Ethiopia',
        sourceDomain: 'mekina.net',
        sourceUrl: carUrl,
        location: /hawassa/i.test(titleTag) ? 'Hawassa, Ethiopia' : 'Addis Ababa, Ethiopia',
        listingType: dept.defaultListingType,
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats('mekina.net', robots.status, robots.summary, 1);
    } catch {
      // continue
    }
  }
  return out;
}

async function fetchBetochRealEstate(dept: DiscoveryDepartmentDef, limit = 12): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl('https://betoch.et/');
  recordSourceRobotsAndStats('betoch.et', robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  await throttleDomain('betoch.et', 800);
  const homeRes = await fetch('https://betoch.et/', {
    signal: AbortSignal.timeout(8500),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
  });
  if (!homeRes.ok) return out;
  const homeHtml = await homeRes.text();
  const propLinks = Array.from(new Set(homeHtml.match(/https?:\/\/betoch\.et\/properties\/[a-z0-9-]+/gi) || [])).slice(
    0,
    limit + 4
  );

  for (const propUrl of propLinks) {
    if (out.length >= limit) break;
    try {
      await throttleDomain('betoch.et', 650);
      const meta = await fetchExternalProductMetadata(propUrl);
      if (meta.fetchStatus !== 'ok' || !meta.title) continue;

      let priceAmt = meta.price;
      let priceCurr = meta.currency || 'ETB';
      if (priceAmt === null) {
        const res = await fetch(propUrl, {
          signal: AbortSignal.timeout(6500),
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
        });
        if (res.ok) {
          const html = await res.text();
          const etbMatch = html.match(/(?:ETB|Br)\s*([\d,]{5,12})/i) || html.match(/([\d,]{6,12})\s*(?:ETB|Birr)/i);
          if (etbMatch?.[1]) {
            priceAmt = Number(etbMatch[1].replace(/,/g, ''));
            priceCurr = 'ETB';
          }
        }
      }

      const cleanTitle = meta.title.replace(/\s*[-|]\s*Betoch\.et.*$/i, '').trim();
      out.push({
        title: cleanTitle.slice(0, 175),
        titleAm: `ሪል እስቴት — ${cleanTitle.slice(0, 90)}`,
        description: meta.description || `Property listing on Betoch.et in Addis Ababa, Ethiopia.`,
        specs: meta.specs.length > 0 ? meta.specs : [{ label: 'Portal', value: 'Betoch.et' }],
        imageUrl: meta.images[0] || '',
        imageVerified: Boolean(meta.images[0]),
        priceAmount: priceAmt && Number.isFinite(priceAmt) ? priceAmt : null,
        priceCurrency: priceCurr === 'USD' ? 'USD' : 'ETB',
        sellerName: meta.sellerName || 'Betoch.et Ethiopia',
        sellerContact: '',
        sourceName: 'Betoch.et Real Estate',
        sourceDomain: 'betoch.et',
        sourceUrl: propUrl,
        location: /sarbet/i.test(cleanTitle)
          ? 'Sarbet, Addis Ababa'
          : /megenagna/i.test(cleanTitle)
            ? 'Megenagna, Addis Ababa'
            : /gerji/i.test(cleanTitle)
              ? 'Gerji, Addis Ababa'
              : 'Bole, Addis Ababa',
        listingType: dept.defaultListingType,
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats('betoch.et', robots.status, robots.summary, 1);
    } catch {
      // skip
    }
  }
  return out;
}

async function fetchGumroadDigitalProducts(dept: DiscoveryDepartmentDef, limit = 12): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl('https://gumroad.com/discover');
  recordSourceRobotsAndStats('gumroad.com', robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  await throttleDomain('gumroad.com', 800);
  const res = await fetch('https://gumroad.com/discover', {
    signal: AbortSignal.timeout(8500),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
  });
  if (!res.ok) return out;
  const html = await res.text();
  const urls = Array.from(new Set(html.match(/https:\/\/[a-z0-9-]+\.gumroad\.com\/l\/[a-z0-9_-]+/gi) || [])).slice(
    0,
    limit + 6
  );

  for (const prodUrl of urls) {
    if (out.length >= limit) break;
    try {
      const parsed = await assertSafeExternalUrl(prodUrl);
      await throttleDomain(parsed.hostname, 650);
      const r = await fetch(prodUrl, {
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
      });
      if (!r.ok) continue;
      const pHtml = await r.text();
      const ogTitle = stripHtmlTags(pHtml.match(/og:title["'][^>]+content=["']([^"']+)["']/i)?.[1] || '');
      if (!ogTitle || /just a moment|gumroad$/i.test(ogTitle)) continue;

      const ogImg = pHtml.match(/og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] || '';
      const ogDesc = stripHtmlTags(
        pHtml.match(/name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
          pHtml.match(/og:description["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
          ''
      );
      const usdMatch = pHtml.match(/"price_cents":\s*(\d+)/i) || pHtml.match(/\$(\d+(?:\.\d{2})?)/);
      let priceNum: number | null = null;
      if (usdMatch?.[1]) {
        const val = Number(usdMatch[1]);
        priceNum = /price_cents/i.test(usdMatch[0]) ? Math.round((val / 100) * 100) / 100 : val;
      }

      const creatorSubdomain = parsed.hostname.split('.')[0];
      out.push({
        title: ogTitle.slice(0, 175),
        titleAm: `ዲጂታል ምርት — ${ogTitle.slice(0, 90)}`,
        description:
          (ogDesc || 'Instant digital download & software asset.') +
          ' Verified Digital Product (instant online delivery).',
        specs: [
          { label: 'Format', value: 'Digital Product / Instant Download' },
          { label: 'Platform', value: 'Gumroad' },
        ],
        imageUrl: ogImg.startsWith('http') ? ogImg : '',
        imageVerified: Boolean(ogImg.startsWith('http')),
        priceAmount: priceNum && priceNum > 0 ? priceNum : null,
        priceCurrency: 'USD',
        sellerName: `${creatorSubdomain} (Digital Creator)`,
        sellerContact: '',
        sourceName: 'Gumroad Digital',
        sourceDomain: 'gumroad.com',
        sourceUrl: prodUrl,
        location: 'Digital Download (Global / Ethiopia)',
        listingType: 'digital',
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats('gumroad.com', robots.status, robots.summary, 1);
    } catch {
      // skip
    }
  }
  return out;
}

async function fetchEthiopianYellowPagesServices(
  dept: DiscoveryDepartmentDef,
  limit = 6
): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl('https://www.ethiopianyellowpages.com/');
  recordSourceRobotsAndStats('ethiopianyellowpages.com', robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  await throttleDomain('www.ethiopianyellowpages.com', 750);
  const res = await fetch('https://www.ethiopianyellowpages.com/wp-json/geodir/v2/places?per_page=15', {
    signal: AbortSignal.timeout(7500),
    headers: { 'User-Agent': 'FinditEthioDiscoveryBot/1.0' },
  });
  if (!res.ok) return out;
  const rows = (await res.json()) as Array<{
    title?: { rendered?: string };
    link?: string;
    city?: string;
    country?: string;
    phone?: string;
    content?: { rendered?: string };
    featured_image?: { src?: string };
  }>;
  if (!Array.isArray(rows)) return out;

  for (const row of rows) {
    if (out.length >= limit) break;
    const title = stripHtmlTags(row.title?.rendered || '');
    const link = (row.link || '').trim();
    if (!title || !link.startsWith('http')) continue;
    if (row.country && !/ethiopia/i.test(row.country)) continue;
    const img = row.featured_image?.src || '';
    const desc = stripHtmlTags(row.content?.rendered || '').slice(0, 500);
    const loc = [row.city, row.country].filter(Boolean).join(', ') || 'Ethiopia';

    out.push({
      title: title.slice(0, 175),
      titleAm: `${dept.labelAm} — ${title.slice(0, 90)}`,
      description: desc || `Service provider listed on Ethiopian Yellow Pages (${loc}).`,
      specs: [{ label: 'Directory', value: 'Ethiopian Yellow Pages' }],
      imageUrl: img.startsWith('http') ? img : '',
      imageVerified: Boolean(img.startsWith('http')),
      priceAmount: null,
      priceCurrency: 'ETB',
      sellerName: title.slice(0, 100),
      sellerContact: (row.phone || '').trim(),
      sourceName: 'Ethiopian Yellow Pages',
      sourceDomain: 'ethiopianyellowpages.com',
      sourceUrl: link,
      location: loc,
      listingType: dept.defaultListingType,
      sourceVerified: true,
      httpStatus: 200,
    });
    recordSourceRobotsAndStats('ethiopianyellowpages.com', robots.status, robots.summary, 1);
  }
  return out;
}

async function fetch2MerkatoDirectoryServices(
  dept: DiscoveryDepartmentDef,
  limit = 12
): Promise<DiscoveredCandidate[]> {
  const out: DiscoveredCandidate[] = [];
  const robots = await checkRobotsTxtForUrl('https://www.2merkato.com/directory');
  recordSourceRobotsAndStats('2merkato.com', robots.status, robots.summary, 0);
  if (!robots.allowed) return out;

  const relSet = new Set<string>();
  const pagesToCheck = ['https://www.2merkato.com/directory', 'https://www.2merkato.com/directory/528/'];
  for (const pageUrl of pagesToCheck) {
    if (relSet.size >= limit + 6) break;
    await throttleDomain('www.2merkato.com', 700);
    const res = await fetch(pageUrl, {
      signal: AbortSignal.timeout(7500),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
    });
    if (!res.ok) continue;
    const html = await res.text();
    const rels = html.match(/\/directory\/\d+-[a-z0-9-]+/gi) || [];
    for (const rel of rels) {
      relSet.add(rel);
    }
  }
  const rels = Array.from(relSet).slice(0, limit + 4);

  for (const rel of rels) {
    if (out.length >= limit) break;
    const itemUrl = `https://www.2merkato.com${rel}`;
    try {
      await throttleDomain('www.2merkato.com', 650);
      const r = await fetch(itemUrl, {
        signal: AbortSignal.timeout(7000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FinditEthioDiscoveryBot/1.0)' },
      });
      if (!r.ok) continue;
      const dHtml = await r.text();
      const rawTitle = stripHtmlTags(dHtml.match(/<title>([^<]+)<\/title>/i)?.[1] || '');
      const cleanTitle = rawTitle.replace(/\s*[-|]\s*2Merkato.*$/i, '').trim();
      if (!cleanTitle) continue;
      const phone = dHtml.match(/\+251[\s\d-]{8,15}|011[\s\d-]{6,10}|09\d{8}/)?.[0] || '';
      const desc = stripHtmlTags(dHtml.match(/name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1] || '');

      out.push({
        title: cleanTitle.slice(0, 175),
        titleAm: `${dept.labelAm} — ${cleanTitle.slice(0, 90)}`,
        description: desc || `Ethiopian service provider & enterprise listed on 2Merkato Business Directory.`,
        specs: [{ label: 'Portal', value: '2Merkato Directory' }],
        imageUrl: '',
        imageVerified: false,
        priceAmount: null,
        priceCurrency: 'ETB',
        sellerName: cleanTitle.slice(0, 100),
        sellerContact: phone,
        sourceName: '2Merkato Ethiopia',
        sourceDomain: '2merkato.com',
        sourceUrl: itemUrl,
        location: 'Addis Ababa, Ethiopia',
        listingType: dept.defaultListingType,
        sourceVerified: true,
        httpStatus: 200,
      });
      recordSourceRobotsAndStats('2merkato.com', robots.status, robots.summary, 1);
    } catch {
      // skip
    }
  }
  return out;
}

async function discoverFromDirectPublicSources(
  dept: DiscoveryDepartmentDef
): Promise<{
  candidates: DiscoveredCandidate[];
  sourcesTouched: Set<string>;
  errorNotes: string[];
}> {
  const candidates: DiscoveredCandidate[] = [];
  const sourcesTouched = new Set<string>();
  const errorNotes: string[] = [];

  const runAdapter = async (label: string, fn: () => Promise<DiscoveredCandidate[]>) => {
    try {
      const found = await fn();
      for (const item of found) {
        candidates.push(item);
        sourcesTouched.add(item.sourceDomain);
      }
    } catch (err) {
      errorNotes.push(`${label}: ${err instanceof Error ? err.message.slice(0, 100) : 'fetch error'}`);
    }
  };

  switch (dept.departmentSlug) {
    case 'home-living':
      await runAdapter('Fellow Home', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://fellowproducts.com',
          sourceName: 'Fellow Home & Brewing',
          location: 'International Supplier (Ships to Ethiopia)',
          dept,
          limit: 6,
        })
      );
      await runAdapter('Simplehuman Home', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.simplehuman.com',
          sourceName: 'Simplehuman Home',
          location: 'International Supplier',
          dept,
          limit: 4,
        })
      );
      await runAdapter('Sabahar Home', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://sabahar.com',
          sourceName: 'Sabahar Addis Ababa',
          location: 'Addis Ababa, Ethiopia',
          dept,
          limit: 3,
          filterFn: (p) => /towel|napkin|blanket|throw|table|pillow|bath|set/i.test(p.title + ' ' + (p.product_type || '')),
        })
      );
      await runAdapter('AddisBiz Home & Furniture', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/importers/furniture',
            'https://addisbiz.com/business-directory/importers/kitchen-items',
          ],
          dept,
          limit: 4,
        })
      );
      break;

    case 'health-household':
      await runAdapter('Ethique Care', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://ethique.com',
          sourceName: 'Ethique Personal Care',
          location: 'International Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter("Dr. Bronner's", () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.drbronner.com',
          sourceName: "Dr. Bronner's Household & Care",
          location: 'International Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter('AddisBiz Cosmetics & Medical', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/importers/cosmetics',
            'https://addisbiz.com/business-directory/importers/medical-equipment',
          ],
          dept,
          limit: 4,
        })
      );
      break;

    case 'digital-products':
      await runAdapter('Gumroad Digital', () => fetchGumroadDigitalProducts(dept, 12));
      break;

    case 'electronics-pc':
      await runAdapter('Keychron PC Gear', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.keychron.com',
          sourceName: 'Keychron PC Accessories',
          location: 'International Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter('Satechi Electronics', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://satechi.net',
          sourceName: 'Satechi Electronics & Hubs',
          location: 'International Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter('AddisBiz Computers', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/importers/computer-and-accessories',
            'https://addisbiz.com/business-directory/importers/electronics-parts',
          ],
          dept,
          limit: 4,
        })
      );
      break;

    case 'coffee-honey-wine':
      await runAdapter('Garden of Coffee Ethiopia', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.gardenofcoffee.com',
          sourceName: 'Garden of Coffee (Addis Ababa)',
          location: 'Addis Ababa, Ethiopia',
          dept,
          limit: 8,
        })
      );
      await runAdapter('AddisBiz Honey, Spices & Wine', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/exporters/coffee-roasted-coffee',
            'https://addisbiz.com/business-directory/exporters/honey',
            'https://addisbiz.com/business-directory/importers/beer-wine-liquor',
          ],
          dept,
          limit: 5,
        })
      );
      break;

    case 'vehicles-mobility':
      await runAdapter('Mekina.net Ethiopia', () => fetchMekinaVehicles(dept, 12));
      break;

    case 'real-estate':
      await runAdapter('Betoch.et Real Estate', () => fetchBetochRealEstate(dept, 12));
      break;

    case 'industrial-solar':
      await runAdapter('Renogy Solar', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.renogy.com',
          sourceName: 'Renogy Solar Power',
          location: 'International Solar Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter('Bluetti Power', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://www.bluettipower.com',
          sourceName: 'Bluetti Solar Generators',
          location: 'International Solar Supplier',
          dept,
          limit: 5,
        })
      );
      await runAdapter('AddisBiz Solar & Machinery', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/importers/solar-power-equipment',
            'https://addisbiz.com/business-directory/importers/generators-pumps',
          ],
          dept,
          limit: 4,
        })
      );
      break;

    case 'handmade-crafts':
      await runAdapter('Sabahar Ethiopian Crafts', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://sabahar.com',
          sourceName: 'Sabahar Ethiopian Artisan Studio',
          location: 'Addis Ababa, Ethiopia',
          dept,
          limit: 8,
        })
      );
      await runAdapter('AddisBiz Handicrafts', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/exporters/handicrafts-souvenirs-traditional-items',
            'https://addisbiz.com/business-directory/exporters/leather-and-leather-products',
          ],
          dept,
          limit: 5,
        })
      );
      break;

    case 'fashion-textiles':
      await runAdapter('Lemlem Artisan Fashion', () =>
        fetchShopifyPublicProducts({
          baseUrl: 'https://lemlem.com',
          sourceName: 'Lemlem Artisan Fashion',
          location: 'Ethiopia & Artisan Studios',
          dept,
          limit: 8,
        })
      );
      await runAdapter('AddisBiz Apparel & Textiles', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/exporters/traditional-clothes',
            'https://addisbiz.com/business-directory/exporters/apparel-clothing',
          ],
          dept,
          limit: 5,
        })
      );
      break;

    case 'local-services':
      await runAdapter('Ethiopian Yellow Pages', () => fetchEthiopianYellowPagesServices(dept, 4));
      await runAdapter('2Merkato Directory', () => fetch2MerkatoDirectoryServices(dept, 15));
      await runAdapter('AddisBiz Services', () =>
        fetchAddisBizCategorySuppliers({
          categoryUrls: [
            'https://addisbiz.com/business-directory/business-professional-services',
            'https://addisbiz.com/business-directory/information-technology',
          ],
          dept,
          limit: 6,
        })
      );
      break;
  }

  return { candidates, sourcesTouched, errorNotes };
}

// ===========================================================================
// LIVE PUBLIC WEB DISCOVERY + GOOGLE SEARCH GROUNDING + URL VERIFICATION
// ===========================================================================
async function discoverLiveCandidatesForDepartment(
  dept: DiscoveryDepartmentDef,
  existingCount: number
): Promise<{
  candidates: DiscoveredCandidate[];
  sourcesTouched: Set<string>;
  failedJobs: number;
  errorNotes: string[];
}> {
  const sourcesTouched = new Set<string>();
  const errorNotes: string[] = [];
  let failedJobs = 0;
  const results: DiscoveredCandidate[] = [];

  // Phase 1: Always run direct HTTP-200 public source crawlers (SSRF-safe, robots.txt checked)
  const direct = await discoverFromDirectPublicSources(dept);
  for (const s of direct.sourcesTouched) sourcesTouched.add(s);
  errorNotes.push(...direct.errorNotes);
  results.push(...direct.candidates);

  // Phase 2: Also run Gemini Google Search Grounding when key & quota allow
  const eligibility = ensureProviderEligible('gemini');
  if (!eligibility.ok) {
    if (results.length === 0) {
      failedJobs += 1;
      errorNotes.push(eligibility.reason || 'Gemini API key unavailable.');
    }
    return { candidates: results, sourcesTouched, failedJobs, errorNotes };
  }

  if (results.length >= 10) {
    return { candidates: results, sourcesTouched, failedJobs, errorNotes };
  }

  const ai = createGeminiClient((process.env.GEMINI_API_KEY || '').trim());
  const needed = Math.max(4, Math.min(10, 12 - Math.min(existingCount + results.length, 8)));

  const prompt = `
Find ${needed} REAL, CURRENT, PUBLICLY ACCESSIBLE product or service listings using Google Search for the marketplace category "${dept.label}" (${dept.labelAm}).

SEARCH FOCUS:
${dept.searchTopics.map((q, i) => `${i + 1}. ${q}`).join('\n')}

STRICT TRUTHFULNESS & VERIFICATION RULES:
- Return ONLY real listings, storefronts, or supplier pages actually returned by Google Search grounding.
- NEVER invent a seller name, phone number, email, price, stock status, or image URL.
- If exact numeric price is NOT published on the source page, set "priceAmount": null.
- If no seller contact phone/handle is explicitly published on the public page, set "sellerContact": "".
- Never fabricate image URLs: leave "imageUrl": "" unless you directly observed an actual HTTPS image URL from the grounded page.
- For Digital Products, strictly set "listingType": "digital". For Local Services, set "listingType": "service". Otherwise "${dept.defaultListingType}".

Respond ONLY with valid JSON:
{
  "items": [
    {
      "title": "string",
      "titleAm": "string",
      "description": "concise 1-2 sentence real factual summary",
      "priceAmount": number or null,
      "priceCurrency": "ETB" | "USD" | "EUR",
      "sellerName": "real merchant/shop/brand name from source",
      "sellerContact": "only if explicitly published on source else empty string",
      "sourceName": "site name",
      "sourceUrl": "https://...",
      "imageUrl": "https://... or empty string",
      "location": "Addis Ababa, Ethiopia (or real city/country)",
      "listingType": "${dept.defaultListingType}",
      "specs": [{"label": "string", "value": "string"}]
    }
  ]
}
`.trim();

  let groundingChunks: Array<{ web?: { uri?: string; title?: string } }> = [];
  let parsedItems: RawGroundedCandidate[] = [];

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        systemInstruction:
          'You are FINDIT ETHIO Live Product Discovery Agent. Return strictly verified real URLs, never fabricated sellers, prices, or contacts.',
      },
    });

    const tokens = Math.round((prompt.length + (response.text?.length || 0)) / 4);
    logAiUsage({
      providerId: 'gemini',
      taskType: 'live_daily_discovery',
      modelName: 'gemini-4-hydrogen',
      tokensUsed: tokens,
      costUsd: tokens * 0.0000025,
      status: 'success',
    });

    groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const parsed = extractJsonArrayOrObject<{ items?: RawGroundedCandidate[] }>(response.text ?? '');
    if (Array.isArray(parsed?.items)) {
      parsedItems = parsed.items;
    }
    sourcesTouched.add('google_search_grounding');
  } catch (err) {
    const msg = err instanceof Error ? err.message.slice(0, 140) : 'Unknown error';
    errorNotes.push(`[${dept.label}] Grounding skipped: ${msg}`);
    if (results.length === 0) {
      failedJobs += 1;
    }
    logAiUsage({
      providerId: 'gemini',
      taskType: 'live_daily_discovery',
      modelName: 'gemini-4-hydrogen',
      tokensUsed: 0,
      costUsd: 0,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    return { candidates: results, sourcesTouched, failedJobs, errorNotes };
  }

  const groundedChunkMap = new Map<string, { uri: string; title: string }>();
  for (const ch of groundingChunks) {
    const uri = (ch.web?.uri || '').trim();
    if (!uri) continue;
    try {
      const parsed = new URL(uri);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        groundedChunkMap.set(canonicalizeDiscoveryUrl(uri), {
          uri,
          title: (ch.web?.title || '').trim(),
        });
      }
    } catch {
      // ignore invalid
    }
  }

  const combinedQueue: RawGroundedCandidate[] = [...parsedItems];
  for (const [, chunk] of groundedChunkMap) {
    if (combinedQueue.length >= 12) break;
    const alreadyInList = combinedQueue.some(
      (item) => item.sourceUrl && canonicalizeDiscoveryUrl(item.sourceUrl) === canonicalizeDiscoveryUrl(chunk.uri)
    );
    if (!alreadyInList && chunk.title && !/google\.com\/search/i.test(chunk.uri)) {
      combinedQueue.push({
        title: chunk.title.slice(0, 160),
        sourceUrl: chunk.uri,
        listingType: dept.defaultListingType,
      });
    }
  }

  for (const cand of combinedQueue.slice(0, 12)) {
    const rawUrl = (cand.sourceUrl || '').trim();
    if (!rawUrl || !rawUrl.startsWith('http')) continue;

    const robots = await checkRobotsTxtForUrl(rawUrl);
    if (!robots.allowed) {
      errorNotes.push(`Skipped ${rawUrl}: ${robots.summary}`);
      continue;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = await assertSafeExternalUrl(rawUrl);
    } catch {
      continue;
    }

    const host = parsedUrl.hostname.toLowerCase().replace(/^www\./, '');
    const connector = identifyConnectorFromUrl(rawUrl);
    sourcesTouched.add(connector.id === 'web_source' ? host : connector.id);
    recordSourceRobotsAndStats(host, robots.status, robots.summary, 0);

    await throttleDomain(parsedUrl.hostname, 900);
    let httpOk = false;
    let httpStatus = 0;
    let metaTitle = '';
    let metaDesc = '';
    let metaImage = '';
    let metaPrice: number | null = null;
    let metaCurr = '';
    let metaSeller = '';
    let metaSpecs: Array<{ label: string; value: string }> = [];

    try {
      const meta = await fetchExternalProductMetadata(rawUrl);
      if (meta.fetchStatus === 'ok') {
        httpOk = true;
        httpStatus = 200;
        metaTitle = meta.title;
        metaDesc = meta.description;
        metaImage = meta.images[0] || '';
        metaPrice = meta.price;
        metaCurr = meta.currency;
        metaSeller = meta.sellerName;
        metaSpecs = meta.specs;
      } else {
        const statusMatch = meta.fetchNote.match(/HTTP\s+(\d{3})/i);
        httpStatus = statusMatch ? Number(statusMatch[1]) : 403;
        if (httpStatus === 404 || httpStatus === 410) continue;
      }
    } catch {
      httpStatus = 0;
    }

    const isGroundedChunk = groundedChunkMap.has(canonicalizeDiscoveryUrl(rawUrl));
    if (!httpOk && !isGroundedChunk) continue;

    const cleanTitle = (cand.title || metaTitle || '').trim().slice(0, 190);
    if (!cleanTitle || cleanTitle.length < 4) continue;
    if (/404|not found|page doesn't exist|access denied|just a moment/i.test(cleanTitle)) continue;

    const candidateImage = (metaImage || cand.imageUrl || '').trim();
    const safeImageUrl =
      candidateImage.startsWith('https://') || candidateImage.startsWith('http://') ? candidateImage.slice(0, 950) : '';

    const finalPriceAmount =
      metaPrice !== null && metaPrice > 0
        ? metaPrice
        : typeof cand.priceAmount === 'number' && Number.isFinite(cand.priceAmount) && cand.priceAmount > 0
          ? cand.priceAmount
          : null;
    const finalCurrency = (metaCurr || cand.priceCurrency || 'ETB').toUpperCase();

    const listingType: DiscoveryListingType =
      dept.departmentSlug === 'digital-products'
        ? 'digital'
        : dept.departmentSlug === 'local-services'
          ? 'service'
          : cand.listingType === 'digital' || cand.listingType === 'service'
            ? cand.listingType
            : dept.defaultListingType;

    const cleanSeller = (metaSeller || cand.sellerName || cand.sourceName || host).trim().slice(0, 110);
    const cleanSourceName = (cand.sourceName || (connector.id !== 'web_source' ? connector.name : host)).trim().slice(0, 110);

    results.push({
      title: cleanTitle,
      titleAm: (cand.titleAm || '').trim().slice(0, 210),
      description: (cand.description || metaDesc || `Publicly listed under ${dept.label} via ${cleanSourceName}.`)
        .trim()
        .slice(0, 1500),
      specs:
        metaSpecs.length > 0
          ? metaSpecs
          : Array.isArray(cand.specs)
            ? cand.specs
                .filter((s) => s?.label && s?.value)
                .slice(0, 5)
                .map((s) => ({ label: String(s.label).trim().slice(0, 40), value: String(s.value).trim().slice(0, 80) }))
            : [],
      imageUrl: safeImageUrl,
      imageVerified: Boolean(metaImage),
      priceAmount: finalPriceAmount,
      priceCurrency: finalCurrency === 'USD' || finalCurrency === 'EUR' ? finalCurrency : 'ETB',
      sellerName: cleanSeller,
      sellerContact: (cand.sellerContact || '').trim().slice(0, 100),
      sourceName: cleanSourceName,
      sourceDomain: host,
      sourceUrl: rawUrl,
      location: (cand.location || 'Addis Ababa, Ethiopia').trim().slice(0, 90),
      listingType,
      sourceVerified: httpOk,
      httpStatus: httpStatus || (isGroundedChunk ? 200 : 0),
    });

    if (httpOk) {
      recordSourceRobotsAndStats(host, robots.status, robots.summary, 1);
    }
  }

  return { candidates: results, sourcesTouched, failedJobs, errorNotes };
}

// ===========================================================================
// EXPIRATION / LIVENESS CHECKER FOR EXISTING APPROVED ITEMS
// ===========================================================================
export async function checkAndExpireStaleDiscoveries(maxToCheck = 15): Promise<number> {
  const candidates = db
    .prepare(
      `SELECT id, source_url, status
       FROM discovery_items
       WHERE status IN ('approved', 'pending_review')
       ORDER BY last_verified_at ASC
       LIMIT ?`
    )
    .all(maxToCheck) as Array<{ id: number; source_url: string; status: string }>;

  let expiredCount = 0;
  for (const row of candidates) {
    try {
      const parsed = await assertSafeExternalUrl(row.source_url);
      await throttleDomain(parsed.hostname, 600);
      const res = await fetch(parsed.toString(), {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(5000),
        headers: { 'User-Agent': 'FinditEthioDiscoveryBot/1.0' },
      });
      if (res.status === 404 || res.status === 410) {
        db.prepare(
          `UPDATE discovery_items
           SET status = 'expired', http_status = ?, freshness_label = 'Expired (404/Removed)', updated_at = datetime('now')
           WHERE id = ?`
        ).run(res.status, row.id);
        db.prepare(
          `INSERT INTO discovery_approvals (discovery_item_id, action, previous_status, new_status, admin_name, notes)
           VALUES (?, 'expire', ?, 'expired', 'Automated Verifier', 'Source URL returned HTTP ' || ?)`
        ).run(row.id, row.status, String(res.status));
        expiredCount += 1;
      } else {
        db.prepare(
          `UPDATE discovery_items
           SET last_verified_at = datetime('now'), freshness_label = 'Verified today', updated_at = datetime('now')
           WHERE id = ?`
        ).run(row.id);
      }
    } catch {
      // Transient network hiccup — do not wrongly expire
    }
  }
  return expiredCount;
}

// ===========================================================================
// ORCHESTRATED DAILY / MANUAL DISCOVERY RUNNER
// ===========================================================================
let activeDiscoveryRunPromise: Promise<DiscoveryRun> | null = null;

export async function runLiveDiscoveryCycle(params: {
  triggerType: 'scheduled' | 'manual';
  departmentSlug?: string;
  autoApproveVerified?: boolean;
}): Promise<DiscoveryRun> {
  if (activeDiscoveryRunPromise) {
    return activeDiscoveryRunPromise;
  }

  activeDiscoveryRunPromise = (async (): Promise<DiscoveryRun> => {
    ensureDiscoverySourcesSeeded();
    const control = db.prepare('SELECT is_paused, schedule_hours FROM discovery_control_state WHERE id = 1').get() as
      | { is_paused: number; schedule_hours: number }
      | undefined;

    const runId = `run_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;
    const deptFilter = (params.departmentSlug || 'all').trim().toLowerCase();

    if (params.triggerType === 'scheduled' && control?.is_paused) {
      db.prepare(
        `INSERT INTO discovery_runs (id, status, trigger_type, department_filter, finished_at, notes)
         VALUES (?, 'paused', 'scheduled', ?, datetime('now'), 'Skipped scheduled run because discovery is paused by Admin.')`
      ).run(runId, deptFilter);
      return db.prepare('SELECT * FROM discovery_runs WHERE id = ?').get(runId) as DiscoveryRun;
    }

    db.prepare(
      `INSERT INTO discovery_runs (id, status, trigger_type, department_filter)
       VALUES (?, 'running', ?, ?)`
    ).run(runId, params.triggerType, deptFilter);

    const targetDepts =
      deptFilter && deptFilter !== 'all'
        ? DISCOVERY_DEPARTMENTS.filter((d) => d.departmentSlug === deptFilter)
        : DISCOVERY_DEPARTMENTS;

    const rates = getCurrentRates();
    const allTouchedSources = new Set<string>();
    let itemsFound = 0;
    let itemsVerified = 0;
    let duplicatesSkipped = 0;
    let failedJobs = 0;
    const errorNotes: string[] = [];

    // Expire any confirmed 404/410 old items first
    const expiredRemoved = await checkAndExpireStaleDiscoveries(12);

    const insertStmt = db.prepare(`
      INSERT INTO discovery_items (
        doc_id, slug, department_slug, department_name, department_name_am, category_slug,
        title, title_am, description, specs_json, image_url, image_verified,
        price_amount, price_currency, price_etb, price_display,
        seller_name, seller_contact, source_name, source_domain, source_url, canonical_url,
        canonical_url_hash, normalized_title_hash, location, listing_type,
        source_verified, http_status, freshness_label, status, expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '+14 days'))
    `);

    for (const dept of targetDepts) {
      const existingApproved = (
        db
          .prepare(
            `SELECT COUNT(*) as c FROM discovery_items
             WHERE department_slug = ? AND status = 'approved'`
          )
          .get(dept.departmentSlug) as { c: number }
      ).c;

      const batch = await discoverLiveCandidatesForDepartment(dept, existingApproved);
      for (const s of batch.sourcesTouched) allTouchedSources.add(s);
      failedJobs += batch.failedJobs;
      errorNotes.push(...batch.errorNotes.slice(0, 3));

      for (const item of batch.candidates) {
        itemsFound += 1;
        const canonicalUrl = canonicalizeDiscoveryUrl(item.sourceUrl);
        const canonicalHash = sha256Short(canonicalUrl);
        const titleHash = normalizeTitleHash(item.title, item.sourceDomain);

        const dupRow = db
          .prepare(
            `SELECT id FROM discovery_items
             WHERE (canonical_url_hash = ? OR normalized_title_hash = ?)
               AND status NOT IN ('rejected', 'expired')
             LIMIT 1`
          )
          .get(canonicalHash, titleHash) as { id: number } | undefined;

        if (dupRow) {
          duplicatesSkipped += 1;
          db.prepare(
            `UPDATE discovery_items
             SET last_verified_at = datetime('now'), freshness_label = 'Verified today', updated_at = datetime('now')
             WHERE id = ?`
          ).run(dupRow.id);
          continue;
        }

        const priceFormatted = formatPriceDisplay(item.priceAmount, item.priceCurrency, rates);
        const slug = makeDiscoverySlug(item.title, dept.departmentSlug);
        const docId = `disc_${sha256Short(canonicalUrl).slice(0, 16)}_${crypto.randomBytes(2).toString('hex')}`;

        // Default status strictly enters approval queue ('pending_review') per Section 7,
        // unless caller explicitly passed autoApproveVerified for HTTP-200 verified items.
        const initialStatus: DiscoveryItemStatus =
          params.autoApproveVerified && item.sourceVerified ? 'approved' : 'pending_review';

        const res = insertStmt.run(
          docId,
          slug,
          dept.departmentSlug,
          dept.label,
          dept.labelAm,
          dept.primaryCategorySlug,
          item.title,
          item.titleAm,
          item.description,
          JSON.stringify(item.specs),
          item.imageUrl,
          item.imageVerified ? 1 : 0,
          item.priceAmount,
          item.priceCurrency,
          priceFormatted.priceEtb,
          priceFormatted.display,
          item.sellerName,
          item.sellerContact,
          item.sourceName,
          item.sourceDomain,
          item.sourceUrl,
          canonicalUrl,
          canonicalHash,
          titleHash,
          item.location,
          item.listingType,
          item.sourceVerified ? 1 : 0,
          item.httpStatus || 200,
          item.sourceVerified ? 'Verified today' : 'Indexed today (pending source verify)',
          initialStatus
        );

        const insertedId = Number(res.lastInsertRowid);
        itemsVerified += 1;
        if (initialStatus === 'approved') {
          db.prepare(
            `INSERT INTO discovery_approvals (discovery_item_id, action, previous_status, new_status, admin_name, notes)
             VALUES (?, 'approve', 'pending_review', 'approved', 'Verified Ingestion', 'Auto-verified HTTP 200 public listing')`
          ).run(insertedId);
        }
      }
    }

    const finalStatus = failedJobs > 0 && itemsVerified === 0 ? 'failed' : 'completed';
    db.prepare(
      `UPDATE discovery_runs
       SET finished_at = datetime('now'), status = ?, sources_checked = ?, items_found = ?, items_verified = ?,
           duplicates_skipped = ?, expired_removed = ?, failed_jobs = ?, error_summary = ?,
           notes = ?
       WHERE id = ?`
    ).run(
      finalStatus,
      allTouchedSources.size,
      itemsFound,
      itemsVerified,
      duplicatesSkipped,
      expiredRemoved,
      failedJobs,
      errorNotes.slice(0, 6).join(' | ').slice(0, 800),
      `Processed ${targetDepts.length} department(s): +${itemsVerified} new discoveries (${duplicatesSkipped} duplicates skipped).`,
      runId
    );

    if (params.triggerType === 'scheduled') {
      db.prepare(
        `UPDATE discovery_control_state
         SET last_scheduled_run_at = datetime('now'),
             next_scheduled_run_at = datetime('now', '+' || schedule_hours || ' hours'),
             updated_at = datetime('now')
         WHERE id = 1`
      ).run();
    }

    return db.prepare('SELECT * FROM discovery_runs WHERE id = ?').get(runId) as DiscoveryRun;
  })().finally(() => {
    activeDiscoveryRunPromise = null;
  });

  return activeDiscoveryRunPromise;
}

// ===========================================================================
// QUERY & MODERATION HELPERS
// ===========================================================================
function mapDiscoveryRow(row: Record<string, unknown>): DiscoveryItem {
  let specs: Array<{ label: string; value: string }> = [];
  try {
    const parsed = JSON.parse(String(row.specs_json || '[]'));
    if (Array.isArray(parsed)) specs = parsed;
  } catch {
    specs = [];
  }
  return {
    id: Number(row.id),
    doc_id: String(row.doc_id),
    slug: String(row.slug),
    department_slug: String(row.department_slug),
    department_name: String(row.department_name),
    department_name_am: String(row.department_name_am || ''),
    category_slug: String(row.category_slug),
    title: String(row.title),
    title_am: String(row.title_am || ''),
    description: String(row.description || ''),
    specs,
    image_url: String(row.image_url || ''),
    image_verified: Boolean(row.image_verified),
    price_amount: row.price_amount !== null && row.price_amount !== undefined ? Number(row.price_amount) : null,
    price_currency: String(row.price_currency || 'ETB'),
    price_etb: row.price_etb !== null && row.price_etb !== undefined ? Number(row.price_etb) : null,
    price_display: String(row.price_display || 'Price not published by source'),
    seller_name: String(row.seller_name || ''),
    seller_contact: String(row.seller_contact || ''),
    source_name: String(row.source_name || ''),
    source_domain: String(row.source_domain || ''),
    source_url: String(row.source_url || ''),
    canonical_url: String(row.canonical_url || ''),
    location: String(row.location || 'Ethiopia'),
    listing_type: (row.listing_type as DiscoveryListingType) || 'physical',
    source_verified: Boolean(row.source_verified),
    http_status: Number(row.http_status || 200),
    freshness_label: String(row.freshness_label || 'Verified today'),
    status: (row.status as DiscoveryItemStatus) || 'pending_review',
    duplicate_of_id: row.duplicate_of_id ? Number(row.duplicate_of_id) : null,
    invite_sent_at: row.invite_sent_at ? String(row.invite_sent_at) : null,
    seller_verification_requested: Boolean(row.seller_verification_requested),
    click_count: Number(row.click_count || 0),
    search_impressions: Number(row.search_impressions || 0),
    discovered_at: String(row.discovered_at || ''),
    last_verified_at: String(row.last_verified_at || ''),
    expires_at: row.expires_at ? String(row.expires_at) : null,
    created_at: String(row.created_at || ''),
  };
}

export function getPublicDepartmentSummaries(): DiscoveryDepartmentSummary[] {
  ensureDiscoverySourcesSeeded();
  const counts = db
    .prepare(
      `SELECT department_slug,
              SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
              SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END) as pending_count,
              MAX(CASE WHEN status = 'approved' THEN last_verified_at ELSE NULL END) as last_updated_at
       FROM discovery_items
       GROUP BY department_slug`
    )
    .all() as Array<{
    department_slug: string;
    approved_count: number;
    pending_count: number;
    last_updated_at: string | null;
  }>;

  const map = new Map(counts.map((c) => [c.department_slug, c]));
  return DISCOVERY_DEPARTMENTS.map((d) => {
    const c = map.get(d.departmentSlug);
    return {
      department_slug: d.departmentSlug,
      department_name: d.label,
      department_name_am: d.labelAm,
      category_slugs_csv: d.categorySlugsCsv,
      approved_count: Math.min(10, Number(c?.approved_count || 0)),
      pending_count: Number(c?.pending_count || 0),
      target_count: 10,
      last_updated_at: c?.last_updated_at || null,
    };
  });
}

export function queryPublicDiscoveryItems(params: {
  departmentSlug?: string;
  sort?: string;
  listingType?: string;
  location?: string;
  verifiedOnly?: boolean;
  q?: string;
  limit?: number;
}): {
  department: DiscoveryDepartmentDef | null;
  items: DiscoveryItem[];
  lastUpdatedAt: string | null;
  totalAvailable: number;
} {
  ensureDiscoverySourcesSeeded();
  const dept = params.departmentSlug ? resolveDepartmentBySlugOrCsv(params.departmentSlug) : null;
  const whereParts: string[] = ["status = 'approved'"];
  const args: unknown[] = [];

  if (dept) {
    whereParts.push('department_slug = ?');
    args.push(dept.departmentSlug);
  }
  if (params.listingType && ['physical', 'digital', 'service'].includes(params.listingType)) {
    whereParts.push('listing_type = ?');
    args.push(params.listingType);
  }
  if (params.location && params.location !== 'All') {
    whereParts.push('LOWER(location) LIKE ?');
    args.push(`%${params.location.trim().toLowerCase()}%`);
  }
  if (params.verifiedOnly) {
    whereParts.push('source_verified = 1');
  }
  if (params.q && params.q.trim()) {
    const like = `%${params.q.trim().toLowerCase()}%`;
    whereParts.push('(LOWER(title) LIKE ? OR LOWER(title_am) LIKE ? OR LOWER(description) LIKE ? OR LOWER(source_name) LIKE ?)');
    args.push(like, like, like, like);
  }

  let orderSql = 'last_verified_at DESC, id DESC';
  if (params.sort === 'price_asc') {
    orderSql = 'CASE WHEN price_etb IS NULL THEN 1 ELSE 0 END ASC, price_etb ASC, last_verified_at DESC';
  } else if (params.sort === 'price_desc') {
    orderSql = 'CASE WHEN price_etb IS NULL THEN 1 ELSE 0 END ASC, price_etb DESC, last_verified_at DESC';
  } else if (params.sort === 'verified') {
    orderSql = 'source_verified DESC, last_verified_at DESC';
  }

  const cap = Math.max(1, Math.min(110, Number(params.limit || (dept ? 10 : 50))));
  const rows = db
    .prepare(
      `SELECT * FROM discovery_items
       WHERE ${whereParts.join(' AND ')}
       ORDER BY ${orderSql}
       LIMIT ?`
    )
    .all(...args, cap) as Array<Record<string, unknown>>;

  const totalRow = db
    .prepare(`SELECT COUNT(*) as c, MAX(last_verified_at) as latest FROM discovery_items WHERE ${whereParts.join(' AND ')}`)
    .get(...args) as { c: number; latest: string | null };

  return {
    department: dept,
    items: rows.map(mapDiscoveryRow),
    lastUpdatedAt: totalRow?.latest || null,
    totalAvailable: Number(totalRow?.c || 0),
  };
}

export function getPublicDiscoveryItemBySlugOrId(key: string): {
  item: DiscoveryItem | null;
  similar: DiscoveryItem[];
} {
  const clean = decodeURIComponent(key || '').trim();
  if (!clean) return { item: null, similar: [] };
  const numeric = Number(clean);
  const row = (
    Number.isInteger(numeric) && numeric > 0 && String(numeric) === clean
      ? db.prepare("SELECT * FROM discovery_items WHERE id = ? AND status = 'approved'").get(numeric)
      : db.prepare("SELECT * FROM discovery_items WHERE (LOWER(slug) = LOWER(?) OR doc_id = ?) AND status = 'approved'").get(clean, clean)
  ) as Record<string, unknown> | undefined;

  if (!row) return { item: null, similar: [] };
  const item = mapDiscoveryRow(row);
  const similarRows = db
    .prepare(
      `SELECT * FROM discovery_items
       WHERE department_slug = ? AND id != ? AND status = 'approved'
       ORDER BY source_verified DESC, last_verified_at DESC
       LIMIT 4`
    )
    .all(item.department_slug, item.id) as Array<Record<string, unknown>>;

  return { item, similar: similarRows.map(mapDiscoveryRow) };
}

export function recordDiscoveryClick(id: number): void {
  db.prepare('UPDATE discovery_items SET click_count = click_count + 1 WHERE id = ?').run(id);
}

export function moderateDiscoveryItem(params: {
  id: number;
  action: 'approve' | 'reject' | 'duplicate' | 'verify_seller' | 'invite_seller' | 'expire';
  adminName: string;
  notes?: string;
}): DiscoveryItem | null {
  const row = db.prepare('SELECT * FROM discovery_items WHERE id = ?').get(params.id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const prevStatus = String(row.status);
  let nextStatus = prevStatus;

  if (params.action === 'approve') {
    nextStatus = 'approved';
    db.prepare(
      `UPDATE discovery_items
       SET status = 'approved', last_verified_at = datetime('now'), freshness_label = 'Approved today', updated_at = datetime('now')
       WHERE id = ?`
    ).run(params.id);
  } else if (params.action === 'reject') {
    nextStatus = 'rejected';
    db.prepare(`UPDATE discovery_items SET status = 'rejected', updated_at = datetime('now') WHERE id = ?`).run(params.id);
  } else if (params.action === 'duplicate') {
    nextStatus = 'duplicate';
    db.prepare(`UPDATE discovery_items SET status = 'duplicate', updated_at = datetime('now') WHERE id = ?`).run(params.id);
  } else if (params.action === 'expire') {
    nextStatus = 'expired';
    db.prepare(
      `UPDATE discovery_items SET status = 'expired', freshness_label = 'Expired / Removed', updated_at = datetime('now') WHERE id = ?`
    ).run(params.id);
  } else if (params.action === 'verify_seller') {
    db.prepare(
      `UPDATE discovery_items SET seller_verification_requested = 1, updated_at = datetime('now') WHERE id = ?`
    ).run(params.id);
  } else if (params.action === 'invite_seller') {
    db.prepare(
      `UPDATE discovery_items SET invite_sent_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`
    ).run(params.id);
  }

  db.prepare(
    `INSERT INTO discovery_approvals (discovery_item_id, action, previous_status, new_status, admin_name, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(params.id, params.action, prevStatus, nextStatus, params.adminName, (params.notes || '').slice(0, 300));

  const updated = db.prepare('SELECT * FROM discovery_items WHERE id = ?').get(params.id) as Record<string, unknown>;
  return mapDiscoveryRow(updated);
}

export function batchApproveVerifiedDiscoveries(maxPerDepartment = 10, adminName = 'Admin'): number {
  let approvedTotal = 0;
  for (const dept of DISCOVERY_DEPARTMENTS) {
    const currentApproved = (
      db
        .prepare("SELECT COUNT(*) as c FROM discovery_items WHERE department_slug = ? AND status = 'approved'")
        .get(dept.departmentSlug) as { c: number }
    ).c;
    const room = Math.max(0, maxPerDepartment - currentApproved);
    if (room === 0) continue;

    const pendingVerified = db
      .prepare(
        `SELECT id FROM discovery_items
         WHERE department_slug = ? AND status = 'pending_review' AND source_verified = 1
         ORDER BY CASE WHEN price_amount IS NOT NULL AND price_amount > 0 THEN 0 ELSE 1 END ASC, image_verified DESC, id ASC
         LIMIT ?`
      )
      .all(dept.departmentSlug, room) as Array<{ id: number }>;

    for (const row of pendingVerified) {
      moderateDiscoveryItem({
        id: row.id,
        action: 'approve',
        adminName,
        notes: 'Batch approved verified HTTP-200 discovery',
      });
      approvedTotal += 1;
    }
  }
  return approvedTotal;
}

export function getAdminDiscoveryControlOverview(): DiscoveryControlOverview {
  ensureDiscoverySourcesSeeded();
  const controlRow = db
    .prepare('SELECT is_paused, schedule_hours, last_scheduled_run_at, next_scheduled_run_at FROM discovery_control_state WHERE id = 1')
    .get() as
    | {
        is_paused: number;
        schedule_hours: number;
        last_scheduled_run_at: string | null;
        next_scheduled_run_at: string | null;
      }
    | undefined;

  const todayCountRow = db
    .prepare(
      `SELECT
         SUM(CASE WHEN date(discovered_at) = date('now') AND status != 'rejected' THEN 1 ELSE 0 END) as total_today,
         SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END) as pending_count,
         SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
         SUM(CASE WHEN status = 'duplicate' THEN 1 ELSE 0 END) as duplicate_count,
         SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) as expired_count
       FROM discovery_items`
    )
    .get() as Record<string, number | null>;

  const sourcesRows = db.prepare('SELECT * FROM discovery_sources ORDER BY total_verified DESC, name ASC').all() as Array<
    Record<string, unknown>
  >;
  const runsRows = db.prepare('SELECT * FROM discovery_runs ORDER BY started_at DESC LIMIT 20').all() as Array<
    Record<string, unknown>
  >;

  const failedJobsTotal = runsRows.reduce((acc, r) => acc + Number(r.failed_jobs || 0), 0);

  const pendingRows = db
    .prepare("SELECT * FROM discovery_items WHERE status = 'pending_review' ORDER BY source_verified DESC, id DESC LIMIT 120")
    .all() as Array<Record<string, unknown>>;
  const approvedRows = db
    .prepare("SELECT * FROM discovery_items WHERE status = 'approved' ORDER BY last_verified_at DESC, id DESC LIMIT 120")
    .all() as Array<Record<string, unknown>>;
  const expiredOrRejectedRows = db
    .prepare("SELECT * FROM discovery_items WHERE status IN ('expired', 'duplicate', 'rejected') ORDER BY updated_at DESC LIMIT 60")
    .all() as Array<Record<string, unknown>>;

  const mostClickedRows = db
    .prepare("SELECT * FROM discovery_items WHERE status = 'approved' ORDER BY click_count DESC, id DESC LIMIT 10")
    .all() as Array<Record<string, unknown>>;

  const topSearchRows = db
    .prepare(
      `SELECT LOWER(TRIM(query_text)) as query, COUNT(*) as count
       FROM user_events
       WHERE event_type = 'search' AND TRIM(query_text) != ''
       GROUP BY LOWER(TRIM(query_text))
       ORDER BY count DESC
       LIMIT 12`
    )
    .all() as Array<{ query: string; count: number }>;

  const approvalsRows = db
    .prepare(
      `SELECT a.*, i.title as item_title, i.department_name as department_name
       FROM discovery_approvals a
       LEFT JOIN discovery_items i ON i.id = a.discovery_item_id
       ORDER BY a.id DESC
       LIMIT 30`
    )
    .all() as Array<Record<string, unknown>>;

  const sources: DiscoverySource[] = sourcesRows.map((s) => ({
    id: String(s.id),
    name: String(s.name),
    domain: String(s.domain),
    base_url: String(s.base_url),
    country: String(s.country || 'Ethiopia'),
    category_focus: String(s.category_focus || ''),
    source_type: String(s.source_type || 'public_web'),
    robots_status: (s.robots_status as DiscoverySource['robots_status']) || 'unchecked',
    robots_rules_summary: String(s.robots_rules_summary || ''),
    robots_checked_at: s.robots_checked_at ? String(s.robots_checked_at) : null,
    enabled: Boolean(s.enabled),
    rate_limit_ms: Number(s.rate_limit_ms || 1200),
    total_checked: Number(s.total_checked || 0),
    total_verified: Number(s.total_verified || 0),
    last_error: String(s.last_error || ''),
    last_checked_at: s.last_checked_at ? String(s.last_checked_at) : null,
  }));

  const recentRuns: DiscoveryRun[] = runsRows.map((r) => ({
    id: String(r.id),
    started_at: String(r.started_at),
    finished_at: r.finished_at ? String(r.finished_at) : null,
    status: (r.status as DiscoveryRun['status']) || 'completed',
    trigger_type: (r.trigger_type as DiscoveryRun['trigger_type']) || 'manual',
    department_filter: String(r.department_filter || 'all'),
    sources_checked: Number(r.sources_checked || 0),
    items_found: Number(r.items_found || 0),
    items_verified: Number(r.items_verified || 0),
    duplicates_skipped: Number(r.duplicates_skipped || 0),
    expired_removed: Number(r.expired_removed || 0),
    failed_jobs: Number(r.failed_jobs || 0),
    error_summary: String(r.error_summary || ''),
    notes: String(r.notes || ''),
  }));

  const recentApprovals: DiscoveryApprovalRecord[] = approvalsRows.map((a) => ({
    id: Number(a.id),
    discovery_item_id: Number(a.discovery_item_id),
    item_title: a.item_title ? String(a.item_title) : '',
    department_name: a.department_name ? String(a.department_name) : '',
    action: String(a.action),
    previous_status: String(a.previous_status),
    new_status: String(a.new_status),
    admin_name: String(a.admin_name),
    notes: String(a.notes || ''),
    created_at: String(a.created_at),
  }));

  return {
    controlState: {
      is_paused: Boolean(controlRow?.is_paused),
      schedule_hours: Number(controlRow?.schedule_hours || 24),
      last_scheduled_run_at: controlRow?.last_scheduled_run_at || null,
      next_scheduled_run_at: controlRow?.next_scheduled_run_at || null,
      gemini_configured: ensureProviderEligible('gemini').ok,
    },
    metrics: {
      totalDiscoveriesToday: Number(todayCountRow?.total_today || 0),
      pendingApprovals: Number(todayCountRow?.pending_count || 0),
      approvedDiscoveries: Number(todayCountRow?.approved_count || 0),
      duplicatesDetected: Number(todayCountRow?.duplicate_count || 0),
      expiredListings: Number(todayCountRow?.expired_count || 0),
      sourcesChecked: sources.filter((s) => s.total_checked > 0 || s.last_checked_at).length,
      failedJobs: failedJobsTotal,
    },
    departmentBreakdown: getPublicDepartmentSummaries(),
    pendingItems: pendingRows.map(mapDiscoveryRow),
    approvedItems: approvedRows.map(mapDiscoveryRow),
    expiredOrRejectedItems: expiredOrRejectedRows.map(mapDiscoveryRow),
    sources,
    recentRuns,
    recentApprovals,
    mostClickedDiscoveries: mostClickedRows.map(mapDiscoveryRow),
    mostSearchedProducts: topSearchRows,
  };
}

let discoveryCronStarted = false;
let onDiscoveryCompletedHook: ((run: DiscoveryRun) => void) | null = null;

export function setOnDiscoveryCompletedHook(cb: (run: DiscoveryRun) => void): void {
  onDiscoveryCompletedHook = cb;
}

function runScheduledDiscoveryIfDue(): void {
  try {
    const state = db
      .prepare('SELECT is_paused, schedule_hours, last_scheduled_run_at FROM discovery_control_state WHERE id = 1')
      .get() as
      | { is_paused: number; schedule_hours: number; last_scheduled_run_at: string | null }
      | undefined;
    if (!state || state.is_paused) return;

    const hours = Math.max(1, Number(state.schedule_hours || 24));
    const lastMs = state.last_scheduled_run_at ? Date.parse(state.last_scheduled_run_at + 'Z') : 0;
    if (!lastMs || Date.now() - lastMs >= hours * 60 * 60 * 1000) {
      runLiveDiscoveryCycle({ triggerType: 'scheduled', autoApproveVerified: true })
        .then((run) => {
          if (onDiscoveryCompletedHook) onDiscoveryCompletedHook(run);
        })
        .catch((err) => {
          console.error('Scheduled discovery run failed:', err);
        });
    }
  } catch {
    // ignore interval errors
  }
}

export function startDiscoveryCronWorker(): void {
  if (discoveryCronStarted) return;
  discoveryCronStarted = true;

  // Run overdue daily discovery shortly after boot instead of stalling 30+ minutes on container restarts
  setTimeout(runScheduledDiscoveryIfDue, 10 * 1000);

  // Re-check every 15 minutes whether the next daily cycle is due
  setInterval(runScheduledDiscoveryIfDue, 15 * 60 * 1000);
}
