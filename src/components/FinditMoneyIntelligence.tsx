import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  CloudUpload,
  Coins,
  Copy,
  Database,
  DollarSign,
  ExternalLink,
  Flame,
  Globe,
  Layers,
  Lightbulb,
  Megaphone,
  PackageCheck,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import { syncOvernightIntelligenceReportToFirestore } from '../services/firestoreAutopilot';
import type { CurrencyCode } from '../types/marketplace';

interface FinditMoneyIntelligenceProps {
  authToken: string | null;
  isAm: boolean;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNotify: (msg: string) => void;
}

type IntelTab =
  | 'overnight-report'
  | 'opportunities-50'
  | 'catalog-100'
  | 'prospects-50'
  | 'seo-attack-20'
  | 'campaigns-materials'
  | 'explorer-quota';

export function FinditMoneyIntelligence({
  authToken,
  isAm,
  currency,
  rates,
  onNotify,
}: FinditMoneyIntelligenceProps) {
  const [loading, setLoading] = useState(true);
  const [runningMission, setRunningMission] = useState(false);
  const [syncingFs, setSyncingFs] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<any>(null);
  const [subtab, setSubtab] = useState<IntelTab>('overnight-report');

  // Filters
  const [catFilter, setCatFilter] = useState('all');
  const [catSearch, setCatSearch] = useState('');
  const [oppStageFilter, setOppStageFilter] = useState('all');
  const [prospectSearch, setProspectSearch] = useState('');
  const [materialTypeFilter, setMaterialTypeFilter] = useState('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/overnight-money-hunt/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load FINDIT MONEY INTELLIGENCE');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error loading Money Intelligence');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const copyText = useCallback(
    async (text: string, key: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        onNotify(isAm ? `${label} ተገልብጧል!` : `${label} copied to clipboard!`);
        setTimeout(() => setCopiedKey(null), 2200);
      } catch {
        onNotify('Failed to copy text');
      }
    },
    [isAm, onNotify]
  );

  const handleStartTodayMoneyMission = async () => {
    if (!authToken || runningMission) return;
    setRunningMission(true);
    try {
      const res = await fetch('/api/admin/overnight-money-hunt/start-mission', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Mission execution failed');
      onNotify(
        `Money Mission Executed (${json.tasksCompleted} closed-loop tasks): ${json.aiNote}`
      );
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Money mission failed');
    } finally {
      setRunningMission(false);
    }
  };

  const handleSyncReportToFirestore = async () => {
    if (!data?.overnightReport?.firestoreDocPayload || syncingFs) return;
    setSyncingFs(true);
    try {
      const res = await syncOvernightIntelligenceReportToFirestore(data.overnightReport.firestoreDocPayload);
      if (res.synced) {
        onNotify('FINDIT ETHIO — OVERNIGHT INTELLIGENCE REPORT synced to Firestore ai_command_daily_reports!');
      } else {
        onNotify(res.reason || 'Firestore sync skipped');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Firestore sync failed');
    } finally {
      setSyncingFs(false);
    }
  };

  const handleCatalogDecision = async (
    id: string,
    decision: 'approve_and_publish' | 'approve_only' | 'reject'
  ) => {
    if (!authToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/overnight-money-hunt/catalog/${encodeURIComponent(id)}/decide`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update catalog opportunity');
      onNotify(
        decision === 'approve_and_publish'
          ? `Approved & published to live marketplace (Product #${json.publishedProductId})!`
          : `Catalog opportunity updated (${decision}).`
      );
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Catalog action failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleToggleSeoFix = async (id: string, apply: boolean) => {
    if (!authToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/overnight-money-hunt/seo/${encodeURIComponent(id)}/toggle`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apply }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update SEO optimization');
      onNotify(apply ? 'Safe SEO optimization applied to database.' : 'SEO change safely reverted.');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SEO toggle failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleProspectAction = async (
    id: string,
    action: 'approve_to_invite' | 'mark_invited' | 'decline'
  ) => {
    if (!authToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/overnight-money-hunt/prospects/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error('Failed to update seller prospect');
      onNotify(`Seller prospect updated (${action.replace(/_/g, ' ')}).`);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Prospect update failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleApproveMaterial = async (id: string) => {
    if (!authToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/overnight-money-hunt/materials/${encodeURIComponent(id)}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('Failed to approve material');
      onNotify('Sales material approved and ready for publishing.');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleAdvanceOpportunity = async (id: string) => {
    if (!authToken) return;
    setActionBusyId(id);
    try {
      const res = await fetch(`/api/admin/overnight-money-hunt/opportunities/${encodeURIComponent(id)}/advance`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to advance stage');
      onNotify(`Opportunity moved to ${json.opportunity.pipeline_stage} stage.`);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Stage advance failed');
    } finally {
      setActionBusyId(null);
    }
  };

  const filteredCatalog = useMemo(() => {
    if (!data?.catalog100) return [];
    return data.catalog100.filter((item: any) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (catSearch.trim()) {
        const q = catSearch.toLowerCase();
        return (
          item.seo_title.toLowerCase().includes(q) ||
          item.keywords_am.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data?.catalog100, catFilter, catSearch]);

  const filteredOpportunities = useMemo(() => {
    if (!data?.opportunities) return [];
    if (oppStageFilter === 'all') return data.opportunities;
    return data.opportunities.filter((o: any) => o.pipeline_stage === oppStageFilter);
  }, [data?.opportunities, oppStageFilter]);

  const filteredProspects = useMemo(() => {
    if (!data?.prospects50) return [];
    if (!prospectSearch.trim()) return data.prospects50;
    const q = prospectSearch.toLowerCase();
    return data.prospects50.filter(
      (p: any) =>
        p.business_name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [data?.prospects50, prospectSearch]);

  const filteredMaterials = useMemo(() => {
    if (!data?.salesMaterials38) return [];
    if (materialTypeFilter === 'all') return data.salesMaterials38;
    return data.salesMaterials38.filter((m: any) => m.material_type === materialTypeFilter);
  }, [data?.salesMaterials38, materialTypeFilter]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-[#050806] border border-[#C59B38]/40 p-12 text-center space-y-3 text-[#FAF8F3]">
        <RefreshCw className="w-8 h-8 text-[#E2BC5B] animate-spin mx-auto" />
        <p className="text-sm font-mono font-bold text-[#E2BC5B]">
          LOADING FINDIT MONEY INTELLIGENCE & OVERNIGHT REPORT...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-[#050806] border border-red-800 p-8 text-center space-y-3 text-white">
        <AlertTriangle className="w-8 h-8 text-red-400 mx-auto" />
        <p className="text-sm text-red-300">{error || 'Unable to load Money Intelligence'}</p>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-lg bg-[#C59B38] text-[#050806] text-xs font-bold"
        >
          Retry
        </button>
      </div>
    );
  }

  const fh = data.financialHonesty;
  const counts = data.counts;
  const report = data.overnightReport;

  return (
    <div className="space-y-6">
      {/* BLACK & GOLD EXECUTIVE HERO: FINDIT MONEY INTELLIGENCE */}
      <div className="rounded-2xl bg-gradient-to-br from-[#040605] via-[#0B120E] to-[#141106] border-2 border-[#C59B38]/60 p-6 text-[#FAF8F3] shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-[#C59B38]/25">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/15 border border-[#C59B38]/50 text-[11px] font-mono font-bold text-[#E2BC5B]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>FINDIT MONEY INTELLIGENCE · OPERATION FIRST DOLLAR · ZERO-BUDGET MODE</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-[#FAF8F3]">
              {isAm
                ? 'FINDIT የገንዘብ ብልህነት እና የሌሊት የቢዝነስ ሪፖርት'
                : 'FINDIT MONEY INTELLIGENCE'}
            </h2>
            <p className="text-xs sm:text-sm text-[#B7C4BC] leading-relaxed">
              {isAm
                ? '8-ደረጃ የተዘጋ የንግድ ሞተር፣ 50 እድሎች፣ 100 የምርት ካታሎግ፣ 50 የሻጭ እጩዎች፣ 20 የSEO ማሻሻያዎች እና እውነተኛ የገቢ መለኪያ።'
                : 'Autonomous 8-stage closed-loop commerce engine: 50 evaluated opportunities, 100-product catalog, 50 seller prospects, 20 SEO fixes, 5 revenue campaigns & honest verified revenue ledger.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleStartTodayMoneyMission}
              disabled={runningMission}
              className="px-5 py-3.5 rounded-xl font-mono font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-[#E2BC5B] via-[#C59B38] to-[#B08425] text-[#050806] shadow-lg shadow-[#C59B38]/25 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {runningMission ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4 fill-current" />
              )}
              <span>
                {runningMission ? 'EXECUTING MISSION...' : "START TODAY'S MONEY MISSION"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSyncReportToFirestore}
              disabled={syncingFs}
              className="px-4 py-3.5 rounded-xl font-mono font-semibold text-xs border border-[#C59B38]/50 bg-[#0D1510] text-[#E2BC5B] hover:bg-[#16231B] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" />
              <span>{syncingFs ? 'Syncing...' : 'Sync Firestore Report'}</span>
            </button>
          </div>
        </div>

        {/* 8-KEY METRIC GRID (DISTINGUISHING CONFIRMED MONEY VS PIPELINE) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <GoldStatCard label="New Opportunities" value={String(counts.opportunities)} sub="Evaluated & scored" />
          <GoldStatCard label="Catalog Products" value={String(counts.catalogProducts)} sub={`${counts.approvedCatalogProducts} approved`} />
          <GoldStatCard label="Seller Prospects" value={String(counts.sellerProspects)} sub={`${counts.approvedSellerProspects} approved`} />
          <GoldStatCard label="SEO Audit Fixes" value={`${counts.appliedSeoImprovements}/${counts.seoImprovements}`} sub="Safe & reversible" />
          <GoldStatCard label="Campaigns & Assets" value={`${counts.campaigns} + ${counts.salesMaterials}`} sub={`${counts.approvedSalesMaterials} approved`} />
          <GoldStatCard
            label="Estimated Pipeline"
            value={formatMoney(fh.estimatedPipelineEtb, currency, rates)}
            sub="Projected (Not earned)"
            tone="gold"
          />
          <GoldStatCard
            label="Pending Payments"
            value={formatMoney(fh.pendingPaymentsEtb, currency, rates)}
            sub="Awaiting settlement"
          />
          <GoldStatCard
            label="Confirmed Revenue"
            value={formatMoney(fh.actualPaymentsReceivedEtb, currency, rates)}
            sub={`Net: ${formatMoney(fh.netRevenueEtb, currency, rates)}`}
            tone="emerald"
          />
        </div>

        {/* 8-STAGE CLOSED-LOOP PIPELINE VISUALIZATION */}
        <div className="bg-[#070B09] border border-[#24322A] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono">
            <span className="text-[#E2BC5B] font-bold uppercase tracking-wider">
              8-Stage Closed-Loop Business Engine (Automated Handoffs)
            </span>
            <span className="text-[#8EAB9C]">
              Tasks Completed: {report.tasksExecuted} · Scheduler: {report.schedulerActive ? 'ACTIVE' : 'MANUAL / IDLE'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            {data.closedLoop8Stages.map((s: any) => (
              <div
                key={s.key}
                className="bg-[#0D1511] border border-[#1E3126] rounded-lg p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-[#E2BC5B] truncate">{s.name}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                </div>
                <p className="text-[10px] text-[#9EB2A6] leading-snug">{s.metric}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SUB-NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E3DDD0] dark:border-[#1E362B]">
        {(
          [
            { id: 'overnight-report', label: '📋 Overnight Intelligence Report & Top 10' },
            { id: 'opportunities-50', label: `💰 50 Opportunities (${counts.opportunities})` },
            { id: 'catalog-100', label: `📦 100-Product Catalog (${counts.catalogProducts})` },
            { id: 'prospects-50', label: `🤝 50 Seller Prospects (${counts.sellerProspects})` },
            { id: 'seo-attack-20', label: `🔍 Google SEO Attack (${counts.appliedSeoImprovements}/20)` },
            { id: 'campaigns-materials', label: `📣 5 Campaigns & 38 Sales Assets` },
            { id: 'explorer-quota', label: `🧠 AI Explorer & Zero-Budget Guard` },
          ] as Array<{ id: IntelTab; label: string }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubtab(t.id)}
            className={`px-3.5 py-2 rounded-t-lg text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
              subtab === t.id
                ? 'border-[#C59B38] bg-[#070E0B] text-[#E2BC5B]'
                : 'border-transparent text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15] dark:hover:text-[#FAF8F3]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERNIGHT INTELLIGENCE REPORT, FUNNEL, HONESTY & TOP 10 FASTEST PATHS */}
      {subtab === 'overnight-report' && (
        <div className="space-y-6">
          {/* REPORT HEADER + FINANCIAL HONESTY + REAL FUNNEL */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-[#060B08] text-[#FAF8F3] border border-[#C59B38]/40 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2E24] pb-3">
                <div>
                  <p className="text-[10px] font-mono text-[#E2BC5B] uppercase font-bold">
                    {report.reportTitle}
                  </p>
                  <p className="text-xs text-[#8EAB9C] font-mono">
                    Report ID: {report.reportId} · {report.reportDate}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                  100% REAL DB TELEMETRY
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#0C1510] border border-[#1E2E24] rounded-xl p-3">
                  <p className="text-[#8EAB9C] text-[11px]">Real Visitors Today</p>
                  <p className="text-lg font-mono font-bold text-white tabular-nums">
                    {data.realMetrics.visitorsToday}
                  </p>
                  <p className="text-[10px] text-[#719081]">Organic search: {data.realMetrics.organicVisitorsToday}</p>
                </div>
                <div className="bg-[#0C1510] border border-[#1E2E24] rounded-xl p-3">
                  <p className="text-[#8EAB9C] text-[11px]">Product Views</p>
                  <p className="text-lg font-mono font-bold text-white tabular-nums">
                    {data.realMetrics.productViews}
                  </p>
                  <p className="text-[10px] text-[#719081]">Inquiries logged: {data.realMetrics.inquiriesCount}</p>
                </div>
                <div className="bg-[#0C1510] border border-[#1E2E24] rounded-xl p-3">
                  <p className="text-[#8EAB9C] text-[11px]">Registered Sellers</p>
                  <p className="text-lg font-mono font-bold text-[#E2BC5B] tabular-nums">
                    {data.realMetrics.newSellersCount}
                  </p>
                  <p className="text-[10px] text-[#719081]">Orders initiated: {data.realMetrics.ordersInitiated}</p>
                </div>
              </div>

              {/* First-Dollar Revenue Funnel */}
              <div className="bg-[#0C1510] border border-[#1E2E24] rounded-xl p-3.5 space-y-2">
                <p className="text-[11px] font-mono font-bold text-[#E2BC5B] uppercase">
                  Operation First Dollar — Live Conversion Funnel
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                  <span className="px-2 py-1 rounded bg-[#14231A]">Visitors: {data.realMetrics.visitorsToday}</span>
                  <span>→</span>
                  <span className="px-2 py-1 rounded bg-[#14231A]">Views: {data.realMetrics.productViews}</span>
                  <span>→</span>
                  <span className="px-2 py-1 rounded bg-[#14231A]">Inquiries: {data.realMetrics.inquiriesCount}</span>
                  <span>→</span>
                  <span className="px-2 py-1 rounded bg-[#14231A]">Orders: {data.realMetrics.ordersInitiated}</span>
                  <span>→</span>
                  <span className="px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Paid: {formatMoney(fh.actualPaymentsReceivedEtb, currency, rates)}
                  </span>
                </div>
              </div>

              {/* Recommended First Action */}
              <div className="bg-[#181307] border border-[#C59B38]/60 rounded-xl p-3.5 space-y-1">
                <p className="text-[11px] font-mono font-bold text-[#E2BC5B] uppercase">
                  Recommended Single Top Action Tomorrow:
                </p>
                <p className="text-xs text-[#FAF8F3] leading-relaxed">
                  {report.recommendedFirstActionTomorrow}
                </p>
              </div>
            </div>

            {/* Financial Honesty Ledger */}
            <div className="lg:col-span-5 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#121A15] dark:text-[#FAF8F3]">
                  <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                  <span>First-Dollar Financial Honesty Ledger</span>
                </h3>
                <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                  CLICKS ≠ SALES
                </span>
              </div>
              <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] text-xs">
                {[
                  ['Actual Payments Received (Verified)', formatMoney(fh.actualPaymentsReceivedEtb, currency, rates), 'text-emerald-700 dark:text-emerald-300 font-bold'],
                  ['Settled Commissions Paid Out', formatMoney(fh.settledCommissionsEtb, currency, rates), 'font-semibold'],
                  ['Confirmed Commissions (Owed)', formatMoney(fh.confirmedCommissionsEtb, currency, rates), 'font-semibold'],
                  ['Pending / Unverified Payments', formatMoney(fh.pendingPaymentsEtb, currency, rates), 'text-amber-700 dark:text-amber-300'],
                  ['Refunds Issued', formatMoney(fh.refundsEtb, currency, rates), 'text-red-600'],
                  ['AI Operating Costs (30d)', `${formatMoney(fh.operatingCostEtb, currency, rates)} ($${fh.operatingCostUsd})`, 'font-mono'],
                  ['Verified Net Revenue', formatMoney(fh.netRevenueEtb, currency, rates), 'text-[#0F291E] dark:text-[#E2BC5B] font-bold text-sm'],
                  ['Estimated Unclosed Pipeline (Not Revenue)', formatMoney(fh.estimatedPipelineEtb, currency, rates), 'text-[#5A635D] dark:text-[#98A69D]'],
                ].map(([label, val, cls]) => (
                  <div key={String(label)} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-[#3C4640] dark:text-[#BAC7BF]">{label}</span>
                    <span className={`font-mono tabular-nums shrink-0 ${cls}`}>{val}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D] leading-snug">
                Rule: Clicks, inquiries, drafts, and unpaid invoices are strictly excluded from Actual Payments Received and Net Revenue.
              </p>
            </div>
          </div>

          {/* FASTEST PATH TO FIRST REVENUE: TOP 3 EXECUTION PLANS + TOP 10 RANKED */}
          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold flex items-center gap-2 text-[#121A15] dark:text-[#FAF8F3]">
                <Award className="w-4 h-4 text-[#C59B38]" />
                <span>Fastest Path to First Revenue — Ranked Top 10 & Top 3 Execution Plans</span>
              </h3>
              <span className="text-[11px] font-mono text-[#5A635D] dark:text-[#98A69D]">
                Ranked by Time-to-Payment · Initial Cost: 0 ETB
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {data.fastestTop10
                .filter((x: any) => x.isTop3)
                .map((top: any) => (
                  <div
                    key={top.rank}
                    className="bg-[#070E0B] text-[#FAF8F3] border border-[#C59B38]/60 rounded-xl p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-[#C59B38] text-[#070E0B] text-[10px] font-mono font-bold">
                        TOP #{top.rank} PRIORITY
                      </span>
                      <span className="text-[11px] font-mono text-emerald-300">{top.timeToFirstPayment}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#FAF8F3]">{top.title}</h4>
                    <p className="text-[11px] text-[#B7C4BC] leading-relaxed">{top.executionPlan}</p>
                    <div className="pt-2 border-t border-[#1E3126] flex items-center justify-between text-[11px] font-mono">
                      <span>Est. Profit: {formatMoney(top.profitPotentialEtb, currency, rates)}</span>
                      <span className="text-[#E2BC5B]">Cost: 0 ETB</span>
                    </div>
                  </div>
                ))}
            </div>

            <div className="overflow-x-auto border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F3] dark:bg-[#070E0B] font-mono text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                  <tr>
                    <th className="p-2.5">Rank</th>
                    <th className="p-2.5">Opportunity</th>
                    <th className="p-2.5">Time to Pay</th>
                    <th className="p-2.5">Initial Cost</th>
                    <th className="p-2.5">Demand Evidence</th>
                    <th className="p-2.5">Est. Profit</th>
                    <th className="p-2.5">Payment Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B]">
                  {data.fastestTop10.map((r: any) => (
                    <tr key={r.rank} className="hover:bg-[#FAF8F3]/60 dark:hover:bg-[#101D17]">
                      <td className="p-2.5 font-mono font-bold text-[#C59B38]">#{r.rank}</td>
                      <td className="p-2.5 font-semibold">{r.title}</td>
                      <td className="p-2.5 font-mono">{r.timeToFirstPayment}</td>
                      <td className="p-2.5 font-mono text-emerald-700 dark:text-emerald-300">{r.initialCostEtb} ETB</td>
                      <td className="p-2.5 text-[#5A635D] dark:text-[#98A69D]">{r.demandEvidence}</td>
                      <td className="p-2.5 font-mono font-bold tabular-nums">
                        {formatMoney(r.profitPotentialEtb, currency, rates)}
                      </td>
                      <td className="p-2.5">{r.paymentFeasibility}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* SELF-LEARNING BI TOP 10 RECOMMENDATIONS */}
          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2 text-[#121A15] dark:text-[#FAF8F3]">
              <TrendingUp className="w-4 h-4 text-[#C59B38]" />
              <span>Self-Learning Business Intelligence — Top 10 Daily Recommendations</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {data.biRecommendations.map((rec: any) => (
                <div
                  key={rec.rank}
                  className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] flex items-start gap-2.5"
                >
                  <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#0F291E] text-[#E2BC5B] shrink-0">
                    #{rec.rank}
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3]">{rec.action}</p>
                    <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                      Impact: {rec.impact} · {rec.priority}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 50 COMMERCIAL OPPORTUNITIES & 9-STAGE REVENUE ENGINE */}
      {subtab === 'opportunities-50' && (
        <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                50 Money-Making Opportunities — 9-Stage FINDIT Revenue Intelligence
              </h3>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Every opportunity tracks cost, selling price, delivery, payment fee, expected commission, net profit, and risk score.
              </p>
            </div>
            <select
              value={oppStageFilter}
              onChange={(e) => setOppStageFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
            >
              <option value="all">All Pipeline Stages ({data.opportunities.length})</option>
              {['DISCOVER', 'VERIFY', 'EVALUATE', 'APPROVE', 'PUBLISH', 'ATTRACT', 'CONVERT', 'EARN', 'RECONCILE'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredOpportunities.map((opp: any) => (
              <div
                key={opp.id}
                className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#0F291E] text-[#E2BC5B]">
                      {opp.pipeline_stage}
                    </span>
                    <span className="ml-1.5 text-[10px] font-mono text-[#5A635D]">{opp.category}</span>
                    <h4 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3] mt-1">{opp.title}</h4>
                  </div>
                  <button
                    type="button"
                    disabled={actionBusyId === opp.id || opp.pipeline_stage === 'RECONCILE'}
                    onClick={() => handleAdvanceOpportunity(opp.id)}
                    className="px-2.5 py-1 rounded bg-[#C59B38] text-[#050806] font-bold text-[10px] shrink-0 disabled:opacity-40 cursor-pointer"
                  >
                    Advance Stage →
                  </button>
                </div>

                <p className="text-[#5A635D] dark:text-[#98A69D]">{opp.evidence}</p>

                <div className="grid grid-cols-3 gap-2 bg-white dark:bg-[#0D1713] p-2.5 rounded-lg border border-[#EDE7DA] dark:border-[#1E362B] font-mono text-[11px]">
                  <div>
                    <span className="text-[10px] text-[#7A857E] block">Sell Price</span>
                    <span className="font-bold">{formatMoney(opp.selling_price_etb, currency, rates)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7A857E] block">Est. Net Comm.</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      {formatMoney(opp.estimated_net_profit_etb, currency, rates)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7A857E] block">Reliability / Risk</span>
                    <span className="font-bold">{opp.supplier_reliability_score}% / Risk {opp.risk_score}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                  <span>Model: <strong>{opp.revenue_model}</strong></span>
                  <span>Confidence: <strong>{opp.confidence_level}</strong></span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: 100-PRODUCT OPPORTUNITY CATALOG (10 CATEGORIES + APPROVAL GATED PUBLISH) */}
      {subtab === 'catalog-100' && (
        <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                100-Product Opportunity Catalog Across 10 Categories (Approval-Gated)
              </h3>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Strictly separates FINDIT-owned stock, independent sellers, affiliate offers, supplier-direct, and pending approvals.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Search title or Amharic keyword..."
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All 10 Categories ({data.catalog100.length})</option>
                {data.categories10.map((c: string) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredCatalog.map((item: any) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-mono text-[10px] font-bold">
                        {item.category}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#EDE7DA] dark:bg-[#1E362B] font-mono text-[10px]">
                        {item.sourcing_type.replace('_', ' ').toUpperCase()}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                          item.approval_status === 'published'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : item.approval_status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        {item.approval_status}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3] pt-1">
                      {item.seo_title}
                    </h4>
                    <p className="text-[11px] text-[#9E7823] dark:text-[#E2BC5B]">{item.keywords_am}</p>
                  </div>
                  <div className="text-right shrink-0 font-mono">
                    <p className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                      {item.price_currency === 'ETB'
                        ? formatMoney(item.price_amount, currency, rates)
                        : `$${item.price_amount}`}
                    </p>
                    <p className="text-[10px] text-[#7A857E]">Verified {item.verified_date}</p>
                  </div>
                </div>

                <p className="text-[#5A635D] dark:text-[#98A69D]">{item.description}</p>
                <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                  Supplier: <strong>{item.supplier_details}</strong> · Model: <strong>{item.business_model}</strong>
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {item.approval_status !== 'published' && (
                    <button
                      type="button"
                      disabled={actionBusyId === item.id}
                      onClick={() => handleCatalogDecision(item.id, 'approve_and_publish')}
                      className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#050806] font-bold text-[11px] cursor-pointer"
                    >
                      Approve & Publish Live
                    </button>
                  )}
                  {item.approval_status === 'pending' && (
                    <button
                      type="button"
                      disabled={actionBusyId === item.id}
                      onClick={() => handleCatalogDecision(item.id, 'reject')}
                      className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 font-semibold text-[11px] cursor-pointer"
                    >
                      Reject
                    </button>
                  )}
                  {item.published_product_id && (
                    <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                      Live Marketplace Product ID: #{item.published_product_id}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: 50 SELLER PROSPECTS (HUMAN APPROVAL ONLY, ZERO SPAM) */}
      {subtab === 'prospects-50' && (
        <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                50 Seller & Supplier Prospects (Zero Unsolicited Bulk Sending)
              </h3>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Personalized EN/AM partnership invitations require explicit owner approval before manual outreach.
              </p>
            </div>
            <input
              type="text"
              value={prospectSearch}
              onChange={(e) => setProspectSearch(e.target.value)}
              placeholder="Filter by business, city, or category..."
              className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredProspects.map((p: any) => (
              <div
                key={p.id}
                className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">{p.business_name}</h4>
                    <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                      {p.city} · {p.category}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-[#EDE7DA] dark:bg-[#1E362B] uppercase">
                    {p.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                  Partnership: {p.partnership_opportunity}
                </p>
                <p className="text-[11px] text-[#3C4640] dark:text-[#BAC7BF] bg-white dark:bg-[#0D1713] p-2.5 rounded border border-[#EDE7DA] dark:border-[#1E362B]">
                  {p.invitation_draft_en}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText(p.invitation_draft_en, `pros_en_${p.id}`, 'English Invitation')}
                    className="px-2.5 py-1 rounded bg-[#0F291E] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedKey === `pros_en_${p.id}` ? 'Copied!' : 'Copy EN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(p.invitation_draft_am, `pros_am_${p.id}`, 'Amharic Invitation')}
                    className="px-2.5 py-1 rounded border border-[#D8D0C0] dark:border-[#244033] text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedKey === `pros_am_${p.id}` ? 'ተገልብጧል!' : 'Copy አማርኛ'}
                  </button>
                  {p.status === 'draft_ready' && (
                    <button
                      type="button"
                      disabled={actionBusyId === p.id}
                      onClick={() => handleProspectAction(p.id, 'approve_to_invite')}
                      className="px-2.5 py-1 rounded bg-[#C59B38] text-[#050806] font-bold text-[11px] cursor-pointer"
                    >
                      Approve Draft
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE TRAFFIC ATTACK (20 REVERSIBLE SEO IMPROVEMENTS) */}
      {subtab === 'seo-attack-20' && (
        <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                Google Traffic Attack — Website Audit & 20 Reversible SEO Improvements
              </h3>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Audited live SQLite products, /sitemap.xml, /robots.txt, and JSON-LD Offer coverage. Safe & reversible.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] hover:border-[#C59B38] flex items-center gap-1"
              >
                <span>/sitemap.xml</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="/robots.txt"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] hover:border-[#C59B38] flex items-center gap-1"
              >
                <span>/robots.txt</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl overflow-hidden text-xs">
            {data.seoFixes20.map((fix: any) => (
              <div
                key={fix.id}
                className="p-3.5 bg-[#FAF8F3] dark:bg-[#070E0B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-mono text-[10px] font-bold">
                      {fix.audit_type}
                    </span>
                    <span className="font-bold text-[#121A15] dark:text-[#FAF8F3]">{fix.target_label}</span>
                  </div>
                  <p className="text-[#5A635D] dark:text-[#98A69D]">Issue: {fix.issue_found}</p>
                  <p className="text-emerald-800 dark:text-emerald-300">Proposed Fix: {fix.proposed_fix}</p>
                  <p className="text-[10px] font-mono text-[#7A857E]">Keywords: {fix.target_keywords}</p>
                </div>

                <div className="shrink-0">
                  {fix.applied ? (
                    <button
                      type="button"
                      disabled={actionBusyId === fix.id}
                      onClick={() => handleToggleSeoFix(fix.id, false)}
                      className="px-3 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Applied (Revert)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={actionBusyId === fix.id}
                      onClick={() => handleToggleSeoFix(fix.id, true)}
                      className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#050806] text-xs font-bold cursor-pointer"
                    >
                      Apply Safe SEO Fix
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 6: 5 REVENUE CAMPAIGNS & 38 TOMORROW'S SALES MATERIALS */}
      {subtab === 'campaigns-materials' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
              5 Core Zero-Budget Revenue Campaigns
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
              {data.campaigns5.map((c: any) => (
                <div
                  key={c.id}
                  className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-[#121A15] dark:text-[#FAF8F3]">{c.name}</h4>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono text-[10px]">
                      Cost: {c.expected_cost_etb} ETB
                    </span>
                  </div>
                  <p><strong>Audience:</strong> {c.target_audience}</p>
                  <p><strong>Offer & Pricing:</strong> {c.offer} · {c.pricing_recommendation}</p>
                  <p><strong>Promo Copy:</strong> {c.promotional_text}</p>
                  <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                    Tracking: {c.conversion_tracking} · Assumption: {c.revenue_assumption}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                Tomorrow's 38 Sales Materials (10 Posts · 5 FB · 5 Seller · 10 Spotlights · 5 Buyer · 3 Partner)
              </h3>
              <select
                value={materialTypeFilter}
                onChange={(e) => setMaterialTypeFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All 38 Sales Materials</option>
                <option value="promo_post">10 Promotional Posts</option>
                <option value="facebook_campaign">5 Facebook Campaigns</option>
                <option value="seller_outreach">5 Seller Outreach Messages</option>
                <option value="product_spotlight">10 Product Spotlights</option>
                <option value="buyer_campaign">5 Buyer Acquisition Campaigns</option>
                <option value="partnership_proposal">3 Partnership Proposals</option>
              </select>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              {filteredMaterials.map((m: any) => (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#121A15] dark:text-[#FAF8F3]">{m.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase ${
                        m.approval_status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {m.approval_status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5A635D]">Channel: {m.channel}</p>
                  <p className="text-[#2E3832] dark:text-[#CBD5CE]">{m.content_en}</p>
                  <p className="text-[#9E7823] dark:text-[#E2BC5B] text-[11px]">{m.content_am}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText(`${m.content_en}\n\n${m.content_am}`, `mat_${m.id}`, m.title)}
                      className="px-2.5 py-1 rounded bg-[#0F291E] text-white text-[11px] font-semibold cursor-pointer"
                    >
                      {copiedKey === `mat_${m.id}` ? 'Copied!' : 'Copy Bilingual'}
                    </button>
                    {m.approval_status !== 'approved' && (
                      <button
                        type="button"
                        disabled={actionBusyId === m.id}
                        onClick={() => handleApproveMaterial(m.id)}
                        className="px-2.5 py-1 rounded bg-[#C59B38] text-[#050806] text-[11px] font-bold cursor-pointer"
                      >
                        Approve for Publishing
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: AI OPPORTUNITY EXPLORER & ZERO-WASTE AI QUOTA GUARD */}
      {subtab === 'explorer-quota' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold flex items-center gap-2 text-[#121A15] dark:text-[#FAF8F3]">
              <Lightbulb className="w-4 h-4 text-[#C59B38]" />
              <span>AI Opportunity Explorer (7-Metric Validated Business Extensions)</span>
            </h3>
            <div className="space-y-3 text-xs">
              {data.explorerProposals.map((exp: any) => (
                <div
                  key={exp.id}
                  className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">{exp.title}</h4>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono text-[10px]">
                      {exp.implementation_cost}
                    </span>
                  </div>
                  <p><strong>1. Audience:</strong> {exp.target_audience}</p>
                  <p><strong>2. Problem Solved:</strong> {exp.user_problem}</p>
                  <p><strong>3. Traffic Strategy:</strong> {exp.traffic_strategy}</p>
                  <p><strong>4. Monetization:</strong> {exp.monetization_mechanism}</p>
                  <p><strong>5. Reuses Architecture:</strong> {exp.reuses_existing}</p>
                  <p><strong>6. Maintenance:</strong> {exp.maintenance_requirement}</p>
                  <p><strong>7. Success Metric:</strong> {exp.success_metric}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#060B08] text-[#FAF8F3] border border-[#C59B38]/40 rounded-2xl p-5 space-y-4 h-fit">
            <h3 className="text-sm font-bold flex items-center gap-2 text-[#E2BC5B]">
              <Database className="w-4 h-4" />
              <span>Zero-Waste AI Provider & Quota Manager</span>
            </h3>
            <div className="bg-[#0D1511] border border-[#1E3126] rounded-xl p-3.5 text-xs space-y-1.5 font-mono">
              <div className="flex justify-between">
                <span className="text-[#8EAB9C]">Daily AI Spend:</span>
                <span>${report.aiQuotaStatus.dailySpentUsd} / ${report.aiQuotaStatus.dailyLimitUsd}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8EAB9C]">Zero-Budget Guard:</span>
                <span className={report.aiQuotaStatus.withinBudget ? 'text-emerald-400' : 'text-amber-400'}>
                  {report.aiQuotaStatus.withinBudget ? 'WITHIN BUDGET' : 'PAUSED (LIMIT REACHED)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8EAB9C]">Paid Auto-Upgrade:</span>
                <span className="text-emerald-400">BLOCKED (REQUIRES APPROVAL)</span>
              </div>
            </div>

            <div className="divide-y divide-[#1E3126] border border-[#1E3126] rounded-xl overflow-hidden text-xs">
              {report.aiQuotaStatus.providers.map((p: any) => (
                <div key={p.id} className="p-3 bg-[#0B120E] flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-[#FAF8F3]">{p.name}</p>
                    <p className="text-[10px] font-mono text-[#719081]">Provider ID: {p.id}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                      p.isConfigured
                        ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        : 'bg-[#1D2420] text-[#8E9C94]'
                    }`}
                  >
                    {p.isConfigured ? 'CONFIGURED' : 'NO API KEY'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GoldStatCard({
  label,
  value,
  sub,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  sub: string;
  tone?: 'neutral' | 'gold' | 'emerald';
}) {
  const color =
    tone === 'gold'
      ? 'text-[#E2BC5B]'
      : tone === 'emerald'
        ? 'text-emerald-400'
        : 'text-[#FAF8F3]';

  return (
    <div className="bg-[#080D0A] border border-[#C59B38]/30 rounded-xl p-3 space-y-0.5">
      <p className="text-[10px] font-mono text-[#9EB2A6] truncate">{label}</p>
      <p className={`text-base font-mono font-bold tabular-nums truncate ${color}`}>{value}</p>
      <p className="text-[10px] text-[#719081] truncate">{sub}</p>
    </div>
  );
}
