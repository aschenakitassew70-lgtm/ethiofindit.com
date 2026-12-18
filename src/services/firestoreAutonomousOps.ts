import { doc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

function safeId(raw: unknown, fallback = 'item'): string {
  const cleaned = String(raw ?? fallback)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || fallback;
}

function cap(raw: unknown, max: number): string {
  return String(raw ?? '').slice(0, max);
}

export interface AutonomousOpsSyncBundle {
  autonomous_workers: Array<Record<string, unknown>>;
  autonomous_job_queue: Array<Record<string, unknown>>;
  autonomous_job_history: Array<Record<string, unknown>>;
  inventory_acquisition: Array<Record<string, unknown>>;
  inventory_growth_metrics: Array<Record<string, unknown>>;
  product_source_registry: Array<Record<string, unknown>>;
  product_verification: Array<Record<string, unknown>>;
  supplier_registry: Array<Record<string, unknown>>;
  buyer_demand_signals: Array<Record<string, unknown>>;
  commercial_matches: Array<Record<string, unknown>>;
  seller_acquisition: Array<Record<string, unknown>>;
  autonomous_heartbeats: Array<Record<string, unknown>>;
  autonomous_errors: Array<Record<string, unknown>>;
  system_health: Array<Record<string, unknown>>;
  revenue_transactions: Array<Record<string, unknown>>;
}

/**
 * Syncs bounded snapshots of all 15 additive Autonomous Operations collections
 * into Firestore using the verified Firebase Admin client session.
 * All document payloads strictly match firestore.rules validation helpers.
 */
export async function syncAutonomousOpsToFirestore(
  bundle: AutonomousOpsSyncBundle
): Promise<{ synced: number; skippedReason?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return {
      synced: 0,
      skippedReason: 'Sign in with verified Firebase Admin Google account to sync directly to Firestore.',
    };
  }

  let synced = 0;

  const writeSafe = async (colName: string, id: string, payload: Record<string, unknown>) => {
    try {
      await setDoc(doc(db, colName, id), payload, { merge: true });
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${colName}/${id}`);
    }
  };

  for (const w of (bundle.autonomous_workers || []).slice(0, 20)) {
    const id = safeId(w.worker_key);
    const status = ['idle', 'running', 'paused', 'failed'].includes(String(w.status)) ? String(w.status) : 'idle';
    await writeSafe('autonomous_workers', id, {
      worker_key: id,
      name: cap(w.name || id, 140),
      department: cap(w.department || 'Operations', 80),
      status,
      total_runs: Math.max(0, Number(w.total_runs || 0)),
      total_published: Math.max(0, Number(w.total_published || 0)),
      updated_at: cap(w.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const j of (bundle.autonomous_job_queue || []).slice(0, 20)) {
    const id = safeId(j.job_uid);
    const status = ['pending', 'running', 'completed', 'failed', 'dead_letter'].includes(String(j.status))
      ? String(j.status)
      : 'pending';
    await writeSafe('autonomous_job_queue', id, {
      job_uid: id,
      worker_key: safeId(j.worker_key, 'ao_inventory_promoter'),
      job_type: cap(j.job_type || 'JOB', 80),
      status,
      attempts: Math.max(0, Number(j.attempts || 0)),
      updated_at: cap(j.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const h of (bundle.autonomous_job_history || []).slice(0, 15)) {
    const id = safeId(h.history_uid);
    await writeSafe('autonomous_job_history', id, {
      history_uid: id,
      worker_key: safeId(h.worker_key, 'ao_inventory_promoter'),
      status: h.status === 'failed' ? 'failed' : 'completed',
      summary: cap(h.summary || '', 600),
      created_at: cap(h.created_at || new Date().toISOString(), 64),
    });
  }

  for (const a of (bundle.inventory_acquisition || []).slice(0, 25)) {
    const id = safeId(a.acq_uid);
    const status = ['discovered', 'awaiting_admin_approval', 'published', 'duplicated', 'rejected'].includes(String(a.status))
      ? String(a.status)
      : 'discovered';
    await writeSafe('inventory_acquisition', id, {
      acq_uid: id,
      title: cap(a.title || 'Untitled', 180),
      category_slug: cap(a.category_slug || 'unique-gadgets', 64),
      status,
      source_verified: Boolean(Number(a.source_verified)),
      updated_at: cap(a.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const m of (bundle.inventory_growth_metrics || []).slice(0, 10)) {
    const id = safeId(m.metric_date);
    await writeSafe('inventory_growth_metrics', id, {
      metric_date: id,
      total_published_products: Math.max(0, Number(m.total_published_products || 0)),
      added_today: Math.max(0, Number(m.added_today || 0)),
      actual_revenue_etb: Math.max(0, Number(m.actual_revenue_etb || 0)),
      updated_at: cap(m.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const s of (bundle.product_source_registry || []).slice(0, 20)) {
    const id = safeId(s.source_key);
    const status = ['active', 'paused', 'disabled'].includes(String(s.status)) ? String(s.status) : 'active';
    await writeSafe('product_source_registry', id, {
      source_key: id,
      name: cap(s.name || id, 160),
      is_authorized: Boolean(Number(s.is_authorized)),
      auto_publish_allowed: Boolean(Number(s.auto_publish_allowed)),
      status,
      updated_at: cap(s.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const v of (bundle.product_verification || []).slice(0, 15)) {
    const id = safeId(v.ver_uid);
    await writeSafe('product_verification', id, {
      ver_uid: id,
      acq_uid: safeId(v.acq_uid),
      overall_status: cap(v.overall_status || 'unverified', 64),
      verified_at: cap(v.verified_at || new Date().toISOString(), 64),
    });
  }

  for (const sup of (bundle.supplier_registry || []).slice(0, 20)) {
    const id = safeId(sup.supplier_uid);
    await writeSafe('supplier_registry', id, {
      supplier_uid: id,
      business_name: cap(sup.business_name || 'Unknown Supplier', 160),
      verification_status: cap(sup.verification_status || 'discovered', 64),
      products_linked: Math.max(0, Number(sup.products_linked || 0)),
      last_seen_at: cap(sup.last_seen_at || new Date().toISOString(), 64),
    });
  }

  for (const sig of (bundle.buyer_demand_signals || []).slice(0, 20)) {
    const id = safeId(sig.signal_uid);
    await writeSafe('buyer_demand_signals', id, {
      signal_uid: id,
      query_text: cap(sig.query_text || 'query', 160),
      search_count: Math.max(0, Number(sig.search_count || 0)),
      is_unmatched: Boolean(Number(sig.is_unmatched)),
      last_seen_at: cap(sig.last_seen_at || new Date().toISOString(), 64),
    });
  }

  for (const cm of (bundle.commercial_matches || []).slice(0, 20)) {
    const id = safeId(cm.match_uid);
    const status = ['qualified', 'approved', 'rejected', 'converted', 'expired'].includes(String(cm.status))
      ? String(cm.status)
      : 'qualified';
    await writeSafe('commercial_matches', id, {
      match_uid: id,
      product_title: cap(cm.product_title || 'Opportunity', 180),
      projected_commission_etb: Math.max(0, Number(cm.projected_commission_etb || 0)),
      opportunity_score: Math.max(0, Number(cm.opportunity_score || 0)),
      status,
    });
  }

  for (const lead of (bundle.seller_acquisition || []).slice(0, 20)) {
    const id = safeId(lead.lead_uid);
    const approval = ['awaiting_admin_approval', 'approved', 'rejected', 'opted_out'].includes(String(lead.approval_status))
      ? String(lead.approval_status)
      : 'awaiting_admin_approval';
    await writeSafe('seller_acquisition', id, {
      lead_uid: id,
      business_name: cap(lead.business_name || 'Prospective Seller', 160),
      approval_status: approval,
      outreach_status: cap(lead.outreach_status || 'draft', 40),
      updated_at: cap(lead.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const hb of (bundle.autonomous_heartbeats || []).slice(0, 10)) {
    const id = safeId(hb.heartbeat_uid);
    const status = ['ok', 'warning', 'error'].includes(String(hb.status)) ? String(hb.status) : 'ok';
    await writeSafe('autonomous_heartbeats', id, {
      heartbeat_uid: id,
      component: cap(hb.component || 'ao_watchdog', 64),
      status,
      published_products_count: Math.max(0, Number(hb.published_products_count || 0)),
      created_at: cap(hb.created_at || new Date().toISOString(), 64),
    });
  }

  for (const e of (bundle.autonomous_errors || []).slice(0, 10)) {
    const id = safeId(e.error_uid);
    await writeSafe('autonomous_errors', id, {
      error_uid: id,
      worker_key: safeId(e.worker_key, 'ao_watchdog'),
      severity: e.severity === 'critical' ? 'critical' : 'warning',
      message: cap(e.message || '', 500),
      created_at: cap(e.created_at || new Date().toISOString(), 64),
    });
  }

  for (const h of (bundle.system_health || []).slice(0, 1)) {
    await writeSafe('system_health', 'current', {
      health_id: 'current',
      overall_status: cap(h.overall_status || 'healthy', 40),
      queue_depth: Math.max(0, Number(h.queue_depth || 0)),
      summary_message: cap(h.summary_message || '', 600),
      updated_at: cap(h.updated_at || new Date().toISOString(), 64),
    });
  }

  for (const tx of (bundle.revenue_transactions || []).slice(0, 20)) {
    const amount = Number(tx.amount_etb || 0);
    if (amount <= 0) continue;
    const id = safeId(tx.tx_uid);
    await writeSafe('revenue_transactions', id, {
      tx_uid: id,
      payment_gateway: cap(tx.payment_gateway || 'manual', 64),
      payment_reference: cap(tx.payment_reference || '', 128),
      amount_etb: amount,
      status: tx.status === 'refunded' ? 'refunded' : 'confirmed',
      created_at: cap(tx.created_at || new Date().toISOString(), 64),
    });
  }

  return { synced };
}
