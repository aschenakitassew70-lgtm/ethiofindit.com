import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Clock,
  Compass,
  Database,
  Download,
  Flame,
  Globe,
  Lock,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import {
  syncAdminAnalyticsPolicy,
  syncAdminDailyAnalyticsSnapshot,
} from '../services/firestoreAnalytics';
import type { CurrencyCode, GatewayStatus, MarketplaceUser } from '../types/marketplace';
import type { MoneyRadarDateRange, MoneyRadarSummary } from '../types/moneyRadar';
import { EthiopiaVisitorMap } from './EthiopiaVisitorMap';
import { GoldWalletRadarSvg } from './MoneyRadarIcon';

interface MoneyRadarPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  gatewayStatus: GatewayStatus;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onAuthSuccess: (token: string, user: MarketplaceUser) => void;
  onOpenAuth: () => void;
  onBackToMarketplace: () => void;
  onOpenGrowthCommand?: () => void;
  onNotify: (msg: string) => void;
}

type RadarSectionTab =
  | 'all'
  | 'visitors'
  | 'search'
  | 'traffic'
  | 'geo'
  | 'funnel'
  | 'revenue'
  | 'opportunity'
  | 'privacy';

const RANGE_OPTIONS: Array<{ id: MoneyRadarDateRange; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: '90d', label: 'Last 90 Days' },
  { id: 'custom', label: 'Custom' },
];

const SECTION_TABS: Array<{ id: RadarSectionTab; label: string }> = [
  { id: 'all', label: 'Executive Overview' },
  { id: 'visitors', label: 'Live Visitors' },
  { id: 'search', label: 'Search Intelligence' },
  { id: 'traffic', label: 'Traffic & UTM' },
  { id: 'geo', label: 'Ethiopia Map' },
  { id: 'funnel', label: 'Behavior & Funnel' },
  { id: 'revenue', label: 'Money & Revenue' },
  { id: 'opportunity', label: 'Demand Radar' },
  { id: 'privacy', label: 'Privacy & GA4' },
];

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m > 0 ? `${m}m ${String(rem).padStart(2, '0')}s` : `${rem}s`;
}

function formatDelta(pct: number | null): string {
  if (pct === null) return 'No prior baseline';
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct}% vs prior`;
}

function HourlyTrafficChart({
  data,
}: {
  data: Array<{ hour: string; visitors: number; pageViews: number; searches: number }>;
}) {
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.visitors, d.pageViews, d.searches)));

  return (
    <div className="bg-[#0C1014] border border-[#C59B38]/25 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-[#FAF5E8]">
            Hourly Traffic, Page Views &amp; Search Activity
          </h3>
          <p className="text-xs text-[#9BA3AC]">
            24-hour UTC distribution derived from verified first-party events in the active range.
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-[#E2BC5B]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#E2BC5B]" />
            Page Views
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#34D399]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#34D399]" />
            Visitors
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#60A5FA]">
            <span className="w-2.5 h-2.5 rounded-xs bg-[#60A5FA]" />
            Searches
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[600px] h-44 flex items-end gap-1.5 pt-4 border-b border-white/10">
          {data.map((bucket) => {
            const pvH = bucket.pageViews > 0 ? Math.max(6, Math.round((bucket.pageViews / maxVal) * 100)) : 2;
            const visH = bucket.visitors > 0 ? Math.max(6, Math.round((bucket.visitors / maxVal) * 100)) : 2;
            const srchH = bucket.searches > 0 ? Math.max(6, Math.round((bucket.searches / maxVal) * 100)) : 2;

            return (
              <div
                key={bucket.hour}
                title={`${bucket.hour} — ${bucket.visitors} visitors, ${bucket.pageViews} views, ${bucket.searches} searches`}
                className="flex-1 flex flex-col items-center gap-1 group h-full justify-end"
              >
                <div className="w-full flex items-end justify-center gap-0.5 h-32">
                  <div
                    className="w-1.5 rounded-t-xs bg-[#E2BC5B]/85 group-hover:bg-[#FCE7A2] transition-all"
                    style={{ height: `${pvH}%` }}
                  />
                  <div
                    className="w-1.5 rounded-t-xs bg-[#34D399]/85 group-hover:bg-[#6EE7B7] transition-all"
                    style={{ height: `${visH}%` }}
                  />
                  <div
                    className="w-1.5 rounded-t-xs bg-[#60A5FA]/85 group-hover:bg-[#93C5FD] transition-all"
                    style={{ height: `${srchH}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono tabular-nums text-[#7C8591] group-hover:text-[#E2BC5B]">
                  {bucket.hour.slice(0, 2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function MoneyRadarPortal({
  user,
  authToken,
  gatewayStatus,
  currency,
  rates,
  onAuthSuccess,
  onOpenAuth,
  onBackToMarketplace,
  onOpenGrowthCommand,
  onNotify,
}: MoneyRadarPortalProps) {
  const isAdmin = Boolean(user && authToken && user.role === 'admin');

  // Inline Admin Sign-In form states (only used when unauthorized)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginPasscode, setLoginPasscode] = useState('');
  const [loginName, setLoginName] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard states
  const [range, setRange] = useState<MoneyRadarDateRange>('30d');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return d.toISOString().slice(0, 10);
  });
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [sectionTab, setSectionTab] = useState<RadarSectionTab>('all');
  const [summary, setSummary] = useState<MoneyRadarSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastFetchedAt, setLastFetchedAt] = useState<string>('');
  const [whoModalOpen, setWhoModalOpen] = useState(false);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [retentionInput, setRetentionInput] = useState(90);
  const [savingRetention, setSavingRetention] = useState(false);
  const [syncingFirestore, setSyncingFirestore] = useState(false);

  const fetchSummary = useCallback(
    async (silent = false) => {
      if (!authToken || user?.role !== 'admin') return;
      if (!silent) setLoading(true);
      setErrorMsg('');
      try {
        const params = new URLSearchParams({ range });
        if (range === 'custom') {
          params.set('from', customFrom);
          params.set('to', customTo);
        }
        const res = await fetch(`/api/admin/money-radar/summary?${params.toString()}`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || 'Could not load Money Radar intelligence.');
          return;
        }
        setSummary(data.summary);
        setRetentionInput(Number(data.summary?.privacyAndRetention?.retentionDays || 90));
        setLastFetchedAt(new Date().toLocaleTimeString());
        // Best-effort throttled sync to Firestore if Firebase admin session is active
        if (data.summary) {
          syncAdminDailyAnalyticsSnapshot(data.summary, false).catch(() => {});
        }
      } catch {
        setErrorMsg('Network error loading Money Radar metrics.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [authToken, user?.role, range, customFrom, customTo]
  );

  useEffect(() => {
    if (!isAdmin) return;
    fetchSummary(false);
  }, [isAdmin, fetchSummary]);

  useEffect(() => {
    if (!isAdmin || !autoRefresh) return;
    const interval = setInterval(() => {
      fetchSummary(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [isAdmin, autoRefresh, fetchSummary]);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const endpoint = gatewayStatus.adminClaimed ? '/api/auth/login' : '/api/auth/admin-claim';
      const body = gatewayStatus.adminClaimed
        ? { email: loginEmail, password: loginPassword }
        : { name: loginName || 'FINDIT Admin', email: loginEmail, password: loginPassword, passcode: loginPasscode };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Administrator authentication failed.');
        return;
      }
      if (data.user?.role !== 'admin') {
        onNotify('Access denied: Administrator privileges required for Money Radar.');
        return;
      }
      onAuthSuccess(data.token, data.user);
      onNotify('Money Radar Intelligence Unlocked.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleDownloadCsv() {
    if (!authToken || !isAdmin) return;
    setExportingCsv(true);
    try {
      const params = new URLSearchParams({ range });
      if (range === 'custom') {
        params.set('from', customFrom);
        params.set('to', customTo);
      }
      const res = await fetch(`/api/admin/money-radar/export.csv?${params.toString()}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        onNotify('Could not export CSV report.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `findit-money-radar-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Money Radar CSV report downloaded.');
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleSaveRetention(purgeNow: boolean) {
    if (!authToken || !isAdmin) return;
    setSavingRetention(true);
    try {
      const res = await fetch('/api/admin/money-radar/retention', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          retentionDays: retentionInput,
          purgeNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not update retention policy.');
        return;
      }
      await syncAdminAnalyticsPolicy({
        retentionDays: Number(data.retentionDays || retentionInput),
        ga4Enabled: Boolean(summary?.privacyAndRetention.ga4Configured),
      }).catch(() => {});
      onNotify(
        purgeNow
          ? `Retention set to ${data.retentionDays} days · Purged ${data.purgedEvents || 0} expired events.`
          : `Analytics retention policy updated to ${data.retentionDays} days.`
      );
      fetchSummary(true);
    } finally {
      setSavingRetention(false);
    }
  }

  async function handleForceFirestoreSync() {
    if (!summary) return;
    setSyncingFirestore(true);
    try {
      const res = await syncAdminDailyAnalyticsSnapshot(summary, true);
      if (res.synced) {
        onNotify('Compact daily analytics snapshot synced to Firestore.');
      } else {
        onNotify(res.reason || 'Sign in with verified Firebase Admin to sync Firestore snapshots.');
      }
    } catch {
      onNotify('Firestore sync requires verified Firebase Admin credentials.');
    } finally {
      setSyncingFirestore(false);
    }
  }

  const maxTrafficVisitors = useMemo(
    () => Math.max(1, ...(summary?.trafficSources || []).map((t) => t.visitors)),
    [summary?.trafficSources]
  );

  // Strict Admin Authorization Gate
  if (!isAdmin) {
    return (
      <div className="min-h-[82vh] bg-[#07090B] text-[#FAF5E8] py-12 px-4">
        <div className="max-w-lg mx-auto bg-[#0C1014] border border-[#C59B38]/35 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A9B4AD] hover:text-[#E2BC5B]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Marketplace</span>
            </button>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#E2BC5B]">
              <Lock className="w-3.5 h-3.5" />
              /admin/money-radar
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#141A1F] border border-[#C59B38]/45 flex items-center justify-center">
              <GoldWalletRadarSvg className="w-7 h-7" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-[#FAF5E8]">
                MONEY RADAR — Restricted Access
              </h1>
              <p className="text-xs text-[#9BA3AC]">
                Administrator authentication required. Ordinary visitors and sellers cannot access live traffic or financial intelligence.
              </p>
            </div>
          </div>

          {user && user.role !== 'admin' && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-xs text-amber-200">
              Currently signed in as <strong>{user.email}</strong> ({user.role}). Please sign in with an authorized Administrator account to access Money Radar.
            </div>
          )}

          <form onSubmit={handleAdminSignIn} className="space-y-3 text-xs">
            {!gatewayStatus.adminClaimed && (
              <div>
                <label className="block text-[#9BA3AC] mb-1">Administrator Name</label>
                <input
                  required
                  value={loginName}
                  onChange={(e) => setLoginName(e.target.value)}
                  placeholder="Marketplace Administrator"
                  className="w-full px-3.5 py-2.5 bg-[#07090B] border border-white/15 rounded-xl text-[#FAF5E8] outline-none focus:border-[#C59B38]"
                />
              </div>
            )}
            <div>
              <label className="block text-[#9BA3AC] mb-1">Administrator Email</label>
              <input
                required
                type="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@finditethio.com"
                className="w-full px-3.5 py-2.5 bg-[#07090B] border border-white/15 rounded-xl text-[#FAF5E8] outline-none focus:border-[#C59B38]"
              />
            </div>
            <div>
              <label className="block text-[#9BA3AC] mb-1">Password</label>
              <input
                required
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter administrator password"
                className="w-full px-3.5 py-2.5 bg-[#07090B] border border-white/15 rounded-xl text-[#FAF5E8] outline-none focus:border-[#C59B38]"
              />
            </div>
            {!gatewayStatus.adminClaimed && (
              <div>
                <label className="block text-[#9BA3AC] mb-1">Admin Setup Passcode</label>
                <input
                  required
                  type="password"
                  value={loginPasscode}
                  onChange={(e) => setLoginPasscode(e.target.value)}
                  placeholder="Enter admin setup passcode"
                  className="w-full px-3.5 py-2.5 bg-[#07090B] border border-white/15 rounded-xl text-[#FAF5E8] outline-none focus:border-[#C59B38]"
                />
              </div>
            )}

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={authSubmitting}
                className="flex-1 py-2.5 px-4 rounded-xl font-bold bg-gradient-to-r from-[#D4A93B] via-[#FCE7A2] to-[#C59B38] text-[#090B0D] hover:brightness-105 transition-all disabled:opacity-50"
              >
                {authSubmitting
                  ? 'Verifying Clearance...'
                  : gatewayStatus.adminClaimed
                    ? 'Unlock Money Radar'
                    : 'Activate Admin & Open Radar'}
              </button>
              <button
                type="button"
                onClick={onOpenAuth}
                className="py-2.5 px-4 rounded-xl font-semibold bg-[#161C22] border border-white/15 text-[#E5E7EB] hover:bg-[#1F272F]"
              >
                Account Modal
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const showSection = (id: RadarSectionTab) => sectionTab === 'all' || sectionTab === id;

  return (
    <div className="min-h-screen bg-[#07090B] text-[#FAF5E8] pb-20">
      {/* Top Financial Command Center Header */}
      <div className="border-b border-[#C59B38]/25 bg-[#0A0D10]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={onBackToMarketplace}
                  className="inline-flex items-center gap-1 text-[#A9B4AD] hover:text-[#E2BC5B]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Marketplace</span>
                </button>
                <span className="text-white/20">/</span>
                <span className="font-mono text-[#E2BC5B]">/admin/money-radar</span>
                <span className="text-white/20">·</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#34D399]">
                  <Activity className="w-3.5 h-3.5" />
                  <span>{autoRefresh ? 'Live Sync Active (15s)' : 'Auto-Refresh Paused'}</span>
                  {lastFetchedAt && <span className="text-[#8E96A0]">({lastFetchedAt})</span>}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#11161B] border border-[#C59B38]/50 flex items-center justify-center shrink-0">
                  <GoldWalletRadarSvg className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FAF5E8]">
                    MONEY RADAR — Live Traffic &amp; Business Intelligence
                  </h1>
                  <p className="text-xs text-[#9BA3AC]">
                    100% verified telemetry, buyer search intent, conversion funnel &amp; confirmed settlement revenue.
                  </p>
                </div>
              </div>
            </div>

            {/* Prominent Gold Evaluation CTA + Utility Controls */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setWhoModalOpen(true)}
                disabled={!summary}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-display font-bold tracking-wide bg-gradient-to-r from-[#C59B38] via-[#FCE7A2] to-[#D4A93B] text-[#090B0D] shadow-[0_0_24px_rgba(226,188,91,0.35)] hover:brightness-105 transition-all disabled:opacity-50 cursor-pointer"
              >
                <Users className="w-4 h-4 shrink-0" />
                <span>WHO IS VISITING MY WEBSITE?</span>
              </button>

              {onOpenGrowthCommand && (
                <button
                  type="button"
                  onClick={onOpenGrowthCommand}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#13181E] border border-[#C59B38]/35 text-[#E2BC5B] hover:bg-[#1B222A]"
                >
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Growth &amp; Sponsor Command</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={exportingCsv || !summary}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-[#13181E] border border-[#C59B38]/35 text-[#F2D57E] hover:bg-[#1B222A] disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportingCsv ? 'Exporting...' : 'Download CSV'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAutoRefresh((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium bg-[#13181E] border border-white/15 text-[#CBD2D9] hover:border-[#C59B38]/40"
                title={autoRefresh ? 'Pause 15s auto-refresh' : 'Resume 15s auto-refresh'}
              >
                {autoRefresh ? <Pause className="w-3.5 h-3.5 text-[#E2BC5B]" /> : <Play className="w-3.5 h-3.5 text-[#34D399]" />}
                <span>{autoRefresh ? 'Pause' : 'Live'}</span>
              </button>

              <button
                type="button"
                onClick={() => fetchSummary(false)}
                disabled={loading}
                aria-label="Refresh analytics now"
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium bg-[#13181E] border border-white/15 text-[#CBD2D9] hover:border-[#C59B38]/40 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#E2BC5B]' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Date Filters + Section Sub-Navigation */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRange(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    range === opt.id
                      ? 'bg-[#C59B38] text-[#090B0D] font-bold'
                      : 'bg-[#12161B] text-[#AEB6BF] border border-white/10 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {range === 'custom' && (
                <div className="flex items-center gap-1.5 ml-1">
                  <input
                    type="date"
                    value={customFrom}
                    onChange={(e) => setCustomFrom(e.target.value)}
                    className="px-2 py-1 text-xs font-mono bg-[#12161B] border border-white/15 rounded-lg text-white"
                  />
                  <span className="text-xs text-[#8E96A0]">to</span>
                  <input
                    type="date"
                    value={customTo}
                    onChange={(e) => setCustomTo(e.target.value)}
                    className="px-2 py-1 text-xs font-mono bg-[#12161B] border border-white/15 rounded-lg text-white"
                  />
                </div>
              )}
            </div>

            {summary && (
              <span className="text-[11px] font-mono text-[#9BA3AC]">
                Active Range: {summary.fromDate} → {summary.toDate} · Active Window: {summary.activityWindowMinutes}m
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {SECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors ${
                  sectionTab === tab.id
                    ? 'bg-[#192028] text-[#FCE7A2] border border-[#C59B38]/60 font-semibold'
                    : 'text-[#9BA3AC] hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Analytics Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-center justify-between">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => fetchSummary(false)}
              className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 font-semibold"
            >
              Retry
            </button>
          </div>
        )}

        {loading && !summary ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-xl bg-[#0C1014] border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : summary ? (
          <>
            {/* SECTION 1: TODAY'S LIVE VISITORS & ENGAGEMENT */}
            {showSection('visitors') && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#E2BC5B]" />
                    <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                      Live Visitors &amp; Session Benchmarks
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-[#9BA3AC]">
                    Active window: last {summary.activityWindowMinutes} minutes
                  </span>
                </div>

                {/* Top 4 Primary Live Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#0C1014] border border-[#C59B38]/30 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3AC]">
                      <span>Unique Visitors Today</span>
                      <UserCheck className="w-4 h-4 text-[#E2BC5B]" />
                    </div>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#FAF5E8]">
                      {summary.liveVisitors.uniqueVisitorsToday.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      Range total: {summary.liveVisitors.uniqueVisitorsInRange.toLocaleString()} unique
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-[#C59B38]/30 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3AC]">
                      <span>Total Sessions Today</span>
                      <Activity className="w-4 h-4 text-[#34D399]" />
                    </div>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#FAF5E8]">
                      {summary.liveVisitors.totalSessionsToday.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      Page views today: {summary.liveVisitors.totalPageViewsToday.toLocaleString()}
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-[#34D399]/35 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3AC]">
                      <span>Currently Active ({summary.activityWindowMinutes}m)</span>
                      <Flame className="w-4 h-4 text-[#34D399]" />
                    </div>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#34D399]">
                      {summary.liveVisitors.activeNow.toLocaleString()}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      New: {summary.liveVisitors.newVisitors} · Returning: {summary.liveVisitors.returningVisitors}
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-[#C59B38]/30 rounded-xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[#9BA3AC]">
                      <span>Avg Engagement &amp; Bounce</span>
                      <Clock className="w-4 h-4 text-[#E2BC5B]" />
                    </div>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#FAF5E8]">
                      {formatDuration(summary.liveVisitors.avgEngagementSec)}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      Engaged: {summary.liveVisitors.engagementRatePct}% · Bounce: {summary.liveVisitors.bounceRatePct}%
                    </p>
                  </div>
                </div>

                {/* Daily / Weekly / Monthly Period Comparisons */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    summary.liveVisitors.comparisons.daily,
                    summary.liveVisitors.comparisons.weekly,
                    summary.liveVisitors.comparisons.monthly,
                  ].map((cmp) => (
                    <div
                      key={cmp.label}
                      className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#E5E7EB]">{cmp.label}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            cmp.visitorDeltaPct === null
                              ? 'text-[#8E96A0]'
                              : cmp.visitorDeltaPct >= 0
                                ? 'text-[#34D399]'
                                : 'text-amber-400'
                          }`}
                        >
                          {formatDelta(cmp.visitorDeltaPct)}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 font-mono tabular-nums text-[11px]">
                        <div>
                          <span className="text-[#8E96A0] block">Visitors</span>
                          <span className="text-[#FAF5E8] font-bold">
                            {cmp.currentVisitors} / {cmp.previousVisitors}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#8E96A0] block">Sessions</span>
                          <span className="text-[#FAF5E8] font-bold">
                            {cmp.currentSessions} / {cmp.previousSessions}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#8E96A0] block">Confirmed Sales</span>
                          <span className="text-[#E2BC5B] font-bold">
                            {cmp.currentOrders} / {cmp.previousOrders}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Hourly Chart */}
                <HourlyTrafficChart data={summary.liveVisitors.hourlyTraffic} />
              </section>
            )}

            {/* SECTION 2: LIVE SEARCH INTELLIGENCE */}
            {showSection('search') && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#E2BC5B]" />
                    <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                      Live Search Intelligence (English &amp; Amharic)
                    </h2>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[#CBD2D9]">
                    <span>Total Searches: <strong className="text-[#E2BC5B]">{summary.searchIntelligence.totalSearches}</strong></span>
                    <span>Search-to-Click: <strong className="text-[#34D399]">{summary.searchIntelligence.overallSearchToClickPct}%</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Top Search Phrases Table */}
                  <div className="lg:col-span-8 bg-[#0C1014] border border-[#C59B38]/25 rounded-xl overflow-hidden">
                    <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                        Exact Search Queries &amp; Conversion Rate
                      </h3>
                      <span className="text-[11px] font-mono text-[#8E96A0]">Top 30 anonymized phrases</span>
                    </div>
                    {summary.searchIntelligence.topPhrases.length === 0 ? (
                      <div className="p-8 text-center text-xs text-[#8E96A0]">
                        No marketplace searches recorded in this date range yet.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#090C0F] text-[#9BA3AC] font-mono text-[11px] border-b border-white/10">
                            <tr>
                              <th className="px-4 py-2.5">Search Phrase</th>
                              <th className="px-3 py-2.5">Lang</th>
                              <th className="px-3 py-2.5 text-right">Searches</th>
                              <th className="px-3 py-2.5 text-right">Active Matches</th>
                              <th className="px-3 py-2.5 text-right">Zero-Result</th>
                              <th className="px-4 py-2.5 text-right">Search→Click</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                            {summary.searchIntelligence.topPhrases.slice(0, 15).map((row) => (
                              <tr key={row.phrase} className="hover:bg-white/[0.02]">
                                <td className="px-4 py-2.5 font-sans font-medium text-[#FAF5E8]">
                                  {row.phrase}
                                </td>
                                <td className="px-3 py-2.5 uppercase text-[10px] text-[#D4B059]">
                                  {row.scriptType}
                                </td>
                                <td className="px-3 py-2.5 text-right text-[#E2BC5B] font-semibold">
                                  {row.searches}
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                  <span className={row.activeMatchingListings === 0 ? 'text-amber-400 font-bold' : 'text-[#CBD2D9]'}>
                                    {row.activeMatchingListings}
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-right">
                                  <span className={row.zeroResultCount > 0 ? 'text-red-400' : 'text-[#6B7280]'}>
                                    {row.zeroResultCount}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right text-[#34D399]">
                                  {row.searchToClickPct}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Right Column: Brands, Categories & Zero-Result Supply Gaps */}
                  <div className="lg:col-span-4 space-y-4">
                    <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2.5">
                      <h4 className="font-display text-sm font-bold text-[#FAF5E8]">
                        Most Searched Brands &amp; Categories
                      </h4>
                      <div className="space-y-1.5 text-xs">
                        {summary.searchIntelligence.mostSearchedBrands.length === 0 &&
                        summary.searchIntelligence.mostSearchedCategories.length === 0 ? (
                          <p className="text-[#8E96A0]">Waiting for search volume.</p>
                        ) : (
                          <>
                            {summary.searchIntelligence.mostSearchedBrands.slice(0, 4).map((b) => (
                              <div key={b.brand} className="flex justify-between">
                                <span className="text-[#CBD2D9]">Brand: {b.brand}</span>
                                <span className="font-mono tabular-nums text-[#E2BC5B]">{b.searches}</span>
                              </div>
                            ))}
                            {summary.searchIntelligence.mostSearchedCategories.slice(0, 4).map((c) => (
                              <div key={c.categorySlug} className="flex justify-between">
                                <span className="text-[#9BA3AC] truncate pr-2">{c.categoryName}</span>
                                <span className="font-mono tabular-nums text-[#34D399]">{c.searches}</span>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="bg-[#0C1014] border border-amber-500/30 rounded-xl p-4 space-y-2.5">
                      <h4 className="font-display text-sm font-bold text-amber-300">
                        Zero-Result &amp; Unmatched Searches
                      </h4>
                      {summary.searchIntelligence.noListingSearches.length === 0 &&
                      summary.searchIntelligence.zeroResultSearches.length === 0 ? (
                        <p className="text-xs text-[#8E96A0]">
                          All tracked search queries currently match active listings.
                        </p>
                      ) : (
                        <div className="space-y-1.5 text-xs">
                          {summary.searchIntelligence.noListingSearches.slice(0, 6).map((item) => (
                            <div key={item.phrase} className="flex items-center justify-between gap-2">
                              <span className="text-[#FDE68A] truncate">{item.phrase}</span>
                              <span className="font-mono tabular-nums text-amber-300 shrink-0">
                                {item.searches}× (0 listings)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2.5">
                      <h4 className="font-display text-sm font-bold text-[#FAF5E8]">
                        Most Searched Matching Products
                      </h4>
                      {summary.searchIntelligence.mostSearchedProducts.length === 0 ? (
                        <p className="text-xs text-[#8E96A0]">No matching product search demand yet.</p>
                      ) : (
                        <div className="space-y-1.5 text-xs">
                          {summary.searchIntelligence.mostSearchedProducts.slice(0, 5).map((mp) => (
                            <div key={mp.productId} className="flex items-center justify-between gap-2">
                              <span className="text-[#D5DCE2] truncate">{mp.title}</span>
                              <span className="font-mono tabular-nums text-[#E2BC5B] shrink-0">
                                {mp.searches} ({mp.activeStock} stock)
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 3: TRAFFIC SOURCE INTELLIGENCE & UTM */}
            {showSection('traffic') && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Compass className="w-4 h-4 text-[#E2BC5B]" />
                  <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                    Traffic Source &amp; UTM Attribution Intelligence
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 bg-[#0C1014] border border-[#C59B38]/25 rounded-xl p-5 space-y-3">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                      Acquisition Channels (Visitors, Share &amp; Conversion Rate)
                    </h3>
                    <div className="space-y-3">
                      {summary.trafficSources.map((src) => {
                        const barWidth =
                          src.visitors > 0
                            ? Math.max(6, Math.round((src.visitors / maxTrafficVisitors) * 100))
                            : 0;
                        return (
                          <div key={src.source} className="space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#FAF5E8]">{src.source}</span>
                              <div className="flex items-center gap-3 font-mono tabular-nums text-[11px]">
                                <span className="text-[#CBD2D9]">{src.visitors} visitors</span>
                                <span className="text-[#E2BC5B]">{src.pctOfTotal}%</span>
                                <span className="text-[#34D399]">{src.conversionRatePct}% conv</span>
                              </div>
                            </div>
                            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-[#8E6714] via-[#C59B38] to-[#FCE7A2]"
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5 bg-[#0C1014] border border-white/10 rounded-xl p-5 space-y-3">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                      UTM Campaign Performance
                    </h3>
                    <p className="text-xs text-[#9BA3AC]">
                      Tracks <code className="font-mono text-[#E2BC5B]">utm_source</code>,{' '}
                      <code className="font-mono text-[#E2BC5B]">utm_medium</code>, and{' '}
                      <code className="font-mono text-[#E2BC5B]">utm_campaign</code> links.
                    </p>
                    {summary.campaigns.length === 0 ? (
                      <div className="p-5 rounded-lg bg-[#07090B] border border-white/5 text-xs text-[#8E96A0]">
                        No tagged UTM campaign traffic detected in this date window. Share marketplace links with{' '}
                        <code className="text-[#CBD2D9]">?utm_source=tiktok&amp;utm_medium=social&amp;utm_campaign=launch</code> to measure ROI.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="text-[11px] font-mono text-[#8E96A0] border-b border-white/10">
                            <tr>
                              <th className="py-2 pr-2">Campaign / Source</th>
                              <th className="py-2 px-2 text-right">Visitors</th>
                              <th className="py-2 px-2 text-right">Leads</th>
                              <th className="py-2 pl-2 text-right">Conv</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                            {summary.campaigns.map((c, idx) => (
                              <tr key={`${c.utmSource}-${c.utmCampaign}-${idx}`}>
                                <td className="py-2 pr-2 font-sans text-[#FAF5E8]">
                                  {c.utmCampaign || '(no campaign)'}
                                  <span className="block text-[10px] font-mono text-[#8E96A0]">
                                    {c.utmSource || 'direct'} / {c.utmMedium || 'none'}
                                  </span>
                                </td>
                                <td className="py-2 px-2 text-right text-[#CBD2D9]">{c.visitors}</td>
                                <td className="py-2 px-2 text-right text-[#E2BC5B]">{c.leads}</td>
                                <td className="py-2 pl-2 text-right text-[#34D399]">{c.conversionRatePct}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 4: GEOGRAPHICAL VISITOR MAP */}
            {showSection('geo') && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#E2BC5B]" />
                  <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                    Geographical Visitor Intelligence
                  </h2>
                </div>
                <EthiopiaVisitorMap
                  cities={summary.geography.ethiopiaCities}
                  internationalVisitors={summary.geography.internationalVisitors}
                  internationalRegions={summary.geography.internationalRegions}
                />
              </section>
            )}

            {/* SECTION 5: VISITOR BEHAVIOR & CONVERSION FUNNEL */}
            {showSection('funnel') && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#E2BC5B]" />
                    <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                      Visitor Behavior &amp; Conversion Funnel
                    </h2>
                  </div>
                  {summary.behavior.biggestDropOff && (
                    <span className="text-xs font-mono text-amber-300">
                      Biggest Drop-Off: {summary.behavior.biggestDropOff.step} (-{summary.behavior.biggestDropOff.dropOffPct}%)
                    </span>
                  )}
                </div>

                {/* Funnel Progression */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  {summary.behavior.funnel.map((st, idx) => {
                    const isBiggest =
                      summary.behavior.biggestDropOff &&
                      idx > 0 &&
                      summary.behavior.biggestDropOff.step.endsWith(st.step);
                    return (
                      <div
                        key={st.step}
                        className={`rounded-xl p-3.5 border space-y-1.5 ${
                          isBiggest
                            ? 'bg-amber-950/25 border-amber-500/45'
                            : 'bg-[#0C1014] border-[#C59B38]/20'
                        }`}
                      >
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#9BA3AC] block">
                          {st.step}
                        </span>
                        <p className="font-mono text-xl font-bold tabular-nums text-[#FAF5E8]">
                          {st.count.toLocaleString()}
                        </p>
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                          <span className="text-[#E2BC5B]">{st.pctOfVisitors}% of visits</span>
                          {idx > 0 && (
                            <span className={isBiggest ? 'text-amber-300 font-bold' : 'text-[#8E96A0]'}>
                              -{st.dropOffFromPrevPct}%
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Action Counters */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-xs">
                  {[
                    { label: 'Compare Uses', val: summary.behavior.compareActivityCount },
                    { label: 'Seller Profile Views', val: summary.behavior.sellerProfileVisits },
                    { label: 'Contact Seller Clicks', val: summary.behavior.contactSellerClicks },
                    { label: 'WhatsApp Clicks', val: summary.behavior.whatsappClicks },
                    { label: 'Favorites Added', val: summary.behavior.addToFavoritesEvents },
                    { label: 'Enquiries & RFQs', val: summary.behavior.enquirySubmissions },
                    { label: 'Checkout Starts', val: summary.behavior.checkoutStarts },
                    { label: 'Confirmed Orders', val: summary.behavior.confirmedTransactions },
                  ].map((item) => (
                    <div key={item.label} className="bg-[#0C1014] border border-white/10 rounded-xl p-3">
                      <span className="text-[11px] text-[#9BA3AC] block truncate">{item.label}</span>
                      <span className="font-mono text-base font-bold tabular-nums text-[#FAF5E8] mt-1 block">
                        {item.val.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Top Pages, Most Viewed Products & Most Clicked Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2.5">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">Most Visited Pages</h3>
                    {summary.behavior.mostVisitedPages.length === 0 ? (
                      <p className="text-xs text-[#8E96A0]">No page view records in range.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {summary.behavior.mostVisitedPages.slice(0, 7).map((pg) => (
                          <div key={pg.pagePath} className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[#CBD2D9] truncate">{pg.pagePath}</span>
                            <span className="font-mono tabular-nums text-[#E2BC5B] shrink-0">
                              {pg.views} ({pg.uniqueVisitors} uniq)
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2.5">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">Most Viewed Products</h3>
                    {summary.behavior.mostViewedProducts.length === 0 ? (
                      <p className="text-xs text-[#8E96A0]">No product views recorded yet.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {summary.behavior.mostViewedProducts.slice(0, 7).map((pr) => (
                          <div key={pr.id} className="flex items-center justify-between gap-2">
                            <span className="text-[#FAF5E8] truncate">{pr.title}</span>
                            <span className="font-mono tabular-nums text-[#34D399] shrink-0">
                              {pr.views} views · {pr.contacts} contacts
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-2.5">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">Most Clicked Product Cards</h3>
                    {summary.behavior.mostClickedCards.length === 0 ? (
                      <p className="text-xs text-[#8E96A0]">No card click events in range yet.</p>
                    ) : (
                      <div className="space-y-2 text-xs">
                        {summary.behavior.mostClickedCards.slice(0, 7).map((mc) => (
                          <div key={mc.productId} className="flex items-center justify-between gap-2">
                            <span className="text-[#FAF5E8] truncate">{mc.title}</span>
                            <span className="font-mono tabular-nums text-[#E2BC5B] shrink-0">
                              {mc.clicks} clicks
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 6: MONEY & REVENUE INTELLIGENCE (STRICT VERIFIED PAYMENTS ONLY) */}
            {showSection('revenue') && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#E2BC5B]" />
                    <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                      Money &amp; Revenue Intelligence (Verified Settlements Only)
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-[#34D399]">
                    Views &amp; Enquiries are strictly excluded from revenue
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-[#0C1014] border border-[#C59B38]/40 rounded-xl p-4 space-y-1">
                    <span className="text-xs text-[#9BA3AC]">Confirmed Transaction GMV</span>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#FCE7A2]">
                      {formatMoney(summary.revenueIntelligence.confirmedTransactionRevenueEtb, currency, rates)}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      {summary.revenueIntelligence.confirmedSalesCount} confirmed sales · AOV{' '}
                      {formatMoney(summary.revenueIntelligence.averageOrderValueEtb, currency, rates)}
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-[#C59B38]/30 rounded-xl p-4 space-y-1">
                    <span className="text-xs text-[#9BA3AC]">FINDIT Platform Revenue</span>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#34D399]">
                      {formatMoney(summary.revenueIntelligence.totalVerifiedPlatformRevenueEtb, currency, rates)}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      Commissions: {formatMoney(summary.revenueIntelligence.finditCommissionsEtb, currency, rates)}
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-4 space-y-1">
                    <span className="text-xs text-[#9BA3AC]">Listings, Ads &amp; Subscriptions</span>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#FAF5E8]">
                      {formatMoney(
                        summary.revenueIntelligence.featuredListingRevenueEtb +
                          summary.revenueIntelligence.advertisingRevenueEtb +
                          summary.revenueIntelligence.sellerSubscriptionRevenueEtb,
                        currency,
                        rates
                      )}
                    </p>
                    <p className="text-[11px] font-mono text-[#9BA3AC] tabular-nums">
                      Featured {formatMoney(summary.revenueIntelligence.featuredListingRevenueEtb, currency, rates)} · Ads{' '}
                      {formatMoney(summary.revenueIntelligence.advertisingRevenueEtb, currency, rates)}
                    </p>
                  </div>

                  <div className="bg-[#0C1014] border border-amber-500/35 rounded-xl p-4 space-y-1">
                    <span className="text-xs text-amber-300">Pending Enquiries (Non-Revenue Pipeline)</span>
                    <p className="font-mono text-2xl font-bold tabular-nums text-amber-200">
                      {summary.revenueIntelligence.pendingEnquiriesCount.toLocaleString()}
                    </p>
                    <p className="text-[11px] text-[#9BA3AC]">
                      Open buyer inquiries, RFQs &amp; alerts awaiting verified settlement.
                    </p>
                  </div>
                </div>

                {/* Revenue Breakdown Streams */}
                <div className="bg-[#0C1014] border border-white/10 rounded-xl p-5 space-y-3">
                  <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                    Verified Revenue Streams Ledger
                  </h3>
                  {summary.revenueIntelligence.streams.length === 0 ? (
                    <p className="text-xs text-[#8E96A0]">
                      No verified platform revenue ledger entries recorded in this date window.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {summary.revenueIntelligence.streams.map((st) => (
                        <div key={st.source} className="p-3 rounded-lg bg-[#07090B] border border-white/10 space-y-1">
                          <span className="text-xs text-[#CBD2D9] block truncate">{st.label}</span>
                          <span className="font-mono text-base font-bold tabular-nums text-[#E2BC5B] block">
                            {formatMoney(st.amountEtb, currency, rates)}
                          </span>
                          <span className="text-[11px] font-mono text-[#8E96A0]">
                            {st.entries} verified {st.entries === 1 ? 'entry' : 'entries'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* SECTION 7: BUYER DEMAND OPPORTUNITY RADAR */}
            {showSection('opportunity') && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Radar className="w-4 h-4 text-[#E2BC5B]" />
                    <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                      Buyer Demand Opportunity Radar
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-[#9BA3AC]">
                    Generated from real data thresholds (≥{summary.opportunityRadar.minimumSearchThreshold} searches, ≥
                    {summary.opportunityRadar.minimumViewThreshold} views)
                  </span>
                </div>

                {summary.opportunityRadar.signals.length === 0 ? (
                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-6 text-xs text-[#9BA3AC]">
                    Opportunity Radar requires sufficient real buyer searches, product views, or regional growth in the selected date window before surfacing market gaps—no synthetic signals are generated.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {summary.opportunityRadar.signals.map((sig) => (
                      <div
                        key={sig.id}
                        className="bg-[#0C1014] border border-[#C59B38]/30 rounded-xl p-4 flex flex-col justify-between space-y-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#E2BC5B]">
                              {sig.signalType.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#34D399]">
                              {sig.metricBadge}
                            </span>
                          </div>
                          <h3 className="font-display text-sm font-bold text-[#FAF5E8]">{sig.title}</h3>
                          <p className="text-xs text-[#CBD2D9] leading-relaxed">{sig.summary}</p>
                        </div>
                        <div className="pt-2.5 border-t border-white/10 flex items-start justify-between gap-2 text-[11px]">
                          <span className="text-[#E2BC5B]">{sig.recommendation}</span>
                          <ArrowUpRight className="w-4 h-4 text-[#E2BC5B] shrink-0" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 8: PRIVACY, GA4 & DATA RETENTION CONTROLS */}
            {showSection('privacy') && (
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#34D399]" />
                  <h2 className="font-display text-lg font-bold text-[#FAF5E8]">
                    Privacy, GA4 &amp; Retention Governance
                  </h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-5 space-y-2.5 text-xs">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                      GA4 &amp; Firebase Telemetry Status
                    </h3>
                    <div className="space-y-1.5 font-mono text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[#9BA3AC]">GA4 Measurement ID</span>
                        <span className={summary.privacyAndRetention.ga4Configured ? 'text-[#34D399]' : 'text-amber-300'}>
                          {summary.privacyAndRetention.activeMeasurementId || 'Not configured (.env)'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#9BA3AC]">Stored Raw Events</span>
                        <span className="text-[#FAF5E8] tabular-nums">
                          {summary.privacyAndRetention.totalStoredEvents.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#9BA3AC]">PII Scrubbing</span>
                        <span className="text-[#34D399]">Active (emails, phones, cards stripped)</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                      Data Retention Window (7–365 Days)
                    </h3>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={7}
                        max={365}
                        value={retentionInput}
                        onChange={(e) => setRetentionInput(Math.max(7, Math.min(365, Number(e.target.value) || 90)))}
                        className="w-24 px-3 py-2 bg-[#07090B] border border-white/15 rounded-lg font-mono text-white"
                      />
                      <span className="text-[#9BA3AC]">days</span>
                      <button
                        type="button"
                        disabled={savingRetention}
                        onClick={() => handleSaveRetention(false)}
                        className="px-3 py-2 rounded-lg bg-[#C59B38] text-[#090B0D] font-bold hover:brightness-105 disabled:opacity-50"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        disabled={savingRetention}
                        onClick={() => handleSaveRetention(true)}
                        className="px-3 py-2 rounded-lg bg-[#1A222B] border border-white/15 text-[#E5E7EB] hover:bg-[#232D38] disabled:opacity-50"
                      >
                        Purge Expired
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#0C1014] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
                    <h3 className="font-display text-sm font-bold text-[#FAF5E8]">
                      Firestore Daily Rollup Snapshot
                    </h3>
                    <p className="text-[#9BA3AC]">
                      Syncs compact zero-PII daily aggregates to admin-protected Firestore (<code className="font-mono">analytics_daily</code>) with rate-limit throttling.
                    </p>
                    <button
                      type="button"
                      disabled={syncingFirestore}
                      onClick={handleForceFirestoreSync}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141B22] border border-[#C59B38]/40 text-[#E2BC5B] font-semibold hover:bg-[#1C252E] disabled:opacity-50"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>{syncingFirestore ? 'Syncing Snapshot...' : 'Sync Today Rollup to Firestore'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>

      {/* "WHO IS VISITING MY WEBSITE?" Anonymous Evaluation Modal */}
      {whoModalOpen && summary && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Who Is Visiting My Website Evaluation"
        >
          <div className="bg-[#0C1014] border border-[#C59B38]/55 rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-6 shadow-[0_0_50px_rgba(197,155,56,0.25)]">
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div className="space-y-1">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
                  Plain-English Anonymous Visitor Evaluation
                </span>
                <h2 className="font-display text-xl font-bold text-[#FAF5E8]">
                  WHO IS VISITING MY WEBSITE?
                </h2>
                <p className="text-xs text-[#CBD2D9]">{summary.clientEvaluation.summaryHeadline}</p>
              </div>
              <button
                type="button"
                onClick={() => setWhoModalOpen(false)}
                aria-label="Close visitor evaluation"
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#CBD2D9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#07090B] border border-white/10">
                <span className="text-[#9BA3AC] block">New Visitors</span>
                <strong className="font-mono text-lg tabular-nums text-[#34D399]">
                  {summary.clientEvaluation.newVisitors.toLocaleString()}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#07090B] border border-white/10">
                <span className="text-[#9BA3AC] block">Returning Visitors</span>
                <strong className="font-mono text-lg tabular-nums text-[#E2BC5B]">
                  {summary.clientEvaluation.returningVisitors.toLocaleString()}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#07090B] border border-white/10">
                <span className="text-[#9BA3AC] block">Inquiries &amp; RFQs</span>
                <strong className="font-mono text-lg tabular-nums text-[#FAF5E8]">
                  {(summary.clientEvaluation.enquiryActivity.inquiriesCount + summary.clientEvaluation.enquiryActivity.rfqsCount).toLocaleString()}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[#07090B] border border-white/10">
                <span className="text-[#9BA3AC] block">Direct Seller Leads</span>
                <strong className="font-mono text-lg tabular-nums text-[#FAF5E8]">
                  {summary.clientEvaluation.enquiryActivity.sellerLeadsCount.toLocaleString()}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#07090B] border border-white/10 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#E2BC5B]">Top Interested Categories</h3>
                {summary.clientEvaluation.interestedCategories.length === 0 ? (
                  <p className="text-[#8E96A0]">No category interactions recorded yet.</p>
                ) : (
                  summary.clientEvaluation.interestedCategories.map((c) => (
                    <div key={c.category} className="flex justify-between">
                      <span className="text-[#FAF5E8]">{c.category}</span>
                      <span className="font-mono tabular-nums text-[#E2BC5B]">{c.interestScore} signals</span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#07090B] border border-white/10 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#E2BC5B]">Popular Search Terms</h3>
                {summary.clientEvaluation.popularSearches.length === 0 ? (
                  <p className="text-[#8E96A0]">No search queries recorded yet.</p>
                ) : (
                  summary.clientEvaluation.popularSearches.map((s) => (
                    <div key={s.phrase} className="flex justify-between">
                      <span className="text-[#FAF5E8]">{s.phrase}</span>
                      <span className="font-mono tabular-nums text-[#34D399]">{s.searches}×</span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#07090B] border border-white/10 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#E2BC5B]">Frequently Viewed Products</h3>
                {summary.clientEvaluation.frequentlyViewedProducts.length === 0 ? (
                  <p className="text-[#8E96A0]">No product views recorded yet.</p>
                ) : (
                  summary.clientEvaluation.frequentlyViewedProducts.map((p) => (
                    <div key={p.title} className="flex justify-between gap-2">
                      <span className="text-[#FAF5E8] truncate">{p.title}</span>
                      <span className="font-mono tabular-nums text-[#E2BC5B] shrink-0">{p.views} views</span>
                    </div>
                  ))
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#07090B] border border-white/10 space-y-2">
                <h3 className="font-display text-sm font-bold text-[#E2BC5B]">Top Traffic Sources &amp; Cities</h3>
                {summary.clientEvaluation.trafficSources.slice(0, 4).map((t) => (
                  <div key={t.source} className="flex justify-between">
                    <span className="text-[#CBD2D9]">{t.source}</span>
                    <span className="font-mono tabular-nums text-[#34D399]">
                      {t.visitors} ({t.pctOfTotal}%)
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-white/10 space-y-1">
                  {summary.clientEvaluation.cityDistribution.slice(0, 4).map((g) => (
                    <div key={g.city} className="flex justify-between">
                      <span className="text-[#9BA3AC]">{g.city}</span>
                      <span className="font-mono tabular-nums text-[#E2BC5B]">
                        {g.visitors} ({g.pctOfTotal}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#11161B] border border-white/10 flex items-center justify-between gap-3 text-[11px] text-[#9BA3AC]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0" />
                Zero personal data displayed: no customer emails, phone numbers, street coordinates, or private messages are ever included.
              </span>
              <button
                type="button"
                onClick={() => setWhoModalOpen(false)}
                className="px-3.5 py-1.5 rounded-lg bg-[#C59B38] text-[#090B0D] font-bold shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
