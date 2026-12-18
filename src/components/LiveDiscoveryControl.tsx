import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudUpload,
  Compass,
  ExternalLink,
  Mail,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { syncDiscoveryOverviewToFirestore } from '../services/firestoreDiscovery';
import type { DiscoveryControlOverview, DiscoveryItem } from '../types/discovery';

interface LiveDiscoveryControlProps {
  authToken: string | null;
  onNotify: (msg: string) => void;
}

type AdminDiscTab = 'pending' | 'approved' | 'sources' | 'runs' | 'analytics';

export function LiveDiscoveryControl({ authToken, onNotify }: LiveDiscoveryControlProps) {
  const [overview, setOverview] = useState<DiscoveryControlOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [runningDept, setRunningDept] = useState<string | null>(null);
  const [selectedRunDept, setSelectedRunDept] = useState('all');
  const [autoApproveOnRun, setAutoApproveOnRun] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<AdminDiscTab>('pending');
  const [busyActionId, setBusyActionId] = useState<number | null>(null);
  const [syncingFirestore, setSyncingFirestore] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/discovery/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as DiscoveryControlOverview;
        setOverview(data);
      }
    } catch {
      onNotify('Failed to load Live Discovery Control overview.');
    } finally {
      setLoading(false);
    }
  }, [authToken, onNotify]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleTogglePause = async () => {
    if (!authToken || !overview) return;
    try {
      const res = await fetch('/api/admin/discovery/toggle-pause', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isPaused: !overview.controlState.is_paused }),
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
        onNotify(data.is_paused ? 'Automated Daily Discovery paused.' : 'Automated Daily Discovery resumed.');
      } else {
        onNotify(data.error || 'Could not toggle discovery pause state.');
      }
    } catch {
      onNotify('Network error updating discovery schedule.');
    }
  };

  const handleRunDiscovery = async (deptSlug = selectedRunDept) => {
    if (!authToken || runningDept) return;
    setRunningDept(deptSlug);
    try {
      const res = await fetch('/api/admin/discovery/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          departmentSlug: deptSlug,
          autoApproveVerified: autoApproveOnRun,
        }),
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
        syncDiscoveryOverviewToFirestore(data.overview).catch(() => {});
        onNotify(data.run?.notes || 'Live discovery run completed.');
      } else {
        onNotify(data.error || 'Discovery run failed.');
      }
    } catch {
      onNotify('Network error running live discovery.');
    } finally {
      setRunningDept(null);
    }
  };

  const handleBatchApprove = async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/admin/discovery/batch-approve-verified', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ maxPerDepartment: 10 }),
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
        syncDiscoveryOverviewToFirestore(data.overview).catch(() => {});
        onNotify(`Approved ${data.approvedCount || 0} verified HTTP-200 discoveries.`);
      } else {
        onNotify(data.error || 'Batch approval failed.');
      }
    } catch {
      onNotify('Network error during batch approval.');
    }
  };

  const handleExpireCheck = async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/admin/discovery/expire-check', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
        onNotify(`Checked active links: ${data.expiredCount || 0} expired/404 removed.`);
      } else {
        onNotify(data.error || 'Link check failed.');
      }
    } catch {
      onNotify('Network error checking source URLs.');
    }
  };

  const handleModerate = async (
    item: DiscoveryItem,
    action: 'approve' | 'reject' | 'duplicate' | 'verify_seller' | 'invite_seller' | 'expire'
  ) => {
    if (!authToken) return;
    setBusyActionId(item.id);
    try {
      const res = await fetch(`/api/admin/discovery/items/${item.id}/moderate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (res.ok && data.overview) {
        setOverview(data.overview);
        syncDiscoveryOverviewToFirestore(data.overview).catch(() => {});
        onNotify(`Discovery #${item.id} updated (${action}).`);
      } else {
        onNotify(data.error || 'Moderation failed.');
      }
    } catch {
      onNotify('Network error moderating item.');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleSyncFirestore = async () => {
    if (!overview) return;
    setSyncingFirestore(true);
    try {
      const res = await syncDiscoveryOverviewToFirestore(overview);
      onNotify(
        res.synced > 0
          ? `Synced ${res.synced} discovery records to Firestore.`
          : 'Sign in with Firebase Admin to sync cloud discovery cache.'
      );
    } catch {
      onNotify('Firestore sync skipped (check Admin Firestore auth).');
    } finally {
      setSyncingFirestore(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl p-8 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
        Loading Live Discovery Control...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl p-8 text-center text-xs text-rose-600">
        Unable to load discovery control overview.
      </div>
    );
  }

  const m = overview.metrics;

  return (
    <div className="space-y-6">
      {/* Control Header & Scheduler Controls */}
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#C59B38]" />
              <h2 className="font-display text-lg font-bold text-[#121A15] dark:text-white">
                Live Discovery Control — 11 Categories Daily Agent
              </h2>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded uppercase ${
                  overview.controlState.is_paused
                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {overview.controlState.is_paused ? 'Paused' : 'Active 24h Schedule'}
              </span>
            </div>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
              Monitors robots.txt, verifies HTTP 200 public Ethiopian &amp; global sources, deduplicates listings, expires 404s, and holds discoveries in review before publishing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select department to discover"
              value={selectedRunDept}
              onChange={(e) => setSelectedRunDept(e.target.value)}
              className="text-xs bg-[#FAF8F2] dark:bg-[#0D1410] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg px-2.5 py-2 text-[#121A15] dark:text-white"
            >
              <option value="all">All 11 Categories</option>
              {overview.departmentBreakdown.map((d) => (
                <option key={d.department_slug} value={d.department_slug}>
                  {d.department_name} ({d.approved_count}/10)
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#424B45] dark:text-[#C5D0C9] px-2">
              <input
                type="checkbox"
                checked={autoApproveOnRun}
                onChange={(e) => setAutoApproveOnRun(e.target.checked)}
              />
              <span>Auto-approve HTTP 200</span>
            </label>

            <button
              type="button"
              onClick={() => handleRunDiscovery(selectedRunDept)}
              disabled={Boolean(runningDept)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningDept ? 'animate-spin' : ''}`} />
              <span>{runningDept ? 'Discovering...' : 'Run Daily Discovery Now'}</span>
            </button>

            <button
              type="button"
              onClick={handleTogglePause}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                overview.controlState.is_paused
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
              }`}
            >
              {overview.controlState.is_paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{overview.controlState.is_paused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={handleExpireCheck}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white hover:bg-[#EFF1EA] whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Check Expired</span>
            </button>

            <button
              type="button"
              onClick={handleSyncFirestore}
              disabled={syncingFirestore}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white hover:bg-[#EFF1EA] whitespace-nowrap"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{syncingFirestore ? 'Syncing...' : 'Sync Firestore'}</span>
            </button>
          </div>
        </div>

        {/* 7 Required Live Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Discovered Today', val: m.totalDiscoveriesToday, cls: 'text-[#0F291E] dark:text-[#E2BC5B]' },
            { label: 'Pending Review', val: m.pendingApprovals, cls: 'text-amber-600 dark:text-amber-400' },
            { label: 'Approved Live', val: m.approvedDiscoveries, cls: 'text-emerald-700 dark:text-emerald-400' },
            { label: 'Duplicates', val: m.duplicatesDetected, cls: 'text-sky-600 dark:text-sky-400' },
            { label: 'Expired Removed', val: m.expiredListings, cls: 'text-rose-600 dark:text-rose-400' },
            { label: 'Sources Checked', val: m.sourcesChecked, cls: 'text-[#121A15] dark:text-white' },
            { label: 'Failed Jobs', val: m.failedJobs, cls: m.failedJobs > 0 ? 'text-rose-600' : 'text-emerald-600' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-[#FAF8F2] dark:bg-[#0E1612] border border-[#E6DFCE] dark:border-[#24322A] rounded-xl p-3"
            >
              <div className="text-[10px] font-medium text-[#5C665F] dark:text-[#98A69D]">{stat.label}</div>
              <div className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${stat.cls}`}>{stat.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 11-Category Coverage Grid */}
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white">
            11-Category Discovery Coverage (Target: 10 Verified / Category)
          </h3>
          {m.pendingApprovals > 0 && (
            <button
              type="button"
              onClick={handleBatchApprove}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Approve Verified Batch (Up to 10/Cat)</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {overview.departmentBreakdown.map((dept) => (
            <div
              key={dept.department_slug}
              className="p-3 rounded-xl border border-[#E6DFCE] dark:border-[#24322A] bg-[#FAF8F2] dark:bg-[#0E1612] flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#121A15] dark:text-white truncate">{dept.department_name}</div>
                <div className="text-[10px] text-[#5C665F] dark:text-[#98A69D] font-mono tabular-nums">
                  Live: {dept.approved_count}/10 · Queue: {dept.pending_count}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRunDiscovery(dept.department_slug)}
                disabled={Boolean(runningDept)}
                className="px-2 py-1 rounded-md bg-white dark:bg-[#18241E] border border-[#D8CEB8] dark:border-[#2A3B32] text-[10px] font-semibold hover:border-[#C59B38] whitespace-nowrap shrink-0"
              >
                {runningDept === dept.department_slug ? '...' : 'Discover'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#EAECE3] dark:bg-[#141D18] rounded-xl overflow-x-auto">
        {(
          [
            ['pending', `Pending Approval Queue (${overview.pendingItems.length})`],
            ['approved', `Approved Discoveries (${overview.approvedItems.length})`],
            ['sources', `Sources & Robots.txt (${overview.sources.length})`],
            ['runs', `Discovery Runs (${overview.recentRuns.length})`],
            ['analytics', 'Analytics & Audit'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setActiveSubTab(k)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              activeSubTab === k
                ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white font-semibold shadow-xs'
                : 'text-[#525D55] dark:text-[#A3B1A8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {(activeSubTab === 'pending' || activeSubTab === 'approved') && (
        <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F1EA] dark:bg-[#0E1612] border-b border-[#DCE0D5] dark:border-[#24322A] text-[11px] uppercase text-[#5C665F] dark:text-[#98A69D]">
                <tr>
                  <th className="py-3 px-4">Item &amp; Department</th>
                  <th className="py-3 px-4">Price</th>
                  <th className="py-3 px-4">External Source</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEAE0] dark:divide-[#24322A]">
                {(activeSubTab === 'pending' ? overview.pendingItems : overview.approvedItems).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#5C665F] dark:text-[#98A69D]">
                      {activeSubTab === 'pending'
                        ? 'No items waiting in approval queue. Click "Run Daily Discovery Now" above to index live finds.'
                        : 'No approved discoveries yet.'}
                    </td>
                  </tr>
                ) : (
                  (activeSubTab === 'pending' ? overview.pendingItems : overview.approvedItems).map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAF8F2] dark:hover:bg-[#18231D]">
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-[#121A15] dark:text-white line-clamp-1">{item.title}</div>
                        <div className="text-[10px] text-[#5C665F] dark:text-[#98A69D]">
                          {item.department_name} · {item.location} · {item.listing_type}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        {item.price_display}
                      </td>
                      <td className="py-3 px-4">
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F291E] dark:text-[#E2BC5B] font-medium hover:underline"
                        >
                          <span>{item.source_name}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5 text-[10px]">
                          <span className={item.source_verified ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-amber-600'}>
                            {item.source_verified ? `HTTP ${item.http_status} OK` : 'Grounded Only'}
                          </span>
                          {item.invite_sent_at && <span className="text-sky-600">Invite logged</span>}
                          {item.seller_verification_requested && <span className="text-amber-600">Verify requested</span>}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {activeSubTab === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={busyActionId === item.id}
                                onClick={() => handleModerate(item, 'approve')}
                                title="Approve & Publish"
                                className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyActionId === item.id}
                                onClick={() => handleModerate(item, 'duplicate')}
                                className="px-2 py-1 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-semibold"
                              >
                                Duplicate
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={() => handleModerate(item, 'verify_seller')}
                            title="Request Seller Verification"
                            className="p-1.5 rounded border border-[#DCE0D5] dark:border-[#24322A] hover:border-[#C59B38]"
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={() => handleModerate(item, 'invite_seller')}
                            title="Invite Original Seller"
                            className="p-1.5 rounded border border-[#DCE0D5] dark:border-[#24322A] hover:border-[#C59B38]"
                          >
                            <Mail className="w-3.5 h-3.5 text-[#9E7823]" />
                          </button>
                          <button
                            type="button"
                            disabled={busyActionId === item.id}
                            onClick={() => handleModerate(item, activeSubTab === 'pending' ? 'reject' : 'expire')}
                            title={activeSubTab === 'pending' ? 'Reject' : 'Mark Expired'}
                            className="p-1.5 rounded border border-rose-300 dark:border-rose-900 text-rose-600 hover:bg-rose-500/10"
                          >
                            {activeSubTab === 'pending' ? <X className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'sources' && (
        <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F1EA] dark:bg-[#0E1612] border-b border-[#DCE0D5] dark:border-[#24322A] text-[11px] uppercase text-[#5C665F]">
                <tr>
                  <th className="py-3 px-4">Source Website</th>
                  <th className="py-3 px-4">Country / Focus</th>
                  <th className="py-3 px-4">Robots.txt Compliance</th>
                  <th className="py-3 px-4">Checked / Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEAE0] dark:divide-[#24322A]">
                {overview.sources.map((src) => (
                  <tr key={src.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#121A15] dark:text-white">{src.name}</div>
                      <div className="text-[10px] font-mono text-[#5C665F]">{src.domain}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{src.country}</div>
                      <div className="text-[10px] text-[#5C665F]">{src.category_focus}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          src.robots_status === 'allowed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : src.robots_status === 'disallowed'
                              ? 'bg-rose-500/15 text-rose-700'
                              : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {src.robots_status}
                      </span>
                      <div className="text-[10px] text-[#5C665F] mt-0.5">{src.robots_rules_summary || 'Not probed yet'}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {src.total_checked} checked / {src.total_verified} verified
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'runs' && (
        <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F1EA] dark:bg-[#0E1612] border-b border-[#DCE0D5] dark:border-[#24322A] text-[11px] uppercase text-[#5C665F]">
                <tr>
                  <th className="py-3 px-4">Run ID &amp; Trigger</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4">Results</th>
                  <th className="py-3 px-4">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEAE0] dark:divide-[#24322A]">
                {overview.recentRuns.map((run) => (
                  <tr key={run.id}>
                    <td className="py-3 px-4">
                      <div className="font-mono text-[11px] font-semibold">{run.id}</div>
                      <div className="text-[10px] text-[#5C665F]">{run.trigger_type} · {run.started_at}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          run.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : run.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-700'
                              : 'bg-amber-500/15 text-amber-700'
                        }`}
                      >
                        {run.status === 'completed' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                        <span>{run.status}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono">{run.department_filter}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      +{run.items_verified} verified / {run.items_found} found ({run.duplicates_skipped} dupes)
                    </td>
                    <td className="py-3 px-4 max-w-xs text-[11px] text-[#5C665F] dark:text-[#98A69D]">
                      {run.notes || run.error_summary || 'Completed'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C59B38]" />
              <span>Most Clicked Discoveries</span>
            </h3>
            {overview.mostClickedDiscoveries.length === 0 ? (
              <p className="text-xs text-[#5C665F]">No discovery clicks recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {overview.mostClickedDiscoveries.map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#F0ECE2] dark:border-[#24322A]"
                  >
                    <span className="truncate font-medium">{d.title}</span>
                    <span className="font-mono font-bold tabular-nums shrink-0 text-[#9E7823] dark:text-[#E2BC5B]">
                      {d.click_count} clicks
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white">
              Recent Search Queries &amp; Moderation Log
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {overview.mostSearchedProducts.slice(0, 10).map((s) => (
                <span
                  key={s.query}
                  className="px-2.5 py-1 rounded-md bg-[#FAF8F2] dark:bg-[#0E1612] border border-[#E6DFCE] dark:border-[#24322A] text-[11px] font-mono"
                >
                  {s.query} ({s.count})
                </span>
              ))}
            </div>
            <div className="pt-2 space-y-1.5">
              {overview.recentApprovals.slice(0, 6).map((a) => (
                <div key={a.id} className="text-[11px] text-[#5C665F] dark:text-[#98A69D] flex justify-between gap-2">
                  <span className="truncate">
                    <strong className="text-[#121A15] dark:text-white uppercase">{a.action}</strong> — {a.item_title || `#${a.discovery_item_id}`}
                  </span>
                  <span className="font-mono shrink-0">{a.admin_name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
