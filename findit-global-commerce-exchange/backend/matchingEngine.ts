import type { FgcxDatabase } from './db.ts';
import { makeUid } from './db.ts';

export interface MatchingWeights {
  spec: number;
  landed_cost: number;
  reliability: number;
  delivery: number;
  warranty: number;
}

export interface FxSnapshot {
  base: string;
  rates: Record<string, number>;
  source: string;
  capturedAt: string;
}

export function getMatchingConfig(db: FgcxDatabase): { weights: MatchingWeights; fx: FxSnapshot } {
  const wRow = db.prepare("SELECT config_value FROM platform_configuration WHERE config_key = 'matching_weights'").get() as
    | { config_value: string }
    | undefined;
  const fxRow = db.prepare("SELECT config_value FROM platform_configuration WHERE config_key = 'fx_rates_snapshot'").get() as
    | { config_value: string }
    | undefined;

  const weights: MatchingWeights = wRow
    ? JSON.parse(wRow.config_value)
    : { spec: 0.30, landed_cost: 0.25, reliability: 0.20, delivery: 0.15, warranty: 0.10 };
  const fx: FxSnapshot = fxRow
    ? JSON.parse(fxRow.config_value)
    : {
        base: 'USD',
        rates: { USD: 1, ETB: 128.5, EUR: 0.92 },
        source: 'FGCX Timestamped Reference Table',
        capturedAt: new Date().toISOString(),
      };
  return { weights, fx };
}

export function convertCurrencyWithTimestamp(amount: number, fromCurr: string, toCurr: string, fx: FxSnapshot): {
  converted: number;
  convertedOk: boolean;
} {
  const f = (fromCurr || 'ETB').toUpperCase();
  const t = (toCurr || 'ETB').toUpperCase();
  if (f === t) return { converted: amount, convertedOk: true };
  const rFrom = fx.rates[f];
  const rTo = fx.rates[t];
  if (!rFrom || !rTo) return { converted: amount, convertedOk: false };
  const usd = amount / rFrom;
  return { converted: Number((usd * rTo).toFixed(2)), convertedOk: true };
}

export function runTransparentMatching(db: FgcxDatabase, buyerRequestId: number): Array<Record<string, unknown>> {
  const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE id = ? AND deleted_at IS NULL').get(buyerRequestId) as
    | Record<string, unknown>
    | undefined;
  if (!reqRow) return [];

  const { weights, fx } = getMatchingConfig(db);
  const targetCurrency = String(reqRow.budget_currency || 'ETB').toUpperCase();
  const qty = Math.max(1, Number(reqRow.quantity || 1));
  const promptTokens = String(reqRow.natural_language_prompt || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const candidates = db
    .prepare(
      `SELECT sp.*, s.legal_name, s.verification_level, s.fulfillment_success_rate, s.completed_orders_count,
              s.country as supplier_country, s.city as supplier_city
       FROM supplier_products sp
       JOIN suppliers s ON s.id = sp.supplier_id
       WHERE sp.deleted_at IS NULL AND s.deleted_at IS NULL AND sp.status = 'active'`
    )
    .all() as Array<Record<string, unknown>>;

  db.prepare('DELETE FROM supplier_offers WHERE buyer_request_id = ?').run(buyerRequestId);

  const scored: Array<Record<string, unknown>> = [];

  for (const prod of candidates) {
    const titleHay = `${prod.title} ${prod.category} ${prod.specs_json}`.toLowerCase();
    const tokenHits = promptTokens.filter((t) => titleHay.includes(t)).length;
    const categoryBonus = String(prod.category).toLowerCase() === String(reqRow.category).toLowerCase() ? 35 : 0;
    const productMatchScore = Math.min(100, Math.round(categoryBonus + (tokenHits / Math.max(1, promptTokens.length)) * 65));

    if (productMatchScore < 20) continue;

    // Trust derived strictly from verification_level (0..5) & fulfillment history — NEVER paid placement
    const verLevel = Number(prod.verification_level || 0);
    const fulfillmentRate = Number(prod.fulfillment_success_rate || 0);
    const supplierTrustScore = Math.min(100, Math.round(verLevel * 15 + Math.min(25, fulfillmentRate * 0.25)));

    // Convert currency using timestamped authorized FX snapshot
    const unitConverted = convertCurrencyWithTimestamp(Number(prod.unit_price || 0), String(prod.currency || 'ETB'), targetCurrency, fx);
    const baseSubtotal = unitConverted.converted * qty;
    const domesticTrade = String(prod.origin_country).toLowerCase() === String(reqRow.destination_country).toLowerCase();
    const shippingTaxStatus = domesticTrade ? 'estimated' : 'unknown';
    const estimatedLogistics = domesticTrade ? Math.round(baseSubtotal * 0.03) : 0;
    const estimatedLandedCost = Number((baseSubtotal + estimatedLogistics).toFixed(2));

    const budgetAmt = Number(reqRow.budget_amount || 0);
    const costScore =
      budgetAmt > 0
        ? Math.max(15, Math.min(100, Math.round((budgetAmt / Math.max(1, estimatedLandedCost)) * 85)))
        : 70;

    const leadDays = Number(prod.lead_time_days || 14);
    const deliveryFeasibility = Math.max(20, Math.min(100, Math.round(100 - leadDays * 1.2 + (domesticTrade ? 12 : 0))));

    const warrantyMonths = Number(prod.warranty_months || 0);
    const warrantyScore = Math.min(100, Math.round(warrantyMonths >= 12 ? 90 : warrantyMonths * 6) + (prod.installation_included ? 10 : 0));

    const offerCompleteness = Math.round(
      [prod.unit_price, prod.moq, prod.lead_time_days, prod.warranty_months, prod.specs_json !== '{}'].filter(Boolean).length * 20
    );

    const overallMatchScore = Number(
      (
        productMatchScore * weights.spec +
        costScore * weights.landed_cost +
        supplierTrustScore * weights.reliability +
        deliveryFeasibility * weights.delivery +
        warrantyScore * weights.warranty
      ).toFixed(2)
    );

    const reasons = [
      `Specification alignment ${productMatchScore}/100 (weight ${Math.round(weights.spec * 100)}%)`,
      `Supplier Verification Level ${verLevel}/5 → Trust Score ${supplierTrustScore}/100`,
      domesticTrade
        ? `Estimated domestic delivery ${leadDays} days (shipping ~3% estimated pending carrier quote)`
        : `Cross-border logistics (${prod.origin_country} -> ${reqRow.destination_country}): customs duties labeled UNKNOWN until broker quote`,
      warrantyMonths > 0 ? `Warranty ${warrantyMonths} months included` : 'Warranty terms unconfirmed',
    ];

    const uid = makeUid('OFF');
    db.prepare(
      `INSERT INTO supplier_offers (
        uid, buyer_request_id, supplier_id, supplier_product_id, product_match_score, supplier_trust_score,
        estimated_landed_cost, landed_cost_currency, shipping_tax_status, delivery_feasibility,
        offer_completeness, overall_match_score, reasons_json, fx_source_timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      uid,
      buyerRequestId,
      prod.supplier_id,
      prod.id,
      productMatchScore,
      supplierTrustScore,
      estimatedLandedCost,
      targetCurrency,
      shippingTaxStatus,
      deliveryFeasibility,
      offerCompleteness,
      overallMatchScore,
      JSON.stringify(reasons),
      fx.capturedAt
    );

    scored.push({
      uid,
      supplier_id: prod.supplier_id,
      supplier_name: prod.legal_name,
      verification_level: verLevel,
      product_id: prod.id,
      product_title: prod.title,
      product_match_score: productMatchScore,
      supplier_trust_score: supplierTrustScore,
      estimated_landed_cost: estimatedLandedCost,
      landed_cost_currency: targetCurrency,
      shipping_tax_status: shippingTaxStatus,
      delivery_feasibility: deliveryFeasibility,
      offer_completeness: offerCompleteness,
      overall_match_score: overallMatchScore,
      reasons,
      fx_source: fx.source,
      fx_captured_at: fx.capturedAt,
    });
  }

  return scored.sort((a, b) => Number(b.overall_match_score) - Number(a.overall_match_score));
}
