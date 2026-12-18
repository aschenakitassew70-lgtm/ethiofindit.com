import { doc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export async function syncThreeBrokerSnapshotToFirestore(input: {
  opportunities: Array<{
    opp_uid: string;
    title: string;
    category_group: string;
    source_name: string;
    source_url: string;
    country: string;
    market_region: string;
    supplier_name: string;
    price_etb: number;
    verification_status: string;
    owner_agent: string;
  }>;
  requirements: Array<{
    req_uid: string;
    organization_name: string;
    required_item: string;
    country: string;
    budget_etb: number;
    consent_granted: number;
    owner_agent: string;
  }>;
  deals: Array<{
    deal_uid: string;
    attribution_id: string;
    title: string;
    current_stage: string;
    transaction_value_etb: number;
    agreed_fee_etb: number;
    verified_received_etb: number;
    is_test_transaction: number;
  }>;
  agents: Array<{
    agent_key: string;
    status: string;
    runs_total: number;
    items_processed: number;
  }>;
}): Promise<{ synced: number; skippedReason?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: 0, skippedReason: 'Sign in with verified Admin Google account to sync Three-Broker records to Firestore.' };
  }

  const now = new Date().toISOString().slice(0, 64);
  let synced = 0;

  try {
    for (const o of input.opportunities.slice(0, 12)) {
      const safeId = o.opp_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'global_opportunities', safeId),
        {
          opp_uid: safeId,
          title: (o.title || 'Opportunity').slice(0, 220),
          category_group: ['products', 'services', 'business_opportunities'].includes(o.category_group)
            ? o.category_group
            : 'products',
          source_name: (o.source_name || 'FINDIT').slice(0, 140),
          source_url: (o.source_url || '').slice(0, 300),
          country: (o.country || 'Ethiopia').slice(0, 80),
          market_region: (o.market_region || 'Ethiopia').slice(0, 60),
          supplier_name: (o.supplier_name || 'Supplier').slice(0, 140),
          price_etb: Math.max(0, Number(o.price_etb) || 0),
          verification_status: ['verified', 'needs_verification', 'stale', 'duplicate'].includes(o.verification_status)
            ? o.verification_status
            : 'needs_verification',
          owner_agent: (o.owner_agent || 'global_scout').slice(0, 40),
          discovered_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    for (const r of input.requirements.slice(0, 12)) {
      const safeId = r.req_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'customer_requirements', safeId),
        {
          req_uid: safeId,
          organization_name: (r.organization_name || 'Buyer').slice(0, 140),
          required_item: (r.required_item || 'Product').slice(0, 200),
          country: (r.country || 'Ethiopia').slice(0, 80),
          budget_etb: Math.max(0, Number(r.budget_etb) || 0),
          consent_granted: Boolean(r.consent_granted),
          owner_agent: (r.owner_agent || 'customer_hunter').slice(0, 40),
          discovered_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    for (const d of input.deals.slice(0, 12)) {
      const safeId = d.deal_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'broker_deals', safeId),
        {
          deal_uid: safeId,
          attribution_id: (d.attribution_id || safeId).slice(0, 64),
          title: (d.title || 'Broker Deal').slice(0, 220),
          current_stage: (d.current_stage || 'MATCHED').slice(0, 48),
          transaction_value_etb: Math.max(0, Number(d.transaction_value_etb) || 0),
          agreed_fee_etb: Math.max(0, Number(d.agreed_fee_etb) || 0),
          verified_received_etb: Math.max(0, Number(d.verified_received_etb) || 0),
          is_test_transaction: Boolean(d.is_test_transaction),
          updated_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    for (const ag of input.agents) {
      const safeKey = ag.agent_key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      if (!['global_scout', 'customer_hunter', 'deal_broker'].includes(safeKey)) continue;
      await setDoc(
        doc(db, 'agent_performance', safeKey),
        {
          agent_key: safeKey,
          status: ag.status === 'paused' ? 'paused' : 'active',
          runs_total: Math.max(0, Math.floor(Number(ag.runs_total) || 0)),
          items_processed: Math.max(0, Math.floor(Number(ag.items_processed) || 0)),
        },
        { merge: true }
      );
      synced += 1;
    }

    return { synced };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, 'broker_deals');
    } catch {
      // Non-fatal fallback
    }
    return {
      synced,
      skippedReason: err instanceof Error ? err.message : 'Firestore sync blocked',
    };
  }
}
