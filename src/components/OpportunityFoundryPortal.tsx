import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bot,
  Box,
  Building,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Cpu,
  DollarSign,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  Filter,
  Globe,
  Layers,
  Lock,
  MapPin,
  Maximize2,
  Network,
  Play,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { OpportunityFoundrySvg } from './OpportunityFoundryIcon';

interface OpportunityFoundryPortalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<string, number>;
  user: MarketplaceUser | null;
  onNotify: (msg: string) => void;
  initialTab?: FoundryTab;
}

export type FoundryTab =
  | 'milestone'
  | 'compiler'
  | 'network'
  | 'offers'
  | 'negotiation'
  | 'predictions'
  | 'memory'
  | 'ledger'
  | 'graph';

export function OpportunityFoundryPortal({
  open,
  onClose,
  language,
  currency,
  rates,
  user,
  onNotify,
  initialTab = 'milestone',
}: OpportunityFoundryPortalProps) {
  const [activeTab, setActiveTab] = useState<FoundryTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [selectedReqRef, setSelectedReqRef] = useState<string>('REQ-2070-002');

  // Compiler form inputs
  const [naturalQueryInput, setNaturalQueryInput] = useState(
    'Need 20 sets of 10kVA Pure Sine Wave Hybrid Solar Inverters and 48V Lithium Battery Banks for cold-storage in Hawassa Industrial Corridor.'
  );
  const [buyerNameInput, setBuyerNameInput] = useState('Sidama Fresh Produce Exports');
  const [buyerLocationInput, setBuyerLocationInput] = useState('Hawassa, Ethiopia');
  const [categoryInput, setCategoryInput] = useState('Solar & Energy Storage');
  const [budgetInput, setBudgetInput] = useState('920000');
  const [compiling, setCompiling] = useState(false);

  // Negotiation form input
  const [counterPriceInput, setCounterPriceInput] = useState('890000');
  const [negotiationMsgInput, setNegotiationMsgInput] = useState(
    'Propose package price with free on-site commissioning in Hawassa within 6 business days.'
  );
  const [negotiating, setNegotiating] = useState(false);

  // Settlement action
  const [settling, setSettling] = useState(false);
  const [paymentReferenceInput, setPaymentReferenceInput] = useState('');

  const isAm = language === 'am';

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/findit-2070/foundry');
      if (res.ok) {
        const json = await res.json();
        setData(json);
        if (json.requests && json.requests.length > 0 && !selectedReqRef) {
          setSelectedReqRef(json.requests[0].request_ref);
        }
      }
    } catch {
      // Offline fallback
    } finally {
      setLoading(false);
    }
  }, [selectedReqRef]);

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open, fetchData]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const activeRequest = useMemo(() => {
    if (!data?.requests) return null;
    return data.requests.find((r: any) => r.request_ref === selectedReqRef) || data.requests[0];
  }, [data, selectedReqRef]);

  const activeStructuredSpec = useMemo(() => {
    if (!activeRequest?.structured_spec) return null;
    try {
      return typeof activeRequest.structured_spec === 'string'
        ? JSON.parse(activeRequest.structured_spec)
        : activeRequest.structured_spec;
    } catch {
      return null;
    }
  }, [activeRequest]);

  const activeNetwork = useMemo(() => {
    if (!activeRequest?.temporary_network) return null;
    try {
      return typeof activeRequest.temporary_network === 'string'
        ? JSON.parse(activeRequest.temporary_network)
        : activeRequest.temporary_network;
    } catch {
      return null;
    }
  }, [activeRequest]);

  const activeOffers = useMemo(() => {
    if (!data?.offers || !selectedReqRef) return [];
    return data.offers.filter((o: any) => o.request_ref === selectedReqRef);
  }, [data, selectedReqRef]);

  const activeNegotiations = useMemo(() => {
    if (!data?.negotiations || !selectedReqRef) return [];
    return data.negotiations.filter((n: any) => n.request_ref === selectedReqRef);
  }, [data, selectedReqRef]);

  // Handle Compiler submission
  const handleCompile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!naturalQueryInput.trim()) {
      onNotify('Please enter a natural-language buyer request.');
      return;
    }
    setCompiling(true);
    try {
      const res = await fetch('/api/findit-2070/foundry/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          naturalQuery: naturalQueryInput,
          buyerName: buyerNameInput,
          buyerLocation: buyerLocationInput,
          category: categoryInput,
          budgetEtb: Number(budgetInput) || 250000,
        }),
      });
      const resJson = await res.json();
      if (res.ok && resJson.ok) {
        onNotify(`Compiled request into structured economy spec: ${resJson.requestRef}`);
        setSelectedReqRef(resJson.requestRef);
        await fetchData();
        setActiveTab('network');
      } else {
        onNotify(resJson.error || 'Failed to compile request.');
      }
    } catch {
      onNotify('Compiler network error. Please try again.');
    } finally {
      setCompiling(false);
    }
  };

  // Handle Negotiation Action
  const handleNegotiate = async (action: 'agent_proposal' | 'human_approve') => {
    if (!selectedReqRef) return;
    setNegotiating(true);
    try {
      const res = await fetch('/api/findit-2070/foundry/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestRef: selectedReqRef,
          action,
          counterPriceEtb: Number(counterPriceInput) || 890000,
          messageText: negotiationMsgInput,
          humanApproved: action === 'human_approve',
        }),
      });
      const resJson = await res.json();
      if (res.ok && resJson.ok) {
        onNotify(resJson.message);
        await fetchData();
      } else {
        onNotify(resJson.error || 'Negotiation failed.');
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setNegotiating(false);
    }
  };

  // Settle Deal & Record Revenue (Milestone Completion — Requires Verified Payment Reference)
  const handleSettleDeal = async () => {
    if (!selectedReqRef) return;
    const cleanRef = paymentReferenceInput.trim();
    if (cleanRef.length < 5) {
      onNotify('Enter a real payment transaction reference (at least 5 characters) before confirming cash collection.');
      return;
    }
    setSettling(true);
    try {
      const res = await fetch('/api/findit-2070/foundry/settle-deal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestRef: selectedReqRef,
          paymentMethod: 'Telebirr Escrow',
          paymentReference: cleanRef,
          commissionRate: 0.04,
          verifiedBy: user?.email || 'admin',
        }),
      });
      const resJson = await res.json();
      if (res.ok && resJson.ok) {
        onNotify(`Deal verified! Commission of ${resJson.totalEarnedEtb.toLocaleString()} ETB deposited to ledger.`);
        setPaymentReferenceInput('');
        await fetchData();
        setActiveTab('ledger');
      } else {
        onNotify(resJson.error || 'Settlement failed.');
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setSettling(false);
    }
  };

  if (!open) return null;

  const tabs: Array<{ id: FoundryTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'milestone', label: isAm ? 'የመጀመሪያው ገቢ ምዕራፍ' : '1. First Real Milestone', icon: Award },
    { id: 'compiler', label: isAm ? 'የፍላጎት ማቀናበሪያ' : '2. Request-to-Economy Compiler', icon: Cpu },
    { id: 'network', label: isAm ? 'ጊዜያዊ የንግድ መረብ' : '3. Temporary Business Network', icon: Network },
    { id: 'offers', label: isAm ? 'የአቅራቢዎች ዋጋ' : '4. Competitive Offer Generator', icon: Layers },
    { id: 'negotiation', label: isAm ? 'ራስ-ገዝ ድርድር' : '5. Autonomous Negotiation', icon: Bot },
    { id: 'predictions', label: isAm ? 'የገበያ ትንበያ' : '6. Opportunity Prediction', icon: TrendingUp },
    { id: 'memory', label: isAm ? 'ያልተሟሉ ፍላጎቶች' : '7. Opportunity Memory', icon: Clock },
    { id: 'ledger', label: isAm ? 'የገቢ መዝገብ' : '8. Revenue Compiler Ledger', icon: DollarSign },
    { id: 'graph', label: isAm ? 'ዓለም አቀፍ ኢኮኖሚ ግራፍ' : '9. Global Economic Graph', icon: Globe },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030611]/95 backdrop-blur-xl flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="FINDIT 2070 — OPPORTUNITY FOUNDRY"
    >
      <div className="relative max-w-7xl w-full max-h-[94vh] bg-gradient-to-b from-[#0B0F24] via-[#060A18] to-[#03060E] text-slate-100 rounded-3xl border border-amber-400/40 shadow-[0_0_90px_rgba(245,206,98,0.22)] flex flex-col overflow-hidden">
        {/* Top Futuristic Command Bar */}
        <div className="px-5 py-4 bg-[#0E1530]/90 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#040816] border border-amber-400/60 shadow-[0_0_20px_rgba(245,206,98,0.35)]">
              <OpportunityFoundrySvg className="h-8 w-8" />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-lg sm:text-xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-cyan-300">
                  FINDIT 2070 · OPPORTUNITY FOUNDRY
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-500/50 uppercase tracking-widest">
                  {isAm ? 'የንግድ ማመንጫ' : 'REQUEST-TO-ECONOMY'}
                </span>
              </div>
              <p className="text-[11px] text-amber-200/70 font-mono">
                {isAm
                  ? 'የተጠቃሚን ፍላጎት ወደ ተቀናጀ ንግድ፣ የአቅራቢዎች ውድድር እና የተረጋገጠ ገቢ የሚቀይር ማዕከል'
                  : 'Compiles Unmet Buyer Demand into Coordinated Business Networks & Verified Revenue'}
              </p>
            </div>
          </div>

          {/* Quick Metrics Header Pills */}
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-mono font-bold">
                {isAm ? 'የተሰበሰበ ገቢ: ' : 'Verified Cash: '}
                <span className="text-white">
                  {Number(data?.summary?.verifiedCollectedEtb ?? 0).toLocaleString()} ETB
                </span>
              </span>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[11px] font-mono font-bold">
                {isAm ? 'ንቁ ፍላጎቶች: ' : 'Active Pipelines: '}
                <span className="text-white">{data?.summary?.totalRequestsCount ?? 0}</span>
              </span>
            </div>

            <button
              type="button"
              onClick={fetchData}
              disabled={loading}
              title="Refresh Foundry"
              aria-label="Refresh Foundry"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-200 border border-white/15 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Foundry"
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Security & Human Gate Warning Ribbon */}
        <div className="px-5 py-2 bg-gradient-to-r from-amber-950/40 via-cyan-950/40 to-slate-900 border-b border-amber-500/20 text-[11px] text-amber-200/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong>{isAm ? 'የደህንነት መመሪያ:' : 'CORE INTEGRITY & HUMAN GATE:'}</strong>{' '}
              {isAm
                ? 'የሰው ፈቃድ ግዴታ ነው — ያለ ሰው ማረጋገጫ ምንም ዓይነት ህጋዊ ውል ወይም የገንዘብ ክፍያ አይከናወንም።'
                : 'Human approval is strictly required for financial commitments, external contacts, supplier onboarding, and payments.'}
            </span>
          </div>
          <span className="hidden md:inline font-mono text-[10px] text-cyan-400/80 uppercase">
            ADD-ONLY · ZERO FABRICATION · ETHIOPIA COLD-START READY
          </span>
        </div>

        {/* Main Body: Sidebar Tabs + Content Area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Navigation Tabs (Sidebar on desktop, scrollbar on mobile) */}
          <div className="w-full md:w-64 bg-[#070B1C]/80 border-b md:border-b-0 md:border-r border-amber-500/20 p-2 sm:p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto shrink-0">
            <div className="hidden md:block px-3 py-2 text-[10px] font-mono uppercase tracking-wider text-amber-400/70">
              {isAm ? 'የኦፖርቹኒቲ ማዕከላት' : 'Foundry Systems'}
            </div>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap text-left shrink-0 ${
                    isActive
                      ? 'bg-gradient-to-r from-amber-500/20 via-cyan-500/10 to-transparent text-amber-300 border border-amber-500/40 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-500'}`} />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}

            {/* Active Request Switcher */}
            <div className="hidden md:block mt-auto pt-3 border-t border-white/10">
              <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-2">
                {isAm ? 'ንቁ ፍላጎት ይምረጡ' : 'Active Pipeline'}
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {data?.requests?.map((r: any) => (
                  <button
                    key={r.request_ref}
                    type="button"
                    onClick={() => setSelectedReqRef(r.request_ref)}
                    className={`w-full text-left p-2 rounded-lg text-[11px] border transition-all ${
                      selectedReqRef === r.request_ref
                        ? 'bg-amber-950/40 border-amber-400/50 text-amber-200'
                        : 'bg-white/5 border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span>{r.request_ref}</span>
                      <span className="capitalize text-cyan-400">{r.status}</span>
                    </div>
                    <div className="truncate font-semibold text-white text-[11px] mt-0.5">{r.category}</div>
                    <div className="text-[10px] text-amber-300 font-mono">
                      {Number(r.budget_etb).toLocaleString()} ETB
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Tab Workspaces Viewport */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
            {/* ============================================================== */}
            {/* TAB 1: FIRST REAL MILESTONE WORKFLOW                          */}
            {/* ============================================================== */}
            {activeTab === 'milestone' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-[#071324] to-[#0E1B38] border border-emerald-500/40 shadow-xl">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono uppercase">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        {isAm ? 'የተረጋገጠ የመጀመሪያ ምዕራፍ' : 'FIRST MILESTONE VERIFIED'}
                      </div>
                      <h3 className="text-lg sm:text-xl font-black text-white font-display">
                        {isAm
                          ? 'የመጀመሪያውን እውነተኛ ክፍያ እና ኮሚሽን ማረጋገጥ'
                          : 'Process Real Customer Request · Settle Transaction · Verify Earned Commission'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                        {isAm
                          ? 'ይህ የስርዓት ምዕራፍ እውነተኛ የደንበኛ ፍላጎትን ከመቀበል ጀምሮ እስከ አቅራቢዎች ዋጋ፣ የቴሌብር ኤስክሮው ክፍያ እና የተረጋገጠ የFINDIT ኮሚሽን ድረስ ሙሉ በሙሉ ተፈትሾ የተረጋገጠበት ማሳያ ነው።'
                          : 'The core mission: never stop at demonstrations. Take genuine customer requests, assemble verified suppliers, agree on inspected terms, collect escrow payment, and log realized commission.'}
                      </p>
                    </div>

                    <div className="text-right bg-[#050C1C] p-4 rounded-xl border border-emerald-500/30">
                      <span className="text-[10px] font-mono text-emerald-400 block uppercase">
                        {isAm ? 'የተረጋገጠ ኮሚሽን' : 'Verified Live Cash'}
                      </span>
                      <span className="text-2xl font-black text-emerald-300 font-mono">
                        {Number(data?.summary?.verifiedCollectedEtb ?? 0).toLocaleString()} ETB
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {isAm ? 'ከማዕከላዊ መዝገብ የተረጋገጠ' : 'Authoritative Ledger Balance'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Milestone 5-Stage Step Flow */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  {[
                    {
                      step: '01',
                      title: isAm ? 'እውነተኛ ፍላጎት' : 'Customer Request',
                      desc: isAm ? 'የአርባምንጭ ማር ማህበር (ናሙና)' : '15x Honey Centrifuges (Sample)',
                      badge: 'Blueprint',
                    },
                    {
                      step: '02',
                      title: isAm ? 'የኢኮኖሚ ዝርዝር' : 'Economy Spec',
                      desc: isAm ? '304 ስቴይንለስ + ሎጂስቲክስ' : 'Compiled Spec & Risks',
                      badge: 'ESA/ISO Spec',
                    },
                    {
                      step: '03',
                      title: isAm ? 'የአቅራቢዎች ዋጋ' : 'Supplier Quotes',
                      desc: isAm ? 'የአዲስ አበባ ማሽነሪ ኃ/የተ/የግ/ማ' : 'Competitive Bids',
                      badge: '450,000 ETB Est.',
                    },
                    {
                      step: '04',
                      title: isAm ? 'የሰው ማረጋገጫ' : 'Human Approval',
                      desc: isAm ? 'የሰው ማረጋገጫ ግዴታ ነው' : 'Admin Gate Enforced',
                      badge: 'Required',
                    },
                    {
                      step: '05',
                      title: isAm ? 'የገቢ ማረጋገጫ' : 'Verified Commission',
                      desc: isAm ? '19,500 ETB የናሙና ዕቅድ (0 ETB ቀሪ)' : '19,500 ETB Sample Est. (Excluded)',
                      badge: 'Sample Only',
                    },
                  ].map((m) => (
                    <div
                      key={m.step}
                      className="p-4 rounded-xl bg-[#091126] border border-cyan-500/30 flex flex-col justify-between space-y-2 relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-black text-amber-400">STEP {m.step}</span>
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-xs">{m.title}</h4>
                        <p className="text-[11px] text-slate-400 leading-snug">{m.desc}</p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 inline-block w-fit">
                        {m.badge}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Live Milestone Executor for Active Request */}
                <div className="p-5 rounded-2xl bg-[#081023] border border-amber-400/40 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-400" />
                        {isAm ? 'ቀጣዩን የገቢ ስምምነት ያጠናቅቁ' : 'Advance Current Pipeline to Verified Revenue'}
                      </h4>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'የተመረጠውን ፍላጎት በእውነተኛ የቴሌብር/ቻፓ ማጣቀሻ ቁጥር ሲያረጋግጡ ብቻ ወደ ገቢ መዝገብ ይገባል።'
                          : `Selected: ${activeRequest?.request_ref || 'REQ-2070-002'} · Budget: ${Number(
                              activeRequest?.budget_etb || 920000
                            ).toLocaleString()} ETB · Requires verified gateway ref before logging cash.`}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={paymentReferenceInput}
                        onChange={(e) => setPaymentReferenceInput(e.target.value)}
                        placeholder={isAm ? 'የክፍያ ማጣቀሻ ቁጥር...' : 'Gateway Tx Ref (>=5 chars)'}
                        className="px-3 py-2 rounded-xl bg-[#040816] border border-white/15 text-xs font-mono text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none min-w-[200px]"
                      />
                      <button
                        type="button"
                        onClick={handleSettleDeal}
                        disabled={settling}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/25 transition-transform hover:scale-[1.02] flex items-center gap-2 shrink-0 cursor-pointer"
                      >
                        {settling ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>{isAm ? 'በማረጋገጥ ላይ...' : 'Verifying Settlement...'}</span>
                          </>
                        ) : (
                          <>
                            <DollarSign className="w-4 h-4" />
                            <span>{isAm ? 'ስምምነቱን አረጋግጥና ገቢውን መዝግብ' : 'Verify & Collect Commission'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 2: REQUEST-TO-ECONOMY COMPILER                            */}
            {/* ============================================================== */}
            {activeTab === 'compiler' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-cyan-400" />
                      {isAm ? 'የተጠቃሚን ፍላጎት ወደ ኢኮኖሚ ዝርዝር ማቀናበሪያ' : 'Request-to-Economy Compiler'}
                    </h3>
                    <span className="text-[10px] font-mono text-cyan-300 px-2.5 py-1 rounded-full bg-cyan-950 border border-cyan-500/40">
                      NATURAL LANGUAGE &rarr; STRUCTURED TRANSACTION
                    </span>
                  </div>

                  <form onSubmit={handleCompile} className="space-y-4">
                    <div>
                      <label className="block text-xs font-mono text-slate-300 mb-1">
                        {isAm ? 'የደንበኛ የተፈጥሮ ቋንቋ ፍላጎት:' : 'Natural-Language Buyer Request:'}
                      </label>
                      <textarea
                        value={naturalQueryInput}
                        onChange={(e) => setNaturalQueryInput(e.target.value)}
                        rows={3}
                        placeholder="e.g. Need 20 sets of 10kVA Pure Sine Wave Hybrid Solar Inverters and 48V Lithium Battery Banks for cold-storage in Hawassa Industrial Corridor."
                        className="w-full bg-[#040816] text-white text-xs rounded-xl p-3 border border-white/15 focus:border-amber-400 focus:outline-none transition-colors"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">
                          {isAm ? 'የደንበኛ ስም / ማህበር' : 'Buyer / Organization:'}
                        </label>
                        <input
                          type="text"
                          value={buyerNameInput}
                          onChange={(e) => setBuyerNameInput(e.target.value)}
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">
                          {isAm ? 'የማድረሻ ከተማ / ኮሪደር' : 'Delivery Hub / Corridor:'}
                        </label>
                        <input
                          type="text"
                          value={buyerLocationInput}
                          onChange={(e) => setBuyerLocationInput(e.target.value)}
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">
                          {isAm ? 'ምድብ' : 'Category:'}
                        </label>
                        <input
                          type="text"
                          value={categoryInput}
                          onChange={(e) => setCategoryInput(e.target.value)}
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">
                          {isAm ? 'የተገመተ በጀት (ETB)' : 'Estimated Budget (ETB):'}
                        </label>
                        <input
                          type="number"
                          value={budgetInput}
                          onChange={(e) => setBudgetInput(e.target.value)}
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2 text-[11px] text-slate-400">
                        <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                        <span>Presets:</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNaturalQueryInput(
                              'Architectural Masterplan, BIM model, and 3D interior renders for 4-story commercial building in Arba Minch.'
                            );
                            setBuyerNameInput('Abaya Commercial Builders');
                            setBuyerLocationInput('Arba Minch, Ethiopia');
                            setCategoryInput('Architecture & Design');
                            setBudgetInput('350000');
                          }}
                          className="underline hover:text-white"
                        >
                          Arba Minch Architecture
                        </button>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setNaturalQueryInput(
                              '10 sets of Commercial Wheat & Teff Cleaners with 2.5 ton/hour capacity and 12-month motor warranty.'
                            );
                            setBuyerNameInput('Tana Agro Export Union');
                            setBuyerLocationInput('Bahir Dar, Ethiopia');
                            setCategoryInput('Agro-Machinery');
                            setBudgetInput('680000');
                          }}
                          className="underline hover:text-white"
                        >
                          Bahir Dar Teff Cleaners
                        </button>
                      </div>

                      <button
                        type="submit"
                        disabled={compiling}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-extrabold text-xs shadow-lg transition-transform hover:scale-[1.02] flex items-center gap-2 cursor-pointer"
                      >
                        {compiling ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Compiling Economy...</span>
                          </>
                        ) : (
                          <>
                            <Cpu className="w-4 h-4" />
                            <span>Compile to Structured Economy</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </div>

                {/* Compiled Structured Specification Display */}
                {activeStructuredSpec && (
                  <div className="space-y-4">
                    <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <FileCheck className="w-4 h-4 text-emerald-400" />
                      Compiled Specification: {activeRequest?.request_ref}
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Product Spec */}
                      <div className="p-4 rounded-xl bg-[#081024] border border-cyan-500/30 space-y-2">
                        <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs font-bold">
                          <Box className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Product / Service Specification</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {activeStructuredSpec.productSpec}
                        </p>
                      </div>

                      {/* Delivery Requirements */}
                      <div className="p-4 rounded-xl bg-[#081024] border border-cyan-500/30 space-y-2">
                        <div className="flex items-center gap-2 text-cyan-300 font-mono text-xs font-bold">
                          <Truck className="w-3.5 h-3.5 text-cyan-400" />
                          <span>Delivery & Fulfillment Plan</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {activeStructuredSpec.deliveryRequirements}
                        </p>
                      </div>

                      {/* Estimated Costs & Risk Assessment */}
                      <div className="p-4 rounded-xl bg-[#081024] border border-cyan-500/30 space-y-2">
                        <div className="flex items-center gap-2 text-amber-300 font-mono text-xs font-bold">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                          <span>Risk Assessment & Escrow Mitigation</span>
                        </div>
                        <div className="space-y-1 text-[11px] text-slate-300">
                          <div>
                            <strong>Transit Risk:</strong> {activeStructuredSpec.riskAssessment?.transitDamageRisk}
                          </div>
                          <div>
                            <strong>Default Risk:</strong> {activeStructuredSpec.riskAssessment?.paymentDefaultRisk}
                          </div>
                          <div>
                            <strong>Warranty:</strong> {activeStructuredSpec.riskAssessment?.warrantySupport}
                          </div>
                        </div>
                      </div>

                      {/* Proposed Transaction Plan */}
                      <div className="p-4 rounded-xl bg-[#081024] border border-cyan-500/30 space-y-2">
                        <div className="flex items-center gap-2 text-emerald-300 font-mono text-xs font-bold">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Transaction Plan & FINDIT Commission</span>
                        </div>
                        <p className="text-xs text-slate-200 leading-relaxed">
                          {activeStructuredSpec.transactionPlan}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 3: TEMPORARY BUSINESS NETWORK                             */}
            {/* ============================================================== */}
            {activeTab === 'network' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Network className="w-5 h-5 text-cyan-400" />
                        {isAm ? 'ጊዜያዊ የንግድ መረብ (Temporary Business Network)' : 'Temporary Business Network'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'ለእያንዳንዱ የጸደቀ ፍላጎት ገዢን፣ የተረጋገጠ አቅራቢን፣ የእጅ ባለሙያን፣ የቴክኒክ ባለሙያን፣ ሎጂስቲክስንና የክፍያ ተቋምን በሰከንድ ውስጥ ያቀናጃል።'
                          : `Assembled dynamically for ${activeRequest?.request_ref || 'current pipeline'}: 6 specialized participants coordinated without inventory risk.`}
                      </p>
                    </div>
                    <span className="font-mono text-xs px-2.5 py-1 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                      6 CORRIDOR NODES
                    </span>
                  </div>

                  {activeNetwork && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                      {[
                        {
                          role: isAm ? '1. ገዢ (Buyer Demand)' : '1. Buyer Demand',
                          name: activeNetwork.buyer,
                          icon: Users,
                          border: 'border-cyan-500/40',
                          badge: 'Deposit Ready',
                        },
                        {
                          role: isAm ? '2. የተረጋገጠ አቅራቢ (Supplier)' : '2. Verified Supplier',
                          name: activeNetwork.supplier,
                          icon: Building,
                          border: 'border-amber-500/40',
                          badge: 'TIN & Stock Verified',
                        },
                        {
                          role: isAm ? '3. የእጅ ባለሙያ / አምራች' : '3. Artisan / Fabricator',
                          name: activeNetwork.artisan,
                          icon: Box,
                          border: 'border-indigo-500/40',
                          badge: 'Local Customizer',
                        },
                        {
                          role: isAm ? '4. የቴክኒክ ባለሙያ' : '4. Technical Professional',
                          name: activeNetwork.professional,
                          icon: Cpu,
                          border: 'border-emerald-500/40',
                          badge: 'ESA Inspector',
                        },
                        {
                          role: isAm ? '5. ሎጂስቲክስና ትራንዚት' : '5. Logistics Provider',
                          name: activeNetwork.logistics,
                          icon: Truck,
                          border: 'border-blue-500/40',
                          badge: 'Tracked Freight',
                        },
                        {
                          role: isAm ? '6. የክፍያ ኤስክሮው' : '6. Payment Escrow',
                          name: activeNetwork.payment,
                          icon: ShieldCheck,
                          border: 'border-teal-500/40',
                          badge: 'Telebirr / Chapa Escrow',
                        },
                      ].map((node) => {
                        const NodeIcon = node.icon;
                        return (
                          <div
                            key={node.role}
                            className={`p-4 rounded-2xl bg-[#050C1E] border ${node.border} shadow-lg space-y-2 relative`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-mono font-bold text-amber-300">{node.role}</span>
                              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-200">
                                {node.badge}
                              </span>
                            </div>
                            <div className="flex items-start gap-2.5 pt-1">
                              <NodeIcon className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                              <p className="text-xs text-white font-semibold leading-relaxed">{node.name}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 4: COMPETITIVE OFFER GENERATOR                           */}
            {/* ============================================================== */}
            {activeTab === 'offers' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Layers className="w-5 h-5 text-amber-400" />
                        {isAm ? 'የአቅራቢዎች የዋጋ ውድድር (Competitive Offer Generator)' : 'Competitive Offer Generator'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'የተፈቀደላቸውን አቅራቢዎች በግልጽ በማወዳደር የተሻለ ዋጋ፣ ፈጣን ማድረሻና የጥራት ዋስትና ያረጋግጣል።'
                          : 'Compare actual supplier bids side-by-side with customer approval. No hidden markups.'}
                      </p>
                    </div>

                    <span className="font-mono text-xs text-amber-300">
                      Pipeline: {activeRequest?.request_ref}
                    </span>
                  </div>

                  {activeOffers.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 border border-dashed border-white/10 rounded-xl">
                      No offers logged yet for this request. Use the Compiler to generate RFQ bids.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeOffers.map((off: any) => (
                        <div
                          key={off.offer_ref}
                          className={`p-4 rounded-2xl border ${
                            off.status === 'approved'
                              ? 'bg-emerald-950/30 border-emerald-500/60'
                              : 'bg-[#050C1E] border-cyan-500/30'
                          } space-y-3`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-cyan-300">
                              {off.offer_ref}
                            </span>
                            <span
                              className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded ${
                                off.status === 'approved'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {off.status}
                            </span>
                          </div>

                          <div>
                            <h4 className="font-bold text-white text-sm">{off.supplier_name}</h4>
                            <p className="text-[11px] text-slate-400 flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-cyan-400" />
                              {off.supplier_location}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                            <div className="p-2 rounded-lg bg-black/40">
                              <span className="text-slate-400 text-[10px] block">Price:</span>
                              <span className="text-amber-300 font-bold">
                                {Number(off.quoted_price_etb).toLocaleString()} ETB
                              </span>
                            </div>
                            <div className="p-2 rounded-lg bg-black/40">
                              <span className="text-slate-400 text-[10px] block">Lead Time:</span>
                              <span className="text-white font-bold">{off.lead_time_days} Days</span>
                            </div>
                            <div className="p-2 rounded-lg bg-black/40">
                              <span className="text-slate-400 text-[10px] block">Warranty:</span>
                              <span className="text-emerald-300 font-bold">{off.warranty_months} Mos</span>
                            </div>
                            <div className="p-2 rounded-lg bg-black/40">
                              <span className="text-slate-400 text-[10px] block">Reliability:</span>
                              <span className="text-cyan-300 font-bold">{off.reliability_score}%</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 5: AUTONOMOUS NEGOTIATION & HUMAN GUARD                   */}
            {/* ============================================================== */}
            {activeTab === 'negotiation' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Bot className="w-5 h-5 text-cyan-400" />
                        {isAm ? 'ራስ-ገዝ ድርድር ከሰው ፈቃድ ጋር' : 'Autonomous Negotiation with Human Approval'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'የAI ወኪሎች የተዋቀሩ የዋጋና የማድረሻ አማራጮችን ያዘጋጃሉ፤ ነገር ግን ያለ ሰው ማረጋገጫ ምንም ክፍያ አይፈጸምም።'
                          : 'AI agents exchange structured proposals and counteroffers. Non-binding until confirmed.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleNegotiate('human_approve')}
                        disabled={negotiating}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isAm ? 'በሰው አረጋግጥ (Approve)' : 'Human Supervisor Sign-Off'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Negotiation Timeline */}
                  <div className="space-y-3 pt-2">
                    {activeNegotiations.map((neg: any) => (
                      <div
                        key={neg.id}
                        className={`p-3.5 rounded-xl border ${
                          neg.status === 'human_approved'
                            ? 'bg-emerald-950/20 border-emerald-500/40'
                            : 'bg-[#050C1C] border-white/10'
                        } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-amber-300">{neg.sender}</span>
                            <span className="text-[10px] text-slate-400">{neg.timestamp}</span>
                            {neg.human_approval_required === 1 && (
                              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-500/40">
                                Human Gate Active
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-200">{neg.proposal_text}</p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-[10px] font-mono text-slate-400 block">Proposed Price:</span>
                          <span className="font-mono text-sm font-bold text-cyan-300">
                            {Number(neg.proposed_price_etb).toLocaleString()} ETB
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Proposal Action Form */}
                  <div className="p-4 rounded-xl bg-black/40 border border-white/10 space-y-3">
                    <span className="text-xs font-mono font-bold text-amber-300 block">
                      {isAm ? 'አዲስ የድርድር ሀሳብ አዘጋጅ' : 'Prepare Agent Counteroffer:'}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={negotiationMsgInput}
                          onChange={(e) => setNegotiationMsgInput(e.target.value)}
                          placeholder="e.g. Propose volume discount with 5-day delivery to Hawassa..."
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          value={counterPriceInput}
                          onChange={(e) => setCounterPriceInput(e.target.value)}
                          placeholder="Target ETB"
                          className="w-full bg-[#040816] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleNegotiate('agent_proposal')}
                        disabled={negotiating}
                        className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition-colors"
                      >
                        Submit Non-Binding Counteroffer
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 6: OPPORTUNITY PREDICTION                                 */}
            {/* ============================================================== */}
            {activeTab === 'predictions' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-emerald-400" />
                        {isAm ? 'የገበያ ፍላጎት ትንበያ (Opportunity Prediction)' : 'Opportunity Prediction Engine'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'ከእውነተኛ የFINDIT የደንበኞች ጥያቄና ከተፈቀዱ የገበያ መረጃዎች ያልተሟሉ የንግድ መስኮችን ያሳያል።'
                          : 'Identifies high-probability underserved commercial niches across Ethiopian trade corridors.'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                      TELEMETRY-BACKED
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>
                      <strong>PREDICTION INTEGRITY MANDATE:</strong> Predictions are estimates based on real search and inquiry signals. They are never represented as guaranteed sales or risk-free investments.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {data?.predictions?.map((pred: any) => (
                      <div
                        key={pred.id}
                        className="p-4 rounded-2xl bg-[#050C1E] border border-cyan-500/30 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono text-cyan-300 uppercase">{pred.category}</span>
                            <span className="text-[11px] font-mono font-bold text-emerald-400">
                              {pred.confidence_pct}% Conf
                            </span>
                          </div>
                          <h4 className="font-bold text-white text-xs leading-snug">{pred.demand_title}</h4>
                          <p className="text-[11px] text-slate-300 leading-relaxed">{pred.evidence_notes}</p>
                        </div>

                        <div className="pt-2 border-t border-white/10 space-y-1 text-[10px] font-mono">
                          <div className="flex justify-between text-slate-400">
                            <span>Corridor:</span>
                            <span className="text-white">{pred.target_corridor}</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Signals Count:</span>
                            <span className="text-cyan-300">{pred.unmet_signals_count} Requests</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Est. Market Pool:</span>
                            <span className="text-amber-300 font-bold">
                              {Number(pred.estimated_opportunity_value_etb).toLocaleString()} ETB
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 7: OPPORTUNITY MEMORY                                     */}
            {/* ============================================================== */}
            {activeTab === 'memory' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Clock className="w-5 h-5 text-indigo-400" />
                        {isAm ? 'ያልተሟሉ ፍላጎቶች ማስታወሻ (Opportunity Memory)' : 'Opportunity Memory'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'አዲስ አቅራቢዎች ወደ ገበያው ሲገቡ ቀደም ሲል የቀረቡ ያልተሟሉ የደንበኛ ፍላጎቶችን በፈቃድ ላይ በተመሰረተ መንገድ ያገናኛል።'
                          : 'Tracks unresolved buyer requests and automatically notifies participants when suitable suppliers register.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {data?.memory?.map((mem: any) => (
                      <div
                        key={mem.id}
                        className="p-4 rounded-2xl bg-[#050C1E] border border-indigo-500/30 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono text-indigo-300">{mem.category}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-200">
                            {mem.unresolved_count} Buyers Waiting
                          </span>
                        </div>
                        <h4 className="font-bold text-white text-xs">{mem.topic}</h4>
                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[10px] font-mono text-slate-400">
                          <span>{mem.retention_policy}</span>
                          <span className="text-cyan-400">Active Monitor</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 8: REVENUE COMPILER LEDGER                                */}
            {/* ============================================================== */}
            {activeTab === 'ledger' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-emerald-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <DollarSign className="w-5 h-5 text-emerald-400" />
                        {isAm ? 'የተረጋገጠ ገቢ መዝገብ (Revenue Compiler Ledger)' : 'Revenue Compiler Ledger'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'የተሰበሰበ እና የተረጋገጠ እውነተኛ ገቢ ብቻ የሚመዘገብበት ቋሚ የሂሳብ መዝገብ።'
                          : 'Cryptographically hashed records of verified collected commissions and lead fees.'}
                      </p>
                    </div>

                    <div className="text-right font-mono">
                      <span className="text-[10px] text-slate-400 block">Total Verified Realized:</span>
                      <span className="text-xl font-bold text-emerald-400">
                        {Number(data?.summary?.verifiedCollectedEtb ?? 0).toLocaleString()} ETB
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs font-mono">
                      <thead>
                        <tr className="border-b border-white/15 text-slate-400 text-[10px] uppercase">
                          <th className="py-2.5 px-3">Tx Ref</th>
                          <th className="py-2.5 px-3">Title / Scope</th>
                          <th className="py-2.5 px-3">Deal Value</th>
                          <th className="py-2.5 px-3">FINDIT Commission</th>
                          <th className="py-2.5 px-3">Method / Hash</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {data?.ledger?.map((tx: any) => (
                          <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                            <td className="py-3 px-3 font-bold text-cyan-300">{tx.transaction_ref}</td>
                            <td className="py-3 px-3 text-white max-w-xs truncate">{tx.title}</td>
                            <td className="py-3 px-3 text-slate-200">
                              {Number(tx.total_deal_value_etb).toLocaleString()} ETB
                            </td>
                            <td className="py-3 px-3 text-emerald-300 font-bold">
                              {(Number(tx.findit_earned_commission_etb) + Number(tx.lead_fee_etb || 0)).toLocaleString()}{' '}
                              ETB
                            </td>
                            <td className="py-3 px-3 text-[10px] text-slate-400">
                              <div>{tx.payment_method}</div>
                              <div className="text-slate-500 font-mono text-[9px] truncate max-w-[120px]">
                                {tx.verification_hash}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                                {tx.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TAB 9: GLOBAL ECONOMIC GRAPH                                  */}
            {/* ============================================================== */}
            {activeTab === 'graph' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#091128] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Globe className="w-5 h-5 text-cyan-400" />
                        {isAm ? 'ዓለም አቀፍ ኢኮኖሚ ግራፍ (Global Economic Graph)' : 'Global Economic Graph'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        {isAm
                          ? 'በተጠቃሚ ፍላጎት፣ በአቅራቢዎች፣ በባለሙያዎች፣ በኮሪደሮችና በተፈጸሙ ግብይቶች መካከል ያለውን ግንኙነት ያሳያል።'
                          : 'Topological relationship between requests, businesses, products, professionals, and corridors.'}
                      </p>
                    </div>
                  </div>

                  {/* SVG Economic Graph Visual */}
                  <div className="h-72 w-full rounded-2xl bg-[#030714] border border-cyan-500/30 flex items-center justify-center p-4 relative overflow-hidden">
                    <svg viewBox="0 0 600 240" className="w-full h-full" fill="none">
                      {/* Connection Lasers */}
                      <path d="M80 120 L220 60" stroke="#00F0FF" strokeWidth="1.5" strokeDasharray="3 3" />
                      <path d="M80 120 L220 180" stroke="#00F0FF" strokeWidth="1.5" strokeDasharray="3 3" />
                      <path d="M220 60 L380 60" stroke="#F5CE62" strokeWidth="1.5" />
                      <path d="M220 180 L380 180" stroke="#F5CE62" strokeWidth="1.5" />
                      <path d="M380 60 L520 120" stroke="#34D399" strokeWidth="2" />
                      <path d="M380 180 L520 120" stroke="#34D399" strokeWidth="2" />

                      {/* Node 1: Unmet Request */}
                      <circle cx="80" cy="120" r="28" fill="#0E2347" stroke="#00F0FF" strokeWidth="2" />
                      <text x="80" y="117" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="bold">
                        BUYER
                      </text>
                      <text x="80" y="129" textAnchor="middle" fill="#38BDF8" fontSize="8" fontFamily="monospace">
                        DEMAND
                      </text>

                      {/* Node 2: Compiler Spec */}
                      <circle cx="220" cy="60" r="24" fill="#0C1D3A" stroke="#38BDF8" strokeWidth="1.5" />
                      <text x="220" y="58" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">
                        SPEC
                      </text>
                      <text x="220" y="68" textAnchor="middle" fill="#93C5FD" fontSize="7" fontFamily="monospace">
                        COMPILER
                      </text>

                      {/* Node 3: Temporary Network */}
                      <circle cx="220" cy="180" r="24" fill="#1C1838" stroke="#A78BFA" strokeWidth="1.5" />
                      <text x="220" y="178" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">
                        NETWORK
                      </text>
                      <text x="220" y="188" textAnchor="middle" fill="#DDD6FE" fontSize="7" fontFamily="monospace">
                        6 NODES
                      </text>

                      {/* Node 4: Supplier Arena */}
                      <circle cx="380" cy="60" r="26" fill="#291F0B" stroke="#F5CE62" strokeWidth="1.5" />
                      <text x="380" y="58" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">
                        SUPPLIER
                      </text>
                      <text x="380" y="68" textAnchor="middle" fill="#FDE68A" fontSize="7" fontFamily="monospace">
                        ARENA
                      </text>

                      {/* Node 5: Payment Escrow */}
                      <circle cx="380" cy="180" r="26" fill="#0A2A1E" stroke="#34D399" strokeWidth="1.5" />
                      <text x="380" y="178" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="bold">
                        TELEBIRR
                      </text>
                      <text x="380" y="188" textAnchor="middle" fill="#A7F3D0" fontSize="7" fontFamily="monospace">
                        ESCROW
                      </text>

                      {/* Node 6: Realized Commission */}
                      <circle cx="520" cy="120" r="32" fill="#063520" stroke="#10B981" strokeWidth="2.5" />
                      <text x="520" y="116" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="bold">
                        FINDIT
                      </text>
                      <text x="520" y="129" textAnchor="middle" fill="#6EE7B7" fontSize="8" fontFamily="monospace">
                        CASH LEDGER
                      </text>
                    </svg>

                    <div className="absolute bottom-3 left-4 text-[10px] font-mono text-cyan-300">
                      Graph Synapses: Real-time event-driven routing
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
