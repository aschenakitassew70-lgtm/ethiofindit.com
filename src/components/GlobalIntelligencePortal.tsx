import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  ArrowLeft,
  Bot,
  Building,
  CheckCircle2,
  Cpu,
  DollarSign,
  Globe,
  Layers,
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

interface GlobalIntelligencePortalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<string, number>;
  user: MarketplaceUser | null;
  onNotify: (msg: string) => void;
}

export function GlobalIntelligencePortal({
  open,
  onClose,
  language,
  currency,
  rates,
  user,
  onNotify,
}: GlobalIntelligencePortalProps) {
  const [activeEngine, setActiveEngine] = useState<'demand' | 'supply' | 'talent' | 'transaction' | 'operations'>('demand');
  const [data, setData] = useState<{
    demand: Array<any>;
    supply: Array<any>;
    talent: Array<any>;
    ledger: Array<any>;
    agents: Array<any>;
    summary: { collectedRevenueEtb: number; pendingRevenueEtb: number; demandSignalsCount: number; talentProjectsCount: number };
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const isAm = language === 'am';

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/global-intelligence/overview');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch {
      // Fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      fetchOverview();
    }
  }, [open, fetchOverview]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="FINDIT GLOBAL INTELLIGENCE"
    >
      <div className="relative max-w-7xl w-full max-h-[92vh] bg-[#050B14] text-slate-100 rounded-3xl border border-sky-500/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#091325] border-b border-sky-900/50 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-sky-500"></span>
            </span>
            <div>
              <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight text-white flex items-center gap-2">
                <span>FINDIT GLOBAL INTELLIGENCE</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
                  Global Autonomous Network
                </span>
              </h2>
              <p className="text-xs text-sky-200/70">
                Demand Intelligence, Supply Intelligence, Talent Exchange, Transaction Revenue & AI Operations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={fetchOverview}
              aria-label="Refresh"
              className="p-2 rounded-xl bg-sky-900/40 hover:bg-sky-900 text-sky-200 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 border border-white/15 text-xs font-semibold transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Global Intelligence"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        {data?.summary && (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-px bg-sky-950/40 border-b border-sky-900/40 text-xs text-center shrink-0">
            <div className="bg-[#07101E] p-3">
              <div className="text-sky-300/70 uppercase text-[10px] font-mono">Collected Revenue</div>
              <div className="font-mono font-bold text-sm text-emerald-400">{data.summary.collectedRevenueEtb.toLocaleString()} ETB</div>
            </div>
            <div className="bg-[#07101E] p-3">
              <div className="text-sky-300/70 uppercase text-[10px] font-mono">Pending / Expected</div>
              <div className="font-mono font-bold text-sm text-[#38BDF8]">{data.summary.pendingRevenueEtb.toLocaleString()} ETB</div>
            </div>
            <div className="bg-[#07101E] p-3">
              <div className="text-sky-300/70 uppercase text-[10px] font-mono">Demand Signals</div>
              <div className="font-mono font-bold text-sm text-white">{data.summary.demandSignalsCount} Live</div>
            </div>
            <div className="bg-[#07101E] p-3">
              <div className="text-sky-300/70 uppercase text-[10px] font-mono">Talent Projects</div>
              <div className="font-mono font-bold text-sm text-[#F5CE62]">{data.summary.talentProjectsCount} Active</div>
            </div>
          </div>
        )}

        {/* Navigation Tabs (5 Isolated Engines) */}
        <div className="flex flex-wrap items-center gap-2 px-6 py-3 bg-[#060D19] border-b border-sky-900/40 shrink-0 text-xs font-semibold">
          {[
            { id: 'demand', label: isAm ? '1. የፍላጎት ኢንተለጀንስ' : '1. Global Demand Intelligence', icon: Activity },
            { id: 'supply', label: isAm ? '2. የአቅርቦት ኢንተለጀንስ' : '2. Global Supply Intelligence', icon: Globe },
            { id: 'talent', label: isAm ? '3. የባለሙያዎች ልውውጥ' : '3. Global Talent Exchange', icon: Users },
            { id: 'transaction', label: isAm ? '4. የግብይት ገቢ' : '4. Transaction Revenue Engine', icon: DollarSign },
            { id: 'operations', label: isAm ? '5. የራስ ገዝ AI ስፔሻሊስቶች' : '5. Autonomous AI Operations', icon: Cpu },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeEngine === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveEngine(tab.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/30'
                    : 'bg-[#0E1B30] text-sky-200/80 hover:bg-[#152B4D] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Viewport */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-20 text-center text-xs text-sky-200/75">Loading Global Intelligence network...</div>
          ) : activeEngine === 'demand' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">1. Global Demand Intelligence Engine</h3>
                <p className="text-xs text-sky-200/70">Autonomous discovery of unmet commercial demand and international RFQ opportunities.</p>
              </div>
              <div className="space-y-2">
                {data?.demand?.map((item) => (
                  <div key={item.id} className="rounded-xl border border-sky-900/60 bg-[#07101E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{item.title}</div>
                      <div className="text-[11px] text-sky-200/70">Source: {item.source_platform} · Region: {item.region} · Strength: {item.demand_strength}%</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-[#38BDF8]">${Number(item.estimated_value_usd).toLocaleString()} USD</div>
                      <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px] uppercase">{item.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeEngine === 'supply' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">2. Global Supply Intelligence Engine</h3>
                <p className="text-xs text-sky-200/70">Public supplier offers, pricing comparisons, and strict human approval gates before import.</p>
              </div>
              <div className="space-y-2">
                {data?.supply?.map((sup) => (
                  <div key={sup.id} className="rounded-xl border border-sky-900/60 bg-[#07101E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{sup.product_title} — <span className="text-sky-300">{sup.supplier_name}</span></div>
                      <div className="text-[11px] text-sky-200/70">Availability: {sup.availability}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="font-mono font-bold text-emerald-400">${sup.unit_price_usd} USD</div>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/global-intelligence/supply/${sup.id}/approve-import`, { method: 'POST' });
                          onNotify('Supplier offer import approved by human operator.');
                          fetchOverview();
                        }}
                        className={`px-3 py-1.5 rounded-lg font-bold text-xs ${sup.import_approved ? 'bg-emerald-600 text-white' : 'bg-sky-600 hover:bg-sky-500 text-white'}`}
                      >
                        {sup.import_approved ? 'Import Approved' : 'Approve Import'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeEngine === 'talent' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">3. Global Talent Exchange</h3>
                <p className="text-xs text-sky-200/70">Connecting international clients with Ethiopian & global architects, 3D visualizers, and digital producers.</p>
              </div>
              <div className="space-y-2">
                {data?.talent?.map((tal) => (
                  <div key={tal.id} className="rounded-xl border border-sky-900/60 bg-[#07101E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{tal.client_name} — {tal.service_category}</div>
                      <div className="text-[11px] text-sky-200/70">Status: {tal.status}</div>
                    </div>
                    <div className="font-mono font-bold text-[#F5CE62]">${Number(tal.budget_usd).toLocaleString()} USD</div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeEngine === 'transaction' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">4. Transaction Revenue Engine</h3>
                <p className="text-xs text-sky-200/70">Transparent seller subscriptions, featured listings, lead fees, and actual collected money ledger.</p>
              </div>
              <div className="space-y-2">
                {data?.ledger?.map((tx) => (
                  <div key={tx.id} className="rounded-xl border border-sky-900/60 bg-[#07101E] p-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{tx.revenue_stream}</div>
                      <div className="text-[11px] text-sky-200/70">Stage: {tx.stage} · Verified Payment: {tx.verified_payment ? 'Yes' : 'No'}</div>
                    </div>
                    <div className="font-mono font-bold text-emerald-400">{Number(tx.amount_etb).toLocaleString()} ETB</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">5. Autonomous AI Operations Center</h3>
                <p className="text-xs text-sky-200/70">Event-driven and scheduled agents monitoring requests, matching opportunities, and preventing errors.</p>
              </div>
              <div className="space-y-2">
                {data?.agents?.map((agt) => (
                  <div key={agt.id} className="rounded-xl border border-sky-900/60 bg-[#07101E] p-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{agt.agent_name}</div>
                      <div className="text-[11px] text-sky-200/70">{agt.task_description}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] uppercase">
                      {agt.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
