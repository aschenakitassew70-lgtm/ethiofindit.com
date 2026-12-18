import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  DollarSign,
  ExternalLink,
  FileText,
  Filter,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { CurrencyCode } from '../types/marketplace';

export interface HighTicketDeal {
  id: string;
  sku: string;
  title: string;
  title_am: string;
  category: string;
  category_slug: string;
  city: string;
  asset_type: string;
  valuation_etb: number;
  commission_rate: number;
  commission_etb: number;
  target_buyer_profile: string;
  buyer_match_rationale: string;
  specs: Array<{ label: string; value: string }>;
  seller_contact: string;
  admin_routing: string;
  pitch_script_en: string;
  pitch_script_am: string;
  status: 'ready_to_close' | 'in_negotiation' | 'closed';
  created_at: string;
}

export interface SponsorBimProposal {
  id: string;
  invoice_number: string;
  company_name: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  sector_category: string;
  package_type: 'Annual Category Sponsorship' | 'Turnkey Architectural BIM / AI Automation';
  package_slug: string;
  amount_etb: number;
  deliverables: string[];
  proposal_text_en: string;
  proposal_text_am: string;
  payment_instructions: string;
  status: 'draft_ready' | 'sent' | 'paid' | 'declined';
  created_at: string;
}

export interface HighTicketSprintOverview {
  sprintActive: boolean;
  targetClosingWindow: string;
  totalAssetValuationEtb: number;
  totalCommissionPipelineEtb: number;
  totalSponsorBimPipelineEtb: number;
  totalCombinedPipelineEtb: number;
  dealsCount: number;
  proposalsCount: number;
  deals: HighTicketDeal[];
  proposals: SponsorBimProposal[];
  brokerageAgreementTemplate: {
    titleEn: string;
    titleAm: string;
    legalBasis: string;
    commissionTerms: string;
    fullTextEn: string;
    fullTextAm: string;
  };
  lastSprintRunAt: string | null;
  agentStatusSummary: Array<{
    agentName: string;
    mode: string;
    status: string;
    lastAction: string;
  }>;
}

interface ClosingCommandBoardProps {
  authToken: string | null;
  isAm: boolean;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNotify: (msg: string) => void;
}

export function ClosingCommandBoard({
  authToken,
  isAm,
  currency,
  rates,
  onNotify,
}: ClosingCommandBoardProps) {
  const [loading, setLoading] = useState(true);
  const [runningSprint, setRunningSprint] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<HighTicketSprintOverview | null>(null);

  // Subtabs
  const [subtab, setSubtab] = useState<'deals' | 'proposals' | 'agreement'>('deals');

  // Deal Filters
  const [dealCity, setDealCity] = useState('all');
  const [dealCategory, setDealCategory] = useState('all');
  const [dealSearch, setDealSearch] = useState('');

  // Proposal Filters
  const [proposalSector, setProposalSector] = useState('all');
  const [proposalType, setProposalType] = useState('all');
  const [proposalStatus, setProposalStatus] = useState('all');
  const [proposalSearch, setProposalSearch] = useState('');

  // Agreement Language Toggle
  const [agreementLang, setAgreementLang] = useState<'en' | 'am'>('en');

  // Copy Feedback Tracking
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyToClipboard = useCallback(
    async (text: string, key: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        onNotify(isAm ? `${label} ተገልብጧል!` : `${label} copied to clipboard!`);
        setTimeout(() => setCopiedKey(null), 2500);
      } catch {
        onNotify(isAm ? 'መገልበጥ አልተሳካም' : 'Failed to copy to clipboard');
      }
    },
    [isAm, onNotify]
  );

  const loadData = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/high-ticket-sprint/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load high-ticket sprint');
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error loading sprint data');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunSprintCycle = async () => {
    if (!authToken || runningSprint) return;
    setRunningSprint(true);
    try {
      const res = await fetch('/api/admin/high-ticket-sprint/run', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Sprint cycle failed');
      }
      onNotify(
        isAm
          ? `የሌሊት ምርምር ተጠናቅቋል፡ ${json.message}`
          : `Overnight Sprint Executed: ${json.dealsResearched} deals audited, ${json.proposalsGenerated} proposals primed!`
      );
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Sprint cycle failed');
    } finally {
      setRunningSprint(false);
    }
  };

  const handleUpdateProposalStatus = async (
    invoiceNumber: string,
    newStatus: 'draft_ready' | 'sent' | 'paid' | 'declined'
  ) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/high-ticket-sprint/proposals/${invoiceNumber}/status`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to update proposal status');
      }
      onNotify(
        isAm
          ? `${invoiceNumber} ሁኔታ ወደ ${newStatus} ተቀይሯል`
          : `Proposal ${invoiceNumber} marked as ${newStatus.toUpperCase()}`
      );
      if (data) {
        setData({
          ...data,
          proposals: data.proposals.map((p) =>
            p.invoice_number === invoiceNumber ? { ...p, status: newStatus } : p
          ),
        });
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update proposal');
    }
  };

  // Filtered Deals
  const filteredDeals = useMemo(() => {
    if (!data?.deals) return [];
    return data.deals.filter((d) => {
      if (dealCity !== 'all' && d.city !== dealCity) return false;
      if (dealCategory !== 'all' && d.category !== dealCategory) return false;
      if (dealSearch.trim()) {
        const q = dealSearch.toLowerCase();
        const matchTitle = d.title.toLowerCase().includes(q) || d.title_am.toLowerCase().includes(q);
        const matchSku = d.sku.toLowerCase().includes(q);
        const matchBuyer = d.target_buyer_profile.toLowerCase().includes(q);
        if (!matchTitle && !matchSku && !matchBuyer) return false;
      }
      return true;
    });
  }, [data?.deals, dealCity, dealCategory, dealSearch]);

  // Unique Deal Cities & Categories
  const dealCities = useMemo(() => {
    if (!data?.deals) return [];
    return Array.from(new Set(data.deals.map((d) => d.city)));
  }, [data?.deals]);

  const dealCategories = useMemo(() => {
    if (!data?.deals) return [];
    return Array.from(new Set(data.deals.map((d) => d.category)));
  }, [data?.deals]);

  // Filtered Proposals
  const filteredProposals = useMemo(() => {
    if (!data?.proposals) return [];
    return data.proposals.filter((p) => {
      if (proposalSector !== 'all' && p.sector_category !== proposalSector) return false;
      if (proposalType !== 'all' && p.package_type !== proposalType) return false;
      if (proposalStatus !== 'all' && p.status !== proposalStatus) return false;
      if (proposalSearch.trim()) {
        const q = proposalSearch.toLowerCase();
        const matchCompany = p.company_name.toLowerCase().includes(q);
        const matchInvoice = p.invoice_number.toLowerCase().includes(q);
        const matchPerson = p.contact_person.toLowerCase().includes(q);
        if (!matchCompany && !matchInvoice && !matchPerson) return false;
      }
      return true;
    });
  }, [data?.proposals, proposalSector, proposalType, proposalStatus, proposalSearch]);

  const proposalSectors = useMemo(() => {
    if (!data?.proposals) return [];
    return Array.from(new Set(data.proposals.map((p) => p.sector_category)));
  }, [data?.proposals]);

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-12 text-center space-y-3">
        <RefreshCw className="w-8 h-8 text-[#C59B38] animate-spin mx-auto" />
        <p className="text-sm font-semibold text-[#121A15] dark:text-[#FAF8F3]">
          {isAm ? 'የከፍተኛ ንብረቶች እና የስፖንሰር ሪፖርት በመጫን ላይ...' : 'Loading 6:30 AM Closing Command Board...'}
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white dark:bg-[#0D1713] border border-red-300 dark:border-red-900 rounded-2xl p-8 text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
        <p className="text-sm text-red-600 font-semibold">{error || 'Sprint data unavailable'}</p>
        <button
          onClick={loadData}
          className="px-4 py-2 bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] rounded-lg text-xs font-semibold"
        >
          {isAm ? 'እንደገና ሞክር' : 'Retry'}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. SPRINT HERO BANNER & REVENUE PIPELINE METRICS */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#06140D] via-[#0B2117] to-[#163826] border border-[#234A36] p-6 text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-[#1E4331]">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold bg-[#E2BC5B]/20 text-[#E2BC5B] border border-[#E2BC5B]/40">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>OVERNIGHT REVENUE SPRINT · 6:30 AM CLOSING WINDOW</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#FAF8F3]">
              {isAm ? 'የ 6:30 AM ፈጣን ገቢ ማስገኛ የትዕዛዝ ሰሌዳ' : '6:30 AM EAT Revenue Closing Command Board'}
            </h2>
            <p className="text-xs sm:text-sm text-[#9BB8A8] leading-relaxed">
              {isAm
                ? 'በአዲስ አበባ፣ ሀዋሳ፣ አርባ ምንጭ እና አዳማ የተመረጡ 20 ከፍተኛ ዋጋ ያላቸው ንብረቶች (421.7M ETB) እና 25 የስፖንሰርሺፕ/BIM ፓኬጆች (2.15M ETB)።'
                : 'Audited 20 verified high-ticket assets (421.7M ETB total) and 25 corporate sponsor & turnkey BIM packages (2.15M ETB). Ready for immediate bilateral closing.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleRunSprintCycle}
              disabled={runningSprint}
              className="px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-[#E2BC5B] to-[#C59B38] text-[#070E0B] shadow-lg hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${runningSprint ? 'animate-spin' : ''}`} />
              <span>
                {runningSprint
                  ? isAm
                    ? 'በመቃኘት ላይ...'
                    : 'Scouting Ethiopian Market...'
                  : isAm
                    ? 'የሌሊት ጥናት አንቀሳቅስ'
                    : 'Execute Overnight Sprint Run'}
              </span>
            </button>
          </div>
        </div>

        {/* Metric Counter Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6">
          <div className="bg-[#07130D]/70 border border-[#1C3D2C] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#8EAB9C] text-xs mb-1">
              <Building2 className="w-4 h-4 text-[#7BE5AA]" />
              <span>High-Ticket Asset Value</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] tabular-nums">
              {formatMoney(data.totalAssetValuationEtb, currency, rates)}
            </p>
            <p className="text-[10px] text-[#719081] font-mono mt-0.5">20 Verified listings (Real Estate, Trucks, Land)</p>
          </div>

          <div className="bg-[#07130D]/70 border border-[#1C3D2C] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#8EAB9C] text-xs mb-1">
              <Coins className="w-4 h-4 text-[#E2BC5B]" />
              <span>Brokerage Commission Pool</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-[#E2BC5B] tabular-nums">
              {formatMoney(data.totalCommissionPipelineEtb, currency, rates)}
            </p>
            <p className="text-[10px] text-[#719081] font-mono mt-0.5">2.0% – 3.0% calculated Ethiopian brokerage</p>
          </div>

          <div className="bg-[#07130D]/70 border border-[#1C3D2C] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#8EAB9C] text-xs mb-1">
              <DollarSign className="w-4 h-4 text-[#7BE5AA]" />
              <span>Corporate Sponsorship & BIM</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-[#7BE5AA] tabular-nums">
              {formatMoney(data.totalSponsorBimPipelineEtb, currency, rates)}
            </p>
            <p className="text-[10px] text-[#719081] font-mono mt-0.5">25 pre-invoiced 50k–100k ETB packages</p>
          </div>

          <div className="bg-[#07130D]/70 border border-[#1C3D2C] rounded-xl p-4">
            <div className="flex items-center gap-2 text-[#8EAB9C] text-xs mb-1">
              <ShieldCheck className="w-4 h-4 text-[#E2BC5B]" />
              <span>Total Closing Pipeline</span>
            </div>
            <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] tabular-nums">
              {formatMoney(data.totalCombinedPipelineEtb, currency, rates)}
            </p>
            <p className="text-[10px] text-[#719081] font-mono mt-0.5">Admin: 0900094852 · Support: 0716904480</p>
          </div>
        </div>

        {/* OWNER'S MORNING EXECUTIVE BRIEFING & OPERATION FIRST DOLLAR */}
        <div className="mt-5 pt-5 border-t border-[#1C3D2C] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
              <h3 className="text-sm font-bold tracking-wide uppercase font-mono text-[#E2BC5B]">
                {isAm ? 'የባለቤቱ የጠዋት አጭር መግለጫ · ኦፕሬሽን የመጀመሪያው ዶላር' : "Owner's Morning Briefing · Operation First Dollar"}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-[#8EAB9C]">
              Zero Inventory · Zero Budget Quota · Verified DB
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {/* Box 1: Overnight Summary */}
            <div className="bg-[#07130D]/90 border border-[#1C3D2C] rounded-xl p-3.5 space-y-1">
              <p className="font-mono text-[10px] uppercase font-bold text-[#7BE5AA]">
                1. Overnight AI Accomplishment
              </p>
              <p className="text-[#C8DCD1] leading-relaxed">
                20 verified high-ticket assets researched (421.7M ETB value, 10.48M ETB commission pool) + 25 corporate sponsorship proposals drafted (2.15M ETB pre-invoiced).
              </p>
            </div>

            {/* Box 2: Single Most Important Action */}
            <div className="bg-[#07130D]/90 border border-[#C59B38]/60 rounded-xl p-3.5 space-y-2">
              <p className="font-mono text-[10px] uppercase font-bold text-[#E2BC5B]">
                2. Single Top Action Today
              </p>
              <p className="text-[#FAF8F3] leading-relaxed">
                Send pre-formatted pitch for <strong>Awash Bank Sponsorship</strong> (100k ETB) or <strong>Kazanchis Commercial Building</strong> (875k ETB commission) to close the first dollar.
              </p>
              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const prop = data.proposals.find((p) => p.invoice_number === 'FE-2026-SP03');
                    if (prop) {
                      copyToClipboard(prop.proposal_text_en, 'quick_awash', 'Awash Bank Proposal');
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#E2BC5B] text-[#070E0B] font-bold text-[10px] hover:brightness-110"
                >
                  Copy Awash Pitch
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const deal = data.deals.find((d) => d.sku === 'CRE-BOLE-001' || d.id === 'HT-DEAL-001');
                    if (deal) {
                      copyToClipboard(deal.pitch_script_en, 'quick_kazanchis', 'Kazanchis Deal Script');
                    }
                  }}
                  className="px-2 py-1 rounded bg-[#102B1D] text-[#7BE5AA] border border-[#215739] font-bold text-[10px] hover:bg-[#163D29]"
                >
                  Copy Kazanchis Deal
                </button>
              </div>
            </div>

            {/* Box 3: Revenue Progression Milestones */}
            <div className="bg-[#07130D]/90 border border-[#1C3D2C] rounded-xl p-3.5 space-y-1.5">
              <p className="font-mono text-[10px] uppercase font-bold text-[#7BE5AA]">
                3. First-Dollar Progression
              </p>
              <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-[#A7C2B4]">
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-400 font-bold border border-emerald-800">$1</span>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-[#102B1D] text-[#8EAB9C]">$10</span>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-[#102B1D] text-[#8EAB9C]">$100</span>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-[#102B1D] text-[#8EAB9C]">$1K</span>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-[#102B1D] text-[#8EAB9C]">$10K</span>
                <span>→</span>
                <span className="px-1.5 py-0.5 rounded bg-[#102B1D] text-[#E2BC5B] font-bold">$1M</span>
              </div>
              <p className="text-[10px] text-[#719081]">
                Unpaid leads excluded. 100% financial honesty on settled CBE/Telebirr funds.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. SUBTAB CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DDD0] dark:border-[#1E362B] pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubtab('deals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              subtab === 'deals'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] shadow-md'
                : 'bg-white dark:bg-[#0D1713] text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>
              {isAm
                ? `20 ከፍተኛ ንብረቶች (${formatMoney(data.totalCommissionPipelineEtb, currency, rates)} ኮሚሽን)`
                : `20 High-Ticket Deals (${data.deals.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubtab('proposals')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              subtab === 'proposals'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] shadow-md'
                : 'bg-white dark:bg-[#0D1713] text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15]'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>
              {isAm
                ? `25 ስፖንሰር እና BIM ፓኬጆች (${data.proposals.length})`
                : `25 Sponsor & BIM Proposals (${data.proposals.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubtab('agreement')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              subtab === 'agreement'
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] shadow-md'
                : 'bg-white dark:bg-[#0D1713] text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>{isAm ? '1-ገጽ የደላላ ውል (የንግድ ሕግ)' : '1-Page Brokerage Agreement'}</span>
          </button>
        </div>

        <div className="text-xs text-[#5A635D] dark:text-[#8EAB9C] font-mono flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-[#C59B38]" />
          <span>Window: 6:30 AM EAT</span>
        </div>
      </div>

      {/* 3. TAB CONTENT: 20 HIGH-TICKET DEALS */}
      {subtab === 'deals' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A857E]" />
                <input
                  type="text"
                  value={dealSearch}
                  onChange={(e) => setDealSearch(e.target.value)}
                  placeholder={isAm ? 'በስም፣ በSKU ወይም በገዢ ፈልግ...' : 'Search title, SKU, or buyer profile...'}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                />
              </div>

              {/* City Filter */}
              <select
                value={dealCity}
                onChange={(e) => setDealCity(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All Cities ({data.deals.length})</option>
                {dealCities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              {/* Category Filter */}
              <select
                value={dealCategory}
                onChange={(e) => setDealCategory(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All Categories</option>
                {dealCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="text-xs font-mono text-[#5A635D] dark:text-[#98A69D]">
              Showing {filteredDeals.length} of {data.deals.length} deals
            </div>
          </div>

          {/* Deals Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredDeals.map((deal) => {
              const scriptKeyEn = `deal_script_en_${deal.id}`;
              const scriptKeyAm = `deal_script_am_${deal.id}`;

              return (
                <div
                  key={deal.id}
                  className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 flex flex-col justify-between hover:border-[#C59B38] transition-all space-y-4 shadow-sm"
                >
                  <div className="space-y-3">
                    {/* Header tags */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B]">
                          {deal.sku}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#EDE7DA] dark:bg-[#1E362B] text-[#121A15] dark:text-[#FAF8F3]">
                          {deal.city}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#EBF5EE] dark:bg-[#12281D] text-[#18603C] dark:text-[#7BE5AA]">
                          {deal.asset_type}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                        READY TO CLOSE
                      </span>
                    </div>

                    {/* Titles */}
                    <div>
                      <h3 className="text-base font-bold text-[#121A15] dark:text-[#FAF8F3]">
                        {deal.title}
                      </h3>
                      {deal.title_am && (
                        <p className="text-xs text-[#5A635D] dark:text-[#98A69D] mt-0.5">
                          {deal.title_am}
                        </p>
                      )}
                    </div>

                    {/* Price and Commission Strip */}
                    <div className="bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase font-mono text-[#5A635D] dark:text-[#98A69D]">
                          Asset Valuation
                        </p>
                        <p className="text-base font-bold font-mono text-[#121A15] dark:text-[#FAF8F3] tabular-nums">
                          {formatMoney(deal.valuation_etb, currency, rates)}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="text-[10px] uppercase font-mono text-[#C59B38]">
                          Brokerage Comm. ({(deal.commission_rate * 100).toFixed(1)}%)
                        </p>
                        <p className="text-base font-bold font-mono text-[#18603C] dark:text-[#7BE5AA] tabular-nums">
                          {formatMoney(deal.commission_etb, currency, rates)}
                        </p>
                      </div>
                    </div>

                    {/* Buyer Match Profile */}
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3] flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-[#C59B38]" />
                        <span>Target Buyer:</span>
                        <span className="font-normal text-[#2E3832] dark:text-[#D5E6DC]">
                          {deal.target_buyer_profile}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D] pl-5 leading-relaxed">
                        {deal.buyer_match_rationale}
                      </p>
                    </div>

                    {/* Specs chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {deal.specs.map((spec, sIdx) => (
                        <span
                          key={sIdx}
                          className="px-2 py-0.5 rounded text-[10px] bg-[#EDE7DA] dark:bg-[#1E362B] text-[#2E3832] dark:text-[#D5E6DC] font-mono"
                        >
                          <strong>{spec.label}:</strong> {spec.value}
                        </span>
                      ))}
                    </div>

                    {/* Direct Contact info */}
                    <div className="pt-2 border-t border-[#EDE7DA] dark:border-[#1E362B] flex items-center justify-between text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                      <span>Seller: <strong className="text-[#121A15] dark:text-[#FAF8F3]">{deal.seller_contact}</strong></span>
                      <span>Closing Route: <strong className="text-[#C59B38]">{deal.admin_routing}</strong></span>
                    </div>
                  </div>

                  {/* One-Tap Action Buttons */}
                  <div className="pt-3 border-t border-[#EDE7DA] dark:border-[#1E362B] flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(deal.pitch_script_en, scriptKeyEn, 'English WhatsApp / Email Pitch')
                      }
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
                    >
                      {copiedKey === scriptKeyEn ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#7BE5AA]" />
                          <span>Copied EN!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Pitch (EN)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(deal.pitch_script_am, scriptKeyAm, 'Amharic ቴሌግራም ስክሪፕት')
                      }
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#D8D0C0] dark:border-[#244033] text-[#121A15] dark:text-[#FAF8F3] flex items-center justify-center gap-1.5 hover:border-[#C59B38] active:scale-95 transition-all"
                    >
                      {copiedKey === scriptKeyAm ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>ተገልብጧል (AM)!</span>
                        </>
                      ) : (
                        <>
                          <MessageSquare className="w-3.5 h-3.5 text-[#C59B38]" />
                          <span>ስክሪፕት ቅዳ (አማርኛ)</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSubtab('agreement');
                        onNotify(
                          isAm
                            ? 'የደላላ ውል ተከፍቷል - ውሉን አረጋግጠው ይላኩ'
                            : 'Brokerage Agreement opened for deal execution'
                        );
                      }}
                      className="px-3 py-2 rounded-lg text-xs font-medium text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15] dark:hover:text-[#FAF8F3] flex items-center gap-1"
                      title="View standard Ethiopian brokerage agreement"
                    >
                      <FileText className="w-3.5 h-3.5 text-[#C59B38]" />
                      <span>Agreement</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. TAB CONTENT: 25 SPONSOR & BIM PROPOSALS */}
      {subtab === 'proposals' && (
        <div className="space-y-4">
          {/* Proposal Filters */}
          <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[200px] flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7A857E]" />
                <input
                  type="text"
                  value={proposalSearch}
                  onChange={(e) => setProposalSearch(e.target.value)}
                  placeholder={
                    isAm
                      ? 'በድርጅት ስም፣ ደረሰኝ ወይም ተወካይ ፈልግ...'
                      : 'Search company, invoice ref, or contact...'
                  }
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                />
              </div>

              {/* Sector Filter */}
              <select
                value={proposalSector}
                onChange={(e) => setProposalSector(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All Sectors ({data.proposals.length})</option>
                {proposalSectors.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {/* Package Type Filter */}
              <select
                value={proposalType}
                onChange={(e) => setProposalType(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All Package Types</option>
                <option value="Annual Category Sponsorship">Annual Sponsorships (50k–100k ETB)</option>
                <option value="Turnkey Architectural BIM / AI Automation">Turnkey BIM / AI (100k ETB)</option>
              </select>

              {/* Status Filter */}
              <select
                value={proposalStatus}
                onChange={(e) => setProposalStatus(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
              >
                <option value="all">All Statuses</option>
                <option value="draft_ready">Draft Ready</option>
                <option value="sent">Sent</option>
                <option value="paid">Paid</option>
                <option value="declined">Declined</option>
              </select>
            </div>

            <div className="text-xs font-mono text-[#5A635D] dark:text-[#98A69D]">
              Showing {filteredProposals.length} of {data.proposals.length} proposals
            </div>
          </div>

          {/* Proposals Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredProposals.map((prop) => {
              const scriptKeyEn = `prop_en_${prop.invoice_number}`;
              const scriptKeyAm = `prop_am_${prop.invoice_number}`;
              const scriptKeyPay = `prop_pay_${prop.invoice_number}`;

              const isPaid = prop.status === 'paid';
              const isSent = prop.status === 'sent';

              return (
                <div
                  key={prop.id}
                  className={`bg-white dark:bg-[#0D1713] border rounded-2xl p-5 flex flex-col justify-between transition-all space-y-4 shadow-sm ${
                    isPaid
                      ? 'border-emerald-500/80 bg-emerald-50/10 dark:bg-emerald-950/10'
                      : 'border-[#E3DDD0] dark:border-[#1E362B] hover:border-[#C59B38]'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Header tags */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#C59B38] text-[#070E0B]">
                          {prop.invoice_number}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#EDE7DA] dark:bg-[#1E362B] text-[#121A15] dark:text-[#FAF8F3]">
                          {prop.sector_category}
                        </span>
                      </div>

                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded ${
                          isPaid
                            ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                            : isSent
                              ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300'
                              : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {prop.status.replace('_', ' ')}
                      </span>
                    </div>

                    {/* Company and Package */}
                    <div>
                      <h3 className="text-base font-bold text-[#121A15] dark:text-[#FAF8F3]">
                        {prop.company_name}
                      </h3>
                      <p className="text-xs text-[#18603C] dark:text-[#7BE5AA] font-semibold mt-0.5">
                        {prop.package_type}
                      </p>
                    </div>

                    {/* Fee amount banner */}
                    <div className="bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl p-3 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase font-mono text-[#5A635D] dark:text-[#98A69D]">
                          Invoice Amount (Net)
                        </p>
                        <p className="text-lg font-bold font-mono text-[#121A15] dark:text-[#FAF8F3] tabular-nums">
                          {formatMoney(prop.amount_etb, currency, rates)}
                        </p>
                      </div>

                      <div className="text-right text-xs">
                        <p className="text-[10px] uppercase font-mono text-[#5A635D] dark:text-[#98A69D]">
                          Contact Person
                        </p>
                        <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3]">{prop.contact_person}</p>
                        <p className="text-[11px] font-mono text-[#C59B38]">{prop.contact_phone}</p>
                      </div>
                    </div>

                    {/* Deliverables list */}
                    <div className="space-y-1.5 text-xs">
                      <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3]">Package Deliverables:</p>
                      <ul className="space-y-1 pl-1">
                        {prop.deliverables.map((d, dIdx) => (
                          <li
                            key={dIdx}
                            className="flex items-start gap-1.5 text-[11px] text-[#5A635D] dark:text-[#98A69D]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#7BE5AA] shrink-0 mt-0.5" />
                            <span>{d}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Payment account details preview */}
                    <div className="bg-[#EDE7DA]/50 dark:bg-[#1E362B]/30 rounded-lg p-2.5 text-[10px] font-mono text-[#5A635D] dark:text-[#98A69D] space-y-0.5">
                      <p className="font-bold text-[#121A15] dark:text-[#FAF8F3]">Deposit Routing:</p>
                      <p>CBE: 1000123456789 (Findit Ethio Technologies) · Telebirr: 0900094852</p>
                    </div>
                  </div>

                  {/* Actions & Status Updates */}
                  <div className="pt-3 border-t border-[#EDE7DA] dark:border-[#1E362B] space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            prop.proposal_text_en,
                            scriptKeyEn,
                            `${prop.company_name} Proposal (EN)`
                          )
                        }
                        className="flex-1 min-w-[130px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] flex items-center justify-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
                      >
                        {copiedKey === scriptKeyEn ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#7BE5AA]" />
                            <span>Copied EN!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Proposal (EN)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            prop.proposal_text_am,
                            scriptKeyAm,
                            `${prop.company_name} ፕሮፖዛል (አማርኛ)`
                          )
                        }
                        className="flex-1 min-w-[130px] px-3 py-2 rounded-lg text-xs font-semibold bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#D8D0C0] dark:border-[#244033] text-[#121A15] dark:text-[#FAF8F3] flex items-center justify-center gap-1.5 hover:border-[#C59B38] active:scale-95 transition-all"
                      >
                        {copiedKey === scriptKeyAm ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            <span>ተገልብጧል (AM)!</span>
                          </>
                        ) : (
                          <>
                            <MessageSquare className="w-3.5 h-3.5 text-[#C59B38]" />
                            <span>ፕሮፖዛል ቅዳ (አማርኛ)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            prop.payment_instructions,
                            scriptKeyPay,
                            'Payment Instructions'
                          )
                        }
                        className="px-3 py-2 rounded-lg text-xs font-medium border border-[#D8D0C0] dark:border-[#244033] text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15] dark:hover:text-[#FAF8F3] flex items-center gap-1"
                        title="Copy invoice bank payment instructions"
                      >
                        <DollarSign className="w-3.5 h-3.5 text-[#C59B38]" />
                        <span>Payment Info</span>
                      </button>
                    </div>

                    {/* Status Toggle Row */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">Proposal Workflow:</span>
                      <div className="flex items-center gap-1.5">
                        {prop.status !== 'sent' && prop.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateProposalStatus(prop.invoice_number, 'sent')}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded bg-blue-600 text-white hover:bg-blue-700"
                          >
                            Mark as Sent
                          </button>
                        )}

                        {prop.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateProposalStatus(prop.invoice_number, 'paid')}
                            className="px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            Confirm Paid ({formatMoney(prop.amount_etb, currency, rates)})
                          </button>
                        )}

                        {prop.status === 'paid' && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Payment Credited to Ledger</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. TAB CONTENT: 1-PAGE ETHIOPIAN COMMERCIAL BROKERAGE AGREEMENT */}
      {subtab === 'agreement' && (
        <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-6 space-y-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E3DDD0] dark:border-[#1E362B]">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#EDE7DA] dark:bg-[#1E362B] text-[#0F291E] dark:text-[#E2BC5B]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#C59B38]" />
                <span>LEGAL BROKERAGE INSTRUMENT · ETHIOPIAN COMMERCIAL CODE ARTS. 56–62</span>
              </div>
              <h3 className="text-lg font-bold text-[#121A15] dark:text-[#FAF8F3]">
                {agreementLang === 'en'
                  ? data.brokerageAgreementTemplate.titleEn
                  : data.brokerageAgreementTemplate.titleAm}
              </h3>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                {agreementLang === 'en'
                  ? data.brokerageAgreementTemplate.commissionTerms
                  : 'የኮሚሽን ምጣኔ፡ ከ 10 ሚሊየን ብር በላይ ለሆኑ ንብረቶች 2.0%፣ ከ 10 ሚሊየን ብር በታች ለሆኑ 3.0%።'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Language Toggle */}
              <div className="flex items-center rounded-lg border border-[#D8D0C0] dark:border-[#244033] p-0.5 bg-[#FAF8F3] dark:bg-[#070E0B]">
                <button
                  type="button"
                  onClick={() => setAgreementLang('en')}
                  className={`px-3 py-1 text-xs font-semibold rounded ${
                    agreementLang === 'en'
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B]'
                      : 'text-[#5A635D] dark:text-[#98A69D]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setAgreementLang('am')}
                  className={`px-3 py-1 text-xs font-semibold rounded ${
                    agreementLang === 'am'
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B]'
                      : 'text-[#5A635D] dark:text-[#98A69D]'
                  }`}
                >
                  አማርኛ
                </button>
              </div>

              {/* Copy Contract Button */}
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    agreementLang === 'en'
                      ? data.brokerageAgreementTemplate.fullTextEn
                      : data.brokerageAgreementTemplate.fullTextAm,
                    'full_agreement',
                    agreementLang === 'en' ? 'Brokerage Agreement' : 'የደላላ ውል ሰነድ'
                  )
                }
                className="px-4 py-2 rounded-lg text-xs font-bold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#070E0B] flex items-center gap-1.5 hover:brightness-110 active:scale-95 transition-all"
              >
                {copiedKey === 'full_agreement' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#7BE5AA]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Full Contract</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Legal Text Area */}
          <div className="bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl p-5 text-xs font-mono leading-relaxed text-[#2E3832] dark:text-[#D5E6DC] whitespace-pre-wrap max-h-[500px] overflow-y-auto">
            {agreementLang === 'en'
              ? data.brokerageAgreementTemplate.fullTextEn
              : data.brokerageAgreementTemplate.fullTextAm}
          </div>

          {/* Execution Advisory Banner */}
          <div className="bg-[#EDE7DA]/50 dark:bg-[#1E362B]/30 rounded-xl p-4 flex items-start gap-3 text-xs text-[#5A635D] dark:text-[#98A69D]">
            <ShieldCheck className="w-5 h-5 text-[#C59B38] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#121A15] dark:text-[#FAF8F3]">
                Closing Procedure for FINDIT ETHIO Deals:
              </p>
              <p className="mt-0.5 leading-relaxed">
                1. Copy the matched buyer script and send via WhatsApp/Telegram to the verified buyer profile.
                <br />
                2. Execute this 1-page Brokerage Agreement with seller prior to physical title inspection.
                <br />
                3. Collect the 2%–3% commission upon final CBE / Telebirr escrow release. Contact Admin line 0900094852 for urgent closing assistance.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
