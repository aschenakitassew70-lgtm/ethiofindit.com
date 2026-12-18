import crypto from 'node:crypto';
import { initOmniverseDatabase, logOmniverseAudit, omniverseDb } from '../db/omniverseDb.ts';

export type OmniverseRevenueStream =
  | 'featured_seller_service'
  | 'supplier_referral'
  | 'affiliate_partnership'
  | 'business_lead_matching'
  | 'premium_storefront_service'
  | 'sponsored_listing'
  | 'business_advertising';

export function createZeroDollarRevenueProposal(params: {
  streamType: OmniverseRevenueStream;
  title: string;
  counterpartyName: string;
  amountEtb: number;
  paymentChannel?: string;
  paymentReference?: string;
  notes?: string;
  actor?: string;
}): { revenueUid: string; id: number } {
  initOmniverseDatabase();
  const amount = Number(params.amountEtb);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Revenue amount must be positive ETB.');
  }
  const revenueUid = `OMN-REV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  // Strictly recorded as 'projected' and 'pending_owner_approval' until owner verifies actual payment!
  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_revenue (
        revenue_uid, stream_type, title, counterparty_name, amount_etb,
        revenue_classification, approval_status, payment_channel, payment_reference, notes
      ) VALUES (?, ?, ?, ?, ?, 'projected', 'pending_owner_approval', ?, ?, ?)`
    )
    .run(
      revenueUid,
      params.streamType,
      params.title.trim().slice(0, 180),
      params.counterpartyName.trim().slice(0, 140),
      Math.round(amount),
      (params.paymentChannel || 'manual_verification').slice(0, 64),
      (params.paymentReference || '').slice(0, 120),
      (params.notes || '').slice(0, 400)
    );

  logOmniverseAudit({
    actor: params.actor || 'revenue_intelligence_agent',
    actorRole: 'agent',
    action: 'create_revenue_proposal',
    entityType: 'omniverse_revenue',
    entityId: revenueUid,
    details: { streamType: params.streamType, amountEtb: Math.round(amount), classification: 'projected' },
  });

  return { revenueUid, id: Number(res.lastInsertRowid) };
}

export function decideOmniverseRevenue(params: {
  id: number;
  decision: 'verify_collected' | 'reject';
  paymentReference?: string;
  actor: string;
}): { ok: boolean } {
  initOmniverseDatabase();
  if (params.decision === 'verify_collected') {
    const res = omniverseDb
      .prepare(
        `UPDATE omniverse_revenue
         SET revenue_classification = 'collected',
             approval_status = 'approved_collected',
             payment_reference = COALESCE(NULLIF(?, ''), payment_reference),
             approved_by = ?,
             collected_at = datetime('now'),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(params.paymentReference || '', params.actor, params.id);

    logOmniverseAudit({
      actor: params.actor,
      actorRole: 'admin',
      action: 'verify_collected_revenue',
      entityType: 'omniverse_revenue',
      entityId: String(params.id),
    });
    return { ok: res.changes > 0 };
  }

  const res = omniverseDb
    .prepare(
      `UPDATE omniverse_revenue
       SET revenue_classification = 'cancelled',
           approval_status = 'rejected',
           approved_by = ?,
           updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(params.actor, params.id);

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: 'reject_revenue_proposal',
    entityType: 'omniverse_revenue',
    entityId: String(params.id),
  });
  return { ok: res.changes > 0 };
}

export function getOmniverseRevenueSummary() {
  initOmniverseDatabase();
  const totals = omniverseDb
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN revenue_classification = 'collected' THEN amount_etb ELSE 0 END), 0) as collected_etb,
         COALESCE(SUM(CASE WHEN revenue_classification = 'projected' AND approval_status = 'pending_owner_approval' THEN amount_etb ELSE 0 END), 0) as projected_pending_etb,
         COALESCE(SUM(CASE WHEN revenue_classification = 'collected' THEN 1 ELSE 0 END), 0) as collected_count,
         COALESCE(SUM(CASE WHEN approval_status = 'pending_owner_approval' THEN 1 ELSE 0 END), 0) as pending_count
       FROM omniverse_revenue`
    )
    .get() as {
    collected_etb: number;
    projected_pending_etb: number;
    collected_count: number;
    pending_count: number;
  };

  const aiCostRow = omniverseDb
    .prepare(
      `SELECT COALESCE(SUM(estimated_cost_usd), 0) as total_usd,
              COUNT(*) as total_calls,
              COALESCE(SUM(input_tokens + output_tokens), 0) as total_tokens
       FROM omniverse_ai_usage`
    )
    .get() as { total_usd: number; total_calls: number; total_tokens: number };

  const rows = omniverseDb.prepare('SELECT * FROM omniverse_revenue ORDER BY id DESC LIMIT 50').all();

  const operatingCostEtb = Math.round(Number(aiCostRow.total_usd || 0) * 125);
  const netCollectedEtb = Number(totals.collected_etb || 0) - operatingCostEtb;

  return {
    collectedEtb: Number(totals.collected_etb || 0),
    projectedPendingEtb: Number(totals.projected_pending_etb || 0),
    collectedCount: totals.collected_count || 0,
    pendingApprovalCount: totals.pending_count || 0,
    operatingCostUsd: Number(aiCostRow.total_usd || 0),
    operatingCostEtb,
    netCollectedEtb,
    aiCallsCount: aiCostRow.total_calls || 0,
    aiTokensUsed: aiCostRow.total_tokens || 0,
    records: rows,
  };
}
