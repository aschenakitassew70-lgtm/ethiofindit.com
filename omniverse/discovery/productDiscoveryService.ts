import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  computeCanonicalHash,
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
  openReadOnlyMarketplaceDb,
} from '../db/omniverseDb.ts';
import { isSafeExternalHttpUrl } from '../security/omniverseSecurity.ts';

export interface DiscoveredProductInput {
  title: string;
  brand?: string;
  model?: string;
  categorySlug?: string;
  listedPrice?: number | null;
  currency?: string;
  costKnown?: number | null;
  condition?: string;
  specs?: string[];
  imageUrl?: string;
  sourceName: string;
  sourceUrl: string;
  sellerInfo?: string;
  availabilityStatus?: string;
}

export function checkAiBudgetAllowance(): {
  allowed: boolean;
  todayCostUsd: number;
  dailyLimitUsd: number;
  reason?: string;
} {
  initOmniverseDatabase();
  const dailyLimitUsd = Number(getOmniverseSetting('ai_daily_budget_usd', '0') || 0);
  const row = omniverseDb
    .prepare(
      `SELECT COALESCE(SUM(estimated_cost_usd), 0) as total
       FROM omniverse_ai_usage
       WHERE date(created_at) = date('now')`
    )
    .get() as { total: number };
  const todayCostUsd = Number(row?.total || 0);
  if (todayCostUsd > dailyLimitUsd && dailyLimitUsd >= 0) {
    return {
      allowed: false,
      todayCostUsd,
      dailyLimitUsd,
      reason: `Daily AI budget cap reached ($${todayCostUsd.toFixed(4)} / $${dailyLimitUsd.toFixed(2)} USD). Non-essential AI calls paused; deterministic operations continue.`,
    };
  }
  return { allowed: true, todayCostUsd, dailyLimitUsd };
}

export async function runSafeAiGatewayCall(params: {
  agentKey: string;
  taskUid?: string;
  prompt: string;
  useGoogleSearch?: boolean;
}): Promise<{ ok: boolean; text: string; provider: string; model: string; skippedReason?: string }> {
  const budget = checkAiBudgetAllowance();
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    return {
      ok: false,
      text: '',
      provider: 'none',
      model: 'none',
      skippedReason: 'GEMINI_API_KEY not configured; falling back to deterministic processing.',
    };
  }

  // Zero-dollar mode permits free-tier Gemini Flash usage only while tracking quota errors cleanly
  if (!budget.allowed && budget.dailyLimitUsd > 0) {
    return {
      ok: false,
      text: '',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      skippedReason: budget.reason,
    };
  }

  const startedAt = Date.now();
  try {
    const ai = new GoogleGenAI({ apiKey });
    const model = 'gemini-2.5-flash';
    const response = await ai.models.generateContent({
      model,
      contents: params.prompt,
      config: params.useGoogleSearch ? { tools: [{ googleSearch: {} }] } : undefined,
    });
    const text = response.text || '';
    const inputTokens = Math.ceil(params.prompt.length / 4);
    const outputTokens = Math.ceil(text.length / 4);
    const estimatedCostUsd = 0; // Tracked at $0 for free tier unless paid plan configured

    omniverseDb
      .prepare(
        `INSERT INTO omniverse_ai_usage
         (provider, model, agent_key, task_uid, input_tokens, output_tokens, estimated_cost_usd, status, latency_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'ok', ?)`
      )
      .run('gemini', model, params.agentKey, params.taskUid || null, inputTokens, outputTokens, estimatedCostUsd, Date.now() - startedAt);

    return { ok: true, text, provider: 'gemini', model };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI call failed';
    omniverseDb
      .prepare(
        `INSERT INTO omniverse_ai_usage
         (provider, model, agent_key, task_uid, input_tokens, output_tokens, estimated_cost_usd, status, latency_ms)
         VALUES ('gemini', 'gemini-2.5-flash', ?, ?, 0, 0, 0, ?, ?)`
      )
      .run(params.agentKey, params.taskUid || null, msg.slice(0, 120), Date.now() - startedAt);
    return { ok: false, text: '', provider: 'gemini', model: 'gemini-2.5-flash', skippedReason: msg };
  }
}

export function stageDiscoveredProduct(
  input: DiscoveredProductInput,
  actor = 'product_discovery_agent'
): { inserted: boolean; duplicate: boolean; productUid: string; id: number } {
  initOmniverseDatabase();
  if (!isSafeExternalHttpUrl(input.sourceUrl)) {
    throw new Error('Source URL must be a valid external public http/https URL.');
  }

  const title = input.title.trim().slice(0, 200);
  if (title.length < 2) {
    throw new Error('Product title is required.');
  }

  const canonicalHash = computeCanonicalHash(title, input.sourceUrl.split('?')[0]);
  const existing = omniverseDb
    .prepare('SELECT id, product_uid FROM omniverse_products WHERE canonical_hash = ?')
    .get(canonicalHash) as { id: number; product_uid: string } | undefined;

  if (existing) {
    omniverseDb
      .prepare(`UPDATE omniverse_products SET last_checked_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`)
      .run(existing.id);
    return { inserted: false, duplicate: true, productUid: existing.product_uid, id: existing.id };
  }

  const productUid = `OMN-PRD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const listedPrice = typeof input.listedPrice === 'number' && Number.isFinite(input.listedPrice) && input.listedPrice > 0 ? input.listedPrice : null;
  const currency = (input.currency || 'ETB').toUpperCase().slice(0, 8);
  const estimatedEtb = listedPrice === null ? null : currency === 'USD' ? Math.round(listedPrice * 125) : Math.round(listedPrice);
  const costKnown = typeof input.costKnown === 'number' && Number.isFinite(input.costKnown) && input.costKnown > 0 ? input.costKnown : null;
  const potentialMargin =
    estimatedEtb !== null && costKnown !== null ? Math.round(estimatedEtb - costKnown) : null;

  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_products (
        product_uid, canonical_hash, title, brand, model, category_slug,
        listed_price, currency, estimated_price_etb, cost_known, potential_margin_etb,
        condition, specs_json, image_url, source_name, source_url, seller_info,
        availability_status, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval')`
    )
    .run(
      productUid,
      canonicalHash,
      title,
      (input.brand || '').slice(0, 80),
      (input.model || '').slice(0, 80),
      (input.categorySlug || 'general').slice(0, 64),
      listedPrice,
      currency,
      estimatedEtb,
      costKnown,
      potentialMargin,
      (input.condition || 'new').slice(0, 32),
      JSON.stringify(Array.isArray(input.specs) ? input.specs.slice(0, 15) : []),
      input.imageUrl && isSafeExternalHttpUrl(input.imageUrl) ? input.imageUrl : '',
      input.sourceName.trim().slice(0, 120),
      input.sourceUrl.trim().slice(0, 1000),
      (input.sellerInfo || '').slice(0, 200),
      (input.availabilityStatus || 'verified_public_source').slice(0, 48)
    );

  logOmniverseAudit({
    actor,
    actorRole: 'agent',
    action: 'stage_discovered_product',
    entityType: 'omniverse_products',
    entityId: productUid,
    details: { title, sourceUrl: input.sourceUrl },
  });

  return { inserted: true, duplicate: false, productUid, id: Number(res.lastInsertRowid) };
}

export async function scoutPublicProductUrl(
  targetUrl: string,
  categoryHint = 'electronics-gadgets',
  actor = 'product_discovery_agent'
): Promise<{ ok: boolean; productUid?: string; duplicate?: boolean; message: string }> {
  if (!isSafeExternalHttpUrl(targetUrl)) {
    return { ok: false, message: 'Rejected unsafe or non-public URL.' };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'FINDIT-OMNIVERSE-Scout/1.0 (+https://findit-ethio.ai.studio)' },
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return { ok: false, message: `Public source returned HTTP ${res.status}.` };
    }

    const html = await res.text();
    const titleMatch = html.match(/<title[^>]*>([^<]{2,180})<\/title>/i);
    const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    const priceMatch = html.match(/"price"\s*:\s*"?([0-9]+(?:\.[0-9]+)?)"?/i);

    const resolvedTitle = (ogTitle?.[1] || titleMatch?.[1] || '').replace(/\s+/g, ' ').trim();
    if (!resolvedTitle) {
      return { ok: false, message: 'No verifiable product title found in public HTML metadata.' };
    }

    const parsedHost = new URL(targetUrl).hostname;
    const staged = stageDiscoveredProduct(
      {
        title: resolvedTitle,
        categorySlug: categoryHint,
        listedPrice: priceMatch ? Number(priceMatch[1]) : null,
        currency: 'USD',
        imageUrl: ogImage?.[1] && isSafeExternalHttpUrl(ogImage[1]) ? ogImage[1] : '',
        sourceName: parsedHost,
        sourceUrl: targetUrl,
        availabilityStatus: 'live_http_checked',
      },
      actor
    );

    return {
      ok: true,
      productUid: staged.productUid,
      duplicate: staged.duplicate,
      message: staged.duplicate
        ? `Duplicate skipped; refreshed freshness timestamp for ${staged.productUid}.`
        : `Staged new discovered product ${staged.productUid} for owner review.`,
    };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Scout fetch failed' };
  }
}

/**
 * Discovers unmet buyer demand from read-only existing marketplace searches
 * and prepares bilingual listing drafts for pending Omniverse products.
 */
export function inspectDemandGapsReadOnly(): Array<{ query: string; count: number }> {
  const legacyDb = openReadOnlyMarketplaceDb();
  if (!legacyDb) return [];
  try {
    return legacyDb
      .prepare(
        `SELECT query_text as query, COUNT(*) as count
         FROM user_events
         WHERE event_type = 'search_zero_results' AND trim(query_text) != ''
         GROUP BY query_text
         ORDER BY count DESC
         LIMIT 10`
      )
      .all() as Array<{ query: string; count: number }>;
  } catch {
    return [];
  } finally {
    legacyDb.close();
  }
}

export async function prepareBilingualListingDrafts(limit = 5): Promise<{ prepared: number; usedAi: boolean }> {
  initOmniverseDatabase();
  const pending = omniverseDb
    .prepare(
      `SELECT id, product_uid, title, brand, model, category_slug, specs_json, source_name
       FROM omniverse_products
       WHERE (description_en = '' OR description_am = '' OR seo_title = '')
         AND approval_status = 'pending_approval'
       ORDER BY id DESC LIMIT ?`
    )
    .all(limit) as Array<{
    id: number;
    product_uid: string;
    title: string;
    brand: string;
    model: string;
    category_slug: string;
    specs_json: string;
    source_name: string;
  }>;

  let prepared = 0;
  let usedAi = false;

  for (const item of pending) {
    let titleAm = `${item.title} — በFINDIT ETHIO ላይ`;
    let descEn = `${item.title}${item.brand ? ` by ${item.brand}` : ''}. Sourced from verified public directory ${item.source_name}. Available for inquiry and local/global fulfillment review.`;
    let descAm = `${item.title} ከተረጋገጠ ምንጭ (${item.source_name}) የተገኘ። ለኢትዮጵያና ዓለም አቀፍ ገዢዎች ዝግጁ።`;
    let seoTitle = `${item.title} | Buy in Ethiopia · FINDIT OMNIVERSE`.slice(0, 120);
    let seoKeywords = `${item.title}, ${item.category_slug}, Ethiopia marketplace, Addis Ababa`;

    const aiRes = await runSafeAiGatewayCall({
      agentKey: 'listing_preparation_agent',
      taskUid: item.product_uid,
      prompt: `Prepare concise, factual English and Amharic e-commerce listing copy (no invented prices or warranties) for:
Title: ${item.title}
Category: ${item.category_slug}
Source: ${item.source_name}
Return ONLY valid JSON: {"title_am":"...","description_en":"...","description_am":"...","seo_title":"...","seo_keywords":"..."}`,
    });

    if (aiRes.ok && aiRes.text) {
      try {
        const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
        const parsed = JSON.parse(cleaned) as Record<string, string>;
        if (parsed.title_am) titleAm = parsed.title_am.slice(0, 180);
        if (parsed.description_en) descEn = parsed.description_en.slice(0, 1200);
        if (parsed.description_am) descAm = parsed.description_am.slice(0, 1200);
        if (parsed.seo_title) seoTitle = parsed.seo_title.slice(0, 120);
        if (parsed.seo_keywords) seoKeywords = parsed.seo_keywords.slice(0, 240);
        usedAi = true;
      } catch {
        // retain deterministic bilingual copy on parse failure
      }
    }

    omniverseDb
      .prepare(
        `UPDATE omniverse_products
         SET title_am = ?, description_en = ?, description_am = ?, seo_title = ?, seo_keywords = ?, updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(titleAm, descEn, descAm, seoTitle, seoKeywords, item.id);
    prepared += 1;
  }

  return { prepared, usedAi };
}

export function decideOmniverseProduct(params: {
  id: number;
  decision: 'approved' | 'rejected';
  actor: string;
}): { ok: boolean } {
  initOmniverseDatabase();
  const res = omniverseDb
    .prepare(
      `UPDATE omniverse_products
       SET approval_status = ?, approved_by = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(params.decision, params.actor, params.id);

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: `product_${params.decision}`,
    entityType: 'omniverse_products',
    entityId: String(params.id),
  });

  return { ok: res.changes > 0 };
}

export function inspectMarketplaceCategoryGapsReadOnly(): Array<{ slug: string; name_en: string; name_am: string }> {
  const legacyDb = openReadOnlyMarketplaceDb();
  if (!legacyDb) return [];
  try {
    return legacyDb
      .prepare(
        `SELECT c.slug, c.name_en, c.name_am
         FROM categories c
         LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
         GROUP BY c.id
         ORDER BY COUNT(p.id) ASC, c.id ASC
         LIMIT 8`
      )
      .all() as Array<{ slug: string; name_en: string; name_am: string }>;
  } catch {
    return [];
  } finally {
    legacyDb.close();
  }
}

export function batchApprovePreparedProducts(actor: string): { approvedCount: number } {
  initOmniverseDatabase();
  const res = omniverseDb
    .prepare(
      `UPDATE omniverse_products
       SET approval_status = 'approved', approved_by = ?, updated_at = datetime('now')
       WHERE approval_status = 'pending_approval'
         AND description_en != ''
         AND description_am != ''
         AND seo_title != ''`
    )
    .run(actor);

  if (res.changes > 0) {
    logOmniverseAudit({
      actor,
      actorRole: 'admin',
      action: 'batch_approve_prepared_products',
      entityType: 'omniverse_products',
      entityId: 'batch',
      details: { approvedCount: res.changes },
    });
  }

  return { approvedCount: res.changes };
}
