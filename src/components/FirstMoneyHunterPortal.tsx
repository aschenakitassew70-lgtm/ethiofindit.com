import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Briefcase,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Handshake,
  Lock,
  Megaphone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import {
  syncFirstMoneyPartnerToFirestore,
  syncShareableOpportunityToFirestore,
} from '../services/firestoreFirstMoney';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface GoldenPriorityItem {
  rank: number;
  sourceType: 'active_inquiry' | 'buyer_request' | 'catalog_opportunity';
  idRef: string;
  title: string;
  whoWillPay: string;
  whatWillTheyBuy: string;
  whoWillSupplyIt: string;
  whyChooseFindit: string;
  howWillFinditEarn: string;
  nextAction: string;
  evidence: string;
  priorityScore: number;
  estimatedCommissionEtb: number;
  shortSalesCycleDays: number;
  closerToNextPayingCustomer: string;
}

interface FirstMoneyOverviewPayload {
  ok: boolean;
  generatedAt: string;
  firstPaymentModeActive: boolean;
  daysSinceLaunch: number;
  authoritativeSummary: {
    totals: {
      confirmedPaymentsEtb: number;
      pendingCommissionsEtb: number;
      estimatedMonthlyOpportunityEtb: number;
      verifiedMarketplacePaidOrdersCount: number;
    };
  };
  strongestOpportunity: {
    opp_slug: string;
    opp_uid: string;
    title_en: string;
    title_am: string;
    category_name: string;
    supplier_name: string;
    supplier_city: string;
    supplier_verified: number;
    price_etb: number;
    potential_commission_etb: number;
    status: string;
    visits_count: number;
    inquiries_count: number;
    referral_code: string;
  } | null;
  dailyReport9Points: {
    reportDate: string;
    itemsDiscoveredCount: number;
    suppliersVerifiedCount: number;
    customersAcquiredCount: number;
    offersSharedCount: number;
    inquiriesReceivedCount: number;
    transactionsProgressedCount: number;
    commissionsAgreedEtb: number;
    moneyActuallyReceivedEtb: number;
    nextHighestProbabilityAction: string;
    nextActionTargetSlug: string;
    nextActionRoute: string;
  };
  goldenOpportunity: GoldenPriorityItem | null;
  firstPaymentPriorityList: GoldenPriorityItem[];
  lowValueTaskStopRecommendation: string;
  attribution: {
    totalVisits: number;
    totalInquiries: number;
    conversionRatePct: number;
    confirmedOrdersCount: number;
    confirmedRevenueEtb: number;
  };
  partners: Array<{
    partner_uid: string;
    business_name: string;
    city: string;
    country: string;
    product_scope: string;
    referral_code: string;
    agreed_commission_pct: number;
    commission_payer: string;
    payable_trigger: string;
    verification_method: string;
    partnership_status: string;
    contact_info?: string;
    agreement_signed_at?: string;
  }>;
  opportunities: Array<{
    opp_slug: string;
    opp_uid: string;
    title_en: string;
    title_am: string;
    category_name: string;
    supplier_name: string;
    supplier_city: string;
    supplier_verified: number;
    price_etb: number;
    potential_commission_etb: number;
    status: string;
    visits_count: number;
    inquiries_count: number;
    referral_code: string;
  }>;
  inquiries: Array<{
    inquiry_uid: string;
    opp_slug: string;
    buyer_name: string;
    buyer_location: string;
    quantity: number;
    budget_etb: number;
    closing_stage: string;
    payment_reference?: string;
    created_at: string;
  }>;
  campaigns: Array<{
    draft_uid: string;
    opp_slug: string;
    channel: string;
    headline_en: string;
    headline_am: string;
    body_copy_en: string;
    body_copy_am: string;
    target_url: string;
    approval_status: string;
  }>;
  alertsCount: number;
}

interface FirstMoneyHunterPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  onBackToMarketplace: () => void;
  onOpenOpportunitySlug: (slug: string) => void;
  onOpenMoneyBridge: () => void;
  onNotify?: (msg: string) => void;
}

type HunterSubTab = 'my-first-payment' | 'opportunities' | 'partners' | 'campaigns' | 'closing';

export function FirstMoneyHunterPortal({
  language,
  currency,
  rates,
  user,
  authToken,
  onBackToMarketplace,
  onOpenOpportunitySlug,
  onOpenMoneyBridge,
  onNotify,
}: FirstMoneyHunterPortalProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin';

  const [subTab, setSubTab] = useState<HunterSubTab>('my-first-payment');
  const [data, setData] = useState<FirstMoneyOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // Seller Partner Application Form
  const [pBusiness, setPBusiness] = useState('');
  const [pCity, setPCity] = useState('Addis Ababa');
  const [pScope, setPScope] = useState('');
  const [pPct, setPPct] = useState('5');
  const [pPayer, setPPayer] = useState('Seller / Supplier');
  const [pContact, setPContact] = useState('');
  const [pMsg, setPMsg] = useState<string | null>(null);

  const [payRefMap, setPayRefMap] = useState<Record<string, string>>({});

  // Opt-In Alert Form
  const [alertQuery, setAlertQuery] = useState('');
  const [alertCity, setAlertCity] = useState('Addis Ababa');
  const [alertType, setAlertType] = useState<'restock' | 'price_drop' | 'repeat_order' | 'abandoned_demand'>('price_drop');
  const [alertContact, setAlertContact] = useState('');
  const [alertConsent, setAlertConsent] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const res = await fetch('/api/first-money/overview', { headers });
      const json = (await res.json().catch(() => null)) as FirstMoneyOverviewPayload | null;
      if (!res.ok || !json?.ok) {
        setErrorMsg('Failed to load Next Customer Hunter state.');
      } else {
        setData(json);
      }
    } catch {
      setErrorMsg('Network error loading First Money Engine.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handlePartnerSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPMsg(null);
    if (pBusiness.trim().length < 2 || pContact.trim().length < 4) {
      setPMsg(isAm ? 'የንግድ ስም እና ስልክ/ኢሜይል ያስገቡ።' : 'Business name and contact are required.');
      return;
    }
    setBusyAction('partner-submit');
    try {
      const res = await fetch('/api/first-money/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: pBusiness.trim(),
          city: pCity.trim(),
          productScope: pScope.trim(),
          agreedCommissionPct: Number(pPct) || 5,
          commissionPayer: pPayer,
          contactInfo: pContact.trim(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) {
        setPMsg(json?.error || 'Could not submit partner request.');
        return;
      }
      await syncFirstMoneyPartnerToFirestore({
        partner_uid: json.partnerUid,
        business_name: pBusiness.trim(),
        city: pCity.trim(),
        country: 'Ethiopia',
        product_scope: pScope.trim(),
        referral_code: json.referralCode,
        agreed_commission_pct: Number(pPct) || 5,
        commission_payer: pPayer,
        contact_info: pContact.trim(),
      });
      setPMsg(`${json.message} Tracking Code: ${json.referralCode}`);
      setPBusiness('');
      setPScope('');
      setPContact('');
      await loadOverview();
    } finally {
      setBusyAction('');
    }
  }

  async function handleApprovePartner(uid: string, status: 'approved_to_invite' | 'partner_signed') {
    if (!authToken) return;
    setBusyAction(`partner-${uid}`);
    try {
      const res = await fetch(`/api/first-money/partners/${encodeURIComponent(uid)}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        onNotify?.(`Partner ${uid} updated to ${status}`);
        await loadOverview();
      } else {
        onNotify?.(json?.error || 'Action failed.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleApproveOpportunity(opp: FirstMoneyOverviewPayload['opportunities'][number]) {
    if (!authToken) return;
    setBusyAction(`opp-${opp.opp_slug}`);
    try {
      const res = await fetch(`/api/first-money/opportunities/${encodeURIComponent(opp.opp_slug)}/approve`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        await syncShareableOpportunityToFirestore({
          opp_slug: opp.opp_slug,
          opp_uid: opp.opp_uid,
          title_en: opp.title_en,
          title_am: opp.title_am,
          supplier_name: opp.supplier_name,
          supplier_city: opp.supplier_city,
          supplier_verified: Boolean(opp.supplier_verified),
          price_etb: opp.price_etb,
          availability_status: 'In Stock',
          potential_commission_etb: opp.potential_commission_etb,
          status: 'approved',
        });
        onNotify?.(`Published /opportunity/${opp.opp_slug} and generated WhatsApp/FB/SEO drafts.`);
        await loadOverview();
      } else {
        onNotify?.(json?.error || 'Approval failed.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleApproveCampaign(draftUid: string) {
    if (!authToken) return;
    setBusyAction(`camp-${draftUid}`);
    try {
      const res = await fetch(`/api/first-money/campaigns/${encodeURIComponent(draftUid)}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        onNotify?.(`Campaign draft ${draftUid} approved for sharing.`);
        await loadOverview();
      } else {
        onNotify?.(json?.error || 'Approval failed.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleAdvanceInquiry(inquiryUid: string, nextStage: string) {
    if (!authToken) return;
    const payRef = (payRefMap[inquiryUid] || '').trim();
    if ((nextStage === 'payment_confirmed' || nextStage === 'commission_received') && payRef.length < 5) {
      onNotify?.('Enter a real payment transaction reference (>= 5 characters) before confirming cash revenue.');
      return;
    }
    setBusyAction(`inq-${inquiryUid}`);
    try {
      const res = await fetch(`/api/first-money/inquiries/${encodeURIComponent(inquiryUid)}/advance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          closingStage: nextStage,
          paymentReference: payRef,
          paymentGateway: 'Telebirr / Bank Escrow',
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.ok) {
        onNotify?.(`Inquiry ${inquiryUid} moved to ${nextStage}`);
        await loadOverview();
      } else {
        onNotify?.(json?.error || 'Stage update blocked.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleCreateAlert(e: React.FormEvent) {
    e.preventDefault();
    setAlertFeedback(null);
    if (!alertConsent) {
      setAlertFeedback('Opt-in consent checkbox is required.');
      return;
    }
    const res = await fetch('/api/first-money/alerts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queryText: alertQuery,
        preferredCity: alertCity,
        alertType,
        contactInfo: alertContact,
        consentGranted: true,
      }),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.ok) {
      setAlertFeedback(json.message);
      setAlertQuery('');
      setAlertContact('');
      setAlertConsent(false);
      await loadOverview();
    } else {
      setAlertFeedback(json?.error || 'Could not save alert.');
    }
  }

  function copyText(id: string, text: string) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setCopiedId(id);
        setTimeout(() => setCopiedId(''), 1800);
      })
      .catch(() => {});
  }

  const confirmedCash = data?.authoritativeSummary.totals.confirmedPaymentsEtb ?? 0;
  const pendingComm = data?.authoritativeSummary.totals.pendingCommissionsEtb ?? 0;
  const strongest = data?.strongestOpportunity;
  const report = data?.dailyReport9Points;
  const golden = data?.goldenOpportunity;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>FIRST MONEY ENGINE · NEXT CUSTOMER HUNTER 2070</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'ፍላጎት ያግኙ። አቅራቢ ያግኙ። ሽያጭ ይዝጉ።' : 'Find a Need. Find a Supplier. Close a Deal.'}
          </h1>
          <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
            {isAm
              ? 'ዜሮ የማስመሰል ገቢ። እውነተኛ የገዢ ጥያቄዎች፣ የአቅራቢ ኮሚሽን ስምምነቶች፣ ሊጋሩ የሚችሉ የገበያ ገጾች እና የተረጋገጠ ክፍያ ብቻ።'
              : 'Zero fake revenue. Real commission opportunities, verified suppliers, one-click buyer pages, and gateway-confirmed cash ledger.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] hover:border-[#C59B38] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isAm ? 'ገበያ' : 'Marketplace'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenMoneyBridge}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#C59B38]/60 bg-[#0F291E] text-[#E2BC5B] hover:bg-[#173D2D] cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>MONEY BRIDGE 2070</span>
          </button>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAm ? 'አድስ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* First Payment Mode Banner */}
      {data?.firstPaymentModeActive && (
        <div className="rounded-xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/55 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-mono uppercase tracking-wider text-[#E2BC5B]">
              FIRST PAYMENT MODE ACTIVE · COMMISSION-FIRST · ZERO INVENTORY RISK
            </p>
            <p className="text-sm font-semibold">
              {report?.nextHighestProbabilityAction ||
                'Approve your strongest real listing opportunity, share its public /opportunity link, and route paid buyer inquiries through verified gateway confirmation.'}
            </p>
            {data.lowValueTaskStopRecommendation && (
              <p className="text-xs text-[#C8D4CD]">{data.lowValueTaskStopRecommendation}</p>
            )}
          </div>
          {strongest && (
            <button
              type="button"
              onClick={() =>
                strongest.status === 'approved'
                  ? onOpenOpportunitySlug(strongest.opp_slug)
                  : setSubTab('opportunities')
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#D4AA46] text-[#0B110E] text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {strongest.status === 'approved'
                  ? isAm
                    ? 'ዋናውን ዕድል ክፈት'
                    : 'Open Best Opportunity Page'
                  : isAm
                    ? 'ዋናውን ዕድል ይገምግሙ'
                    : 'Review Top Candidate'}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Navigation Tabs */}
      <nav className="flex flex-wrap items-center gap-2 border-b border-[#E3DDD0] dark:border-[#24342C] pb-3">
        {(
          [
            ['my-first-payment', isAm ? 'የመጀመሪያ እውነተኛ ክፍያዬ' : 'MY FIRST REAL PAYMENT'],
            ['opportunities', isAm ? 'ሊጋሩ የሚችሉ ዕድሎች' : `Shareable Opportunities (${data?.opportunities.length ?? 0})`],
            ['partners', isAm ? 'የሻጭ አጋርነት ስምምነት' : `Seller Partners (${data?.partners.length ?? 0})`],
            ['campaigns', isAm ? 'የ24-ሰዓት እርምጃ ማዕከል' : `24h Action Drafts (${data?.campaigns.length ?? 0})`],
            ['closing', isAm ? 'ደንበኛ መዝጊያ እና ማንቂያ' : `Closing & Alerts (${data?.inquiries.length ?? 0})`],
          ] as Array<[HunterSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-2 text-xs font-bold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
              subTab === id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E]'
                : 'bg-[#F3EFE6] dark:bg-[#16201B] text-[#4D5550] dark:text-[#C8D4CD] hover:text-[#0F291E]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* TAB 1: MY FIRST REAL PAYMENT & GOLDEN OPPORTUNITY RULE */}
      {subTab === 'my-first-payment' && (
        <div className="space-y-6">
          {/* 4-Card KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-4 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                {isAm ? 'የተረጋገጠ ገንዘብ (Confirmed Cash)' : 'Verified Money Received'}
              </p>
              <p className="text-2xl font-mono font-extrabold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
                {formatMoney(confirmedCash, currency, rates)}
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#98A69D]">
                {confirmedCash === 0
                  ? 'Honest baseline — requires verified payment ref'
                  : 'Confirmed in authoritative ledger'}
              </p>
            </div>

            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-4 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                {isAm ? 'በመጠባበቅ ላይ ያለ ኮሚሽን' : 'Agreed / Pending Commission'}
              </p>
              <p className="text-2xl font-mono font-extrabold tabular-nums text-[#9E7823] dark:text-[#E2BC5B]">
                {formatMoney(pendingComm, currency, rates)}
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#98A69D]">Not counted as received cash</p>
            </div>

            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-4 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                {isAm ? 'ጉብኝቶች · ጥያቄዎች · ሽያጭ' : 'Visits · Inquiries · Conversion'}
              </p>
              <p className="text-2xl font-mono font-extrabold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
                {data?.attribution.totalVisits ?? 0} · {data?.attribution.totalInquiries ?? 0} ·{' '}
                {data?.attribution.conversionRatePct ?? 0}%
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#98A69D]">
                {data?.attribution.confirmedOrdersCount ?? 0} verified paid order(s)
              </p>
            </div>

            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-4 space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                {isAm ? 'ከተጀመረ ቀናት' : 'Days Since Launch'}
              </p>
              <p className="text-2xl font-mono font-extrabold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
                Day {data?.daysSinceLaunch ?? 1}
              </p>
              <p className="text-[11px] text-[#6B736E] dark:text-[#98A69D]">{report?.reportDate || 'Today'}</p>
            </div>
          </div>

          {/* GOLDEN OPPORTUNITY RULE (7 ANSWERS + NEXT PAYING CUSTOMER CHECK) */}
          {golden && (
            <div className="rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D5] dark:border-[#223028] pb-3">
                <div>
                  <p className="text-xs font-mono uppercase tracking-wider text-[#8B6816] dark:text-[#E2BC5B]">
                    FINDIT GOLDEN OPPORTUNITY RULE · PRIORITY #{golden.rank} · SCORE {golden.priorityScore}/100
                  </p>
                  <h2 className="text-xl font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">{golden.title}</h2>
                </div>
                <p className="text-sm font-mono font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Est. {formatMoney(golden.estimatedCommissionEtb, currency, rates)} · ~{golden.shortSalesCycleDays}d cycle
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">WHO WILL PAY?</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.whoWillPay}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">WHAT WILL THEY BUY?</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.whatWillTheyBuy}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">WHO WILL SUPPLY IT?</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.whoWillSupplyIt}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">WHY WILL THEY CHOOSE FINDIT?</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.whyChooseFindit}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">HOW WILL FINDIT EARN?</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.howWillFinditEarn}</p>
                </div>
                <div>
                  <p className="font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">EVIDENCE PROVING IT IS REAL</p>
                  <p className="mt-0.5 text-sm font-medium">{golden.evidence}</p>
                </div>
              </div>

              <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0D1411] border border-[#E3DDD0] dark:border-[#223028] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <p>
                    <strong className="text-[#8B6816] dark:text-[#E2BC5B]">WHAT IS THE NEXT ACTION? </strong>
                    {golden.nextAction}
                  </p>
                  <p>
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      DOES THIS BRING FINDIT CLOSER TO ITS NEXT PAYING CUSTOMER?{' '}
                    </strong>
                    {golden.closerToNextPayingCustomer}
                  </p>
                </div>
                {strongest && strongest.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => onOpenOpportunitySlug(strongest.opp_slug)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <span>Open Page</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* FIRST PAYMENT PRIORITY LIST */}
          {data && data.firstPaymentPriorityList.length > 0 && (
            <div className="rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 space-y-3">
              <h2 className="text-base font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
                FIRST PAYMENT PRIORITY LIST ({data.firstPaymentPriorityList.length})
              </h2>
              <div className="divide-y divide-[#E8E2D5] dark:divide-[#223028]">
                {data.firstPaymentPriorityList.map((item) => (
                  <div key={`${item.sourceType}-${item.idRef}`} className="py-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-xs font-mono text-[#8B6816] dark:text-[#E2BC5B]">
                        #{item.rank} · {item.sourceType.replace('_', ' ').toUpperCase()} · {item.idRef} · Score {item.priorityScore}
                      </p>
                      <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">{item.title}</p>
                      <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">{item.nextAction}</p>
                    </div>
                    <div className="text-left md:text-right shrink-0">
                      <p className="text-sm font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatMoney(item.estimatedCommissionEtb, currency, rates)}
                      </p>
                      <p className="text-[11px] font-mono text-[#6B736E] dark:text-[#98A69D]">
                        ~{item.shortSalesCycleDays}d sales cycle
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Daily 9-Point Honest Report */}
          {report && (
            <div className="rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E8E2D5] dark:border-[#223028] pb-3">
                <h2 className="text-base font-extrabold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-[#C59B38]" />
                  <span>{isAm ? 'የዕለቱ 9-ነጥብ እውነተኛ ሪፖርት' : 'Daily 9-Point Honest Report'}</span>
                </h2>
                <span className="text-xs font-mono text-[#6B736E] dark:text-[#98A69D]">{report.reportDate}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">1. Opportunities Discovered</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.itemsDiscoveredCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">2. Suppliers Verified</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.suppliersVerifiedCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">3. Customers Acquired</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.customersAcquiredCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">4. Offers Shared</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.offersSharedCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">5. Customer Inquiries</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.inquiriesReceivedCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">6. Transactions Progressed</p>
                  <p className="text-lg font-mono font-bold tabular-nums">{report.transactionsProgressedCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">7. Agreed Commissions</p>
                  <p className="text-lg font-mono font-bold tabular-nums">
                    {formatMoney(report.commissionsAgreedEtb, currency, rates)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">8. Money Actually Received</p>
                  <p className="text-lg font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatMoney(report.moneyActuallyReceivedEtb, currency, rates)}
                  </p>
                </div>
              </div>

              <div className="rounded-lg bg-[#FAF8F3] dark:bg-[#0D1411] border border-[#E3DDD0] dark:border-[#223028] p-3 text-xs">
                <span className="font-bold uppercase tracking-wider text-[#8B6816] dark:text-[#E2BC5B] mr-2">
                  9. Next Single Required Action:
                </span>
                <span className="text-[#161A18] dark:text-[#E4DED2]">{report.nextHighestProbabilityAction}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ONE-CLICK SHAREABLE OPPORTUNITY PAGES */}
      {subTab === 'opportunities' && (
        <div className="space-y-4">
          {!data?.opportunities.length && (
            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-8 text-sm text-[#6B736E]">
              No real catalog opportunity candidates found yet. Add approved in-stock listings to populate this feed.
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data?.opportunities.map((opp) => (
              <div
                key={opp.opp_slug}
                className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#8B6816] dark:text-[#E2BC5B]">
                    <span>
                      {opp.category_name} · {opp.status.toUpperCase()}
                    </span>
                    <span className="tabular-nums">
                      {opp.visits_count} visits · {opp.inquiries_count} inquiries
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
                    {isAm && opp.title_am ? opp.title_am : opp.title_en}
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                    {opp.supplier_verified ? 'Verified Supplier · ' : ''}
                    {opp.supplier_name} · {opp.supplier_city}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E2D5] dark:border-[#223028] pt-3">
                  <div>
                    <p className="text-sm font-mono font-extrabold tabular-nums">
                      {formatMoney(opp.price_etb, currency, rates)}
                    </p>
                    <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                      Est. commission: {formatMoney(opp.potential_commission_etb, currency, rates)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {opp.status === 'approved' ? (
                      <button
                        type="button"
                        onClick={() => onOpenOpportunitySlug(opp.opp_slug)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-bold cursor-pointer"
                      >
                        <span>Open Page</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        disabled={busyAction === `opp-${opp.opp_slug}`}
                        onClick={() => handleApproveOpportunity(opp)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-extrabold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve &amp; Publish</span>
                      </button>
                    ) : (
                      <span className="text-xs font-mono text-[#6B736E]">Admin Review Required</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SELLER PARTNERSHIP NETWORK & COMMISSION PROTECTION AGREEMENT */}
      {subTab === 'partners' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Handshake className="w-5 h-5 text-[#C59B38]" />
                <span>{isAm ? 'ነጻ የአቅራቢ አጋርነት ምዝገባ' : 'Seller Partnership Onboarding (Free)'}</span>
              </h2>
              <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">
                {isAm
                  ? 'ክፍያ የለም። በሽያጭ ጊዜ ብቻ የኮሚሽን ውል ይጸድቃል። ልዩ የREF መከታተያ ሊንክ ይሰጥዎታል።'
                  : 'Free onboarding for merchants, importers & artisans. Commission is payable only upon verified buyer order.'}
              </p>
            </div>

            {pMsg && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {pMsg}
              </div>
            )}

            <form onSubmit={handlePartnerSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-biz">
                  Business / Supplier Name *
                </label>
                <input
                  id="fm-p-biz"
                  type="text"
                  required
                  value={pBusiness}
                  onChange={(e) => setPBusiness(e.target.value)}
                  placeholder="e.g. Rift Valley Solar PLC"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-city">
                    City
                  </label>
                  <input
                    id="fm-p-city"
                    type="text"
                    value={pCity}
                    onChange={(e) => setPCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-pct">
                    Agreed Commission %
                  </label>
                  <input
                    id="fm-p-pct"
                    type="number"
                    min={0.5}
                    max={25}
                    step={0.5}
                    value={pPct}
                    onChange={(e) => setPPct(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-payer">
                  Who Pays Commission
                </label>
                <select
                  id="fm-p-payer"
                  value={pPayer}
                  onChange={(e) => setPPayer(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                >
                  <option value="Seller / Supplier">Seller / Supplier (On Delivered Order)</option>
                  <option value="Buyer Sourcing Fee">Buyer Sourcing Fee (Escrow Approved)</option>
                  <option value="Split 50/50 Buyer & Seller">Split 50/50 Buyer &amp; Seller</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-scope">
                  Products / Services Supplied
                </label>
                <input
                  id="fm-p-scope"
                  type="text"
                  value={pScope}
                  onChange={(e) => setPScope(e.target.value)}
                  placeholder="Solar kits, bulk coffee, spares, appliances..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-p-contact">
                  Phone / WhatsApp / Email *
                </label>
                <input
                  id="fm-p-contact"
                  type="text"
                  required
                  value={pContact}
                  onChange={(e) => setPContact(e.target.value)}
                  placeholder="+251 9... or sales@company.et"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <button
                type="submit"
                disabled={busyAction === 'partner-submit'}
                className="w-full py-2.5 rounded-xl bg-[#0F291E] hover:bg-[#173D2D] text-[#FAF8F3] text-xs font-extrabold cursor-pointer"
              >
                {busyAction === 'partner-submit' ? 'Submitting...' : 'Submit Free Partner Application'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
              Commission Protection Agreements ({data?.partners.length ?? 0})
            </h3>
            {!data?.partners.length && (
              <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 text-xs text-[#6B736E]">
                No seller partnership agreements submitted yet. Applications enter Human Admin Review before signing.
              </div>
            )}
            {data?.partners.map((p) => (
              <div
                key={p.partner_uid}
                className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#8B6816] dark:text-[#E2BC5B]">
                      {p.partner_uid} · {p.referral_code} · {p.partnership_status.toUpperCase()}
                    </p>
                    <h4 className="text-base font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
                      {p.business_name} ({p.city})
                    </h4>
                  </div>
                  <span className="font-mono text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {p.agreed_commission_pct}% · {p.commission_payer}
                  </span>
                </div>

                <div className="text-xs text-[#4D5550] dark:text-[#C8D4CD] space-y-1">
                  <p>
                    <ShieldCheck className="w-3.5 h-3.5 inline mr-1 text-[#C59B38]" />
                    <strong>Payable Trigger:</strong> {p.payable_trigger}
                  </p>
                  <p>
                    <Lock className="w-3.5 h-3.5 inline mr-1 text-[#C59B38]" />
                    <strong>Verification:</strong> {p.verification_method}
                  </p>
                  {p.product_scope && <p>Scope: {p.product_scope}</p>}
                </div>

                {isAdmin && p.partnership_status !== 'partner_signed' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {p.partnership_status === 'draft_pending_approval' && (
                      <button
                        type="button"
                        disabled={busyAction === `partner-${p.partner_uid}`}
                        onClick={() => handleApprovePartner(p.partner_uid, 'approved_to_invite')}
                        className="px-3 py-1.5 rounded-lg bg-[#0F291E] text-[#FAF8F3] text-xs font-bold cursor-pointer"
                      >
                        Approve Invitation
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyAction === `partner-${p.partner_uid}`}
                      onClick={() => handleApprovePartner(p.partner_uid, 'partner_signed')}
                      className="px-3 py-1.5 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-extrabold cursor-pointer"
                    >
                      Mark Commission Agreement Signed
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: 24-HOUR COMMERCIAL ACTION CENTER */}
      {subTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1411] p-4 text-xs text-[#4D5550] dark:text-[#C8D4CD]">
            <Megaphone className="w-4 h-4 inline mr-1.5 text-[#C59B38]" />
            No automated spam. Bilingual WhatsApp, Facebook, and SEO traffic drafts require Human Admin Approval before sharing.
          </div>

          {!data?.campaigns.length && (
            <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 text-xs text-[#6B736E]">
              Approve any opportunity in the Shareable Opportunities tab to auto-generate bilingual WhatsApp, Facebook, and SEO posts ready for review.
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data?.campaigns.map((c) => {
              const headline = isAm && c.headline_am ? c.headline_am : c.headline_en;
              const bodyText = isAm && c.body_copy_am ? c.body_copy_am : c.body_copy_en;
              return (
                <div
                  key={c.draft_uid}
                  className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-mono text-[#8B6816] dark:text-[#E2BC5B]">
                    <span>
                      {c.channel.toUpperCase()} · {c.approval_status}
                    </span>
                    <span>{c.draft_uid}</span>
                  </div>
                  <h4 className="text-sm font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">{headline}</h4>
                  <pre className="whitespace-pre-wrap text-xs font-sans bg-[#FAF8F3] dark:bg-[#0B110E] p-3 rounded-lg border border-[#E3DDD0] dark:border-[#223028] text-[#4D5550] dark:text-[#C8D4CD]">
                    {bodyText}
                  </pre>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(c.draft_uid, `${headline}\n${bodyText}\n${window.location.origin}${c.target_url}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold cursor-pointer"
                    >
                      {copiedId === c.draft_uid ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedId === c.draft_uid ? 'Copied' : 'Copy Post'}</span>
                    </button>
                    {isAdmin && c.approval_status !== 'approved_ready' && (
                      <button
                        type="button"
                        disabled={busyAction === `camp-${c.draft_uid}`}
                        onClick={() => handleApproveCampaign(c.draft_uid)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C59B38] text-[#0B110E] text-xs font-extrabold cursor-pointer"
                      >
                        <BadgeCheck className="w-3.5 h-3.5" />
                        <span>Approve for Publishing</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 5: CUSTOMER CLOSING AGENT & OPT-IN ALERTS */}
      {subTab === 'closing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#C59B38]" />
              <span>Customer Closing Agent Pipeline ({data?.inquiries.length ?? 0})</span>
            </h3>
            {!data?.inquiries.length && (
              <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 text-xs text-[#6B736E]">
                No real buyer inquiries received yet. Inquiries submitted on public /opportunity/:slug pages appear here in real time.
              </div>
            )}
            {data?.inquiries.map((inq) => (
              <div
                key={inq.inquiry_uid}
                className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-[#8B6816] dark:text-[#E2BC5B]">
                      {inq.inquiry_uid} · /opportunity/{inq.opp_slug} · {inq.closing_stage.toUpperCase()}
                    </p>
                    <h4 className="text-sm font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
                      {inq.buyer_name} ({inq.buyer_location}) — Qty {inq.quantity}
                    </h4>
                  </div>
                  <p className="text-sm font-mono font-extrabold tabular-nums">
                    {formatMoney(inq.budget_etb, currency, rates)}
                  </p>
                </div>

                {inq.payment_reference && (
                  <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                    Verified Ref: {inq.payment_reference}
                  </p>
                )}

                {isAdmin && inq.closing_stage !== 'commission_received' && (
                  <div className="space-y-2 border-t border-[#E8E2D5] dark:border-[#223028] pt-3">
                    <div className="flex flex-wrap gap-2">
                      {(['supplier_notified', 'quote_sent', 'buyer_accepted'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busyAction === `inq-${inq.inquiry_uid}`}
                          onClick={() => handleAdvanceInquiry(inq.inquiry_uid, st)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-[11px] font-bold hover:border-[#C59B38] cursor-pointer"
                        >
                          &rarr; {st}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        placeholder="Gateway Ref (e.g. TELEBIRR-88412)"
                        value={payRefMap[inq.inquiry_uid] || ''}
                        onChange={(e) =>
                          setPayRefMap((prev) => ({ ...prev, [inq.inquiry_uid]: e.target.value }))
                        }
                        className="flex-1 min-w-[200px] px-3 py-1.5 text-xs font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                      />
                      <button
                        type="button"
                        disabled={busyAction === `inq-${inq.inquiry_uid}`}
                        onClick={() => handleAdvanceInquiry(inq.inquiry_uid, 'commission_received')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Confirm Paid Commission
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#C59B38]" />
                <span>Opt-In Repeat, Price &amp; Restock Alerts ({data?.alertsCount ?? 0})</span>
              </h3>
              <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">
                Consent-first alerts for price drops, supplier restocks, or recurring B2B reorders.
              </p>
            </div>

            {alertFeedback && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {alertFeedback}
              </div>
            )}

            <form onSubmit={handleCreateAlert} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Product / category (e.g. 5kW Hybrid Inverter)"
                value={alertQuery}
                onChange={(e) => setAlertQuery(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="City"
                  value={alertCity}
                  onChange={(e) => setAlertCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
                <select
                  value={alertType}
                  onChange={(e) =>
                    setAlertType(
                      e.target.value as 'restock' | 'price_drop' | 'repeat_order' | 'abandoned_demand'
                    )
                  }
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                >
                  <option value="price_drop">Price Drop Alert</option>
                  <option value="restock">Restock / Availability</option>
                  <option value="repeat_order">Repeat Buyer Schedule</option>
                  <option value="abandoned_demand">Follow-Up Unfinished Quote</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Phone or Email for alert"
                value={alertContact}
                onChange={(e) => setAlertContact(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
              />
              <label className="flex items-start gap-2 text-xs text-[#4D5550] dark:text-[#C8D4CD] cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertConsent}
                  onChange={(e) => setAlertConsent(e.target.checked)}
                  className="mt-0.5 rounded border-[#DDD5C4]"
                />
                <span>I opt in to receive verified availability or price alerts for this item only.</span>
              </label>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#0F291E] hover:bg-[#173D2D] text-[#FAF8F3] text-xs font-extrabold cursor-pointer"
              >
                Save Opt-In Alert
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
