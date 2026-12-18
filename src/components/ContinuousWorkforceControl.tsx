import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';

interface ContinuousWorkforceControlProps {
  authToken: string | null;
  onNotify: (msg: string) => void;
  onCatalogChanged?: () => void;
}

type InnerTab = 'overview' | 'pipeline' | 'acquisition' | 'jobs' | 'feed' | 'reports';

const COMMISSION_MODELS = [
  ['percentage', 'Percentage commission'],
  ['fixed_referral', 'Fixed referral fee'],
  ['featured_listing', 'Featured listing fee'],
  ['supplier_subscription', 'Supplier subscription'],
  ['qualified_lead', 'Qualified lead fee'],
  ['affiliate', 'Affiliate commission'],
  ['sponsored_placement', 'Sponsored placement'],
] as const;

function fmtEtb(val: number | null | undefined): string {
  return `${Math.round(Number(val) || 0).toLocaleString()} ETB`;
}

function shortTime(val: string | null | undefined): string {
  if (!val) return '—';
  const normalized = val.includes('T') ? val : `${val.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return val;
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function ContinuousWorkforceControl({
  authToken,
  onNotify,
  onCatalogChanged,
}: ContinuousWorkforceControlProps) {
  const [innerTab, setInnerTab] = useState<InnerTab>('overview');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [loading, setLoading] = useState(false);

  // Workforce (Sections 1–8) state
  const [overview, setOverview] = useState<any>(null);
  const [opportunities, setOpportunities] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [stageFilter, setStageFilter] = useState('all');
  const [verFilter, setVerFilter] = useState('all');
  const [searchOpp, setSearchOpp] = useState('');
  const [logWorkerFilter, setLogWorkerFilter] = useState('');
  const [filteredLogs, setFilteredLogs] = useState<any[]>([]);

  // Settings draft
  const [maxConcInput, setMaxConcInput] = useState('2');
  const [quotaInput, setQuotaInput] = useState('200');
  const [usdRateInput, setUsdRateInput] = useState('125');

  // Product Acquisition (Sections 9–10) state
  const [paOverview, setPaOverview] = useState<any>(null);
  const [paListings, setPaListings] = useState<any[]>([]);
  const [paStatusFilter, setPaStatusFilter] = useState('awaiting_admin_approval');
  const [paSearch, setPaSearch] = useState('');
  const [newSourceOpen, setNewSourceOpen] = useState(false);
  const [srcName, setSrcName] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcType, setSrcType] = useState('supplier_feed');
  const [srcAuthorized, setSrcAuthorized] = useState(false);
  const [srcAutoPublish, setSrcAutoPublish] = useState(false);

  // Interval edit state per worker
  const [intervalEdits, setIntervalEdits] = useState<Record<string, string>>({});

  // Opportunity modals (Commission Calculator & Confirm Revenue)
  const [calcTarget, setCalcTarget] = useState<any>(null);
  const [calcDraft, setCalcDraft] = useState({
    commission_model: 'percentage',
    supplier_price_etb: '0',
    estimated_delivery_cost_etb: '0',
    transaction_cost_etb: '0',
    proposed_selling_price_etb: '0',
    commission_rate_pct: '4',
    fixed_fee_etb: '0',
    confidence_level: 'medium',
  });
  const [payTarget, setPayTarget] = useState<any>(null);
  const [payGateway, setPayGateway] = useState('Telebirr');
  const [payRef, setPayRef] = useState('');
  const [payAmount, setPayAmount] = useState('');

  const authHeaders = authToken
    ? { Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json' }
    : null;

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const h = { Authorization: `Bearer ${authToken}` };
      const [ovRes, oppRes, jobRes, paOvRes, paListRes] = await Promise.all([
        fetch('/api/admin/continuous-workforce/overview', { headers: h }),
        fetch(
          `/api/admin/continuous-workforce/opportunities?stage=${encodeURIComponent(stageFilter)}&verification=${encodeURIComponent(verFilter)}&search=${encodeURIComponent(searchOpp)}`,
          { headers: h }
        ),
        fetch('/api/admin/continuous-workforce/jobs', { headers: h }),
        fetch('/api/admin/product-acquisition/overview', { headers: h }),
        fetch(
          `/api/admin/product-acquisition/listings?status=${encodeURIComponent(paStatusFilter)}&search=${encodeURIComponent(paSearch)}`,
          { headers: h }
        ),
      ]);

      if (ovRes.ok) {
        const j = await ovRes.json();
        setOverview(j);
        if (j.settings) {
          setMaxConcInput(String(j.settings.max_concurrency ?? 2));
          setQuotaInput(String(j.settings.daily_api_quota ?? 200));
          setUsdRateInput(String(j.settings.usd_to_etb_rate ?? 125));
        }
      }
      if (oppRes.ok) setOpportunities((await oppRes.json()).opportunities || []);
      if (jobRes.ok) setJobs((await jobRes.json()).jobs || []);
      if (paOvRes.ok) setPaOverview(await paOvRes.json());
      if (paListRes.ok) setPaListings((await paListRes.json()).listings || []);
    } catch {
      // Keep previous state on transient network glitch
    } finally {
      setLoading(false);
    }
  }, [authToken, stageFilter, verFilter, searchOpp, paStatusFilter, paSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!autoRefresh || !authToken) return;
    const t = setInterval(loadAll, 20_000);
    return () => clearInterval(t);
  }, [autoRefresh, authToken, loadAll]);

  useEffect(() => {
    if (!authToken || innerTab !== 'feed') return;
    const loadLogs = async () => {
      const url = logWorkerFilter
        ? `/api/admin/continuous-workforce/logs?workerKey=${encodeURIComponent(logWorkerFilter)}`
        : '/api/admin/continuous-workforce/logs';
      const r = await fetch(url, { headers: { Authorization: `Bearer ${authToken}` } });
      if (r.ok) setFilteredLogs((await r.json()).logs || []);
    };
    loadLogs();
  }, [authToken, innerTab, logWorkerFilter]);

  const sendControl = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!authHeaders) return;
    const r = await fetch('/api/admin/continuous-workforce/control', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify(`Workforce command "${action.replace('_', ' ')}" applied.`);
      await loadAll();
    } else {
      onNotify(j.error || 'Workforce command failed.');
    }
  };

  const sendWorkerAction = async (workerKey: string, action: string, extra: Record<string, unknown> = {}) => {
    if (!authHeaders) return;
    const r = await fetch(`/api/admin/continuous-workforce/workers/${encodeURIComponent(workerKey)}/control`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify(`Worker ${workerKey}: ${action.replace('_', ' ')} completed.`);
      await loadAll();
    } else {
      onNotify(j.error || 'Worker action failed.');
    }
  };

  const sendOppAction = async (uid: string, action: string, extra: Record<string, unknown> = {}) => {
    if (!authHeaders) return;
    const r = await fetch(`/api/admin/continuous-workforce/opportunities/${encodeURIComponent(uid)}/action`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify(`Opportunity ${uid}: ${action.replace('_', ' ')} saved.`);
      await loadAll();
      return true;
    }
    onNotify(j.error || 'Opportunity action failed.');
    return false;
  };

  const sendPaControl = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!authHeaders) return;
    const r = await fetch('/api/admin/product-acquisition/control', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action, ...extra }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify(`Acquisition loop: ${action.replace('_', ' ')} applied.`);
      await loadAll();
    } else {
      onNotify(j.error || 'Acquisition control failed.');
    }
  };

  const sendPaAgentAction = async (agentKey: string, action: string, extra: Record<string, unknown> = {}) => {
    if (!authHeaders) return;
    const r = await fetch(`/api/admin/product-acquisition/agents/${encodeURIComponent(agentKey)}/control`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action, ...extra }),
    });
    if (r.ok) {
      onNotify(`Acquisition agent ${agentKey}: ${action.replace('_', ' ')} done.`);
      await loadAll();
    } else {
      const j = await r.json();
      onNotify(j.error || 'Agent action failed.');
    }
  };

  const sendPaListingAction = async (uid: string, action: string) => {
    if (!authHeaders) return;
    const r = await fetch(`/api/admin/product-acquisition/listings/${encodeURIComponent(uid)}/action`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify(
        action === 'approve_publish'
          ? 'Published to marketplace with verified source attribution.'
          : `Listing ${uid}: ${action.replace('_', ' ')} completed.`
      );
      if (action === 'approve_publish') onCatalogChanged?.();
      await loadAll();
    } else {
      onNotify(j.error || 'Listing action failed.');
    }
  };

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authHeaders) return;
    const r = await fetch('/api/admin/product-acquisition/sources', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: srcName,
        base_url: srcUrl,
        source_type: srcType,
        is_authorized: srcAuthorized,
        auto_publish_allowed: srcAutoPublish,
      }),
    });
    const j = await r.json();
    if (r.ok) {
      onNotify('Authorized acquisition source registered.');
      setNewSourceOpen(false);
      setSrcName('');
      setSrcUrl('');
      setSrcAuthorized(false);
      setSrcAutoPublish(false);
      await loadAll();
    } else {
      onNotify(j.error || 'Failed to register source.');
    }
  };

  if (!authToken) {
    return (
      <div className="p-6 rounded-xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-900 dark:text-amber-200">
        Administrator authentication is required to access the Continuous AI Workforce.
      </div>
    );
  }

  const ws = overview?.workerSummary || {};
  const perf = overview?.performance || {};
  const settings = overview?.settings || {};
  const paStats = paOverview?.stats || {};
  const paSettings = paOverview?.settings || {};
  const workers: any[] = overview?.workers || [];
  const paAgents: any[] = paOverview?.agents || [];
  const paSources: any[] = paOverview?.sources || [];

  return (
    <div className="space-y-6">
      {/* Header & Global Master Controls */}
      <div className="p-5 rounded-2xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/40 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#E2BC5B]" />
              <h2 className="font-display text-xl font-bold tracking-tight">
                CONTINUOUS AI WORKFORCE
              </h2>
              <span
                className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded font-bold ${
                  settings.global_mode === 'running'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : settings.global_mode === 'paused'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                }`}
              >
                {settings.global_mode || 'idle'}
              </span>
            </div>
            <p className="text-xs text-[#CBD2D9]">
              Persistent backend scheduler (runs 24/7 with no browser tab required). Real catalog &amp; permitted public sources only — zero fabricated listings, contacts, or revenue.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => sendControl('start_all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-500 text-[#0B110E] rounded-lg hover:bg-emerald-400"
            >
              <Play className="w-3.5 h-3.5" /> START ALL
            </button>
            <button
              type="button"
              onClick={() => sendControl('pause_all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-amber-400 text-[#0B110E] rounded-lg hover:bg-amber-300"
            >
              <Pause className="w-3.5 h-3.5" /> PAUSE ALL
            </button>
            <button
              type="button"
              onClick={() => sendControl('resume_all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-sky-400 text-[#0B110E] rounded-lg hover:bg-sky-300"
            >
              <Repeat className="w-3.5 h-3.5" /> RESUME
            </button>
            <button
              type="button"
              onClick={() => sendControl('stop_all')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-rose-600 text-white rounded-lg hover:bg-rose-500"
            >
              <Square className="w-3.5 h-3.5" /> STOP
            </button>
            <button
              type="button"
              onClick={loadAll}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/10 text-white border border-white/20 rounded-lg hover:bg-white/20"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Sub-metrics bar: Actual vs Estimated clearly separated */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 pt-2 border-t border-white/10 text-xs tabular-nums">
          <div className="p-2.5 rounded-lg bg-black/25">
            <div className="text-[10px] text-[#A3B3AA] uppercase">Configured Workers</div>
            <div className="text-lg font-bold">{ws.total ?? 24}</div>
            <div className="text-[10px] text-emerald-300">
              {ws.executing ?? 0} running · {ws.waiting ?? 0} waiting
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-black/25">
            <div className="text-[10px] text-[#A3B3AA] uppercase">Paused / Errors</div>
            <div className="text-lg font-bold">
              {ws.paused ?? 0} <span className="text-rose-400">/ {ws.errors ?? 0}</span>
            </div>
            <div className="text-[10px] text-[#CBD2D9]">Quota: {settings.api_calls_today ?? 0}/{settings.daily_api_quota ?? 200}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-black/25">
            <div className="text-[10px] text-[#A3B3AA] uppercase">Opportunities</div>
            <div className="text-lg font-bold">{perf.totalOpportunities ?? 0}</div>
            <div className="text-[10px] text-[#E2BC5B]">{perf.awaitingApproval ?? 0} awaiting approval</div>
          </div>
          <div className="p-2.5 rounded-lg bg-black/25">
            <div className="text-[10px] text-[#A3B3AA] uppercase">Acquired (Sec 9–10)</div>
            <div className="text-lg font-bold">{paStats.totalAcquired ?? 0}</div>
            <div className="text-[10px] text-sky-300">{paStats.awaitingApproval ?? 0} pending review</div>
          </div>
          <div className="p-2.5 rounded-lg bg-amber-950/50 border border-[#C59B38]/40">
            <div className="text-[10px] text-[#E2BC5B] uppercase">Estimated (NOT Earned)</div>
            <div className="text-base font-bold text-[#E2BC5B]">{fmtEtb(perf.estimatedCommissionPipelineEtb)}</div>
            <div className="text-[10px] text-[#CBD2D9]">Projected pipeline</div>
          </div>
          <div className="p-2.5 rounded-lg bg-emerald-950/60 border border-emerald-500/50">
            <div className="text-[10px] text-emerald-300 uppercase font-bold">Actual Cash Collected</div>
            <div className="text-base font-bold text-white">{fmtEtb(perf.actualRevenueCollectedEtb)}</div>
            <div className="text-[10px] text-emerald-300">{perf.confirmedTransactions ?? 0} confirmed tx</div>
          </div>
        </div>
      </div>

      {/* Inner Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 bg-[#EAECE3] dark:bg-[#141D18] rounded-xl overflow-x-auto">
          {(
            [
              ['overview', `Workers (${workers.length})`],
              ['pipeline', `Opportunity Pipeline (${opportunities.length})`],
              ['acquisition', `Auto Acquisition Loop (${paStats.totalAcquired ?? 0})`],
              ['jobs', `Job Queue (${jobs.length})`],
              ['feed', 'Live Discovery Feed & Logs'],
              ['reports', 'Performance & Reports'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInnerTab(id)}
              className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                innerTab === id
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white font-semibold shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B3AA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#525D55] dark:text-[#A3B3AA] cursor-pointer">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            className="rounded"
          />
          Auto-poll backend every 20s
        </label>
      </div>

      {/* TAB: WORKERS OVERVIEW (24 Real Workers + Quotas) */}
      {innerTab === 'overview' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] flex flex-wrap items-end gap-3 text-xs">
            <div>
              <label className="block text-[10px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Max Concurrency</label>
              <input
                type="number"
                min={1}
                max={8}
                value={maxConcInput}
                onChange={(e) => setMaxConcInput(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">Daily API Quota</label>
              <input
                type="number"
                min={10}
                max={5000}
                value={quotaInput}
                onChange={(e) => setQuotaInput(e.target.value)}
                className="w-28 px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#5C665F] dark:text-[#A3B1A8] mb-1">FX: 1 USD → ETB</label>
              <input
                type="number"
                min={50}
                max={1000}
                value={usdRateInput}
                onChange={(e) => setUsdRateInput(e.target.value)}
                className="w-24 px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                sendControl('update_settings', {
                  max_concurrency: Number(maxConcInput),
                  daily_api_quota: Number(quotaInput),
                  usd_to_etb_rate: Number(usdRateInput),
                })
              }
              className="px-3.5 py-1.5 rounded-lg bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] font-semibold"
            >
              Save Execution Limits
            </button>
            <div className="ml-auto text-[11px] text-[#5C665F] dark:text-[#A3B1A8] tabular-nums">
              Last success: <strong>{shortTime(ws.lastSuccessfulExecution)}</strong> · Next scheduled: <strong>{shortTime(ws.nextScheduledExecution)}</strong>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F2F4EC] dark:bg-[#0D1310] text-[#525D55] dark:text-[#A3B3AA] border-b border-[#DCE0D5] dark:border-[#24322A]">
                <tr>
                  <th className="p-3 font-semibold">Worker &amp; Strategy</th>
                  <th className="p-3 font-semibold">Status</th>
                  <th className="p-3 font-semibold">Schedule (min)</th>
                  <th className="p-3 font-semibold">Runs / Found</th>
                  <th className="p-3 font-semibold">Last / Next Run</th>
                  <th className="p-3 font-semibold text-right">Admin Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#1F2C24] tabular-nums">
                {workers.map((w) => (
                  <tr key={w.worker_key} className="hover:bg-[#F9FAF6] dark:hover:bg-[#1A251F]">
                    <td className="p-3 max-w-xs">
                      <div className="font-semibold text-[#121A15] dark:text-white">{w.name}</div>
                      <div className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] line-clamp-1">{w.category_group} · {w.worker_group}</div>
                      <div className="text-[10px] text-[#7A857D] line-clamp-1 mt-0.5">{w.source_permissions}</div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                          w.status === 'running'
                            ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300'
                            : w.status === 'error'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300'
                              : w.status === 'paused' || w.status === 'stopped'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                        }`}
                      >
                        {w.status}
                      </span>
                      {w.last_error && (
                        <div className="text-[10px] text-rose-500 mt-0.5 max-w-[160px] truncate" title={w.last_error}>
                          {w.last_error}
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={5}
                          max={1440}
                          value={intervalEdits[w.worker_key] ?? String(w.interval_minutes)}
                          onChange={(e) =>
                            setIntervalEdits((prev) => ({ ...prev, [w.worker_key]: e.target.value }))
                          }
                          className="w-16 px-2 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            sendWorkerAction(w.worker_key, 'update_interval', {
                              interval_minutes: Number(intervalEdits[w.worker_key] ?? w.interval_minutes),
                            })
                          }
                          className="px-2 py-1 rounded bg-[#EAECE3] dark:bg-[#24322A] font-medium"
                        >
                          Set
                        </button>
                      </div>
                    </td>
                    <td className="p-3">
                      <div>{w.successful_runs}/{w.total_runs} ok</div>
                      <div className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">{w.opportunities_found} found</div>
                    </td>
                    <td className="p-3 text-[11px]">
                      <div>Last: {shortTime(w.last_success_at)}</div>
                      <div className="text-[#5C665F] dark:text-[#A3B1A8]">Next: {shortTime(w.next_run_at)}</div>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => sendWorkerAction(w.worker_key, 'start_now')}
                          className="px-2 py-1 rounded bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] font-semibold"
                        >
                          Run Now
                        </button>
                        {w.status === 'paused' || w.status === 'stopped' ? (
                          <button
                            type="button"
                            onClick={() => sendWorkerAction(w.worker_key, 'resume')}
                            className="px-2 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]"
                          >
                            Resume
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => sendWorkerAction(w.worker_key, 'pause')}
                            className="px-2 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]"
                          >
                            Pause
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setLogWorkerFilter(w.worker_key);
                            setInnerTab('feed');
                          }}
                          className="px-2 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]"
                        >
                          Logs
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: OPPORTUNITY-TO-MONEY PIPELINE */}
      {innerTab === 'pipeline' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] text-xs">
            <input
              placeholder="Search title, seller, source..."
              value={searchOpp}
              onChange={(e) => setSearchOpp(e.target.value)}
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
            />
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
            >
              <option value="all">All stages</option>
              <option value="discovered">Discovered</option>
              <option value="matched">Matched</option>
              <option value="awaiting_approval">Awaiting Approval</option>
              <option value="approved">Approved</option>
              <option value="outreach_approved">Outreach Approved</option>
              <option value="rejected">Rejected</option>
              <option value="revenue_confirmed">Revenue Confirmed</option>
            </select>
            <select
              value={verFilter}
              onChange={(e) => setVerFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#0D1310]"
            >
              <option value="all">All verification</option>
              <option value="VERIFIED">VERIFIED</option>
              <option value="UNVERIFIED">UNVERIFIED</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {opportunities.map((o) => (
              <div
                key={o.opportunity_uid}
                className="p-4 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-[#121A15] dark:text-white leading-snug">{o.title}</div>
                    <div className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                      {o.category_group} · {o.source_name} · {o.ethiopia_relevance}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        o.verification_status === 'VERIFIED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                      }`}
                    >
                      {o.verification_status}
                    </span>
                    {o.duplicate_status === 'duplicate_flagged' && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300 text-[10px] font-bold">
                        DUPLICATE
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#0D1310] tabular-nums">
                  <div>
                    <div className="text-[10px] text-[#5C665F]">Price</div>
                    <div className="font-semibold">{o.price_etb ? fmtEtb(o.price_etb) : 'UNVERIFIED'}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5C665F]">Est. Commission</div>
                    <div className="font-semibold text-amber-700 dark:text-amber-300">{fmtEtb(o.estimated_commission_etb)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5C665F]">Actual Cash</div>
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">{fmtEtb(o.actual_revenue_etb)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#5C665F]">Stage</div>
                    <div className="font-mono uppercase text-[10px] font-bold">{o.pipeline_stage}</div>
                  </div>
                </div>

                <div className="text-[11px] text-[#525D55] dark:text-[#A3B3AA] space-y-0.5">
                  <div>Supplier: <strong>{o.seller_or_supplier_name}</strong> · Public contact: <strong>{o.public_contact_info}</strong></div>
                  <div>Location: {o.location} · Buyer matches (anonymized): {o.matched_buyer_signal_count} · Checked: {shortTime(o.last_checked_at)}</div>
                </div>

                {o.outreach_draft && (
                  <div className="p-2 rounded bg-[#F7F7F4] dark:bg-[#0D1310] text-[11px] text-[#525D55] dark:text-[#A3B3AA] border border-dashed border-[#C59B38]/40">
                    <strong>Draft Outreach ({o.outreach_status}):</strong> {o.outreach_draft}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#ECEEE7] dark:border-[#1F2C24]">
                  <button
                    type="button"
                    onClick={() => sendOppAction(o.opportunity_uid, 'approve')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                  >
                    <Check className="w-3 h-3" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => sendOppAction(o.opportunity_uid, 'reject')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-600/90 text-white font-semibold"
                  >
                    <X className="w-3 h-3" /> Reject
                  </button>
                  {o.public_contact_info !== 'UNVERIFIED' && (
                    <button
                      type="button"
                      onClick={() => sendOppAction(o.opportunity_uid, 'approve_outreach')}
                      className="px-2.5 py-1 rounded bg-[#0F291E] text-[#E2BC5B] font-semibold"
                    >
                      Approve Outreach
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCalcTarget(o);
                      setCalcDraft({
                        commission_model: o.commission_model || 'percentage',
                        supplier_price_etb: String(o.supplier_price_etb || o.price_etb || 0),
                        estimated_delivery_cost_etb: String(o.estimated_delivery_cost_etb || 0),
                        transaction_cost_etb: String(o.transaction_cost_etb || 0),
                        proposed_selling_price_etb: String(o.proposed_selling_price_etb || 0),
                        commission_rate_pct: String(o.commission_rate_pct || 4),
                        fixed_fee_etb: String(o.fixed_fee_etb || 0),
                        confidence_level: o.confidence_level || 'medium',
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]"
                  >
                    <Calculator className="w-3 h-3" /> Calc
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(o);
                      setPayAmount(String(o.estimated_commission_etb || ''));
                      setPayRef('');
                    }}
                    className="px-2.5 py-1 rounded border border-emerald-500/60 text-emerald-700 dark:text-emerald-300 font-semibold"
                  >
                    Confirm Revenue
                  </button>
                  {o.source_url && (
                    <a
                      href={o.source_url.startsWith('http') ? o.source_url : '#'}
                      target={o.source_url.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 ml-auto text-[#0F291E] dark:text-[#D8FF3E] underline"
                    >
                      <ExternalLink className="w-3 h-3" /> View Source
                    </a>
                  )}
                </div>
              </div>
            ))}
            {opportunities.length === 0 && (
              <div className="col-span-full p-8 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8] border border-dashed rounded-xl">
                No opportunities match the current filter. Click START ALL to execute scheduled discovery workers.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PERMANENT AUTOMATIC PRODUCT ACQUISITION ENGINE (Sections 9–10) */}
      {innerTab === 'acquisition' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#C59B38]" />
                <h3 className="font-semibold text-sm text-[#121A15] dark:text-white">
                  Permanent Automatic Product Acquisition Loop (24/7 Incremental Sync)
                </h3>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold">
                  {paSettings.loop_mode || 'running'}
                </span>
              </div>
              <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] mt-0.5">
                No artificial 10- or 100-product limit — uses incremental pagination &amp; checkpoints across authorized feeds. External listings never falsely appear as FINDIT-owned inventory.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button type="button" onClick={() => sendPaControl('run_batch_now')} className="px-3 py-1.5 rounded-lg bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] font-semibold">
                Run Batch Now
              </button>
              <button type="button" onClick={() => sendPaControl(paSettings.loop_mode === 'paused' ? 'resume' : 'pause')} className="px-3 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A]">
                {paSettings.loop_mode === 'paused' ? 'Resume Loop' : 'Pause Loop'}
              </button>
              <button type="button" onClick={() => setNewSourceOpen((v) => !v)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C59B38] text-[#0B110E] font-semibold">
                <Plus className="w-3.5 h-3.5" /> Add Feed Source
              </button>
            </div>
          </div>

          {newSourceOpen && (
            <form onSubmit={handleAddSource} className="p-4 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#C59B38]/40 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <input required placeholder="Source / Supplier Feed Name" value={srcName} onChange={(e) => setSrcName(e.target.value)} className="px-3 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]" />
              <input required placeholder="Authorized Feed URL / API endpoint" value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} className="px-3 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]" />
              <select value={srcType} onChange={(e) => setSrcType(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]">
                <option value="supplier_feed">Supplier-Authorized Feed</option>
                <option value="approved_affiliate">Approved Affiliate Catalog</option>
                <option value="partner_api">Partner API</option>
                <option value="seller_submitted">Seller Submitted</option>
                <option value="public_discovery">Public Discovery</option>
              </select>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={srcAuthorized} onChange={(e) => setSrcAuthorized(e.target.checked)} /> Authorized
                </label>
                <label className="inline-flex items-center gap-1">
                  <input type="checkbox" checked={srcAutoPublish} onChange={(e) => setSrcAutoPublish(e.target.checked)} /> Auto-Publish
                </label>
              </div>
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#0F291E] text-[#E2BC5B] font-semibold">
                Save Feed
              </button>
            </form>
          )}

          {/* Acquisition KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs tabular-nums">
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Total Acquired</div>
              <div className="text-lg font-bold">{paStats.totalAcquired ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Awaiting Approval</div>
              <div className="text-lg font-bold text-amber-600">{paStats.awaitingApproval ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Auto-Published</div>
              <div className="text-lg font-bold text-sky-600">{paStats.autoPublished ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Live in Catalog</div>
              <div className="text-lg font-bold text-emerald-600">{paStats.publishedToMarketplace ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Duplicates Flagged</div>
              <div className="text-lg font-bold">{paStats.duplicatesFlagged ?? 0}</div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Stale / Expired</div>
              <div className="text-lg font-bold text-rose-600">{paStats.staleFlagged ?? 0} / {paStats.expiredCount ?? 0}</div>
            </div>
          </div>

          {/* 17 Category Acquisition Agents + Maintenance Checkpoints */}
          <div className="overflow-x-auto rounded-xl border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]">
            <table className="w-full text-xs text-left tabular-nums">
              <thead className="bg-[#F2F4EC] dark:bg-[#0D1310] text-[#525D55] dark:text-[#A3B3AA] border-b border-[#DCE0D5] dark:border-[#24322A]">
                <tr>
                  <th className="p-2.5 font-semibold">Category Agent</th>
                  <th className="p-2.5 font-semibold">Tier &amp; Schedule</th>
                  <th className="p-2.5 font-semibold">Cycle / Checkpoint</th>
                  <th className="p-2.5 font-semibold">Added / Pending / Dupes</th>
                  <th className="p-2.5 font-semibold">Next Run</th>
                  <th className="p-2.5 text-right font-semibold">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#1F2C24]">
                {paAgents.map((a) => (
                  <tr key={a.agent_key}>
                    <td className="p-2.5 font-medium">{a.display_category}</td>
                    <td className="p-2.5">
                      <span className="uppercase font-mono text-[10px]">{a.schedule_tier}</span> · {a.interval_minutes}m
                    </td>
                    <td className="p-2.5 font-mono text-[11px]">
                      #{a.cycle_count} (P:{a.cursor_products} D:{a.cursor_discovery})
                    </td>
                    <td className="p-2.5">
                      +{a.total_discovered} / {a.total_pending_approval} pending / {a.total_duplicates_skipped} dupes
                    </td>
                    <td className="p-2.5 text-[11px]">{shortTime(a.next_run_at)}</td>
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => sendPaAgentAction(a.agent_key, 'run_now')}
                        className="px-2 py-1 rounded bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] font-semibold mr-1"
                      >
                        Run
                      </button>
                      <button
                        type="button"
                        onClick={() => sendPaAgentAction(a.agent_key, a.status === 'paused' ? 'resume' : 'pause')}
                        className="px-2 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]"
                      >
                        {a.status === 'paused' ? 'Resume' : 'Pause'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Registered Sources */}
          <div className="p-4 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] space-y-2 text-xs">
            <h4 className="font-semibold">Registered Sources ({paSources.length})</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {paSources.map((s) => (
                <div key={s.source_key} className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A]">
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-[10px] text-[#5C665F]">{s.source_type} · {s.is_authorized ? 'Authorized' : 'Pending Auth'} · {s.auto_publish_allowed ? 'Auto-Publish OK' : 'Admin Gate'}</div>
                  <div className="text-[10px] text-[#5C665F] mt-1">Synced: {s.total_synced} · Cursor: {s.cursor_offset}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Acquired Listings Review Queue */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select value={paStatusFilter} onChange={(e) => setPaStatusFilter(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]">
                <option value="awaiting_admin_approval">Awaiting Admin Approval</option>
                <option value="auto_published">Auto-Published</option>
                <option value="published_to_marketplace">Live on Marketplace</option>
                <option value="stale_flagged">Stale Flagged</option>
                <option value="expired">Expired</option>
                <option value="rejected">Rejected</option>
                <option value="all">All</option>
              </select>
              <input placeholder="Filter acquired items..." value={paSearch} onChange={(e) => setPaSearch(e.target.value)} className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {paListings.map((item) => (
                <div key={item.listing_uid} className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#121A15] dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-[#5C665F]">{item.display_category} · {item.seller_or_supplier}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[#EAECE3] dark:bg-[#24322A] font-mono text-[10px] uppercase shrink-0">
                      {item.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-700 dark:text-amber-300">{item.ownership_disclosure}</div>
                  <div className="flex flex-wrap items-center gap-3 tabular-nums text-[11px]">
                    <span>Price: <strong>{item.price_etb ? fmtEtb(item.price_etb) : 'UNVERIFIED'}</strong></span>
                    <span>Est. Fee: <strong>{fmtEtb(item.estimated_findit_revenue_etb)}</strong></span>
                    <span>Freshness: <strong>{item.freshness_state}</strong></span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#ECEEE7] dark:border-[#1F2C24]">
                    {item.status !== 'published_to_marketplace' && (
                      <button type="button" onClick={() => sendPaListingAction(item.listing_uid, 'approve_publish')} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">
                        Publish to Marketplace
                      </button>
                    )}
                    <button type="button" onClick={() => sendPaListingAction(item.listing_uid, 'reject')} className="px-2.5 py-1 rounded bg-rose-600/90 text-white font-semibold">
                      Reject
                    </button>
                    <button type="button" onClick={() => sendPaListingAction(item.listing_uid, 'flag_expired')} className="px-2.5 py-1 rounded border border-[#DCE0D5] dark:border-[#24322A]">
                      Mark Expired
                    </button>
                  </div>
                </div>
              ))}
              {paListings.length === 0 && (
                <div className="col-span-full p-6 text-center text-[#5C665F] border border-dashed rounded-xl">
                  No acquired items in this queue yet. Click “Run Batch Now” to execute an acquisition cycle.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PERSISTENT JOB QUEUE */}
      {innerTab === 'jobs' && (
        <div className="overflow-x-auto rounded-xl border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]">
          <table className="w-full text-xs text-left tabular-nums">
            <thead className="bg-[#F2F4EC] dark:bg-[#0D1310] text-[#525D55] dark:text-[#A3B3AA] border-b border-[#DCE0D5] dark:border-[#24322A]">
              <tr>
                <th className="p-2.5">Job UID</th>
                <th className="p-2.5">Worker</th>
                <th className="p-2.5">Status</th>
                <th className="p-2.5">Attempts</th>
                <th className="p-2.5">Trigger</th>
                <th className="p-2.5">Duration</th>
                <th className="p-2.5">Result / Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#1F2C24]">
              {jobs.map((j) => (
                <tr key={j.job_uid}>
                  <td className="p-2.5 font-mono text-[11px]">{j.job_uid}</td>
                  <td className="p-2.5">{j.worker_key}</td>
                  <td className="p-2.5 font-mono uppercase text-[10px] font-bold">{j.status}</td>
                  <td className="p-2.5">{j.attempts}/{j.max_attempts}</td>
                  <td className="p-2.5">{j.scheduled_by}</td>
                  <td className="p-2.5">{j.duration_ms ? `${j.duration_ms}ms` : '—'}</td>
                  <td className="p-2.5 max-w-md truncate">{j.error_message || j.result_summary || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: LIVE DISCOVERY FEED & WORKER LOGS */}
      {innerTab === 'feed' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs">
            <Activity className="w-4 h-4 text-emerald-500" />
            <span className="font-semibold">Real Backend Event Stream</span>
            <select
              value={logWorkerFilter}
              onChange={(e) => setLogWorkerFilter(e.target.value)}
              className="ml-auto px-2.5 py-1.5 rounded-lg border border-[#DCE0D5] dark:border-[#24322A] bg-white dark:bg-[#141D18]"
            >
              <option value="">All workers</option>
              {workers.map((w) => (
                <option key={w.worker_key} value={w.worker_key}>{w.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
            {(filteredLogs.length > 0 ? filteredLogs : overview?.recentEvents || []).map((ev: any) => (
              <div
                key={ev.event_uid}
                className="p-3 rounded-lg bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] flex items-start gap-2.5 text-xs"
              >
                {ev.severity === 'error' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                ) : ev.severity === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                ) : ev.severity === 'warning' ? (
                  <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="w-4 h-4 text-sky-500 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#5C665F]">{ev.worker_key}</span>
                    <span className="font-mono text-[10px] text-[#C59B38]">{ev.event_type}</span>
                    {ev.job_uid && <span className="font-mono text-[10px] text-[#7A857D]">{ev.job_uid}</span>}
                    <span className="ml-auto text-[10px] text-[#7A857D]">{shortTime(ev.created_at)}</span>
                  </div>
                  <div className="text-[#121A15] dark:text-[#E2E8F0] mt-0.5">{ev.message}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: LIVE PERFORMANCE & REPORTS */}
      {innerTab === 'reports' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Discovered Today</div>
              <div className="text-xl font-bold">{perf.discoveredToday ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Verified Today</div>
              <div className="text-xl font-bold">{perf.verifiedToday ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Suppliers Found</div>
              <div className="text-xl font-bold">{perf.suppliersFound ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A]">
              <div className="text-[10px] text-[#5C665F]">Outreach Prep / Sent</div>
              <div className="text-xl font-bold">{perf.outreachPrepared ?? 0} / {perf.outreachSent ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-500/40">
              <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">Actual Revenue</div>
              <div className="text-xl font-bold text-emerald-800 dark:text-emerald-200">{fmtEtb(perf.actualRevenueCollectedEtb)}</div>
            </div>
          </div>

          <div className="space-y-2">
            {(overview?.recentReports || []).map((r: any) => (
              <div key={r.report_uid} className="p-3.5 rounded-xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] text-xs">
                <div className="flex justify-between font-mono text-[11px] mb-1">
                  <strong>{r.report_uid} · {r.report_type}</strong>
                  <span>{shortTime(r.created_at)}</span>
                </div>
                <div className="text-[#525D55] dark:text-[#A3B3AA]">
                  Tracked: {r.summary?.totalOpportunities ?? 0} · Verified: {r.summary?.verifiedTotal ?? 0} · Estimated Pipeline: {fmtEtb(r.summary?.estimatedCommissionPipelineEtb)} · Actual Cash: {fmtEtb(r.summary?.actualRevenueCollectedEtb)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Commission Calculator Modal */}
      {calcTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Commission &amp; Revenue Calculator</h3>
              <button type="button" onClick={() => setCalcTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="text-[#5C665F]">{calcTarget.title}</div>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2">
                <span className="block mb-1 font-medium">Commission Model</span>
                <select value={calcDraft.commission_model} onChange={(e) => setCalcDraft({ ...calcDraft, commission_model: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]">
                  {COMMISSION_MODELS.map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
                </select>
              </label>
              <label>
                <span className="block mb-1">Supplier Price (ETB)</span>
                <input type="number" value={calcDraft.supplier_price_etb} onChange={(e) => setCalcDraft({ ...calcDraft, supplier_price_etb: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
              <label>
                <span className="block mb-1">Proposed Selling Price (ETB)</span>
                <input type="number" value={calcDraft.proposed_selling_price_etb} onChange={(e) => setCalcDraft({ ...calcDraft, proposed_selling_price_etb: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
              <label>
                <span className="block mb-1">Delivery Cost (ETB)</span>
                <input type="number" value={calcDraft.estimated_delivery_cost_etb} onChange={(e) => setCalcDraft({ ...calcDraft, estimated_delivery_cost_etb: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
              <label>
                <span className="block mb-1">Transaction Cost (ETB)</span>
                <input type="number" value={calcDraft.transaction_cost_etb} onChange={(e) => setCalcDraft({ ...calcDraft, transaction_cost_etb: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
              <label>
                <span className="block mb-1">Commission Rate (%)</span>
                <input type="number" step="0.1" value={calcDraft.commission_rate_pct} onChange={(e) => setCalcDraft({ ...calcDraft, commission_rate_pct: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
              <label>
                <span className="block mb-1">Fixed Fee (ETB)</span>
                <input type="number" value={calcDraft.fixed_fee_etb} onChange={(e) => setCalcDraft({ ...calcDraft, fixed_fee_etb: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCalcTarget(null)} className="px-3 py-1.5 rounded-lg border">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await sendOppAction(calcTarget.opportunity_uid, 'recalculate_commission', {
                    ...calcDraft,
                    supplier_price_etb: Number(calcDraft.supplier_price_etb),
                    estimated_delivery_cost_etb: Number(calcDraft.estimated_delivery_cost_etb),
                    transaction_cost_etb: Number(calcDraft.transaction_cost_etb),
                    proposed_selling_price_etb: Number(calcDraft.proposed_selling_price_etb),
                    commission_rate_pct: Number(calcDraft.commission_rate_pct),
                    fixed_fee_etb: Number(calcDraft.fixed_fee_etb),
                  });
                  if (ok) setCalcTarget(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#0F291E] text-[#E2BC5B] font-semibold"
              >
                Save Calculation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Real Revenue Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#141D18] border border-emerald-500/50 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Confirm Actual Payment Received</h3>
              <button type="button" onClick={() => setPayTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[#5C665F]">
              Only record revenue after payment is genuinely confirmed. This updates the Authoritative Revenue Ledger.
            </p>
            <label className="block">
              <span className="block mb-1">Payment Gateway</span>
              <input value={payGateway} onChange={(e) => setPayGateway(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
            </label>
            <label className="block">
              <span className="block mb-1">Genuine Transaction Reference (min 5 chars)</span>
              <input value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="e.g. TB9948271038" className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310] font-mono" />
            </label>
            <label className="block">
              <span className="block mb-1">Confirmed Amount (ETB)</span>
              <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border bg-[#F7F7F4] dark:bg-[#0D1310]" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayTarget(null)} className="px-3 py-1.5 rounded-lg border">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await sendOppAction(payTarget.opportunity_uid, 'confirm_revenue', {
                    payment_gateway: payGateway,
                    payment_reference: payRef,
                    amount_etb: Number(payAmount),
                  });
                  if (ok) setPayTarget(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
              >
                Record Verified Cash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
