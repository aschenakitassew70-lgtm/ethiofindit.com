import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  Globe2,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface ArchitectureControlPanelProps {
  authToken: string | null;
  onNotify: (msg: string) => void;
  onRefreshParent?: () => void;
}

interface ModularEngine {
  index: number;
  id: string;
  name: string;
  moduleFiles: string[];
  serviceBoundary: string;
  status: 'operational' | 'partial_env_dependent';
  dependencies: Array<{ name: string; configured: boolean; note: string }>;
  liveMetricLabel: string;
}

interface GovernanceRecord {
  request_id: string;
  action_category: 'A' | 'B' | 'C';
  protected_domain: string;
  action_title: string;
  requested_by_user_id: number | null;
  requested_by_agent: string;
  status: string;
  approved_by_user_id: number | null;
  executed_by_user_id: number | null;
  approver_notes: string;
  requested_at: string;
}

interface KnowledgeEntry {
  entry_id: string;
  knowledge_type: string;
  title: string;
  content: string;
  verification_status: 'unverified_ai_output' | 'human_reviewed' | 'verified_outcome' | 'deprecated';
  access_scope: string;
  geo_phase: string;
  created_by: string;
  created_at: string;
}

interface WorkflowRun {
  workflow_id: string;
  request_title: string;
  geo_phase: string;
  current_stage: string;
  research_finding_id: string;
  snapshot_id: string;
  opportunity_id: string;
  governance_request_id: string;
  status: 'in_progress' | 'awaiting_human_review' | 'completed' | 'rejected';
  execution_log: Array<{ stage: string; timestamp: string; actor: string; summary: string }>;
  created_at: string;
}

interface ExpansionPolicy {
  regionCode: string;
  phase: string;
  regionName: string;
  primaryHubs: string[];
  defaultCurrency: string;
  supportedCurrencies: string[];
  languages: string[];
  fulfillmentPolicy: string;
  paymentPolicy: string;
  rolloutStatus: string;
}

interface MarketForecast {
  generatedAt: string;
  geoFocus: string;
  horizonDays: number;
  growthAssumptionPct: number;
  currencyRates: { ETB: number; USD: number; EUR: number };
  measuredBaseline: {
    approvedProducts: number;
    wholesaleCapableProducts: number;
    verifiedSellers: number;
    recordedOrders: number;
    recordedRevenueEtb: number;
    openBuyerAlerts: number;
    totalSearchEvents: number;
    openWholesaleRfqs: number;
  };
  assumptionEstimate: {
    projectedMonthlyOrders: number;
    projectedHorizonRevenueEtb: number;
    projectedHorizonRevenueUsd: number;
    projectedHorizonRevenueEur: number;
    topUndersuppliedCategories: Array<{ slug: string; name_en: string; currentListings: number }>;
    methodologyNote: string;
  };
}

interface ArchitectureOverviewData {
  modules: ModularEngine[];
  expansionPolicies: ExpansionPolicy[];
  governanceRequests: GovernanceRecord[];
  knowledgeEntries: KnowledgeEntry[];
  workflows: WorkflowRun[];
  defaultForecast: MarketForecast;
}

const DIRECTIVE9_STAGES = [
  'REQUEST',
  'RESEARCH',
  'ANALYSIS',
  'OPPORTUNITY_REPORT',
  'HUMAN_REVIEW',
  'APPROVED_NEXT_ACTION',
  'EXECUTION_LOG',
];

export function ArchitectureControlPanel({
  authToken,
  onNotify,
  onRefreshParent,
}: ArchitectureControlPanelProps) {
  const [data, setData] = useState<ArchitectureOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [wfTitle, setWfTitle] = useState('Arba Minch Solar & Agricultural Sourcing Expansion');
  const [wfGeo, setWfGeo] = useState<'arba_minch' | 'ethiopia' | 'east_africa' | 'global'>('arba_minch');
  const [wfCategory, setWfCategory] = useState('industrial-equipment');
  const [startingWf, setStartingWf] = useState(false);
  const [decidingWf, setDecidingWf] = useState<string | null>(null);
  const [decidingGov, setDecidingGov] = useState<string | null>(null);
  const [verifyingKnow, setVerifyingKnow] = useState<string | null>(null);
  const [forecastHorizon, setForecastHorizon] = useState(30);
  const [forecastGrowth, setForecastGrowth] = useState(15);
  const [forecastResult, setForecastResult] = useState<MarketForecast | null>(null);
  const [runningForecast, setRunningForecast] = useState(false);

  async function loadOverview() {
    if (!authToken) return;
    try {
      setLoading(true);
      const res = await fetch('/api/admin/architecture/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to load 2036 Architecture overview');
      }
      const json = (await res.json()) as ArchitectureOverviewData;
      setData(json);
      setForecastResult(json.defaultForecast);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Architecture load error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [authToken]);

  async function handleStartWorkflow(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !wfTitle.trim()) return;
    try {
      setStartingWf(true);
      const res = await fetch('/api/admin/architecture/workflows/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          requestTitle: wfTitle.trim(),
          geoFocus: wfGeo,
          targetCategory: wfCategory,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to start Directive 9 workflow');
      onNotify(`Workflow ${json.workflow.workflow_id} reached ${json.workflow.current_stage} and paused for Human Review.`);
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Workflow failed');
    } finally {
      setStartingWf(false);
    }
  }

  async function handleDecideWorkflow(workflowId: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    try {
      setDecidingWf(workflowId);
      const res = await fetch(`/api/admin/architecture/workflows/${workflowId}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          decision,
          notes: decision === 'approve' ? 'Approved via Admin 2036 Architecture Panel' : 'Declined by Admin',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Workflow decision failed');
      onNotify(`Workflow ${workflowId} ${decision === 'approve' ? 'approved and execution log completed' : 'rejected'}.`);
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Workflow decision error');
    } finally {
      setDecidingWf(null);
    }
  }

  async function handleGovernanceDecision(requestId: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    try {
      setDecidingGov(requestId);
      const res = await fetch(`/api/admin/architecture/governance/${requestId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ decision, notes: `Admin ${decision}d in Architecture Console` }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Governance decision failed');
      onNotify(`Category C request ${requestId} ${decision}d.`);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Governance update failed');
    } finally {
      setDecidingGov(null);
    }
  }

  async function handleVerifyKnowledge(entryId: string, status: 'human_reviewed' | 'verified_outcome' | 'deprecated') {
    if (!authToken) return;
    try {
      setVerifyingKnow(entryId);
      const res = await fetch(`/api/admin/architecture/knowledge/${entryId}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ verificationStatus: status }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Knowledge verification failed');
      onNotify(`Knowledge entry ${entryId} marked as ${status}.`);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifyingKnow(null);
    }
  }

  async function handleRunForecast(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    try {
      setRunningForecast(true);
      const res = await fetch('/api/admin/architecture/forecast', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          geoFocus: wfGeo,
          horizonDays: forecastHorizon,
          growthAssumptionPct: forecastGrowth,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Forecast failed');
      setForecastResult(json.forecast);
      onNotify('Market forecast recalculated strictly from live SQLite telemetry.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Forecast failed');
    } finally {
      setRunningForecast(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="p-8 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
        Loading FINDIT ETHIO 2036 Master Architecture, Governance Gateway, and Directive 9 Workflows...
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Directive 9 Stateful End-to-End Workflow Runner */}
      <div className="bg-[#121A15] text-white rounded-2xl p-6 border border-[#24322A] space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#24322A] pb-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#D8FF3E]">
              Directive 9 · Controlled Execution Pipeline
            </span>
            <h2 className="font-display text-lg font-semibold mt-1">
              REQUEST → RESEARCH → ANALYSIS → OPPORTUNITY REPORT → HUMAN REVIEW → EXECUTION LOG
            </h2>
          </div>
          <button
            type="button"
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#1E2A23] hover:bg-[#2A3B31] text-white rounded-lg border border-[#314237]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync State</span>
          </button>
        </div>

        <form onSubmit={handleStartWorkflow} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            value={wfTitle}
            onChange={(e) => setWfTitle(e.target.value)}
            placeholder="Workflow objective title..."
            className="md:col-span-2 px-3 py-2 text-xs bg-[#0B110E] border border-[#2C3B32] rounded-lg text-white"
          />
          <select
            value={wfGeo}
            onChange={(e) => setWfGeo(e.target.value as any)}
            className="px-3 py-2 text-xs bg-[#0B110E] border border-[#2C3B32] rounded-lg text-white"
          >
            <option value="arba_minch">Phase 1 · Arba Minch Hub</option>
            <option value="ethiopia">Phase 2 · Ethiopia Nationwide</option>
            <option value="east_africa">Phase 3 · East Africa</option>
            <option value="global">Phase 4 · Global Export</option>
          </select>
          <button
            type="submit"
            disabled={startingWf}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] rounded-lg hover:brightness-95 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{startingWf ? 'Running Stages 1–5...' : 'Run Directive 9 Pipeline'}</span>
          </button>
        </form>

        {data.workflows.length > 0 && (
          <div className="space-y-3">
            {data.workflows.slice(0, 4).map((wf) => (
              <div
                key={wf.workflow_id}
                className="p-4 bg-[#19241E] border border-[#2A3930] rounded-xl space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-[#D8FF3E]">{wf.workflow_id}</span>
                    <h3 className="text-sm font-semibold text-white">{wf.request_title}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-mono bg-[#0D1410] border border-[#2F4136] text-[#AEB8B1]">
                      Stage: {wf.current_stage} · {wf.status}
                    </span>
                    {wf.status === 'awaiting_human_review' && (
                      <>
                        <button
                          type="button"
                          disabled={decidingWf === wf.workflow_id}
                          onClick={() => handleDecideWorkflow(wf.workflow_id, 'approve')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] rounded-lg disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve &amp; Execute</span>
                        </button>
                        <button
                          type="button"
                          disabled={decidingWf === wf.workflow_id}
                          onClick={() => handleDecideWorkflow(wf.workflow_id, 'reject')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-red-900/60 text-red-200 rounded-lg border border-red-700/60 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Stage Tracker */}
                <div className="flex flex-wrap gap-1.5">
                  {DIRECTIVE9_STAGES.map((st) => {
                    const reached =
                      wf.execution_log.some((l) => l.stage === st) || wf.current_stage === st;
                    return (
                      <span
                        key={st}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                          reached
                            ? 'bg-[#275A39] text-[#D8FF3E] border border-[#3E7C55]'
                            : 'bg-[#0E1511] text-[#6E7D73] border border-[#232F28]'
                        }`}
                      >
                        {st}
                      </span>
                    );
                  })}
                </div>

                {/* Execution Audit Entries */}
                <div className="space-y-1 text-[11px] text-[#B7C3BB] border-t border-[#26352C] pt-2">
                  {wf.execution_log.map((entry, idx) => (
                    <div key={idx} className="flex flex-wrap gap-2">
                      <span className="font-mono text-[#D8FF3E]">[{entry.stage}]</span>
                      <span className="text-[#88988E]">{entry.actor}:</span>
                      <span>{entry.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 12 Modular Architecture Engines */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                12 Modular Architecture Service Boundaries
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Every module maps directly to active backend services with honest dependency configuration status.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.modules.map((mod) => (
            <div
              key={mod.id}
              className="p-4 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-[#121A15] dark:text-white">
                  {mod.index}. {mod.name}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                    mod.status === 'operational'
                      ? 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]'
                      : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {mod.status === 'operational' ? 'Operational' : 'Partial / Env Optional'}
                </span>
              </div>
              <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8] leading-relaxed">
                {mod.serviceBoundary}
              </p>
              <div className="text-[10px] font-mono text-[#5C665F] dark:text-[#98A69D]">
                {mod.moduleFiles.join(' · ')}
              </div>
              <div className="text-[11px] font-medium text-[#275A39] dark:text-[#D8FF3E] pt-1 border-t border-[#E4E6DF] dark:border-[#24322A]">
                {mod.liveMetricLabel}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category A/B/C Governance Authorization Queue & Knowledge Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Governance Gateway */}
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <ShieldCheck className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Security &amp; Governance Gateway (Category A / B / C)
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Tracks requested_by, approved_by &amp; executed_by. Category C blocks until admin approval.
              </p>
            </div>
          </div>

          {data.governanceRequests.length === 0 ? (
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">No governance requests logged yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {data.governanceRequests.map((g) => (
                <div
                  key={g.request_id}
                  className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-[#121A15] dark:text-white">
                      Cat {g.action_category} · {g.protected_domain}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
                      {g.status}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[#121A15] dark:text-white">{g.action_title}</p>
                  <div className="text-[11px] font-mono text-[#5C665F] dark:text-[#98A69D] flex flex-wrap gap-2">
                    <span>req_by: {g.requested_by_user_id ?? g.requested_by_agent}</span>
                    <span>· app_by: {g.approved_by_user_id ?? 'pending'}</span>
                    <span>· exec_by: {g.executed_by_user_id ?? 'none'}</span>
                  </div>
                  {g.status === 'pending_approval' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={decidingGov === g.request_id}
                        onClick={() => handleGovernanceDecision(g.request_id, 'approve')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-[#275A39] text-white rounded-md"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={decidingGov === g.request_id}
                        onClick={() => handleGovernanceDecision(g.request_id, 'reject')}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-red-600 text-white rounded-md"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Knowledge & Learning Engine */}
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <BookOpen className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Knowledge &amp; Memory Engine
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Separates unverified AI hypotheses from human-reviewed &amp; verified SOPs with scope controls.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {data.knowledgeEntries.map((k) => (
              <div
                key={k.entry_id}
                className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase text-[#5C665F] dark:text-[#98A69D]">
                    {k.knowledge_type} · scope:{k.access_scope}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      k.verification_status === 'verified_outcome' || k.verification_status === 'human_reviewed'
                        ? 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]'
                        : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {k.verification_status}
                  </span>
                </div>
                <h3 className="text-xs font-semibold text-[#121A15] dark:text-white">{k.title}</h3>
                <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8] leading-relaxed">{k.content}</p>
                {k.verification_status === 'unverified_ai_output' && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={verifyingKnow === k.entry_id}
                      onClick={() => handleVerifyKnowledge(k.entry_id, 'human_reviewed')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#275A39] text-white rounded-md"
                    >
                      Mark Human Reviewed
                    </button>
                    <button
                      type="button"
                      disabled={verifyingKnow === k.entry_id}
                      onClick={() => handleVerifyKnowledge(k.entry_id, 'verified_outcome')}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-md"
                    >
                      Verify Outcome
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Market Simulation & Global Expansion Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <TrendingUp className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Market Simulation &amp; Forecasting Engine
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Measured SQLite baseline separated strictly from scenario assumption estimates.
              </p>
            </div>
          </div>

          <form onSubmit={handleRunForecast} className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-[#5C665F] dark:text-[#98A69D]">Horizon (Days)</label>
              <input
                type="number"
                min={7}
                max={365}
                value={forecastHorizon}
                onChange={(e) => setForecastHorizon(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#5C665F] dark:text-[#98A69D]">Growth Assumption %</label>
              <input
                type="number"
                min={-50}
                max={200}
                value={forecastGrowth}
                onChange={(e) => setForecastGrowth(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={runningForecast}
                className="w-full py-1.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg"
              >
                {runningForecast ? 'Simulating...' : 'Simulate'}
              </button>
            </div>
          </form>

          {forecastResult && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] rounded-lg border border-[#E4E6DF] dark:border-[#24322A]">
                <span className="text-[10px] font-mono uppercase text-[#275A39] dark:text-[#6EE7B7]">
                  Measured Database Baseline (Facts)
                </span>
                <div className="grid grid-cols-2 gap-2 mt-1.5 font-mono text-[11px]">
                  <span>Approved Listings: {forecastResult.measuredBaseline.approvedProducts}</span>
                  <span>Wholesale Items: {forecastResult.measuredBaseline.wholesaleCapableProducts}</span>
                  <span>Recorded Orders: {forecastResult.measuredBaseline.recordedOrders}</span>
                  <span>Recorded Rev: {forecastResult.measuredBaseline.recordedRevenueEtb.toLocaleString()} ETB</span>
                  <span>Open Alerts: {forecastResult.measuredBaseline.openBuyerAlerts}</span>
                  <span>Open RFQs: {forecastResult.measuredBaseline.openWholesaleRfqs}</span>
                </div>
              </div>

              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-900/40">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Assumption-Based Projection ({forecastResult.horizonDays}d @ {forecastResult.growthAssumptionPct}%)</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-1.5 font-mono text-[11px] text-[#121A15] dark:text-white">
                  <span>Est. Orders/Mo: {forecastResult.assumptionEstimate.projectedMonthlyOrders}</span>
                  <span>Est. Rev (ETB): {forecastResult.assumptionEstimate.projectedHorizonRevenueEtb.toLocaleString()}</span>
                  <span>Est. Rev (USD): ${forecastResult.assumptionEstimate.projectedHorizonRevenueUsd}</span>
                  <span>Est. Rev (EUR): €{forecastResult.assumptionEstimate.projectedHorizonRevenueEur}</span>
                </div>
                <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mt-2">
                  {forecastResult.assumptionEstimate.methodologyNote}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Global Expansion Readiness */}
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <Globe2 className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <div>
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Geographic Expansion Readiness (Arba Minch → Global)
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Regional currency, language, payment, and logistics policies backed by configured ETB/USD/EUR rates.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {data.expansionPolicies.map((pol) => (
              <div
                key={pol.regionCode}
                className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#121A15] dark:text-white">
                    [{pol.regionCode}] {pol.regionName}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      pol.rolloutStatus === 'active_production'
                        ? 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]'
                        : 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                    }`}
                  >
                    {pol.rolloutStatus === 'active_production' ? 'Active Production' : 'Configured Readiness'}
                  </span>
                </div>
                <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">
                  Hubs: {pol.primaryHubs.join(', ')} · Currencies: {pol.supportedCurrencies.join('/')}
                </p>
                <p className="text-[11px] text-[#5C665F] dark:text-[#98A69D]">{pol.paymentPolicy}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
