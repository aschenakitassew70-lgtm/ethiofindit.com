import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudUpload,
  Cpu,
  Database,
  DollarSign,
  FlaskConical,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { syncAutonomousOpsToFirestore, type AutonomousOpsSyncBundle } from '../services/firestoreAutonomousOps';

interface Props {
  authToken: string | null;
  onNotify: (msg: string) => void;
  onCatalogChanged: () => void;
}

type SectionKey =
  | 'growth'
  | 'workforce'
  | 'discovery'
  | 'customers'
  | 'suppliers'
  | 'revenue'
  | 'health'
  | 'schedule';

export function AutonomousOperationsPortal({ authToken, onNotify, onCatalogChanged }: Props) {
  const [section, setSection] = useState<SectionKey>('growth');
  const [data, setData] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [txGateway, setTxGateway] = useState('Telebirr');
  const [txRef, setTxRef] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('Confirmed Marketplace Commission');

  const fetchOverview = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/autonomous-ops/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Unable to load Autonomous Operations overview');
      setData(await res.json());
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [authToken, onNotify]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const sendControl = async (action: string, extra?: Record<string, unknown>, refreshCatalog = false) => {
    if (!authToken) return;
    setBusy(action);
    try {
      const res = await fetch('/api/admin/autonomous-ops/control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ action, ...extra }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Action failed');
      onNotify(
        action === 'run_promotion_now'
          ? json.result?.summary || 'Promotion batch completed.'
          : action === 'run_7day_test'
            ? `Accelerated 7-day test: ${json.test?.days_passed}/7 days passed (TEST ONLY).`
            : `Action "${action}" executed.`
      );
      await fetchOverview();
      if (refreshCatalog) onCatalogChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(null);
    }
  };

  const runWorker = async (workerKey: string) => {
    if (!authToken) return;
    setBusy(workerKey);
    try {
      const res = await fetch(`/api/admin/autonomous-ops/workers/${encodeURIComponent(workerKey)}/run`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      onNotify(json.result?.summary || 'Worker executed.');
      await fetchOverview();
      if (workerKey === 'ao_inventory_promoter') onCatalogChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Worker run failed');
    } finally {
      setBusy(null);
    }
  };

  const handleSellerLead = async (leadUid: string, action: 'approve' | 'reject' | 'opt_out') => {
    if (!authToken) return;
    setBusy(leadUid);
    try {
      const res = await fetch(`/api/admin/autonomous-ops/seller-leads/${encodeURIComponent(leadUid)}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error('Lead update failed');
      onNotify(`Seller lead updated (${action}).`);
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lead update failed');
    } finally {
      setBusy(null);
    }
  };

  const handleSyncFirestore = async () => {
    if (!authToken) return;
    setBusy('fs_sync');
    try {
      const res = await fetch('/api/admin/autonomous-ops/firestore-sync-bundle', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Could not build Firestore sync bundle');
      const bundle = (await res.json()) as AutonomousOpsSyncBundle;
      const result = await syncAutonomousOpsToFirestore(bundle);
      if (result.skippedReason) {
        onNotify(result.skippedReason);
      } else {
        onNotify(`Synced ${result.synced} document(s) across 15 additive Firestore collections.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore sync failed');
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmRevenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setBusy('confirm_rev');
    try {
      const res = await fetch('/api/admin/autonomous-ops/revenue/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({
          payment_gateway: txGateway,
          payment_reference: txRef,
          amount_etb: Number(txAmount),
          description: txDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to record payment');
      setTxRef('');
      setTxAmount('');
      onNotify(`Confirmed real payment recorded (${json.tx_uid}).`);
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Payment confirmation failed');
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#525D55]">Loading FINDIT Autonomous Operations...</div>;
  }
  if (!data) {
    return <div className="p-8 text-sm text-rose-600">Unable to load Autonomous Operations data.</div>;
  }

  const m = data.metrics || {};
  const settings = data.settings || {};
  const health = data.health || {};
  const diag = data.diagnostics || {};
  const testRun = data.latest_seven_day_test;
  const isRunning = settings.engine_mode === 'running';

  const sections: Array<[SectionKey, string, any]> = [
    ['growth', 'A. Live Inventory Growth', TrendingUp],
    ['workforce', 'B. AI Workforce', Cpu],
    ['discovery', 'C. Product Discovery', Database],
    ['customers', 'D. Customer Connections', Users],
    ['suppliers', 'E. Supplier Network', Store],
    ['revenue', 'F. Revenue Operations', DollarSign],
    ['health', 'G. System Health', Activity],
    ['schedule', 'H. Next 24 Hours', Clock],
  ];

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="rounded-2xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-bold text-[#121A15] dark:text-white">
              FINDIT AUTONOMOUS OPERATIONS
            </h2>
            <span
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md ${
                isRunning
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {isRunning ? 'ENGINE RUNNING' : `PAUSED (${settings.auto_paused_reason || 'manual'})`}
            </span>
          </div>
          <p className="text-xs text-[#525D55] dark:text-[#A3B1A8] mt-1">
            Zero-dependency-on-admin-visits backend engine · 100,000 real product growth target · Current real DB count:{' '}
            <strong className="text-[#121A15] dark:text-white">{Number(m.total_published_products || 0).toLocaleString()}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => sendControl('run_promotion_now', undefined, true)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0B6E4F] text-white hover:bg-[#09573E] disabled:opacity-50"
          >
            Run Promotion Batch
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => sendControl(isRunning ? 'pause' : 'resume', undefined, true)}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-[#121A15] dark:text-white flex items-center gap-1 disabled:opacity-50"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isRunning ? 'Pause Engine' : 'Resume Engine'}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => sendControl('run_7day_test')}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-indigo-200 dark:border-indigo-900 text-indigo-700 dark:text-indigo-300 flex items-center gap-1 disabled:opacity-50"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Run 7-Day Test
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={handleSyncFirestore}
            className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-sky-200 dark:border-sky-900 text-sky-700 dark:text-sky-300 flex items-center gap-1 disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            Sync 15 Collections to Firestore
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={fetchOverview}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-[#525D55] dark:text-[#A3B1A8] flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Section Tabs (A–H) */}
      <div className="flex items-center gap-1 p-1 bg-[#EAECE3] dark:bg-[#141D18] border border-transparent dark:border-[#24322A] rounded-xl overflow-x-auto">
        {sections.map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSection(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              section === key
                ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs font-semibold'
                : 'text-[#525D55] dark:text-[#A3B1A8]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* A. LIVE INVENTORY GROWTH */}
      {section === 'growth' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              ['Total Published', m.total_published_products],
              ['Added Today', m.products_added_today],
              ['Last 24 Hours', m.products_added_24h],
              ['Last 7 Days', m.products_added_week],
              ['Last 30 Days', m.products_added_month],
              ['Discovered', m.products_discovered],
              ['Imported', m.products_imported],
              ['Verified', m.products_verified],
              ['Awaiting Approval', m.products_awaiting_approval],
              ['Duplicates Blocked', m.products_duplicated],
              ['Unverified', m.unverified_products],
              ['Unavailable / Out', m.products_unavailable],
              ['Active Suppliers', m.active_suppliers],
              ['Customer Matches', m.customer_matches],
              ['Actual Revenue (ETB)', `${Number(m.actual_revenue_etb || 0).toLocaleString()} ETB`],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-3.5"
              >
                <div className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">{label}</div>
                <div className="text-lg font-bold text-[#121A15] dark:text-white mt-0.5">{val ?? 0}</div>
              </div>
            ))}
          </div>

          {/* 100,000 Target Honest Progress Bar */}
          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <div className="flex justify-between items-center text-xs mb-2">
              <span className="font-semibold text-[#121A15] dark:text-white">
                100,000 Real Product Growth Target (No Fabricated Counters)
              </span>
              <span className="font-mono text-[#0B6E4F] dark:text-emerald-400">
                {Number(m.total_published_products || 0).toLocaleString()} / 100,000 ({m.target_progress_pct ?? 0}%)
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-[#EAECE3] dark:bg-[#24322A] overflow-hidden">
              <div
                className="h-full bg-[#0B6E4F] transition-all"
                style={{ width: `${Math.max(0.5, Math.min(100, Number(m.target_progress_pct || 0)))}%` }}
              />
            </div>
          </div>

          {/* Root-Cause Diagnostics Card */}
          <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
              <ShieldCheck className="w-4 h-4" />
              Root-Cause Investigation & Fixed Bottleneck
            </div>
            <ul className="list-disc pl-5 text-xs text-amber-950 dark:text-amber-100 space-y-1">
              {(diag.root_causes_identified || []).map((c: string, i: number) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <div className="pt-2 border-t border-amber-200/70 dark:border-amber-900/50 text-xs text-emerald-900 dark:text-emerald-300">
              <strong>Live Proof:</strong> {diag.live_counts?.promoted_from_discovery_now_live ?? 0} verified discovery item(s) now promoted into live <code>products</code> table ({diag.live_counts?.live_products_total ?? 0} total live).
            </div>
          </div>

          {/* Latest Accelerated 7-Day Test Results */}
          {testRun && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-white dark:bg-[#141D18] p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-bold text-indigo-900 dark:text-indigo-300">
                    {testRun.label}
                  </h3>
                  <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">
                    {testRun.summary?.note}
                  </p>
                </div>
                <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                  {testRun.days_passed} / 7 Days Passed
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {(testRun.days || []).map((d: any) => (
                  <div
                    key={d.day}
                    className="p-2.5 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs flex items-start gap-2"
                  >
                    {d.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-semibold text-[#121A15] dark:text-white">
                        Day {d.day}: {d.label}
                      </div>
                      <div className="text-[#525D55] dark:text-[#A3B1A8]">{d.evidence}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* B. AI WORKFORCE */}
      {section === 'workforce' && (
        <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F4F6F0] dark:bg-[#1C2721] text-[#525D55] dark:text-[#A3B1A8]">
              <tr>
                <th className="p-3">Worker</th>
                <th className="p-3">Department</th>
                <th className="p-3">Status</th>
                <th className="p-3">Interval</th>
                <th className="p-3">Runs</th>
                <th className="p-3">Published</th>
                <th className="p-3">Last Run</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2D4] dark:divide-[#24322A]">
              {(data.workers || []).map((w: any) => (
                <tr key={w.worker_key}>
                  <td className="p-3 font-medium text-[#121A15] dark:text-white">{w.name}</td>
                  <td className="p-3">{w.department}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded bg-[#EAECE3] dark:bg-[#24322A] font-semibold">
                      {w.status}
                    </span>
                  </td>
                  <td className="p-3">Every {w.schedule_interval_min}m</td>
                  <td className="p-3">{w.total_runs}</td>
                  <td className="p-3">{w.total_published}</td>
                  <td className="p-3 text-[#525D55]">{w.last_run_at || 'Pending'}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => runWorker(w.worker_key)}
                      className="px-2.5 py-1 rounded bg-[#0B6E4F] text-white text-[11px] font-semibold disabled:opacity-50"
                    >
                      Run Now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* C. PRODUCT DISCOVERY */}
      {section === 'discovery' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white mb-2">
              Authorized Source Registry & Pagination Checkpoints
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(data.sources || []).map((s: any) => (
                <div key={s.source_key} className="p-3 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs space-y-1">
                  <div className="font-semibold text-[#121A15] dark:text-white">{s.name}</div>
                  <div className="text-[#525D55] dark:text-[#A3B1A8]">
                    Auto-publish: <strong>{s.auto_publish_allowed ? 'Eligible Verified Only' : 'Admin Approval'}</strong>
                  </div>
                  <div className="text-[#525D55] dark:text-[#A3B1A8]">
                    Cursor: {s.cursor_offset} · Quota: {s.used_today}/{s.daily_quota} · Published: {s.total_published}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F4F6F0] dark:bg-[#1C2721] text-[#525D55] dark:text-[#A3B1A8]">
                <tr>
                  <th className="p-3">Title</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Price (ETB)</th>
                  <th className="p-3">Source / Owner</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Product ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE2D4] dark:divide-[#24322A]">
                {(data.acquisition || []).slice(0, 40).map((a: any) => (
                  <tr key={a.acq_uid}>
                    <td className="p-3 font-medium text-[#121A15] dark:text-white max-w-[260px] truncate">{a.title}</td>
                    <td className="p-3">{a.category_slug}</td>
                    <td className="p-3">{a.price_etb ? Number(a.price_etb).toLocaleString() : 'UNVERIFIED'}</td>
                    <td className="p-3 max-w-[200px] truncate">{a.seller_name}</td>
                    <td className="p-3">{a.status}</td>
                    <td className="p-3">{a.marketplace_product_id ? `#${a.marketplace_product_id}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* D. CUSTOMER CONNECTIONS */}
      {section === 'customers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white mb-3">
              Buyer Demand Signals & Unmatched Searches ({(data.demand_signals || []).length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(data.demand_signals || []).map((sig: any) => (
                <div key={sig.signal_uid} className="p-2.5 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs flex justify-between items-center">
                  <div>
                    <div className="font-semibold text-[#121A15] dark:text-white">{sig.query_text}</div>
                    <div className="text-[#525D55]">Searches: {sig.search_count} · Matches: {sig.matched_products_count}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded font-semibold ${sig.is_unmatched ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {sig.is_unmatched ? 'Sourcing Queued' : 'Matched'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white mb-3">
              Qualified Commercial Matches ({(data.commercial_matches || []).length})
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(data.commercial_matches || []).slice(0, 25).map((cm: any) => (
                <div key={cm.match_uid} className="p-2.5 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs flex justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#121A15] dark:text-white truncate">{cm.product_title}</div>
                    <div className="text-[#525D55] truncate">Supplier: {cm.supplier_name} · Score: {cm.opportunity_score}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-[#0B6E4F]">{Number(cm.projected_commission_etb || 0).toLocaleString()} ETB</div>
                    <div className="text-[10px] text-[#525D55]">projected only</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* E. SUPPLIER NETWORK */}
      {section === 'suppliers' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white mb-2">
              Seller Acquisition Queue (Approval-Gated · Respects Opt-Outs)
            </h3>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {(data.seller_acquisition || []).slice(0, 30).map((lead: any) => (
                <div key={lead.lead_uid} className="p-3 rounded-lg border border-[#DCE2D4] dark:border-[#24322A] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#121A15] dark:text-white">{lead.business_name}</div>
                    <div className="text-[#525D55] truncate">{lead.invitation_draft}</div>
                    <div className="text-[11px] mt-1">Status: <strong>{lead.approval_status}</strong> · Free registration offered</div>
                  </div>
                  {lead.approval_status === 'awaiting_admin_approval' && (
                    <div className="flex gap-1.5 shrink-0">
                      <button type="button" onClick={() => handleSellerLead(lead.lead_uid, 'approve')} className="px-2.5 py-1 rounded bg-[#0B6E4F] text-white font-semibold">Approve</button>
                      <button type="button" onClick={() => handleSellerLead(lead.lead_uid, 'opt_out')} className="px-2.5 py-1 rounded border border-rose-300 text-rose-700 font-semibold">Opt-Out</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* F. REVENUE OPERATIONS */}
      {section === 'revenue' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white">Actual Collected vs Projected Pipeline</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <div className="text-[11px] text-emerald-800 dark:text-emerald-300">ACTUAL COLLECTED CASH</div>
                <div className="text-xl font-bold text-emerald-900 dark:text-emerald-200 mt-1">
                  {Number(m.actual_revenue_etb || 0).toLocaleString()} ETB
                </div>
                <div className="text-[10px] text-emerald-700">{m.actual_transactions || 0} confirmed transaction(s)</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#1C2721] border border-[#DCE2D4] dark:border-[#24322A]">
                <div className="text-[11px] text-[#525D55]">PROJECTED COMMISSION (NOT CASH)</div>
                <div className="text-xl font-bold text-[#121A15] dark:text-white mt-1">
                  {Number(m.projected_commission_etb || 0).toLocaleString()} ETB
                </div>
                <div className="text-[10px] text-[#525D55]">{m.customer_matches || 0} qualified matches</div>
              </div>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pt-2">
              {(data.revenue_transactions || []).length === 0 ? (
                <div className="text-xs text-[#525D55]">No confirmed real revenue transactions recorded yet.</div>
              ) : (
                (data.revenue_transactions || []).map((tx: any) => (
                  <div key={tx.tx_uid} className="p-2 rounded border border-[#DCE2D4] dark:border-[#24322A] text-xs flex justify-between">
                    <span>{tx.payment_gateway} · {tx.payment_reference}</span>
                    <strong>{Number(tx.amount_etb).toLocaleString()} ETB</strong>
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={handleConfirmRevenue} className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white">Record Verified Real Payment</h3>
            <div className="grid grid-cols-2 gap-2">
              <input value={txGateway} onChange={(e) => setTxGateway(e.target.value)} placeholder="Gateway (e.g. Telebirr)" className="px-3 py-2 text-xs rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-transparent" required />
              <input value={txRef} onChange={(e) => setTxRef(e.target.value)} placeholder="Transaction Ref (>=5 chars)" className="px-3 py-2 text-xs rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-transparent" required />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.01" min="1" value={txAmount} onChange={(e) => setTxAmount(e.target.value)} placeholder="Amount (ETB)" className="px-3 py-2 text-xs rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-transparent" required />
              <input value={txDesc} onChange={(e) => setTxDesc(e.target.value)} placeholder="Description" className="px-3 py-2 text-xs rounded-lg border border-[#DCE2D4] dark:border-[#24322A] bg-transparent" />
            </div>
            <button type="submit" disabled={busy !== null} className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B6E4F] text-white disabled:opacity-50">
              Confirm Into Authoritative Ledger
            </button>
          </form>
        </div>
      )}

      {/* G. SYSTEM HEALTH */}
      {section === 'health' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {[
              ['Overall Status', health.overall_status || 'unknown'],
              ['Queue Depth', health.queue_depth ?? 0],
              ['Dead-Letter Queue', health.dead_letter_depth ?? 0],
              ['Cloud Functions Deployed', health.cloud_functions_deployed ? 'YES' : 'NO (Express Scheduler Active)'],
            ].map(([label, val]) => (
              <div key={String(label)} className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-3.5">
                <div className="text-[11px] text-[#525D55]">{label}</div>
                <div className="text-sm font-bold text-[#121A15] dark:text-white mt-0.5">{String(val)}</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              <strong>Financial Guard:</strong> Daily AI Calls {settings.daily_ai_calls_used}/{settings.daily_ai_call_limit} · Daily Spend ${Number(settings.daily_spend_used_usd || 0).toFixed(2)}/${Number(settings.daily_spend_limit_usd || 2).toFixed(2)}
            </span>
            <button type="button" onClick={() => sendControl('retry_dead_letter')} className="px-3 py-1 rounded border border-[#DCE2D4] dark:border-[#24322A] font-semibold">
              Retry Dead-Letter Jobs
            </button>
          </div>

          <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] p-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-white mb-2">Recent Watchdog Heartbeats</h3>
            <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
              {(data.heartbeats || []).map((hb: any) => (
                <div key={hb.heartbeat_uid} className="p-2 rounded border border-[#DCE2D4] dark:border-[#24322A] flex justify-between gap-2">
                  <span className="truncate"><strong>{hb.component}</strong>: {hb.message}</span>
                  <span className="shrink-0 text-[#525D55]">{hb.created_at}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* H. NEXT 24 HOURS */}
      {section === 'schedule' && (
        <div className="rounded-xl border border-[#DCE2D4] dark:border-[#24322A] bg-white dark:bg-[#141D18] overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F4F6F0] dark:bg-[#1C2721] text-[#525D55] dark:text-[#A3B1A8]">
              <tr>
                <th className="p-3">Worker</th>
                <th className="p-3">Department</th>
                <th className="p-3">Cadence</th>
                <th className="p-3">Expected Runs (24h)</th>
                <th className="p-3">Next Execution Window</th>
                <th className="p-3">Enabled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE2D4] dark:divide-[#24322A]">
              {(data.next_24h_schedule || []).map((s: any) => (
                <tr key={s.worker_key}>
                  <td className="p-3 font-medium text-[#121A15] dark:text-white">{s.name}</td>
                  <td className="p-3">{s.department}</td>
                  <td className="p-3">Every {s.interval_minutes} min</td>
                  <td className="p-3">{s.runs_expected_24h}</td>
                  <td className="p-3 text-[#525D55]">{s.next_run_at || 'Queued'}</td>
                  <td className="p-3">{s.enabled ? 'YES' : 'NO'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
