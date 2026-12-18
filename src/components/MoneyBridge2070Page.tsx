import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  Filter,
  Globe,
  Pause,
  Play,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  TrendingUp,
} from 'lucide-react';
import { MoneyBridge2070Orb } from './MoneyBridge2070Icon';
import {
  syncAdminOpsSnapshotToFirestore,
  syncMoneyBridgeRequestToFirestore,
} from '../services/firestoreMoneyBridge';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface MoneyBridge2070PageProps {
  language: LanguageCode;
  currency: CurrencyCode;
  user: MarketplaceUser | null;
  authToken: string | null;
  onBackToMarketplace: () => void;
  initialView?: 'capture' | 'command' | 'pipeline' | 'workforce';
}

type MbSubTab = 'capture' | 'command' | 'pipeline' | 'workforce';

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
];

const RISK_LABELS: Record<string, { label: string; cls: string }> = {
  low: { label: 'Low Risk', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  medium: { label: 'Medium Risk', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  high: { label: 'High Risk', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  verify: { label: 'Needs Verification', cls: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30' },
};

export function MoneyBridge2070Page({
  language,
  currency,
  user,
  authToken,
  onBackToMarketplace,
  initialView = 'capture',
}: MoneyBridge2070PageProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin';

  const [subTab, setSubTab] = useState<MbSubTab>(initialView);
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Filters for Revenue Command Center
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterCountry, setFilterCountry] = useState('ALL');
  const [filterChannel, setFilterChannel] = useState('ALL');

  // Visitor Buyer Request Form State
  const [reqProduct, setReqProduct] = useState('');
  const [reqDescription, setReqDescription] = useState('');
  const [reqCountry, setReqCountry] = useState('Ethiopia');
  const [reqDestination, setReqDestination] = useState('Addis Ababa');
  const [reqBudget, setReqBudget] = useState('');
  const [reqCurrency, setReqCurrency] = useState<'ETB' | 'USD' | 'EUR'>(
    currency === 'USD' || currency === 'EUR' ? currency : 'ETB'
  );
  const [reqQuantity, setReqQuantity] = useState('1');
  const [reqDate, setReqDate] = useState('');
  const [reqContact, setReqContact] = useState(user?.phone || user?.email || '');
  const [reqAttachmentUrl, setReqAttachmentUrl] = useState('');
  const [reqConsent, setReqConsent] = useState(false);
  const [submittingReq, setSubmittingReq] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<any>(null);

  // Visitor Status Lookup
  const [lookupUid, setLookupUid] = useState('');
  const [lookupResult, setLookupResult] = useState<any>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Admin Confirm Payment Form
  const [payChannel, setPayChannel] = useState('B');
  const [paySourceRef, setPaySourceRef] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payGateway, setPayGateway] = useState('Telebirr');
  const [payTxRef, setPayTxRef] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (filterStartDate) params.set('startDate', filterStartDate);
      if (filterEndDate) params.set('endDate', filterEndDate);
      if (filterCountry !== 'ALL') params.set('country', filterCountry);
      if (filterChannel !== 'ALL') params.set('channelCode', filterChannel);

      const res = await fetch(`/api/money-bridge/overview?${params.toString()}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!res.ok) throw new Error('Unable to load FINDIT Money Bridge overview.');
      const data = await res.json();
      setOverview(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load data.');
    } finally {
      setLoading(false);
    }
  }, [authToken, filterStartDate, filterEndDate, filterCountry, filterChannel]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSubmitBuyerRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setActionBanner(null);

    if (!reqConsent) {
      setErrorMsg(
        isAm
          ? 'እባክዎ FINDIT አቅራቢዎችን እንዲፈልግ እና እንዲያሳውቅዎ ፈቃድዎን ያረጋግጡ።'
          : 'Please confirm sourcing & notification consent before submitting.'
      );
      return;
    }

    setSubmittingReq(true);
    try {
      const res = await fetch('/api/money-bridge/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productOrService: reqProduct,
          description: reqDescription,
          country: reqCountry,
          deliveryDestination: reqDestination,
          budgetAmount: Number(reqBudget) || 0,
          budgetCurrency: reqCurrency,
          quantity: Math.max(1, Number(reqQuantity) || 1),
          preferredDeliveryDate: reqDate,
          contactInfo: reqContact,
          language,
          attachmentUrl: reqAttachmentUrl,
          consentGranted: reqConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Request submission failed.');
      }

      // Best-effort client Firestore sync for visitor request document
      const fsSync = await syncMoneyBridgeRequestToFirestore({
        request_uid: data.requestUid,
        product_or_service: reqProduct,
        description: reqDescription,
        country: reqCountry,
        delivery_destination: reqDestination,
        budget_amount: Number(reqBudget) || 0,
        budget_currency: reqCurrency,
        quantity: Math.max(1, Number(reqQuantity) || 1),
        preferred_delivery_date: reqDate,
        contact_info: reqContact,
        language,
        attachment_url: reqAttachmentUrl,
        consent_granted: true,
        created_at: new Date().toISOString(),
      });

      setSubmittedResult({ ...data, firestoreSynced: fsSync.synced });
      setLookupUid(data.requestUid);
      setActionBanner(
        `${data.message}${fsSync.synced ? ' (Synced to Firestore)' : ''}`
      );
      setReqProduct('');
      setReqDescription('');
      setReqBudget('');
      setReqAttachmentUrl('');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Submission error.');
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleLookupStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    const uid = lookupUid.trim().toUpperCase();
    if (!uid) return;
    try {
      const res = await fetch(`/api/money-bridge/requests/${encodeURIComponent(uid)}/status`);
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Request ID not found.');
      setLookupResult(data);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lookup failed.');
    }
  };

  const handleAdminControl = async (action: 'pause' | 'resume' | 'emergency_stop' | 'trigger_now') => {
    if (!authToken) return;
    setActionBanner(null);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ops/control', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Control action failed.');
      setActionBanner(`24/7 Operations updated: mode=${data.opsMode}`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Control error.');
    }
  };

  const handleHumanApproval = async (approvalUid: string, decision: 'approved' | 'rejected') => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/money-bridge/approvals/${encodeURIComponent(approvalUid)}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          decision,
          notes:
            decision === 'approved'
              ? 'Approved by Admin via FINDIT Money Bridge Human Gate'
              : 'Declined by Admin during commercial review',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Approval update failed.');
      setActionBanner(`Approval ${approvalUid} marked as ${decision}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval error.');
    }
  };

  const handleToggleChannel = async (code: string, currentEnabled: number) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/revenue-ledger/channels/${encodeURIComponent(code)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ enabled: currentEnabled !== 1 }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to update channel.');
      setActionBanner(`Revenue Channel ${code} ${currentEnabled !== 1 ? 'enabled' : 'paused'}.`);
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Channel update error.');
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setSubmittingPay(true);
    setErrorMsg(null);
    setActionBanner(null);
    try {
      const res = await fetch('/api/revenue-ledger/confirm-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          channelCode: payChannel,
          sourceReference: paySourceRef,
          amountEtb: Number(payAmount),
          paymentGateway: payGateway,
          paymentReference: payTxRef,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Payment confirmation rejected.');
      setActionBanner(`Verified payment recorded against reference ${payTxRef}.`);
      setPaySourceRef('');
      setPayAmount('');
      setPayTxRef('');
      await loadOverview();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment confirmation failed.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSyncFirestoreOps = async () => {
    if (!overview?.operations) return;
    const res = await syncAdminOpsSnapshotToFirestore({
      agents: overview.operations.agents || [],
      logs: overview.operations.logs || [],
    });
    if (res.synced) {
      setActionBanner(`Synced ${res.count} live agent & log documents to Firestore.`);
    } else {
      setErrorMsg(res.reason || 'Firestore sync failed.');
    }
  };

  const metrics = overview?.metrics || {};
  const revTotals = overview?.revenueSummary?.totals || {};
  const opsMode = overview?.operations?.opsMode || 'live';

  const formatMoney = (etbAmount: number) => {
    const val = Number(etbAmount) || 0;
    if (currency === 'USD') {
      const fx = overview?.fxRates?.USD || 135;
      return `$${(val / fx).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    }
    if (currency === 'EUR') {
      const fx = overview?.fxRates?.EUR || 146;
      return `€${(val / fx).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
    }
    return `${val.toLocaleString()} ETB`;
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header Band */}
      <div className="rounded-2xl bg-[#0A1F18] text-[#FAF8F3] border border-[#E2BC5B]/35 p-5 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#FAF8F3] transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isAm ? 'ወደ ገበያ' : 'Back to Marketplace'}</span>
            </button>
            <MoneyBridge2070Orb className="w-11 h-11 shrink-0" />
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FAF8F3]">
                FINDIT MONEY BRIDGE 2070
              </h1>
              <p className="text-xs sm:text-sm text-[#D6AE4B] font-medium">
                {isAm
                  ? 'ያልተሟላ እያንዳንዱን ፍላጎት ወደ ተጨባጭ የንግድ ዕድል ይቀይሩ።'
                  : 'Turn Every Unfulfilled Demand Into a Commercial Opportunity.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 font-mono tabular-nums">
              <span className="text-[#9EC1B0] mr-1.5">{isAm ? 'የተረጋገጠ ገቢ፡' : 'Confirmed Cash:'}</span>
              <span className="font-bold text-emerald-300">{formatMoney(revTotals.confirmedPaymentsEtb || 0)}</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 font-mono">
              <span className="text-[#9EC1B0] mr-1.5">24/7 Ops:</span>
              <span className={`font-bold uppercase ${opsMode === 'live' ? 'text-emerald-300' : 'text-amber-300'}`}>
                {opsMode}
              </span>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E2BC5B] hover:bg-[#D6AE4B] text-[#08120D] font-bold transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAm ? 'አድስ' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-2">
          {[
            {
              id: 'capture' as MbSubTab,
              label: isAm ? '1. ፍላጎት ይጠይቁ (ለሁሉም)' : '1. Request Capture ("Find It For Me")',
              icon: Sparkles,
            },
            {
              id: 'command' as MbSubTab,
              label: isAm ? '2. የገቢ ማዕከል (10 ምንጮች)' : '2. Revenue Command Center (A–J)',
              icon: DollarSign,
            },
            {
              id: 'pipeline' as MbSubTab,
              label: isAm ? '3. አቅራቢዎች እና 12-ደረጃ ሂደት' : '3. Suppliers, Calculator & 12-Stage Pipeline',
              icon: TrendingUp,
            },
            {
              id: 'workforce' as MbSubTab,
              label: isAm ? '4. 24/7 10 ኤጀንቶች እና ቁጥጥር' : '4. 24/7 10-Agent Workforce & Quotas',
              icon: Activity,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#E2BC5B] text-[#08120D] shadow-sm'
                    : 'bg-white/10 text-[#E4DED2] hover:bg-white/15'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback / Error Banners */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 px-4 py-3 text-sm flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {actionBanner && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 px-4 py-3 text-sm flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* SUB-TAB 1: GLOBAL BUYER REQUEST CAPTURE */}
      {subTab === 'capture' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E6E1D6] dark:border-[#24332A]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#161A18] dark:text-[#FAF8F3]">
                  {isAm
                    ? 'የሚፈልጉትን አላገኙም? ለእርስዎ እንፈልግልዎ።'
                    : "CAN'T FIND WHAT YOU NEED? FIND IT FOR ME."}
                </h2>
                <p className="text-xs text-[#5E6B64] dark:text-[#A3B3AA] mt-0.5">
                  {isAm
                    ? 'መለያ ሳያስፈልግ ማንኛውንም የግል ወይም የጅምላ ምርት/አገልግሎት ይጠይቁ።'
                    : 'No account required. Submit any retail, industrial, B2B bulk, or service request in English or Amharic.'}
                </p>
              </div>
              <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                {isAm ? 'ፈጣን ምላሽ' : 'Direct RFQ + Matching'}
              </span>
            </div>

            <form onSubmit={handleSubmitBuyerRequest} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'የሚፈልጉት ምርት ወይም አገልግሎት *' : 'Product or Service Required *'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={240}
                    value={reqProduct}
                    onChange={(e) => setReqProduct(e.target.value)}
                    placeholder={isAm ? 'ምሳሌ፡ 10kVA ሶላር ኢንቨርተር ወይም የቡና መፈጫ ማሽን' : 'e.g. Commercial Coffee Roaster, 10kVA Hybrid Solar Inverter, Architecture 3D'}
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'ዝርዝር መግለጫ እና መስፈርቶች' : 'Description & Technical Specifications'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2500}
                    value={reqDescription}
                    onChange={(e) => setReqDescription(e.target.value)}
                    placeholder={isAm ? 'ብዛት፣ ሞዴል፣ የጥራት ደረጃ፣ ወይም ልዩ መስፈርቶችን ይጻፉ...' : 'Brand, voltage/capacity, food-grade cert, wholesale packaging, or service timeline...'}
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'ሀገር *' : 'Country *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={reqCountry}
                    onChange={(e) => setReqCountry(e.target.value)}
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'የማድረሻ ከተማ/ቦታ *' : 'Delivery Destination *'}
                  </label>
                  <input
                    type="text"
                    list="mb-cities-list"
                    required
                    value={reqDestination}
                    onChange={(e) => setReqDestination(e.target.value)}
                    placeholder="Addis Ababa, Arba Minch, Hawassa..."
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
                  />
                  <datalist id="mb-cities-list">
                    {ETHIOPIAN_CITIES.map((city) => (
                      <option key={city} value={city} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'ግምታዊ በጀት እና ምንዛሬ' : 'Target Budget & Currency'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={reqBudget}
                      onChange={(e) => setReqBudget(e.target.value)}
                      placeholder="e.g. 50000"
                      className="flex-1 rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
                    />
                    <select
                      value={reqCurrency}
                      onChange={(e) => setReqCurrency(e.target.value as 'ETB' | 'USD' | 'EUR')}
                      className="rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3 py-2.5 text-sm font-mono font-semibold"
                    >
                      <option value="ETB">ETB</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                      {isAm ? 'ብዛት *' : 'Quantity *'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={reqQuantity}
                      onChange={(e) => setReqQuantity(e.target.value)}
                      className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                      {isAm ? 'የሚፈለግበት ቀን' : 'Target Date'}
                    </label>
                    <input
                      type="date"
                      value={reqDate}
                      onChange={(e) => setReqDate(e.target.value)}
                      className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'ስልክ ቁጥር ወይም ኢሜይል *' : 'Phone Number or Email *'}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={reqContact}
                    onChange={(e) => setReqContact(e.target.value)}
                    placeholder="09... / +251... / name@example.com"
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2A332E] dark:text-[#D4DED8] mb-1">
                    {isAm ? 'የምስል ወይም የሰነድ ሊንክ (አማራጭ)' : 'Reference Image / Spec URL (Optional)'}
                  </label>
                  <input
                    type="url"
                    value={reqAttachmentUrl}
                    onChange={(e) => setReqAttachmentUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#3C4A42] dark:text-[#C5D1CA] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reqConsent}
                  onChange={(e) => setReqConsent(e.target.checked)}
                  className="mt-0.5 rounded border-[#C59B38] text-[#0F291E] focus:ring-[#C59B38]"
                />
                <span>
                  {isAm
                    ? 'FINDIT ETHIO ጥያቄዬን መዝግቦ የተረጋገጡ አቅራቢዎችን እንዲፈልግ እና በስልክ/ኢሜይል እንዲያሳውቀኝ እስማማለሁ። የአቅራቢ ግንኙነት የአስተዳዳሪ ማረጋገጫ ሳይኖር አይደረግም።'
                    : 'I consent to FINDIT ETHIO storing this demand request to match verified suppliers and notify me. No supplier contact occurs without Admin verification.'}
                </span>
              </label>

              <button
                type="submit"
                disabled={submittingReq}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0F291E] hover:bg-[#173B2B] dark:bg-[#C59B38] dark:hover:bg-[#D6AE4B] text-[#FAF8F3] dark:text-[#08120D] font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingReq
                    ? isAm
                      ? 'በመመዝገብ ላይ...'
                      : 'Submitting Request...'
                    : isAm
                      ? 'ጥያቄን አስገባ እና አቅራቢ ፈልግ'
                      : 'Submit Demand Request'}
                </span>
              </button>
            </form>

            {submittedResult && (
              <div className="mt-5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-sm text-emerald-800 dark:text-emerald-200">
                    Request ID: {submittedResult.requestUid}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded bg-emerald-600 text-white font-semibold">
                    {submittedResult.request?.pipeline_stage}
                  </span>
                </div>
                <p className="text-xs text-[#2A332E] dark:text-[#D4DED8]">
                  {submittedResult.evaluation?.suppliersCount > 0
                    ? `Matched ${submittedResult.evaluation.suppliersCount} existing supplier offer(s) immediately. Priority score: ${submittedResult.evaluation.priority?.score}/100.`
                    : 'Request queued for the 24/7 Global Supplier Scout & Human Sourcing Desk.'}
                </p>
              </div>
            )}
          </div>

          {/* Right Column: Visitor Status Lookup + Instant Transparency Card */}
          <div className="space-y-6">
            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm">
              <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3] flex items-center gap-2">
                <Search className="w-4 h-4 text-[#C59B38]" />
                <span>{isAm ? 'የጥያቄዎን ሁኔታ ይከታተሉ' : 'Track Request Status'}</span>
              </h3>
              <p className="text-xs text-[#5E6B64] dark:text-[#A3B3AA] mt-1">
                {isAm
                  ? 'የጥያቄ መለያ ቁጥርዎን (MBR-...) ያስገቡ'
                  : 'Enter your Money Bridge Request ID (e.g. MBR-...) to view live 12-stage progress.'}
              </p>
              <form onSubmit={handleLookupStatus} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={lookupUid}
                  onChange={(e) => setLookupUid(e.target.value)}
                  placeholder="MBR-XXXXXXXX"
                  className="flex-1 rounded-xl border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-3 py-2 text-xs font-mono uppercase"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#0F291E] text-[#FAF8F3] text-xs font-bold cursor-pointer"
                >
                  {isAm ? 'ፈልግ' : 'Check'}
                </button>
              </form>
              {lookupError && <p className="mt-2 text-xs text-rose-600">{lookupError}</p>}
              {lookupResult && (
                <div className="mt-3 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A] space-y-2 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>{lookupResult.request.request_uid}</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {lookupResult.request.pipeline_stage}
                    </span>
                  </div>
                  <p className="text-[#4F5B54] dark:text-[#B5C4BC]">
                    {lookupResult.request.product_or_service} ({lookupResult.request.quantity}x &rarr; {lookupResult.request.delivery_destination})
                  </p>
                  <div className="space-y-1 pt-1 border-t border-[#E6E1D6] dark:border-[#24332A]">
                    {(lookupResult.audit || []).slice(-4).map((a: any, idx: number) => (
                      <div key={idx} className="text-[11px] text-[#5E6B64] dark:text-[#9AB0A3]">
                        <span className="font-mono">{a.to_stage}</span> &middot; {a.notes}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[#0F291E] text-[#FAF8F3] p-5 border border-[#C59B38]/35 space-y-3">
              <div className="flex items-center gap-2 text-[#E2BC5B] font-bold text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>{isAm ? 'እምነት እና ግልጽነት' : 'Verified Sourcing Guarantee'}</span>
              </div>
              <ul className="space-y-2 text-xs text-[#D4DED8]">
                <li>&bull; Exact source URL &amp; timestamp recorded for every external supplier quote.</li>
                <li>&bull; Duplicate and extreme price-outlier listings flagged automatically.</li>
                <li>&bull; Human Admin approval mandatory before supplier contact or commission commitment.</li>
                <li>&bull; Configured FX rates: 1 USD &asymp; {overview?.fxRates?.USD || 135} ETB &middot; 1 EUR &asymp; {overview?.fxRates?.EUR || 146} ETB.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: REVENUE COMMAND CENTER (SINGLE AUTHORITATIVE LEDGER & 10 CHANNELS A-J) */}
      {subTab === 'command' && (
        <div className="space-y-6">
          {/* Truth & Audit Note */}
          <div className="rounded-2xl border border-[#C59B38]/40 bg-[#C59B38]/10 px-4 py-3 text-xs text-[#2B240F] dark:text-[#F4E3B2] flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B48418]" />
            <div>
              <span className="font-bold">Authoritative Revenue Integrity: </span>
              <span>{overview?.revenueSummary?.authoritativeTruthNote}</span>
            </div>
          </div>

          {/* Date / Country / Channel Filters */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-4 flex flex-wrap items-end gap-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#161A18] dark:text-[#FAF8F3] mr-2">
              <Filter className="w-4 h-4 text-[#C59B38]" />
              <span>Filters</span>
            </div>
            <div>
              <label className="block text-[11px] text-[#5E6B64] mb-1">Start Date</label>
              <input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#5E6B64] mb-1">End Date</label>
              <input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#5E6B64] mb-1">Country</label>
              <select
                value={filterCountry}
                onChange={(e) => setFilterCountry(e.target.value)}
                className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Countries</option>
                <option value="Ethiopia">Ethiopia</option>
                <option value="UAE">UAE</option>
                <option value="Kenya">Kenya</option>
                <option value="China">China</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#5E6B64] mb-1">Revenue Channel</label>
              <select
                value={filterChannel}
                onChange={(e) => setFilterChannel(e.target.value)}
                className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All 10 Channels (A–J)</option>
                {(overview?.revenueSummary?.channels || []).map((c: any) => (
                  <option key={c.channel_code} value={c.channel_code}>
                    {c.channel_code}. {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setFilterStartDate('');
                setFilterEndDate('');
                setFilterCountry('ALL');
                setFilterChannel('ALL');
              }}
              className="px-3 py-1.5 rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] text-xs font-semibold cursor-pointer"
            >
              Reset
            </button>
          </div>

          {/* 12 Core Command KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {[
              { label: 'Actual Commissions Received (Cash)', val: formatMoney(metrics.actualCommissionsReceivedEtb || 0), tone: 'emerald' },
              { label: 'Verified MRR (Channel E)', val: formatMoney(metrics.monthlyRecurringRevenueEtb || 0), tone: 'emerald' },
              { label: 'Withdrawable Balance', val: formatMoney(revTotals.withdrawableBalanceEtb || 0), tone: 'emerald' },
              { label: 'Confirmed Transactions', val: String(metrics.confirmedTransactionsCount || 0), tone: 'neutral' },
              { label: 'Pending Invoices', val: formatMoney(metrics.pendingInvoicesEtb || 0), tone: 'amber' },
              { label: 'Negotiated Agreed Deals', val: formatMoney(metrics.agreedCommissionsEtb || 0), tone: 'amber' },
              { label: 'Pipeline Forecast (Unconfirmed)', val: formatMoney(revTotals.forecastEtb || 0), tone: 'neutral' },
              { label: 'Buyer Requests / Unfulfilled', val: `${metrics.buyerRequestsReceived || 0} / ${metrics.unfulfilledRequests || 0}`, tone: 'neutral' },
              { label: 'Verified Suppliers Discovered', val: String(metrics.verifiedSuppliersDiscovered || 0), tone: 'neutral' },
              { label: 'Qualified Opportunities', val: String(metrics.qualifiedOpportunities || 0), tone: 'neutral' },
              { label: 'Active Negotiations', val: String(metrics.activeNegotiations || 0), tone: 'neutral' },
              { label: 'Awaiting Human Approval', val: String(metrics.pendingHumanApprovalsCount || 0), tone: 'amber' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-4 shadow-sm"
              >
                <p className="text-[11px] font-semibold text-[#5E6B64] dark:text-[#9AB0A3] truncate" title={kpi.label}>
                  {kpi.label}
                </p>
                <p
                  className={`mt-1.5 text-lg font-mono font-bold tabular-nums ${
                    kpi.tone === 'emerald'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : kpi.tone === 'amber'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-[#161A18] dark:text-[#FAF8F3]'
                  }`}
                >
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          {/* 10 Independent Revenue Channels (A-J) */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-[#E6E1D6] dark:border-[#24332A] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
                  10 Independent Commercial Revenue Channels (A–J)
                </h3>
                <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">
                  Transparently configured fee models with explicit customer/seller consent. Zero hidden charges.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F3] dark:bg-[#0D1410] text-[#5E6B64] dark:text-[#9AB0A3]">
                  <tr>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Channel</th>
                    <th className="px-4 py-2.5">Fee Terms</th>
                    <th className="px-4 py-2.5">Confirmed Cash</th>
                    <th className="px-4 py-2.5">Pending / Forecast</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E1D6] dark:divide-[#24332A]">
                  {(overview?.revenueSummary?.channels || []).map((ch: any) => (
                    <tr key={ch.channel_code}>
                      <td className="px-4 py-3 font-mono font-bold text-[#C59B38]">{ch.channel_code}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">{ch.name}</p>
                        <p className="text-[11px] text-[#5E6B64] dark:text-[#9AB0A3]">{ch.description}</p>
                      </td>
                      <td className="px-4 py-3 font-mono whitespace-nowrap">
                        {ch.default_rate_pct > 0 ? `${ch.default_rate_pct}%` : ''}
                        {ch.default_rate_pct > 0 && ch.default_flat_etb > 0 ? ' + ' : ''}
                        {ch.default_flat_etb > 0 ? `${ch.default_flat_etb.toLocaleString()} ETB` : ''}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                        {formatMoney(ch.confirmedEtb || 0)}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#5E6B64] dark:text-[#9AB0A3] tabular-nums whitespace-nowrap">
                        {formatMoney((ch.pendingEtb || 0) + (ch.forecastEtb || 0))}
                      </td>
                      <td className="px-4 py-3">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleToggleChannel(ch.channel_code, ch.enabled)}
                            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                              ch.enabled === 1
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {ch.enabled === 1 ? 'Active' : 'Paused'}
                          </button>
                        ) : (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {ch.enabled === 1 ? 'Active' : 'Paused'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Excluded Test / Sample Disclosures + Admin Payment Recording */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#161A18] dark:text-[#FAF8F3]">
                Excluded Synthetic / Test Records (Audit Transparency)
              </h3>
              <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">
                Previous sample simulations and test seller rows are explicitly excluded so confirmed cash figures never inflate.
              </p>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {(overview?.revenueSummary?.excludedTestAndSampleDisclosures || []).map((ex: any, i: number) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A] px-3 py-2 text-xs flex justify-between gap-2"
                  >
                    <div>
                      <p className="font-mono font-bold">{ex.ref}</p>
                      <p className="text-[11px] text-[#5E6B64]">{ex.reason}</p>
                    </div>
                    <span className="font-mono text-[#5E6B64] shrink-0">{Number(ex.amountEtb).toLocaleString()} ETB</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#161A18] dark:text-[#FAF8F3]">
                Admin Payment Verification (Gateway Reference Required)
              </h3>
              {!isAdmin ? (
                <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">
                  Sign in as Admin ({user?.email || 'Admin Google Account'}) to verify settled payment gateway references.
                </p>
              ) : (
                <form onSubmit={handleConfirmPayment} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={payChannel}
                      onChange={(e) => setPayChannel(e.target.value)}
                      className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-2"
                    >
                      {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].map((c) => (
                        <option key={c} value={c}>Channel {c}</option>
                      ))}
                    </select>
                    <select
                      value={payGateway}
                      onChange={(e) => setPayGateway(e.target.value)}
                      className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-2"
                    >
                      <option value="Telebirr">Telebirr</option>
                      <option value="Chapa">Chapa</option>
                      <option value="CBE Birr">CBE Birr</option>
                      <option value="Stripe">Stripe</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Source / Deal Ref (e.g. MBR-...)"
                      value={paySourceRef}
                      onChange={(e) => setPaySourceRef(e.target.value)}
                      className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-2"
                    />
                    <input
                      type="number"
                      min={1}
                      step="any"
                      required
                      placeholder="Verified ETB"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-2 font-mono"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    minLength={5}
                    placeholder="Verified Gateway Transaction Reference (>= 5 chars)"
                    value={payTxRef}
                    onChange={(e) => setPayTxRef(e.target.value)}
                    className="w-full rounded-lg border border-[#D4CEC2] dark:border-[#2C3E33] bg-[#FAF8F3] dark:bg-[#0D1410] px-2.5 py-2 font-mono"
                  />
                  <button
                    type="submit"
                    disabled={submittingPay}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                  >
                    {submittingPay ? 'Recording...' : 'Record Confirmed Payment'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: SUPPLIERS, OPPORTUNITY CALCULATOR, RECURRING PATTERNS & 12-STAGE PIPELINE */}
      {subTab === 'pipeline' && (
        <div className="space-y-6">
          {/* Mandatory Human Approval Gate Queue */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E6E1D6] dark:border-[#24332A]">
              <div>
                <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
                  Human Approval Gate Queue
                </h3>
                <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">
                  Mandatory Admin review BEFORE contacting suppliers, issuing marketing outreach, or agreeing commissions.
                </p>
              </div>
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                {metrics.pendingHumanApprovalsCount || 0} Pending
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {(overview?.approvals || []).length === 0 ? (
                <p className="text-xs text-[#5E6B64] py-2">
                  No pending approvals in queue. Submit a buyer request in Tab 1 to generate supplier matches for review.
                </p>
              ) : (
                (overview?.approvals || []).map((ap: any) => (
                  <div
                    key={ap.approval_uid}
                    className="rounded-xl border border-[#E6E1D6] dark:border-[#24332A] bg-[#FAF8F3] dark:bg-[#0D1410] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#C59B38]">{ap.approval_uid}</span>
                        <span className="font-mono text-[11px] text-[#5E6B64]">{ap.request_uid}</span>
                        <span
                          className={`px-2 py-0.5 rounded font-semibold uppercase text-[10px] ${
                            ap.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : ap.status === 'rejected'
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {ap.status}
                        </span>
                      </div>
                      <p className="font-medium text-[#161A18] dark:text-[#FAF8F3]">{ap.summary}</p>
                    </div>
                    {isAdmin && ap.status === 'pending' && (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleHumanApproval(ap.approval_uid, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleHumanApproval(ap.approval_uid, 'rejected')}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Opportunity Priority Ranking & Calculator Table */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
              Ranked Money Opportunities &amp; Margin Calculator
            </h3>
            <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3] mt-0.5">
              Scored 0–100 on realistic deal completion likelihood. Estimated margins clearly identify missing verification data.
            </p>
            <div className="mt-4 space-y-3">
              {(overview?.opportunities || []).length === 0 ? (
                <p className="text-xs text-[#5E6B64]">No evaluated opportunities yet.</p>
              ) : (
                (overview?.opportunities || []).map((opp: any) => {
                  const risk = RISK_LABELS[opp.risk_tier] || RISK_LABELS.verify;
                  let missingList: string[] = [];
                  try {
                    missingList = JSON.parse(opp.missing_information_json || '[]');
                  } catch {
                    missingList = [];
                  }
                  return (
                    <div
                      key={opp.opp_uid}
                      className="rounded-xl border border-[#E6E1D6] dark:border-[#24332A] p-4 bg-[#FAF8F3] dark:bg-[#0D1410] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#C59B38] mr-2">{opp.opp_uid}</span>
                          <span className="font-semibold text-sm text-[#161A18] dark:text-[#FAF8F3]">{opp.title}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className={`px-2.5 py-0.5 rounded-lg border font-semibold ${risk.cls}`}>
                            {risk.label}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#0F291E] text-[#E2BC5B] font-mono font-bold">
                            Priority: {opp.priority_score}/100
                          </span>
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#16211B] border border-[#D4CEC2] dark:border-[#2C3E33] font-mono text-[11px]">
                            {opp.pipeline_stage}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono tabular-nums pt-1">
                        <div>
                          <span className="block text-[10px] text-[#5E6B64]">Buyer Budget</span>
                          <span className="font-bold">{formatMoney(opp.buyer_budget_etb)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#5E6B64]">Landed Supplier Cost</span>
                          <span className="font-bold">{formatMoney(opp.supplier_price_etb)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#5E6B64]">Delivery + Fees/Taxes</span>
                          <span>{formatMoney((opp.estimated_delivery_etb || 0) + (opp.estimated_fees_taxes_etb || 0))}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#5E6B64]">Est. Commission (Ch.{opp.channel_code})</span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-300">
                            {formatMoney(opp.potential_commission_etb)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-[#5E6B64]">Confidence</span>
                          <span className="uppercase font-semibold">{opp.confidence_level}</span>
                        </div>
                      </div>

                      {missingList.length > 0 && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-300 pt-1">
                          <span className="font-semibold">Missing Info: </span>
                          {missingList.join(' · ')}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Discovered Suppliers Table with Provenance & Duplicate/Suspicious Flags */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-[#E6E1D6] dark:border-[#24332A]">
              <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
                Discovered Real Suppliers (Provenance &amp; Fraud Screening)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F3] dark:bg-[#0D1410] text-[#5E6B64]">
                  <tr>
                    <th className="px-4 py-2.5">Request</th>
                    <th className="px-4 py-2.5">Supplier / Listing</th>
                    <th className="px-4 py-2.5">Unit Price + Ship</th>
                    <th className="px-4 py-2.5">MOQ</th>
                    <th className="px-4 py-2.5">Verification</th>
                    <th className="px-4 py-2.5">Source &amp; Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E1D6] dark:divide-[#24332A]">
                  {(overview?.suppliers || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-4 text-[#5E6B64]">
                        No external/internal supplier quotes discovered yet.
                      </td>
                    </tr>
                  ) : (
                    (overview?.suppliers || []).map((s: any) => (
                      <tr key={s.supplier_uid}>
                        <td className="px-4 py-2.5 font-mono">{s.request_uid}</td>
                        <td className="px-4 py-2.5 font-semibold">{s.supplier_name}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                          {formatMoney(s.unit_price_etb)} (+{formatMoney(s.shipping_etb)})
                        </td>
                        <td className="px-4 py-2.5 font-mono">{s.moq}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-2 py-0.5 rounded bg-white dark:bg-[#0D1410] border border-[#D4CEC2] dark:border-[#2C3E33] text-[11px]">
                            {s.verification_status} ({s.source_confidence}%)
                          </span>
                          {s.suspicion_reason && (
                            <p className="text-[10px] text-rose-600 mt-0.5">{s.suspicion_reason}</p>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-[11px]">
                          {s.source_url && (
                            <a
                              href={s.source_url}
                              target={s.source_url.startsWith('http') ? '_blank' : undefined}
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#0F291E] dark:text-[#E2BC5B] hover:underline"
                            >
                              <span>{s.source_type}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <p className="text-[#5E6B64] font-mono">{String(s.retrieved_at || '').slice(0, 19)}</p>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recurring Opportunity Engine */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
              Recurring Opportunity Engine (Live DB Patterns)
            </h3>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {(overview?.recurringPatterns || []).map((pat: any) => (
                <div
                  key={pat.patternType}
                  className="rounded-xl border border-[#E6E1D6] dark:border-[#24332A] bg-[#FAF8F3] dark:bg-[#0D1410] p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#161A18] dark:text-[#FAF8F3]">
                      {isAm ? pat.titleAm : pat.title}
                    </span>
                    <span className="font-mono px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">
                      {pat.signalCount} signals
                    </span>
                  </div>
                  <p className="text-[#4F5B54] dark:text-[#B5C4BC]">{pat.evidence}</p>
                  <p className="text-[11px] text-amber-700 dark:text-amber-300">{pat.cautionNote}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: 24/7 10-AGENT WORKFORCE CONTROL & ZERO-BUDGET INFRASTRUCTURE */}
      {subTab === 'workforce' && (
        <div className="space-y-6">
          {/* Admin Emergency & Scheduler Controls */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
                24/7 Autonomous Operations Control Center
              </h3>
              <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">
                Scheduler Interval: Every {overview?.operations?.schedulerIntervalMinutes || 15} min &middot; Last Cycle:{' '}
                <span className="font-mono">{overview?.operations?.lastCycleAt || 'Pending'}</span> ({overview?.operations?.lastCycleDurationMs || 0} ms)
              </p>
            </div>
            {isAdmin ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleAdminControl('trigger_now')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F291E] text-[#FAF8F3] text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Run Cycle Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminControl('pause')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#08120D] text-xs font-bold cursor-pointer"
                >
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminControl('resume')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAdminControl('emergency_stop')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Emergency Stop</span>
                </button>
                <button
                  type="button"
                  onClick={handleSyncFirestoreOps}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#C59B38] text-xs font-bold cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>Sync to Firestore</span>
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Admin authentication required for pause/resume/emergency controls.
              </span>
            )}
          </div>

          {/* 10 Workforce Agents Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {(overview?.operations?.agents || []).map((ag: any) => (
              <div
                key={ag.agent_key}
                className="rounded-xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-4 shadow-sm space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[#161A18] dark:text-[#FAF8F3]">{ag.display_name}</span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                      ag.status === 'live'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : ag.status === 'paused'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {ag.status}
                  </span>
                </div>
                <p className="text-xs text-[#5E6B64] dark:text-[#9AB0A3]">{ag.role_summary}</p>
                <p className="text-xs text-[#2A332E] dark:text-[#D4DED8] font-medium pt-1">{ag.last_summary}</p>
                <div className="flex items-center gap-4 text-[11px] font-mono text-[#5E6B64] pt-1">
                  <span>Runs today: {ag.runs_today}</span>
                  <span>Errors: {ag.errors_today}</span>
                  <span className="truncate">Last: {ag.last_run_at || '—'}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Zero-Budget Quota & Cloud Infrastructure Readiness */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm space-y-3">
            <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3]">
              Zero-Budget Operation &amp; Cloud Infrastructure Disclosure
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A]">
                <span className="block text-[10px] text-[#5E6B64]">Gemini Daily Quota</span>
                <span className="font-bold">
                  {overview?.zeroBudgetTelemetry?.dailyGeminiCalls || 0} / {overview?.zeroBudgetTelemetry?.dailyGeminiCap || 40}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A]">
                <span className="block text-[10px] text-[#5E6B64]">Web Fetch Cap</span>
                <span className="font-bold">
                  {overview?.zeroBudgetTelemetry?.dailyWebFetches || 0} / {overview?.zeroBudgetTelemetry?.dailyWebCap || 60}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A]">
                <span className="block text-[10px] text-[#5E6B64]">Money Bridge SQLite</span>
                <span className="font-bold">{overview?.zeroBudgetTelemetry?.sqliteStorageKb || 0} KB</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E6E1D6] dark:border-[#24332A]">
                <span className="block text-[10px] text-[#5E6B64]">Payment Gateways Live</span>
                <span className="font-bold">
                  {overview?.zeroBudgetTelemetry?.infraReadiness?.paymentGatewayWebhooksLive ? 'Configured' : 'Not Configured'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-2">
              {Object.entries(overview?.zeroBudgetTelemetry?.infraReadiness || {}).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1410]">
                  <span className="font-mono text-[11px]">{k}</span>
                  <span className={`font-bold ${v ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300'}`}>
                    {v ? 'Active / Ready' : 'Not Deployed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Chronological Activity Log */}
          <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E6E1D6] dark:border-[#24332A] p-5 shadow-sm">
            <h3 className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C59B38]" />
              <span>Live Chronological Execution Activity Feed</span>
            </h3>
            <div className="mt-3 space-y-2 max-h-80 overflow-y-auto">
              {(overview?.operations?.logs || []).map((log: any) => (
                <div
                  key={log.log_uid}
                  className="rounded-xl border border-[#E6E1D6] dark:border-[#24332A] bg-[#FAF8F3] dark:bg-[#0D1410] px-3.5 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#161A18] dark:text-[#FAF8F3]">{log.agent_name}</span>
                      <span className="font-mono text-[10px] text-[#5E6B64]">&middot; {log.task_name}</span>
                    </div>
                    <p className="text-[#4F5B54] dark:text-[#B5C4BC] mt-0.5">{log.result_summary}</p>
                    {log.failure_reason && <p className="text-rose-600 text-[11px]">{log.failure_reason}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-white dark:bg-[#16211B] border border-[#D4CEC2] dark:border-[#2C3E33] uppercase">
                      {log.execution_status}
                    </span>
                    <span className="text-[#5E6B64]">{String(log.created_at || '').slice(11, 19)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
