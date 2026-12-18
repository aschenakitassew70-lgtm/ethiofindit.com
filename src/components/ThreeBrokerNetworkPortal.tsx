import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  Bot,
  Check,
  ClipboardCopy,
  CloudUpload,
  FlaskConical,
  Globe2,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { syncThreeBrokerSnapshotToFirestore } from '../services/firestoreThreeBrokers';

interface ThreeBrokerNetworkPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  onBackToMarketplace: () => void;
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

interface ThreeBrokerOverview {
  ok: boolean;
  generatedAt: string;
  stages: string[];
  fx: {
    base: string;
    usdToEtb: number;
    eurToEtb: number;
    source: string;
    timestamp: string;
  };
  controls: {
    emergencyStop: boolean;
    scheduleIntervalMin: number;
    dailyAiBudgetUsd: number;
    autoOutreachAllowed: boolean;
    lastCycleAt: string | null;
    lastCycleTrigger: string;
  };
  panelMetrics: {
    scout: {
      sourcesSearched: number;
      totalOpportunities: number;
      suppliersIdentified: number;
      verifiedOpportunities: number;
      awaitingMatching: number;
    };
    hunter: {
      buyerRequirementsDiscovered: number;
      qualifiedBusinessCustomers: number;
      demandOpportunities: number;
      supplyDemandMatches: number;
      customerResponses: number;
    };
    broker: {
      dealsInProgress: number;
      messagesAwaitingApproval: number;
      supplierAgreements: number;
      buyerIntroductions: number;
      negotiations: number;
      completedTransactions: number;
      potentialCommissionEtb: number;
      commissionDueEtb: number;
      verifiedReceivedEtb: number;
      testSimulationsCount: number;
      truthNote: string;
    };
  };
  regionCounts: Record<string, { opportunities: number; buyers: number; deals: number }>;
  agents: Array<{
    agent_key: 'global_scout' | 'customer_hunter' | 'deal_broker';
    identity_name: string;
    mission: string;
    status: 'active' | 'paused';
    runs_total: number;
    items_processed: number;
    errors_total: number;
    daily_run_cap: number;
    last_run_at: string | null;
    last_summary: string;
  }>;
  sources: Array<{
    source_uid: string;
    name: string;
    source_type: string;
    base_url: string;
    country_scope: string;
    rate_limit_per_hour: number;
    reliability_score: number;
    last_checked_at: string | null;
    last_status: string;
    last_error: string;
  }>;
  opportunities: Array<{
    opp_uid: string;
    title: string;
    category_group: string;
    subcategory: string;
    source_name: string;
    source_url: string;
    country: string;
    market_region: string;
    supplier_name: string;
    available_quantity: string;
    price_etb: number;
    verification_status: string;
    opportunity_score: number;
    status: string;
    owner_agent: string;
    is_existing_priority: number;
  }>;
  requirements: Array<{
    req_uid: string;
    organization_name: string;
    country: string;
    market_region: string;
    required_item: string;
    specs_and_quantity: string;
    quantity_num: number;
    budget_etb: number;
    delivery_location: string;
    source_name: string;
    demand_evidence: string;
    confidence_score: number;
    consent_granted: number;
    owner_agent: string;
    matched_opp_uid: string;
  }>;
  deals: Array<{
    deal_uid: string;
    attribution_id: string;
    title: string;
    country_corridor: string;
    market_region: string;
    supplier_name: string;
    supplier_contact: string;
    buyer_organization: string;
    buyer_contact: string;
    priority_score: number;
    close_probability: number;
    est_days_to_close: number;
    transaction_value_etb: number;
    commission_type: string;
    agreed_fee_pct: number;
    agreed_fee_etb: number;
    payer: string;
    commission_due_etb: number;
    verified_received_etb: number;
    dispute_status: string;
    current_stage: string;
    next_action: string;
    is_test_transaction: number;
  }>;
  messages: Array<{
    msg_uid: string;
    deal_uid: string;
    recipient_role: 'supplier' | 'buyer';
    subject: string;
    body_en: string;
    body_am: string;
    approval_status: string;
    delivery_status: string;
  }>;
  jobs: Array<{
    job_uid: string;
    agent_key: string;
    job_type: string;
    status: string;
    attempts: number;
    last_error: string;
    updated_at: string;
  }>;
  logs: Array<{
    log_uid: string;
    agent_key: string;
    action_type: string;
    summary: string;
    status: string;
    error_detail: string;
    created_at: string;
  }>;
}

type BrokerViewTab = 'overview' | 'deals' | 'approvals' | 'sources_jobs';

export function ThreeBrokerNetworkPortal({
  language,
  currency,
  user,
  authToken,
  onBackToMarketplace,
  onOpenAuth,
  onNotify,
}: ThreeBrokerNetworkPortalProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState<BrokerViewTab>('overview');
  const [data, setData] = useState<ThreeBrokerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const [activeDealUid, setActiveDealUid] = useState('');
  const [targetStage, setTargetStage] = useState('SUPPLIER_CONTACTED');
  const [stageEvidence, setStageEvidence] = useState('');
  const [payRef, setPayRef] = useState('');

  const loadData = useCallback(async () => {
    try {
      setError('');
      const res = await fetch('/api/three-brokers/overview', {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const json = (await res.json()) as ThreeBrokerOverview & { error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || 'Failed to load Three-Broker overview');
      setData(json);
      if (!activeDealUid && json.deals.length > 0) setActiveDealUid(json.deals[0].deal_uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Three-Broker Network state');
    } finally {
      setLoading(false);
    }
  }, [authToken, activeDealUid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const adminAction = async (url: string, body: Record<string, unknown>) => {
    if (!isAdmin) {
      onOpenAuth();
      onNotify(isAm ? 'የአስተዳዳሪ መግቢያ ያስፈልጋል።' : 'Sign in as Admin to execute brokerage actions.');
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
      if (!res.ok || json.ok === false) throw new Error(json.error || 'Request failed');
      if (json.overview) setData(json.overview);
      else await loadData();
      return json;
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Operation failed');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const fmtEtbUsd = (etb: number) => {
    const fx = data?.fx.usdToEtb || 135;
    const val = Number(etb) || 0;
    const usd = (val / fx).toFixed(2);
    return currency === 'USD'
      ? `$${usd} USD · ${val.toLocaleString()} ETB`
      : `${val.toLocaleString()} ETB · $${usd} USD`;
  };

  const regions = ['Ethiopia', 'East Africa', 'MENA', 'Europe', 'Asia', 'Americas'];
  const matchesFilter = (region: string, text: string) => {
    const regOk = regionFilter === 'ALL' || region === regionFilter;
    const q = searchTerm.trim().toLowerCase();
    const txtOk = !q || text.toLowerCase().includes(q);
    return regOk && txtOk;
  };

  const filteredOpps = (data?.opportunities || []).filter((o) =>
    matchesFilter(o.market_region, `${o.title} ${o.supplier_name} ${o.country} ${o.subcategory}`)
  );
  const filteredReqs = (data?.requirements || []).filter((r) =>
    matchesFilter(r.market_region, `${r.required_item} ${r.organization_name} ${r.delivery_location}`)
  );
  const filteredDeals = (data?.deals || []).filter((d) =>
    matchesFilter(d.market_region, `${d.title} ${d.supplier_name} ${d.buyer_organization}`)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Bar */}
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
            <span>Global Three-Broker Network 2070</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
            GLOBAL AI BROKERS
          </h1>
          <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
            {isAm
              ? 'ስካውት አቅርቦትን ያገኛል · ሃንተር ገዢን ያገኛል · ደላላው ግብይቱን ይፈጽማል'
              : 'Global Scout finds supply · Customer Hunter finds buyers · Deal Broker closes verified commissions.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void adminAction('/api/three-brokers/cycle/run', { includeExternalPublicFetch: true })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] hover:opacity-90 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            <span>Run 3-Broker Cycle</span>
          </button>
          <button
            type="button"
            disabled={busy || !data}
            onClick={async () => {
              if (!data) return;
              const res = await syncThreeBrokerSnapshotToFirestore({
                opportunities: data.opportunities,
                requirements: data.requirements,
                deals: data.deals,
                agents: data.agents,
              });
              onNotify(res.skippedReason || `Synced ${res.synced} Three-Broker documents to Firestore.`);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
            <span>Sync Firestore</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void adminAction('/api/three-brokers/test-workflow', {})}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#C59B38]" />
            <span>Test Workflow + Recovery</span>
          </button>
          <button
            type="button"
            disabled={busy || !data}
            onClick={() =>
              void adminAction('/api/three-brokers/agent/control', {
                emergencyStop: !(data?.controls.emergencyStop ?? false),
              })
            }
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap shrink-0 cursor-pointer ${
              data?.controls.emergencyStop
                ? 'bg-rose-700 text-white border-rose-700'
                : 'border-rose-300 text-rose-700 dark:text-rose-300 bg-white dark:bg-[#131B17]'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>{data?.controls.emergencyStop ? 'Resume From Stop' : 'Emergency Stop'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* Bidirectional Workflow & FX Bar */}
      {data && (
        <div className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
          <div>
            <strong>Bidirectional Pipeline:</strong> Global Scout &harr; Customer Hunter &rarr; Deal Broker &rarr; Human Approval &rarr; Verified FINDIT Revenue
          </div>
          <div className="font-mono tabular-nums">
            FX Rate: 1 USD = {data.fx.usdToEtb} ETB · Schedule: {data.controls.scheduleIntervalMin}m · Cap: ${data.controls.dailyAiBudgetUsd}/day
          </div>
        </div>
      )}

      {/* THREE LARGE INDEPENDENT AGENT PANELS */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* PANEL ONE: GLOBAL SCOUT */}
          <div className="p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-3">
              <div>
                <div className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Panel One · Agent One</div>
                <h2 className="text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">GLOBAL SCOUT</h2>
              </div>
              {(() => {
                const ag = data.agents.find((a) => a.agent_key === 'global_scout');
                return (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void adminAction('/api/three-brokers/agent/control', {
                        agentKey: 'global_scout',
                        status: ag?.status === 'paused' ? 'active' : 'paused',
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                  >
                    {ag?.status === 'paused' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    <span>{ag?.status === 'paused' ? 'Paused' : 'Active'}</span>
                  </button>
                );
              })()}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#6B756E]">Sources Searched</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.scout.sourcesSearched}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Opportunities Found</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.scout.totalOpportunities}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Suppliers Identified</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.scout.suppliersIdentified}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Verified / Awaiting Match</div>
                <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {data.panelMetrics.scout.verifiedOpportunities} / {data.panelMetrics.scout.awaitingMatching}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#4D5550] dark:text-[#A9B4AD] border-t border-[#EFEAE0] dark:border-[#24342C] pt-3">
              {data.agents.find((a) => a.agent_key === 'global_scout')?.last_summary}
            </div>
          </div>

          {/* PANEL TWO: CUSTOMER HUNTER */}
          <div className="p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-3">
              <div>
                <div className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Panel Two · Agent Two</div>
                <h2 className="text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">CUSTOMER HUNTER</h2>
              </div>
              {(() => {
                const ag = data.agents.find((a) => a.agent_key === 'customer_hunter');
                return (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void adminAction('/api/three-brokers/agent/control', {
                        agentKey: 'customer_hunter',
                        status: ag?.status === 'paused' ? 'active' : 'paused',
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                  >
                    {ag?.status === 'paused' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    <span>{ag?.status === 'paused' ? 'Paused' : 'Active'}</span>
                  </button>
                );
              })()}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#6B756E]">Buyer Requirements</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.hunter.buyerRequirementsDiscovered}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Qualified Customers</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.hunter.qualifiedBusinessCustomers}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Supply-Demand Matches</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  {data.panelMetrics.hunter.supplyDemandMatches}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Customer Responses</div>
                <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {data.panelMetrics.hunter.customerResponses}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#4D5550] dark:text-[#A9B4AD] border-t border-[#EFEAE0] dark:border-[#24342C] pt-3">
              {data.agents.find((a) => a.agent_key === 'customer_hunter')?.last_summary}
            </div>
          </div>

          {/* PANEL THREE: GLOBAL DEAL BROKER */}
          <div className="p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-3">
              <div>
                <div className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Panel Three · Agent Three</div>
                <h2 className="text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">GLOBAL DEAL BROKER</h2>
              </div>
              {(() => {
                const ag = data.agents.find((a) => a.agent_key === 'deal_broker');
                return (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void adminAction('/api/three-brokers/agent/control', {
                        agentKey: 'deal_broker',
                        status: ag?.status === 'paused' ? 'active' : 'paused',
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                  >
                    {ag?.status === 'paused' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    <span>{ag?.status === 'paused' ? 'Paused' : 'Active'}</span>
                  </button>
                );
              })()}
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="text-[#6B756E]">Deals / Pending Approvals</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.broker.dealsInProgress} / {data.panelMetrics.broker.messagesAwaitingApproval}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Agreements / Intros</div>
                <div className="font-mono tabular-nums text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {data.panelMetrics.broker.supplierAgreements} / {data.panelMetrics.broker.buyerIntroductions}
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Commission Due</div>
                <div className="font-mono tabular-nums text-lg font-bold text-amber-700 dark:text-amber-400">
                  {data.panelMetrics.broker.commissionDueEtb.toLocaleString()} ETB
                </div>
              </div>
              <div>
                <div className="text-[#6B756E]">Verified Commission Cash</div>
                <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {data.panelMetrics.broker.verifiedReceivedEtb.toLocaleString()} ETB
                </div>
              </div>
            </div>
            <div className="text-xs text-[#4D5550] dark:text-[#A9B4AD] border-t border-[#EFEAE0] dark:border-[#24342C] pt-3">
              Potential pipeline: {fmtEtbUsd(data.panelMetrics.broker.potentialCommissionEtb)} · {data.panelMetrics.broker.testSimulationsCount} test excluded
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs + Global Region Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#17211C] rounded-xl w-fit">
          {(
            [
              ['overview', 'Priority & Global Map'],
              ['deals', `Brokerage Deals (${filteredDeals.length})`],
              ['approvals', `Human Approvals (${data?.panelMetrics.broker.messagesAwaitingApproval ?? 0})`],
              ['sources_jobs', 'Sources, Queue & Audit Logs'],
            ] as Array<[BrokerViewTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === id
                  ? 'bg-white dark:bg-[#0F291E] text-[#0F291E] dark:text-[#E2BC5B]'
                  : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search opportunities, suppliers, buyers..."
            className="px-3 py-1.5 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] w-64"
          />
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
          >
            <option value="ALL">All Regions</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div className="text-sm text-[#6B756E] p-6">Loading Global Three-Broker Network...</div>}

      {/* SUBTAB 1: GLOBAL OPPORTUNITY CORRIDOR MAP & PRIORITY DISCOVERIES */}
      {!loading && data && tab === 'overview' && (
        <div className="space-y-6">
          {/* Interactive Corridor Coverage Map */}
          <div className="p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                <Globe2 className="w-4 h-4 text-[#C59B38]" />
                <span>Global Opportunity & Demand Corridor Coverage (Click Region to Filter)</span>
              </div>
              {regionFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setRegionFilter('ALL')}
                  className="text-xs underline text-[#9E7823] cursor-pointer"
                >
                  Show All Regions
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {regions.map((reg) => {
                const counts = data.regionCounts[reg] || { opportunities: 0, buyers: 0, deals: 0 };
                const active = regionFilter === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setRegionFilter(active ? 'ALL' : reg)}
                    className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#C59B38] bg-[#C59B38]/10'
                        : 'border-[#EFEAE0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0F1713] hover:border-[#C59B38]/60'
                    }`}
                  >
                    <div className="font-semibold text-xs text-[#0F291E] dark:text-[#FAF8F3]">{reg}</div>
                    <div className="mt-1 font-mono tabular-nums text-[11px] text-[#4D5550] dark:text-[#A9B4AD]">
                      {counts.opportunities} Supply · {counts.buyers} Buyers · {counts.deals} Deals
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority Supply & Buyer Requirements Split */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Agent One Discovered Supply ({filteredOpps.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredOpps.map((o) => (
                  <div key={o.opp_uid} className="p-3.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
                    <div className="text-[11px] text-[#6B756E] flex items-center justify-between">
                      <span>
                        {o.is_existing_priority === 1 ? 'Priority Existing · ' : ''}
                        {o.category_group} · {o.country}
                      </span>
                      <span className="font-mono tabular-nums">Score {o.opportunity_score} · {o.verification_status}</span>
                    </div>
                    <div className="mt-1 font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">{o.title}</div>
                    <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                      Supplier: {o.supplier_name} · Price: <span className="font-mono tabular-nums">{fmtEtbUsd(o.price_etb)}</span> · {o.available_quantity}
                    </div>
                    <div className="mt-1 text-[11px] text-[#6B756E] truncate">Source: {o.source_name} ({o.source_url})</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Agent Two Customer Requirements ({filteredReqs.length})
              </h3>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredReqs.map((r) => (
                  <div key={r.req_uid} className="p-3.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]">
                    <div className="text-[11px] text-[#6B756E] flex items-center justify-between">
                      <span>{r.req_uid} · {r.delivery_location}</span>
                      <span className="font-mono tabular-nums">Confidence {r.confidence_score}/100</span>
                    </div>
                    <div className="mt-1 font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                      {r.required_item} ({r.organization_name})
                    </div>
                    <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                      Budget: <span className="font-mono tabular-nums">{fmtEtbUsd(r.budget_etb)}</span> · {r.specs_and_quantity}
                    </div>
                    <div className="mt-1 text-[11px] text-[#6B756E]">Evidence: {r.demand_evidence}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: DEAL BROKER PIPELINE & COMMISSION ENGINE */}
      {!loading && data && tab === 'deals' && (
        <div className="space-y-4">
          {filteredDeals.map((d) => (
            <div key={d.deal_uid} className="p-5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#6B756E] font-mono">
                    {d.is_test_transaction === 1 ? '[TEST TRANSACTION EXCLUDED FROM EARNINGS] · ' : ''}
                    {d.deal_uid} · Attribution {d.attribution_id} · {d.current_stage}
                  </div>
                  <h3 className="mt-1 text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">{d.title}</h3>
                  <div className="mt-1 text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    Supplier: {d.supplier_name} ({d.supplier_contact}) &rarr; Buyer: {d.buyer_organization} ({d.buyer_contact})
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums text-xs">
                  <div>Tx Value: {fmtEtbUsd(d.transaction_value_etb)}</div>
                  <div className="font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                    Commission ({d.agreed_fee_pct}%): {fmtEtbUsd(d.agreed_fee_etb)}
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-400">
                    Verified Paid: {d.verified_received_etb.toLocaleString()} ETB · Dispute: {d.dispute_status}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#EFEAE0] dark:border-[#24342C] flex flex-wrap items-center gap-2">
                <select
                  value={activeDealUid === d.deal_uid ? targetStage : d.current_stage}
                  onChange={(e) => {
                    setActiveDealUid(d.deal_uid);
                    setTargetStage(e.target.value);
                  }}
                  className="px-2.5 py-1.5 text-xs rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17]"
                >
                  {data.stages.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <input
                  value={activeDealUid === d.deal_uid ? stageEvidence : ''}
                  onChange={(e) => {
                    setActiveDealUid(d.deal_uid);
                    setStageEvidence(e.target.value);
                  }}
                  placeholder="Enter agreement / transaction evidence..."
                  className="px-2.5 py-1.5 text-xs rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] flex-1 min-w-[200px]"
                />
                {activeDealUid === d.deal_uid && targetStage === 'PAYMENT_VERIFIED' && (
                  <input
                    value={payRef}
                    onChange={(e) => setPayRef(e.target.value)}
                    placeholder="Payment ref (>=5 chars)"
                    className="px-2.5 py-1.5 text-xs rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] w-44"
                  />
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const st = activeDealUid === d.deal_uid ? targetStage : d.current_stage;
                    const ev = activeDealUid === d.deal_uid ? stageEvidence : 'Admin manual advance';
                    const ok = await adminAction(`/api/three-brokers/deals/${d.deal_uid}/stage`, {
                      targetStage: st,
                      evidence: ev,
                      paymentEvidence: payRef,
                      paymentGateway: 'Telebirr',
                    });
                    if (ok) {
                      setStageEvidence('');
                      setPayRef('');
                      onNotify(`Updated ${d.deal_uid} to ${st}.`);
                    }
                  }}
                  className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] cursor-pointer"
                >
                  Apply Stage
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUBTAB 3: HUMAN APPROVAL QUEUE */}
      {!loading && data && tab === 'approvals' && (
        <div className="space-y-3">
          {data.messages.map((m) => (
            <div key={m.msg_uid} className="p-4 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] space-y-2">
              <div className="text-xs font-mono text-[#6B756E] flex items-center justify-between">
                <span>{m.msg_uid} · Deal {m.deal_uid} · To: {m.recipient_role.toUpperCase()}</span>
                <span>{m.approval_status} · {m.delivery_status}</span>
              </div>
              <div className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{m.subject}</div>
              <pre className="whitespace-pre-wrap font-sans text-xs p-3 rounded-lg bg-[#FAF8F3] dark:bg-[#0F1713] border border-[#EFEAE0] dark:border-[#24342C]">
                {m.body_en}
              </pre>
              <div className="flex items-center gap-2">
                {m.approval_status === 'pending_human_approval' && (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void adminAction(`/api/three-brokers/messages/${m.msg_uid}/decide`, { decision: 'approve' })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-emerald-700 text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Outreach</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void adminAction(`/api/three-brokers/messages/${m.msg_uid}/decide`, { decision: 'decline' })}
                      className="px-3 py-1.5 text-xs font-semibold rounded border border-rose-300 text-rose-700 cursor-pointer"
                    >
                      Decline
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(m.body_en);
                      onNotify('Copied message draft.');
                    } catch {
                      onNotify('Copy blocked.');
                    }
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs rounded border border-[#DDD5C4] dark:border-[#24342C] cursor-pointer"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  <span>Copy Draft</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUBTAB 4: SOURCES, DURABLE QUEUE & AUDIT LOGS */}
      {!loading && data && tab === 'sources_jobs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Authorized Source Registry ({data.sources.length})
            </h3>
            {data.sources.map((s) => (
              <div key={s.source_uid} className="p-3.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-xs space-y-1">
                <div className="flex justify-between font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                  <span>{s.name}</span>
                  <span className="font-mono">Reliability {s.reliability_score}%</span>
                </div>
                <div className="text-[#6B756E]">{s.country_scope} · Rate Limit: {s.rate_limit_per_hour}/hr · Status: {s.last_status}</div>
                {s.last_error && <div className="text-rose-600">{s.last_error}</div>}
              </div>
            ))}

            <h3 className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] pt-2">
              Durable Job Queue ({data.jobs.length})
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {data.jobs.map((j) => (
                <div key={j.job_uid} className="p-3 rounded-lg border border-[#EFEAE0] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-xs font-mono">
                  <div>{j.job_uid} · {j.agent_key} · {j.job_type} · <strong>{j.status}</strong> (attempts {j.attempts})</div>
                  {j.last_error && <div className="text-rose-600 mt-0.5">{j.last_error}</div>}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Live Brokerage Activity & Audit Timeline ({data.logs.length})
            </h3>
            <div className="space-y-2 max-h-[540px] overflow-y-auto">
              {data.logs.map((l) => (
                <div key={l.log_uid} className="p-3 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-xs">
                  <div className="font-mono text-[11px] text-[#6B756E]">
                    {l.agent_key} · {l.action_type} · {l.status} · {new Date(l.created_at).toLocaleString()}
                  </div>
                  <div className="mt-1 text-[#0F291E] dark:text-[#FAF8F3]">{l.summary}</div>
                  {l.error_detail && <div className="mt-1 text-rose-600">{l.error_detail}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
