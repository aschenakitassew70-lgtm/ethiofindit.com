import crypto from 'node:crypto';
import {
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
  openReadOnlyMarketplaceDb,
} from '../db/omniverseDb.ts';

export function matchBuyerInquiryToInventory(params: {
  buyerName: string;
  buyerContact?: string;
  queryOrNeed: string;
  sourceChannel?: string;
  actor?: string;
}): {
  leadUid: string;
  matchedProductId: number | null;
  matchedProductTitle: string;
  matchedSellerName: string;
  matchConfidence: number;
  recommendationText: string;
} {
  initOmniverseDatabase();
  const query = params.queryOrNeed.trim();
  if (query.length < 2) throw new Error('Buyer query or product need is required.');

  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3)
    .slice(0, 5);

  let matchedProductId: number | null = null;
  let matchedProductTitle = '';
  let matchedSellerName = '';
  let matchConfidence = 0;
  let recommendationText = 'No direct live match yet — logged for product scout and seller sourcing.';

  // 1. Search verified existing FINDIT ETHIO products in READ-ONLY mode
  const legacyDb = openReadOnlyMarketplaceDb();
  if (legacyDb && tokens.length > 0) {
    try {
      const likeTerm = `%${tokens[0]}%`;
      const rows = legacyDb
        .prepare(
          `SELECT id, title, price_etb, city, seller_name, stock
           FROM products
           WHERE approval_status = 'approved' AND stock > 0
             AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(category_slug) LIKE ?)
           ORDER BY is_featured DESC, views DESC
           LIMIT 5`
        )
        .all(likeTerm, likeTerm, likeTerm) as Array<{
        id: number;
        title: string;
        price_etb: number;
        city: string;
        seller_name: string;
        stock: number;
      }>;

      if (rows.length > 0) {
        const best = rows[0];
        matchedProductId = best.id;
        matchedProductTitle = best.title;
        matchedSellerName = best.seller_name || 'Verified FINDIT Seller';
        matchConfidence = 0.85;
        recommendationText = `Matched live inventory: "${best.title}" (${Math.round(best.price_etb).toLocaleString()} ETB in ${best.city}) from ${matchedSellerName}.`;
      }
    } catch {
      // ignore if read-only query unavailable
    } finally {
      legacyDb.close();
    }
  }

  const leadUid = `OMN-LEAD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  omniverseDb
    .prepare(
      `INSERT INTO omniverse_leads (
        lead_uid, source_channel, buyer_name, buyer_contact, query_or_need,
        matched_product_id, matched_product_title, matched_seller_name,
        match_confidence, recommendation_text, status, follow_up_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(
      leadUid,
      (params.sourceChannel || 'marketplace_inquiry').slice(0, 64),
      (params.buyerName || 'Prospective Buyer').slice(0, 120),
      (params.buyerContact || '').slice(0, 120),
      query.slice(0, 400),
      matchedProductId,
      matchedProductTitle,
      matchedSellerName,
      matchConfidence,
      recommendationText,
      matchedProductId ? 'matched' : 'unmet_demand'
    );

  logOmniverseAudit({
    actor: params.actor || 'buyer_matching_agent',
    actorRole: 'agent',
    action: 'match_buyer_lead',
    entityType: 'omniverse_leads',
    entityId: leadUid,
    details: { matchedProductId, matchConfidence },
  });

  return {
    leadUid,
    matchedProductId,
    matchedProductTitle,
    matchedSellerName,
    matchConfidence,
    recommendationText,
  };
}

/**
 * Pulls recent open inquiries from the existing marketplace (READ-ONLY) and logs unmatched ones into Omniverse leads.
 */
export function syncOpenMarketplaceInquiriesReadOnly(limit = 10): { synced: number } {
  initOmniverseDatabase();
  const legacyDb = openReadOnlyMarketplaceDb();
  if (!legacyDb) return { synced: 0 };

  let synced = 0;
  try {
    const openInquiries = legacyDb
      .prepare(
        `SELECT i.id, i.buyer_name, i.buyer_contact, i.message, p.title as product_title
         FROM inquiries i
         LEFT JOIN products p ON p.id = i.product_id
         WHERE i.status = 'open'
         ORDER BY i.id DESC LIMIT ?`
      )
      .all(limit) as Array<{
      id: number;
      buyer_name: string;
      buyer_contact: string;
      message: string;
      product_title: string | null;
    }>;

    for (const inq of openInquiries) {
      const uid = `OMN-INQ-${inq.id}`;
      const exists = omniverseDb.prepare('SELECT id FROM omniverse_leads WHERE lead_uid = ?').get(uid);
      if (exists) continue;

      omniverseDb
        .prepare(
          `INSERT INTO omniverse_leads (
            lead_uid, source_channel, buyer_name, buyer_contact, query_or_need,
            matched_product_title, match_confidence, recommendation_text, status, follow_up_status
          ) VALUES (?, 'legacy_inquiry_readonly', ?, ?, ?, ?, ?, ?, 'matched', 'needs_seller_followup')`
        )
        .run(
          uid,
          (inq.buyer_name || 'Buyer').slice(0, 120),
          (inq.buyer_contact || '').slice(0, 120),
          (inq.message || '').slice(0, 400),
          inq.product_title || '',
          inq.product_title ? 0.9 : 0.4,
          `Open marketplace inquiry on "${inq.product_title || 'Listing'}": follow up with seller.`
        );
      synced += 1;
    }
  } catch {
    return { synced };
  } finally {
    legacyDb.close();
  }
  return { synced };
}

/**
 * Automatically re-evaluates unmatched leads against both read-only legacy inventory
 * and newly owner-approved Omniverse listings.
 */
export function reconcileUnmetBuyerLeads(limit = 15): { newlyMatched: number } {
  initOmniverseDatabase();
  const unmet = omniverseDb
    .prepare(`SELECT id, lead_uid, query_or_need FROM omniverse_leads WHERE status = 'unmet_demand' ORDER BY id DESC LIMIT ?`)
    .all(limit) as Array<{ id: number; lead_uid: string; query_or_need: string }>;

  if (unmet.length === 0) return { newlyMatched: 0 };

  let newlyMatched = 0;
  const legacyDb = openReadOnlyMarketplaceDb();
  try {
    for (const lead of unmet) {
      const tokens = lead.query_or_need
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 3);
      if (tokens.length === 0) continue;
      const likeTerm = `%${tokens[0]}%`;

      // Check approved Omniverse inventory first
      const omnMatch = omniverseDb
        .prepare(
          `SELECT id, title, listed_price, currency, seller_info
           FROM omniverse_products
           WHERE approval_status = 'approved'
             AND (lower(title) LIKE ? OR lower(description_en) LIKE ? OR lower(category_slug) LIKE ?)
           ORDER BY id DESC LIMIT 1`
        )
        .get(likeTerm, likeTerm, likeTerm) as
        | { id: number; title: string; listed_price: number | null; currency: string; seller_info: string }
        | undefined;

      if (omnMatch) {
        omniverseDb
          .prepare(
            `UPDATE omniverse_leads
             SET matched_product_title = ?, matched_seller_name = ?, match_confidence = 0.8,
                 recommendation_text = ?, status = 'matched', updated_at = datetime('now')
             WHERE id = ?`
          )
          .run(
            omnMatch.title,
            omnMatch.seller_info || 'Verified Omniverse Source',
            `Matched newly approved listing: "${omnMatch.title}"${omnMatch.listed_price ? ` (${omnMatch.listed_price} ${omnMatch.currency})` : ''}.`,
            lead.id
          );
        newlyMatched += 1;
        continue;
      }

      if (legacyDb) {
        const legMatch = legacyDb
          .prepare(
            `SELECT id, title, price_etb, city, seller_name
             FROM products
             WHERE approval_status = 'approved' AND stock > 0
               AND (lower(title) LIKE ? OR lower(description) LIKE ? OR lower(category_slug) LIKE ?)
             ORDER BY is_featured DESC, views DESC LIMIT 1`
          )
          .get(likeTerm, likeTerm, likeTerm) as
          | { id: number; title: string; price_etb: number; city: string; seller_name: string }
          | undefined;

        if (legMatch) {
          omniverseDb
            .prepare(
              `UPDATE omniverse_leads
               SET matched_product_id = ?, matched_product_title = ?, matched_seller_name = ?, match_confidence = 0.85,
                   recommendation_text = ?, status = 'matched', updated_at = datetime('now')
               WHERE id = ?`
            )
            .run(
              legMatch.id,
              legMatch.title,
              legMatch.seller_name || 'Verified FINDIT Seller',
              `Matched live marketplace inventory: "${legMatch.title}" (${Math.round(legMatch.price_etb).toLocaleString()} ETB in ${legMatch.city}).`,
              lead.id
            );
          newlyMatched += 1;
        }
      }
    }
  } finally {
    if (legacyDb) legacyDb.close();
  }
  return { newlyMatched };
}
