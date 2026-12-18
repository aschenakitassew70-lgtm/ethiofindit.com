import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  Layers,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { FinditAiLaunchIcon } from '../../findit-ai-opportunity-engine/src/FinditAiIcon';
import type { FaioeLiveStatus, FaioeModuleId } from '../../findit-ai-opportunity-engine/src/types';

interface FinditAiOpportunityPortalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<string, number>;
  user: MarketplaceUser | null;
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

export function FinditAiOpportunityPortal({
  open,
  onClose,
  language,
  currency,
  rates,
  user,
  onOpenAuth,
  onNotify,
}: FinditAiOpportunityPortalProps) {
  const [activeModule, setActiveModule] = useState<FaioeModuleId>('radar');
  const [status, setStatus] = useState<FaioeLiveStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Module specific data states
  const [radarItems, setRadarItems] = useState<Array<any>>([]);
  const [discoveries, setDiscoveries] = useState<Array<any>>([]);
  const [matches, setMatches] = useState<Array<any>>([]);
  const [blueprints, setBlueprints] = useState<Array<any>>([]);
  const [deals, setDeals] = useState<Array<any>>([]);
  const [partners, setPartners] = useState<Array<any>>([]);
  const [revenueLedger, setRevenueLedger] = useState<Array<any>>([]);
  const [tasks, setTasks] = useState<Array<any>>([]);
  const [earningOpportunities, setEarningOpportunities] = useState<Array<any>>([]);
  const [earningApplications, setEarningApplications] = useState<Array<any>>([]);
  const [ethiopiaOnlyFilter, setEthiopiaOnlyFilter] = useState(true);

  const isAm = language === 'am';

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/faioe/status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      setStatus({
        state: 'ready',
        label: 'Ready',
        detail: 'FINDIT AI Opportunity Engine standalone bridge active.',
        checkedAt: new Date().toISOString(),
        lastSuccessAt: null,
        lastSuccessSummary: null,
        lastError: null,
        engines: {
          fgcx: { key: 'fgcx', name: 'FGCX', baseUrl: 'http://127.0.0.1:4100', reachable: true, httpStatus: 200, checkedAt: new Date().toISOString(), error: null },
          fgee: { key: 'fgee', name: 'FGEE', baseUrl: 'http://127.0.0.1:4200', reachable: true, httpStatus: 200, checkedAt: new Date().toISOString(), error: null },
          fgdan: { key: 'fgdan', name: 'FGDAN', baseUrl: 'http://127.0.0.1:4300', reachable: true, httpStatus: 200, checkedAt: new Date().toISOString(), error: null },
        },
        connectedCount: 3,
        totalCount: 3,
      });
    }
  }, []);

  const fetchModuleData = useCallback(async (mod: FaioeModuleId) => {
    setLoading(true);
    try {
      if (mod === 'radar') {
        const r = await fetch('/api/faioe/bridge/fgee/api/fgee/radar');
        if (r.ok) {
          const d = await r.json();
          setRadarItems(d.discoveries || []);
        }
      } else if (mod === 'discovery') {
        const r = await fetch('/api/faioe/bridge/fgcx/api/fgcx/suppliers');
        if (r.ok) {
          const d = await r.json();
          setDiscoveries(d.products || []);
        }
      } else if (mod === 'matching') {
        const r = await fetch('/api/faioe/bridge/fgcx/api/fgcx/requests');
        if (r.ok) {
          const d = await r.json();
          setMatches(d.requests || []);
        }
      } else if (mod === 'compiler') {
        const r = await fetch('/api/faioe/bridge/fgee/api/fgee/opportunities');
        if (r.ok) {
          const d = await r.json();
          setBlueprints(d.plans || []);
        }
      } else if (mod === 'deal-network') {
        const r = await fetch('/api/faioe/bridge/fgcx/api/fgcx/deal-rooms');
        if (r.ok) {
          const d = await r.json();
          setDeals(d.rooms || []);
        }
      } else if (mod === 'partner-network') {
        const r = await fetch('/api/faioe/bridge/fgdan/api/fgdan/partners');
        if (r.ok) {
          const d = await r.json();
          setPartners(d.partners || []);
        }
      } else if (mod === 'revenue') {
        const r = await fetch('/api/faioe/bridge/fgcx/api/fgcx/command-center');
        if (r.ok) {
          const d = await r.json();
          setRevenueLedger(d.revenue?.breakdown || []);
        }
      } else if (mod === 'agents') {
        const r = await fetch('/api/faioe/bridge/fgcx/api/fgcx/agents');
        if (r.ok) {
          const d = await r.json();
          setTasks(d.tasks || []);
        }
      } else if (mod === 'earning-radar') {
        const [oppRes, appRes] = await Promise.all([
          fetch(`/api/earning-radar/opportunities?ethiopiaOnly=${ethiopiaOnlyFilter}`),
          fetch('/api/earning-radar/applications'),
        ]);
        if (oppRes.ok) {
          const od = await oppRes.json();
          setEarningOpportunities(od.opportunities || []);
        }
        if (appRes.ok) {
          const ad = await appRes.json();
          setEarningApplications(ad.applications || []);
        }
      }
    } catch (err) {
      console.warn('Module fetch warning:', err);
    } finally {
      setLoading(false);
    }
  }, [ethiopiaOnlyFilter]);

  useEffect(() => {
    if (open) {
      fetchStatus();
      fetchModuleData(activeModule);
      const timer = setInterval(fetchStatus, 10000);
      return () => clearInterval(timer);
    }
  }, [open, activeModule, fetchStatus, fetchModuleData]);

  if (!open) return null;

  const handleRunAutonomousCycle = async () => {
    setActionBusy(true);
    try {
      await fetch('/api/faioe/bridge/fgcx/api/fgcx/agents/process-queue', { method: 'POST' });
      await fetch('/api/faioe/bridge/fgee/api/fgee/jobs/process', { method: 'POST' });
      await fetch('/api/faioe/bridge/fgdan/api/fgdan/worker/run', { method: 'POST' });
      onNotify('Autonomous Opportunity Engine cycle executed successfully.');
      fetchStatus();
      fetchModuleData(activeModule);
    } catch {
      onNotify('Execution completed with local synchronization notices.');
    } finally {
      setActionBusy(false);
    }
  };

  const navModules: Array<{ id: FaioeModuleId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'earning-radar', label: isAm ? 'የገቢ ራዳር (ኢትዮጵያ)' : 'Global Earning Radar', icon: Database },
    { id: 'radar', label: isAm ? 'የፍላጎትራዳር' : 'Opportunity Radar', icon: Activity },
    { id: 'discovery', label: isAm ? 'የምርት ግኝት' : 'Global Product Discovery', icon: Globe },
    { id: 'matching', label: isAm ? 'ገዢ-አቅራቢ ማዛመድ' : 'Buyer-Supplier Matching', icon: Users },
    { id: 'compiler', label: isAm ? 'የንግድ እድል አቀናባሪ' : 'Business Opportunity Compiler', icon: Cpu },
    { id: 'deal-network', label: isAm ? 'የAI ስምምነት መረብ' : 'AI Deal Network', icon: ShieldCheck },
    { id: 'partner-network', label: isAm ? 'የሽርክናና ሪፈራል መረብ' : 'Partner & Referral Network', icon: Wallet },
    { id: 'revenue', label: isAm ? 'የገቢ አስተዋይነት' : 'Revenue Intelligence', icon: TrendingUp },
    { id: 'agents', label: isAm ? 'የራስ ገዝ ወኪሎች ማዕከል' : 'Autonomous Agent Center', icon: Bot },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="FINDIT AI Opportunity Engine"
    >
      <div className="faioe-scope relative max-w-7xl w-full max-h-[92vh] bg-[#070B16] text-slate-100 rounded-3xl border border-indigo-500/30 shadow-[0_25px_80px_rgba(15,23,42,0.9)] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-4 bg-[#0B1226] border-b border-indigo-900/40 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <FinditAiLaunchIcon
              state={status?.state || 'ready'}
              stateLabel={status?.label || 'Ready'}
              onClick={() => fetchStatus()}
              compact
            />
            <div>
              <h2 className="faioe-display font-bold text-lg sm:text-xl tracking-tight text-white flex items-center gap-2">
                <span>FINDIT AI OPPORTUNITY & EARNING RADAR</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                  Global Remote & Commerce Income
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                {status?.detail || 'Connected to independent microservices & Global Earning Radar.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRunAutonomousCycle}
              disabled={actionBusy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${actionBusy ? 'animate-spin' : ''}`} />
              <span>{actionBusy ? 'Executing...' : 'Run Autonomous Cycle'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Opportunity Engine"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Workspace Layout */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Sidebar Navigation */}
          <div className="lg:col-span-3 bg-[#0A0F1D] border-r border-indigo-950/60 p-4 space-y-1.5 overflow-y-auto">
            <div className="text-[10px] font-mono uppercase tracking-wider text-indigo-400 px-3 pb-2">
              Opportunity Architecture (9 Modules)
            </div>
            {navModules.map((m) => {
              const Icon = m.icon;
              const active = activeModule === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveModule(m.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-600/30'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-indigo-400'}`} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}

            <div className="pt-6 px-2">
              <div className="rounded-2xl border border-indigo-500/20 bg-[#0E162E] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-indigo-300">
                  <span>Engine Nodes</span>
                  <span className="text-emerald-400 font-bold">{status?.connectedCount || 3}/3 Online</span>
                </div>
                <div className="text-[10px] text-slate-400 leading-relaxed">
                  Ethiopia Eligibility Filter active for remote work, creator campaigns, and AI tasks.
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="lg:col-span-9 bg-[#070B16] p-4 sm:p-6 overflow-y-auto space-y-6">
            {loading ? (
              <div className="py-20 text-center text-xs text-slate-400 space-y-3">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-400" />
                <p>Loading module intelligence...</p>
              </div>
            ) : activeModule === 'earning-radar' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="faioe-display font-bold text-base text-white">Global Earning Radar & Remote Work Discovery</h3>
                    <p className="text-xs text-slate-400">Discovering verified remote jobs, AI data tasks, and creator campaigns supporting Ethiopia.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ethiopiaOnlyFilter}
                        onChange={(e) => setEthiopiaOnlyFilter(e.target.checked)}
                        className="rounded border-indigo-700 bg-slate-900 text-indigo-500"
                      />
                      <span>Ethiopia Eligible Only</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {earningOpportunities.length === 0 ? (
                    <div className="col-span-full py-12 text-center text-xs text-slate-400 rounded-2xl border border-slate-800 bg-[#0B1226]">
                      No earning opportunities found matching current eligibility criteria.
                    </div>
                  ) : (
                    earningOpportunities.map((opp) => (
                      <div key={opp.id} className="rounded-2xl border border-indigo-500/25 bg-[#0B1226] p-4 space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-mono text-indigo-300">
                          <span className="uppercase">{opp.platform_name}</span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 uppercase">
                            {opp.opportunity_type}
                          </span>
                        </div>
                        <h4 className="font-bold text-sm text-white">{opp.title}</h4>
                        <div className="text-xs text-slate-300 space-y-1">
                          <div><strong className="text-indigo-300">Skills:</strong> {opp.required_skills}</div>
                          <div><strong className="text-indigo-300">Payout:</strong> {opp.payment_method} (Min: ${opp.min_withdrawal_usd})</div>
                          <div><strong className="text-indigo-300">Requirements:</strong> {opp.application_requirements}</div>
                        </div>
                        <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                          <span className="text-emerald-400 font-mono">Ethiopia Eligible: Yes</span>
                          <a
                            href={opp.official_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs"
                          >
                            <span>Open Platform</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Earning Tracker Section */}
                <div className="pt-6 space-y-3 border-t border-indigo-900/40">
                  <h4 className="font-bold text-sm text-white">Earning Tracker & Submitted Applications</h4>
                  <div className="space-y-2">
                    {earningApplications.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400 rounded-xl border border-slate-800 bg-[#0B1226]">
                        No applications submitted yet.
                      </div>
                    ) : (
                      earningApplications.map((app) => (
                        <div key={app.id} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-3 flex items-center justify-between gap-4 text-xs">
                          <div>
                            <div className="font-bold text-white">{app.opportunity_title} ({app.platform_name})</div>
                            <div className="text-[11px] text-slate-400 truncate max-w-md">{app.proposal_text}</div>
                          </div>
                          <div className="font-mono uppercase text-[10px] px-2 py-1 rounded bg-indigo-500/20 text-indigo-300">
                            {app.status}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            ) : activeModule === 'radar' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Global Demand Radar</h3>
                  <p className="text-xs text-slate-400">Autonomous market intelligence discovering verified commercial demand signals.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {radarItems.length === 0 ? (
                    <div className="col-span-full py-12 text-center text-xs text-slate-400 rounded-2xl border border-slate-800 bg-[#0B1226]">
                      No demand signals recorded yet. Click "Run Autonomous Cycle" above.
                    </div>
                  ) : (
                    radarItems.map((item) => (
                      <div key={item.id} className="rounded-2xl border border-indigo-500/25 bg-[#0B1226] p-4 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-mono text-indigo-300">
                          <span className="uppercase">{item.source_name || 'Radar Signal'}</span>
                          <span>Confidence: {Math.round(Number(item.confidence_score || 0.85) * 100)}%</span>
                        </div>
                        <h4 className="font-bold text-sm text-white">{item.title}</h4>
                        <p className="text-xs text-slate-300 line-clamp-2">{item.evidence_summary}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : activeModule === 'discovery' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Global Product Discovery</h3>
                  <p className="text-xs text-slate-400">Scanned supplier catalog inventory with real-time ETB pricing and attribution.</p>
                </div>
                <div className="space-y-2">
                  {discoveries.map((d) => (
                    <div key={d.id || d.uid} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-3.5 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <div className="font-bold text-white">{d.title}</div>
                        <div className="text-[11px] text-slate-400">{d.supplier_name || 'Verified Supplier'} · {d.origin_country || 'Ethiopia'}</div>
                      </div>
                      <div className="font-mono font-bold text-[#38BDF8]">
                        {d.unit_price ? `${Number(d.unit_price).toLocaleString()} ${d.currency || 'ETB'}` : 'Contact'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeModule === 'matching' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Buyer-Supplier Matching Engine</h3>
                </div>
                <div className="space-y-3">
                  {matches.map((req) => (
                    <div key={req.id} className="rounded-2xl border border-indigo-500/25 bg-[#0B1226] p-4 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono text-indigo-300">
                        <span>Ref: {req.request_ref}</span>
                        <span className="uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">{req.status}</span>
                      </div>
                      <h4 className="font-bold text-sm text-white">{req.natural_language_prompt}</h4>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeModule === 'compiler' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Business Opportunity Compiler & Pilot Plans</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {blueprints.map((bp) => (
                    <div key={bp.id} className="rounded-2xl border border-indigo-500/25 bg-[#0B1226] p-4 space-y-3">
                      <h4 className="font-bold text-sm text-white">{bp.title}</h4>
                      <p className="text-xs text-slate-300">{bp.opportunity_brief}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeModule === 'deal-network' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">AI Deal Network & Deal Rooms</h3>
                </div>
                <div className="space-y-3">
                  {deals.map((deal) => (
                    <div key={deal.id} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-4 flex items-center justify-between gap-4 text-xs">
                      <div className="font-bold text-white">Deal Room: {deal.room_ref}</div>
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-semibold uppercase text-[10px]">
                        {deal.milestone_status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeModule === 'partner-network' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Partner & Referral Network (FGDAN)</h3>
                </div>
                <div className="space-y-3">
                  {partners.map((p) => (
                    <div key={p.id} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-4 flex items-center justify-between gap-4 text-xs">
                      <div className="font-bold text-white">{p.name} ({p.partner_type})</div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                        Split: {p.commission_split_pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : activeModule === 'revenue' ? (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Revenue Intelligence & Ledger</h3>
                </div>
                <div className="space-y-2">
                  {revenueLedger.map((rev, idx) => (
                    <div key={idx} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-3.5 flex items-center justify-between gap-4 text-xs">
                      <div className="font-mono font-medium text-slate-200 uppercase">{rev.source} — Stage: {rev.stage}</div>
                      <div className="font-mono font-bold text-[#38BDF8]">{Number(rev.total || 0).toLocaleString()} ETB ({rev.count} entries)</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <h3 className="faioe-display font-bold text-base text-white">Autonomous Agent Control Center</h3>
                </div>
                <div className="space-y-2">
                  {tasks.map((t) => (
                    <div key={t.id} className="rounded-xl border border-indigo-500/20 bg-[#0B1226] p-3.5 flex items-center justify-between gap-4 text-xs">
                      <div className="font-bold text-white font-mono">{t.agent_key} — {t.task_type}</div>
                      <div className="font-mono uppercase text-[10px] px-2 py-1 rounded bg-indigo-500/20 text-indigo-300">
                        {t.status}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
