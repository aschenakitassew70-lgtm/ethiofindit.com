import { Type } from '@google/genai';

import type {
  CurrencyCode,
  GroundingSource,
  ItemsDesignAssetPack,
  SourcedOffer,
  UrlImportDraft,
} from '../types/marketplace.ts';
import {
  createGeminiClient,
  ensureProviderEligible,
  logAiUsage,
  runOrchestratedAi,
} from './aiEngine.ts';
import type { ExternalHtmlMetadata } from './connectors.ts';
import { identifyConnectorFromUrl } from './connectors.ts';

export function isGeminiConfigured(): boolean {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function extractJsonBlock<T>(rawText: string): T | null {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() || trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function sanitizeHttpUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export interface CatalogSummaryItem {
  id: number;
  title: string;
  title_am?: string;
  brand?: string;
  model?: string;
  category_slug: string;
  price_etb: number;
  city: string;
  origin_type: string;
  moq: number;
  is_digital: number | boolean;
  seller_verified?: number | boolean;
  claims_verified?: number | boolean;
  specs_json?: string;
  description: string;
}

export async function runShoppingAssistant(
  query: string,
  language: 'en' | 'am',
  catalog: CatalogSummaryItem[],
  history?: Array<{ role: 'user' | 'assistant'; text: string }>
): Promise<{
  reply: string;
  recommendedIds: number[];
  correctedQuery: string;
  followUpSuggestions: string[];
  provider: 'ai' | 'local_fallback';
}> {
  const compactCatalog = catalog.slice(0, 60).map((item) => ({
    id: item.id,
    title: item.title,
    ...(item.title_am ? { title_am: item.title_am } : {}),
    ...(item.brand ? { brand: item.brand } : {}),
    ...(item.model ? { model: item.model } : {}),
    cat: item.category_slug,
    etb: item.price_etb,
    city: item.city,
    origin: item.origin_type,
    moq: item.moq,
    digital: Boolean(item.is_digital),
    seller_verified: item.seller_verified !== undefined ? Boolean(item.seller_verified) : true,
    claims_verified: item.claims_verified !== undefined ? Boolean(item.claims_verified) : true,
    ...(item.specs_json && item.specs_json !== '[]' ? { specs: item.specs_json.slice(0, 240) } : {}),
    desc: item.description.slice(0, 140),
  }));

  const recentContext =
    Array.isArray(history) && history.length > 0
      ? `\nRecent Conversation:\n${history
          .slice(-4)
          .map((h) => `${h.role === 'user' ? 'Buyer' : 'AI'}: ${h.text.slice(0, 180)}`)
          .join('\n')}\n`
      : '';

  try {
    const rawText = await runOrchestratedAi({
      taskType: 'shopping_assistant',
      prompt: `${recentContext}Buyer query (${language === 'am' ? 'Respond in natural Amharic' : 'Respond in English'}): "${query}"\n\nLive Catalog JSON:\n${JSON.stringify(compactCatalog)}\n\nReturn JSON: {"reply": string, "recommendedIds": number[], "correctedQuery": string, "followUpSuggestions": string[]}`,
      systemInstruction:
        'You are the FINDIT ETHIO AI Chat Catalog & Sourcing Curator. Only recommend products whose exact IDs exist in the provided Live Catalog JSON. Correct any spelling typos in correctedQuery. Respond concisely in the requested language (Amharic or English) with clear ETB pricing, MOQ wholesale highlights when relevant, and 2-3 short follow-up prompt suggestions. CRITICAL VERIFICATION RULE: If an item has seller_verified=false or claims_verified=false (such as advertised motorcycle specs like TVS Apache RR 310 Super Sport), explicitly advise the buyer to confirm stock, exact trim, warranty, customs clearance, and real photos with the seller before payment. When asked about sport motorcycles vs commuter or adventure bikes in Ethiopia (e.g., 310cc track-style sportbikes vs adventure/upright bikes on rough Ethiopian roads), compare ergonomics, ground clearance, maintenance, and spare parts practically without fabricating unverified dealer stock or prices.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: { type: Type.STRING, description: 'Helpful shopping recommendation response.' },
          recommendedIds: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            description: 'Up to 6 matching product IDs from the live catalog.',
          },
          correctedQuery: {
            type: Type.STRING,
            description: 'Typo-corrected search keywords.',
          },
          followUpSuggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-3 concise follow-up questions the buyer can tap.',
          },
        },
      },
    });

    const validIds = new Set(catalog.map((c) => Number(c.id)));
    const parsed = extractJsonBlock<{
      reply?: string;
      recommendedIds?: number[];
      correctedQuery?: string;
      followUpSuggestions?: string[];
    }>(rawText);

    const safeIds = Array.isArray(parsed?.recommendedIds)
      ? parsed!.recommendedIds.map(Number).filter((id) => validIds.has(id)).slice(0, 6)
      : [];

    const safeFollowUps = Array.isArray(parsed?.followUpSuggestions)
      ? parsed!.followUpSuggestions.map((s) => String(s).trim()).filter(Boolean).slice(0, 3)
      : [];

    return {
      reply: parsed?.reply?.trim() || 'Here are matching finds from our live catalog.',
      recommendedIds: safeIds,
      correctedQuery: parsed?.correctedQuery?.trim() || query,
      followUpSuggestions:
        safeFollowUps.length > 0
          ? safeFollowUps
          : language === 'am'
            ? ['የጅምላ ዋጋ አሳየኝ', 'በአዲስ አበባ ያሉ ምርቶች', 'ከ5,000 ብር በታች']
            : ['Show wholesale MOQ options', 'Available in Addis Ababa', 'Filter under 5,000 ETB'],
      provider: 'ai',
    };
  } catch {
    const tokens = query
      .toLowerCase()
      .split(/[\s,./-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);
    const scored = catalog
      .map((item) => {
        const hay = `${item.title} ${item.title_am || ''} ${item.brand || ''} ${item.model || ''} ${item.specs_json || ''} ${item.category_slug} ${item.city} ${item.origin_type} ${item.description}`.toLowerCase();
        const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
        return { item, score };
      })
      .sort((a, b) => b.score - a.score);
    const matched = scored.filter((s) => s.score > 0).slice(0, 6).map((s) => s.item);
    const picks = matched.length > 0 ? matched : catalog.slice(0, 4);
    const qLower = query.toLowerCase();
    const isMotoCompare =
      qLower.includes('apache') ||
      qLower.includes('rr 310') ||
      qLower.includes('rr310') ||
      qLower.includes('sport') ||
      qLower.includes('adventure') ||
      qLower.includes('motorcycle') ||
      qLower.includes('ሞተር');
    const summaryList = picks
      .map((p) => {
        const verifyNote =
          p.seller_verified === 0 || p.seller_verified === false || p.claims_verified === 0 || p.claims_verified === false
            ? language === 'am'
              ? ' [የሻጭ ማረጋገጫ በመጠባበቅ ላይ]'
              : ' [Pending Seller Verification — confirm trim/stock/warranty]'
            : '';
        return `${language === 'am' && p.title_am ? p.title_am : p.title} (${Math.round(p.price_etb).toLocaleString()} ETB)${verifyNote}`;
      })
      .join(', ');
    const motoAdvice = isMotoCompare
      ? language === 'am'
        ? ' የስፖርት ሞተርሳይክል (እንደ 312cc RR 310) ለፍጥነት እና ለጥርጊያ አስፋልት የታሰበ ሲሆን፣ ለመጥፎ መንገድ እና ረጅም ጉዞ የአድቬንቸር/ኮሙተር ሞተርሳይክሎች የተሻለ ቁመት እና ምቾት አላቸው። ከግዢ በፊት የመለዋወጫ፣ የጉምሩክ ወረቀት እና ዋስትና ሁኔታን ከሻጩ ያረጋግጡ።'
        : ' Sport motorcycles like a 312.2cc RR 310 focus on aerodynamic tarmac performance and sharp handling, whereas upright adventure/commuter bikes handle rough cobblestones, unpaved roads, and pillion comfort better in Ethiopia. Always verify real seller photos, customs papers, spare parts availability, and warranty terms before paying.'
      : '';
    return {
      reply:
        language === 'am'
          ? `ከቀጥታ ገበያችን የተገኙ ተዛማጅ ምርቶች፦ ${summaryList}።${motoAdvice}`
          : `Matching items from our live catalog: ${summaryList}.${motoAdvice}`,
      recommendedIds: picks.map((p) => Number(p.id)),
      correctedQuery: query,
      followUpSuggestions: isMotoCompare
        ? language === 'am'
          ? ['የ TVS Apache RR 310 ዋጋ እና ዝርዝር', 'ከሻጩ እውነተኛ ፎቶ ጠይቅ', 'ሌሎች ሞተርሳይክሎችን አወዳድር']
          : ['Request real photos from seller', 'Compare sportbike vs commuter costs', 'Submit a motorcycle inquiry']
        : language === 'am'
          ? ['የጅምላ ዋጋ አሳየኝ', 'በአርባምንጭ እና አዲስ አበባ', 'ፊጂ ኢትዮጵያ ውኃ']
          : ['Show wholesale MOQ options', 'Arba Minch & Addis Ababa picks', 'Request any product not listed'],
      provider: 'local_fallback',
    };
  }
}

export async function generateSellerListingCopy(
  rawTitle: string,
  notes: string,
  categories: { slug: string; name_en: string }[]
): Promise<{
  improvedTitle: string;
  description: string;
  suggestedCategorySlug: string;
  suggestedPriceEtb: number;
  suggestedTag: string;
}> {
  const rawText = await runOrchestratedAi({
    taskType: 'seller_listing_copy',
    prompt: `Product Draft Title: ${rawTitle}\nSeller Notes: ${notes}\nAvailable Category Slugs: ${JSON.stringify(categories)}\n\nReturn JSON: {"improvedTitle": string, "description": string, "suggestedCategorySlug": string, "suggestedPriceEtb": number, "suggestedTag": string}`,
    systemInstruction:
      'You are an e-commerce merchandiser for FINDIT ETHIO. Generate a clean, trustworthy product title, an accurate 2-sentence product description without hype or fake claims, pick the single best matching category slug from Available Category Slugs, suggest a realistic ETB retail price, and suggest a short 1-2 word tag.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        improvedTitle: { type: Type.STRING },
        description: { type: Type.STRING },
        suggestedCategorySlug: { type: Type.STRING },
        suggestedPriceEtb: { type: Type.NUMBER },
        suggestedTag: { type: Type.STRING },
      },
    },
  });

  const parsed = extractJsonBlock<{
    improvedTitle?: string;
    description?: string;
    suggestedCategorySlug?: string;
    suggestedPriceEtb?: number;
    suggestedTag?: string;
  }>(rawText);

  const validSlugs = new Set(categories.map((c) => c.slug));
  const chosenCat =
    parsed?.suggestedCategorySlug && validSlugs.has(parsed.suggestedCategorySlug)
      ? parsed.suggestedCategorySlug
      : categories[0]?.slug || 'electronics-gadgets';

  return {
    improvedTitle: parsed?.improvedTitle?.trim() || rawTitle,
    description: parsed?.description?.trim() || notes,
    suggestedCategorySlug: chosenCat,
    suggestedPriceEtb: Number(parsed?.suggestedPriceEtb) > 0 ? Number(parsed!.suggestedPriceEtb) : 2500,
    suggestedTag: parsed?.suggestedTag?.trim() || 'Curated',
  };
}

export async function translateListingCopy(params: {
  title: string;
  description: string;
  targetLang: 'en' | 'am';
}): Promise<{ translatedTitle: string; translatedDescription: string }> {
  const targetLabel = params.targetLang === 'am' ? 'Amharic (አማርኛ)' : 'English';
  const rawText = await runOrchestratedAi({
    taskType: 'bilingual_translation',
    prompt: `Translate the following e-commerce product title and description accurately into ${targetLabel}.\nTitle: ${params.title}\nDescription: ${params.description}\n\nReturn JSON: {"translatedTitle": string, "translatedDescription": string}`,
    systemInstruction: `You are a bilingual Ethiopian commerce translator for FINDIT ETHIO. Translate accurately between English and Amharic while preserving technical specs, model names, measurements, and pricing units cleanly.`,
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        translatedTitle: { type: Type.STRING },
        translatedDescription: { type: Type.STRING },
      },
    },
  });

  const parsed = extractJsonBlock<{
    translatedTitle?: string;
    translatedDescription?: string;
  }>(rawText);

  return {
    translatedTitle: parsed?.translatedTitle?.trim() || params.title,
    translatedDescription: parsed?.translatedDescription?.trim() || params.description,
  };
}

export async function generateMarketplaceInsights(metricsSummary: {
  totalProducts: number;
  totalOrders: number;
  topViewed: { title: string; views: number; sales_count: number; price_etb: number }[];
  revenueBySource: { source: string; total_etb: number }[];
}): Promise<{ summary: string; actionItems: string[] }> {
  const rawText = await runOrchestratedAi({
    taskType: 'marketplace_insights',
    prompt: `Live Marketplace Telemetry:\n${JSON.stringify(metricsSummary)}\n\nReturn JSON: {"summary": string, "actionItems": string[]}`,
    systemInstruction:
      'You are a commerce strategist advising the FINDIT ETHIO marketplace operator. Analyze the real telemetry provided and output a crisp 2-sentence executive summary plus 3 concrete commercial growth recommendations grounded strictly in these real numbers.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        actionItems: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
    },
  });

  const parsed = extractJsonBlock<{
    summary?: string;
    actionItems?: string[];
  }>(rawText);
  return {
    summary: parsed?.summary?.trim() || 'Analytics generated from live database state.',
    actionItems: Array.isArray(parsed?.actionItems) ? parsed.actionItems : [],
  };
}

export async function runSmartProductSourcing(params: {
  query: string;
  selectedSources: string[];
  localCatalogOffers: SourcedOffer[];
  liveApiOffers: SourcedOffer[];
  rates: { USD: number; EUR: number };
}): Promise<{
  summary: string;
  offers: SourcedOffer[];
  groundingSources: GroundingSource[];
}> {
  const eligibility = ensureProviderEligible('gemini');
  if (!eligibility.ok) {
    throw new Error(eligibility.reason || 'Gemini web grounding is unavailable.');
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const ai = createGeminiClient(apiKey);
  const nowIso = new Date().toISOString();

  const prompt = `
Seller Sourcing Request: "${params.query}"
Preferred Source Platforms: ${params.selectedSources.length > 0 ? params.selectedSources.join(', ') : 'Alibaba, AliExpress, Amazon, eBay, Jiji Ethiopia, and verified Ethiopian wholesalers'}
Exchange Rates: 1 USD = ${params.rates.USD} ETB, 1 EUR = ${params.rates.EUR} ETB.

Existing Live Connected Offers (already verified in database/API):
${JSON.stringify([...params.liveApiOffers, ...params.localCatalogOffers].slice(0, 12))}

Use Google Search grounding to discover real, currently accessible product listings, supplier directories, or wholesale sourcing offers matching the request.
STRICT ACCURACY RULES:
1. NEVER fabricate product URLs, supplier names, prices, ratings, or stock availability.
2. Only include an offer in "webOffers" if you found a real URL via Google Search.
3. If an exact numeric price was NOT explicitly verified on the source page, set "price": null (never guess a fake price).
4. Keep "summary" concise (3-5 sentences) with actionable Ethiopian market advice (220V compatibility, customs/shipping considerations, resale margin tips).

Respond ONLY with valid JSON in this exact shape:
{
  "summary": "string",
  "webOffers": [
    {
      "title": "string",
      "sourceSite": "string",
      "sourceUrl": "https://...",
      "imageUrl": "https://... or empty string",
      "price": number or null,
      "currency": "USD" | "EUR" | "ETB",
      "supplierName": "string",
      "specifications": [{"label": "string", "value": "string"}],
      "availability": "string",
      "shippingInfo": "string",
      "resaleNote": "string"
    }
  ]
}
`.trim();

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        systemInstruction:
          'You are FINDIT AI, the product discovery and sourcing strategist for FINDIT ETHIO sellers. Strictly return grounded real web search results and never fabricate products, URLs, prices, or supplier ratings.',
      },
    });
    const tokens = Math.round((prompt.length + (response.text?.length || 0)) / 4);
    logAiUsage({
      providerId: 'gemini',
      taskType: 'smart_product_sourcing',
      tokensUsed: tokens,
      costUsd: tokens * 0.0000025,
      status: 'success',
    });
  } catch (err) {
    logAiUsage({
      providerId: 'gemini',
      taskType: 'smart_product_sourcing',
      tokensUsed: 0,
      costUsd: 0,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }

  const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const groundingSources: GroundingSource[] = [];
  const seenUris = new Set<string>();
  for (const chunk of groundingChunks) {
    const uri = sanitizeHttpUrl(chunk.web?.uri);
    if (!uri || seenUris.has(uri)) continue;
    seenUris.add(uri);
    groundingSources.push({
      title: (chunk.web?.title || uri).trim(),
      uri,
    });
  }

  const parsed = extractJsonBlock<{
    summary?: string;
    webOffers?: Array<{
      title?: string;
      sourceSite?: string;
      sourceUrl?: string;
      imageUrl?: string;
      price?: number | null;
      currency?: string;
      supplierName?: string;
      specifications?: Array<{ label?: string; value?: string }>;
      availability?: string;
      shippingInfo?: string;
      resaleNote?: string;
    }>;
  }>(response.text ?? '');

  const webOffers: SourcedOffer[] = [];
  if (Array.isArray(parsed?.webOffers)) {
    parsed.webOffers.slice(0, 12).forEach((item, idx) => {
      const safeUrl = sanitizeHttpUrl(item.sourceUrl);
      if (!safeUrl || !item.title?.trim()) return;
      const connector = identifyConnectorFromUrl(safeUrl);
      const curr = (item.currency || 'USD').toUpperCase();
      const numericPrice =
        typeof item.price === 'number' && Number.isFinite(item.price) && item.price > 0
          ? item.price
          : null;
      const estimatedEtb =
        numericPrice !== null
          ? curr === 'USD'
            ? Math.round(numericPrice * params.rates.USD)
            : curr === 'EUR'
              ? Math.round(numericPrice * params.rates.EUR)
              : Math.round(numericPrice)
          : null;

      webOffers.push({
        id: `web-${idx}-${Date.now()}`,
        title: item.title.trim().slice(0, 160),
        imageUrl: sanitizeHttpUrl(item.imageUrl),
        sourceSite: (item.sourceSite || connector.name).trim(),
        sourceConnectorId: connector.id,
        sourceUrl: safeUrl,
        price: numericPrice,
        currency: curr,
        estimatedEtb,
        supplierName: (item.supplierName || connector.name).trim(),
        specifications: Array.isArray(item.specifications)
          ? item.specifications
              .filter((s) => s?.label && s?.value)
              .slice(0, 4)
              .map((s) => ({ label: String(s.label).trim(), value: String(s.value).trim() }))
          : [],
        availability: (item.availability || 'Verify live stock on source URL').trim(),
        shippingInfo: (item.shippingInfo || 'Check destination shipping terms').trim(),
        affiliateDisclosure: connector.affiliateDisclosure,
        dataMode: 'web_grounded',
        lastCheckedAt: nowIso,
        resaleNote: item.resaleNote?.trim() || '',
      });
    });
  }

  if (webOffers.length === 0 && groundingSources.length > 0) {
    groundingSources.slice(0, 6).forEach((gs, idx) => {
      const connector = identifyConnectorFromUrl(gs.uri);
      webOffers.push({
        id: `ground-${idx}-${Date.now()}`,
        title: gs.title,
        imageUrl: '',
        sourceSite: connector.name,
        sourceConnectorId: connector.id,
        sourceUrl: gs.uri,
        price: null,
        currency: 'USD',
        estimatedEtb: null,
        supplierName: connector.name,
        specifications: [],
        availability: 'Grounded Web Source — open URL to verify price & stock',
        shippingInfo: 'See supplier page',
        affiliateDisclosure: connector.affiliateDisclosure,
        dataMode: 'web_grounded',
        lastCheckedAt: nowIso,
      });
    });
  }

  const combinedOffers = [...params.liveApiOffers, ...params.localCatalogOffers, ...webOffers];
  const fallbackSummary =
    (response.text || '').replace(/```[\s\S]*?```/g, '').trim() ||
    `Found ${combinedOffers.length} grounded product leads across connected sources.`;

  return {
    summary: parsed?.summary?.trim() || fallbackSummary,
    offers: combinedOffers,
    groundingSources,
  };
}

export async function extractAndPrepareImportListing(params: {
  url: string;
  htmlMeta: ExternalHtmlMetadata;
  categories: Array<{ slug: string; name_en: string }>;
  rates: { USD: number; EUR: number };
}): Promise<UrlImportDraft> {
  const connector = identifyConnectorFromUrl(params.url);
  const nowIso = new Date().toISOString();
  const baseCurrency: CurrencyCode =
    params.htmlMeta.currency === 'ETB' || params.htmlMeta.currency === 'EUR'
      ? (params.htmlMeta.currency as CurrencyCode)
      : 'USD';

  let aiParsed: {
    title?: string;
    brand?: string;
    model?: string;
    categorySlug?: string;
    subcategory?: string;
    description?: string;
    sourcePrice?: number | null;
    sourceCurrency?: string;
    suggestedRetailEtb?: number;
    suggestedWholesaleEtb?: number;
    suggestedMoq?: number;
    shippingEstimateEtb?: number;
    resalePotentialNote?: string;
    availability?: string;
    shippingInfo?: string;
    deliveryOptions?: string;
    specs?: Array<{ label?: string; value?: string }>;
    missingFields?: string[];
  } | null = null;

  const eligibility = ensureProviderEligible('gemini');
  if (eligibility.ok) {
    try {
      const ai = createGeminiClient((process.env.GEMINI_API_KEY || '').trim());
      const prompt = `
Inspect this external product URL and extracted metadata to create a structured FINDIT ETHIO seller import draft:
URL: ${params.url}
Extracted Metadata from server fetch: ${JSON.stringify(params.htmlMeta)}
Available FINDIT ETHIO Categories: ${JSON.stringify(params.categories)}
Exchange Rates: 1 USD = ${params.rates.USD} ETB, 1 EUR = ${params.rates.EUR} ETB.

RULES:
- Use URL Context and the extracted metadata above.
- NEVER fabricate unverified prices, brands, or stock numbers. If sourcePrice could not be verified from the URL, set sourcePrice: null and include "sourcePrice" in missingFields.
- Pick the single best categorySlug from Available FINDIT ETHIO Categories.
- Write a clear 2-3 sentence trustworthy product description for Ethiopian buyers.
- Provide practical resalePotentialNote and shippingEstimateEtb for importing/selling in Ethiopia.

Respond ONLY with valid JSON:
{
  "title": "string",
  "brand": "string",
  "model": "string",
  "categorySlug": "string",
  "subcategory": "string",
  "description": "string",
  "sourcePrice": number or null,
  "sourceCurrency": "USD" | "EUR" | "ETB",
  "suggestedRetailEtb": number,
  "suggestedWholesaleEtb": number,
  "suggestedMoq": number,
  "shippingEstimateEtb": number,
  "resalePotentialNote": "string",
  "availability": "string",
  "shippingInfo": "string",
  "deliveryOptions": "string",
  "specs": [{"label": "string", "value": "string"}],
  "missingFields": ["string"]
}
`.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ urlContext: {} }],
          systemInstruction:
            'You are a FINDIT ETHIO product import specialist. Extract accurate structured product details from the supplied URL and server metadata without inventing missing facts.',
        },
      });
      const tokens = Math.round((prompt.length + (response.text?.length || 0)) / 4);
      logAiUsage({
        providerId: 'gemini',
        taskType: 'url_import_extraction',
        tokensUsed: tokens,
        costUsd: tokens * 0.000002,
        status: 'success',
      });
      aiParsed = extractJsonBlock(response.text ?? '');
    } catch (err) {
      logAiUsage({
        providerId: 'gemini',
        taskType: 'url_import_extraction',
        tokensUsed: 0,
        costUsd: 0,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      aiParsed = null;
    }
  }

  const validCategorySlugs = new Set(params.categories.map((c) => c.slug));
  const chosenCategory =
    aiParsed?.categorySlug && validCategorySlugs.has(aiParsed.categorySlug)
      ? aiParsed.categorySlug
      : params.categories[0]?.slug || 'electronics-gadgets';

  const sourcePrice =
    params.htmlMeta.price ??
    (typeof aiParsed?.sourcePrice === 'number' && aiParsed.sourcePrice > 0
      ? aiParsed.sourcePrice
      : null);

  const rawCurr = (aiParsed?.sourceCurrency || baseCurrency || 'USD').toUpperCase();
  const sourceCurrency: CurrencyCode =
    rawCurr === 'ETB' || rawCurr === 'EUR' ? (rawCurr as CurrencyCode) : 'USD';

  const sourceEtb =
    sourcePrice !== null
      ? sourceCurrency === 'USD'
        ? sourcePrice * params.rates.USD
        : sourceCurrency === 'EUR'
          ? sourcePrice * params.rates.EUR
          : sourcePrice
      : 0;

  const shippingEst =
    Number(aiParsed?.shippingEstimateEtb) > 0
      ? Math.round(Number(aiParsed?.shippingEstimateEtb))
      : sourceEtb > 0
        ? Math.round(Math.max(600, sourceEtb * 0.18))
        : 1200;

  const suggestedRetailEtb =
    Number(aiParsed?.suggestedRetailEtb) > 0
      ? Math.round(Number(aiParsed?.suggestedRetailEtb))
      : sourceEtb > 0
        ? Math.round((sourceEtb + shippingEst) * 1.28)
        : 0;

  const suggestedWholesaleEtb =
    Number(aiParsed?.suggestedWholesaleEtb) > 0
      ? Math.round(Number(aiParsed?.suggestedWholesaleEtb))
      : suggestedRetailEtb > 0
        ? Math.round(suggestedRetailEtb * 0.82)
        : 0;

  const title = (aiParsed?.title || params.htmlMeta.title || '').trim();
  const description = (aiParsed?.description || params.htmlMeta.description || '').trim();
  const images = params.htmlMeta.images.map(sanitizeHttpUrl).filter(Boolean);

  const missingFields = new Set<string>(
    Array.isArray(aiParsed?.missingFields) ? aiParsed.missingFields.map(String) : []
  );
  if (!title) missingFields.add('title');
  if (!description) missingFields.add('description');
  if (sourcePrice === null) missingFields.add('sourcePrice');
  if (images.length === 0) missingFields.add('images');
  if (suggestedRetailEtb <= 0) missingFields.add('suggestedRetailEtb');

  const mergedSpecs =
    params.htmlMeta.specs.length > 0
      ? params.htmlMeta.specs
      : Array.isArray(aiParsed?.specs)
        ? aiParsed.specs
            .filter((s) => s?.label && s?.value)
            .slice(0, 6)
            .map((s) => ({ label: String(s.label).trim(), value: String(s.value).trim() }))
        : [];

  return {
    importId: null,
    sourceUrl: params.htmlMeta.finalUrl || params.url,
    sourceSite: connector.name,
    sourceConnectorId: connector.id,
    dataMode: 'url_extracted',
    lastCheckedAt: nowIso,
    affiliateDisclosure: connector.affiliateDisclosure,
    title,
    brand: (aiParsed?.brand || params.htmlMeta.brand || '').trim(),
    model: (aiParsed?.model || params.htmlMeta.model || '').trim(),
    categorySlug: chosenCategory,
    subcategory: (aiParsed?.subcategory || 'Imported Finds').trim(),
    description,
    sourcePrice,
    sourceCurrency,
    suggestedRetailEtb,
    suggestedWholesaleEtb,
    suggestedMoq: Math.max(1, Number(aiParsed?.suggestedMoq) || 1),
    shippingEstimateEtb: shippingEst,
    resalePotentialNote:
      aiParsed?.resalePotentialNote?.trim() ||
      'Review landed cost (source price + customs/freight + category commission) before setting your final ETB price.',
    availability: (aiParsed?.availability || params.htmlMeta.availability || 'Verify on source site').trim(),
    shippingInfo: (aiParsed?.shippingInfo || 'International air/sea cargo to Addis Ababa').trim(),
    deliveryOptions:
      aiParsed?.deliveryOptions?.trim() || 'Addis Ababa Courier & Regional Bus Cargo (3-14 Days)',
    specs: mergedSpecs,
    images,
    missingFields: Array.from(missingFields),
    extractionNotes: params.htmlMeta.fetchNote,
  };
}

function sanitizeSvgMarkup(rawSvg: unknown): string {
  if (typeof rawSvg !== 'string') return '';
  let svg = rawSvg.trim();
  const match = svg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return '';
  svg = match[0];
  // Strip executable tags, foreignObject, and event handlers
  svg = svg
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|style|link|meta)[^>]*\/?>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(?:href|xlink:href)\s*=\s*(?:"(?:javascript:|https?:|data:)[^"]*"|'(?:javascript:|https?:|data:)[^']*')/gi, '')
    .replace(/javascript:/gi, '');
  if (!/^<svg\b/i.test(svg)) return '';
  return svg;
}

function sanitizeCssValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/@import/gi, '')
    .replace(/url\s*\(\s*["']?\s*(?:https?:|javascript:|\/\/)/gi, 'url(')
    .trim();
}

export async function runItemsDesignAssetAgent(params: {
  productTitle: string;
  productTitleAm?: string;
  categoryName: string;
  originType: string;
  city: string;
  brand: string;
  tag: string;
  priceEtb: number;
  moq: number;
  wholesalePriceEtb: number | null;
  styleDirective?: string;
}): Promise<{ assets: ItemsDesignAssetPack; model: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }

  const ai = createGeminiClient(apiKey);
  const start = Date.now();
  const model = 'gemini-4-hydrogen';

  const systemInstruction = `You are the dedicated UI/UX Graphic Design AI Agent for the FINDIT ETHIO Items Page.
STRICT SCOPE:
- Generate ONLY production-ready custom SVG and CSS visual assets for the active item card/page.
- NEVER generate page layouts, grid restructuring, pricing copy, marketing paragraphs, or stock/placeholder image URLs.
- NEVER use external URLs, <script>, <foreignObject>, <image>, or inline event handlers.
- Match the FINDIT ETHIO brand aesthetic:
  * Primary Highland Emerald: #0F291E
  * Burnished Gold Accent: #C59B38 (and luminous highlight #E2BC5B)
  * Warm Limestone Ivory Surface: #FAF8F3
  * Crisp Ethiopian architectural & highland botanical geometry (clean curved masks, tibeb diamond motifs, contour waves, rounded-cap duotone icons).
- Every SVG must include explicit xmlns="http://www.w3.org/2000/svg" and viewBox attributes so it renders cleanly standalone.
- Keep SVG geometry crisp, lightweight, and faithful to the specific product.`;

  const prompt = `Create a cohesive visual asset pack strictly for this Items Page product:
- Title: ${params.productTitle}${params.productTitleAm ? ` (${params.productTitleAm})` : ''}
- Brand: ${params.brand || 'FINDIT ETHIO'}
- Category: ${params.categoryName}
- Origin & Hub: ${params.originType === 'local' ? 'Ethiopian Made' : 'Global Import'} · ${params.city}
- Highlight Tag: ${params.tag || 'Verified'}
- Wholesale MOQ: ${params.moq > 1 && params.wholesalePriceEtb ? `MOQ ${params.moq}` : 'Single Retail Unit'}
${params.styleDirective?.trim() ? `- Custom Visual Directive: ${params.styleDirective.trim()}` : ''}

Produce:
1. organicImageMask:
   - label: short name (e.g. "Highland Contour Frame")
   - clipPathCss: valid CSS polygon(...) or path(...) or inset(... round ...) value for an aspect-[4/3] product image container
   - maskSvg: complete standalone <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"> containing a <defs><clipPath id="itemOrganicMask">...</clipPath></defs> plus an accent stroke frame in #C59B38
   - containerCss: production-ready CSS rule block using clip-path and subtle border/shadow framing
2. floatingCalloutBadge:
   - title: 2-3 words max (e.g. "Arba Minch Source")
   - subtitle: 2-4 words max
   - svgMarkup: complete standalone <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 64"> badge combining #0F291E pill/ribbon, #C59B38 vector emblem, and crisp <text> label
   - positioningCss: CSS rule block for floating badge corner placement (transform, drop-shadow)
3. featureIcons:
   - Exactly 3 cohesive <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"> icons (stroke="#0F291E" / "#C59B38", strokeWidth="1.75", rounded caps, zero stock icons) tailored to this product's physical traits.
4. backgroundTexture:
   - name: texture name
   - svgPatternMarkup: complete standalone seamless tile <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48"> using subtle low-opacity (#C59B38 / #0F291E, stroke-opacity 0.14) Ethiopian geometric or highland contour lines
   - cssSnippet: CSS snippet applying subtle texture via background-color and background-image.`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            aestheticName: { type: Type.STRING },
            palette: {
              type: Type.OBJECT,
              properties: {
                primary: { type: Type.STRING },
                accent: { type: Type.STRING },
                surface: { type: Type.STRING },
              },
              required: ['primary', 'accent', 'surface'],
            },
            organicImageMask: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                clipPathCss: { type: Type.STRING },
                maskSvg: { type: Type.STRING },
                containerCss: { type: Type.STRING },
              },
              required: ['label', 'clipPathCss', 'maskSvg', 'containerCss'],
            },
            floatingCalloutBadge: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                svgMarkup: { type: Type.STRING },
                positioningCss: { type: Type.STRING },
              },
              required: ['title', 'subtitle', 'svgMarkup', 'positioningCss'],
            },
            featureIcons: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  label: { type: Type.STRING },
                  svgMarkup: { type: Type.STRING },
                },
                required: ['id', 'label', 'svgMarkup'],
              },
            },
            backgroundTexture: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                svgPatternMarkup: { type: Type.STRING },
                cssSnippet: { type: Type.STRING },
              },
              required: ['name', 'svgPatternMarkup', 'cssSnippet'],
            },
          },
          required: [
            'aestheticName',
            'palette',
            'organicImageMask',
            'floatingCalloutBadge',
            'featureIcons',
            'backgroundTexture',
          ],
        },
      },
    });

    const parsed = extractJsonBlock<ItemsDesignAssetPack>(response.text || '');
    if (!parsed) {
      throw new Error('Design AI agent returned invalid asset JSON.');
    }

    const cleanIcons = (Array.isArray(parsed.featureIcons) ? parsed.featureIcons : [])
      .slice(0, 3)
      .map((ic, idx) => ({
        id: String(ic.id || `icon-${idx + 1}`).replace(/[^a-z0-9_-]/gi, ''),
        label: String(ic.label || `Feature ${idx + 1}`).slice(0, 48),
        svgMarkup: sanitizeSvgMarkup(ic.svgMarkup),
      }))
      .filter((ic) => ic.svgMarkup.length > 0);

    const cleanAssets: ItemsDesignAssetPack = {
      aestheticName: String(parsed.aestheticName || 'FINDIT ETHIO Highland Studio').slice(0, 80),
      palette: {
        primary: /^#[0-9a-f]{3,8}$/i.test(parsed.palette?.primary || '') ? parsed.palette.primary : '#0F291E',
        accent: /^#[0-9a-f]{3,8}$/i.test(parsed.palette?.accent || '') ? parsed.palette.accent : '#C59B38',
        surface: /^#[0-9a-f]{3,8}$/i.test(parsed.palette?.surface || '') ? parsed.palette.surface : '#FAF8F3',
      },
      organicImageMask: {
        label: String(parsed.organicImageMask?.label || 'Organic Contour Mask').slice(0, 60),
        clipPathCss: sanitizeCssValue(parsed.organicImageMask?.clipPathCss || 'inset(0 round 24px 8px 24px 8px)'),
        maskSvg: sanitizeSvgMarkup(parsed.organicImageMask?.maskSvg),
        containerCss: sanitizeCssValue(parsed.organicImageMask?.containerCss),
      },
      floatingCalloutBadge: {
        title: String(parsed.floatingCalloutBadge?.title || params.city).slice(0, 40),
        subtitle: String(parsed.floatingCalloutBadge?.subtitle || 'Verified Origin').slice(0, 50),
        svgMarkup: sanitizeSvgMarkup(parsed.floatingCalloutBadge?.svgMarkup),
        positioningCss: sanitizeCssValue(parsed.floatingCalloutBadge?.positioningCss),
      },
      featureIcons: cleanIcons,
      backgroundTexture: {
        name: String(parsed.backgroundTexture?.name || 'Tibeb Contour Mesh').slice(0, 60),
        svgPatternMarkup: sanitizeSvgMarkup(parsed.backgroundTexture?.svgPatternMarkup),
        cssSnippet: sanitizeCssValue(parsed.backgroundTexture?.cssSnippet),
      },
    };

    logAiUsage({
      providerId: 'gemini',
      taskType: 'items_design_assets',
      modelName: model,
      latencyMs: Date.now() - start,
      tokensUsed: Number(response.usageMetadata?.totalTokenCount || 0),
      costUsd: 0,
      status: 'success',
    });

    return { assets: cleanAssets, model };
  } catch (err) {
    logAiUsage({
      providerId: 'gemini',
      taskType: 'items_design_assets',
      modelName: model,
      latencyMs: Date.now() - start,
      tokensUsed: 0,
      costUsd: 0,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Design asset generation failed',
    });
    throw err;
  }
}

