import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  CloudUpload,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import {
  readExistingFirestoreSourcesForAdmin,
  syncDealConnectorBundleToFirestore,
} from '../services/firestoreDealConnector';

interface DealConnectorPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  onBackToMarketplace: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

interface DcOverview {
  ok: boolean;
  generatedAt: string;
  stages: string[];
  workerControl: {
    status: 'active' | 'paused';
    lastCycleAt: string | null;
    lastCycleTrigger: string;
    opsMode: string;
  };
  communicationCapabilities: {
    smtpEmailConfigured: boolean;
    whatsappApiConfigured: boolean;
    smsGatewayConfigured: boolean;
    telebirrOrChapaConfigured: boolean;
  };
  commissionSummary: {
    potentialCommissionEtb: number;
    agreedCommissionEtb: number;
    awaitingPaymentEtb: number;
    verifiedReceivedEtb: number;
    disputedOrCancelledEtb: number;
    realDealsCount: number;
    testSimulationsCount: number;
    truthNote: string;
  };
  discoveryCounts: {
    sellingRequirementsCount: number;
    potentialBuyersCount: number;
    matchedDealsCount: number;
    pendingHumanApprovalsCount: number;
  };
  topPriorityBrief: {
    dealUid: string;
    pipelineStage: string;
    matchScore: number;
    whoIsBuying: string;
    whoIsSelling: string;
    whatIsBeingSold: string;
    isAvailable: string;
    agreedPrice: string;
    acceptedCommission: string;
    whoToContactNext: string;
    evidenceNeeded: string;
    nextAction: string;
  } | null;
  sellingRequirements: Array<{
    req_uid: string;
    source_table: string;
    seller_name: string;
    seller_contact: string;
    category_slug: string;
    title_en: string;
    asking_price_etb: number;
    city: string;
    availability_status: string;
    commission_model: string;
    commission_pct: number;
    commission_terms_accepted: number;
    status: string;
  }>;
  potentialBuyers: Array<{
    buyer_uid: string;
    source_ref: string;
    buyer_name: string;
    buyer_contact: string;
    buyer_city: string;
    wanted_product: string;
    quantity: number;
    budget_etb: number;
    consent_granted: number;
    notes: string;
  }>;
  deals: Array<{
    deal_uid: string;
    buyer_name: string;
    buyer_city: string;
    buyer_contact: string;
    product_title: string;
    seller_name: string;
    seller_contact: string;
    seller_city: string;
    quantity: number;
    asking_price_etb: number;
    expected_tx_value_etb: number;
    commission_model: string;
    commission_pct: number;
    proposed_commission_etb: number;
    agreed_commission_etb: number;
    verified_commission_etb: number;
    commission_status: string;
    pipeline_stage: string;
    availability_status: string;
    match_score: number;
    match_rationale: string;
    alternative_suppliers_json: string;
    outlier_or_duplicate_flag: string;
    next_action: string;
    stage_history_json: string;
    payment_gateway: string;
    payment_reference: string;
    is_test_deal: number;
    updated_at: string;
  }>;
  messages: Array<{
    msg_uid: string;
    deal_uid: string;
    recipient_role: 'seller' | 'buyer';
    channel: string;
    subject: string;
    body_en: string;
    body_am: string;
    approval_status: string;
    approved_by: string;
    delivery_confirmed: number;
    provider_status: string;
    created_at: string;
  }>;
  agents: Array<{
    agent_key: string;
    display_name: string;
    role_description: string;
    status: string;
    runs_today: number;
    errors_today: number;
    last_run_at: string | null;
    last_summary: string;
    last_error: string;
  }>;
}

type DcSubTab = 'priority' | 'pipeline' | 'matches' | 'comms' | 'commissions' | 'agents';

export function DealConnectorPortal({
  language,
  currency,
  rates,
  user,
  authToken,
  onBackToMarketplace,
  onOpenAuth,
  onNotify,
}: DealConnectorPortalProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<DcSubTab>('priority');
  const [data, setData] = useState<DcOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Stage transition form state per deal
  const [selectedDealUid, setSelectedDealUid] = useState('');
  const [stageTarget, setStageTarget] = useState('SELLER CONTACTED');
  const [stageEvidence, setStageEvidence] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payGateway, setPayGateway] = useState('Telebirr');

  // Add selling requirement form
  const [reqSeller, setReqSeller] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqPrice, setReqPrice] = useState('');
  const [reqCity, setReqCity] = useState('Addis Ababa');
  const [reqCommModel, setReqCommModel] = useState('seller_pct');
  const [reqCommPct, setReqCommPct] = useState('4');

  const fmtMoney = useCallback(
    (etb: number) => {
      const val = Number(etb) || 0;
      const usd = (val / (rates.USD || 135)).toFixed(2);
      if (currency === 'USD') return `$${usd} USD (${val.toLocaleString()} ETB)`;
      return `${val.toLocaleString()} ETB · $${usd} USD`;
    },
    [currency, rates.USD]
  );

  const loadOverview = useCallback(async () => {
    try {
      setError('');
      const res = await fetch('/api/deal-connector/overview', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const json = (await res.json()) as DcOverview & { error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to load AI Deal Connector.');
      setData(json);
      if (!selectedDealUid && json.deals.length > 0) {
        setSelectedDealUid(json.deals[0].deal_uid);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Deal Connector state.');
    } finally {
      setLoading(false);
    }
  }, [authToken, selectedDealUid]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const adminPost = async (url: string, body: Record<string, unknown>) => {
    if (!isAdmin) {
      onOpenAuth();
      onNotify(isAm ? 'የአስተዳዳሪ መግቢያ ያስፈልጋል።' : 'Admin sign-in is required for modifications.');
      return null;
    }
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok || json.ok === false) throw new Error(json.error || 'Action failed');
      if (json.overview) setData(json.overview);
      else await loadOverview();
      return json;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Request failed');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleFirestoreBridgeAndSync = async () => {
    if (!isAdmin || !data) {
      onOpenAuth();
      return;
    }
    setBusy(true);
    try {
      const fsSources = await readExistingFirestoreSourcesForAdmin();
      for (const r of fsSources.requirements) {
        await fetch('/api/deal-connector/requirements', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify(r),
        });
      }
      for (const b of fsSources.buyers) {
        await fetch('/api/deal-connector/buyers/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
          body: JSON.stringify(b),
        });
      }
      const syncRes = await syncDealConnectorBundleToFirestore({
        deals: data.deals,
        requirements: data.sellingRequirements,
        messages: data.messages,
      });
      await loadOverview();
      onNotify(
        syncRes.skippedReason
          ? syncRes.skippedReason
          : `Synced ${syncRes.synced} records with Firestore (imported ${fsSources.requirements.length} reqs / ${fsSources.buyers.length} buyers).`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore bridge failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`Copied ${label} to clipboard.`);
    } catch {
      onNotify('Copy failed — please select and copy manually.');
    }
  };

  const activeDeal = data?.deals.find((d) => d.deal_uid === selectedDealUid) || data?.deals[0] || null;
  const filteredDeals = (data?.deals || []).filter((d) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      d.product_title.toLowerCase().includes(q) ||
      d.buyer_name.toLowerCase().includes(q) ||
      d.seller_name.toLowerCase().includes(q) ||
      d.buyer_city.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#DDD5C4] dark:border-[#24342C] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-3 text-xs text-[#6B756E] dark:text-[#98A89F]">
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="inline-flex items-center gap-1 hover:text-[#0F291E] dark:hover:text-[#E2BC5B] font-medium cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to FINDIT ETHIO'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <span>AI Deal Connector 2070</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
            AI DEAL CONNECTOR 2070
          </h1>
          <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
            {isAm
              ? 'ገዢዎችን ያግኙ · ሻጮችን ያገናኙ · የተረጋገጠ ኮሚሽን ያግኙ'
              : 'Find Buyers. Connect Sellers. Earn Verified Commissions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void adminPost('/api/deal-connector/scan', {})}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>{isAm ? 'አሁን አዛምድ' : 'Run 5-Agent Scan'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleFirestoreBridgeAndSync}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] hover:border-[#C59B38] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
            <span>Sync Firestore</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void adminPost('/api/deal-connector/test-simulation', {})}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] hover:border-[#C59B38] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#C59B38]" />
            <span>Run Test Simulation</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* 5 Separate Commission Figures + Real Discovery Counts */}
      {data && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <div className="text-xs text-[#6B756E] dark:text-[#98A89F]">Potential Commission</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
              {data.commissionSummary.potentialCommissionEtb.toLocaleString()} ETB
            </div>
            <div className="mt-1 text-[11px] font-mono tabular-nums text-[#6B756E]">
              ${(data.commissionSummary.potentialCommissionEtb / (rates.USD || 135)).toFixed(2)} USD · Unconfirmed
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <div className="text-xs text-[#6B756E] dark:text-[#98A89F]">Agreed Commission</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-[#0F291E] dark:text-[#E2BC5B]">
              {data.commissionSummary.agreedCommissionEtb.toLocaleString()} ETB
            </div>
            <div className="mt-1 text-[11px] text-[#6B756E]">Written terms confirmed</div>
          </div>
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <div className="text-xs text-[#6B756E] dark:text-[#98A89F]">Awaiting Payment</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">
              {data.commissionSummary.awaitingPaymentEtb.toLocaleString()} ETB
            </div>
            <div className="mt-1 text-[11px] text-[#6B756E]">Commission invoice due</div>
          </div>
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
            <div className="text-xs text-[#6B756E] dark:text-[#98A89F]">Verified Cash Received</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {data.commissionSummary.verifiedReceivedEtb.toLocaleString()} ETB
            </div>
            <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
              Gateway verified only ({data.commissionSummary.testSimulationsCount} test excluded)
            </div>
          </div>
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] col-span-2 md:col-span-1">
            <div className="text-xs text-[#6B756E] dark:text-[#98A89F]">Disputed / Cancelled</div>
            <div className="mt-1 text-lg font-mono font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {data.commissionSummary.disputedOrCancelledEtb.toLocaleString()} ETB
            </div>
            <div className="mt-1 text-[11px] text-[#6B756E]">
              {data.discoveryCounts.sellingRequirementsCount} Reqs · {data.discoveryCounts.potentialBuyersCount} Buyers · {data.discoveryCounts.pendingHumanApprovalsCount} Approvals
            </div>
          </div>
        </div>
      )}

      {/* Segmented Navigation Controls */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#17211C] rounded-xl w-fit">
        {(
          [
            ['priority', 'First-Commission #1'],
            ['pipeline', '10-Stage Pipeline'],
            ['matches', `Matches & Sources (${data?.discoveryCounts.sellingRequirementsCount ?? 0})`],
            ['comms', `Messages (${data?.discoveryCounts.pendingHumanApprovalsCount ?? 0})`],
            ['commissions', 'Commission Ledger'],
            ['agents', '5 Agents & 24/7 Ops'],
          ] as Array<[DcSubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === id
                ? 'bg-white dark:bg-[#0F291E] text-[#0F291E] dark:text-[#E2BC5B] shadow-xs'
                : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && (
        <div className="p-8 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-sm text-[#6B756E]">
          Loading AI Deal Connector workspace...
        </div>
      )}

      {/* TAB 1: FIRST-COMMISSION PRIORITY #1 & 8 QUESTIONS */}
      {!loading && data && tab === 'priority' && (
        <div className="space-y-6">
          {data.topPriorityBrief ? (
            <div className="p-6 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#24342C] pb-4">
                <div>
                  <div className="text-xs text-[#9E7823] dark:text-[#E2BC5B] font-semibold">
                    First-Commission Priority Mode · {data.topPriorityBrief.dealUid} · Stage: {data.topPriorityBrief.pipelineStage}
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                    {data.topPriorityBrief.whatIsBeingSold}
                  </h2>
                </div>
                <div className="text-sm font-mono tabular-nums font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  Compatibility {data.topPriorityBrief.matchScore}/100
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="text-xs text-[#6B756E]">1. Who is buying?</div>
                  <div className="mt-1 font-medium text-[#161A18] dark:text-[#FAF8F3]">{data.topPriorityBrief.whoIsBuying}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">2. Who is selling?</div>
                  <div className="mt-1 font-medium text-[#161A18] dark:text-[#FAF8F3]">{data.topPriorityBrief.whoIsSelling}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">3. What is being sold?</div>
                  <div className="mt-1 font-medium text-[#161A18] dark:text-[#FAF8F3]">{data.topPriorityBrief.whatIsBeingSold}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">4. Is it available?</div>
                  <div className="mt-1 font-medium text-emerald-700 dark:text-emerald-400">{data.topPriorityBrief.isAvailable}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">5. Asking / Target Price</div>
                  <div className="mt-1 font-mono tabular-nums font-semibold text-[#161A18] dark:text-[#FAF8F3]">
                    {data.topPriorityBrief.agreedPrice}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">6. Commission Structure</div>
                  <div className="mt-1 font-mono tabular-nums font-semibold text-[#9E7823] dark:text-[#E2BC5B]">
                    {data.topPriorityBrief.acceptedCommission}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">7. Who to contact next?</div>
                  <div className="mt-1 font-medium text-[#161A18] dark:text-[#FAF8F3]">{data.topPriorityBrief.whoToContactNext}</div>
                </div>
                <div>
                  <div className="text-xs text-[#6B756E]">8. Evidence needed to close</div>
                  <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">{data.topPriorityBrief.evidenceNeeded}</div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                  <strong>Recommended Next Action:</strong> {data.topPriorityBrief.nextAction}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDealUid(data.topPriorityBrief!.dealUid);
                      setTab('comms');
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] cursor-pointer"
                  >
                    Review & Approve Outreach
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDealUid(data.topPriorityBrief!.dealUid);
                      setTab('pipeline');
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                  >
                    Manage 10-Stage Pipeline
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-sm">
              No matched real deals yet. Run 5-Agent Scan to evaluate existing selling requirements against buyers.
            </div>
          )}

          {/* Commission Truth Notice */}
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] text-xs text-[#4D5550] dark:text-[#A9B4AD]">
            <strong>Accounting Integrity:</strong> {data.commissionSummary.truthNote}
          </div>
        </div>
      )}

      {/* TAB 2: 10-STAGE PIPELINE */}
      {!loading && data && tab === 'pipeline' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter deals by product, buyer, seller, or city..."
              className="w-full sm:w-80 px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
            />
            <div className="text-xs text-[#6B756E] font-mono tabular-nums">
              {filteredDeals.length} tracked deal record(s)
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="space-y-2">
              {filteredDeals.map((d) => (
                <button
                  key={d.deal_uid}
                  type="button"
                  onClick={() => setSelectedDealUid(d.deal_uid)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    activeDeal?.deal_uid === d.deal_uid
                      ? 'border-[#C59B38] bg-white dark:bg-[#131B17]'
                      : 'border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] hover:border-[#C59B38]/60'
                  }`}
                >
                  <div className="text-xs text-[#6B756E] flex items-center justify-between">
                    <span>
                      {d.is_test_deal === 1 ? '[TEST SIMULATION] · ' : ''}
                      {d.deal_uid}
                    </span>
                    <span className="font-mono tabular-nums">{d.match_score}/100</span>
                  </div>
                  <div className="mt-1 font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3] truncate">
                    {d.product_title}
                  </div>
                  <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    {d.buyer_name} ({d.buyer_city}) &rarr; {d.seller_name}
                  </div>
                  <div className="mt-2 text-xs font-mono font-semibold text-[#9E7823] dark:text-[#E2BC5B]">
                    {d.pipeline_stage} · {fmtMoney(d.proposed_commission_etb)}
                  </div>
                </button>
              ))}
            </div>

            {activeDeal && (
              <div className="lg:col-span-2 p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFEAE0] dark:border-[#24342C] pb-4">
                  <div>
                    <div className="text-xs text-[#6B756E]">
                      {activeDeal.is_test_deal === 1 ? '[TEST SIMULATION EXCLUDED FROM REAL REVENUE] · ' : ''}
                      {activeDeal.deal_uid} · Stage: {activeDeal.pipeline_stage}
                    </div>
                    <h3 className="text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-0.5">
                      {activeDeal.product_title}
                    </h3>
                    <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] mt-1">
                      Buyer: {activeDeal.buyer_name} ({activeDeal.buyer_city}, {activeDeal.buyer_contact}) · Seller: {activeDeal.seller_name} ({activeDeal.seller_city}, {activeDeal.seller_contact})
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums text-xs">
                    <div className="font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      Est. Tx: {fmtMoney(activeDeal.expected_tx_value_etb)}
                    </div>
                    <div className="text-[#9E7823] dark:text-[#E2BC5B]">
                      Commission ({activeDeal.commission_pct}%): {fmtMoney(activeDeal.agreed_commission_etb || activeDeal.proposed_commission_etb)}
                    </div>
                  </div>
                </div>

                {/* 10-Stage Visual Stepper */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {data.stages.map((st, idx) => {
                    const currentIdx = data.stages.indexOf(activeDeal.pipeline_stage);
                    const done = idx <= currentIdx;
                    return (
                      <div
                        key={st}
                        className={`p-2 rounded-lg border text-[11px] font-medium ${
                          done
                            ? 'border-[#0F291E] bg-[#0F291E]/5 dark:bg-[#C59B38]/15 dark:border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B]'
                            : 'border-[#E6E0D3] dark:border-[#24342C] text-[#78827C]'
                        }`}
                      >
                        <div className="font-mono text-[10px]">{String(idx + 1).padStart(2, '0')}</div>
                        <div className="truncate" title={st}>{st}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Admin Manual Stage Override / Progression */}
                <div className="p-4 rounded-xl border border-[#EFEAE0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] space-y-3">
                  <div className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    Advance or Manually Correct Stage (Admin Audited)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={stageTarget}
                      onChange={(e) => setStageTarget(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                    >
                      {data.stages.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={stageEvidence}
                      onChange={(e) => setStageEvidence(e.target.value)}
                      placeholder="Required evidence / confirmation note..."
                      className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                    />
                    {stageTarget === 'PAYMENT VERIFIED' && (
                      <>
                        <input
                          type="text"
                          value={payGateway}
                          onChange={(e) => setPayGateway(e.target.value)}
                          placeholder="Gateway (Telebirr, Chapa, CBE)"
                          className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                        />
                        <input
                          type="text"
                          value={payRef}
                          onChange={(e) => setPayRef(e.target.value)}
                          placeholder="Payment Reference (>= 5 chars)"
                          className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                        />
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy || stageEvidence.trim().length < 3}
                    onClick={async () => {
                      const ok = await adminPost(`/api/deal-connector/deals/${activeDeal.deal_uid}/stage`, {
                        targetStage: stageTarget,
                        evidence: stageEvidence,
                        paymentGateway: payGateway,
                        paymentReference: payRef,
                      });
                      if (ok) {
                        setStageEvidence('');
                        setPayRef('');
                        onNotify(`Stage updated to ${stageTarget}.`);
                      }
                    }}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] disabled:opacity-40 cursor-pointer"
                  >
                    Save Stage Update
                  </button>
                </div>

                {/* Alternative Suppliers & Duplicate/Outlier Notes */}
                {(() => {
                  let alts: Array<{ title: string; sellerName: string; city: string; unitPriceEtb: number; matchScore: number }> = [];
                  try {
                    alts = JSON.parse(activeDeal.alternative_suppliers_json || '[]');
                  } catch {
                    alts = [];
                  }
                  if (alts.length === 0 && !activeDeal.outlier_or_duplicate_flag) return null;
                  return (
                    <div className="space-y-2 text-xs">
                      {activeDeal.outlier_or_duplicate_flag && (
                        <div className="text-amber-700 dark:text-amber-400">
                          <strong>Matchmaker Flag:</strong> {activeDeal.outlier_or_duplicate_flag}
                        </div>
                      )}
                      {alts.length > 0 && (
                        <div>
                          <div className="font-semibold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                            Alternative Suppliers Evaluated:
                          </div>
                          <ul className="space-y-1 text-[#4D5550] dark:text-[#A9B4AD]">
                            {alts.map((a, i) => (
                              <li key={i} className="font-mono tabular-nums">
                                {a.title} · {a.sellerName} ({a.city}) · {a.unitPriceEtb.toLocaleString()} ETB · Score {a.matchScore}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Stage Audit History */}
                {(() => {
                  let hist: Array<{ stage: string; timestamp: string; actor: string; evidence: string; nextAction: string }> = [];
                  try {
                    hist = JSON.parse(activeDeal.stage_history_json || '[]');
                  } catch {
                    hist = [];
                  }
                  return (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                        Audit Timeline
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto text-xs">
                        {[...hist].reverse().map((h, i) => (
                          <div key={i} className="py-1.5 border-b border-[#EFEAE0] dark:border-[#24342C]">
                            <div className="font-mono text-[11px] text-[#6B756E]">
                              {h.stage} · {new Date(h.timestamp).toLocaleString()} · {h.actor}
                            </div>
                            <div className="text-[#161A18] dark:text-[#FAF8F3]">{h.evidence}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SELLING REQUIREMENTS & BUYERS */}
      {!loading && data && tab === 'matches' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Identified Selling Requirements ({data.sellingRequirements.length})
            </h2>
            <div className="space-y-2">
              {data.sellingRequirements.map((r) => (
                <div key={r.req_uid} className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
                  <div className="text-xs text-[#6B756E] flex items-center justify-between">
                    <span>{r.req_uid} · {r.source_table} · {r.city}</span>
                    <span className="font-mono tabular-nums">{r.commission_pct}% ({r.commission_model})</span>
                  </div>
                  <div className="mt-1 font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">{r.title_en}</div>
                  <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    Seller: {r.seller_name} · Contact: {r.seller_contact || 'Platform'} · Ask: <span className="font-mono tabular-nums">{r.asking_price_etb.toLocaleString()} ETB</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Register New Selling Requirement */}
            <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] space-y-3">
              <div className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                Register Additional Selling Requirement (Admin)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  value={reqSeller}
                  onChange={(e) => setReqSeller(e.target.value)}
                  placeholder="Seller / Company Name"
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                />
                <input
                  value={reqTitle}
                  onChange={(e) => setReqTitle(e.target.value)}
                  placeholder="Product or Service to Sell"
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                />
                <input
                  type="number"
                  value={reqPrice}
                  onChange={(e) => setReqPrice(e.target.value)}
                  placeholder="Asking Price (ETB)"
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                />
                <input
                  value={reqCity}
                  onChange={(e) => setReqCity(e.target.value)}
                  placeholder="City (e.g., Addis Ababa)"
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                />
                <select
                  value={reqCommModel}
                  onChange={(e) => setReqCommModel(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                >
                  <option value="seller_pct">Seller Percentage Commission (%)</option>
                  <option value="fixed_referral">Fixed Referral Fee</option>
                  <option value="lead_fee">Lead Fee</option>
                  <option value="featured_listing">Featured Listing Fee</option>
                  <option value="sourcing_fee">Agreed Sourcing Fee</option>
                </select>
                <input
                  type="number"
                  value={reqCommPct}
                  onChange={(e) => setReqCommPct(e.target.value)}
                  placeholder="Commission %"
                  className="px-3 py-2 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                />
              </div>
              <button
                type="button"
                disabled={busy || !reqSeller.trim() || !reqTitle.trim()}
                onClick={async () => {
                  const res = await adminPost('/api/deal-connector/requirements', {
                    sellerName: reqSeller,
                    titleEn: reqTitle,
                    askingPriceEtb: Number(reqPrice) || 0,
                    city: reqCity,
                    commissionModel: reqCommModel,
                    commissionPct: Number(reqCommPct) || 4,
                  });
                  if (res) {
                    setReqSeller('');
                    setReqTitle('');
                    setReqPrice('');
                    onNotify('Selling requirement added and matched.');
                  }
                }}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] disabled:opacity-40 cursor-pointer"
              >
                Save & Match Requirement
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Identified Potential Buyers ({data.potentialBuyers.length})
            </h2>
            {data.potentialBuyers.map((b) => (
              <div key={b.buyer_uid} className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
                <div className="text-xs text-[#6B756E]">
                  {b.source_ref} · {b.buyer_city} · Consent={b.consent_granted === 1 ? 'Verified' : 'Pending'}
                </div>
                <div className="mt-1 font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                  {b.wanted_product} (Qty {b.quantity})
                </div>
                <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                  Buyer: {b.buyer_name} · Contact: {b.buyer_contact} · Budget: <span className="font-mono tabular-nums">{fmtMoney(b.budget_etb)}</span>
                </div>
                {b.notes && <div className="mt-1 text-xs text-[#6B756E]">{b.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: COMMUNICATION & NEGOTIATION CENTER */}
      {!loading && data && tab === 'comms' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] text-xs text-[#4D5550] dark:text-[#A9B4AD] flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Channel Readiness:</strong> SMTP Email: {data.communicationCapabilities.smtpEmailConfigured ? 'Configured' : 'Not configured (Copy Ready)'} · WhatsApp Cloud API: {data.communicationCapabilities.whatsappApiConfigured ? 'Configured' : 'Manual wa.me link only'} · SMS: {data.communicationCapabilities.smsGatewayConfigured ? 'Configured' : 'Not configured'}
            </span>
            <span>Mandatory Human Approval before external outreach</span>
          </div>

          <div className="space-y-3">
            {data.messages.map((m) => (
              <div key={m.msg_uid} className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#6B756E]">
                    {m.msg_uid} · Deal {m.deal_uid} · To: {m.recipient_role.toUpperCase()} · Status: {m.approval_status}
                  </span>
                  <span className="text-[#4D5550] dark:text-[#A9B4AD]">{m.provider_status}</span>
                </div>
                <div className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{m.subject}</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <pre className="whitespace-pre-wrap font-sans p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#EFEAE0] dark:border-[#24342C]">
                    {m.body_en}
                  </pre>
                  <pre className="whitespace-pre-wrap font-sans p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#EFEAE0] dark:border-[#24342C]">
                    {m.body_am || 'Amharic draft synchronized with English message.'}
                  </pre>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {m.approval_status === 'pending_human_approval' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void adminPost(`/api/deal-connector/messages/${m.msg_uid}/approve`, { decision: 'approve', channel: 'copy_ready' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve Outreach</span>
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void adminPost(`/api/deal-connector/messages/${m.msg_uid}/approve`, { decision: 'decline' })}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-300 text-rose-700 cursor-pointer"
                      >
                        Decline
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopy(m.body_en, 'English message')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    <span>Copy English</span>
                  </button>
                  {m.body_am && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(m.body_am, 'Amharic message')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                      <span>Copy Amharic</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: COMMISSION ENGINE & LEDGER */}
      {!loading && data && tab === 'commissions' && (
        <div className="overflow-x-auto rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#EFEAE0] dark:border-[#24342C] text-[#6B756E]">
              <tr>
                <th className="py-3 px-4">Deal</th>
                <th className="py-3 px-4">Model</th>
                <th className="py-3 px-4">Stage</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Tx Value</th>
                <th className="py-3 px-4 text-right">Commission</th>
                <th className="py-3 px-4">Gateway Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] dark:divide-[#24342C]">
              {data.deals.map((d) => (
                <tr key={d.deal_uid} className="hover:bg-[#FAF8F3] dark:hover:bg-[#19231E]">
                  <td className="py-3 px-4 font-medium text-[#0F291E] dark:text-[#FAF8F3]">
                    {d.is_test_deal === 1 ? '[TEST SIMULATION] ' : ''}
                    {d.product_title}
                  </td>
                  <td className="py-3 px-4">{d.commission_model} ({d.commission_pct}%)</td>
                  <td className="py-3 px-4">{d.pipeline_stage}</td>
                  <td className="py-3 px-4">{d.commission_status}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{d.expected_tx_value_etb.toLocaleString()} ETB</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                    {(d.verified_commission_etb || d.agreed_commission_etb || d.proposed_commission_etb).toLocaleString()} ETB
                  </td>
                  <td className="py-3 px-4 font-mono">{d.payment_reference || 'Pending verification'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 6: 5 AGENTS & 24/7 WORKER CONTROL */}
      {!loading && data && tab === 'agents' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <strong>24/7 Deal Connector Worker:</strong> {data.workerControl.status.toUpperCase()} · Last cycle: {data.workerControl.lastCycleAt || 'Startup'} · Host mode: {data.workerControl.opsMode}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void adminPost('/api/deal-connector/worker/control', {
                    status: data.workerControl.status === 'active' ? 'paused' : 'active',
                  })
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
              >
                {data.workerControl.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{data.workerControl.status === 'active' ? 'Pause Worker' : 'Resume Worker'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.agents.map((ag) => (
              <div key={ag.agent_key} className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">{ag.display_name}</div>
                  <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">{ag.status}</span>
                </div>
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">{ag.role_description}</p>
                <div className="text-xs font-mono tabular-nums text-[#6B756E]">
                  Runs today: {ag.runs_today} · Errors: {ag.errors_today}
                </div>
                <div className="text-xs text-[#0F291E] dark:text-[#E2BC5B]">{ag.last_summary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
