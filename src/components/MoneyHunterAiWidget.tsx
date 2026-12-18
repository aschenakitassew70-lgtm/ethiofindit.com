import {
  Activity,
  AlertTriangle,
  Bike,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import moneyHunterMascotImg from '../assets/images/money_hunter_mascot.jpg';
import moneyHunterSymbolImg from '../assets/images/money_hunter_symbol.jpg';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface PublicOffer {
  offer_uid: string;
  model_name: string;
  brand: string;
  price_etb: number | null;
  price_display: string;
  condition: string;
  city: string;
  seller_name: string;
  source_url: string;
  source_domain: string;
  availability_verified: boolean;
  priority_score: number;
  ref_code: string | null;
  clicks_count: number;
  discovered_at: string;
}

interface AdminOffer extends PublicOffer {
  seller_uid: string;
  seller_contact: string;
  seller_agreed_commission_rate: number | null;
  estimated_commission_etb: number;
  status: string;
  notes: string;
  matched_buyers_count?: number;
}

interface AdminSeller {
  seller_uid: string;
  business_name: string;
  city: string;
  contact_phone: string;
  contact_email: string;
  source_url: string;
  source_domain: string;
  partnership_status: string;
  agreed_commission_rate: number | null;
  agreed_flat_etb: number | null;
  invitation_en: string;
  invitation_am: string;
  permission_granted: number;
  created_at: string;
}

interface AdminReferralLink {
  link_uid: string;
  ref_code: string;
  offer_uid: string;
  model_name?: string;
  channel: 'facebook' | 'telegram' | 'direct';
  target_url: string;
  ad_en: string;
  ad_am: string;
  clicks_count: number;
  created_at: string;
}

interface AdminBuyer {
  buyer_uid: string;
  buyer_name: string;
  buyer_contact: string;
  preferred_model: string;
  budget_etb: number;
  city: string;
  matched_offer_uid: string;
  matched_offer_model?: string;
  matched_seller_name?: string;
  match_score: number;
  status: string;
  created_at: string;
}

interface AdminApproval {
  approval_uid: string;
  action_type: string;
  target_ref_uid: string;
  title: string;
  preview_en: string;
  preview_am: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  created_at: string;
}

interface AdminCommission {
  commission_uid: string;
  offer_uid: string;
  offer_model?: string;
  seller_name?: string;
  buyer_name?: string;
  sale_amount_etb: number;
  commission_rate: number;
  commission_etb: number;
  status: 'pending_sale_approval' | 'sale_confirmed' | 'commission_received' | 'cancelled';
  receipt_reference: string;
  created_at: string;
}

interface AdminLog {
  log_uid: string;
  event_type: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  ai_cost_usd: number;
  created_at: string;
}

interface ConnectionInfo {
  id: string;
  label: string;
  connected: boolean;
  requiredVars: string[];
  capability: string;
  fallbackNote: string;
}

interface AdminDashboardData {
  metrics: {
    newSellersDiscovered: number;
    availableOffers: number;
    verifiedOffers: number;
    potentialCommissionsEtb: number;
    interestedBuyers: number;
    referralClicks: number;
    confirmedSales: number;
    commissionsOwedEtb: number;
    actualMoneyReceivedEtb: number;
    aiApiCostEtb: number;
    netRevenueEtb: number;
    errorsCount: number;
    pendingApprovalsCount: number;
    usdToEtbRate: number;
  };
  scheduler: {
    enabled: boolean;
    intervalMinutes: number;
    isRunning: boolean;
    lastRunAt: string;
    nextRunAt: string;
    lastError: string;
  };
  connections: ConnectionInfo[];
  offers: AdminOffer[];
  sellers: AdminSeller[];
  referralLinks: AdminReferralLink[];
  buyers: AdminBuyer[];
  approvals: AdminApproval[];
  commissions: AdminCommission[];
  logs: AdminLog[];
}

interface MoneyHunterAiWidgetProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (message: string) => void;
}

type AdminTab = 'overview' | 'offers' | 'sellers' | 'marketing' | 'buyers' | 'revenue';

const ETHIOPIA_CITIES = [
  'Addis Ababa',
  'Adama',
  'Hawassa',
  'Arba Minch',
  'Bahir Dar',
  'Dire Dawa',
  'Mekelle',
  'Gondar',
  'Jimma',
];

function formatMoney(
  etb: number | null | undefined,
  currency: CurrencyCode,
  rates: { USD: number; EUR: number }
): string {
  if (etb === null || etb === undefined || !Number.isFinite(etb)) return '—';
  if (currency === 'USD') {
    const usd = etb / (rates.USD || 128);
    return `$${usd.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  if (currency === 'EUR') {
    const eur = etb / (rates.EUR || 138);
    return `€${eur.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  return `${Math.round(etb).toLocaleString()} ETB`;
}

function RadarStatusOrb({ active, spinning }: { active: boolean; spinning: boolean }) {
  return (
    <div className="relative w-11 h-11 rounded-full bg-[#03120B] border border-[#D4AF37]/50 flex items-center justify-center shrink-0 overflow-hidden shadow-[0_0_18px_rgba(16,185,129,0.28)]">
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <circle cx="32" cy="32" r="28" fill="none" stroke="rgba(16,185,129,0.25)" strokeWidth="1" />
        <circle cx="32" cy="32" r="18" fill="none" stroke="rgba(212,175,55,0.3)" strokeWidth="1" />
        <line x1="32" y1="4" x2="32" y2="60" stroke="rgba(16,185,129,0.2)" strokeWidth="0.8" />
        <line x1="4" y1="32" x2="60" y2="32" stroke="rgba(16,185,129,0.2)" strokeWidth="0.8" />
        {spinning || active ? (
          <g className={spinning ? 'animate-spin origin-center' : 'animate-[spin_7s_linear_infinite] origin-center'}>
            <path d="M32 32 L32 4 A28 28 0 0 1 56 18 Z" fill="rgba(16,185,129,0.28)" />
            <line x1="32" y1="32" x2="32" y2="4" stroke="#34D399" strokeWidth="1.6" />
          </g>
        ) : null}
        <circle cx="32" cy="32" r="3" fill={spinning || active ? '#34D399' : '#D4AF37'} />
      </svg>
    </div>
  );
}

export function MoneyHunterAiWidget({
  user,
  authToken,
  language,
  currency: initialCurrency,
  rates,
  onOpenAuth,
  onNotify,
}: MoneyHunterAiWidgetProps) {
  const isAdmin = user?.role === 'admin' && Boolean(authToken);
  const isAm = language === 'am';

  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency);
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Public state
  const [publicOffers, setPublicOffers] = useState<PublicOffer[]>([]);
  const [schedulerActive, setSchedulerActive] = useState(false);
  const [isScanningNow, setIsScanningNow] = useState(false);

  // Admin state
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [searchQueryHint, setSearchQueryHint] = useState('');
  const [busyAction, setBusyAction] = useState('');

  // Buyer request state
  const [buyerName, setBuyerName] = useState(user?.name || '');
  const [buyerContact, setBuyerContact] = useState(user?.phone || user?.email || '');
  const [preferredModel, setPreferredModel] = useState('');
  const [budgetEtb, setBudgetEtb] = useState('');
  const [buyerCity, setBuyerCity] = useState('Addis Ababa');
  const [buyerNotes, setBuyerNotes] = useState('');
  const [buyerConsent, setBuyerConsent] = useState(false);
  const [buyerResultMsg, setBuyerResultMsg] = useState('');

  // Admin manual offer form state
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [newOfferModel, setNewOfferModel] = useState('');
  const [newOfferPrice, setNewOfferPrice] = useState('');
  const [newOfferCondition, setNewOfferCondition] = useState<'new' | 'used' | 'refurbished' | 'unknown'>('new');
  const [newOfferCity, setNewOfferCity] = useState('Addis Ababa');
  const [newOfferSeller, setNewOfferSeller] = useState('');
  const [newOfferContact, setNewOfferContact] = useState('');
  const [newOfferUrl, setNewOfferUrl] = useState('');

  // Admin seller commission editor state
  const [sellerEdits, setSellerEdits] = useState<Record<string, { ratePct: string; status: string }>>({});
  const [selectedInviteSeller, setSelectedInviteSeller] = useState<AdminSeller | null>(null);

  // Admin revenue sale logging form
  const [saleOfferUid, setSaleOfferUid] = useState('');
  const [saleAmountEtb, setSaleAmountEtb] = useState('');
  const [saleCommissionEtb, setSaleCommissionEtb] = useState('');
  const [saleStatus, setSaleStatus] = useState<'sale_confirmed' | 'commission_received'>('sale_confirmed');
  const [saleReceiptRef, setSaleReceiptRef] = useState('');

  useEffect(() => {
    setCurrency(initialCurrency);
  }, [initialCurrency]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const pubRes = await fetch('/api/money-hunter/public');
      if (pubRes.ok) {
        const pubJson = await pubRes.json();
        setPublicOffers(Array.isArray(pubJson.offers) ? pubJson.offers : []);
        setSchedulerActive(Boolean(pubJson.schedulerActive));
        setIsScanningNow(Boolean(pubJson.isScanningNow));
      }

      if (isAdmin && authToken) {
        const admRes = await fetch('/api/money-hunter/admin/dashboard', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!admRes.ok) {
          const err = await admRes.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to load Money Hunter dashboard');
        }
        const admJson = (await admRes.json()) as AdminDashboardData;
        setDashboard(admJson);
        setSchedulerActive(admJson.scheduler.enabled);
        setIsScanningNow(admJson.scheduler.isRunning);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Money Hunter data.');
    } finally {
      setLoading(false);
    }
  }, [authToken, isAdmin]);

  // Lightweight initial public status fetch for authentic left-side radar indicator state
  useEffect(() => {
    fetch('/api/money-hunter/public')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setPublicOffers(Array.isArray(d.offers) ? d.offers : []);
        setSchedulerActive(Boolean(d.schedulerActive));
        setIsScanningNow(Boolean(d.isScanningNow));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (open) {
      void loadData();
    }
  }, [open, loadData]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied`);
    } catch {
      onNotify('Copy unavailable — select and copy text manually.');
    }
  };

  const handleSubmitBuyerInquiry = async (e: FormEvent) => {
    e.preventDefault();
    setBuyerResultMsg('');
    setBusyAction('buyer');
    try {
      const res = await fetch('/api/money-hunter/buyer-inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          buyerName: buyerName.trim(),
          buyerContact: buyerContact.trim(),
          preferredModel: preferredModel.trim(),
          budgetEtb: Number(budgetEtb || 0),
          city: buyerCity,
          notes: buyerNotes.trim(),
          consentGranted: buyerConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to submit motorcycle inquiry');
      const matchMsg = json.matchedOffer
        ? `Matched with "${json.matchedOffer.model_name}" in ${json.matchedOffer.city}. Admin introduction queued.`
        : 'Saved to Money Hunter buyer queue. We will notify you when a verified dealer matches.';
      setBuyerResultMsg(matchMsg);
      setPreferredModel('');
      setBudgetEtb('');
      setBuyerNotes('');
      onNotify('Motorcycle inquiry submitted.');
      if (isAdmin) void loadData();
    } catch (err) {
      setBuyerResultMsg(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRunDiscovery = async () => {
    if (!authToken) return;
    setBusyAction('discover');
    setErrorMsg('');
    try {
      const res = await fetch('/api/money-hunter/admin/discover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ queryHint: searchQueryHint.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Discovery run failed');
      if (json.dashboard) setDashboard(json.dashboard);
      onNotify(json.result?.message || 'Discovery cycle finished.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Discovery cycle error.');
    } finally {
      setBusyAction('');
    }
  };

  const handleAddManualOffer = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBusyAction('addOffer');
    setErrorMsg('');
    try {
      const res = await fetch('/api/money-hunter/admin/offers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          modelName: newOfferModel.trim(),
          priceEtb: newOfferPrice ? Number(newOfferPrice) : null,
          condition: newOfferCondition,
          city: newOfferCity,
          sellerName: newOfferSeller.trim(),
          sellerContact: newOfferContact.trim(),
          sourceUrl: newOfferUrl.trim(),
          verifyUrlLive: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add offer');
      if (json.dashboard) setDashboard(json.dashboard);
      setNewOfferModel('');
      setNewOfferPrice('');
      setNewOfferSeller('');
      setNewOfferContact('');
      setNewOfferUrl('');
      setShowAddOffer(false);
      onNotify(json.duplicate ? 'Listing URL already tracked (duplicate skipped).' : 'Motorcycle offer verified & added.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save offer.');
    } finally {
      setBusyAction('');
    }
  };

  const handleGenerateMarketing = async (offerUid: string, channel: 'telegram' | 'facebook' | 'direct') => {
    if (!authToken) return;
    setBusyAction(`mkt_${offerUid}`);
    try {
      const res = await fetch('/api/money-hunter/admin/marketing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ offerUid, channel }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate ad');
      if (json.dashboard) setDashboard(json.dashboard);
      setAdminTab('marketing');
      onNotify(`Generated ${channel} ad & link ${json.link?.ref_code}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Marketing generation failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveSellerTerms = async (seller: AdminSeller) => {
    if (!authToken) return;
    const edit = sellerEdits[seller.seller_uid];
    const rateNum = edit?.ratePct !== undefined && edit.ratePct !== '' ? Number(edit.ratePct) / 100 : seller.agreed_commission_rate;
    const nextStatus = edit?.status || seller.partnership_status;
    setBusyAction(`sel_${seller.seller_uid}`);
    try {
      const res = await fetch(`/api/money-hunter/admin/sellers/${seller.seller_uid}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          partnershipStatus: nextStatus,
          agreedCommissionRate: rateNum,
          permissionGranted: nextStatus === 'partner_agreed',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update seller');
      if (json.dashboard) setDashboard(json.dashboard);
      onNotify(`Updated ${seller.business_name} commission terms.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setBusyAction('');
    }
  };

  const handleApprovalDecision = async (approvalUid: string, decision: 'approve' | 'reject') => {
    if (!authToken) return;
    setBusyAction(`apr_${approvalUid}`);
    try {
      const res = await fetch(`/api/money-hunter/admin/approvals/${approvalUid}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ decision }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Approval action failed');
      if (json.dashboard) setDashboard(json.dashboard);
      onNotify(decision === 'approve' ? 'Approved action.' : 'Rejected action.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process approval.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRecordSale = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBusyAction('recordSale');
    try {
      const offer = dashboard?.offers.find((o) => o.offer_uid === saleOfferUid);
      const res = await fetch('/api/money-hunter/admin/commissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          offerUid: saleOfferUid,
          sellerUid: offer?.seller_uid || '',
          saleAmountEtb: Number(saleAmountEtb || 0),
          commissionEtb: Number(saleCommissionEtb || 0),
          commissionRate:
            Number(saleAmountEtb) > 0 ? Number(saleCommissionEtb) / Number(saleAmountEtb) : 0,
          status: saleStatus,
          receiptReference: saleReceiptRef.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Unable to log sale');
      if (json.dashboard) setDashboard(json.dashboard);
      setSaleAmountEtb('');
      setSaleCommissionEtb('');
      setSaleReceiptRef('');
      onNotify('Confirmed motorcycle sale logged.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to log sale.');
    } finally {
      setBusyAction('');
    }
  };

  const handleMarkReceived = async (commissionUid: string) => {
    if (!authToken) return;
    setBusyAction(`rec_${commissionUid}`);
    try {
      const res = await fetch(`/api/money-hunter/admin/commissions/${commissionUid}/receive`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ receiptReference: 'Admin Confirmed Payout' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to mark received');
      if (json.dashboard) setDashboard(json.dashboard);
      onNotify('Commission payout marked as money received.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error confirming payout.');
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleScheduler = async (nextEnabled: boolean, intervalMinutes: number) => {
    if (!authToken) return;
    setBusyAction('sched');
    try {
      const res = await fetch('/api/money-hunter/admin/scheduler', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ enabled: nextEnabled, intervalMinutes }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Scheduler update failed');
      if (json.dashboard) setDashboard(json.dashboard);
      setSchedulerActive(nextEnabled);
      onNotify(nextEnabled ? '24/7 Money Hunter scheduler activated.' : 'Scheduler paused.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scheduler update failed.');
    } finally {
      setBusyAction('');
    }
  };

  const activeScheduleLive = schedulerActive || isScanningNow;
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      {/* Independent Left-Side Floating MONEY HUNTER AI Symbol */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open FINDIT MONEY HUNTER AI"
        title="FINDIT MONEY HUNTER AI — Motorcycle Discovery & Commission Radar"
        className="group fixed left-2.5 top-[61%] -translate-y-1/2 z-40 focus:outline-none"
      >
        <span className="relative flex items-center justify-center w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#040B08] p-[2px] border-2 border-[#D4AF37]/85 shadow-[0_0_24px_rgba(16,185,129,0.35)] transition-transform duration-200 group-hover:scale-105">
          {activeScheduleLive && (
            <span
              className="absolute inset-0 rounded-full border border-emerald-400/70 animate-ping"
              aria-hidden="true"
            />
          )}
          <img
            src={moneyHunterSymbolImg}
            alt="FINDIT Money Hunter AI symbol"
            className="w-full h-full rounded-full object-cover"
          />
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#040B08] ${
              isScanningNow
                ? 'bg-emerald-400'
                : schedulerActive
                  ? 'bg-[#D4AF37]'
                  : 'bg-zinc-500'
            }`}
            title={
              isScanningNow
                ? 'Scanning live'
                : schedulerActive
                  ? '24/7 Auto-Hunter active'
                  : 'Standby (manual trigger)'
            }
          />
        </span>
        <span className="hidden md:flex items-center gap-1.5 absolute left-16 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[#040B08]/95 border border-[#D4AF37]/40 text-[10px] font-mono tracking-wider text-[#F5CE62] whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-xl">
          <span>MONEY HUNTER AI</span>
        </span>
      </button>

      {/* Independent Glass-Style Futuristic Dashboard Overlay */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="FINDIT MONEY HUNTER AI Command Dashboard"
        >
          <div className="relative w-full max-w-6xl max-h-[94vh] flex flex-col rounded-2xl bg-[#050C09]/95 backdrop-blur-2xl border border-[#D4AF37]/35 shadow-[0_24px_80px_rgba(0,0,0,0.85)] text-[#ECFDF5] overflow-hidden">
            {/* Ambient Emerald / Gold Top Glow */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-emerald-500/12 via-[#D4AF37]/5 to-transparent"
              aria-hidden="true"
            />

            {/* Header Bar */}
            <header className="relative flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-emerald-900/60 bg-[#040A07]/85">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-xl overflow-hidden border border-[#D4AF37]/55 bg-[#03150D] shrink-0">
                  <img
                    src={moneyHunterMascotImg}
                    alt="Money Hunter AI Mascot"
                    className="w-full h-full object-cover"
                  />
                </div>
                <RadarStatusOrb active={schedulerActive} spinning={isScanningNow || busyAction === 'discover'} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F5CE62] truncate">
                      FINDIT MONEY HUNTER AI
                    </h2>
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-emerald-500/40 bg-emerald-950/60 text-emerald-300">
                      {isScanningNow
                        ? 'LIVE SCAN'
                        : schedulerActive
                          ? 'AUTO-HUNTER ON'
                          : 'STANDBY'}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-200/75 truncate">
                    {isAm
                      ? 'የኢትዮጵያ ሞተርሳይክል አቅራቢ ግኝት እና ቀጥተኛ የኮሚሽን ክትትል'
                      : 'Ethiopia Motorcycle Discovery, Dealer Partnerships & Verified Commission Tracking'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Currency Switch */}
                <div className="flex items-center rounded-lg border border-emerald-800/70 bg-[#030A07] p-0.5 text-[11px] font-mono">
                  {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCurrency(c)}
                      className={`px-2 py-1 rounded transition-colors ${
                        currency === c
                          ? 'bg-[#D4AF37] text-[#050C09] font-bold'
                          : 'text-emerald-200/70 hover:text-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void loadData()}
                  disabled={loading}
                  aria-label="Refresh Money Hunter data"
                  className="p-2 rounded-lg border border-emerald-800/70 bg-[#071610] text-emerald-300 hover:border-[#D4AF37]/50 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Money Hunter AI"
                  className="p-2 rounded-lg border border-emerald-800/70 bg-[#071610] text-emerald-200 hover:text-white hover:border-[#D4AF37]/50 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Body Viewport */}
            <div className="relative flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-950/35 px-4 py-3 text-xs text-red-200">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* ADMIN DASHBOARD */}
              {isAdmin && dashboard ? (
                <>
                  {/* 8 Real KPI Metrics Grid (Tabular Figures, Single Elevation) */}
                  <section aria-label="Money Hunter Key Metrics" className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        New Sellers Discovered
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                        {dashboard.metrics.newSellersDiscovered}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        Available Offers
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-300">
                        {dashboard.metrics.availableOffers}
                        <span className="ml-1.5 text-[11px] font-normal text-emerald-300/65">
                          ({dashboard.metrics.verifiedOffers} verified)
                        </span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#D4AF37]/40 bg-[#09150E]/90 p-3">
                      <p className="text-[11px] text-[#F5CE62]/85 uppercase tracking-wider font-mono">
                        Potential Commissions
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#F5CE62]">
                        {formatMoney(dashboard.metrics.potentialCommissionsEtb, currency, rates)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        Interested Buyers
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                        {dashboard.metrics.interestedBuyers}
                        <span className="ml-1.5 text-[11px] font-normal text-emerald-300/65">
                          ({dashboard.metrics.referralClicks} clicks)
                        </span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        Confirmed Sales
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                        {dashboard.metrics.confirmedSales}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#D4AF37]/45 bg-[#0A1811]/90 p-3">
                      <p className="text-[11px] text-[#F5CE62]/85 uppercase tracking-wider font-mono">
                        Actual Money Received
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#F5CE62]">
                        {formatMoney(dashboard.metrics.actualMoneyReceivedEtb, currency, rates)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-700/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        Net Revenue
                      </p>
                      <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-300">
                        {formatMoney(dashboard.metrics.netRevenueEtb, currency, rates)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/85 p-3">
                      <p className="text-[11px] text-emerald-300/75 uppercase tracking-wider font-mono">
                        Errors Logged
                      </p>
                      <p
                        className={`mt-1 text-xl font-bold font-mono tabular-nums ${
                          dashboard.metrics.errorsCount > 0 ? 'text-red-400' : 'text-emerald-300'
                        }`}
                      >
                        {dashboard.metrics.errorsCount}
                      </p>
                    </div>
                  </section>

                  {/* Sub-Navigation Tabs */}
                  <nav className="flex flex-wrap items-center gap-1.5 border-b border-emerald-900/60 pb-3">
                    {(
                      [
                        { id: 'overview', label: `Activity & Approvals (${dashboard.metrics.pendingApprovalsCount})`, icon: Activity },
                        { id: 'offers', label: `Motorcycles (${dashboard.offers.length})`, icon: Bike },
                        { id: 'sellers', label: `Sellers (${dashboard.sellers.length})`, icon: ShieldCheck },
                        { id: 'marketing', label: `Ads & Links (${dashboard.referralLinks.length})`, icon: Megaphone },
                        { id: 'buyers', label: `Buyers (${dashboard.buyers.length})`, icon: Users },
                        { id: 'revenue', label: 'Revenue & APIs', icon: Wallet },
                      ] as const
                    ).map((t) => {
                      const Icon = t.icon;
                      const active = adminTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setAdminTab(t.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[#D4AF37] text-[#050C09]'
                              : 'bg-[#07140E] border border-emerald-900/60 text-emerald-200/80 hover:border-[#D4AF37]/40 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </nav>

                  {/* TAB 1: OVERVIEW, SCHEDULER, APPROVALS & ACTIVITY */}
                  {adminTab === 'overview' && (
                    <div className="space-y-4">
                      {/* Live Discovery Trigger + Scheduler Control */}
                      <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-bold text-[#F5CE62]">
                              Autonomous Motorcycle Scout & Scheduler
                            </h3>
                            <p className="text-xs text-emerald-200/70">
                              Last run:{' '}
                              <span className="font-mono">
                                {dashboard.scheduler.lastRunAt
                                  ? new Date(dashboard.scheduler.lastRunAt).toLocaleString()
                                  : 'Never run yet'}
                              </span>{' '}
                              · Interval: <span className="font-mono">{dashboard.scheduler.intervalMinutes} min</span>
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleScheduler(
                                  !dashboard.scheduler.enabled,
                                  dashboard.scheduler.intervalMinutes
                                )
                              }
                              disabled={busyAction === 'sched'}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                                dashboard.scheduler.enabled
                                  ? 'border-amber-500/50 bg-amber-950/40 text-amber-200 hover:bg-amber-900/40'
                                  : 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/60'
                              }`}
                            >
                              {dashboard.scheduler.enabled ? (
                                <>
                                  <Pause className="w-3.5 h-3.5" />
                                  <span>Pause 24/7 Scheduler</span>
                                </>
                              ) : (
                                <>
                                  <Play className="w-3.5 h-3.5" />
                                  <span>Enable 24/7 Scheduler</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={searchQueryHint}
                            onChange={(e) => setSearchQueryHint(e.target.value)}
                            placeholder="Optional focus: e.g. Bajaj Boxer BM150 Addis Ababa or TVS Apache Hawassa"
                            className="flex-1 rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-xs text-white placeholder:text-emerald-200/40 focus:outline-none focus:border-[#D4AF37]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleRunDiscovery()}
                            disabled={busyAction === 'discover' || dashboard.scheduler.isRunning}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#050C09] text-xs font-bold disabled:opacity-50 whitespace-nowrap"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${busyAction === 'discover' ? 'animate-spin' : ''}`}
                            />
                            <span>{busyAction === 'discover' ? 'Scanning Ethiopia...' : 'Run Motorcycle Discovery Now'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Pending Admin Approvals */}
                      <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-3">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#F5CE62]" />
                          <span>Admin Approval Queue (Outreach, Intros & Commission Terms)</span>
                        </h3>
                        {dashboard.approvals.filter((a) => a.status === 'pending').length === 0 ? (
                          <p className="text-xs text-emerald-200/60 py-2">
                            No pending approvals. New seller invitations and buyer-seller introductions appear here before any external message is sent.
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {dashboard.approvals
                              .filter((a) => a.status === 'pending')
                              .map((a) => (
                                <div
                                  key={a.approval_uid}
                                  className="rounded-lg border border-[#D4AF37]/30 bg-[#040B08] p-3 space-y-2"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <span className="text-[10px] font-mono uppercase text-[#F5CE62]">
                                        {a.action_type.replace('_', ' ')}
                                      </span>
                                      <p className="text-xs font-bold text-white">{a.title}</p>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleApprovalDecision(a.approval_uid, 'approve')}
                                        disabled={busyAction === `apr_${a.approval_uid}`}
                                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => void handleApprovalDecision(a.approval_uid, 'reject')}
                                        disabled={busyAction === `apr_${a.approval_uid}`}
                                        className="px-2.5 py-1 rounded bg-red-900/60 hover:bg-red-800 text-red-100 text-[11px] font-semibold"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  </div>
                                  {a.preview_en && (
                                    <pre className="text-[11px] text-emerald-100/80 whitespace-pre-wrap bg-black/40 p-2 rounded border border-emerald-900/50 font-sans">
                                      {isAm && a.preview_am ? a.preview_am : a.preview_en}
                                    </pre>
                                  )}
                                </div>
                              ))}
                          </div>
                        )}
                      </div>

                      {/* Real Activity Log */}
                      <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-2.5">
                        <h3 className="text-sm font-bold text-white">Recent Agent Activity & Logs</h3>
                        {dashboard.logs.length === 0 ? (
                          <p className="text-xs text-emerald-200/60">No activity recorded yet. Run your first scan or log an offer.</p>
                        ) : (
                          <div className="divide-y divide-emerald-900/50 max-h-60 overflow-y-auto">
                            {dashboard.logs.slice(0, 20).map((log) => (
                              <div key={log.log_uid} className="py-2 flex items-start justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                  <span
                                    className={`inline-block mr-2 font-mono text-[10px] uppercase ${
                                      log.status === 'error'
                                        ? 'text-red-400'
                                        : log.status === 'warning'
                                          ? 'text-amber-300'
                                          : 'text-emerald-400'
                                    }`}
                                  >
                                    [{log.status}] {log.event_type}
                                  </span>
                                  <span className="text-emerald-100/85">{log.message}</span>
                                </div>
                                <span className="text-[10px] font-mono text-emerald-300/55 shrink-0 tabular-nums">
                                  {new Date(log.created_at).toLocaleTimeString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: MOTORCYCLE OFFERS & PROFIT OPPORTUNITIES */}
                  {adminTab === 'offers' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#F5CE62]">Discovered Ethiopia Motorcycle Offers</h3>
                          <p className="text-xs text-emerald-200/70">
                            Ranked by verified availability, agreed commission terms, and buyer demand. Zero invented prices.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowAddOffer((s) => !s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#050C09] text-xs font-bold"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add / Verify Dealer Offer URL</span>
                        </button>
                      </div>

                      {showAddOffer && (
                        <form
                          onSubmit={handleAddManualOffer}
                          className="rounded-xl border border-[#D4AF37]/40 bg-[#040B08] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
                        >
                          <input
                            type="text"
                            required
                            value={newOfferModel}
                            onChange={(e) => setNewOfferModel(e.target.value)}
                            placeholder="Motorcycle Model (e.g. Bajaj Boxer BM 150)"
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          />
                          <input
                            type="number"
                            value={newOfferPrice}
                            onChange={(e) => setNewOfferPrice(e.target.value)}
                            placeholder="Verified Price ETB (optional if unquoted)"
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          />
                          <select
                            value={newOfferCondition}
                            onChange={(e) =>
                              setNewOfferCondition(e.target.value as 'new' | 'used' | 'refurbished' | 'unknown')
                            }
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          >
                            <option value="new">New</option>
                            <option value="used">Used</option>
                            <option value="refurbished">Refurbished</option>
                            <option value="unknown">Unknown</option>
                          </select>
                          <select
                            value={newOfferCity}
                            onChange={(e) => setNewOfferCity(e.target.value)}
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          >
                            {ETHIOPIA_CITIES.map((city) => (
                              <option key={city} value={city}>
                                {city}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={newOfferSeller}
                            onChange={(e) => setNewOfferSeller(e.target.value)}
                            placeholder="Seller / Showroom Name"
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          />
                          <input
                            type="text"
                            value={newOfferContact}
                            onChange={(e) => setNewOfferContact(e.target.value)}
                            placeholder="Public Phone / Email (if listed)"
                            className="rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          />
                          <input
                            type="url"
                            required
                            value={newOfferUrl}
                            onChange={(e) => setNewOfferUrl(e.target.value)}
                            placeholder="Public Listing Source URL (https://...)"
                            className="sm:col-span-2 rounded-lg bg-[#07150F] border border-emerald-800/70 px-3 py-2 text-white"
                          />
                          <button
                            type="submit"
                            disabled={busyAction === 'addOffer'}
                            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2"
                          >
                            {busyAction === 'addOffer' ? 'Verifying URL...' : 'Verify & Save Offer'}
                          </button>
                        </form>
                      )}

                      {dashboard.offers.length === 0 ? (
                        <div className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-6 text-center space-y-3">
                          <p className="text-xs text-emerald-200/75">
                            No motorcycle offers saved yet. Run a live Ethiopia discovery scan or add a verified dealer URL.
                          </p>
                          <button
                            type="button"
                            onClick={() => void handleRunDiscovery()}
                            className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#050C09] text-xs font-bold"
                          >
                            Scan Motorcycles Now
                          </button>
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-emerald-800/60 bg-[#07140E]/90">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-emerald-900/70 text-[11px] font-mono uppercase text-emerald-300/70">
                              <tr>
                                <th className="py-2.5 px-3">Motorcycle</th>
                                <th className="py-2.5 px-3">Location</th>
                                <th className="py-2.5 px-3 text-right">Listed Price</th>
                                <th className="py-2.5 px-3 text-right">Agreed Comm.</th>
                                <th className="py-2.5 px-3 text-right">Priority</th>
                                <th className="py-2.5 px-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-900/50">
                              {dashboard.offers.map((o) => (
                                <tr key={o.offer_uid} className="hover:bg-emerald-950/30">
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-white">{o.model_name}</div>
                                    <div className="text-[11px] text-emerald-300/70 flex flex-wrap items-center gap-2">
                                      <span>{o.seller_name}</span>
                                      <span>·</span>
                                      <span className="uppercase font-mono">{o.condition}</span>
                                      <span>·</span>
                                      <span className={o.availability_verified ? 'text-emerald-400' : 'text-amber-300'}>
                                        {o.availability_verified ? 'URL Verified' : 'Unverified URL'}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-emerald-100/85">{o.city}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white">
                                    {o.price_etb ? formatMoney(o.price_etb, currency, rates) : 'Check source'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F5CE62]">
                                    {o.estimated_commission_etb > 0
                                      ? formatMoney(o.estimated_commission_etb, currency, rates)
                                      : 'Pending terms'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-300">
                                    {Math.round(o.priority_score)}/100
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleGenerateMarketing(o.offer_uid, 'telegram')}
                                        disabled={busyAction === `mkt_${o.offer_uid}`}
                                        className="px-2 py-1 rounded bg-[#D4AF37]/20 hover:bg-[#D4AF37] text-[#F5CE62] hover:text-[#050C09] text-[11px] font-semibold transition-colors"
                                      >
                                        Create Ad & Link
                                      </button>
                                      <a
                                        href={o.source_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-1.5 rounded border border-emerald-800 text-emerald-300 hover:text-white"
                                        title="Open source listing"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" />
                                      </a>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: SELLERS & COMMISSION PARTNERSHIPS */}
                  {adminTab === 'sellers' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#F5CE62]">
                          Discovered Motorcycle Sellers & Partnership Agreements
                        </h3>
                        <p className="text-xs text-emerald-200/70">
                          Personalized outreach only proceeds after your approval. Record agreed commission % once a seller confirms.
                        </p>
                      </div>

                      {dashboard.sellers.length === 0 ? (
                        <p className="text-xs text-emerald-200/60">No sellers discovered yet.</p>
                      ) : (
                        <div className="space-y-2.5">
                          {dashboard.sellers.map((s) => {
                            const edit = sellerEdits[s.seller_uid] || {
                              ratePct:
                                s.agreed_commission_rate !== null
                                  ? String(Math.round(s.agreed_commission_rate * 1000) / 10)
                                  : '',
                              status: s.partnership_status,
                            };
                            return (
                              <div
                                key={s.seller_uid}
                                className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                              >
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-white text-sm">{s.business_name}</span>
                                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-950 border border-emerald-700/60 text-emerald-300">
                                      {s.partnership_status.replace(/_/g, ' ')}
                                    </span>
                                  </div>
                                  <p className="text-emerald-200/75">
                                    {s.city} · Phone: <span className="font-mono">{s.contact_phone || 'Not listed'}</span> · Email:{' '}
                                    <span className="font-mono">{s.contact_email || 'Not listed'}</span>
                                  </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <label className="inline-flex items-center gap-1 text-[11px] text-emerald-200/80">
                                    <span>Comm %:</span>
                                    <input
                                      type="number"
                                      step="0.5"
                                      min="0"
                                      max="50"
                                      value={edit.ratePct}
                                      onChange={(e) =>
                                        setSellerEdits((prev) => ({
                                          ...prev,
                                          [s.seller_uid]: { ...edit, ratePct: e.target.value },
                                        }))
                                      }
                                      placeholder="4.0"
                                      className="w-16 rounded bg-[#030A07] border border-emerald-800 px-2 py-1 text-white font-mono tabular-nums"
                                    />
                                  </label>

                                  <select
                                    value={edit.status}
                                    onChange={(e) =>
                                      setSellerEdits((prev) => ({
                                        ...prev,
                                        [s.seller_uid]: { ...edit, status: e.target.value },
                                      }))
                                    }
                                    className="rounded bg-[#030A07] border border-emerald-800 px-2 py-1 text-white"
                                  >
                                    <option value="invitation_pending_approval">Pending Approval</option>
                                    <option value="invited">Invited</option>
                                    <option value="partner_agreed">Partner Agreed</option>
                                    <option value="declined">Declined</option>
                                  </select>

                                  <button
                                    type="button"
                                    onClick={() => void handleSaveSellerTerms(s)}
                                    disabled={busyAction === `sel_${s.seller_uid}`}
                                    className="px-3 py-1 rounded bg-[#D4AF37] text-[#050C09] font-bold"
                                  >
                                    Save Terms
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedInviteSeller(
                                        selectedInviteSeller?.seller_uid === s.seller_uid ? null : s
                                      )
                                    }
                                    className="px-2.5 py-1 rounded border border-emerald-700 text-emerald-200 hover:text-white"
                                  >
                                    Invite Draft
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {selectedInviteSeller && (
                        <div className="rounded-xl border border-[#D4AF37]/45 bg-[#040B08] p-4 space-y-3 text-xs">
                          <div className="flex items-center justify-between">
                            <h4 className="font-bold text-[#F5CE62]">
                              Personalized Invitation Draft — {selectedInviteSeller.business_name}
                            </h4>
                            <button
                              type="button"
                              onClick={() => setSelectedInviteSeller(null)}
                              className="text-emerald-300 hover:text-white"
                            >
                              Close
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[11px] text-emerald-300">English</span>
                                <button
                                  type="button"
                                  onClick={() => void copyText(selectedInviteSeller.invitation_en, 'English invitation')}
                                  className="inline-flex items-center gap-1 text-[#F5CE62]"
                                >
                                  <Copy className="w-3 h-3" /> Copy
                                </button>
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg bg-[#07150F] p-2.5 border border-emerald-900/60 font-sans text-emerald-100/85">
                                {selectedInviteSeller.invitation_en}
                              </pre>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[11px] text-emerald-300">አማርኛ (Amharic)</span>
                                <button
                                  type="button"
                                  onClick={() => void copyText(selectedInviteSeller.invitation_am, 'Amharic invitation')}
                                  className="inline-flex items-center gap-1 text-[#F5CE62]"
                                >
                                  <Copy className="w-3 h-3" /> Copy
                                </button>
                              </div>
                              <pre className="whitespace-pre-wrap rounded-lg bg-[#07150F] p-2.5 border border-emerald-900/60 font-sans text-emerald-100/85">
                                {selectedInviteSeller.invitation_am}
                              </pre>
                            </div>
                          </div>
                          {selectedInviteSeller.contact_email && (
                            <a
                              href={`mailto:${encodeURIComponent(selectedInviteSeller.contact_email)}?subject=${encodeURIComponent(
                                `FINDIT ETHIO Motorcycle Partnership — ${selectedInviteSeller.business_name}`
                              )}&body=${encodeURIComponent(selectedInviteSeller.invitation_en)}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 text-white font-bold"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Open Email App with Draft</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 4: MARKETING & SHAREABLE REFERRAL LINKS */}
                  {adminTab === 'marketing' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#F5CE62]">
                          Bilingual English & Amharic Ads + Trackable Referral Links
                        </h3>
                        <p className="text-xs text-emerald-200/70">
                          Every link logs verified clicks automatically before forwarding shoppers to the dealer offer.
                        </p>
                      </div>

                      {dashboard.referralLinks.length === 0 ? (
                        <p className="text-xs text-emerald-200/60">
                          No referral campaigns created yet. Open the Motorcycles tab and click &ldquo;Create Ad & Link&rdquo; on any offer.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {dashboard.referralLinks.map((lnk) => {
                            const fullRefUrl = `${originUrl}/api/money-hunter/r/${lnk.ref_code}`;
                            return (
                              <div
                                key={lnk.link_uid}
                                className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-3 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <Link2 className="w-4 h-4 text-[#F5CE62]" />
                                    <span className="font-bold text-white">{lnk.model_name || lnk.offer_uid}</span>
                                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">
                                      {lnk.channel}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className="font-mono tabular-nums text-[#F5CE62] font-bold">
                                      {lnk.clicks_count} clicks
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void copyText(fullRefUrl, 'Referral link')}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#D4AF37] text-[#050C09] font-bold"
                                    >
                                      <Copy className="w-3 h-3" />
                                      <span>Copy Link ({lnk.ref_code})</span>
                                    </button>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-mono text-emerald-300">English Ad</span>
                                      <button
                                        type="button"
                                        onClick={() => void copyText(lnk.ad_en, 'English ad')}
                                        className="text-[#F5CE62] hover:underline"
                                      >
                                        Copy English
                                      </button>
                                    </div>
                                    <pre className="whitespace-pre-wrap rounded bg-[#030A07] p-2.5 border border-emerald-900/50 font-sans text-emerald-100/85">
                                      {lnk.ad_en}
                                    </pre>
                                  </div>
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-mono text-emerald-300">አማርኛ ማስታወቂያ</span>
                                      <button
                                        type="button"
                                        onClick={() => void copyText(lnk.ad_am, 'Amharic ad')}
                                        className="text-[#F5CE62] hover:underline"
                                      >
                                        Copy አማርኛ
                                      </button>
                                    </div>
                                    <pre className="whitespace-pre-wrap rounded bg-[#030A07] p-2.5 border border-emerald-900/50 font-sans text-emerald-100/85">
                                      {lnk.ad_am}
                                    </pre>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <a
                                    href={`https://t.me/share/url?url=${encodeURIComponent(fullRefUrl)}&text=${encodeURIComponent(lnk.ad_am)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#229ED9]/20 border border-[#229ED9]/40 text-sky-200 hover:bg-[#229ED9]/35"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Share on Telegram</span>
                                  </a>
                                  <a
                                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fullRefUrl)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-blue-600/20 border border-blue-500/40 text-blue-200 hover:bg-blue-600/35"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    <span>Share on Facebook</span>
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 5: INTERESTED BUYERS & SELLER MATCHES */}
                  {adminTab === 'buyers' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="text-sm font-bold text-[#F5CE62]">
                          Interested Motorcycle Buyers & Dealer Matches
                        </h3>
                        <p className="text-xs text-emerald-200/70">
                          Consented leads with budget & city matching. Inquiries never inflate confirmed sales.
                        </p>
                      </div>
                      {dashboard.buyers.length === 0 ? (
                        <p className="text-xs text-emerald-200/60">No buyer inquiries captured yet.</p>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-emerald-800/60 bg-[#07140E]/90">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-emerald-900/70 text-[11px] font-mono uppercase text-emerald-300/70">
                              <tr>
                                <th className="py-2.5 px-3">Buyer</th>
                                <th className="py-2.5 px-3">Wanted Model</th>
                                <th className="py-2.5 px-3">City</th>
                                <th className="py-2.5 px-3 text-right">Budget</th>
                                <th className="py-2.5 px-3">Matched Dealer</th>
                                <th className="py-2.5 px-3">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-900/50">
                              {dashboard.buyers.map((b) => (
                                <tr key={b.buyer_uid}>
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-white">{b.buyer_name}</div>
                                    <div className="font-mono text-[11px] text-emerald-300/75">{b.buyer_contact}</div>
                                  </td>
                                  <td className="py-2.5 px-3 text-white">{b.preferred_model}</td>
                                  <td className="py-2.5 px-3 text-emerald-200/80">{b.city}</td>
                                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#F5CE62]">
                                    {formatMoney(b.budget_etb, currency, rates)}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    {b.matched_offer_model ? (
                                      <span>
                                        {b.matched_offer_model} ({b.matched_seller_name}) · {b.match_score}%
                                      </span>
                                    ) : (
                                      <span className="text-amber-300">Awaiting dealer offer</span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono uppercase text-[11px] text-emerald-300">
                                    {b.status.replace(/_/g, ' ')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 6: REVENUE LEDGER & EXTERNAL API CONNECTIONS */}
                  {adminTab === 'revenue' && (
                    <div className="space-y-5">
                      {/* Log Confirmed Sale / Received Commission */}
                      <form
                        onSubmit={handleRecordSale}
                        className="rounded-xl border border-[#D4AF37]/40 bg-[#07140E]/90 p-4 space-y-3 text-xs"
                      >
                        <h3 className="text-sm font-bold text-[#F5CE62] flex items-center gap-2">
                          <TrendingUp className="w-4 h-4" />
                          <span>Record Verified Motorcycle Sale & Commission</span>
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                          <select
                            value={saleOfferUid}
                            onChange={(e) => setSaleOfferUid(e.target.value)}
                            className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-2.5 py-2 text-white"
                          >
                            <option value="">Select Motorcycle Offer (Optional)</option>
                            {dashboard.offers.map((o) => (
                              <option key={o.offer_uid} value={o.offer_uid}>
                                {o.model_name} ({o.seller_name})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            required
                            value={saleAmountEtb}
                            onChange={(e) => setSaleAmountEtb(e.target.value)}
                            placeholder="Sale Amount (ETB)"
                            className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-2.5 py-2 text-white font-mono"
                          />
                          <input
                            type="number"
                            required
                            value={saleCommissionEtb}
                            onChange={(e) => setSaleCommissionEtb(e.target.value)}
                            placeholder="Commission Earned (ETB)"
                            className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-2.5 py-2 text-white font-mono"
                          />
                          <select
                            value={saleStatus}
                            onChange={(e) =>
                              setSaleStatus(e.target.value as 'sale_confirmed' | 'commission_received')
                            }
                            className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-2.5 py-2 text-white"
                          >
                            <option value="sale_confirmed">Sale Confirmed (Owed)</option>
                            <option value="commission_received">Money Already Received</option>
                          </select>
                          <button
                            type="submit"
                            disabled={busyAction === 'recordSale'}
                            className="rounded-lg bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#050C09] font-bold px-3 py-2"
                          >
                            Save Confirmed Sale
                          </button>
                        </div>
                        <input
                          type="text"
                          value={saleReceiptRef}
                          onChange={(e) => setSaleReceiptRef(e.target.value)}
                          placeholder="Telebirr / Bank Receipt Reference or Deal Note"
                          className="w-full rounded-lg bg-[#030A07] border border-emerald-800/70 px-2.5 py-2 text-white"
                        />
                      </form>

                      {/* Commissions Ledger */}
                      <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-bold text-white">Commission Ledger</h3>
                          <div className="font-mono tabular-nums text-[11px] text-emerald-200/80">
                            Owed: {formatMoney(dashboard.metrics.commissionsOwedEtb, currency, rates)} · AI Spend:{' '}
                            {formatMoney(dashboard.metrics.aiApiCostEtb, currency, rates)}
                          </div>
                        </div>
                        {dashboard.commissions.length === 0 ? (
                          <p className="text-emerald-200/60">
                            0 confirmed sales recorded yet. Only admin-verified motorcycle sales appear here.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left">
                              <thead className="border-b border-emerald-900/70 text-[11px] font-mono uppercase text-emerald-300/70">
                                <tr>
                                  <th className="py-2 pr-3">Deal</th>
                                  <th className="py-2 pr-3 text-right">Sale Price</th>
                                  <th className="py-2 pr-3 text-right">Commission</th>
                                  <th className="py-2 pr-3">Status</th>
                                  <th className="py-2 text-right">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-emerald-900/50">
                                {dashboard.commissions.map((c) => (
                                  <tr key={c.commission_uid}>
                                    <td className="py-2 pr-3">
                                      <div className="font-semibold text-white">
                                        {c.offer_model || 'Direct Motorcycle Referral'}
                                      </div>
                                      <div className="text-[11px] text-emerald-300/70 font-mono">
                                        {c.receipt_reference || c.commission_uid}
                                      </div>
                                    </td>
                                    <td className="py-2 pr-3 text-right font-mono tabular-nums">
                                      {formatMoney(c.sale_amount_etb, currency, rates)}
                                    </td>
                                    <td className="py-2 pr-3 text-right font-mono tabular-nums text-[#F5CE62] font-bold">
                                      {formatMoney(c.commission_etb, currency, rates)}
                                    </td>
                                    <td className="py-2 pr-3 font-mono uppercase text-[11px]">
                                      {c.status.replace(/_/g, ' ')}
                                    </td>
                                    <td className="py-2 text-right">
                                      {c.status !== 'commission_received' && (
                                        <button
                                          type="button"
                                          onClick={() => void handleMarkReceived(c.commission_uid)}
                                          disabled={busyAction === `rec_${c.commission_uid}`}
                                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px]"
                                        >
                                          Mark Money Received
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Required APIs & External Connections Status */}
                      <div className="rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-3 text-xs">
                        <h3 className="font-bold text-white">Required External APIs & Channel Connections</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {dashboard.connections.map((conn) => (
                            <div
                              key={conn.id}
                              className="rounded-lg border border-emerald-900/70 bg-[#040B08] p-3 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-white">{conn.label}</span>
                                <span
                                  className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded ${
                                    conn.connected
                                      ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/50'
                                      : 'bg-amber-950/60 text-amber-300 border border-amber-600/40'
                                  }`}
                                >
                                  {conn.connected ? 'Connected' : 'Not Connected'}
                                </span>
                              </div>
                              <p className="text-[11px] text-emerald-200/75">{conn.capability}</p>
                              {!conn.connected && (
                                <p className="text-[11px] text-amber-200/80">
                                  Needs: <span className="font-mono">{conn.requiredVars.join(', ')}</span> ·{' '}
                                  {conn.fallbackNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* PUBLIC / BUYER VIEW */
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                    {/* Consented Motorcycle Buyer Request Form */}
                    <form
                      onSubmit={handleSubmitBuyerInquiry}
                      className="lg:col-span-2 rounded-xl border border-[#D4AF37]/40 bg-[#07140E]/90 p-4 space-y-3 text-xs"
                    >
                      <div>
                        <h3 className="text-sm font-bold text-[#F5CE62]">
                          {isAm ? 'በኢትዮጵያ ሞተርሳይክል ይፈልጉ' : 'Request a Motorcycle in Ethiopia'}
                        </h3>
                        <p className="text-emerald-200/75 mt-0.5">
                          {isAm
                            ? 'በጀትዎን እና ከተማዎን ያስገቡ — ከታመኑ አቅራቢዎች ጋር እናገናኝዎታለን።'
                            : 'Tell Money Hunter AI your preferred model, ETB budget, and city to match with verified sellers.'}
                        </p>
                      </div>

                      <input
                        type="text"
                        required
                        value={preferredModel}
                        onChange={(e) => setPreferredModel(e.target.value)}
                        placeholder={isAm ? 'ሞዴል (ምሳሌ፡ Bajaj Boxer BM 150)' : 'Model (e.g. Bajaj Boxer BM 150, TVS Apache)'}
                        className="w-full rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          required
                          min="1000"
                          value={budgetEtb}
                          onChange={(e) => setBudgetEtb(e.target.value)}
                          placeholder={isAm ? 'በጀት (ብር)' : 'Budget (ETB)'}
                          className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white font-mono"
                        />
                        <select
                          value={buyerCity}
                          onChange={(e) => setBuyerCity(e.target.value)}
                          className="rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white"
                        >
                          {ETHIOPIA_CITIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>

                      <input
                        type="text"
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder={isAm ? 'ሙሉ ስም' : 'Your Name'}
                        className="w-full rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white"
                      />

                      <input
                        type="text"
                        required
                        value={buyerContact}
                        onChange={(e) => setBuyerContact(e.target.value)}
                        placeholder={isAm ? 'ስልክ / ዋትስአፕ / ኢሜይል' : 'Phone / WhatsApp / Email'}
                        className="w-full rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white"
                      />

                      <textarea
                        rows={2}
                        value={buyerNotes}
                        onChange={(e) => setBuyerNotes(e.target.value)}
                        placeholder={isAm ? 'ተጨማሪ ማስታወሻ (አማራጭ)' : 'Condition preference or delivery note (optional)'}
                        className="w-full rounded-lg bg-[#030A07] border border-emerald-800/70 px-3 py-2 text-white"
                      />

                      <label className="flex items-start gap-2 text-[11px] text-emerald-200/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={buyerConsent}
                          onChange={(e) => setBuyerConsent(e.target.checked)}
                          className="mt-0.5 rounded border-emerald-700 bg-[#030A07] text-[#D4AF37]"
                        />
                        <span>
                          {isAm
                            ? 'አቅራቢዎች ስለዚህ የሞተርሳይክል ጥያቄ እንዲያገኙኝ ፈቃዴን እሰጣለሁ።'
                            : 'I consent to FINDIT ETHIO sharing my request with matched Ethiopian motorcycle sellers.'}
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={busyAction === 'buyer'}
                        className="w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#050C09] font-bold"
                      >
                        {busyAction === 'buyer'
                          ? 'Matching Sellers...'
                          : isAm
                            ? 'ሞተርሳይክል አቅራቢዎችን አፈላልግ'
                            : 'Find Matching Motorcycle Offers'}
                      </button>

                      {buyerResultMsg && (
                        <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 p-2.5 text-[11px] text-emerald-100 flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{buyerResultMsg}</span>
                        </div>
                      )}
                    </form>

                    {/* Tracked Motorcycle Offers List */}
                    <div className="lg:col-span-3 rounded-xl border border-emerald-800/60 bg-[#07140E]/90 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">
                          {isAm ? 'የተገኙ የሞተርሳይክል ዝርዝሮች' : 'Tracked Ethiopia Motorcycle Offers'}
                        </h3>
                        {!isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onOpenAuth();
                            }}
                            className="text-[11px] font-mono text-[#F5CE62] hover:underline"
                          >
                            Owner / Admin Controls → Sign In
                          </button>
                        )}
                      </div>

                      {publicOffers.length === 0 ? (
                        <div className="py-8 text-center text-xs text-emerald-200/70 space-y-2">
                          <Bike className="w-8 h-8 mx-auto text-[#D4AF37]/60" />
                          <p>
                            No public motorcycle listings scanned yet. Submit your target model on the left and Money Hunter AI will prioritize matching sellers.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                          {publicOffers.map((o) => {
                            const href = o.ref_code
                              ? `/api/money-hunter/r/${o.ref_code}`
                              : o.source_url;
                            return (
                              <div
                                key={o.offer_uid}
                                className="rounded-lg border border-emerald-900/60 bg-[#040B08] p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-white truncate">{o.model_name}</div>
                                  <div className="text-[11px] text-emerald-200/75">
                                    {o.city} · {o.seller_name} ·{' '}
                                    <span className="uppercase font-mono">{o.condition}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-3">
                                  <div className="text-right">
                                    <div className="font-mono tabular-nums font-bold text-[#F5CE62]">
                                      {o.price_etb ? formatMoney(o.price_etb, currency, rates) : 'Verify on source'}
                                    </div>
                                    <div className="text-[10px] font-mono text-emerald-400">
                                      {o.availability_verified ? 'Verified URL' : o.source_domain}
                                    </div>
                                  </div>
                                  <a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#050C09] font-bold"
                                  >
                                    <span>View</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
