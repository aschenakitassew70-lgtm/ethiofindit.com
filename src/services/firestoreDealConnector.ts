import { collection, doc, getDocs, limit, query, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export async function readExistingFirestoreSourcesForAdmin(): Promise<{
  requirements: Array<{
    sourceTable: string;
    sourceRef: string;
    sellerName: string;
    sellerContact: string;
    titleEn: string;
    askingPriceEtb: number;
    city: string;
    commissionPct: number;
  }>;
  buyers: Array<{
    sourceTable: string;
    sourceRef: string;
    buyerName: string;
    buyerContact: string;
    wantedProduct: string;
    buyerCity: string;
    budgetEtb: number;
    quantity: number;
    consentGranted: boolean;
  }>;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { requirements: [], buyers: [] };
  }

  const requirements: Array<{
    sourceTable: string;
    sourceRef: string;
    sellerName: string;
    sellerContact: string;
    titleEn: string;
    askingPriceEtb: number;
    city: string;
    commissionPct: number;
  }> = [];

  const buyers: Array<{
    sourceTable: string;
    sourceRef: string;
    buyerName: string;
    buyerContact: string;
    wantedProduct: string;
    buyerCity: string;
    budgetEtb: number;
    quantity: number;
    consentGranted: boolean;
  }> = [];

  // Safely inspect existing Firestore partner & seller collections without assuming missing collections exist
  const tryReadCollection = async (colName: string) => {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(25)));
      return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
    } catch {
      return [];
    }
  };

  const partnerDocs = await tryReadCollection('first_money_partners');
  for (const d of partnerDocs) {
    const data = d.data;
    if (data.business_name && data.product_scope) {
      requirements.push({
        sourceTable: 'firestore:first_money_partners',
        sourceRef: d.id,
        sellerName: String(data.business_name).slice(0, 140),
        sellerContact: String(data.contact_info || '').slice(0, 160),
        titleEn: String(data.product_scope).slice(0, 200),
        askingPriceEtb: Number(data.asking_price_etb || 0),
        city: String(data.city || 'Addis Ababa').slice(0, 80),
        commissionPct: Number(data.agreed_commission_pct || 4),
      });
    }
  }

  const sellerProfileDocs = await tryReadCollection('seller_profiles');
  for (const d of sellerProfileDocs) {
    const data = d.data;
    if (data.business_name) {
      requirements.push({
        sourceTable: 'firestore:seller_profiles',
        sourceRef: d.id,
        sellerName: String(data.business_name).slice(0, 140),
        sellerContact: '',
        titleEn: `${String(data.business_name)} (${String(data.business_category || 'Supply')})`.slice(0, 200),
        askingPriceEtb: 0,
        city: String(data.city || 'Addis Ababa').slice(0, 80),
        commissionPct: 4,
      });
    }
  }

  const mbReqDocs = await tryReadCollection('money_bridge_requests');
  for (const d of mbReqDocs) {
    const data = d.data;
    if (data.product_or_service && data.consent_granted === true) {
      buyers.push({
        sourceTable: 'firestore:money_bridge_requests',
        sourceRef: d.id,
        buyerName: String(data.buyer_name || `Firestore Buyer (${d.id})`).slice(0, 120),
        buyerContact: String(data.contact_info || '').slice(0, 160),
        wantedProduct: String(data.product_or_service).slice(0, 200),
        buyerCity: String(data.delivery_destination || 'Addis Ababa').slice(0, 80),
        budgetEtb: Number(data.budget_etb || 0),
        quantity: Math.max(1, Number(data.quantity || 1)),
        consentGranted: true,
      });
    }
  }

  return { requirements, buyers };
}

export async function syncDealConnectorBundleToFirestore(input: {
  deals: Array<{
    deal_uid: string;
    buyer_name: string;
    seller_name: string;
    product_title: string;
    expected_tx_value_etb: number;
    proposed_commission_etb: number;
    agreed_commission_etb: number;
    verified_commission_etb: number;
    commission_status: string;
    pipeline_stage: string;
    is_test_deal: number;
  }>;
  requirements: Array<{
    req_uid: string;
    seller_name: string;
    title_en: string;
    category_slug: string;
    asking_price_etb: number;
    commission_model: string;
    commission_pct: number;
    city: string;
    status: string;
  }>;
  messages: Array<{
    msg_uid: string;
    deal_uid: string;
    recipient_role: string;
    channel: string;
    approval_status: string;
  }>;
}): Promise<{ synced: number; skippedReason?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { synced: 0, skippedReason: 'Verify Admin Google sign-in to push live Firestore snapshot.' };
  }

  let synced = 0;
  const now = new Date().toISOString().slice(0, 64);

  try {
    for (const r of input.requirements.slice(0, 15)) {
      const safeId = r.req_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'deal_connector_requirements', safeId),
        {
          req_uid: safeId,
          seller_name: (r.seller_name || 'Seller').slice(0, 140),
          title_en: (r.title_en || 'Requirement').slice(0, 200),
          category_slug: (r.category_slug || 'general').slice(0, 64),
          asking_price_etb: Math.max(0, Number(r.asking_price_etb) || 0),
          commission_model: ['seller_pct', 'fixed_referral', 'lead_fee', 'featured_listing', 'sourcing_fee'].includes(r.commission_model)
            ? r.commission_model
            : 'seller_pct',
          commission_pct: Math.min(35, Math.max(0, Number(r.commission_pct) || 4)),
          city: (r.city || 'Addis Ababa').slice(0, 80),
          status: ['active', 'paused', 'archived'].includes(r.status) ? r.status : 'active',
          created_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    for (const d of input.deals.slice(0, 15)) {
      const safeId = d.deal_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'deal_connector_deals', safeId),
        {
          deal_uid: safeId,
          buyer_name: (d.buyer_name || 'Buyer').slice(0, 140),
          seller_name: (d.seller_name || 'Seller').slice(0, 140),
          product_title: (d.product_title || 'Deal').slice(0, 200),
          expected_tx_value_etb: Math.max(0, Number(d.expected_tx_value_etb) || 0),
          proposed_commission_etb: Math.max(0, Number(d.proposed_commission_etb) || 0),
          agreed_commission_etb: Math.max(0, Number(d.agreed_commission_etb) || 0),
          verified_commission_etb: Math.max(0, Number(d.verified_commission_etb) || 0),
          commission_status: ['potential', 'agreed', 'awaiting_payment', 'verified_received', 'disputed_cancelled'].includes(
            d.commission_status
          )
            ? d.commission_status
            : 'potential',
          pipeline_stage: d.pipeline_stage,
          is_test_deal: Boolean(d.is_test_deal),
          updated_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    for (const m of input.messages.slice(0, 15)) {
      const safeId = m.msg_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      const safeDealId = m.deal_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      await setDoc(
        doc(db, 'deal_connector_messages', safeId),
        {
          msg_uid: safeId,
          deal_uid: safeDealId,
          recipient_role: m.recipient_role === 'buyer' ? 'buyer' : 'seller',
          channel: ['copy_ready', 'whatsapp_link', 'email', 'sms', 'share_link'].includes(m.channel) ? m.channel : 'copy_ready',
          approval_status: ['pending_human_approval', 'approved_ready', 'sent_confirmed', 'declined'].includes(
            m.approval_status
          )
            ? m.approval_status
            : 'pending_human_approval',
          created_at: now,
        },
        { merge: true }
      );
      synced += 1;
    }

    return { synced };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, 'deal_connector_deals');
    } catch {
      // Non-fatal fallback
    }
    return {
      synced,
      skippedReason: err instanceof Error ? err.message : 'Firestore Admin sync blocked',
    };
  }
}
