import {
  Activity,
  AlertTriangle,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Database,
  DollarSign,
  Globe,
  Lock,
  Mail,
  OctagonAlert,
  PackageSearch,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

export interface OmniverseCommandCenterProps {
  apiBase?: string;
  initialBearerToken?: string | null;
  onExit?: () => void;
}

type OmniverseSection =
  | 'overview'
  | 'products'
  | 'suppliers'
  | 'acquisition'
  | 'emails'
  | 'leads'
  | 'revenue'
  | 'queue'
  | 'settings';

export function OmniverseCommandCenter({
  apiBase = '/api/omniverse',
  initialBearerToken = null,
  onExit,
}: OmniverseCommandCenterProps) {
  const [token, setToken] = useState<string | null>(initialBearerToken);
  const [authState, setAuthState] = useState<{
    envAdminKeyConfigured: boolean;
    claimedAdminConfigured: boolean;
    requiresInitialSetup: boolean;
  } | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [section, setSection] = useState<OmniverseSection>('overview');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string>('');
  const [data, setData] = useState<any>(null);

  // Form states
  const [scoutUrl, setScoutUrl] = useState('');
  const [scoutCat, setScoutCat] = useState('electronics-gadgets');
  const [supName, setSupName] = useState('');
  const [supCountry, setSupCountry] = useState('Ethiopia');
  const [supSpec, setSupSpec] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supSource, setSupSource] = useState('');
  const [prosName, setProsName] = useState('');
  const [prosEmail, setProsEmail] = useState('');
  const [prosCat, setProsCat] = useState('Electronics');
  const [prosSource, setProsSource] = useState('');
  const [leadQuery, setLeadQuery] = useState('');
  const [leadBuyer, setLeadBuyer] = useState('');
  const [revTitle, setRevTitle] = useState('');
  const [revCounterparty, setRevCounterparty] = useState('');
  const [revAmount, setRevAmount] = useState('1500');
  const [revStream, setRevStream] = useState('featured_seller_service');
  const [budgetUsd, setBudgetUsd] = useState('0');
  const [emailLimit, setEmailLimit] = useState('15');

  const fetchAuthState = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/auth/state`);
      if (res.ok) {
        setAuthState(await res.json());
      }
    } catch {
      // ignore offline
    }
  }, [apiBase]);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setToken(null);
        setData(null);
        return;
      }
      const json = await res.json();
      setData(json);
      if (json.settings?.ai_daily_budget_usd !== undefined) setBudgetUsd(json.settings.ai_daily_budget_usd);
      if (json.settings?.email_daily_send_limit !== undefined) setEmailLimit(json.settings.email_daily_send_limit);
    } finally {
      setLoading(false);
    }
  }, [apiBase, token]);

  useEffect(() => {
    void fetchAuthState();
  }, [fetchAuthState]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (!token) return;
    const timer = setInterval(() => {
      void loadOverview();
    }, 15_000);
    return () => clearInterval(timer);
  }, [token, loadOverview]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const mode = authState?.requiresInitialSetup ? 'claim' : 'login';
    const res = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, passcode: passcodeInput }),
    });
    const d = await res.json();
    if (!res.ok) {
      setAuthError(d.error || 'Authentication failed.');
      return;
    }
    setToken(d.token);
    setPasscodeInput('');
    setNotice(mode === 'claim' ? 'Omniverse Admin key claimed and active in session.' : 'Signed in to Omniverse.');
  }

  async function callApi(path: string, method = 'POST', body?: Record<string, unknown>, successMsg?: string) {
    if (!token) return;
    const res = await fetch(`${apiBase}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(`Error: ${d.error || d.message || 'Operation failed'}`);
      return null;
    }
    if (successMsg) setNotice(successMsg);
    else if (d.message) setNotice(d.message);
    await loadOverview();
    return d;
  }

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-slate-800 bg-slate-900 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-emerald-400">FINDIT OMNIVERSE</p>
              <h1 className="text-xl font-semibold tracking-tight text-white">Autonomous Operations Access</h1>
            </div>
            <Lock className="w-5 h-5 text-slate-400" />
          </div>
          <p className="text-sm text-slate-400">
            {authState?.requiresInitialSetup
              ? 'First-run setup: choose an Administrator Passcode (min 8 characters) to lock Omniverse operations.'
              : 'Enter your Omniverse Admin passcode or server key to access live autonomous controls.'}
          </p>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                {authState?.requiresInitialSetup ? 'Set Admin Passcode (min 8 chars)' : 'Admin Passcode / Key'}
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            {authError && <p className="text-xs text-red-400">{authError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm font-semibold text-white transition-colors"
            >
              {authState?.requiresInitialSetup ? 'Claim Admin Access & Enter' : 'Unlock Omniverse'}
            </button>
          </form>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="w-full py-2 text-xs text-slate-400 hover:text-white transition-colors"
            >
              Return to Marketplace
            </button>
          )}
        </div>
      </div>
    );
  }

  const factoryState = data?.settings?.factory_state || 'paused';
  const emergencyStop = data?.settings?.emergency_stop === '1';
  const analytics = data?.analytics;
  const revenue = analytics?.revenue;
  const workers = data?.workers || [];
  const agents = data?.agents || [];

  const navItems: Array<{ id: OmniverseSection; label: string; icon: typeof Activity }> = [
    { id: 'overview', label: 'Factory Overview', icon: Activity },
    { id: 'products', label: 'Product Scout & Listings', icon: PackageSearch },
    { id: 'suppliers', label: 'Suppliers Network', icon: Building2 },
    { id: 'acquisition', label: 'Seller Acquisition', icon: Users },
    { id: 'emails', label: 'Email Operations', icon: Mail },
    { id: 'leads', label: 'Buyer Lead Matching', icon: ClipboardCheck },
    { id: 'revenue', label: 'Revenue Center', icon: DollarSign },
    { id: 'queue', label: 'Workers & Queue', icon: Database },
    { id: 'settings', label: 'Security & Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Sidebar (240px desktop) */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/70 p-4 flex flex-col gap-6">
        <div className="flex items-center justify-between px-2">
          <div>
            <div className="text-sm font-bold tracking-tight text-white whitespace-nowrap">FINDIT OMNIVERSE</div>
            <div className="text-xs text-slate-400">Autonomous Operations</div>
          </div>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded border border-slate-800 whitespace-nowrap"
            >
              Marketplace
            </button>
          )}
        </div>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-auto hidden lg:block border-t border-slate-800 pt-4 px-2 space-y-1 text-xs text-slate-400">
          <div>Namespace: findit_omniverse.db</div>
          <div>Legacy DB: Read-Only</div>
          <div className="font-mono tabular-nums">
            AI Budget Cap: ${Number(data?.settings?.ai_daily_budget_usd || 0).toFixed(2)} USD
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="border-b border-slate-800 bg-slate-900/40 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-400">Operations</span>
            <span className="text-slate-600">/</span>
            <span className="font-semibold text-white">
              {navItems.find((n) => n.id === section)?.label}
            </span>
            <span className="text-slate-600">·</span>
            <span
              className={`font-mono text-xs font-medium ${
                emergencyStop
                  ? 'text-red-400'
                  : factoryState === 'running'
                    ? 'text-emerald-400'
                    : 'text-amber-400'
              }`}
            >
              {emergencyStop ? 'EMERGENCY STOPPED' : factoryState === 'running' ? 'RUNNING 24/7' : 'PAUSED'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => callApi('/factory/control', 'POST', { action: 'start' }, 'Factory started.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Start Factory</span>
            </button>
            <button
              type="button"
              onClick={() => callApi('/factory/control', 'POST', { action: 'pause' }, 'Factory paused.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
            <button
              type="button"
              onClick={() => callApi('/factory/control', 'POST', { action: 'resume' }, 'Factory resumed.')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Resume</span>
            </button>
            <button
              type="button"
              onClick={() =>
                callApi('/factory/control', 'POST', { action: 'emergency_stop' }, 'Emergency stop activated.')
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>Emergency Stop</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        {notice && (
          <div className="mx-6 mt-4 px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-200 flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-slate-400 hover:text-white">
              Dismiss
            </button>
          </div>
        )}

        <main className="p-6 space-y-6">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Products Discovered</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums mt-1">
                    {analytics?.products?.total ?? 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {analytics?.products?.pending_approval ?? 0} awaiting approval
                  </div>
                </div>
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Suppliers &amp; Prospects</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums mt-1">
                    {(analytics?.suppliers?.total ?? 0) + (analytics?.prospects?.total ?? 0)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {analytics?.suppliers?.total ?? 0} suppliers · {analytics?.prospects?.total ?? 0} prospects
                  </div>
                </div>
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Outreach &amp; Inquiries</div>
                  <div className="text-2xl font-mono font-semibold tabular-nums mt-1">
                    {analytics?.leads?.total ?? 0} leads
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                    {analytics?.emails?.sent_count ?? 0} sent · {analytics?.emails?.awaiting_approval ?? 0} drafts
                  </div>
                </div>
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Collected vs Projected Revenue</div>
                  <div className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums mt-1">
                    {Number(revenue?.collectedEtb ?? 0).toLocaleString()} ETB
                  </div>
                  <div className="text-xs text-amber-400 mt-1 font-mono tabular-nums">
                    Projected pending: {Number(revenue?.projectedPendingEtb ?? 0).toLocaleString()} ETB
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 10 Agents Status Table */}
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                      <Bot className="w-4 h-4 text-emerald-400" />
                      10 Autonomous AI Employees
                    </h2>
                    <button
                      type="button"
                      onClick={() => callApi('/worker/run-cycle', 'POST', {}, 'Executed background worker cycle.')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
                    >
                      Run Worker Cycle Now
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Agent</th>
                          <th className="py-2 pr-3 font-medium">Department</th>
                          <th className="py-2 pr-3 font-medium text-right">Runs</th>
                          <th className="py-2 font-medium text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {agents.map((a: any) => (
                          <tr key={a.agent_key} className="hover:bg-slate-800/30">
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-slate-100">{a.display_name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {a.status} · {a.schedule_minutes}m cadence
                              </div>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-400">{a.department}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                              {a.successful_runs}/{a.total_runs}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  callApi(
                                    '/tasks',
                                    'POST',
                                    {
                                      agentKey: a.agent_key,
                                      taskType: 'manual_trigger',
                                      title: `Manual run: ${a.display_name}`,
                                    },
                                    `Queued task for ${a.display_name}`
                                  )
                                }
                                className="px-2.5 py-1 rounded border border-slate-700 hover:border-slate-500 text-[11px] text-slate-200 whitespace-nowrap"
                              >
                                Queue Run
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Read-Only Legacy Marketplace & Cloud Worker Snapshot */}
                <div className="space-y-6">
                  <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-white">System Health &amp; Reconciliation</h2>
                      <button
                        type="button"
                        onClick={() => callApi('/reconciliation', 'POST', {}, 'Daily reconciliation completed.')}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500 text-xs text-slate-200"
                      >
                        Run Reconciliation
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-400">Tasks Completed</div>
                        <div className="font-mono text-lg tabular-nums mt-0.5">{analytics?.tasks?.completed ?? 0}</div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-400">Queued / Dead Letter</div>
                        <div className="font-mono text-lg tabular-nums mt-0.5">
                          {(analytics?.tasks?.queued ?? 0) + (analytics?.tasks?.retry_wait ?? 0)} /{' '}
                          {analytics?.tasks?.dead_letter ?? 0}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-400">AI Operating Cost</div>
                        <div className="font-mono text-lg tabular-nums mt-0.5">
                          ${Number(revenue?.operatingCostUsd ?? 0).toFixed(4)}
                        </div>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-slate-400">Legacy Marketplace (Read-Only)</div>
                        <div className="font-mono text-lg tabular-nums mt-0.5">
                          {analytics?.marketplaceSnapshot?.approvedProducts ?? 0} live items
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-3">
                    <h2 className="text-sm font-semibold text-white">Active Cloud Workers ({workers.length})</h2>
                    {workers.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        No worker heartbeat recorded yet. Click Start Factory or Run Worker Cycle Now to start processing.
                      </p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {workers.map((w: any) => (
                          <div
                            key={w.worker_id}
                            className="flex items-center justify-between border border-slate-800 rounded-lg p-3 bg-slate-950"
                          >
                            <div>
                              <div className="font-mono text-slate-200">{w.worker_id}</div>
                              <div className="text-slate-500">
                                PID {w.pid} · Last heartbeat {w.last_heartbeat_at}
                              </div>
                            </div>
                            <span className="font-mono text-emerald-400">{w.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS & LISTING PRODUCTION */}
          {section === 'products' && (
            <div className="space-y-6">
              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">Scout Permitted Public Product URL</h2>
                    <p className="text-xs text-slate-400">
                      Fetches public HTML metadata into pending review queue. Never alters existing marketplace catalog.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => callApi('/products/prepare-listings', 'POST', {}, 'Prepared English/Amharic listing drafts.')}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white"
                    >
                      Generate Bilingual Copy &amp; SEO
                    </button>
                    <button
                      type="button"
                      onClick={() => callApi('/products/batch-approve', 'POST', {}, 'Approved all verified bilingual drafts.')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white"
                    >
                      Approve All Prepared
                    </button>
                  </div>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await callApi('/products/scout-url', 'POST', { url: scoutUrl, categorySlug: scoutCat });
                    setScoutUrl('');
                  }}
                  className="flex flex-wrap gap-3"
                >
                  <input
                    type="url"
                    required
                    value={scoutUrl}
                    onChange={(e) => setScoutUrl(e.target.value)}
                    placeholder="https://example.com/public-product-page"
                    className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <input
                    value={scoutCat}
                    onChange={(e) => setScoutCat(e.target.value)}
                    placeholder="Category slug"
                    className="w-48 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                  >
                    Scout Public URL
                  </button>
                </form>
              </div>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Discovered Products &amp; Approval Queue ({(data?.products || []).length})
                </h3>
                {(data?.products || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">
                    No discovered Omniverse products staged yet. Enter a public URL above to test scouting.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Product</th>
                          <th className="py-2 pr-3">Source</th>
                          <th className="py-2 pr-3 text-right">Listed Price</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Owner Decision</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(data?.products || []).map((p: any) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-white">{p.title}</div>
                              {p.title_am && <div className="text-[11px] text-slate-400">{p.title_am}</div>}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-400">{p.source_name}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                              {p.listed_price ? `${p.listed_price} ${p.currency}` : 'Price unverified'}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-slate-300">{p.approval_status}</td>
                            <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => callApi(`/products/${p.id}/decision`, 'POST', { decision: 'approved' })}
                                className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px]"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => callApi(`/products/${p.id}/decision`, 'POST', { decision: 'rejected' })}
                                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-red-700 text-slate-200 text-[11px]"
                              >
                                Reject
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Autonomous SEO Opportunities ({(data?.seoOpportunities || []).length})
                </h3>
                {(data?.seoOpportunities || []).length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Run a worker cycle to analyze unmet buyer demand and generate bilingual SEO opportunities.
                  </p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {(data?.seoOpportunities || []).map((seo: any) => (
                      <div key={seo.id} className="border border-slate-800 rounded-lg p-3 bg-slate-950 flex flex-wrap justify-between gap-2">
                        <div>
                          <div className="font-medium text-white">{seo.recommended_title_en}</div>
                          <div className="text-[11px] text-slate-400">{seo.recommended_title_am}</div>
                          <div className="text-slate-500 mt-0.5">{seo.content_outline}</div>
                        </div>
                        <span className="font-mono text-emerald-400 shrink-0">Demand: {seo.demand_count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUPPLIERS */}
          {section === 'suppliers' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await callApi(
                    '/suppliers',
                    'POST',
                    {
                      companyName: supName,
                      country: supCountry,
                      specialization: supSpec,
                      publicEmail: supEmail,
                      contactSource: supSource || 'Verified Business Registry',
                    },
                    'Supplier saved to Omniverse directory.'
                  );
                  setSupName('');
                  setSupSpec('');
                  setSupEmail('');
                }}
                className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 grid grid-cols-1 md:grid-cols-6 gap-3 text-xs"
              >
                <input
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Supplier Company *"
                  className="md:col-span-2 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  required
                  value={supCountry}
                  onChange={(e) => setSupCountry(e.target.value)}
                  placeholder="Country"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  required
                  value={supSpec}
                  onChange={(e) => setSupSpec(e.target.value)}
                  placeholder="Specialization *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  type="email"
                  value={supEmail}
                  onChange={(e) => setSupEmail(e.target.value)}
                  placeholder="Public Business Email"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
                >
                  Save Supplier
                </button>
                <input
                  required
                  value={supSource}
                  onChange={(e) => setSupSource(e.target.value)}
                  placeholder="Public Contact Source URL / Registry *"
                  className="md:col-span-6 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
              </form>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Global Supplier Network ({(data?.suppliers || []).length})
                </h3>
                {(data?.suppliers || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No suppliers logged yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Company</th>
                          <th className="py-2 pr-3">Country</th>
                          <th className="py-2 pr-3">Specialization</th>
                          <th className="py-2 pr-3">Public Contact</th>
                          <th className="py-2">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(data?.suppliers || []).map((s: any) => (
                          <tr key={s.id}>
                            <td className="py-2.5 pr-3 font-medium text-white">{s.company_name}</td>
                            <td className="py-2.5 pr-3 text-slate-300">{s.country}</td>
                            <td className="py-2.5 pr-3 text-slate-400">{s.specialization}</td>
                            <td className="py-2.5 pr-3 font-mono text-slate-300">{s.public_email || s.public_phone || '—'}</td>
                            <td className="py-2.5 text-slate-400">{s.contact_source}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACQUISITION */}
          {section === 'acquisition' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await callApi(
                    '/prospects',
                    'POST',
                    {
                      companyName: prosName,
                      contactEmail: prosEmail,
                      productCategory: prosCat,
                      contactSource: prosSource || 'Public Commercial Directory',
                    },
                    'Prospect added to DISCOVERED stage.'
                  );
                  setProsName('');
                  setProsEmail('');
                }}
                className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
              >
                <input
                  required
                  value={prosName}
                  onChange={(e) => setProsName(e.target.value)}
                  placeholder="Business Name *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  type="email"
                  required
                  value={prosEmail}
                  onChange={(e) => setProsEmail(e.target.value)}
                  placeholder="Public Business Email *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  value={prosCat}
                  onChange={(e) => setProsCat(e.target.value)}
                  placeholder="Category"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  required
                  value={prosSource}
                  onChange={(e) => setProsSource(e.target.value)}
                  placeholder="Public Source *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
                >
                  Add Prospect
                </button>
              </form>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Seller Acquisition Pipeline ({(data?.prospects || []).length})
                </h3>
                {(data?.prospects || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No commercial prospects registered yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Business</th>
                          <th className="py-2 pr-3">Email</th>
                          <th className="py-2 pr-3">Pipeline Stage</th>
                          <th className="py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(data?.prospects || []).map((p: any) => (
                          <tr key={p.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-white">{p.company_name}</div>
                              <div className="text-[11px] text-slate-400">{p.product_category}</div>
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-slate-300">{p.contact_email || '—'}</td>
                            <td className="py-2.5 pr-3 font-mono text-emerald-400">{p.pipeline_stage}</td>
                            <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                              {p.contact_email && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    callApi('/campaigns/prepare', 'POST', {
                                      prospectId: p.id,
                                      recipientEmail: p.contact_email,
                                      recipientName: p.company_name,
                                      productCategory: p.product_category,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                                >
                                  Prepare Invite Draft
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  callApi(`/prospects/${p.id}/stage`, 'PATCH', { stage: 'VERIFIED' })
                                }
                                className="px-2.5 py-1 rounded border border-slate-700 text-[11px] text-slate-300"
                              >
                                Mark Verified
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EMAIL OPERATIONS */}
          {section === 'emails' && (
            <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Approval-Gated Email Campaigns ({(data?.campaigns || []).length})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Every outbound invitation includes an unsubscribe token, checks the suppression list, respects the daily send cap, and requires explicit owner approval.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => callApi('/campaigns/batch-approve-send', 'POST', {})}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-xs font-semibold text-white whitespace-nowrap"
                >
                  Approve &amp; Send Eligible
                </button>
              </div>
              {(data?.campaigns || []).length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No email campaigns staged yet. Prepare an invite draft from Seller Acquisition.
                </p>
              ) : (
                <div className="space-y-3">
                  {(data?.campaigns || []).map((c: any) => (
                    <div key={c.id} className="border border-slate-800 bg-slate-950 rounded-lg p-4 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white">{c.subject}</div>
                          <div className="text-slate-400 font-mono">
                            To: {c.recipient_email} · {c.campaign_uid} · Status: {c.status}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => callApi(`/campaigns/${c.id}/approve-send`, 'POST', {})}
                            disabled={c.status === 'sent' || c.status === 'suppressed'}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-40"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Approve &amp; Send</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => callApi(`/campaigns/${c.id}/event`, 'POST', { kind: 'bounce' })}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300"
                          >
                            Log Bounce
                          </button>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap text-[11px] text-slate-300 bg-slate-900 p-3 rounded border border-slate-800">
                        {c.body_text}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* BUYER LEAD MATCHING */}
          {section === 'leads' && (
            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await callApi('/leads/match', 'POST', { buyerName: leadBuyer || 'Buyer', queryOrNeed: leadQuery });
                  setLeadQuery('');
                  setLeadBuyer('');
                }}
                className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 flex flex-wrap gap-3 text-xs"
              >
                <input
                  value={leadBuyer}
                  onChange={(e) => setLeadBuyer(e.target.value)}
                  placeholder="Buyer Name"
                  className="w-48 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  required
                  value={leadQuery}
                  onChange={(e) => setLeadQuery(e.target.value)}
                  placeholder="Product need or buyer inquiry (matched against real inventory) *"
                  className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
                >
                  Match Live Inventory
                </button>
              </form>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Tracked Buyer Leads ({(data?.leads || []).length})
                </h3>
                {(data?.leads || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No Omniverse buyer leads matched yet.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {(data?.leads || []).map((l: any) => (
                      <div key={l.id} className="border border-slate-800 rounded-lg p-3 bg-slate-950 flex justify-between gap-4">
                        <div>
                          <div className="font-semibold text-white">
                            {l.buyer_name} · {l.query_or_need}
                          </div>
                          <div className="text-slate-400 mt-0.5">{l.recommendation_text}</div>
                        </div>
                        <span className="font-mono text-emerald-400 shrink-0">{l.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* REVENUE CENTER */}
          {section === 'revenue' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Actual Collected Revenue</div>
                  <div className="text-2xl font-mono font-semibold text-emerald-400 tabular-nums mt-1">
                    {Number(revenue?.collectedEtb ?? 0).toLocaleString()} ETB
                  </div>
                </div>
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Projected / Pending Approval</div>
                  <div className="text-2xl font-mono font-semibold text-amber-400 tabular-nums mt-1">
                    {Number(revenue?.projectedPendingEtb ?? 0).toLocaleString()} ETB
                  </div>
                </div>
                <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Net Collected After AI Costs</div>
                  <div className="text-2xl font-mono font-semibold text-white tabular-nums mt-1">
                    {Number(revenue?.netCollectedEtb ?? 0).toLocaleString()} ETB
                  </div>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await callApi('/revenue/proposals', 'POST', {
                    streamType: revStream,
                    title: revTitle,
                    counterpartyName: revCounterparty,
                    amountEtb: Number(revAmount),
                  });
                  setRevTitle('');
                  setRevCounterparty('');
                }}
                className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 text-xs"
              >
                <select
                  value={revStream}
                  onChange={(e) => setRevStream(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                >
                  <option value="featured_seller_service">Featured Seller Service</option>
                  <option value="supplier_referral">Supplier Referral</option>
                  <option value="affiliate_partnership">Affiliate Partnership</option>
                  <option value="business_lead_matching">Business Lead Matching</option>
                  <option value="premium_storefront_service">Premium Storefront</option>
                  <option value="sponsored_listing">Sponsored Listing</option>
                  <option value="business_advertising">Business Advertising</option>
                </select>
                <input
                  required
                  value={revTitle}
                  onChange={(e) => setRevTitle(e.target.value)}
                  placeholder="Proposal Title *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  required
                  value={revCounterparty}
                  onChange={(e) => setRevCounterparty(e.target.value)}
                  placeholder="Merchant / Partner *"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={revAmount}
                  onChange={(e) => setRevAmount(e.target.value)}
                  placeholder="Amount ETB"
                  className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
                >
                  Stage Revenue Proposal
                </button>
              </form>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Omniverse Monetization Ledger ({(revenue?.records || []).length})
                </h3>
                {(revenue?.records || []).length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No Omniverse revenue proposals recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3">Proposal</th>
                          <th className="py-2 pr-3">Partner</th>
                          <th className="py-2 pr-3 text-right">Amount</th>
                          <th className="py-2 pr-3">Classification</th>
                          <th className="py-2 text-right">Owner Approval</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {(revenue?.records || []).map((r: any) => (
                          <tr key={r.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-medium text-white">{r.title}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{r.stream_type}</div>
                            </td>
                            <td className="py-2.5 pr-3 text-slate-300">{r.counterparty_name}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white">
                              {Number(r.amount_etb).toLocaleString()} ETB
                            </td>
                            <td className="py-2.5 pr-3 font-mono">
                              <span
                                className={
                                  r.revenue_classification === 'collected'
                                    ? 'text-emerald-400'
                                    : r.revenue_classification === 'projected'
                                      ? 'text-amber-400'
                                      : 'text-slate-400'
                                }
                              >
                                {r.revenue_classification}
                              </span>
                            </td>
                            <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                              {r.approval_status === 'pending_owner_approval' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      callApi(`/revenue/${r.id}/decision`, 'POST', { decision: 'verify_collected' })
                                    }
                                    className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px]"
                                  >
                                    Approve &amp; Verify Paid
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => callApi(`/revenue/${r.id}/decision`, 'POST', { decision: 'reject' })}
                                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-red-700 text-slate-200 text-[11px]"
                                  >
                                    Reject
                                  </button>
                                </>
                              ) : (
                                <span className="font-mono text-slate-400">{r.approval_status}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WORKERS, TASK QUEUE & DEAD LETTER */}
          {section === 'queue' && (
            <div className="space-y-6">
              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Persistent Task Queue ({(data?.tasks || []).length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Task UID</th>
                        <th className="py-2 pr-3">Agent</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3 text-right">Retries</th>
                        <th className="py-2">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {(data?.tasks || []).map((t: any) => (
                        <tr key={t.id}>
                          <td className="py-2 pr-3 font-mono text-slate-200">{t.task_uid}</td>
                          <td className="py-2 pr-3 text-slate-300">{t.agent_key}</td>
                          <td className="py-2 pr-3 font-mono text-emerald-400">{t.status}</td>
                          <td className="py-2 pr-3 text-right font-mono tabular-nums">{t.retry_count}/{t.max_retries}</td>
                          <td className="py-2 text-slate-500 font-mono">{t.updated_at}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Dead-Letter Queue ({(data?.deadLetters || []).length})
                </h3>
                {(data?.deadLetters || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Zero permanently failed tasks in dead-letter queue.</p>
                ) : (
                  <div className="space-y-2 text-xs">
                    {(data?.deadLetters || []).map((dl: any) => (
                      <div key={dl.id} className="border border-red-900/60 bg-red-950/20 rounded-lg p-3">
                        <div className="font-mono text-red-300">
                          {dl.task_uid} · {dl.agent_key} ({dl.attempts} attempts)
                        </div>
                        <div className="text-slate-300 mt-1">{dl.error_message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-white mb-3">
                  Live Autonomous Execution Log ({(data?.auditLogs || []).length})
                </h3>
                {(data?.auditLogs || []).length === 0 ? (
                  <p className="text-xs text-slate-400">No execution logs recorded yet.</p>
                ) : (
                  <div className="space-y-1.5 text-xs max-h-72 overflow-y-auto">
                    {(data?.auditLogs || []).map((log: any) => (
                      <div key={log.id} className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-1.5">
                        <div className="truncate">
                          <span className="font-mono text-emerald-400">{log.actor}</span>{' '}
                          <span className="text-slate-300">{log.action}</span>{' '}
                          <span className="font-mono text-slate-500">({log.entity_id})</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">{log.created_at}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECURITY, CREDENTIALS & BUDGET SETTINGS */}
          {section === 'settings' && (
            <div className="space-y-6">
              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <h2 className="text-sm font-semibold text-white">External Service Credential Status (Server-Side Only)</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  {(data?.credentials || []).map((cred: any) => (
                    <div
                      key={cred.service}
                      className="border border-slate-800 rounded-lg p-3.5 bg-slate-950 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-white">{cred.service}</div>
                        <div className="text-slate-400 mt-0.5">{cred.detail}</div>
                        <div className="font-mono text-[11px] text-slate-500 mt-1">{cred.envKeys.join(', ')}</div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-mono text-[11px] shrink-0 ${
                          cred.connected ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {cred.connected ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {cred.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await callApi(
                    '/settings',
                    'PATCH',
                    {
                      ai_daily_budget_usd: Number(budgetUsd),
                      email_daily_send_limit: Number(emailLimit),
                    },
                    'Cost & sending safety limits updated.'
                  );
                }}
                className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-4 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-300" />
                  <h3 className="text-sm font-semibold text-white">Zero-Budget &amp; Outreach Rate Guards</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 mb-1">Daily Paid AI Spend Cap (USD)</label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      value={budgetUsd}
                      onChange={(e) => setBudgetUsd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Daily Approved Email Cap</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={emailLimit}
                      onChange={(e) => setEmailLimit(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-mono"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 font-semibold text-white"
                >
                  Save Safety Limits
                </button>
              </form>

              <div className="border border-slate-800 bg-slate-900/50 rounded-xl p-5 space-y-3 text-xs">
                <h3 className="text-sm font-semibold text-white">24/7 Pipeline Automation Policies</h3>
                <p className="text-slate-400">
                  Cloud Scheduler / Cron wakeup endpoint: <span className="font-mono text-slate-200">POST /api/omniverse/cron/tick</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { key: 'auto_grounded_discovery', label: 'Auto Gemini Search-Grounded Discovery' },
                    { key: 'auto_prepare_campaigns', label: 'Auto-Draft Invitations for Verified Prospects' },
                    { key: 'auto_stage_revenue_proposals', label: 'Auto-Stage Projected Revenue Proposals' },
                    { key: 'auto_send_approved_emails', label: 'Auto-Send Emails When Credentials Connected' },
                  ].map((rule) => {
                    const enabled = data?.settings?.[rule.key] === '1';
                    return (
                      <button
                        key={rule.key}
                        type="button"
                        onClick={() =>
                          callApi(
                            '/settings',
                            'PATCH',
                            { [rule.key]: enabled ? '0' : '1' },
                            `${rule.label}: ${enabled ? 'Disabled' : 'Enabled'}`
                          )
                        }
                        className="flex items-center justify-between border border-slate-800 bg-slate-950 rounded-lg px-3.5 py-2.5 text-left"
                      >
                        <span className="text-slate-200">{rule.label}</span>
                        <span className={`font-mono ${enabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
