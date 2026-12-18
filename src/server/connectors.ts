import dns from 'node:dns/promises';
import net from 'node:net';
import type { SourcedOffer, SourcingConnectorStatus } from '../types/marketplace.ts';

export interface ExternalHtmlMetadata {
  finalUrl: string;
  title: string;
  description: string;
  brand: string;
  model: string;
  price: number | null;
  currency: string;
  availability: string;
  sellerName: string;
  images: string[];
  specs: Array<{ label: string; value: string }>;
  fetchStatus: 'ok' | 'blocked_or_partial';
  fetchNote: string;
}

export interface ConnectorDefinition extends SourcingConnectorStatus {
  isLiveApiConfigured: () => boolean;
  buildSearchUrl: (query: string) => string;
}

const REGISTRY: ConnectorDefinition[] = [
  {
    id: 'alibaba',
    name: 'Alibaba',
    mode: 'manual_url_only',
    modeLabel: 'External Link / URL Import',
    supportedDomains: ['alibaba.com', 'www.alibaba.com', 'm.alibaba.com'],
    affiliateDisclosure:
      'External wholesale source. Verify supplier MOQ, trade assurance, and shipping terms on Alibaba before purchasing.',
    description: 'Global factory wholesale & bulk supplier directory (B2B MOQ pricing).',
    externalSearchBaseUrl: 'https://www.alibaba.com/trade/search?SearchText=',
    isLiveApiConfigured: () =>
      Boolean(process.env.ALIBABA_APP_KEY?.trim() && process.env.ALIBABA_APP_SECRET?.trim()),
    buildSearchUrl: (q) => `https://www.alibaba.com/trade/search?SearchText=${encodeURIComponent(q)}`,
  },
  {
    id: 'aliexpress',
    name: 'AliExpress',
    mode: 'manual_url_only',
    modeLabel: 'External Link / URL Import',
    supportedDomains: ['aliexpress.com', 'www.aliexpress.com', 'a.aliexpress.com', 'aliexpress.us'],
    affiliateDisclosure:
      'Affiliate & external sourcing disclosure: FINDIT ETHIO may earn a partner commission if an authorized affiliate link is used.',
    description: 'Consumer & small-lot cross-border gadgets, electronics, and accessories.',
    externalSearchBaseUrl: 'https://www.aliexpress.com/wholesale?SearchText=',
    isLiveApiConfigured: () =>
      Boolean(process.env.ALIEXPRESS_APP_KEY?.trim() && process.env.ALIEXPRESS_APP_SECRET?.trim()),
    buildSearchUrl: (q) => `https://www.aliexpress.com/wholesale?SearchText=${encodeURIComponent(q)}`,
  },
  {
    id: 'amazon',
    name: 'Amazon',
    mode: 'manual_url_only',
    modeLabel: 'External Link / URL Import',
    supportedDomains: ['amazon.com', 'www.amazon.com', 'amzn.to', 'amazon.co.uk', 'amazon.de', 'amazon.ae'],
    affiliateDisclosure:
      'Amazon Associates disclosure: Verify live price, voltage compatibility (220V for Ethiopia), and shipping on Amazon.',
    description: 'International retail benchmark, electronics specs, and brand catalogs.',
    externalSearchBaseUrl: 'https://www.amazon.com/s?k=',
    isLiveApiConfigured: () =>
      Boolean(
        process.env.AMAZON_PA_ACCESS_KEY?.trim() &&
          process.env.AMAZON_PA_SECRET_KEY?.trim() &&
          process.env.AMAZON_PARTNER_TAG?.trim()
      ),
    buildSearchUrl: (q) => `https://www.amazon.com/s?k=${encodeURIComponent(q)}`,
  },
  {
    id: 'ebay',
    name: 'eBay',
    mode: 'manual_url_only',
    modeLabel: 'External Link / URL Import',
    supportedDomains: ['ebay.com', 'www.ebay.com', 'ebay.co.uk', 'ebay.de'],
    affiliateDisclosure:
      'eBay Partner Network disclosure: Confirm seller feedback, condition, and international delivery before ordering.',
    description: 'Independent global sellers, refurbished tech, and Buy-It-Now / wholesale lots.',
    externalSearchBaseUrl: 'https://www.ebay.com/sch/i.html?_nkw=',
    isLiveApiConfigured: () =>
      Boolean(process.env.EBAY_CLIENT_ID?.trim() && process.env.EBAY_CLIENT_SECRET?.trim()),
    buildSearchUrl: (q) => `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(q)}`,
  },
  {
    id: 'jiji_ethiopia',
    name: 'Jiji Ethiopia',
    mode: 'manual_url_only',
    modeLabel: 'External Link / URL Import',
    supportedDomains: ['jiji.com.et', 'www.jiji.com.et'],
    affiliateDisclosure:
      'Local classifieds directory. Meet in safe public locations or inspect stock in person in Ethiopia before payment.',
    description: 'Local Addis Ababa & regional Ethiopian classifieds, wholesalers, and stockists.',
    externalSearchBaseUrl: 'https://jiji.com.et/search?query=',
    isLiveApiConfigured: () => false,
    buildSearchUrl: (q) => `https://jiji.com.et/search?query=${encodeURIComponent(q)}`,
  },
  {
    id: 'findit_wholesale',
    name: 'FINDIT ETHIO Wholesale',
    mode: 'live_api',
    modeLabel: 'Live Marketplace Database',
    supportedDomains: ['findit-ethio.local'],
    affiliateDisclosure: 'Verified FINDIT ETHIO marketplace inventory & wholesale sellers.',
    description: 'Real-time local Ethiopian & imported inventory already listed on FINDIT ETHIO.',
    externalSearchBaseUrl: '/?q=',
    isLiveApiConfigured: () => true,
    buildSearchUrl: (q) => `/?q=${encodeURIComponent(q)}`,
  },
  {
    id: 'web_grounding',
    name: 'Live Web Discovery',
    mode: 'web_grounded',
    modeLabel: 'Live Web Search Grounding',
    supportedDomains: [],
    affiliateDisclosure:
      'Grounded via Google Search. Always verify live pricing and seller terms on the destination URL.',
    description: 'Real-time web product & supplier discovery powered by Google Search grounding.',
    externalSearchBaseUrl: 'https://www.google.com/search?q=',
    isLiveApiConfigured: () =>
      Boolean(process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    buildSearchUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
];

export function getConnectorStatuses(): SourcingConnectorStatus[] {
  const webSearchActive =
    Boolean(process.env.GEMINI_API_KEY?.trim()) && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY';

  return REGISTRY.map((c) => {
    const liveApi = c.isLiveApiConfigured();
    let mode: SourcingConnectorStatus['mode'] = c.mode;
    let modeLabel = c.modeLabel;

    if (c.id === 'findit_wholesale') {
      mode = 'live_api';
      modeLabel = 'Live Marketplace Inventory';
    } else if (c.id === 'web_grounding') {
      mode = webSearchActive ? 'web_grounded' : 'manual_url_only';
      modeLabel = webSearchActive ? 'Live Web Search Grounding' : 'Gemini Key Not Configured';
    } else if (liveApi) {
      mode = 'live_api';
      modeLabel = 'Live Official API';
    } else if (webSearchActive) {
      mode = 'web_grounded';
      modeLabel = 'Web Search + URL Import';
    } else {
      mode = 'manual_url_only';
      modeLabel = 'External Link / URL Import';
    }

    return {
      id: c.id,
      name: c.name,
      mode,
      modeLabel,
      supportedDomains: c.supportedDomains,
      affiliateDisclosure: c.affiliateDisclosure,
      description: c.description,
      externalSearchBaseUrl: c.externalSearchBaseUrl,
    };
  });
}

export function getConnectorSearchLinks(query: string, sourceIds: string[]) {
  const chosen = sourceIds.length > 0 ? REGISTRY.filter((c) => sourceIds.includes(c.id)) : REGISTRY;
  return chosen
    .filter((c) => c.id !== 'findit_wholesale' && c.id !== 'web_grounding')
    .map((c) => ({
      id: c.id,
      name: c.name,
      searchUrl: c.buildSearchUrl(query),
      liveApiConfigured: c.isLiveApiConfigured(),
      affiliateDisclosure: c.affiliateDisclosure,
    }));
}

export function identifyConnectorFromUrl(rawUrl: string): {
  id: string;
  name: string;
  affiliateDisclosure: string;
} {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    for (const c of REGISTRY) {
      if (c.supportedDomains.some((d) => host === d || host.endsWith(`.${d}`))) {
        return {
          id: c.id,
          name: c.name,
          affiliateDisclosure: c.affiliateDisclosure,
        };
      }
    }
    return {
      id: 'web_source',
      name: host.replace(/^www\./, ''),
      affiliateDisclosure:
        'External supplier link. Verify supplier legitimacy, pricing, and shipping terms before purchasing.',
    };
  } catch {
    return {
      id: 'web_source',
      name: 'External Website',
      affiliateDisclosure: 'External supplier link.',
    };
  }
}

// ===========================================================================
// SSRF GUARDED URL VALIDATION & DNS IP INSPECTION
// ===========================================================================
function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return 0;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function isBlockedIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip);
  const inRange = (cidrBase: string, prefixLen: number) => {
    const base = ipv4ToInt(cidrBase);
    const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
    return (n & mask) === (base & mask);
  };
  return (
    inRange('0.0.0.0', 8) || // Unspecified / current network
    inRange('10.0.0.0', 8) || // RFC 1918
    inRange('100.64.0.0', 10) || // CGNAT
    inRange('127.0.0.0', 8) || // Loopback
    inRange('169.254.0.0', 16) || // Link-local & cloud metadata
    inRange('172.16.0.0', 12) || // RFC 1918
    inRange('192.0.0.0', 24) ||
    inRange('192.0.2.0', 24) ||
    inRange('192.168.0.0', 16) || // RFC 1918
    inRange('198.18.0.0', 15) ||
    inRange('198.51.100.0', 24) ||
    inRange('203.0.113.0', 24) ||
    inRange('224.0.0.0', 4) || // Multicast
    inRange('240.0.0.0', 4) // Reserved
  );
}

export function isBlockedIp(ip: string): boolean {
  const trimmed = ip.trim().toLowerCase();
  if (!trimmed) return true;
  if (net.isIPv4(trimmed)) {
    return isBlockedIpv4(trimmed);
  }
  if (net.isIPv6(trimmed)) {
    if (trimmed === '::' || trimmed === '::1') return true;
    if (trimmed.startsWith('::ffff:')) {
      const mapped = trimmed.slice(7);
      if (net.isIPv4(mapped)) return isBlockedIpv4(mapped);
    }
    if (trimmed.startsWith('fc') || trimmed.startsWith('fd')) return true; // ULA fc00::/7
    if (/^fe[89ab]/.test(trimmed)) return true; // Link-local fe80::/10
    if (trimmed.startsWith('ff')) return true; // Multicast
    return false;
  }
  return true;
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Please enter a valid http:// or https:// product URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS product URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded credentials are not allowed.');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Local or internal network URLs cannot be imported.');
  }

  if (net.isIP(hostname)) {
    if (isBlockedIp(hostname)) {
      throw new Error('Private or reserved IP addresses cannot be accessed.');
    }
    return parsed;
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error(`Could not resolve domain "${hostname}". Check the URL and try again.`);
  }

  if (!resolved || resolved.length === 0) {
    throw new Error(`Domain "${hostname}" did not resolve to any public address.`);
  }

  for (const entry of resolved) {
    if (isBlockedIp(entry.address)) {
      throw new Error('Destination resolves to a private or restricted network address.');
    }
  }

  return parsed;
}

// ===========================================================================
// SAFE HTML / OPENGRAPH / JSON-LD PRODUCT METADATA EXTRACTOR
// ===========================================================================
function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function getMetaTag(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      'i'
    );
    const m1 = html.match(re1);
    if (m1?.[1]) return decodeHtmlEntities(m1[1]);

    const re2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["'][^>]*>`,
      'i'
    );
    const m2 = html.match(re2);
    if (m2?.[1]) return decodeHtmlEntities(m2[1]);
  }
  return '';
}

function extractProductJsonLd(html: string): Record<string, unknown> | null {
  const scriptRe = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRe.exec(html)) !== null) {
    const raw = (match[1] || '').trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== 'object') continue;
        const rec = node as Record<string, unknown>;
        const nodeType = rec['@type'];
        const isProduct =
          nodeType === 'Product' ||
          (Array.isArray(nodeType) && nodeType.includes('Product'));
        if (isProduct) return rec;
        if (Array.isArray(rec['@graph'])) {
          queue.push(...rec['@graph']);
        }
      }
    } catch {
      // ignore malformed JSON-LD block
    }
  }
  return null;
}

function parsePriceNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    if (cleaned?.[1]) {
      const num = Number(cleaned[1]);
      if (Number.isFinite(num) && num > 0) return num;
    }
  }
  return null;
}

function normalizeImageCandidate(raw: string, baseUrl: string): string {
  try {
    const abs = new URL(raw, baseUrl);
    if (abs.protocol === 'http:' || abs.protocol === 'https:') {
      return abs.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export async function fetchExternalProductMetadata(rawUrl: string): Promise<ExternalHtmlMetadata> {
  let currentUrl = await assertSafeExternalUrl(rawUrl);
  let res: Response | null = null;

  for (let hop = 0; hop < 4; hop++) {
    res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; FinditEthioSourcingBot/1.0; +https://findit-ethio.local)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) break;
      const nextUrl = new URL(loc, currentUrl.toString()).toString();
      currentUrl = await assertSafeExternalUrl(nextUrl);
      continue;
    }
    break;
  }

  if (!res || !res.ok) {
    return {
      finalUrl: currentUrl.toString(),
      title: '',
      description: '',
      brand: '',
      model: '',
      price: null,
      currency: 'USD',
      availability: 'Check live listing page',
      sellerName: '',
      images: [],
      specs: [],
      fetchStatus: 'blocked_or_partial',
      fetchNote: `Destination returned HTTP ${res?.status ?? 'timeout'}. Using AI URL grounding + manual completion.`,
    };
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('html') && !contentType.toLowerCase().includes('xml')) {
    return {
      finalUrl: currentUrl.toString(),
      title: '',
      description: '',
      brand: '',
      model: '',
      price: null,
      currency: 'USD',
      availability: 'Check live listing page',
      sellerName: '',
      images: [],
      specs: [],
      fetchStatus: 'blocked_or_partial',
      fetchNote: 'URL did not return an HTML product page.',
    };
  }

  // Cap downloaded HTML to 1.5MB
  const reader = res.body?.getReader();
  let html = '';
  if (reader) {
    const decoder = new TextDecoder();
    let totalBytes = 0;
    const maxBytes = 1.5 * 1024 * 1024;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        break;
      }
      html += decoder.decode(value, { stream: true });
    }
  } else {
    html = (await res.text()).slice(0, 1_500_000);
  }

  const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const pageTitle = titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : '';
  const ogTitle = getMetaTag(html, ['og:title', 'twitter:title']);
  const ogDesc = getMetaTag(html, ['og:description', 'description', 'twitter:description']);
  const ogImage = getMetaTag(html, ['og:image', 'og:image:secure_url', 'twitter:image']);
  const metaPrice = parsePriceNumber(
    getMetaTag(html, ['product:price:amount', 'og:price:amount', 'price'])
  );
  const metaCurrency =
    getMetaTag(html, ['product:price:currency', 'og:price:currency', 'priceCurrency']).toUpperCase() ||
    'USD';
  const metaAvailability = getMetaTag(html, ['product:availability', 'availability']);

  const jsonLd = extractProductJsonLd(html);
  const ldName = typeof jsonLd?.name === 'string' ? decodeHtmlEntities(jsonLd.name) : '';
  const ldDesc =
    typeof jsonLd?.description === 'string' ? decodeHtmlEntities(jsonLd.description) : '';
  const ldBrandObj = jsonLd?.brand;
  const ldBrand =
    typeof ldBrandObj === 'string'
      ? ldBrandObj
      : ldBrandObj && typeof ldBrandObj === 'object' && typeof (ldBrandObj as Record<string, unknown>).name === 'string'
        ? String((ldBrandObj as Record<string, unknown>).name)
        : '';
  const ldModel =
    typeof jsonLd?.model === 'string'
      ? jsonLd.model
      : typeof jsonLd?.mpn === 'string'
        ? jsonLd.mpn
        : typeof jsonLd?.sku === 'string'
          ? jsonLd.sku
          : '';

  const ldImagesRaw = jsonLd?.image
    ? Array.isArray(jsonLd.image)
      ? jsonLd.image
      : [jsonLd.image]
    : [];
  const ldImages = ldImagesRaw
    .map((img) => {
      if (typeof img === 'string') return normalizeImageCandidate(img, currentUrl.toString());
      if (img && typeof img === 'object' && typeof (img as Record<string, unknown>).url === 'string') {
        return normalizeImageCandidate(String((img as Record<string, unknown>).url), currentUrl.toString());
      }
      return '';
    })
    .filter(Boolean);

  const ogImgAbs = ogImage ? normalizeImageCandidate(ogImage, currentUrl.toString()) : '';
  const combinedImages = Array.from(new Set([...ldImages, ...(ogImgAbs ? [ogImgAbs] : [])])).slice(0, 6);

  let ldPrice: number | null = null;
  let ldCurrency = '';
  let ldAvail = '';
  let ldSeller = '';

  const offersRaw = jsonLd?.offers;
  const offerObj = Array.isArray(offersRaw)
    ? (offersRaw[0] as Record<string, unknown> | undefined)
    : offersRaw && typeof offersRaw === 'object'
      ? (offersRaw as Record<string, unknown>)
      : undefined;
  if (offerObj) {
    ldPrice = parsePriceNumber(offerObj.price ?? offerObj.lowPrice ?? offerObj.highPrice);
    if (typeof offerObj.priceCurrency === 'string') {
      ldCurrency = offerObj.priceCurrency.toUpperCase();
    }
    if (typeof offerObj.availability === 'string') {
      ldAvail = offerObj.availability.replace('https://schema.org/', '').replace('http://schema.org/', '');
    }
    const sellerObj = offerObj.seller as Record<string, unknown> | undefined;
    if (sellerObj && typeof sellerObj.name === 'string') {
      ldSeller = sellerObj.name;
    }
  }

  const specs: Array<{ label: string; value: string }> = [];
  if (Array.isArray(jsonLd?.additionalProperty)) {
    for (const prop of jsonLd.additionalProperty.slice(0, 8)) {
      if (prop && typeof prop === 'object') {
        const pRec = prop as Record<string, unknown>;
        if (typeof pRec.name === 'string' && pRec.value !== undefined) {
          specs.push({ label: pRec.name.trim(), value: String(pRec.value).trim() });
        }
      }
    }
  }

  const title = ldName || ogTitle || pageTitle;
  const isBlockedPlaceholder =
    /robot check|captcha|access denied|just a moment|attention required/i.test(title);

  return {
    finalUrl: currentUrl.toString(),
    title: isBlockedPlaceholder ? '' : title.slice(0, 180),
    description: isBlockedPlaceholder ? '' : (ldDesc || ogDesc).slice(0, 900),
    brand: decodeHtmlEntities(ldBrand).slice(0, 80),
    model: decodeHtmlEntities(ldModel).slice(0, 80),
    price: ldPrice ?? metaPrice,
    currency: ldCurrency || metaCurrency || 'USD',
    availability: ldAvail || metaAvailability || 'Verify live stock on source URL',
    sellerName: decodeHtmlEntities(ldSeller).slice(0, 80),
    images: combinedImages,
    specs,
    fetchStatus: isBlockedPlaceholder || !title ? 'blocked_or_partial' : 'ok',
    fetchNote: isBlockedPlaceholder
      ? 'Source website presented an anti-bot challenge; using URL grounding & manual confirmation.'
      : 'Extracted structured page metadata from public HTML/JSON-LD.',
  };
}

// ===========================================================================
// LIVE EBAY BROWSE API CONNECTOR (WHEN CREDENTIALS ARE CONFIGURED)
// ===========================================================================
let cachedEbayToken: { token: string; expiresAt: number } | null = null;

async function getEbayAccessToken(): Promise<string | null> {
  const clientId = process.env.EBAY_CLIENT_ID?.trim();
  const clientSecret = process.env.EBAY_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;

  if (cachedEbayToken && Date.now() < cachedEbayToken.expiresAt) {
    return cachedEbayToken.token;
  }

  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    signal: AbortSignal.timeout(6000),
    headers: {
      Authorization: `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope',
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token) return null;

  cachedEbayToken = {
    token: data.access_token,
    expiresAt: Date.now() + ((data.expires_in || 7200) - 120) * 1000,
  };
  return cachedEbayToken.token;
}

export async function searchEbayBrowseApi(
  query: string,
  rates: { USD: number; EUR: number },
  limit = 6
): Promise<SourcedOffer[]> {
  try {
    const token = await getEbayAccessToken();
    if (!token) return [];

    const nowIso = new Date().toISOString();
    const res = await fetch(
      `https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}&limit=${limit}`,
      {
        signal: AbortSignal.timeout(7000),
        headers: {
          Authorization: `Bearer ${token}`,
          'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US',
        },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      itemSummaries?: Array<{
        itemId?: string;
        title?: string;
        image?: { imageUrl?: string };
        itemWebUrl?: string;
        price?: { value?: string; currency?: string };
        seller?: { username?: string; feedbackPercentage?: string };
        condition?: string;
        shippingOptions?: Array<{ shippingCost?: { value?: string; currency?: string } }>;
      }>;
    };

    const items = data.itemSummaries || [];
    return items
      .filter((it) => it.title && it.itemWebUrl)
      .map((it, idx) => {
        const priceVal = it.price?.value ? Number(it.price.value) : null;
        const curr = it.price?.currency || 'USD';
        const estimatedEtb =
          priceVal !== null
            ? curr === 'USD'
              ? Math.round(priceVal * rates.USD)
              : curr === 'EUR'
                ? Math.round(priceVal * rates.EUR)
                : Math.round(priceVal)
            : null;
        const shipCost = it.shippingOptions?.[0]?.shippingCost;
        return {
          id: `ebay-${it.itemId || idx}`,
          title: it.title || 'eBay Listing',
          imageUrl: it.image?.imageUrl || '',
          sourceSite: 'eBay',
          sourceConnectorId: 'ebay',
          sourceUrl: it.itemWebUrl || '',
          price: priceVal,
          currency: curr,
          estimatedEtb,
          supplierName: it.seller?.username
            ? `${it.seller.username}${it.seller.feedbackPercentage ? ` (${it.seller.feedbackPercentage}% pos)` : ''}`
            : 'eBay Seller',
          specifications: it.condition ? [{ label: 'Condition', value: it.condition }] : [],
          availability: 'Live eBay Listing',
          shippingInfo: shipCost?.value
            ? `${shipCost.value} ${shipCost.currency || curr} shipping`
            : 'See eBay listing shipping',
          affiliateDisclosure: 'Live eBay Browse API offer.',
          dataMode: 'live_api',
          lastCheckedAt: nowIso,
        };
      });
  } catch {
    return [];
  }
}
