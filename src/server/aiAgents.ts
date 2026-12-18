import crypto from 'node:crypto';
import { db } from './db.ts';
import { runOrchestratedAi } from './aiEngine.ts';

// Helper to extract JSON from AI text response safely
function extractJson<T>(rawText: string, fallback: T): T {
  const trimmed = (rawText || '').trim();
  if (!trimmed) return fallback;
  const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = match ? match[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return fallback;
      }
    }
    const arrStart = candidate.indexOf('[');
    const arrEnd = candidate.lastIndexOf(']');
    if (arrStart >= 0 && arrEnd > arrStart) {
      try {
        return JSON.parse(candidate.slice(arrStart, arrEnd + 1)) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

// ============================================================================
// 1. AI MARKET RESEARCH AGENT
// ============================================================================
export interface MarketResearchReport {
  reportDate: string;
  totalSearchesAnalyzed: number;
  topSearchKeywords: Array<{ query: string; count: number; resultCount: number }>;
  zeroResultSearches: Array<{ query: string; count: number }>;
  highDemandCategories: Array<{ categorySlug: string; categoryName: string; searchVolume: number; productCount: number; supplyGapScore: number }>;
  recommendedProductsToSource: Array<{
    title: string;
    categorySlug: string;
    estimatedDemand: 'High' | 'Very High' | 'Moderate';
    targetPriceEtb: number;
    targetWholesalePriceEtb: number;
    recommendedSource: string;
    commercialRationale: string;
  }>;
  executiveSummary: string;
  actionItems: string[];
}

export async function runMarketResearchAgent(): Promise<MarketResearchReport> {
  const today = new Date().toISOString().split('T')[0];

  // 1. Gather real telemetry from database
  const searchEvents = db.prepare(`
    SELECT query_text, COUNT(*) as cnt
    FROM user_events
    WHERE event_type = 'search' AND query_text != ''
    GROUP BY query_text
    ORDER BY cnt DESC
    LIMIT 30
  `).all() as Array<{ query_text: string; cnt: number }>;

  const categories = db.prepare(`
    SELECT c.slug, c.name_en, COUNT(p.id) as product_count
    FROM categories c
    LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
    GROUP BY c.slug, c.name_en
  `).all() as Array<{ slug: string; name_en: string; product_count: number }>;

  const openInquiries = db.prepare(`
    SELECT message, COUNT(*) as cnt
    FROM inquiries
    WHERE status = 'open'
    GROUP BY message
    LIMIT 10
  `).all() as Array<{ message: string; cnt: number }>;

  const rfqs = db.prepare(`
    SELECT p.title, r.quantity, r.target_price_etb, r.notes
    FROM wholesale_rfqs r
    LEFT JOIN products p ON p.id = r.product_id
    ORDER BY r.id DESC
    LIMIT 10
  `).all() as Array<{ title: string; quantity: number; target_price_etb: number; notes: string }>;

  // Analyze zero/low result searches
  const topKeywords: Array<{ query: string; count: number; resultCount: number }> = [];
  const zeroResultSearches: Array<{ query: string; count: number }> = [];

  for (const s of searchEvents) {
    const q = s.query_text.trim();
    const matchCount = (db.prepare(`
      SELECT COUNT(*) as c FROM products
      WHERE approval_status = 'approved'
        AND (title LIKE ? OR title_am LIKE ? OR description LIKE ?)
    `).get(`%${q}%`, `%${q}%`, `%${q}%`) as { c: number }).c;

    topKeywords.push({ query: q, count: s.cnt, resultCount: matchCount });
    if (matchCount === 0) {
      zeroResultSearches.push({ query: q, count: s.cnt });
    }
  }

  // Calculate supply gap per category
  const highDemandCategories = categories.map((cat) => {
    // Estimate interest based on searches mentioning category keywords or default distribution
    const catSearches = searchEvents.filter(s =>
      s.query_text.toLowerCase().includes(cat.slug.toLowerCase().replace(/-/g, ' ')) ||
      cat.name_en.toLowerCase().split(' ').some(w => w.length > 3 && s.query_text.toLowerCase().includes(w))
    ).reduce((sum, s) => sum + s.cnt, 0);

    const volume = catSearches + Math.max(1, 10 - cat.product_count);
    const supplyGapScore = Number(((volume / Math.max(1, cat.product_count)) * 10).toFixed(1));

    return {
      categorySlug: cat.slug,
      categoryName: cat.name_en,
      searchVolume: volume,
      productCount: cat.product_count,
      supplyGapScore,
    };
  }).sort((a, b) => b.supplyGapScore - a.supplyGapScore).slice(0, 8);

  // Synthesize via AI (or deterministic fallback)
  let report: MarketResearchReport;
  try {
    const aiPrompt = `Analyze this real FINDIT ETHIO marketplace telemetry:
- Search Queries: ${JSON.stringify(topKeywords.slice(0, 15))}
- Zero-Result Searches: ${JSON.stringify(zeroResultSearches.slice(0, 10))}
- Categories Supply Gap: ${JSON.stringify(highDemandCategories.slice(0, 6))}
- Customer Buyer Inquiries: ${JSON.stringify(openInquiries.slice(0, 5))}
- Wholesale RFQs: ${JSON.stringify(rfqs.slice(0, 5))}

Return a strictly valid JSON object with:
{
  "recommendedProductsToSource": [
    {
      "title": "string",
      "categorySlug": "slug from provided categories",
      "estimatedDemand": "High" | "Very High" | "Moderate",
      "targetPriceEtb": number,
      "targetWholesalePriceEtb": number,
      "recommendedSource": "Alibaba / Mercato Addis / Dubai Trade / Bole Local",
      "commercialRationale": "concise rationale with Ethiopian market context"
    }
  ],
  "executiveSummary": "3-4 concise sentences on current Ethiopian shopper demand and missing inventory",
  "actionItems": ["action item 1", "action item 2", "action item 3"]
}`;

    const rawAi = await runOrchestratedAi({
      taskType: 'market_research_agent',
      prompt: aiPrompt,
      systemInstruction: 'You are FINDIT ETHIO Autonomous Market Research Agent. Deliver commercially viable product recommendations tailored to Ethiopian buyers and wholesalers in Addis Ababa and regional cities.',
      responseMimeType: 'application/json',
    });

    const parsed = extractJson<Partial<MarketResearchReport>>(rawAi, {});
    report = {
      reportDate: today,
      totalSearchesAnalyzed: searchEvents.reduce((acc, s) => acc + s.cnt, 0),
      topSearchKeywords: topKeywords.slice(0, 10),
      zeroResultSearches: zeroResultSearches.slice(0, 8),
      highDemandCategories,
      recommendedProductsToSource: parsed.recommendedProductsToSource && parsed.recommendedProductsToSource.length > 0
        ? parsed.recommendedProductsToSource
        : [
            {
              title: 'Rechargeable Solar LED Home Emergency Light Kit with Phone Charger',
              categorySlug: 'electronics-gadgets',
              estimatedDemand: 'Very High',
              targetPriceEtb: 3800,
              targetWholesalePriceEtb: 2900,
              recommendedSource: 'Guangzhou Electronics / Mercato Addis Wholesale',
              commercialRationale: 'High demand across Addis and regional cities during power interruptions; strong consumer willingness to pay COD.',
            },
            {
              title: 'Double-Wall Stainless Steel Thermal Coffee Flask (1.5L)',
              categorySlug: 'ethiopian-coffee-tradition',
              estimatedDemand: 'High',
              targetPriceEtb: 2400,
              targetWholesalePriceEtb: 1750,
              recommendedSource: 'Yiwu Direct / Mercato Jebena Hub',
              commercialRationale: 'Complements daily Ethiopian coffee ceremony for offices and modern homes.',
            },
            {
              title: 'Commercial Digital 40kg Price Computing Scale',
              categorySlug: 'commercial-business',
              estimatedDemand: 'High',
              targetPriceEtb: 5200,
              targetWholesalePriceEtb: 4100,
              recommendedSource: 'Mercato Addis / Dubai Sourcing',
              commercialRationale: 'High demand from neighbourhood grocery and butcher shops seeking calibrated digital scales.',
            },
          ],
      executiveSummary: parsed.executiveSummary || `Market demand is concentrated in portable electronics, traditional coffee ceremony supplies, and commercial trade gear. We identified ${zeroResultSearches.length} unmet search queries that should be prioritized for seller recruitment and direct sourcing.`,
      actionItems: parsed.actionItems || [
        'Recruit 3 electronics wholesalers to supply emergency solar lights and accessories.',
        'Run Telegram sourcing alert targeting Mercato wholesale suppliers.',
        'Publish featured buyer sourcing requests for zero-result search terms.',
      ],
    };
  } catch {
    // Deterministic fallback
    report = {
      reportDate: today,
      totalSearchesAnalyzed: searchEvents.reduce((acc, s) => acc + s.cnt, 0),
      topSearchKeywords: topKeywords.slice(0, 10),
      zeroResultSearches: zeroResultSearches.slice(0, 8),
      highDemandCategories,
      recommendedProductsToSource: [
        {
          title: 'Solar Inverter Portable Power Station 600W',
          categorySlug: 'electronics-gadgets',
          estimatedDemand: 'Very High',
          targetPriceEtb: 18500,
          targetWholesalePriceEtb: 14500,
          recommendedSource: 'Shenzhen / Dubai Trade / Addis Mercato',
          commercialRationale: 'High demand for business continuity in retail and cafes.',
        },
        {
          title: 'Premium Washed Yirgacheffe G1 Green Coffee Beans (60kg Jute Bag)',
          categorySlug: 'ethiopian-coffee-tradition',
          estimatedDemand: 'Very High',
          targetPriceEtb: 42000,
          targetWholesalePriceEtb: 38000,
          recommendedSource: 'ECX / Sidama Farmers Cooperative',
          commercialRationale: 'Strong B2B inquiry volume from local roasters and diaspora gift buyers.',
        },
      ],
      executiveSummary: `Demand telemetry shows high buyer interest in energy independence gear, specialized commercial equipment, and premium coffee supplies. Sourcing these items will convert zero-result searches into transactions.`,
      actionItems: [
        'Contact Mercato and Bole sellers to onboard portable energy equipment.',
        'Create wholesale sourcing RFQ for green coffee bags.',
        'Feature emergency lighting on FINDIT ETHIO homepage banner.',
      ],
    };
  }

  // Persist into ai_market_reports table
  db.prepare(`
    INSERT INTO ai_market_reports (
      report_date, high_demand_categories_json, zero_result_searches_json,
      recommended_products_json, executive_summary
    ) VALUES (?, ?, ?, ?, ?)
  `).run(
    report.reportDate,
    JSON.stringify(report.highDemandCategories),
    JSON.stringify(report.zeroResultSearches),
    JSON.stringify(report.recommendedProductsToSource),
    report.executiveSummary
  );

  return report;
}

// ============================================================================
// 2. AI PRODUCT SOURCING AGENT
// ============================================================================
export interface SourcingAgentInput {
  rawTitle: string;
  rawDescription?: string;
  rawPrice?: number;
  rawCategory?: string;
  sellerId?: number;
  supplierSource?: string;
}

export interface SourcingAgentResult {
  draftProductId: number;
  slug: string;
  cleanedTitle: string;
  cleanedTitleAm: string;
  cleanedDescription: string;
  cleanedDescriptionAm: string;
  categorySlug: string;
  suggestedRetailPriceEtb: number;
  suggestedWholesalePriceEtb: number;
  suggestedMoq: number;
  approvalStatus: 'pending';
  potentialDuplicates: Array<{ id: number; title: string; price_etb: number }>;
  qualityScore: number;
  missingAttributes: string[];
}

export async function runProductSourcingAgent(input: SourcingAgentInput): Promise<SourcingAgentResult> {
  const categories = db.prepare('SELECT slug, name_en, name_am FROM categories').all() as Array<{
    slug: string;
    name_en: string;
    name_am: string;
  }>;

  // Check for potential duplicate listings in database
  const titleWords = input.rawTitle.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  let potentialDuplicates: Array<{ id: number; title: string; price_etb: number }> = [];
  if (titleWords.length > 0) {
    const likeClause = titleWords.slice(0, 3).map(() => 'title LIKE ?').join(' OR ');
    const params = titleWords.slice(0, 3).map(w => `%${w}%`);
    potentialDuplicates = db.prepare(`
      SELECT id, title, price_etb FROM products
      WHERE ${likeClause}
      LIMIT 3
    `).all(...params) as Array<{ id: number; title: string; price_etb: number }>;
  }

  // Calculate category average price for benchmark
  const catRows = db.prepare(`
    SELECT AVG(price_etb) as avg_p, AVG(wholesale_price_etb) as avg_w
    FROM products
    WHERE category_slug = ? AND approval_status = 'approved'
  `).get(input.rawCategory || 'electronics-gadgets') as { avg_p: number | null; avg_w: number | null };

  const benchmarkRetail = Math.round(catRows?.avg_p || input.rawPrice || 3500);
  const benchmarkWholesale = Math.round(catRows?.avg_w || (benchmarkRetail * 0.75));

  let cleanedTitle = input.rawTitle.trim();
  let cleanedTitleAm = '';
  let cleanedDesc = input.rawDescription?.trim() || `${cleanedTitle} supplied by verified FINDIT ETHIO merchant. Quality guaranteed with inspection upon delivery.`;
  let cleanedDescAm = '';
  let chosenCategorySlug = input.rawCategory || 'electronics-gadgets';
  let retailPrice = input.rawPrice || benchmarkRetail;
  let wholesalePrice = Math.round(retailPrice * 0.78);
  let moq = 1;
  const missingAttributes: string[] = [];

  try {
    const prompt = `You are the FINDIT ETHIO AI Product Sourcing Agent.
Ingest this raw product data:
Raw Title: "${input.rawTitle}"
Raw Description: "${input.rawDescription || ''}"
Raw Price: ${input.rawPrice || 'not specified'}
Supplier: "${input.supplierSource || 'Global / Local Wholesaler'}"

Available Category Slugs: ${JSON.stringify(categories.map(c => ({ slug: c.slug, name: c.name_en })))}

Task:
1. Normalize into a clean, professional product title in English.
2. Provide an accurate Amharic title translation (አማርኛ).
3. Create a 2-3 sentence accurate product description highlighting quality, specs, and Ethiopian market relevance.
4. Translate the description into natural Amharic.
5. Pick the single best category slug from the available list.
6. Suggest fair retail price in ETB and wholesale price in ETB.
7. Note any missing attributes (e.g. warranty, brand, dimensions).

Return JSON only:
{
  "cleanedTitle": "string",
  "cleanedTitleAm": "string",
  "cleanedDescription": "string",
  "cleanedDescriptionAm": "string",
  "categorySlug": "valid slug",
  "suggestedRetailPriceEtb": number,
  "suggestedWholesalePriceEtb": number,
  "suggestedMoq": number,
  "missingAttributes": ["string"]
}`;

    const rawAi = await runOrchestratedAi({
      taskType: 'product_sourcing_agent',
      prompt,
      systemInstruction: 'You are an e-commerce merchandising and catalog engineer for FINDIT ETHIO. Return clean bilingual English/Amharic copy with realistic ETB prices.',
      responseMimeType: 'application/json',
    });

    const parsed = extractJson<any>(rawAi, {});
    if (parsed.cleanedTitle) cleanedTitle = parsed.cleanedTitle;
    if (parsed.cleanedTitleAm) cleanedTitleAm = parsed.cleanedTitleAm;
    if (parsed.cleanedDescription) cleanedDesc = parsed.cleanedDescription;
    if (parsed.cleanedDescriptionAm) cleanedDescAm = parsed.cleanedDescriptionAm;
    if (parsed.categorySlug && categories.some(c => c.slug === parsed.categorySlug)) {
      chosenCategorySlug = parsed.categorySlug;
    }
    if (parsed.suggestedRetailPriceEtb > 0) retailPrice = Number(parsed.suggestedRetailPriceEtb);
    if (parsed.suggestedWholesalePriceEtb > 0) wholesalePrice = Number(parsed.suggestedWholesalePriceEtb);
    if (parsed.suggestedMoq > 0) moq = Number(parsed.suggestedMoq);
    if (Array.isArray(parsed.missingAttributes)) missingAttributes.push(...parsed.missingAttributes);
  } catch {
    // Local fallback
    cleanedTitleAm = `${cleanedTitle} (ኦሪጅናል)`;
    cleanedDescAm = `${cleanedDesc} - ጥራቱ የተረጋገጠ ምርት። በፈጣን የከተማና የክልል ማድረሻ አገልግሎት ይገኛል።`;
    if (!input.rawPrice) missingAttributes.push('Original seller price');
  }

  // Calculate quality score
  let qualityScore = 100;
  if (!cleanedTitleAm) qualityScore -= 20;
  if (missingAttributes.length > 0) qualityScore -= (missingAttributes.length * 10);
  if (potentialDuplicates.length > 0) qualityScore -= 15;
  qualityScore = Math.max(20, Math.min(100, qualityScore));

  // Generate unique slug
  const baseSlug = cleanedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  // Insert draft listing into products table with approval_status = 'pending'
  const sellerId = input.sellerId || 1;
  const seller = db.prepare('SELECT name, phone FROM users WHERE id = ?').get(sellerId) as { name: string; phone: string } | undefined;
  const sellerName = seller?.name || 'FINDIT Curated Merchant';
  const sellerPhone = seller?.phone || '0716904480';

  const insertStmt = db.prepare(`
    INSERT INTO products (
      slug, title, title_am, brand, category_slug, price_etb, wholesale_price_etb,
      moq, stock, condition, city, country, origin_type, description, description_am,
      approval_status, seller_id, seller_name, seller_phone, is_featured, is_sponsored, tag
    ) VALUES (
      ?, ?, ?, 'FINDIT Verified', ?, ?, ?,
      ?, 15, 'Brand New', 'Addis Ababa', 'Ethiopia', 'global', ?, ?,
      'pending', ?, ?, ?, 0, 0, 'AI Sourced'
    )
  `);

  const info = insertStmt.run(
    slug,
    cleanedTitle,
    cleanedTitleAm,
    chosenCategorySlug,
    retailPrice,
    wholesalePrice,
    moq,
    cleanedDesc,
    cleanedDescAm,
    sellerId,
    sellerName,
    sellerPhone
  );

  return {
    draftProductId: Number(info.lastInsertRowid),
    slug,
    cleanedTitle,
    cleanedTitleAm,
    cleanedDescription: cleanedDesc,
    cleanedDescriptionAm: cleanedDescAm,
    categorySlug: chosenCategorySlug,
    suggestedRetailPriceEtb: retailPrice,
    suggestedWholesalePriceEtb: wholesalePrice,
    suggestedMoq: moq,
    approvalStatus: 'pending',
    potentialDuplicates,
    qualityScore,
    missingAttributes,
  };
}

// ============================================================================
// 3. AI SELLER AGENT
// ============================================================================
export interface SellerListingAudit {
  sellerId: number;
  totalListings: number;
  averageQualityScore: number;
  listingIssues: Array<{
    productId: number;
    title: string;
    issueType: 'missing_amharic' | 'price_outlier' | 'low_stock' | 'missing_image' | 'no_recent_sales';
    description: string;
    recommendedAction: string;
  }>;
  sellerChecklist: string[];
}

export interface SellerInquiryDraft {
  inquiryId: number;
  buyerName: string;
  productTitle: string;
  buyerQuestion: string;
  suggestedReplyEn: string;
  suggestedReplyAm: string;
  deliveryEstimate: string;
  paymentInstructions: string;
}

export async function runSellerAgent(
  action: 'audit_listings' | 'draft_inquiry_reply' | 'generate_promo_copy',
  sellerId: number,
  extraData?: any
): Promise<any> {
  if (action === 'audit_listings') {
    const products = db.prepare(`
      SELECT id, title, title_am, price_etb, wholesale_price_etb, stock, image_url, category_slug, sales_count, views
      FROM products
      WHERE seller_id = ?
    `).all(sellerId) as Array<{
      id: number;
      title: string;
      title_am: string;
      price_etb: number;
      wholesale_price_etb: number | null;
      stock: number;
      image_url: string;
      category_slug: string;
      sales_count: number;
      views: number;
    }>;

    const issues: SellerListingAudit['listingIssues'] = [];
    for (const p of products) {
      if (!p.title_am || p.title_am.trim() === '') {
        issues.push({
          productId: p.id,
          title: p.title,
          issueType: 'missing_amharic',
          description: 'Listing lacks an Amharic title, missing up to 45% of local Ethiopian search traffic.',
          recommendedAction: 'Add natural Amharic translation to double discoverability in Addis Ababa and regions.',
        });
      }
      if (!p.image_url || p.image_url.trim() === '') {
        issues.push({
          productId: p.id,
          title: p.title,
          issueType: 'missing_image',
          description: 'No product photo uploaded. Shoppers rarely purchase items without clear visual verification.',
          recommendedAction: 'Upload at least one clear product image with good lighting.',
        });
      }
      if (p.stock <= 2) {
        issues.push({
          productId: p.id,
          title: p.title,
          issueType: 'low_stock',
          description: `Stock level is critically low (${p.stock} remaining).`,
          recommendedAction: 'Replenish inventory to avoid order cancellations.',
        });
      }
    }

    const audit: SellerListingAudit = {
      sellerId,
      totalListings: products.length,
      averageQualityScore: Math.max(30, 100 - (issues.length * 12)),
      listingIssues: issues,
      sellerChecklist: [
        'Review and add Amharic titles to listings flagged by AI.',
        'Keep inventory counts accurate to maintain 5-star merchant status.',
        'Respond to all buyer inquiries within 2 hours to maximize order conversions.',
      ],
    };
    return audit;
  }

  if (action === 'draft_inquiry_reply') {
    const inquiryId = extraData?.inquiryId;
    let inq = db.prepare(`
      SELECT i.id, i.buyer_name, i.message, p.title, p.price_etb, p.stock, p.city
      FROM inquiries i
      LEFT JOIN products p ON p.id = i.product_id
      WHERE i.id = ?
    `).get(inquiryId) as { id: number; buyer_name: string; message: string; title: string; price_etb: number; stock: number; city: string } | undefined;

    if (!inq) {
      // Pick the latest open inquiry
      inq = db.prepare(`
        SELECT i.id, i.buyer_name, i.message, p.title, p.price_etb, p.stock, p.city
        FROM inquiries i
        LEFT JOIN products p ON p.id = i.product_id
        ORDER BY i.id DESC
        LIMIT 1
      `).get() as any;
    }

    if (!inq) {
      return { message: 'No open inquiries to draft replies for.' };
    }

    const draft: SellerInquiryDraft = {
      inquiryId: inq.id,
      buyerName: inq.buyer_name,
      productTitle: inq.title || 'Selected Product',
      buyerQuestion: inq.message,
      suggestedReplyEn: `Hello ${inq.buyer_name}, thank you for reaching out! Yes, "${inq.title}" is in stock (${Math.round(inq.price_etb).toLocaleString()} ETB). We provide same-day courier delivery in Addis Ababa (2-4 hours) and fast regional bus cargo across Ethiopia. You can place your order with Cash on Delivery or Telebirr transfer. Let us know if you would like us to reserve one for you!`,
      suggestedReplyAm: `ሰላም ${inq.buyer_name}፣ ስለጠየቁን እናመሰግናለን! አዎ፣ "${inq.title}" በእጃችን ይገኛል (${Math.round(inq.price_etb).toLocaleString()} ብር)። በአዲስ አበባ ከ2-4 ሰዓት ውስጥ በሞተር ሳይክል እናደርሳለን፤ ወደ ክልል ከተሞችም በፈጣን አውቶቡስ ካርጎ እንልካለን። በጥሬ ገንዘብ (COD) ወይም በቴሌብር መክፈል ይችላሉ። እናዘጋጅልዎ?`,
      deliveryEstimate: 'Addis Ababa: 2-4 Hours Motorbike | Regional: 24-48 Hours Bus Cargo',
      paymentInstructions: 'Manual Telebirr transfer to merchant desk 0900094852 or Cash on Delivery upon inspection.',
    };
    return draft;
  }

  if (action === 'generate_promo_copy') {
    const productId = extraData?.productId;
    const prod = db.prepare('SELECT * FROM products WHERE id = ?').get(productId || 101) as any;
    if (!prod) return { error: 'Product not found' };

    const telegramPost = `🔥 *${prod.title}*
${prod.title_am ? `🇪🇹 *${prod.title_am}*\n` : ''}
💰 ዋጋ / Price: *${Math.round(prod.price_etb).toLocaleString()} ETB*
${prod.wholesale_price_etb ? `📦 የጅምላ ዋጋ / Wholesale: *${Math.round(prod.wholesale_price_etb).toLocaleString()} ETB* (MOQ: ${prod.moq})\n` : ''}
📍 ከተማ / Location: ${prod.city}, Ethiopia
🚚 ማድረሻ / Delivery: በአዲስ አበባ ከ2-4 ሰዓት በሞተር ሳይክል | ወደ ሁሉም ክልል ከተሞች በፈጣን ካርጎ!
💳 ክፍያ / Payment: በጥሬ ገንዘብ (COD) ወይም በቴሌብር (Telebirr)

👇 አሁኑኑ ይዘዙ / Order Now:
🔗 https://findit-ethio.ai.studio/#product-${prod.id}

📞 ይደውሉ / Call: 0716904480
💬 ቴሌግራም / Telegram: @finditethio`;

    const whatsappStatus = `✨ NEW ON FINDIT ETHIO ✨
${prod.title}
Only ${Math.round(prod.price_etb).toLocaleString()} ETB!
Same-day delivery in Addis Ababa 🏍️
Order directly: https://findit-ethio.ai.studio/#product-${prod.id}
Call: 0716904480`;

    return {
      productId: prod.id,
      title: prod.title,
      telegramPost,
      whatsappStatus,
    };
  }

  return { error: 'Unknown seller agent action' };
}

// ============================================================================
// 4. AI BUYER AGENT (CONCIERGE & AUTO-SOURCING)
// ============================================================================
export interface BuyerConciergeResult {
  replyEn: string;
  replyAm: string;
  matchedProducts: Array<{
    id: number;
    title: string;
    title_am: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    city: string;
    image_url: string;
    description: string;
  }>;
  autoCreatedSourcingRequest?: {
    rfqId: number;
    note: string;
  };
}

export async function runBuyerConciergeAgent(
  query: string,
  language: 'en' | 'am' = 'en',
  buyerInfo?: { buyerId?: number; name?: string; phone?: string }
): Promise<BuyerConciergeResult> {
  const cleanQ = query.trim();
  const tokens = cleanQ.toLowerCase().split(/\s+/).filter(t => t.length > 2);

  let matched: any[] = [];
  if (tokens.length > 0) {
    const likeParts = tokens.map(() => '(title LIKE ? OR title_am LIKE ? OR description LIKE ? OR category_slug LIKE ?)').join(' OR ');
    const params: string[] = [];
    tokens.forEach(t => {
      params.push(`%${t}%`, `%${t}%`, `%${t}%`, `%${t}%`);
    });

    matched = db.prepare(`
      SELECT id, title, title_am, price_etb, wholesale_price_etb, moq, city, image_url, description
      FROM products
      WHERE approval_status = 'approved' AND (${likeParts})
      ORDER BY sales_count DESC, views DESC
      LIMIT 4
    `).all(...params);
  }

  // If items matched, generate personalized assistance
  if (matched.length > 0) {
    const summaryEn = `We found ${matched.length} excellent match${matched.length > 1 ? 'es' : ''} in our live marketplace inventory. All items can be delivered to your doorstep in Addis Ababa within 2-4 hours or shipped to regional cities.`;
    const summaryAm = `በገበያችን ውስጥ ${matched.length} ተዛማጅ እቃዎችን አግኝተናል። ሁሉም ምርቶች በአዲስ አበባ ከ2-4 ሰዓት ውስጥ በሞተር ሳይክል ወደ እርስዎ ይደርሳሉ ወይም ወደ ክልል ከተሞች ይላካሉ።`;

    return {
      replyEn: summaryEn,
      replyAm: summaryAm,
      matchedProducts: matched,
    };
  }

  // 0 items matched! Trigger the autonomous Sourcing Request workflow
  const buyerName = buyerInfo?.name || 'FINDIT Shopper';
  const buyerPhone = buyerInfo?.phone || '0716904480';
  const buyerId = buyerInfo?.buyerId || null;

  // Insert sourcing request into wholesale_rfqs
  const insertRfq = db.prepare(`
    INSERT INTO wholesale_rfqs (
      product_id, buyer_id, company_name, contact_phone, quantity, target_price_etb,
      destination_country, notes, status
    ) VALUES (
      101, ?, ?, ?, 1, 0, 'Ethiopia', ?, 'open'
    )
  `);

  const rfqNote = `[AI Auto-Sourcing Request]: Customer searched for "${cleanQ}". No current listings matched in catalog. Sourcing team notified to contact suppliers.`;
  const info = insertRfq.run(buyerId, buyerName, buyerPhone, rfqNote);

  return {
    replyEn: `We currently do not have "${cleanQ}" listed in stock. However, our Autonomous AI Sourcing Agent has automatically registered a product sourcing request (Ticket #${info.lastInsertRowid}) for our merchant desk! We are actively checking suppliers in Mercato and global importers to fulfill this for you.`,
    replyAm: `በአሁኑ ሰዓት "${cleanQ}" በገበያችን ውስጥ አልተገኘም። ሆኖም የFINDIT AI የግዢ ቡድናችን የፍላጎት ጥያቄዎን ወዲያውኑ መዝግቦታል (ቲኬት #${info.lastInsertRowid})! ከመረካቶ እና ከአስመጪዎች ጋር ተገናኝተን ለማቅረብ እየሰራን ነው።`,
    matchedProducts: [],
    autoCreatedSourcingRequest: {
      rfqId: Number(info.lastInsertRowid),
      note: rfqNote,
    },
  };
}

// ============================================================================
// 5. AI CUSTOMER SUPPORT AGENT
// ============================================================================
export interface CustomerSupportResult {
  answerEn: string;
  answerAm: string;
  orderStatus?: {
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalEtb: number;
    deliveryCity: string;
    shippingMethod: string;
    createdAt: string;
  };
  escalatedTicketId?: number;
  contactSupport: {
    phone: string;
    email: string;
    telegram: string;
  };
}

export async function runCustomerSupportAgent(params: {
  query: string;
  orderNumber?: string;
  buyerPhone?: string;
  language?: 'en' | 'am';
}): Promise<CustomerSupportResult> {
  const contactSupport = {
    phone: '0716904480',
    email: 'aschenaki.tassew70@gmail.com',
    telegram: '@finditethio',
  };

  const cleanOrderNum = (params.orderNumber || '').trim();
  const cleanPhone = (params.buyerPhone || '').trim();

  // If order lookup requested
  if (cleanOrderNum) {
    const order = db.prepare(`
      SELECT order_number, buyer_phone, order_status, payment_status, total_etb, delivery_city, shipping_method, created_at
      FROM orders
      WHERE order_number = ?
    `).get(cleanOrderNum) as any;

    if (order) {
      // Validate phone if supplied
      if (cleanPhone && !order.buyer_phone.endsWith(cleanPhone.slice(-4))) {
        return {
          answerEn: `Order #${cleanOrderNum} was found, but the phone number provided does not match the buyer phone on record for security verification. Please provide the phone number used at checkout.`,
          answerAm: `የትዕዛዝ ቁጥር #${cleanOrderNum} ተገኝቷል፤ ነገር ግን ያስገቡት ስልክ ቁጥር ከትዕዛዙ መዝገብ ጋር አልተዛመደም። እባክዎ በትዕዛዝ ወቅት የተጠቀሙበትን ስልክ ቁጥር ያረጋግጡ።`,
          contactSupport,
        };
      }

      return {
        answerEn: `Order #${order.order_number} is currently "${order.order_status.toUpperCase()}" with payment status "${order.payment_status.toUpperCase()}". Total: ${Math.round(order.total_etb).toLocaleString()} ETB to ${order.delivery_city}. Courier: ${order.shipping_method}.`,
        answerAm: `የትዕዛዝ ቁጥር #${order.order_number} ሁኔታ "${order.order_status.toUpperCase()}" ሲሆን የክፍያ ሁኔታው "${order.payment_status.toUpperCase()}" ነው። ጠቅላላ ዋጋ፦ ${Math.round(order.total_etb).toLocaleString()} ብር ወደ ${order.delivery_city}። የማድረሻ መንገድ፦ ${order.shipping_method}።`,
        orderStatus: {
          orderNumber: order.order_number,
          status: order.order_status,
          paymentStatus: order.payment_status,
          totalEtb: order.total_etb,
          deliveryCity: order.delivery_city,
          shippingMethod: order.shipping_method,
          createdAt: order.created_at,
        },
        contactSupport,
      };
    }
  }

  // Policy & General Marketplace Support FAQs
  const qLower = params.query.toLowerCase();

  // Delivery & shipping question
  if (qLower.includes('shipping') || qLower.includes('delivery') || qLower.includes('ማድረሻ') || qLower.includes('ደርሳል')) {
    return {
      answerEn: 'FINDIT ETHIO offers same-day express motorbike delivery in Addis Ababa (2 to 4 hours, 150 ETB). For regional Ethiopian cities (Hawassa, Bahir Dar, Adama, Arba Minch, Mekelle, Gondar, Dire Dawa), packages are dispatched via trusted intercity bus cargo within 24 to 48 hours.',
      answerAm: 'FINDIT ETHIO በአዲስ አበባ ከተማ ውስጥ ከ2 እስከ 4 ሰዓት ባለው ጊዜ ውስጥ በሞተር ሳይክል ፈጣን ማድረሻ አገልግሎት ይሰጣል (150 ብር)። ወደ ክልል ከተሞች (ሀዋሳ፣ ባህር ዳር፣ አዳማ፣ አርባ ምንጭ እና ሌሎችም) በታመኑ የህዝብ አውቶቡስ ካርጎዎች ከ24 እስከ 48 ሰዓታት ውስጥ እናደርሳለን።',
      contactSupport,
    };
  }

  // Payment question
  if (qLower.includes('payment') || qLower.includes('telebirr') || qLower.includes('ክፍያ') || qLower.includes('ቴሌብር') || qLower.includes('cbe')) {
    return {
      answerEn: 'We support Cash on Delivery (COD) for eligible deliveries in Addis Ababa, and manual Telebirr transfer directly to our verified merchant desk (0900094852). After transferring, simply provide your transaction reference number for instant confirmation.',
      answerAm: 'በአዲስ አበባ ከተማ ውስጥ በጥሬ ገንዘብ የማስረከቢያ ክፍያ (COD) እንቀበላለን፤ እንዲሁም በቀጥታ ወደ ተረጋገጠው የንግድ ዴስካችን (0900094852) በቴሌብር ማስተላለፍ ይችላሉ። ገንዘቡን ካስተላለፉ በኋላ የትራንዛክሽን ሪፈረንስ ቁጥሩን በማስገባት ትዕዛዝዎን ወዲያውኑ ማረጋገጥ ይችላሉ።',
      contactSupport,
    };
  }

  // Return & refund policy
  if (qLower.includes('return') || qLower.includes('refund') || qLower.includes('መለስ') || qLower.includes('ገንዘብ')) {
    return {
      answerEn: 'FINDIT ETHIO provides a 48-hour buyer protection inspection window upon package delivery. If an item is defective, damaged, or not as described, report it immediately to receive a full replacement or refund. Seller settlements are held until delivery confirmation.',
      answerAm: 'FINDIT ETHIO እቃው በደረሰዎት በ48 ሰዓታት ውስጥ የገዢ ጥበቃ ጊዜ ይሰጣል። እቃው የተበላሸ ወይም ያልተሟላ ከሆነ ወዲያውኑ በማሳወቅ ሙሉ ምትክ ወይም ገንዘብዎን መመለስ ይችላሉ። የነጋዴው ገንዘብ የሚለቀቀው ደንበኛው እቃውን መረከቡ ከተረጋገጠ በኋላ ነው።',
      contactSupport,
    };
  }

  // Seller registration question
  if (qLower.includes('seller') || qLower.includes('register') || qLower.includes('መሸጥ') || qLower.includes('ነጋዴ')) {
    return {
      answerEn: 'To sell on FINDIT ETHIO, click "Sell on FINDIT" in the menu and complete the quick registration form. New sellers undergo standard identity verification, enjoy 0 ETB setup fees, and pay only an 8% commission on successfully completed orders. Earnings are paid out weekly via Telebirr or CBE.',
      answerAm: 'በFINDIT ETHIO ላይ ለመሸጥ በምናሌው ውስጥ "Sell on FINDIT" የሚለውን ጠቅ በማድረግ ቅጹን ይሙሉ! ነጋዴ ለመሆን ምንም የመመዝገቢያ ክፍያ የለም፤ የሚከፈለው በተጠናቀቁ ትዕዛዞች ላይ 8% ኮሚሽን ብቻ ነው። ገቢዎ በየሳምንቱ በቴሌብር ወይም በንግድ ባንክ (CBE) ይከፈላል።',
      contactSupport,
    };
  }

  // Escalation: Create human inquiry ticket for complex inquiries
  const insertTicket = db.prepare(`
    INSERT INTO inquiries (
      product_id, buyer_name, buyer_contact, message, status
    ) VALUES (
      101, 'Customer Service Escalation', ?, ?, 'open'
    )
  `);

  const ticketInfo = insertTicket.run(params.buyerPhone || 'Customer Chat', `[Support Escalation]: ${params.query}`);

  return {
    answerEn: `Thank you for contacting FINDIT ETHIO. Your inquiry has been forwarded to our live support team (Ticket #${ticketInfo.lastInsertRowid}). A customer care representative will contact you shortly. For immediate assistance, you can also reach us via phone/WhatsApp at 0716904480.`,
    answerAm: `FINDIT ETHIOን ስላነጋገሩ እናመሰግናለን። ጥያቄዎ በቀጥታ ወደ ድጋፍ ሰጪ ቡድናችን ተላልፏል (ቲኬት #${ticketInfo.lastInsertRowid})። የደንበኞች አገልግሎት ሰራተኛ በቅርቡ ያነጋግርዎታል። ለፈጣን ምላሽ በስልክ ወይም በዋትስአፕ በ0716904480 ማግኘት ይችላሉ።`,
    escalatedTicketId: Number(ticketInfo.lastInsertRowid),
    contactSupport,
  };
}

// ============================================================================
// 6. AI GROWTH & MARKETING AGENT
// ============================================================================
export interface GrowthMarketingResult {
  topProductsToPromote: Array<{ id: number; title: string; price_etb: number; views: number; sales_count: number }>;
  generatedCampaigns: Array<{
    platform: 'telegram' | 'whatsapp' | 'facebook';
    headline: string;
    body: string;
    targetAudience: string;
    callToAction: string;
  }>;
  suggestedPromotions: Array<{
    title: string;
    discountType: 'percentage' | 'fixed';
    discountValue: number;
    targetSegment: string;
    estimatedRevenueImpact: string;
  }>;
}

export async function runGrowthMarketingAgent(): Promise<GrowthMarketingResult> {
  const topProducts = db.prepare(`
    SELECT id, title, price_etb, views, sales_count
    FROM products
    WHERE approval_status = 'approved'
    ORDER BY views DESC, sales_count DESC
    LIMIT 4
  `).all() as Array<{ id: number; title: string; price_etb: number; views: number; sales_count: number }>;

  const featured = topProducts[0] || { id: 101, title: 'FINDIT Featured Product', price_etb: 3500 };

  const campaigns: GrowthMarketingResult['generatedCampaigns'] = [
    {
      platform: 'telegram',
      headline: `🔥 ልዩ የሳምንቱ ቅናሽ በFINDIT ETHIO!`,
      body: `አዲሱን እና ተፈላጊውን *${featured.title}* በልዩ ቅናሽ ዋጋ *${Math.round(featured.price_etb).toLocaleString()} ብር* ብቻ ያግኙ!\n\n⚡ በአዲስ አበባ ከ2-4 ሰዓት በሞተር ሳይክል ወደ እርስዎ ይደርሳል!\n📦 በታመኑ የክልል አውቶቡሶች ወደ ሁሉም የኢትዮጵያ ከተሞች እንልካለን!\n💳 ክፍያ፦ በቴሌብር ወይም በእጅ በእጅ (COD)።\n\n👇 አሁኑኑ ይዘዙ፦\nhttps://findit-ethio.ai.studio/#product-${featured.id}`,
      targetAudience: 'Ethiopian tech & lifestyle shoppers, Telegram e-commerce channel subscribers',
      callToAction: 'Order on FINDIT ETHIO Telegram Channel',
    },
    {
      platform: 'whatsapp',
      headline: `🌟 FINDIT ETHIO Flash Deal: ${featured.title}`,
      body: `Upgrade today with ${featured.title} for only ${Math.round(featured.price_etb).toLocaleString()} ETB.\n\n✅ 100% Guaranteed Quality\n✅ Same-Day Delivery in Addis Ababa\n✅ Cash on Delivery Available\n\nOrder now: https://findit-ethio.ai.studio/#product-${featured.id}\nCall: 0716904480`,
      targetAudience: 'Addis Ababa business professionals and WhatsApp commerce groups',
      callToAction: 'Message on WhatsApp to reserve item',
    },
    {
      platform: 'facebook',
      headline: `የኢትዮጵያ ቀዳሚው የታመነ የገበያ መድረክ — FINDIT ETHIO`,
      body: `ከኤሌክትሮኒክስ እስከ ባህላዊ ምርቶች፣ በጅምላም ሆነ በችርቻሮ በምርጥ ዋጋ ይሸምቱ። ክፍያ በእጅ በእጅ ወይም በቴሌብር!`,
      targetAudience: 'Facebook Marketplace Ethiopian community in Addis Ababa, Hawassa, and Bahir Dar',
      callToAction: 'Shop Live on FINDIT ETHIO',
    },
  ];

  return {
    topProductsToPromote: topProducts,
    generatedCampaigns: campaigns,
    suggestedPromotions: [
      {
        title: 'ADDIS-FLASH-10',
        discountType: 'percentage',
        discountValue: 10,
        targetSegment: 'First-time retail buyers placing Addis Ababa orders over 2,000 ETB',
        estimatedRevenueImpact: '+18% order conversion velocity',
      },
      {
        title: 'WHOLESALE-CARGO-FREE',
        discountType: 'fixed',
        discountValue: 350,
        targetSegment: 'B2B Wholesale bulk buyers purchasing 5+ units',
        estimatedRevenueImpact: '+25% average order value (AOV)',
      },
    ],
  };
}

// ============================================================================
// 7. AI TRUST & SAFETY AGENT
// ============================================================================
export interface TrustSafetyAuditResult {
  scannedListingsCount: number;
  scannedSellersCount: number;
  flaggedItems: Array<{
    targetType: 'product' | 'seller';
    targetId: number;
    title: string;
    riskScore: number;
    reasons: string[];
    actionRequired: 'admin_review' | 'temporary_hold' | 'dismiss';
  }>;
  overallPlatformSafetyScore: number;
  summary: string;
}

export async function runTrustSafetyAgent(): Promise<TrustSafetyAuditResult> {
  const products = db.prepare(`
    SELECT id, title, price_etb, category_slug, seller_id, seller_name, approval_status, description
    FROM products
  `).all() as Array<{
    id: number;
    title: string;
    price_etb: number;
    category_slug: string;
    seller_id: number;
    seller_name: string;
    approval_status: string;
    description: string;
  }>;

  const sellers = db.prepare(`
    SELECT id, name, phone, seller_verified, verification_status, suspended
    FROM users
    WHERE role = 'seller'
  `).all() as Array<{
    id: number;
    name: string;
    phone: string;
    seller_verified: number;
    verification_status: string;
    suspended: number;
  }>;

  // Calculate median price per category to detect pricing anomalies
  const categoryPrices: Record<string, number[]> = {};
  for (const p of products) {
    if (!categoryPrices[p.category_slug]) categoryPrices[p.category_slug] = [];
    categoryPrices[p.category_slug].push(p.price_etb);
  }

  const categoryMedians: Record<string, number> = {};
  for (const [cat, prices] of Object.entries(categoryPrices)) {
    const sorted = [...prices].sort((a, b) => a - b);
    categoryMedians[cat] = sorted[Math.floor(sorted.length / 2)] || 1000;
  }

  const flagged: TrustSafetyAuditResult['flaggedItems'] = [];

  // Audit products
  for (const p of products) {
    const reasons: string[] = [];
    let riskScore = 0;

    const median = categoryMedians[p.category_slug] || 1000;
    // Price anomaly: < 10% of median or > 15x median
    if (p.price_etb < median * 0.1) {
      reasons.push(`Suspiciously low price (${Math.round(p.price_etb)} ETB vs category median of ${Math.round(median)} ETB). Potential counterfeit or bait listing.`);
      riskScore += 45;
    } else if (p.price_etb > median * 15) {
      reasons.push(`Severely inflated price (${Math.round(p.price_etb)} ETB vs category median of ${Math.round(median)} ETB).`);
      riskScore += 30;
    }

    // Check for prohibited keywords
    const prohibitedKeywords = ['weapon', 'ammunition', 'counterfeit', 'stolen', 'unlicensed drug', 'fake passport'];
    for (const kw of prohibitedKeywords) {
      if (p.title.toLowerCase().includes(kw) || p.description.toLowerCase().includes(kw)) {
        reasons.push(`Contains prohibited keyword: "${kw}".`);
        riskScore += 80;
      }
    }

    if (riskScore >= 30) {
      flagged.push({
        targetType: 'product',
        targetId: p.id,
        title: p.title,
        riskScore: Math.min(100, riskScore),
        reasons,
        actionRequired: riskScore >= 70 ? 'temporary_hold' : 'admin_review',
      });

      // Save into ai_trust_reviews table
      db.prepare(`
        INSERT INTO ai_trust_reviews (target_type, target_id, risk_score, risk_reasons_json, status)
        VALUES ('product', ?, ?, ?, 'pending')
      `).run(p.id, riskScore, JSON.stringify(reasons));
    }
  }

  // Audit sellers
  for (const s of sellers) {
    const reasons: string[] = [];
    let riskScore = 0;

    if (!s.seller_verified && s.verification_status === 'none') {
      reasons.push('Unverified merchant operating without submitted business documents.');
      riskScore += 25;
    }

    // Check seller open disputes
    const disputesCount = (db.prepare(`
      SELECT COUNT(*) as c FROM disputes_reports
      WHERE target_id = ? AND status = 'open'
    `).get(s.id) as { c: number })?.c || 0;

    if (disputesCount > 0) {
      reasons.push(`Seller has ${disputesCount} unresolved customer dispute(s).`);
      riskScore += 40;
    }

    if (riskScore >= 35) {
      flagged.push({
        targetType: 'seller',
        targetId: s.id,
        title: s.name,
        riskScore: Math.min(100, riskScore),
        reasons,
        actionRequired: 'admin_review',
      });

      db.prepare(`
        INSERT INTO ai_trust_reviews (target_type, target_id, risk_score, risk_reasons_json, status)
        VALUES ('seller', ?, ?, ?, 'pending')
      `).run(s.id, riskScore, JSON.stringify(reasons));
    }
  }

  const overallScore = Math.max(70, 100 - (flagged.length * 4));

  return {
    scannedListingsCount: products.length,
    scannedSellersCount: sellers.length,
    flaggedItems: flagged,
    overallPlatformSafetyScore: overallScore,
    summary: `Trust & Safety Audit scanned ${products.length} catalog listings and ${sellers.length} merchant accounts. Platform safety index: ${overallScore}/100. ${flagged.length} item(s) flagged for human admin moderation.`,
  };
}

// ============================================================================
// 8. AI ADMINISTRATOR ASSISTANT (FOUNDER NATURAL LANGUAGE ANALYTICS)
// ============================================================================
export interface AdminAssistantResult {
  query: string;
  answer: string;
  dataSummary: Record<string, any>;
  suggestedAction?: {
    actionType: string;
    description: string;
    payload: any;
  };
}

export async function runAdminAssistantAgent(prompt: string): Promise<AdminAssistantResult> {
  // Collect foundational metrics
  const totalProducts = (db.prepare('SELECT COUNT(*) as c FROM products').get() as { c: number }).c;
  const pendingProducts = (db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'pending'").get() as { c: number }).c;
  const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  const totalRevenue = (db.prepare('SELECT COALESCE(SUM(total_etb), 0) as s FROM orders').get() as { s: number }).s;
  const pendingSellers = (db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'pending'").get() as { c: number }).c;
  const emptyCategories = db.prepare(`
    SELECT c.name_en, c.slug
    FROM categories c
    LEFT JOIN products p ON p.category_slug = c.slug
    WHERE p.id IS NULL
  `).all() as Array<{ name_en: string; slug: string }>;

  const topSearches = db.prepare(`
    SELECT query_text, COUNT(*) as cnt
    FROM user_events
    WHERE event_type = 'search' AND query_text != ''
    GROUP BY query_text
    ORDER BY cnt DESC
    LIMIT 5
  `).all() as Array<{ query_text: string; cnt: number }>;

  const contextData = {
    totalProducts,
    pendingProducts,
    totalOrders,
    totalRevenueEtb: Math.round(totalRevenue),
    pendingSellers,
    emptyCategoriesCount: emptyCategories.length,
    emptyCategories: emptyCategories.map(c => c.name_en).slice(0, 5),
    topSearches,
  };

  try {
    const aiPrompt = `Founder / Operator Question: "${prompt}"

Real Live Marketplace Metrics:
${JSON.stringify(contextData, null, 2)}

Provide a direct, authoritative, executive response with real data. Never invent metrics. Propose one concrete administrative action if appropriate.

Return JSON:
{
  "answer": "crisp 2-4 sentence executive response with specific numbers",
  "suggestedAction": {
    "actionType": "string",
    "description": "string",
    "payload": {}
  }
}`;

    const rawAi = await runOrchestratedAi({
      taskType: 'admin_assistant_agent',
      prompt: aiPrompt,
      systemInstruction: 'You are the FINDIT ETHIO Executive AI Assistant reporting directly to the marketplace founder. Deliver concise, fact-grounded operational insights.',
      responseMimeType: 'application/json',
    });

    const parsed = extractJson<Partial<AdminAssistantResult>>(rawAi, {});
    return {
      query: prompt,
      answer: parsed.answer || `Marketplace is operating with ${totalProducts} total products (${pendingProducts} pending approval) and ${totalOrders} orders totaling ${Math.round(totalRevenue).toLocaleString()} ETB.`,
      dataSummary: contextData,
      suggestedAction: parsed.suggestedAction,
    };
  } catch {
    // Deterministic fallback answering common questions
    const pLower = prompt.toLowerCase();
    let ans = '';

    if (pLower.includes('search') || pLower.includes('term')) {
      ans = `Top searches on FINDIT ETHIO include: ${topSearches.map(s => `"${s.query_text}" (${s.cnt} searches)`).join(', ') || 'No searches recorded yet'}.`;
    } else if (pLower.includes('order') || pLower.includes('revenue') || pLower.includes('sale')) {
      ans = `We have recorded ${totalOrders} orders across the marketplace, generating a cumulative volume of ${Math.round(totalRevenue).toLocaleString()} ETB.`;
    } else if (pLower.includes('seller') || pLower.includes('application')) {
      ans = `There are currently ${pendingSellers} seller application(s) pending administrative review.`;
    } else if (pLower.includes('category') || pLower.includes('empty')) {
      ans = `There are ${emptyCategories.length} categories with zero listings, including: ${emptyCategories.map(c => c.name_en).slice(0, 3).join(', ')}.`;
    } else {
      ans = `FINDIT ETHIO currently has ${totalProducts} published and draft listings (${pendingProducts} awaiting approval), ${totalOrders} lifetime orders (${Math.round(totalRevenue).toLocaleString()} ETB), and ${pendingSellers} pending seller applications.`;
    }

    return {
      query: prompt,
      answer: ans,
      dataSummary: contextData,
      suggestedAction: pendingProducts > 0 ? {
        actionType: 'approve_pending_products',
        description: `Review and approve ${pendingProducts} pending product listing(s)`,
        payload: { count: pendingProducts },
      } : undefined,
    };
  }
}
