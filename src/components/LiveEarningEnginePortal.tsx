import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity,
  ArrowLeft,
  Building,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  Layers,
  Plus,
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

interface LiveEarningPortalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<string, number>;
  user: MarketplaceUser | null;
  onNotify: (msg: string) => void;
}

export function LiveEarningEnginePortal({
  open,
  onClose,
  language,
  currency,
  rates,
  user,
  onNotify,
}: LiveEarningPortalProps) {
  const [activeTab, setActiveTab] = useState<'scout' | 'matcher' | 'architecture' | 'offers' | 'followup' | 'ledger'>('scout');
  const [overview, setOverview] = useState<{
    scouts: Array<any>;
    matches: Array<any>;
    archLeads: Array<any>;
    offers: Array<any>;
    ledger: Array<any>;
    summary: { pendingRevenueEtb: number; expectedRevenueEtb: number; verifiedReceivedRevenueEtb: number; scoutsCount: number; archLeadsCount: number };
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [newScoutTitle, setNewScoutTitle] = useState('');
  const [newScoutBudget, setNewScoutBudget] = useState('50000');

  const isAm = language === 'am';

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/live-earning/overview');
      if (res.ok) {
        const data = await res.json();
        setOverview(data);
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

  const handleCreateScout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScoutTitle.trim()) return;
    try {
      const res = await fetch('/api/live-earning/scouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newScoutTitle, budgetEtb: Number(newScoutBudget) }),
      });
      if (res.ok) {
        setNewScoutTitle('');
        onNotify('Demand scout added successfully.');
        fetchOverview();
      }
    } catch {
      onNotify('Failed to add demand scout.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="LIVE EARNING ENGINE"
    >
      <div className="relative max-w-6xl w-full max-h-[92vh] bg-[#0A1810] text-[#E4DED2] rounded-3xl border border-emerald-500/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#050D08] border-b border-emerald-900/50 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
            <div>
              <h2 className="font-display font-bold text-lg sm:text-xl tracking-tight text-white flex items-center gap-2">
                <span>LIVE EARNING ENGINE</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  Real Revenue & Commission Hub
                </span>
              </h2>
              <p className="text-xs text-emerald-200/70">
                Demand Scout, Matcher, Architecture Scout, Offer Generator, Follow-up & Verified Ledger.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={fetchOverview}
              aria-label="Refresh"
              className="p-2 rounded-xl bg-emerald-900/40 hover:bg-emerald-900 text-emerald-200 transition-colors cursor-pointer"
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
              aria-label="Close Live Earning Engine"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metrics Ribbon */}
        {overview?.summary && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-emerald-950/40 border-b border-emerald-900/40 text-xs text-center shrink-0">
            <div className="bg-[#07140E] p-3">
              <div className="text-emerald-300/70 uppercase text-[10px] font-mono">Pending / Forecasted</div>
              <div className="font-mono font-bold text-sm text-white">{overview.summary.pendingRevenueEtb.toLocaleString()} ETB</div>
            </div>
            <div className="bg-[#07140E] p-3">
              <div className="text-emerald-300/70 uppercase text-[10px] font-mono">Expected Active Deals</div>
              <div className="font-mono font-bold text-sm text-[#F5CE62]">{overview.summary.expectedRevenueEtb.toLocaleString()} ETB</div>
            </div>
            <div className="bg-[#07140E] p-3">
              <div className="text-emerald-300/70 uppercase text-[10px] font-mono">Verified Received Revenue</div>
              <div className="font-mono font-bold text-sm text-emerald-400">{overview.summary.verifiedReceivedRevenueEtb.toLocaleString()} ETB</div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 px-6 py-3 bg-[#06100B] border-b border-emerald-900/40 shrink-0 text-xs font-semibold">
          {[
            { id: 'scout', label: isAm ? 'የፍላጎት ስካውት' : 'Demand Scout', icon: Activity },
            { id: 'matcher', label: isAm ? 'አዛማጅ' : 'Buyer/Seller Matcher', icon: Users },
            { id: 'architecture', label: isAm ? 'የህንፃ ጥንሰሳ' : 'Architecture Scout', icon: Building },
            { id: 'offers', label: isAm ? 'የቅናሽ ማመንጫ' : 'Offer Generator', icon: Sparkles },
            { id: 'followup', label: isAm ? 'ተከታታይ ረዳት' : 'Follow-up Assistant', icon: ShieldCheck },
            { id: 'ledger', label: isAm ? 'የገቢ መዝገብ' : 'Revenue Ledger', icon: DollarSign },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : 'bg-[#0E2218] text-emerald-200/80 hover:bg-[#153526] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-20 text-center text-xs text-emerald-200/70">Loading Live Earning Engine modules...</div>
          ) : activeTab === 'scout' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm text-white">Demand Scout Module</h3>
                  <p className="text-xs text-emerald-200/70">Real-time capture of incoming buyer requests, RFQs, and commercial inquiries.</p>
                </div>
                <form onSubmit={handleCreateScout} className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={newScoutTitle}
                    onChange={(e) => setNewScoutTitle(e.target.value)}
                    placeholder="New buyer requirement..."
                    className="rounded-xl bg-[#030A07] border border-emerald-800 px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-xl bg-[#F5CE62] text-[#050C09] font-bold text-xs">
                    Add Scout
                  </button>
                </form>
              </div>

              <div className="space-y-2">
                {overview?.scouts?.map((s) => (
                  <div key={s.id} className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{s.title}</div>
                      <div className="text-[11px] text-emerald-200/70">Source: {s.source} · Budget: {Number(s.budget_etb).toLocaleString()} ETB · Contact: {s.contact_info}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 text-emerald-300 font-mono uppercase text-[10px]">
                      {s.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'matcher' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">Buyer / Seller Matcher Module</h3>
                <p className="text-xs text-emerald-200/70">Connecting verified buyer demand to registered merchants with transparent commission tracking.</p>
              </div>
              <div className="space-y-2">
                {overview?.matches?.map((m) => (
                  <div key={m.id} className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">Demand: {m.demand_title}</div>
                      <div className="text-[11px] text-emerald-200/70">Matched Entity: {m.matched_entity} · Score: {m.match_score}%</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-[#F5CE62]/20 text-[#F5CE62] font-mono uppercase text-[10px]">
                      {m.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'architecture' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">Architecture Client Scout Module</h3>
                <p className="text-xs text-emerald-200/70">High-value architectural design, structural blueprints, and 3D rendering service enquiries.</p>
              </div>
              <div className="space-y-2">
                {overview?.archLeads?.map((l) => (
                  <div key={l.id} className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-4 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{l.client_name} — {l.project_scope}</div>
                      <div className="text-[11px] text-emerald-200/70">Location: {l.location} · Est. Fee: {Number(l.estimated_fee_etb).toLocaleString()} ETB</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-sky-500/20 text-sky-300 font-mono uppercase text-[10px]">
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'offers' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">Offer Generator & Paid Promotions</h3>
                <p className="text-xs text-emerald-200/70">Seller-paid featured spotlight packages and commission-backed promotion offers.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {overview?.offers?.map((o) => (
                  <div key={o.id} className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300">
                      <span>{o.service_type}</span>
                      <span className="text-[#F5CE62] font-bold">{Number(o.price_etb).toLocaleString()} ETB</span>
                    </div>
                    <h4 className="font-bold text-sm text-white">{o.title}</h4>
                    <p className="text-xs text-emerald-200/80">{o.deliverables}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : activeTab === 'followup' ? (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">Follow-up Assistant & Conversion Workflow</h3>
                <p className="text-xs text-emerald-200/70">Automated cadence for nurturing inquiries, gathering quotations, and securing approvals.</p>
              </div>
              <div className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-6 text-center text-xs text-emerald-200/80 space-y-2">
                <ShieldCheck className="w-8 h-8 text-[#F5CE62] mx-auto" />
                <p>All follow-up drafts and outreach messages require explicit owner review before sending to ensure compliance and prevent spam.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-white">Revenue and Payment Ledger</h3>
                <p className="text-xs text-emerald-200/70">Strict separation of pending, expected, and verified received money.</p>
              </div>
              <div className="space-y-2">
                {overview?.ledger?.map((led) => (
                  <div key={led.id} className="rounded-xl border border-emerald-900/60 bg-[#07140E] p-3.5 flex items-center justify-between gap-4 text-xs">
                    <div>
                      <div className="font-bold text-white">{led.source_reference}</div>
                      <div className="text-[11px] text-emerald-200/70">Method: {led.payment_method} · Verified: {led.verified_at || 'Pending'}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-emerald-400">{Number(led.amount_etb).toLocaleString()} ETB</div>
                      <div className="font-mono text-[10px] text-emerald-300 uppercase">{led.stage}</div>
                    </div>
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
