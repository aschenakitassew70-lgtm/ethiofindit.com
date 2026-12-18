import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Database,
  FlaskConical,
  Globe2,
  Layers,
  Play,
  RefreshCw,
  Rocket,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

type GeoPhase = 'arba_minch' | 'ethiopia' | 'east_africa' | 'global';

interface SnapshotMetrics {
  collectedAt: string;
  geoFocus: GeoPhase;
  totals: {
    approvedProducts: number;
    pendingProducts: number;
    totalCategories: number;
    verifiedSellers: number;
    pendingSellers: number;
    totalOrders: number;
    totalSearchEvents: number;
    totalProductViewsEvents: number;
    openInquiries: number;
    openBuyerAlerts: number;
    openWholesaleRfqs: number;
    sellerLeadsCount: number;
  };
  arbaMinchMetrics: {
    approvedListings: number;
    verifiedSellers: number;
    inquiriesOrAlertsMentioningArbaMinch: number;
  };
  undersuppliedCategories: Array<{ slug: string; name_en: string; productCount: number }>;
  zeroResultSearches: Array<{ query: string; count: number }>;
  pastOutcomesSummary: Array<{
    opportunity_type: string;
    validated_count: number;
    invalidated_count: number;
    avg_measured_leads: number;
  }>;
}

interface RankedOpportunity {
  opportunity_id: string;
  snapshot_id: string;
  title: string;
  title_am: string;
  opportunity_type: string;
  geo_phase: GeoPhase;
  category_slug: string;
  evidence_basis: string;
  evidence_points: string[];
  data_gaps: string[];
  customer_problem: string;
  target_market: string;
  existing_competitors: string;
  potential_revenue_model: string;
  required_investment_estimate: string;
  operational_difficulty: 'Low' | 'Medium' | 'High';
  risks_and_uncertainties: string;
  first_validation_experiment: string;
  confidence_score: number;
  opportunity_score: number;
  status: string;
  created_at: string;
}

interface ImplementationBlueprint {
  blueprint_id: string;
  opportunity_id: string;
  blueprint_type: string;
  business_concept: string;
  business_plan: {
    problem: string;
    targetMarket: string;
    geoPhase: GeoPhase;
    revenueModel: string;
    estimatedInvestment: string;
    keyRisks: string;
  };
  website_app_spec: {
    targetRoute: string;
    pageTitle: string;
    bilingualHeadlineEn: string;
    bilingualHeadlineAm: string;
    requiredModules: string[];
    conversionCta: string;
  };
  catalog_draft: {
    title: string;
    titleAm: string;
    categorySlug: string;
    city: string;
    suggestedPriceEtb: number;
    wholesalePriceEtb: number;
    moq: number;
    description: string;
    note: string;
  };
  marketing_strategy: {
    channels: string[];
    telegramDraft: string;
    whatsappDraft: string;
    localOutreachPlan: string;
    publishGuardrail: string;
  };
  validation_experiment: {
    hypothesis: string;
    experimentSteps: string[];
    budgetEstimate: string;
    durationDays: number;
    successMetric: string;
  };
  approval_status: 'pending_approval' | 'approved' | 'rejected';
  approver_notes: string;
  created_product_id: number | null;
  linked_task_id: string;
  created_at: string;
}

interface IntelligenceOutcome {
  id: number;
  opportunity_id: string;
  blueprint_id: string;
  outcome_status: string;
  measured_leads: number;
  measured_views: number;
  measured_orders: number;
  measured_revenue_etb: number;
  learnings_summary: string;
  created_at: string;
}

interface IntelligenceOverview {
  architecture: {
    geoRoadmap: Array<{ phase: number; id: GeoPhase; label: string; status: string }>;
    eightRoleAlignment: Array<{ role: string; orchestratorId: string; permissionLevel: number; scope: string }>;
  };
  externalResearch: {
    status: string;
    note: string;
  };
  latestSnapshot: {
    snapshot_id: string;
    geo_focus: GeoPhase;
    metrics: SnapshotMetrics;
    data_gaps: string[];
    external_access_status: string;
    external_access_note: string;
    created_at: string;
  } | null;
  opportunities: RankedOpportunity[];
  blueprints: ImplementationBlueprint[];
  outcomes: IntelligenceOutcome[];
}

interface IntelligenceCorePanelProps {
  authToken: string | null;
  onNotify: (msg: string) => void;
  onRefreshParent?: () => void;
}

export function IntelligenceCorePanel({ authToken, onNotify, onRefreshParent }: IntelligenceCorePanelProps) {
  const [overview, setOverview] = useState<IntelligenceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningLoop, setRunningLoop] = useState(false);
  const [geoFocus, setGeoFocus] = useState<GeoPhase>('arba_minch');
  const [useAiSynthesis, setUseAiSynthesis] = useState(false);
  const [preparingOppId, setPreparingOppId] = useState<string | null>(null);
  const [decidingBpId, setDecidingBpId] = useState<string | null>(null);
  const [stageDraftOnApprove, setStageDraftOnApprove] = useState(true);

  // Outcome recording state
  const [outcomeOppId, setOutcomeOppId] = useState('');
  const [outcomeStatus, setOutcomeStatus] = useState<'experiment_running' | 'validated' | 'invalidated'>('validated');
  const [measuredLeads, setMeasuredLeads] = useState('0');
  const [measuredViews, setMeasuredViews] = useState('0');
  const [measuredOrders, setMeasuredOrders] = useState('0');
  const [measuredRevenue, setMeasuredRevenue] = useState('0');
  const [learningsSummary, setLearningsSummary] = useState('');
  const [savingOutcome, setSavingOutcome] = useState(false);

  async function loadOverview() {
    if (!authToken) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch('/api/admin/intelligence/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as IntelligenceOverview;
        setOverview(json);
        if (!outcomeOppId && json.opportunities.length > 0) {
          setOutcomeOppId(json.opportunities[0].opportunity_id);
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load 2036 Intelligence Core');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [authToken]);

  async function handleRunIntelligenceLoop() {
    if (!authToken) return;
    setRunningLoop(true);
    try {
      const res = await fetch('/api/admin/intelligence/run-loop', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ geoFocus, useAiSynthesis }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Intelligence loop failed.');
      }
      onNotify(
        `Intelligence Loop complete: collected real snapshot, ranked ${json.opportunities?.length || 0} opportunities, prepared 1 blueprint for approval.`
      );
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Intelligence loop failed');
    } finally {
      setRunningLoop(false);
    }
  }

  async function handlePrepareBlueprint(opportunityId: string) {
    if (!authToken) return;
    setPreparingOppId(opportunityId);
    try {
      const res = await fetch(`/api/admin/intelligence/opportunities/${opportunityId}/prepare-blueprint`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to prepare blueprint.');
      onNotify('Prepared implementation blueprint for human approval.');
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to prepare blueprint');
    } finally {
      setPreparingOppId(null);
    }
  }

  async function handleBlueprintDecision(blueprintId: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    setDecidingBpId(blueprintId);
    try {
      const res = await fetch(`/api/admin/intelligence/blueprints/${blueprintId}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          decision,
          createPendingProductDraft: decision === 'approve' && stageDraftOnApprove,
          notes:
            decision === 'approve'
              ? 'Approved for low-cost validation experiment'
              : 'Rejected in 2036 Intelligence Core approval queue',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Decision failed.');
      onNotify(
        decision === 'approve'
          ? `Blueprint approved${json.blueprint?.created_product_id ? ` (Pending product draft #${json.blueprint.created_product_id} staged)` : ''}.`
          : 'Blueprint rejected and logged to outcome history.'
      );
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Decision failed');
    } finally {
      setDecidingBpId(null);
    }
  }

  async function handleRecordOutcome(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !outcomeOppId) return;
    setSavingOutcome(true);
    try {
      const res = await fetch('/api/admin/intelligence/outcomes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          opportunityId: outcomeOppId,
          blueprintId:
            overview?.blueprints.find((b) => b.opportunity_id === outcomeOppId)?.blueprint_id || '',
          outcomeStatus,
          measuredLeads: Number(measuredLeads) || 0,
          measuredViews: Number(measuredViews) || 0,
          measuredOrders: Number(measuredOrders) || 0,
          measuredRevenueEtb: Number(measuredRevenue) || 0,
          learningsSummary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to record outcome.');
      onNotify('Validation outcome recorded. Future intelligence loop runs will learn from this result.');
      setLearningsSummary('');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Outcome save failed');
    } finally {
      setSavingOutcome(false);
    }
  }

  if (loading && !overview) {
    return (
      <div className="p-8 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
        Loading 2036 Intelligence Core...
      </div>
    );
  }

  const snap = overview?.latestSnapshot;
  const pendingBlueprints = (overview?.blueprints || []).filter((b) => b.approval_status === 'pending_approval');

  return (
    <div className="space-y-6">
      {/* Geographic Expansion Strategy & Loop Runner */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E4E6DF] dark:border-[#24322A] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#0F291E] dark:text-[#D8FF3E]" />
              <h2 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
                FINDIT 2036 Intelligence Core — Discovery &amp; Validation Loop
              </h2>
            </div>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
              Collects verified FINDIT ETHIO telemetry, detects real market gaps, ranks 8-dimension opportunities, prepares human-gated business blueprints, and learns from recorded outcomes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D55] dark:text-[#A3B1A8] px-2.5 py-1.5 bg-[#F7F7F4] dark:bg-[#19241E] rounded-lg border border-[#E4E6DF] dark:border-[#24322A]">
              <input
                type="checkbox"
                checked={useAiSynthesis}
                onChange={(e) => setUseAiSynthesis(e.target.checked)}
                className="rounded"
              />
              <span>Optional AI Refinement (if configured)</span>
            </label>
            <button
              type="button"
              disabled={runningLoop}
              onClick={handleRunIntelligenceLoop}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#D8FF3E] text-[#FAF8F3] dark:text-[#121A15] rounded-lg hover:brightness-95 disabled:opacity-50"
            >
              {runningLoop ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{runningLoop ? 'Running Intelligence Loop...' : 'Run 7-Step Intelligence Loop'}</span>
            </button>
          </div>
        </div>

        {/* Geographic Roadmap Selector */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(overview?.architecture?.geoRoadmap || []).map((g) => {
            const active = geoFocus === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGeoFocus(g.id)}
                className={`p-3 rounded-xl border text-left transition ${
                  active
                    ? 'bg-[#0F291E] text-white border-[#0F291E] dark:bg-[#1E3A2B] dark:border-[#D8FF3E]'
                    : 'bg-[#F7F7F4] dark:bg-[#19241E] border-[#E4E6DF] dark:border-[#24322A] text-[#121A15] dark:text-white'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono opacity-80">
                  <span>PHASE {g.phase}</span>
                  <Globe2 className="w-3.5 h-3.5" />
                </div>
                <p className="font-semibold text-xs mt-1">{g.label}</p>
                <p className="text-[10px] opacity-75 mt-0.5">{g.status}</p>
              </button>
            );
          })}
        </div>

        {/* Honest External vs Internal Research Truth Bar */}
        <div className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-xs flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Database className="w-4 h-4 mt-0.5 text-[#275A39] dark:text-[#6EE7B7] shrink-0" />
            <div>
              <span className="font-semibold text-[#121A15] dark:text-white">Data Provenance: </span>
              <span className="text-[#525D55] dark:text-[#A3B1A8]">
                {overview?.externalResearch?.note || 'Internal marketplace telemetry only.'}
              </span>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded font-mono text-[10px] font-semibold bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] shrink-0">
            {overview?.externalResearch?.status || 'internal_only'}
          </span>
        </div>
      </div>

      {/* Step 1: Real Authorized Marketplace Snapshot */}
      {snap ? (
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
              Step 1 · Authorized Marketplace Telemetry Snapshot ({snap.geo_focus.replace('_', ' ')})
            </h3>
            <span className="font-mono text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
              {snap.snapshot_id} · {snap.created_at}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Approved Listings</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.totals?.approvedProducts ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Arba Minch Supply / Sellers</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.arbaMinchMetrics?.approvedListings ?? 0} / {snap.metrics.arbaMinchMetrics?.verifiedSellers ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Low-Supply Categories</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.undersuppliedCategories?.length ?? 0} / {snap.metrics.totals?.totalCategories ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Searches / Zero-Result</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.totals?.totalSearchEvents ?? 0} / {snap.metrics.zeroResultSearches?.length ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Buyer Alerts / RFQs</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.totals?.openBuyerAlerts ?? 0} / {snap.metrics.totals?.openWholesaleRfqs ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Recorded Orders</span>
              <p className="font-mono text-lg font-bold text-[#121A15] dark:text-white">
                {snap.metrics.totals?.totalOrders ?? 0}
              </p>
            </div>
          </div>

          {snap.data_gaps.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-amber-900 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4" />
                <span>Missing Data / Required Telemetry to Collect (No Estimates Fabricated)</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-amber-800 dark:text-amber-200/90">
                {snap.data_gaps.map((gap, i) => (
                  <li key={i}>{gap}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <div className="p-6 bg-white dark:bg-[#141D18] border border-dashed border-[#DCE0D5] dark:border-[#24322A] rounded-xl text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
          No intelligence loop snapshot collected yet. Click <strong>Run 7-Step Intelligence Loop</strong> above to analyze live FINDIT ETHIO data.
        </div>
      )}

      {/* Steps 2, 3, 4: Ranked Opportunity Intelligence */}
      {(overview?.opportunities || []).length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#275A39] dark:text-[#6EE7B7]" />
              <span>Steps 2–4 · Ranked Opportunity Intelligence ({overview!.opportunities.length})</span>
            </h3>
            <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
              Estimates are explicitly tagged and never shown as verified facts
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {overview!.opportunities.slice(0, 6).map((opp) => (
              <div
                key={opp.opportunity_id}
                className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4 text-xs"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#FAF8F3] font-mono text-[10px] font-bold">
                        Score {opp.opportunity_score}/100
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#24322A] font-mono text-[10px]">
                        Confidence {opp.confidence_score}% · {opp.geo_phase.replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-[#275A39] dark:text-[#6EE7B7] font-mono text-[10px] font-semibold uppercase">
                        {opp.status}
                      </span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                      {opp.title}
                    </h4>
                    {opp.title_am && <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">{opp.title_am}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={preparingOppId === opp.opportunity_id}
                    onClick={() => handlePrepareBlueprint(opp.opportunity_id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] shrink-0 disabled:opacity-50"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>
                      {preparingOppId === opp.opportunity_id ? 'Preparing...' : 'Prepare Business Blueprint'}
                    </span>
                  </button>
                </div>

                {/* 8-Dimension Evaluation Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">Customer Problem</span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.customer_problem}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">Target Market</span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.target_market}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">Existing Competitors</span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.existing_competitors}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">Revenue Model</span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.potential_revenue_model}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">
                      Required Investment
                    </span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.required_investment_estimate}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">
                      Operational Difficulty
                    </span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8] font-mono">{opp.operational_difficulty}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E]">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">
                      Risks &amp; Uncertainties
                    </span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{opp.risks_and_uncertainties}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#FAFFE6] dark:bg-[#1A2821] border border-[#C59B38]/40">
                    <span className="font-semibold text-[#121A15] dark:text-white block mb-0.5">
                      First Validation Experiment
                    </span>
                    <p className="text-[#525D55] dark:text-[#D5E3DA]">{opp.first_validation_experiment}</p>
                  </div>
                </div>

                {/* Evidence Basis */}
                <div className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] space-y-1">
                  <span className="font-semibold text-[#121A15] dark:text-white">Evidence Points ({opp.evidence_basis}):</span>
                  <ul className="list-disc pl-5 space-y-0.5">
                    {opp.evidence_points.map((pt, idx) => (
                      <li key={idx}>{pt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Steps 5 & 6: Prepared Business Creation Blueprints & Human Approval Queue */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#275A39] dark:text-[#6EE7B7]" />
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              Steps 5–6 · Prepared Implementation Blueprints &amp; Human Approval ({pendingBlueprints.length} awaiting)
            </h3>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#525D55] dark:text-[#A3B1A8]">
            <input
              type="checkbox"
              checked={stageDraftOnApprove}
              onChange={(e) => setStageDraftOnApprove(e.target.checked)}
              className="rounded"
            />
            <span>Stage pending product draft on approval</span>
          </label>
        </div>

        {(overview?.blueprints || []).length === 0 ? (
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            No implementation blueprints prepared yet. Run the Intelligence Loop or click Prepare Business Blueprint on any ranked opportunity.
          </p>
        ) : (
          <div className="space-y-4">
            {overview!.blueprints.slice(0, 6).map((bp) => (
              <div
                key={bp.blueprint_id}
                className="p-4 rounded-xl bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                      {bp.blueprint_id} · {bp.blueprint_type}
                    </span>
                    <h4 className="font-semibold text-sm text-[#121A15] dark:text-white">{bp.business_concept}</h4>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                      bp.approval_status === 'approved'
                        ? 'bg-[#E8F5E9] text-[#275A39] dark:bg-emerald-950/60 dark:text-[#6EE7B7]'
                        : bp.approval_status === 'rejected'
                          ? 'bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {bp.approval_status}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 bg-white dark:bg-[#0D1310] rounded-lg border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
                    <span className="font-semibold text-[#121A15] dark:text-white block">Website / App Spec</span>
                    <p className="font-mono text-[11px] text-[#275A39] dark:text-[#6EE7B7]">
                      Route: {bp.website_app_spec.targetRoute}
                    </p>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{bp.website_app_spec.bilingualHeadlineEn}</p>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{bp.website_app_spec.bilingualHeadlineAm}</p>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#0D1310] rounded-lg border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
                    <span className="font-semibold text-[#121A15] dark:text-white block">Catalog Implementation Draft</span>
                    <p className="font-medium text-[#121A15] dark:text-white">{bp.catalog_draft.title}</p>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">
                      {bp.catalog_draft.city} · {bp.catalog_draft.categorySlug} · MOQ {bp.catalog_draft.moq}
                    </p>
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">{bp.catalog_draft.note}</p>
                  </div>
                  <div className="p-3 bg-white dark:bg-[#0D1310] rounded-lg border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
                    <span className="font-semibold text-[#121A15] dark:text-white block">
                      Validation Experiment ({bp.validation_experiment.durationDays}d)
                    </span>
                    <p className="text-[#525D55] dark:text-[#A3B1A8]">{bp.validation_experiment.successMetric}</p>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#98A69D]">
                      {bp.marketing_strategy.publishGuardrail}
                    </p>
                  </div>
                </div>

                {bp.approval_status === 'pending_approval' ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={decidingBpId === bp.blueprint_id}
                      onClick={() => handleBlueprintDecision(bp.blueprint_id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#275A39] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve Validation Experiment</span>
                    </button>
                    <button
                      type="button"
                      disabled={decidingBpId === bp.blueprint_id}
                      onClick={() => handleBlueprintDecision(bp.blueprint_id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#DC2626] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                    Decision Note: {bp.approver_notes || 'Recorded'}
                    {bp.created_product_id ? ` · Staged Pending Product ID #${bp.created_product_id}` : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Step 7: Record Outcome & 2036 Modular Architecture Alignment */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#0F291E] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              Step 7 · Record Experiment Outcome (Learning Loop)
            </h3>
          </div>
          <form onSubmit={handleRecordOutcome} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">Opportunity</label>
                <select
                  required
                  value={outcomeOppId}
                  onChange={(e) => setOutcomeOppId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                >
                  <option value="">Select ranked opportunity...</option>
                  {(overview?.opportunities || []).map((o) => (
                    <option key={o.opportunity_id} value={o.opportunity_id}>
                      {o.title.slice(0, 55)} ({o.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">Outcome Status</label>
                <select
                  value={outcomeStatus}
                  onChange={(e) => setOutcomeStatus(e.target.value as 'experiment_running' | 'validated' | 'invalidated')}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                >
                  <option value="validated">Validated (Real Demand Proven)</option>
                  <option value="invalidated">Invalidated (Insufficient Demand)</option>
                  <option value="experiment_running">Experiment Still Running</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Leads</label>
                <input
                  type="number"
                  min="0"
                  value={measuredLeads}
                  onChange={(e) => setMeasuredLeads(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Views</label>
                <input
                  type="number"
                  min="0"
                  value={measuredViews}
                  onChange={(e) => setMeasuredViews(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Orders</label>
                <input
                  type="number"
                  min="0"
                  value={measuredOrders}
                  onChange={(e) => setMeasuredOrders(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Revenue (ETB)</label>
                <input
                  type="number"
                  min="0"
                  value={measuredRevenue}
                  onChange={(e) => setMeasuredRevenue(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                Measured Learnings &amp; Feedback
              </label>
              <textarea
                rows={2}
                required
                value={learningsSummary}
                onChange={(e) => setLearningsSummary(e.target.value)}
                placeholder="What happened during the 7-day test? (e.g., 4 buyers from Arba Minch called; need lower MOQ)"
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={savingOutcome || !outcomeOppId}
              className="w-full py-2.5 font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg disabled:opacity-50"
            >
              {savingOutcome ? 'Recording...' : 'Record Outcome to Learning Memory'}
            </button>
          </form>

          {(overview?.outcomes || []).length > 0 && (
            <div className="pt-2 border-t border-[#E4E6DF] dark:border-[#24322A] space-y-2 text-xs">
              <span className="font-semibold text-[#121A15] dark:text-white block">
                Recent Recorded Outcomes ({overview!.outcomes.length})
              </span>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {overview!.outcomes.slice(0, 5).map((out) => (
                  <div
                    key={out.id}
                    className="p-2 rounded bg-[#F7F7F4] dark:bg-[#19241E] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold uppercase text-[10px] mr-2">{out.outcome_status}</span>
                      <span className="text-[#525D55] dark:text-[#A3B1A8] truncate">{out.learnings_summary}</span>
                    </div>
                    <span className="font-mono text-[10px] shrink-0">
                      {out.measured_leads} leads · {Math.round(out.measured_revenue_etb).toLocaleString()} ETB
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2036 Modular Architecture & 8-Role Alignment */}
        <div className="lg:col-span-6 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#275A39] dark:text-[#6EE7B7]" />
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              2036 Modular Architecture &amp; Controlled Role Alignment
            </h3>
          </div>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            Connected directly to the existing 8-role orchestrator without duplicate agents or unapproved external spend.
          </p>
          <div className="space-y-2 text-xs">
            {(overview?.architecture?.eightRoleAlignment || []).map((r) => (
              <div
                key={r.role}
                className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between gap-3"
              >
                <div>
                  <span className="font-semibold text-[#121A15] dark:text-white">{r.role}</span>
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">{r.scope}</p>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] shrink-0">
                  L{r.permissionLevel} · {r.orchestratorId}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
