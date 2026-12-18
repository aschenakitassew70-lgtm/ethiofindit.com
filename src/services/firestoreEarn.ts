import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export async function syncEarnReferralLinkToCloud(params: {
  code: string;
  productId: number;
  productTitle: string;
  rewardEtb: number;
  linkRole?: 'promoter' | 'seller';
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'earn_referral_links', params.code),
      {
        link_id: params.code,
        code: params.code,
        promoter_uid: uid,
        promoter_name: auth.currentUser?.displayName || 'FINDIT Member',
        product_id: params.productId,
        product_title: params.productTitle.slice(0, 180),
        agreed_reward_etb: Math.round(params.rewardEtb),
        status: 'active',
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `earn_referral_links/${params.code}`);
    }
  }
}

export async function syncSellerAgreementToCloud(params: {
  agreementUid: string;
  sellerName: string;
  productId: number | null;
  productTitle: string;
  agreedRewardEtb: number;
  fundingPoolEtb: number;
  fundingReference: string;
  adminVerified?: boolean;
  status?: 'active' | 'paused' | 'admin_verified';
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'seller_commission_agreements', params.agreementUid),
      {
        agreement_id: params.agreementUid,
        seller_uid: uid,
        seller_name: params.sellerName.slice(0, 140),
        product_id: params.productId ?? null,
        product_title: params.productTitle.slice(0, 180),
        agreed_reward_etb: Math.round(params.agreedRewardEtb),
        commission_rate: 0.2,
        promoter_share_pct: 80,
        findit_share_pct: 20,
        funding_pool_etb: Math.round(params.fundingPoolEtb),
        funding_reference: params.fundingReference.slice(0, 100),
        terms_version: 'v1.0-findit-ethio-2026',
        terms_accepted: true,
        admin_verified: Boolean(params.adminVerified),
        status: params.status || 'active',
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `seller_commission_agreements/${params.agreementUid}`);
    }
  }
}

export async function syncAdvertisingPackageToCloud(params: {
  slug: string;
  name: string;
  priceEtb: number;
  priceUsd: number;
  durationDays: number;
  inventorySlots: number;
  placementScope: string;
  active: boolean;
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'advertising_packages', params.slug),
      {
        package_id: params.slug,
        slug: params.slug,
        name: params.name.slice(0, 120),
        price_etb: Math.round(params.priceEtb),
        price_usd: Math.round(params.priceUsd),
        duration_days: Math.max(1, Math.round(params.durationDays)),
        inventory_slots: Math.max(1, Math.round(params.inventorySlots)),
        placement_scope: params.placementScope.slice(0, 240),
        active: Boolean(params.active),
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `advertising_packages/${params.slug}`);
    }
  }
}

export async function syncAdvertisingApplicationToCloud(params: {
  applicationId: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  phone: string;
  packageSlug: string;
  country: string;
  campaignGoal: string;
  budgetNote: string;
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'advertising_applications', params.applicationId),
      {
        application_id: params.applicationId,
        applicant_uid: uid,
        company_name: params.companyName.slice(0, 140),
        contact_name: params.contactName.slice(0, 120),
        package_slug: params.packageSlug.slice(0, 64),
        country: params.country.slice(0, 80),
        campaign_goal: params.campaignGoal.slice(0, 1000),
        budget_note: params.budgetNote.slice(0, 200),
        status: 'submitted',
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
    await setDoc(
      doc(db, 'advertising_applications', params.applicationId, 'private', 'contact'),
      {
        applicant_uid: uid,
        contact_email: params.contactEmail.slice(0, 160),
        phone: params.phone.slice(0, 64),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `advertising_applications/${params.applicationId}`);
    }
  }
}

export async function syncDailyMarketingTaskToCloud(params: {
  taskUid: string;
  taskDate: string;
  taskType: 'promote_product' | 'seller_outreach' | 'verify_listing' | 'advertising_followup';
  targetType: 'product' | 'seller' | 'sponsor_inquiry';
  targetId: number;
  title: string;
  reason: string;
  priority: number;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped';
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'revenue_daily_tasks', params.taskUid),
      {
        task_id: params.taskUid,
        task_date: params.taskDate,
        task_type: params.taskType,
        target_type: params.targetType,
        target_id: params.targetId,
        title: params.title.slice(0, 200),
        reason: params.reason.slice(0, 600),
        priority: Math.min(10, Math.max(1, params.priority)),
        status: params.status,
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `revenue_daily_tasks/${params.taskUid}`);
    }
  }
}

export async function syncOutreachDraftToCloud(params: {
  draftUid: string;
  targetType: 'seller' | 'business_advertiser' | 'promoter';
  targetName: string;
  channel: 'whatsapp' | 'email' | 'telegram';
  subject: string;
  messageBody: string;
  status: 'pending_admin_approval' | 'approved_ready' | 'sent_logged' | 'rejected';
  approvedByUid?: string;
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'revenue_outreach_queue', params.draftUid),
      {
        draft_id: params.draftUid,
        target_type: params.targetType,
        target_name: params.targetName.slice(0, 160),
        channel: params.channel,
        subject: params.subject.slice(0, 200),
        message_body: params.messageBody.slice(0, 4000),
        status: params.status,
        ...(params.approvedByUid ? { approved_by_uid: params.approvedByUid } : {}),
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `revenue_outreach_queue/${params.draftUid}`);
    }
  }
}

export async function syncBuyerRequestToCloud(params: {
  requestUid: string;
  title: string;
  specifications: string;
  quantity: number;
  budgetAmount: number | null;
  budgetCurrency: string;
  deliveryCity: string;
  pilotCategory: string;
  consentToShareContact: boolean;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'buyer_requests', params.requestUid),
      {
        request_id: params.requestUid,
        buyer_uid: uid,
        buyer_name: params.buyerName.slice(0, 120),
        pilot_category: params.pilotCategory.slice(0, 80),
        title: params.title.slice(0, 200),
        specifications: params.specifications.slice(0, 2000),
        quantity: params.quantity,
        budget_amount: params.budgetAmount ?? 0,
        budget_currency: ['ETB', 'USD', 'EUR'].includes(params.budgetCurrency) ? params.budgetCurrency : 'ETB',
        delivery_city: params.deliveryCity.slice(0, 120),
        consent_to_share_contact: Boolean(params.consentToShareContact),
        status: 'open',
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );

    if (params.consentToShareContact) {
      await setDoc(
        doc(db, 'buyer_requests', params.requestUid, 'private', 'contact'),
        {
          buyer_uid: uid,
          buyer_phone: params.buyerPhone.slice(0, 64),
          buyer_email: params.buyerEmail.slice(0, 160),
        },
        { merge: true }
      );
    }
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `buyer_requests/${params.requestUid}`);
    }
  }
}

export async function syncRequestQuoteToCloud(params: {
  quoteUid: string;
  requestUid: string;
  sellerName: string;
  unitPrice: number;
  totalPrice: number;
  currency: string;
  termsAccepted: boolean;
}): Promise<void> {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) return;
    await setDoc(
      doc(db, 'request_quotes', params.quoteUid),
      {
        quote_id: params.quoteUid,
        request_id: params.requestUid,
        seller_uid: uid,
        seller_name: params.sellerName.slice(0, 140),
        buyer_uid: uid,
        unit_price: params.unitPrice,
        total_price: params.totalPrice,
        currency: ['ETB', 'USD', 'EUR'].includes(params.currency) ? params.currency : 'ETB',
        terms_accepted: Boolean(params.termsAccepted),
        status: 'submitted',
        created_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('permission')) {
      handleFirestoreError(err, OperationType.WRITE, `request_quotes/${params.quoteUid}`);
    }
  }
}

// Keep unused serverTimestamp import clean if needed later
void serverTimestamp;
