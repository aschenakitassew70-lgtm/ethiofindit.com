import { doc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export async function syncFirstMoneyPartnerToFirestore(input: {
  partner_uid: string;
  business_name: string;
  city: string;
  country: string;
  product_scope: string;
  referral_code: string;
  agreed_commission_pct: number;
  commission_payer: string;
  contact_info: string;
}): Promise<{ synced: boolean; reason?: string }> {
  const safeId = input.partner_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const payload: Record<string, unknown> = {
    partner_uid: safeId,
    business_name: String(input.business_name || '').trim().slice(0, 140),
    city: String(input.city || 'Addis Ababa').trim().slice(0, 80),
    country: String(input.country || 'Ethiopia').trim().slice(0, 80),
    product_scope: String(input.product_scope || '').trim().slice(0, 300),
    referral_code: String(input.referral_code || '').trim().slice(0, 64),
    agreed_commission_pct: Math.min(25, Math.max(0.5, Number(input.agreed_commission_pct) || 4)),
    commission_payer: String(input.commission_payer || 'Seller / Supplier').trim().slice(0, 60),
    partnership_status: 'draft_pending_approval',
    contact_info: String(input.contact_info || '').trim().slice(0, 160),
    created_at: new Date().toISOString(),
  };

  if (auth.currentUser?.uid) {
    payload.owner_uid = auth.currentUser.uid;
  }

  try {
    await setDoc(doc(db, 'first_money_partners', safeId), payload);
    return { synced: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `first_money_partners/${safeId}`);
    } catch {
      // Non-fatal fallback: authoritative SQLite already persisted the partner record
    }
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore write unavailable',
    };
  }
}

export async function syncShareableOpportunityToFirestore(input: {
  opp_slug: string;
  opp_uid: string;
  title_en: string;
  title_am?: string;
  supplier_name: string;
  supplier_city: string;
  supplier_verified: boolean;
  price_etb: number;
  availability_status: string;
  commercial_terms?: string;
  potential_commission_etb?: number;
  status: string;
}): Promise<{ synced: boolean; reason?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return {
      synced: false,
      reason: 'Sign in with verified Admin account to publish Shareable Opportunity to Firestore.',
    };
  }

  const safeSlug = input.opp_slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 64);
  const payload = {
    opp_slug: safeSlug,
    opp_uid: String(input.opp_uid || '').slice(0, 64),
    title_en: String(input.title_en || '').slice(0, 200),
    title_am: String(input.title_am || '').slice(0, 200),
    supplier_name: String(input.supplier_name || '').slice(0, 140),
    supplier_city: String(input.supplier_city || 'Addis Ababa').slice(0, 80),
    supplier_verified: Boolean(input.supplier_verified),
    price_etb: Math.max(0, Number(input.price_etb) || 0),
    availability_status: String(input.availability_status || 'In Stock').slice(0, 80),
    commercial_terms: String(input.commercial_terms || '').slice(0, 1000),
    potential_commission_etb: Math.max(0, Number(input.potential_commission_etb) || 0),
    status: ['draft_pending_approval', 'approved', 'paused', 'archived'].includes(input.status)
      ? input.status
      : 'approved',
    created_at: new Date().toISOString(),
  };

  try {
    await setDoc(doc(db, 'shareable_opportunities', safeSlug), payload, { merge: true });
    return { synced: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `shareable_opportunities/${safeSlug}`);
    } catch {
      // Non-fatal fallback
    }
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore Admin sync blocked',
    };
  }
}

export async function syncFirstMoneyInquiryToFirestore(input: {
  inquiry_uid: string;
  opp_slug: string;
  buyer_name: string;
  buyer_location: string;
  quantity: number;
  budget_etb: number;
  notes?: string;
  contact_info: string;
  referral_code?: string;
  consent_granted: boolean;
}): Promise<{ synced: boolean; reason?: string }> {
  const safeId = input.inquiry_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const payload: Record<string, unknown> = {
    inquiry_uid: safeId,
    opp_slug: String(input.opp_slug || '').toLowerCase().slice(0, 64),
    buyer_name: String(input.buyer_name || '').trim().slice(0, 120),
    buyer_location: String(input.buyer_location || 'Addis Ababa').trim().slice(0, 120),
    quantity: Math.max(1, Math.floor(Number(input.quantity) || 1)),
    budget_etb: Math.max(0, Number(input.budget_etb) || 0),
    notes: String(input.notes || '').trim().slice(0, 1000),
    contact_info: String(input.contact_info || '').trim().slice(0, 160),
    referral_code: String(input.referral_code || '').trim().slice(0, 64),
    closing_stage: 'inquiry_received',
    consent_granted: Boolean(input.consent_granted),
    created_at: new Date().toISOString(),
  };

  if (auth.currentUser?.uid) {
    payload.buyer_uid = auth.currentUser.uid;
  }

  try {
    await setDoc(doc(db, 'first_money_inquiries', safeId), payload);
    return { synced: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `first_money_inquiries/${safeId}`);
    } catch {
      // Non-fatal fallback
    }
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore write unavailable',
    };
  }
}
