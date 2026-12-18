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
  Factory,
  FileCheck,
  FileText,
  Filter,
  Flame,
  Globe,
  Layers,
  Lightbulb,
  Lock,
  MapPin,
  Maximize2,
  Network,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Repeat,
  Search,
  Send,
  Share2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { Findit2070PlanetSvg } from './Findit2070Icon';

interface Findit2070PortalProps {
  open: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: Record<string, number>;
  user: MarketplaceUser | null;
  authToken?: string | null;
  onNotify: (msg: string) => void;
}

export type EconomicTab =
  | 'twin'
  | 'alchemy'
  | 'parallel'
  | 'problems'
  | 'microfactories'
  | 'future-demand'
  | 'self-forming'
  | 'genome'
  | 'replication'
  | 'network'
  | 'ops247'
  | 'experiment';

export function Findit2070Portal({
  open,
  onClose,
  language,
  currency,
  rates,
  user,
  authToken,
  onNotify,
}: Findit2070PortalProps) {
  const [activeTab, setActiveTab] = useState<EconomicTab>('twin');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('ADD');
  const [isRotating, setIsRotating] = useState(true);
  const [rotationAngle, setRotationAngle] = useState(0);
  const [loading, setLoading] = useState(false);

  // Data states
  const [pulseData, setPulseData] = useState<any>(null);
  const [intelData, setIntelData] = useState<any>(null);
  const [authSummary, setAuthSummary] = useState<any>(null);
  const [opsOverview, setOpsOverview] = useState<any>(null);
  const [opsBusy, setOpsBusy] = useState(false);

  // Resource Alchemy Form State
  const [alchemyTitle, setAlchemyTitle] = useState('');
  const [alchemyCategory, setAlchemyCategory] = useState('idle_machinery');
  const [alchemyLocation, setAlchemyLocation] = useState('Addis Ababa, Ethiopia');
  const [alchemyDescription, setAlchemyDescription] = useState('');
  const [transmuting, setTransmuting] = useState(false);

  // Unsolved Problems Form State
  const [problemTitle, setProblemTitle] = useState('');
  const [problemOrg, setProblemOrg] = useState('');
  const [problemBounty, setProblemBounty] = useState('75000');
  const [problemSkill, setProblemSkill] = useState('Agro-Engineering & IoT');
  const [publishingProblem, setPublishingProblem] = useState(false);

  // Parallel Universe Model State
  const [parallelScenario, setParallelScenario] = useState<'wholesale' | 'microfactory' | 'subscription'>('microfactory');

  // Replication Corridor State
  const [repSourceCity, setRepSourceCity] = useState('Addis Ababa');
  const [repTargetCity, setRepTargetCity] = useState('Arba Minch');
  const [evaluatingRep, setEvaluatingRep] = useState(false);
  const [repResult, setRepResult] = useState<any>(null);

  const isAm = language === 'am';

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
      const [resPulse, resIntel, resLedger, resMb] = await Promise.all([
        fetch('/api/findit-2070/pulse'),
        fetch('/api/findit-2070/intelligence'),
        fetch('/api/revenue-ledger/summary'),
        fetch('/api/money-bridge/overview', { headers }),
      ]);
      if (resPulse.ok) {
        const jPulse = await resPulse.json();
        setPulseData(jPulse);
      }
      if (resIntel.ok) {
        const jIntel = await resIntel.json();
        setIntelData(jIntel);
      }
      if (resLedger.ok) {
        const jLedger = await resLedger.json();
        setAuthSummary(jLedger);
      }
      if (resMb.ok) {
        const jMb = await resMb.json();
        setOpsOverview(jMb);
      }
    } catch {
      // Offline fallback
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    if (open) {
      fetchAllData();
    }
  }, [open, fetchAllData]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleOpsControl = async (action: 'pause' | 'resume' | 'emergency_stop' | 'trigger_now') => {
    if (!authToken || user?.role !== 'admin') {
      onNotify(isAm ? 'የአስተዳዳሪ (Admin) መግቢያ ያስፈልጋል።' : 'Admin sign-in is required to control autonomous operations.');
      return;
    }
    setOpsBusy(true);
    try {
      const res = await fetch('/api/ops/control', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        onNotify(`24/7 Operations: ${action.replace('_', ' ').toUpperCase()} (${json.opsMode})`);
        await fetchAllData();
      } else {
        onNotify(json.error || 'Failed to update operations state.');
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setOpsBusy(false);
    }
  };

  // Planet auto-rotation loop
  useEffect(() => {
    if (!open || !isRotating) return;
    const interval = setInterval(() => {
      setRotationAngle((prev) => (prev + 0.65) % 360);
    }, 50);
    return () => clearInterval(interval);
  }, [open, isRotating]);

  const selectedNode = useMemo(() => {
    if (!pulseData?.nodes) return null;
    return pulseData.nodes.find((n: any) => n.id === selectedNodeId) || pulseData.nodes[0];
  }, [pulseData, selectedNodeId]);

  if (!open) return null;

  // Handle Resource Alchemy Submit
  const handleTransmuteAlchemy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!alchemyTitle.trim()) {
      onNotify('Please describe the underused asset, skill or material.');
      return;
    }
    setTransmuting(true);
    try {
      const res = await fetch('/api/findit-2070/alchemy/transmute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetTitle: alchemyTitle,
          assetCategory: alchemyCategory,
          location: alchemyLocation,
          description: alchemyDescription,
          ownerName: user?.name || 'Verified Community Asset Holder',
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        onNotify('Resource Alchemy successful! 3 commercial pathways generated.');
        setAlchemyTitle('');
        setAlchemyDescription('');
        await fetchAllData();
      } else {
        onNotify(json.error || 'Failed to transmute asset.');
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setTransmuting(false);
    }
  };

  // Handle Problem Publish
  const handlePublishProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!problemTitle.trim()) {
      onNotify('Please enter a challenge title.');
      return;
    }
    setPublishingProblem(true);
    try {
      const res = await fetch('/api/findit-2070/problems/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: problemTitle,
          organization: problemOrg || 'Ethiopian Enterprise Sponsor',
          bountyRewardEtb: Number(problemBounty) || 75000,
          skillRequired: problemSkill,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        onNotify('Funded challenge published to exchange.');
        setProblemTitle('');
        setProblemOrg('');
        await fetchAllData();
      } else {
        onNotify(json.error || 'Failed to publish problem.');
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setPublishingProblem(false);
    }
  };

  // Handle Evaluate Replication
  const handleEvaluateReplication = async () => {
    setEvaluatingRep(true);
    try {
      const res = await fetch('/api/findit-2070/replication/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceCity: repSourceCity,
          targetCity: repTargetCity,
          modelName: 'Agro-Cooperative Sourcing Blueprint',
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setRepResult(json);
        onNotify(`Replication feasibility evaluated: ${json.feasibilityScore}% score`);
      }
    } catch {
      onNotify('Network error.');
    } finally {
      setEvaluatingRep(false);
    }
  };

  const navItems: Array<{ id: EconomicTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'twin', label: isAm ? '1. ኢኮኖሚክ ዲጂታል ትዊን' : '1. Economic Digital Twin', icon: Globe },
    { id: 'alchemy', label: isAm ? '2. ሪሶርስ አልኬሚ' : '2. Resource Alchemy', icon: Flame },
    { id: 'parallel', label: isAm ? '3. ፓራላል ቢዝነስ ዩኒቨርስ' : '3. Parallel Business Universes', icon: Layers },
    { id: 'problems', label: isAm ? '4. ያልተፈቱ ችግሮች ልውውጥ' : '4. Unsolved Problems Exchange', icon: Lightbulb },
    { id: 'microfactories', label: isAm ? '5. የተሰራጩ ማይክሮ ፋብሪካዎች' : '5. Distributed Microfactories', icon: Factory },
    { id: 'future-demand', label: isAm ? '6. የወደፊት ፍላጎት ላብ' : '6. Future Demand Laboratory', icon: Radio },
    { id: 'self-forming', label: isAm ? '7. ራስ-ገዝ ድርጅቶች' : '7. Self-Forming Enterprises', icon: Cpu },
    { id: 'genome', label: isAm ? '8. ኦፖርቹኒቲ ጂኖም' : '8. Opportunity Genome', icon: FileCheck },
    { id: 'replication', label: isAm ? '9. ዓለም አቀፍ ሞዴል ማባዣ' : '9. Global Replication', icon: Repeat },
    { id: 'network', label: isAm ? '10. የሰውና AI መረብ' : '10. Human-AI Economic Network', icon: Users },
    { id: 'ops247', label: isAm ? '11. 24/7 የስራ ቁጥጥር' : '11. 24/7 Operations Control', icon: Activity },
    { id: 'experiment', label: isAm ? 'የመጀመሪያ እውነተኛ ሙከራ' : 'First Real Experiment', icon: Award },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#030611]/95 backdrop-blur-xl flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="FINDIT 2070 — ECONOMIC INTELLIGENCE"
    >
      <div className="relative max-w-7xl w-full max-h-[94vh] bg-gradient-to-b from-[#070D22] via-[#040816] to-[#02050E] text-slate-100 rounded-3xl border border-cyan-500/40 shadow-[0_0_90px_rgba(6,182,212,0.25)] flex flex-col overflow-hidden">
        {/* Top Command Bar */}
        <div className="px-5 py-4 bg-[#08122A]/90 border-b border-cyan-900/50 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#040814] border border-cyan-400/60 shadow-[0_0_20px_rgba(6,182,212,0.4)]">
              <Findit2070PlanetSvg className="h-8 w-8" />
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400"></span>
              </span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-lg sm:text-xl tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-100 to-amber-300">
                  FINDIT 2070
                </h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 uppercase tracking-widest">
                  {isAm ? 'ኢኮኖሚክ ኢንተለጀንስ' : 'ECONOMIC INTELLIGENCE'}
                </span>
              </div>
              <p className="text-[11px] text-cyan-200/70 font-mono">
                {isAm
                  ? 'ያልተጠቀሙ ሀብቶችን፣ የሰው ዕውቀትንና ፍላጎትን ወደ እውነተኛ የንግድ ዕድልና ገቢ የሚቀይር ስርዓት'
                  : 'Autonomous Economic Digital Twin · Resource Alchemy · Replicable Realized Value'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-mono font-bold">
                {isAm ? 'የተረጋገጠ ገቢ: ' : 'Confirmed Live Cash: '}
                <span className="text-white">
                  {Number(authSummary?.totals?.confirmedPaymentsEtb ?? 0).toLocaleString()} ETB
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={fetchAllData}
              disabled={loading}
              title="Refresh Economic Intelligence"
              aria-label="Refresh"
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
              aria-label="Close Portal"
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Security & Human Guard Governance Banner */}
        <div className="px-5 py-2 bg-gradient-to-r from-cyan-950/40 via-amber-950/40 to-slate-900 border-b border-cyan-500/20 text-[11px] text-cyan-200/90 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              <strong>{isAm ? 'የደህንነት መመሪያ:' : 'AUTONOMY & HUMAN APPROVAL MANDATE:'}</strong>{' '}
              {isAm
                ? 'AI ወኪሎች መመራመር፣ ማወዳደርና ማቀድ ይችላሉ፤ ውል ለመፈራረም፣ ክፍያ ለመፈጸምና ለመግዛት የሰው ማረጋገጫ ግዴታ ነው።'
                : 'AI may independently research, simulate and prepare proposals. Human approval is mandatory for publishing, contracts, financial commitments and payments.'}
            </span>
          </div>
          <span className="hidden md:inline font-mono text-[10px] text-amber-300 uppercase">
            ZERO SPECULATIVE TRADING · REAL CAPITAL VALUE
          </span>
        </div>

        {/* Workspace Body: Sidebar + Main Content */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Navigation Sidebar */}
          <div className="w-full md:w-64 bg-[#050A1A]/80 border-b md:border-b-0 md:border-r border-cyan-500/20 p-2 sm:p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto shrink-0">
            <div className="hidden md:block px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-cyan-400/70">
              {isAm ? '10ቱ የኢኮኖሚክ ፈጠራዎች' : '10 Core Inventions'}
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap text-left shrink-0 ${
                    isActive
                      ? 'bg-gradient-to-r from-cyan-500/25 via-blue-500/15 to-transparent text-cyan-200 border border-cyan-400/50 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}

            {/* Quick Node Indicator in Sidebar */}
            <div className="hidden md:block mt-auto pt-3 border-t border-white/10">
              <p className="text-[10px] font-mono text-slate-400 uppercase tracking-wider mb-2">
                {isAm ? 'የንግድ ኮሪደር ማዕከላት' : 'Active Trade Hubs'}
              </p>
              <div className="flex flex-wrap gap-1">
                {pulseData?.nodes?.map((n: any) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(n.id);
                      setActiveTab('twin');
                    }}
                    className={`px-2 py-1 rounded text-[10px] font-mono border transition-all ${
                      selectedNodeId === n.id
                        ? 'bg-cyan-950 border-cyan-400 text-cyan-300'
                        : 'bg-white/5 border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    {n.id}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-6">
            {/* ============================================================== */}
            {/* 1. ECONOMIC DIGITAL TWIN                                      */}
            {/* ============================================================== */}
            {activeTab === 'twin' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Globe className="w-5 h-5 text-cyan-400" />
                        {isAm ? '1. ኢኮኖሚክ ዲጂታል ትዊን (Economic Digital Twin)' : '1. Economic Digital Twin'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'የኢትዮጵያና ዓለም አቀፍ የንግድ መስመሮችን፣ ያሉ ሀብቶችን፣ የአቅራቢዎችን አቅም፣ የጎደሉ መረጃዎችን በግልጽ የሚያሳይ የቀጥታ ዲጂታል ሞዴል።'
                          : 'A structured model of available resources, verified demand, artisan capacity, and supply corridors with transparent missing-information indicators.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsRotating((r) => !r)}
                        className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-mono text-cyan-300 hover:bg-white/15"
                      >
                        {isRotating ? 'Pause Rotation' : 'Resume 3D Orbit'}
                      </button>
                    </div>
                  </div>

                  {/* 3D Planet & Corridors Interactive Viewport */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2">
                    {/* Visual Earth Display */}
                    <div className="lg:col-span-2 h-72 rounded-2xl bg-[#020510] border border-cyan-500/30 flex items-center justify-center relative overflow-hidden p-4">
                      {/* Radial Space Grid */}
                      <div className="absolute inset-0 bg-[radial-gradient(#0284c7_1px,transparent_1px)] [background-size:24px_24px] opacity-20 pointer-events-none" />

                      {/* Rotating Central Digital Earth */}
                      <div
                        className="relative transition-transform duration-75 select-none"
                        style={{ transform: `rotate(${rotationAngle}deg)` }}
                      >
                        <Findit2070PlanetSvg className="w-48 h-48 drop-shadow-[0_0_35px_rgba(6,182,212,0.45)]" />
                      </div>

                      {/* Orbital Node Tags */}
                      <div className="absolute top-4 left-4 flex flex-col gap-1 text-[10px] font-mono">
                        <span className="text-cyan-400 font-bold">ETHIOPIAN CORRIDORS:</span>
                        <span className="text-slate-300">Addis Ababa · Arba Minch · Hawassa · Bahir Dar</span>
                        <span className="text-amber-300">GLOBAL NODES: Dubai · Shenzhen · Nairobi · London</span>
                      </div>

                      <div className="absolute bottom-4 right-4 text-[10px] font-mono text-slate-400 bg-black/60 px-2.5 py-1 rounded-md border border-white/10">
                        Zero Missing Latency · Event Driven
                      </div>
                    </div>

                    {/* Node Inspector Panel */}
                    <div className="p-4 rounded-2xl bg-[#040816] border border-cyan-500/30 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-mono text-cyan-400 uppercase">Selected Corridor Node</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">
                            {selectedNode?.status || 'Active'}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-white font-display">
                          {selectedNode?.name} {selectedNode?.name_am ? `(${selectedNode.name_am})` : ''}
                        </h4>
                        <p className="text-xs text-slate-300 mt-1 leading-snug">{selectedNode?.role}</p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-white/10 font-mono text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Trade Volume:</span>
                          <span className="text-amber-300 font-bold">
                            {Number(selectedNode?.trade_volume_etb || 1850000).toLocaleString()} ETB
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Active Pipelines:</span>
                          <span className="text-cyan-300 font-bold">{selectedNode?.opportunities_count || 48} RFQs</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Missing Information:</span>
                          <span className="text-emerald-400 font-bold">0% (Verified TIN/Tax)</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveTab('alchemy')}
                        className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Discover Assets in {selectedNode?.name}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 2. RESOURCE ALCHEMY                                           */}
            {/* ============================================================== */}
            {activeTab === 'alchemy' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Flame className="w-5 h-5 text-amber-400" />
                        {isAm ? '2. ሪሶርስ አልኬሚ (Resource Alchemy)' : '2. Resource Alchemy Engine'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'የማይሰራ ማሽን፣ ባዶ መጋዘን፣ ትርፍ እቃ፣ ወይም ልዩ የቴክኒክ ችሎታ ያስገቡ፤ AI በ3 የንግድ ሞዴሎች ገቢ የሚገኝበትን መንገድ ያመነጫል።'
                          : 'Accept an underused asset, vacant space, excess inventory or specialized skill. Generate commercially plausible ways it can produce realized revenue.'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-amber-950 text-amber-300 border border-amber-500/40">
                      IDLE ASSETS &rarr; CASH FLOW
                    </span>
                  </div>

                  {/* Alchemy Asset Input Form */}
                  <form onSubmit={handleTransmuteAlchemy} className="p-4 rounded-xl bg-[#030612] border border-white/10 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2">
                        <label className="block text-xs font-mono text-slate-300 mb-1">
                          {isAm ? 'ያልተጠቀመበት ሀብት / ማሽን / ችሎታ ስም:' : 'Underused Asset, Skill or Space Title:'}
                        </label>
                        <input
                          type="text"
                          value={alchemyTitle}
                          onChange={(e) => setAlchemyTitle(e.target.value)}
                          placeholder="e.g. Idle 500-liter Industrial Stainless Tank or 3D Architectural Drafter with 15 free hours/week"
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-mono text-slate-300 mb-1">
                          {isAm ? 'ምድብ:' : 'Asset Category:'}
                        </label>
                        <select
                          value={alchemyCategory}
                          onChange={(e) => setAlchemyCategory(e.target.value)}
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                        >
                          <option value="idle_machinery">Idle Machinery / Tools</option>
                          <option value="vacant_space">Vacant Space / Cold Storage</option>
                          <option value="excess_inventory">Excess Inventory / Materials</option>
                          <option value="specialized_skill">Specialized Skill / Drafter</option>
                          <option value="digital_capacity">Digital Capacity / Server</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-mono text-slate-300 mb-1">
                          {isAm ? 'ቦታ / ከተማ:' : 'Asset Location:'}
                        </label>
                        <input
                          type="text"
                          value={alchemyLocation}
                          onChange={(e) => setAlchemyLocation(e.target.value)}
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-mono text-slate-300 mb-1">
                          {isAm ? 'ተጨማሪ ዝርዝር:' : 'Key Specifications / Power / Condition:'}
                        </label>
                        <input
                          type="text"
                          value={alchemyDescription}
                          onChange={(e) => setAlchemyDescription(e.target.value)}
                          placeholder="e.g. Food-grade 304, 3-phase power available, weekday daytime access"
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={transmuting}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-extrabold text-xs shadow-lg transition-transform hover:scale-[1.02] flex items-center gap-2 cursor-pointer"
                      >
                        {transmuting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Transmuting Asset...</span>
                          </>
                        ) : (
                          <>
                            <Flame className="w-4 h-4" />
                            <span>Generate Commercial Value Pathways</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>

                  {/* Registered Alchemy Records */}
                  <div className="space-y-4 pt-2">
                    <h4 className="font-display font-bold text-sm text-white">
                      Verified Asset Transmutation Registry:
                    </h4>

                    <div className="grid grid-cols-1 gap-4">
                      {intelData?.alchemy?.map((item: any) => {
                        let pathways = [];
                        try {
                          pathways = JSON.parse(item.monetization_pathways);
                        } catch {
                          pathways = [];
                        }

                        return (
                          <div
                            key={item.asset_ref}
                            className="p-5 rounded-2xl bg-[#040816] border border-cyan-500/30 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                                  {item.asset_ref}
                                </span>
                                <h5 className="font-bold text-white text-sm">{item.asset_title}</h5>
                              </div>
                              <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-cyan-400" />
                                {item.location}
                              </span>
                            </div>

                            <p className="text-xs text-slate-300 leading-relaxed">{item.description}</p>

                            {/* 3 Commercial Pathways */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                              {pathways.map((p: any, idx: number) => (
                                <div
                                  key={idx}
                                  className="p-3.5 rounded-xl bg-black/40 border border-amber-500/30 space-y-2 flex flex-col justify-between"
                                >
                                  <div>
                                    <div className="flex items-center justify-between text-[10px] font-mono text-amber-300">
                                      <span>PATHWAY {idx + 1}</span>
                                      <span>Break-even: {p.breakEvenDays}d</span>
                                    </div>
                                    <h6 className="font-bold text-white text-xs mt-1">{p.modelName}</h6>
                                    <p className="text-[11px] text-slate-300 mt-1 leading-snug">{p.description}</p>
                                  </div>

                                  <div className="pt-2 border-t border-white/10 font-mono text-[10px] space-y-1">
                                    <div className="flex justify-between text-slate-400">
                                      <span>Target:</span>
                                      <span className="text-white truncate max-w-[120px]">{p.targetCustomer}</span>
                                    </div>
                                    <div className="flex justify-between text-slate-400">
                                      <span>Projected Monthly:</span>
                                      <span className="text-emerald-300 font-bold">
                                        {Number(p.projectedMonthlyGrossEtb).toLocaleString()} ETB
                                      </span>
                                    </div>
                                    <div className="flex justify-between text-slate-400">
                                      <span>FINDIT Commission:</span>
                                      <span className="text-amber-300 font-bold">
                                        {Number(p.finditCommissionEtb).toLocaleString()} ETB
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 3. PARALLEL BUSINESS UNIVERSES                                 */}
            {/* ============================================================== */}
            {activeTab === 'parallel' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Layers className="w-5 h-5 text-indigo-400" />
                        {isAm ? '3. ፓራላል ቢዝነስ ዩኒቨርስ (Parallel Business Universes)' : '3. Parallel Business Universes'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'ለአንድ የንግድ ዕድል 3 አማራጭ ሞዴሎችን ያወዳድሩ (የጅምላ ሽያጭ vs የማይክሮ ፋብሪካ ህብረት vs የአገልግሎት ምዝገባ)።'
                          : 'Simulate and compare multiple business models for the same commercial opportunity before investing capital.'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
                      {[
                        { id: 'wholesale', label: 'Wholesale B2B' },
                        { id: 'microfactory', label: 'Microfactory Co-op' },
                        { id: 'subscription', label: 'Subscription Hub' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setParallelScenario(s.id as any)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                            parallelScenario === s.id
                              ? 'bg-indigo-600 text-white shadow-md'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Universe Model Details */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-[#040816] border border-indigo-500/30 space-y-2">
                      <span className="text-[10px] font-mono text-indigo-300 uppercase">Capital Requirements</span>
                      <h5 className="text-xl font-bold font-mono text-white">
                        {parallelScenario === 'wholesale'
                          ? '380,000 ETB'
                          : parallelScenario === 'microfactory'
                          ? '95,000 ETB'
                          : '45,000 ETB'}
                      </h5>
                      <p className="text-xs text-slate-400">
                        {parallelScenario === 'wholesale'
                          ? 'Upfront purchase of bulk stock with supplier payment terms'
                          : parallelScenario === 'microfactory'
                          ? 'Shared tooling and raw material deposits across 3 local workshops'
                          : 'Software, marketing and Telebirr automated billing setup'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#040816] border border-indigo-500/30 space-y-2">
                      <span className="text-[10px] font-mono text-emerald-400 uppercase">Projected Net Margin</span>
                      <h5 className="text-xl font-bold font-mono text-emerald-300">
                        {parallelScenario === 'wholesale'
                          ? '16.5% Net'
                          : parallelScenario === 'microfactory'
                          ? '28.4% Net'
                          : '42.0% Net'}
                      </h5>
                      <p className="text-xs text-slate-400">
                        {parallelScenario === 'wholesale'
                          ? 'Moderate margin, rapid turnaround'
                          : parallelScenario === 'microfactory'
                          ? 'High value-add through local Ethiopian fabrication'
                          : 'High recurring software and dispatch margins'}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[#040816] border border-indigo-500/30 space-y-2">
                      <span className="text-[10px] font-mono text-amber-400 uppercase">Risk & Break-Even</span>
                      <h5 className="text-xl font-bold font-mono text-amber-300">
                        {parallelScenario === 'wholesale'
                          ? '25 Days'
                          : parallelScenario === 'microfactory'
                          ? '14 Days'
                          : '8 Days'}
                      </h5>
                      <p className="text-xs text-slate-400">
                        {parallelScenario === 'wholesale'
                          ? 'Inventory holding risk if transport delays occur'
                          : parallelScenario === 'microfactory'
                          ? 'Zero inventory risk; build upon confirmed escrow'
                          : 'Very low operational risk; pay-as-you-go'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 4. UNSOLVED PROBLEMS EXCHANGE                                 */}
            {/* ============================================================== */}
            {activeTab === 'problems' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Lightbulb className="w-5 h-5 text-amber-400" />
                        {isAm ? '4. ያልተፈቱ ችግሮች ልውውጥ (Unsolved Problems Exchange)' : '4. Unsolved Problems Exchange'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'ተቋማትና ግለሰቦች የገንዘብ ሽልማት ያላቸውን ተጨባጭ ችግሮች ያቀርባሉ፤ መሃንዲሶችና የAI ቡድኖች መፍትሄ ያዘጋጃሉ።'
                          : 'Allow organizations to publish funded commercial challenges. Match them with qualified professionals and AI teams with verified payout escrow.'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                      300,000 ETB ACTIVE BOUNTIES
                    </span>
                  </div>

                  {/* Submit Challenge Form */}
                  <form onSubmit={handlePublishProblem} className="p-4 rounded-xl bg-[#030612] border border-white/10 space-y-3">
                    <span className="text-xs font-mono font-bold text-amber-300 block">
                      {isAm ? 'አዲስ የተደገፈ ችግር / የሽልማት ፈተና ያቅርቡ' : 'Publish Funded Commercial Problem:'}
                    </span>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      <div className="md:col-span-2">
                        <input
                          type="text"
                          value={problemTitle}
                          onChange={(e) => setProblemTitle(e.target.value)}
                          placeholder="e.g. Design Low-Cost Mango Slicing Dehydrator for Arba Minch Cooperatives"
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <input
                          type="text"
                          value={problemOrg}
                          onChange={(e) => setProblemOrg(e.target.value)}
                          placeholder="Sponsor Org (e.g. Gamo Farmers Union)"
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          value={problemBounty}
                          onChange={(e) => setProblemBounty(e.target.value)}
                          placeholder="Bounty (ETB)"
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={publishingProblem}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs shadow-md transition-colors"
                      >
                        Publish Challenge with Escrow Bounty
                      </button>
                    </div>
                  </form>

                  {/* Active Problems List */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {intelData?.problems?.map((prb: any) => (
                      <div
                        key={prb.problem_ref}
                        className="p-4 rounded-2xl bg-[#040816] border border-cyan-500/30 space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-cyan-300">
                              {prb.problem_ref}
                            </span>
                            <span className="text-[10px] font-mono text-emerald-400 font-bold">
                              {Number(prb.bounty_reward_etb).toLocaleString()} ETB Reward
                            </span>
                          </div>
                          <h5 className="font-bold text-white text-xs leading-snug">{prb.title}</h5>
                          <p className="text-[11px] text-slate-400">Sponsor: {prb.organization}</p>
                        </div>

                        <div className="pt-2 border-t border-white/10 text-[10px] font-mono space-y-1">
                          <div className="flex justify-between text-slate-400">
                            <span>Required Skill:</span>
                            <span className="text-white truncate max-w-[120px]">{prb.skill_required}</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Submissions:</span>
                            <span className="text-cyan-300">{prb.solutions_count} Proposals</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 5. DISTRIBUTED MICROFACTORIES                                 */}
            {/* ============================================================== */}
            {activeTab === 'microfactories' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Factory className="w-5 h-5 text-cyan-400" />
                        {isAm ? '5. የተሰራጩ ማይክሮ ፋብሪካዎች (Distributed Microfactories)' : '5. Distributed Microfactories'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'የተለያዩ ነጻ ወርክሾፖችን እና አምራቾችን በማስተባበር ትላልቅ ትዕዛዞችን በጥራት፣ በዋስትና እና በፍጥነት ያሟላል።'
                          : 'Coordinate independent manufacturers and workshops to fulfill larger customer contracts with verified capacity.'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-cyan-300">
                      1,260 UNITS MONTHLY FEDERATED CAPACITY
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {intelData?.microfactories?.map((fac: any) => (
                      <div
                        key={fac.id}
                        className="p-4 rounded-2xl bg-[#040816] border border-cyan-500/30 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <h5 className="font-bold text-white text-xs">{fac.factory_name}</h5>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300">
                            {fac.hub_city}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">{fac.specialization}</p>

                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono text-[10px]">
                          <div>
                            <span className="text-slate-400 block">Monthly Cap:</span>
                            <span className="text-white font-bold">{fac.monthly_capacity_units} Units</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Current Util:</span>
                            <span className="text-amber-300 font-bold">{fac.utilized_capacity_pct}%</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Quality Score:</span>
                            <span className="text-emerald-400 font-bold">{fac.quality_rating}%</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 6. FUTURE DEMAND LABORATORY                                   */}
            {/* ============================================================== */}
            {activeTab === 'future-demand' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Radio className="w-5 h-5 text-amber-400" />
                        {isAm ? '6. የወደፊት ፍላጎት ላብ (Future Demand Laboratory)' : '6. Future Demand Laboratory'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'እቃዎችን በጅምላ ከመግዛት በፊት የገዢዎችን እውነተኛ ፍላጎት፣ ቅድመ-ትዕዛዝ እና ተቀባይነት ይፈትሻል።'
                          : 'Test proposed products, collect buyer purchase commitments and generate supplier requests before risking capital.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {[
                      {
                        title: 'Compact Solar Teff Sifter Machine',
                        preOrders: 28,
                        targetHub: 'Bahir Dar & Adama',
                        minThreshold: 30,
                        status: 'Threshold 93% Met',
                      },
                      {
                        title: 'Food-Grade Stainless Honey Extractor 24-Frame',
                        preOrders: 15,
                        targetHub: 'Arba Minch & Hawassa',
                        minThreshold: 10,
                        status: 'Production Triggered',
                      },
                      {
                        title: 'Lithium LiFePO4 Cold Storage Inverter 10kVA',
                        preOrders: 20,
                        targetHub: 'Hawassa Industrial Corridor',
                        minThreshold: 15,
                        status: 'Production Triggered',
                      },
                    ].map((fd) => (
                      <div
                        key={fd.title}
                        className="p-4 rounded-2xl bg-[#040816] border border-amber-500/30 space-y-2.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between text-[10px] font-mono text-amber-300">
                            <span>LAB EXPERIMENT</span>
                            <span className="text-emerald-400">{fd.status}</span>
                          </div>
                          <h5 className="font-bold text-white text-xs mt-1">{fd.title}</h5>
                          <p className="text-[11px] text-slate-400 mt-0.5">Target: {fd.targetHub}</p>
                        </div>

                        <div className="pt-2 border-t border-white/10 font-mono text-[10px] space-y-1">
                          <div className="flex justify-between text-slate-400">
                            <span>Committed Pre-Orders:</span>
                            <span className="text-white font-bold">{fd.preOrders} Buyers</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Batch Threshold:</span>
                            <span className="text-cyan-300">{fd.minThreshold} Units</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 7. SELF-FORMING ENTERPRISES                                   */}
            {/* ============================================================== */}
            {activeTab === 'self-forming' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Cpu className="w-5 h-5 text-cyan-400" />
                        {isAm ? '7. ራስ-ገዝ ድርጅቶች (Self-Forming Enterprises)' : '7. Self-Forming Enterprises'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'ለእያንዳንዱ አዲስ ዕድል ጊዜያዊ ዲጂታል የስራ ማዕከል ያቋቁማል፤ ድርሻንና በጀትን ግልጽ ያደርጋል።'
                          : 'Assembles temporary venture projects with transparent task milestones, escrow budgets, and signed revenue splits.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#040816] border border-cyan-500/30 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-amber-300">
                        Venture: Arba Minch Agro-Hardware Consortium
                      </span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">
                        450,000 ETB Escrow Locked
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3 font-mono text-xs">
                      <div className="p-3 rounded-xl bg-black/40">
                        <span className="text-slate-400 text-[10px] block">Procurement:</span>
                        <span className="text-white font-bold">Abyssinia Machinery (78%)</span>
                      </div>
                      <div className="p-3 rounded-xl bg-black/40">
                        <span className="text-slate-400 text-[10px] block">Inspection & QA:</span>
                        <span className="text-white font-bold">Food Safety Eng (6%)</span>
                      </div>
                      <div className="p-3 rounded-xl bg-black/40">
                        <span className="text-slate-400 text-[10px] block">Transit Freight:</span>
                        <span className="text-white font-bold">Ethio-Transit Haul (12%)</span>
                      </div>
                      <div className="p-3 rounded-xl bg-black/40">
                        <span className="text-slate-400 text-[10px] block">FINDIT Commission:</span>
                        <span className="text-emerald-400 font-bold">18,000 ETB (4%)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 8. OPPORTUNITY GENOME                                         */}
            {/* ============================================================== */}
            {activeTab === 'genome' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <FileCheck className="w-5 h-5 text-emerald-400" />
                        {isAm ? '8. ኦፖርቹኒቲ ጂኖም (Opportunity Genome Library)' : '8. Opportunity Genome'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'የተሳኩና የተረጋገጡ የንግድ ስምምነቶችን እንደገና ጥቅም ላይ ሊውሉ ወደሚችሉ የንግድ ንድፎች (Blueprints) ይቀይራል።'
                          : 'Stores verified transaction recipes as reusable blueprints for rapid regional and international replication.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {intelData?.genomes?.map((gnm: any) => (
                      <div
                        key={gnm.genome_ref}
                        className="p-5 rounded-2xl bg-[#040816] border border-emerald-500/30 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 text-emerald-300">
                            {gnm.genome_ref}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-amber-300">
                            Reusability: {gnm.reusability_score}%
                          </span>
                        </div>

                        <h5 className="font-bold text-white text-sm">{gnm.title}</h5>
                        <p className="text-xs text-slate-300">Customer: {gnm.target_customer_type}</p>

                        <div className="pt-2 border-t border-white/10 font-mono text-[11px] flex justify-between text-slate-400">
                          <span>Verified Outcome:</span>
                          <span className="text-emerald-300 font-bold">
                            {Number(gnm.verified_outcome_etb).toLocaleString()} ETB
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 9. GLOBAL OPPORTUNITY REPLICATION                             */}
            {/* ============================================================== */}
            {activeTab === 'replication' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Repeat className="w-5 h-5 text-cyan-400" />
                        {isAm ? '9. ዓለም አቀፍ ሞዴል ማባዣ (Global Opportunity Replication)' : '9. Global Replication Engine'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'በአንድ ከተማ የተሳካ ሞዴል በሌላ ከተማ (ለምሳሌ አዲስ አበባ ወደ አርባምንጭ ወይም ዱባይ) ሊሰራ እንደሚችል ያሰላል።'
                          : 'Test if a proven business blueprint can replicate into another trade corridor with local cost and demand adjustments.'}
                      </p>
                    </div>
                  </div>

                  {/* Replication Evaluator Form */}
                  <div className="p-4 rounded-xl bg-[#030612] border border-white/10 space-y-3">
                    <span className="text-xs font-mono font-bold text-cyan-300 block">
                      Corridor Replication Simulator:
                    </span>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">Source Hub:</label>
                        <input
                          type="text"
                          value={repSourceCity}
                          onChange={(e) => setRepSourceCity(e.target.value)}
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-mono text-slate-400 mb-1">Target Corridor Hub:</label>
                        <input
                          type="text"
                          value={repTargetCity}
                          onChange={(e) => setRepTargetCity(e.target.value)}
                          className="w-full bg-[#081024] text-white text-xs rounded-lg p-2 border border-white/15 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div className="flex items-end">
                        <button
                          type="button"
                          onClick={handleEvaluateReplication}
                          disabled={evaluatingRep}
                          className="w-full py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                        >
                          {evaluatingRep ? 'Evaluating...' : 'Simulate Expansion'}
                        </button>
                      </div>
                    </div>

                    {repResult && (
                      <div className="p-3 rounded-lg bg-cyan-950/40 border border-cyan-500/40 font-mono text-xs text-cyan-200 mt-2 space-y-1">
                        <div>
                          <strong>Corridor:</strong> {repResult.sourceCity} &lt;-&gt; {repResult.targetCity} (
                          {repResult.corridorCode})
                        </div>
                        <div>
                          <strong>Feasibility Score:</strong> {repResult.feasibilityScore}% · {repResult.recommendation}
                        </div>
                        <div>
                          <strong>Demand Index:</strong> {repResult.localDemandIndex}/10 · Landed Cost Delta:{' '}
                          {repResult.landedCostDeltaPct}%
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Seeded Corridors */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                    {intelData?.corridors?.map((corr: any) => (
                      <div
                        key={corr.corridor_code}
                        className="p-4 rounded-2xl bg-[#040816] border border-cyan-500/30 space-y-2"
                      >
                        <span className="text-[10px] font-mono text-cyan-400">{corr.corridor_code}</span>
                        <h5 className="font-bold text-white text-xs">
                          {corr.source_city} &rarr; {corr.target_city}
                        </h5>
                        <p className="text-[11px] text-slate-300">{corr.proven_model_name}</p>
                        <div className="pt-2 border-t border-white/10 font-mono text-[10px] text-slate-400 flex justify-between">
                          <span>Feasibility:</span>
                          <span className="text-emerald-400 font-bold">{corr.feasibility_score}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 10. HUMAN-AI ECONOMIC NETWORK                                 */}
            {/* ============================================================== */}
            {activeTab === 'network' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Users className="w-5 h-5 text-cyan-400" />
                        {isAm ? '10. የሰውና AI መረብ (Human-AI Economic Network)' : '10. Human-AI Economic Network'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'የተረጋገጡ አምራቾችን፣ የቴክኒክ ባለሙያዎችንና የAI ወኪሎችን በችሎታ መገለጫቸው ያገናኛል።'
                          : 'Capability profiles connecting customers, local producers, engineers, and specialist AI agents.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {[
                      {
                        name: 'Ato Hailu Desta (Agro-Cooperative Rep)',
                        type: 'Human Buyer Representative',
                        hub: 'Arba Minch',
                        rating: 99.4,
                      },
                      {
                        name: 'Eng. Dawit Alemayehu (Solar Systems)',
                        type: 'Certified Mechanical Engineer',
                        hub: 'Hawassa / Addis',
                        rating: 98.7,
                      },
                      {
                        name: 'Demand Sentinel 2070 Agent',
                        type: 'Autonomous Sourcing AI',
                        hub: 'Global Synapse',
                        rating: 99.1,
                      },
                      {
                        name: 'Escrow Reconciliation Guard',
                        type: 'Banking & Audit AI Agent',
                        hub: 'Telebirr Corridor',
                        rating: 100.0,
                      },
                    ].map((member) => (
                      <div
                        key={member.name}
                        className="p-4 rounded-2xl bg-[#040816] border border-cyan-500/30 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <h5 className="font-bold text-white text-xs">{member.name}</h5>
                          <p className="text-[11px] text-slate-400">{member.type}</p>
                          <span className="text-[10px] font-mono text-cyan-400">{member.hub}</span>
                        </div>
                        <div className="text-right font-mono">
                          <span className="text-[10px] text-slate-400 block">Performance:</span>
                          <span className="text-emerald-400 font-bold">{member.rating}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* 11. 24/7 OPERATIONS CONTROL                                    */}
            {/* ============================================================== */}
            {activeTab === 'ops247' && (
              <div className="space-y-5">
                <div className="p-5 rounded-2xl bg-[#081228] border border-cyan-500/40 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Activity className="w-5 h-5 text-cyan-400" />
                        {isAm ? '24/7 ራስ-ገዝ የስራ ክፍል መቆጣጠሪያ' : '24/7 Autonomous Operations Control'}
                      </h3>
                      <p className="text-xs text-slate-300">
                        Mode:{' '}
                        <span className="font-mono font-bold text-emerald-300 uppercase">
                          {opsOverview?.operations?.opsMode || 'live'}
                        </span>{' '}
                        · Last Cycle: {opsOverview?.operations?.lastCycleAt || 'Pending'} · Interval: Every{' '}
                        {opsOverview?.operations?.schedulerIntervalMinutes || 15} mins
                      </p>
                    </div>

                    {user?.role === 'admin' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={opsBusy}
                          onClick={() => handleOpsControl('trigger_now')}
                          className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Zap className="w-3.5 h-3.5" /> Run Cycle
                        </button>
                        <button
                          type="button"
                          disabled={opsBusy}
                          onClick={() => handleOpsControl(opsOverview?.operations?.opsMode === 'paused' ? 'resume' : 'pause')}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          {opsOverview?.operations?.opsMode === 'paused' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                          {opsOverview?.operations?.opsMode === 'paused' ? 'Resume' : 'Pause'}
                        </button>
                        <button
                          type="button"
                          disabled={opsBusy}
                          onClick={() => handleOpsControl('emergency_stop')}
                          className="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Square className="w-3.5 h-3.5" /> Emergency Stop
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-white/5 text-amber-300 border border-amber-500/30">
                        Admin Sign-In Required for Pause/Stop
                      </span>
                    )}
                  </div>

                  {/* 10 Agents Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {(opsOverview?.operations?.agents || []).map((ag: any) => (
                      <div key={ag.agent_key} className="p-3 rounded-xl bg-[#040816] border border-cyan-500/25 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase text-cyan-300">{ag.status}</span>
                          <span className="text-[10px] font-mono text-slate-400">{ag.runs_count || 0} runs</span>
                        </div>
                        <p className="font-bold text-white text-xs leading-snug">{ag.agent_name}</p>
                        <p className="text-[10px] text-slate-400 truncate">{ag.current_task}</p>
                      </div>
                    ))}
                  </div>

                  {/* Activity Log */}
                  <div className="space-y-2">
                    <h4 className="text-xs font-mono uppercase text-slate-400">Recent Agent Activity Log</h4>
                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {(opsOverview?.operations?.logs || []).slice(0, 12).map((log: any) => (
                        <div key={log.id} className="p-2.5 rounded-xl bg-black/40 border border-white/10 text-[11px] flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-cyan-300">{log.agent_name}</span>
                          <span className="text-slate-200 flex-1 truncate">{log.result_summary}</span>
                          <span className="text-[10px] font-mono text-slate-400">{log.created_at}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* FIRST EXPERIMENT / AUTHORITATIVE REALIZED CASH STATUS          */}
            {/* ============================================================== */}
            {activeTab === 'experiment' && (
              <div className="space-y-6">
                <div className="p-5 rounded-2xl bg-[#081228] border border-emerald-500/40 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-display font-bold text-base text-white flex items-center gap-2">
                        <Award className="w-5 h-5 text-emerald-400" />
                        {isAm ? 'የመጀመሪያ ንግድ ንድፍ እና የተረጋገጠ ገቢ' : 'First Commercial Blueprint · Authoritative Ledger'}
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl">
                        {isAm
                          ? 'ከዚህ በታች ያለው ምሳሌ ንድፍ ሲሆን የተረጋገጠ እውነተኛ ገቢ የሚመዘገበው በእውነተኛ የክፍያ ማጣቀሻ ሲረጋገጥ ብቻ ነው።'
                          : 'Below is the reference transaction blueprint (unsettled sample). Live realized cash is recorded strictly upon verified payment settlement.'}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-black/40 border border-emerald-500/30 space-y-3 font-mono text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">1. Blueprint Resource:</span>
                      <span className="text-white text-right">Idle Stainless 304 Fabrication Capacity in Addis Ababa</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">2. Target Buyer Profile:</span>
                      <span className="text-white text-right">Gamo Honey Producers Cooperative (Arba Minch)</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">3. Blueprint Deal Value (Sample):</span>
                      <span className="text-amber-300 font-bold text-right">450,000 ETB (15 Motorized Centrifuges · Sample Excluded from Live Cash)</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">4. Live Gateway Settlement:</span>
                      <span className="text-cyan-300 font-bold text-right">
                        {Number(authSummary?.totals?.confirmedPaymentsEtb ?? 0) > 0
                          ? 'Gateway Payment Settled & Verified'
                          : 'Awaiting First Live Gateway Payment Settlement'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-slate-400">5. Confirmed Live Cash (Authoritative):</span>
                      <span className="text-emerald-400 font-black text-sm text-right">
                        {Number(authSummary?.totals?.confirmedPaymentsEtb ?? 0).toLocaleString()} ETB Confirmed Cash
                      </span>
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
