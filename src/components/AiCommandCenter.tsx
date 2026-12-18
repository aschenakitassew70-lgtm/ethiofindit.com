import {
  Activity,
  ArrowLeft,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  DollarSign,
  Globe,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { Category, CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { ClosingCommandBoard } from './ClosingCommandBoard';
import { FinditMoneyIntelligence } from './FinditMoneyIntelligence';

interface AiCommandCenterProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onOpenGrowthCommand?: () => void;
  onBackToMarketplace: () => void;
  onNotify: (msg: string) => void;
}

type CommandSectionTab =
  | 'money-intelligence'
  | 'closing-board'
  | 'workforce'
  | 'tasks-reports'
  | 'buyer-requests'
  | 'approvals'
  | 'revenue-costs'
  | 'seo-marketing'
  | 'logs-credentials';

interface AgentRow {
  agent_key: string;
  display_name: string;
  display_name_am: string;
  role_summary: string;
  permission_mode: 'READ' | 'PROPOSE' | 'EXECUTE';
  enabled: number;
  daily_budget_usd: number;
  cache_ttl_minutes: number;
  total_runs: number;
  cache_hits: number;
  error_count: number;
  last_run_at: string | null;
  last_status: 'idle' | 'running' | 'ok' | 'error' | 'paused';
  last_summary: string;
}

interface TaskRow {
  task_uid: string;
  agent_key: string;
  title: string;
  priority: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  attempts: number;
  max_attempts: number;
  result_summary: string;
  error_message: string;
  scheduled_for: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

interface DailyReportRow {
  report_uid: string;
  report_date: string;
  summary_en: string;
  summary_am: string;
  tasks_completed: number;
  tasks_failed: number;
  verified_revenue_etb: number;
  ai_cost_usd: number;
  recommendations_json: string;
  created_at: string;
}

interface ProposalRow {
  proposal_uid: string;
  agent_key: string;
  approval_type: string;
  requires_human_approval: number;
  title: string;
  summary: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  decision_note: string;
  created_at: string;
}

interface BuyerOfferRow {
  offer_uid: string;
  request_uid: string;
  seller_name: string;
  seller_verified: number;
  product_id: number | null;
  unit_price_etb: number;
  moq: number;
  delivery_days: number;
  city: string;
  notes: string;
  status: string;
}

interface BuyerRequestRow {
  request_uid: string;
  buyer_name: string;
  buyer_contact: string;
  city: string;
  category_slug: string;
  product_query: string;
  quantity: number;
  target_budget_etb: number | null;
  consent_granted: number;
  matched_suppliers_count: number;
  status: string;
  created_at: string;
  offers: BuyerOfferRow[];
}

interface FeeRow {
  fee_key: string;
  label_en: string;
  label_am: string;
  fee_type: 'percent' | 'flat_etb';
  fee_value: number;
  description_en: string;
  description_am: string;
}

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
];

function formatTs(isoOrSql: string | null | undefined): string {
  if (!isoOrSql) return 'Not scheduled yet';
  const d = new Date(isoOrSql.includes('T') ? isoOrSql : `${isoOrSql.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return String(isoOrSql);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AiCommandCenter({
  user,
  authToken,
  categories,
  language,
  currency,
  rates,
  onOpenAuth,
  onOpenGrowthCommand,
  onBackToMarketplace,
  onNotify,
}: AiCommandCenterProps) {
  const isAm = language === 'am';
  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  const [section, setSection] = useState<CommandSectionTab>('workforce');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [publicFees, setPublicFees] = useState<FeeRow[]>([]);

  // Agent & Scheduler Controls
  const [runningAgent, setRunningAgent] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [togglingScheduler, setTogglingScheduler] = useState(false);
  const [selectedAgentKey, setSelectedAgentKey] = useState<string>('executive_director');
  const [agentFilter, setAgentFilter] = useState<'all' | 'active' | 'paused' | 'error'>('all');

  // Task Queue Form
  const [newTaskAgent, setNewTaskAgent] = useState<string>('market_scout');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('3');
  const [enqueuingTask, setEnqueuingTask] = useState(false);
  const [processingQueue, setProcessingQueue] = useState(false);
  const [schedulerIntervalInput, setSchedulerIntervalInput] = useState('60');

  // Customer Support AI Q&A
  const [supportQuestion, setSupportQuestion] = useState('');
  const [supportCity, setSupportCity] = useState('Addis Ababa');
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportAnswer, setSupportAnswer] = useState<{
    answer: string;
    matchedProducts: Array<{
      id: number;
      title: string;
      title_am: string;
      price_etb: number;
      city: string;
      moq: number;
      wholesale_price_etb: number | null;
    }>;
  } | null>(null);

  // Buyer Request Intake Form
  const [reqProductQuery, setReqProductQuery] = useState('');
  const [reqCategory, setReqCategory] = useState('all');
  const [reqCity, setReqCity] = useState('Addis Ababa');
  const [reqQty, setReqQty] = useState('1');
  const [reqBudget, setReqBudget] = useState('');
  const [reqName, setReqName] = useState(user?.name || '');
  const [reqContact, setReqContact] = useState(user?.phone || user?.email || '');
  const [reqConsent, setReqConsent] = useState(false);
  const [submittingReq, setSubmittingReq] = useState(false);
  const [latestRequestResult, setLatestRequestResult] = useState<{
    request: BuyerRequestRow;
    matchedOffers: BuyerOfferRow[];
  } | null>(null);

  // Budget Settings
  const [dailyBudgetInput, setDailyBudgetInput] = useState('5.00');
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState('80.00');
  const [cacheTtlInput, setCacheTtlInput] = useState('360');
  const [maxCallsInput, setMaxCallsInput] = useState('30');
  const [preferLocalRules, setPreferLocalRules] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Manual Supplier Offer State
  const [offerDraftByReq, setOfferDraftByReq] = useState<
    Record<string, { sellerName: string; unitPriceEtb: string; moq: string; deliveryDays: string; city: string }>
  >({});

  useEffect(() => {
    if (user) {
      setReqName((prev) => prev || user.name || '');
      setReqContact((prev) => prev || user.phone || user.email || '');
    }
  }, [user]);

  const loadPublicFees = useCallback(async () => {
    try {
      const res = await fetch('/api/ai-command/public-fees');
      if (res.ok) {
        const d = await res.json();
        setPublicFees(Array.isArray(d.fees) ? d.fees : []);
      }
    } catch {
      // ignore non-fatal public fee fetch
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/ai-command/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to load FINDIT AI COMMAND CENTER');
        return;
      }
      setOverview(data);
      if (data.operatingCosts) {
        setDailyBudgetInput(String(data.operatingCosts.dailyBudgetUsd ?? 5));
        setMonthlyBudgetInput(String(data.operatingCosts.monthlyBudgetUsd ?? 80));
        setCacheTtlInput(String(data.operatingCosts.cacheTtlMinutes ?? 360));
        setMaxCallsInput(String(data.operatingCosts.maxAiCallsPerHour ?? 30));
        setPreferLocalRules(Boolean(data.operatingCosts.preferLocalRules));
      }
      if (data.scheduler?.intervalMinutes) {
        setSchedulerIntervalInput(String(data.scheduler.intervalMinutes));
      }
    } catch {
      setError('Network error while loading AI Command Center telemetry.');
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    loadPublicFees();
    loadOverview();
  }, [loadPublicFees, loadOverview]);

  async function handleUpdateAgent(
    agentKey: string,
    patch: { permissionMode?: 'READ' | 'PROPOSE' | 'EXECUTE'; enabled?: boolean }
  ) {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/ai-command/agents/${encodeURIComponent(agentKey)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not update agent settings');
        return;
      }
      onNotify('Agent permission updated.');
      loadOverview();
    } catch {
      onNotify('Network error updating agent.');
    }
  }

  async function handleRunAgent(agentKey: string, forceRefresh = false) {
    if (!authToken) return;
    setRunningAgent(agentKey);
    try {
      const res = await fetch(`/api/admin/ai-command/agents/${encodeURIComponent(agentKey)}/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Agent execution blocked or failed');
      } else {
        onNotify(`${data.cacheHit ? 'Cached: ' : ''}${data.summary}`);
      }
      loadOverview();
    } catch {
      onNotify('Network error running agent.');
    } finally {
      setRunningAgent(null);
    }
  }

  async function handleRunAll12Agents(forceRefresh = false) {
    if (!authToken) return;
    setRunningAll(true);
    try {
      const res = await fetch('/api/admin/ai-command/run-all', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ forceRefresh }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || '12-Agent autonomous cycle failed');
      } else {
        const okCount = Array.isArray(data.results) ? data.results.filter((r: any) => r.ok).length : 0;
        onNotify(`24/7 Autonomous Cycle completed (${okCount}/12 AI agents active & synced).`);
      }
      loadOverview();
    } catch {
      onNotify('Network error running 12-agent cycle.');
    } finally {
      setRunningAll(false);
    }
  }

  async function handleToggleScheduler(enabled: boolean) {
    if (!authToken) return;
    setTogglingScheduler(true);
    try {
      const res = await fetch('/api/admin/ai-command/scheduler', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          enabled,
          intervalMinutes: Math.max(5, Number(schedulerIntervalInput || 60)),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to update 24/7 scheduler');
        return;
      }
      onNotify(enabled ? '24/7 Autonomous Scheduler started.' : '24/7 Autonomous Scheduler paused.');
      loadOverview();
    } catch {
      onNotify('Network error updating scheduler.');
    } finally {
      setTogglingScheduler(false);
    }
  }

  async function handleEnqueueTask(e: React.FormEvent, executeNow = false) {
    e.preventDefault();
    if (!authToken || newTaskTitle.trim().length < 3) return;
    setEnqueuingTask(true);
    try {
      const res = await fetch('/api/admin/ai-command/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          agentKey: newTaskAgent,
          title: newTaskTitle.trim(),
          priority: Number(newTaskPriority || 3),
          executeNow,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to add task');
        return;
      }
      setNewTaskTitle('');
      onNotify(executeNow ? 'Task queued and executed.' : 'Task queued for 24/7 schedule.');
      loadOverview();
    } catch {
      onNotify('Network error queueing task.');
    } finally {
      setEnqueuingTask(false);
    }
  }

  async function handleProcessQueueNow() {
    if (!authToken) return;
    setProcessingQueue(true);
    try {
      const res = await fetch('/api/admin/ai-command/tasks/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ limit: 12 }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Queue processing error');
        return;
      }
      const count = Array.isArray(data.processed) ? data.processed.length : 0;
      onNotify(`Processed ${count} queued task(s).`);
      loadOverview();
    } catch {
      onNotify('Network error processing queue.');
    } finally {
      setProcessingQueue(false);
    }
  }

  async function handleRetryTask(taskUid: string) {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/ai-command/tasks/${encodeURIComponent(taskUid)}/retry`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        onNotify('Task reset to pending queue.');
        loadOverview();
      }
    } catch {
      onNotify('Failed to retry task.');
    }
  }

  async function handleDecideProposal(proposalUid: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/ai-command/proposals/${encodeURIComponent(proposalUid)}/decide`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not update proposal');
        return;
      }
      onNotify(`Proposal ${decision === 'approve' ? 'approved' : 'rejected'}.`);
      loadOverview();
    } catch {
      onNotify('Network error saving proposal decision.');
    }
  }

  async function handleSaveCostSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/ai-command/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          dailyBudgetUsd: Number(dailyBudgetInput || 5),
          monthlyBudgetUsd: Number(monthlyBudgetInput || 80),
          cacheTtlMinutes: Number(cacheTtlInput || 360),
          maxAiCallsPerHour: Number(maxCallsInput || 30),
          preferLocalRules,
          schedulerIntervalMinutes: Number(schedulerIntervalInput || 60),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to save cost controls');
        return;
      }
      onNotify('AI budget, scheduler & cache rules updated.');
      loadOverview();
    } catch {
      onNotify('Network error saving cost controls.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSubmitBuyerRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqConsent) {
      onNotify(
        isAm
          ? 'ከአቅራቢዎች ዋጋ ከመጠየቅዎ በፊት የገዢ ፈቃድ መስጠት አለብዎት።'
          : 'Please confirm explicit buyer consent before matching with suppliers.'
      );
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await fetch('/api/ai-command/buyer-requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          buyerName: reqName.trim(),
          buyerContact: reqContact.trim(),
          city: reqCity,
          categorySlug: reqCategory,
          productQuery: reqProductQuery.trim(),
          quantity: Number(reqQty || 1),
          targetBudgetEtb: reqBudget ? Number(reqBudget) : null,
          consentGranted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Failed to submit buyer request');
        return;
      }
      setLatestRequestResult(data);
      setReqProductQuery('');
      onNotify(`Request logged (${data.matchedOffers?.length || 0} verified supplier match(es)).`);
      if (isAdmin) loadOverview();
    } catch {
      onNotify('Network error submitting buyer request.');
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleSelectOffer(requestUid: string, offerUid: string) {
    try {
      const res = await fetch(`/api/ai-command/buyer-requests/${encodeURIComponent(requestUid)}/select-offer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ offerUid }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not select supplier offer');
        return;
      }
      onNotify('Supplier offer selected!');
      if (latestRequestResult && latestRequestResult.request.request_uid === requestUid) {
        setLatestRequestResult({
          ...latestRequestResult,
          matchedOffers: latestRequestResult.matchedOffers.map((o) => ({
            ...o,
            status: o.offer_uid === offerUid ? 'selected' : 'declined',
          })),
        });
      }
      if (isAdmin) loadOverview();
    } catch {
      onNotify('Network error selecting offer.');
    }
  }

  async function handleAddManualOffer(requestUid: string) {
    if (!authToken) return;
    const draft = offerDraftByReq[requestUid];
    if (!draft || !draft.sellerName.trim() || !Number(draft.unitPriceEtb)) {
      onNotify('Enter supplier name and unit price in ETB.');
      return;
    }
    try {
      const res = await fetch(`/api/admin/ai-command/buyer-requests/${encodeURIComponent(requestUid)}/offers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          sellerName: draft.sellerName.trim(),
          unitPriceEtb: Number(draft.unitPriceEtb),
          moq: Number(draft.moq || 1),
          deliveryDays: Number(draft.deliveryDays || 3),
          city: draft.city || 'Addis Ababa',
          sellerVerified: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not add supplier offer');
        return;
      }
      setOfferDraftByReq((prev) => {
        const next = { ...prev };
        delete next[requestUid];
        return next;
      });
      onNotify('Verified supplier quote added.');
      loadOverview();
    } catch {
      onNotify('Network error adding offer.');
    }
  }

  async function handleAskCustomerSupport(e: React.FormEvent) {
    e.preventDefault();
    if (supportQuestion.trim().length < 2) return;
    setSupportLoading(true);
    try {
      const res = await fetch('/api/ai-command/support-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: supportQuestion.trim(),
          language: isAm ? 'am' : 'en',
          city: supportCity,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Customer Support AI could not answer right now');
        return;
      }
      setSupportAnswer(data);
    } catch {
      onNotify('Network error querying Customer Support AI.');
    } finally {
      setSupportLoading(false);
    }
  }

  const metrics = overview?.metrics;
  const scheduler = overview?.scheduler;
  const agents: AgentRow[] = useMemo(() => (Array.isArray(overview?.agents) ? overview.agents : []), [overview?.agents]);
  const tasks: TaskRow[] = Array.isArray(overview?.tasks) ? overview.tasks : [];
  const dailyReports: DailyReportRow[] = Array.isArray(overview?.dailyReports) ? overview.dailyReports : [];
  const proposals: ProposalRow[] = Array.isArray(overview?.proposals) ? overview.proposals : [];
  const pendingProposalsCount = proposals.filter((p) => p.status === 'pending').length;
  const buyerRequests: BuyerRequestRow[] = Array.isArray(overview?.buyerRequests) ? overview.buyerRequests : [];
  const feeSchedule: FeeRow[] = Array.isArray(overview?.feeSchedule) ? overview.feeSchedule : publicFees;

  const filteredAgents = useMemo(() => {
    return agents.filter((a) => {
      if (agentFilter === 'active') return a.enabled === 1;
      if (agentFilter === 'paused') return a.enabled !== 1;
      if (agentFilter === 'error') return a.last_status === 'error' || a.error_count > 0;
      return true;
    });
  }, [agents, agentFilter]);

  const selectedAgent = agents.find((a) => a.agent_key === selectedAgentKey) || agents[0] || null;
  const executiveDirectorAgent = agents.find((a) => a.agent_key === 'executive_director') || null;
  const outer11Agents = agents.filter((a) => a.agent_key !== 'executive_director');

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* 2070 Futuristic Obsidian & Emerald Autonomous Operations Header */}
      <div className="bg-[#070E0B] text-[#FAF8F3] rounded-2xl border border-[#1E3B2E] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tracking-wider text-[#E2BC5B]">
              <Cpu className="w-4 h-4 shrink-0" />
              <span>{isAm ? 'FINDIT AI አውቶፓይለት · የንግድ ኦፕሬቲንግ ሲስተም' : 'FINDIT AI AUTOPILOT · GLOBAL COMMERCE OS'}</span>
              <span aria-hidden="true">·</span>
              <span>{isAdmin ? `${agents.length || 12} SPECIALIZED AGENTS` : '12 SPECIALIZED AI AGENTS'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
              {isAm
                ? 'FINDIT AI አውቶፓይለት — የ24/7 ንግድ፣ ገቢ እና ግብይት ማዕከል'
                : 'FINDIT AI AUTOPILOT — Autonomous Commerce & Revenue Engine'}
            </h1>
            <p className="text-xs sm:text-sm text-[#B7CFC3] max-w-2xl leading-relaxed">
              {isAm
                ? '12 ራሳቸውን የቻሉ AI ወኪሎች በ24/7 የጊዜ ሰሌዳ፣ በREAD/PROPOSE/EXECUTE ፈቃድ፣ በከፍተኛ ንብረቶች ድርድር እና በ100% እውነተኛ የዳታቤዝ ገቢ ላይ ይሰራሉ።'
                : '12 specialized AI agents operating on a continuous 24/7 schedule with durable task queues, live search grounding, high-ticket deal closing, and verified marketplace telemetry.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#102019] hover:bg-[#173025] text-[#FAF8F3] border border-[#244234] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={loadOverview}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#102019] hover:bg-[#173025] text-[#FAF8F3] border border-[#244234] transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleScheduler(!scheduler?.enabled)}
                  disabled={togglingScheduler}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap disabled:opacity-50 ${
                    scheduler?.enabled
                      ? 'bg-[#0F2C1E] text-[#8CE6B4] border-[#266948] hover:bg-[#143927]'
                      : 'bg-[#2A1D12] text-[#F5C677] border-[#755320] hover:bg-[#382718]'
                  }`}
                >
                  {scheduler?.enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{scheduler?.enabled ? '24/7 Active (Pause)' : '24/7 Paused (Start)'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRunAll12Agents(false)}
                  disabled={runningAll}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#C59B38] hover:bg-[#D8AD47] text-[#070E0B] transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{runningAll ? 'Running 12 Agents...' : 'Run 12-Agent Cycle'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Live 24/7 Schedule & Telemetry Readout (Admin Live DB Data) */}
        {isAdmin && scheduler && metrics && (
          <div className="pt-4 border-t border-[#182F25] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <HudStat
              label="24/7 Scheduler"
              value={scheduler.enabled ? `ACTIVE · ${scheduler.intervalMinutes}m` : 'PAUSED'}
              sub={`Cycles run: ${scheduler.cycleCount || 0} (${scheduler.lastCycleStatus})`}
              tone={scheduler.enabled ? 'emerald' : 'amber'}
            />
            <HudStat
              label="Last Successful Update"
              value={formatTs(scheduler.lastCycleAt)}
              sub={`${scheduler.activeAgentsCount}/${scheduler.totalAgentsCount} agents enabled`}
              tone="neutral"
            />
            <HudStat
              label="Next Scheduled Op"
              value={scheduler.enabled ? formatTs(scheduler.nextCycleAt) : 'Paused'}
              sub={`Current active ops: ${scheduler.runningAgentsCount + metrics.runningTasksCount}`}
              tone="gold"
            />
            <HudStat
              label="Completed Tasks"
              value={String(metrics.completedTasksCount ?? 0)}
              sub="24/7 queue completed"
              tone="emerald"
            />
            <HudStat
              label="Pending Tasks"
              value={String(metrics.pendingTasksCount ?? 0)}
              sub="Queued & scheduled"
              tone="neutral"
            />
            <HudStat
              label="Failed Tasks"
              value={String(metrics.failedTasksCount ?? 0)}
              sub={`${metrics.totalAgentErrors} total agent errors`}
              tone={metrics.failedTasksCount > 0 || metrics.totalAgentErrors > 0 ? 'crimson' : 'neutral'}
            />
          </div>
        )}
      </div>

      {/* Buyer-Facing / Public Entry View when not Admin */}
      {!isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {/* Buyer Product Request Form with Consent */}
            <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                  <Sparkles className="w-4 h-4" />
                  <span>{isAm ? 'የገዢ ጥያቄ ወኪል' : 'Consented Buyer Sourcing & Quote Matcher'}</span>
                </div>
                <h2 className="font-display text-xl font-bold text-[#121A15] dark:text-[#FAF8F3]">
                  {isAm ? 'የሚፈልጉትን ምርት ይግለጹ — ከተረጋገጡ አቅራቢዎች ዋጋ ያነጻጽሩ' : 'Describe What You Want to Buy'}
                </h2>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                  {isAm
                    ? 'ጥያቄዎ በፈቃድዎ ከተረጋገጡ የኢትዮጵያ እና ዓለም አቀፍ አቅራቢዎች ጋር ብቻ ይዛመዳል።'
                    : 'Matched strictly with verified suppliers upon your consent so you can compare live offers side by side.'}
                </p>
              </div>

              <form onSubmit={handleSubmitBuyerRequest} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'የሚፈልጉት ምርት ወይም ዝርዝር *' : 'Product Needed / Specifications *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={reqProductQuery}
                      onChange={(e) => setReqProductQuery(e.target.value)}
                      placeholder={
                        isAm
                          ? 'ለምሳሌ፦ 5kW Solar Inverter ወይም Yirgacheffe ቡና'
                          : 'e.g., 5kW Hybrid Solar Inverter, Yirgacheffe Coffee, Motorcycle Spare Parts'
                      }
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'ምድብ' : 'Category'}
                    </label>
                    <select
                      value={reqCategory}
                      onChange={(e) => setReqCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3]"
                    >
                      <option value="all">{isAm ? 'ሁሉም ምድቦች' : 'All Categories'}</option>
                      {categories.map((c) => (
                        <option key={c.slug} value={c.slug}>
                          {isAm ? c.name_am || c.name_en : c.name_en}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'መላኪያ ከተማ' : 'Delivery City'}
                    </label>
                    <select
                      value={reqCity}
                      onChange={(e) => setReqCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3]"
                    >
                      {ETHIOPIAN_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'ብዛት' : 'Quantity'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={reqQty}
                      onChange={(e) => setReqQty(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'ከፍተኛ በጀት (ETB)' : 'Target Budget (ETB optional)'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={reqBudget}
                      onChange={(e) => setReqBudget(e.target.value)}
                      placeholder="e.g., 25000"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'ስምዎ *' : 'Your Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E3832] dark:text-[#CBD5CE] mb-1">
                      {isAm ? 'ስልክ / ኢሜይል *' : 'Phone / WhatsApp / Email *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={reqContact}
                      onChange={(e) => setReqContact(e.target.value)}
                      placeholder="+251 9..."
                      className="w-full px-3 py-2 text-sm rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] text-[#161A18] dark:text-[#FAF8F3]"
                    />
                  </div>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#3C4640] dark:text-[#BAC7BF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reqConsent}
                    onChange={(e) => setReqConsent(e.target.checked)}
                    className="mt-0.5 rounded border-[#C7BFA9]"
                  />
                  <span>
                    {isAm
                      ? 'የተረጋገጡ አቅራቢዎች ለዚህ ጥያቄ ብቻ ዋጋ እንዲልኩልኝ ፈቃድ እሰጣለሁ።'
                      : 'I give explicit consent for verified FINDIT ETHIO suppliers to send quotations for this specific request.'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={submittingReq}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-lg text-sm font-semibold bg-[#0F291E] hover:bg-[#173D2D] dark:bg-[#C59B38] dark:text-[#070E0B] text-[#FAF8F3] transition-colors disabled:opacity-60"
                >
                  {submittingReq
                    ? isAm
                      ? 'አቅራቢዎችን በመፈለግ ላይ...'
                      : 'Matching Verified Suppliers...'
                    : isAm
                      ? 'ጥያቄ ላክ እና አቅራቢዎችን አወዳድር'
                      : 'Submit Request & Compare Offers'}
                </button>
              </form>

              {latestRequestResult && (
                <div className="border-t border-[#E3DDD0] dark:border-[#1E362B] pt-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                      Request: {latestRequestResult.request.request_uid}
                    </span>
                    <span className="text-[#5A635D] dark:text-[#98A69D]">
                      {latestRequestResult.matchedOffers.length} Matched Offer(s)
                    </span>
                  </div>
                  {latestRequestResult.matchedOffers.length === 0 ? (
                    <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                      No instant catalog match yet — our sourcing agent logged your request for supplier matching.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#E3DDD0] dark:border-[#1E362B] rounded-xl overflow-hidden">
                      {latestRequestResult.matchedOffers.map((offer) => (
                        <div
                          key={offer.offer_uid}
                          className="p-3 bg-[#FAF8F3] dark:bg-[#070E0B] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#121A15] dark:text-[#FAF8F3]">
                              {offer.seller_name} {offer.seller_verified ? '· Verified' : ''}
                            </p>
                            <p className="text-xs text-[#5A635D] dark:text-[#98A69D] tabular-nums">
                              {formatMoney(offer.unit_price_etb, currency, rates)} / unit · MOQ {offer.moq} · Est. {offer.delivery_days}d · {offer.city}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSelectOffer(latestRequestResult.request.request_uid, offer.offer_uid)}
                            disabled={offer.status === 'selected'}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F291E] text-[#FAF8F3] disabled:bg-emerald-700 whitespace-nowrap"
                          >
                            {offer.status === 'selected' ? 'Selected' : 'Select Offer'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Public Customer Support AI EN/AM */}
            <CustomerSupportBox
              isAm={isAm}
              currency={currency}
              rates={rates}
              question={supportQuestion}
              setQuestion={setSupportQuestion}
              city={supportCity}
              setCity={setSupportCity}
              loading={supportLoading}
              result={supportAnswer}
              onSubmit={handleAskCustomerSupport}
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#070E0B] text-[#FAF8F3] border border-[#1E3B2E] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#E2BC5B]">
                <Lock className="w-4 h-4" />
                <span>{isAm ? 'የ12 AI ወኪሎች አስተዳዳሪ መቆጣጠሪያ' : '24/7 Operator Console Access (12 AI Agents)'}</span>
              </div>
              <p className="text-xs text-[#B7CFC3] leading-relaxed">
                {isAm
                  ? 'ሁሉንም 12 የAI ወኪሎች፣ የ24/7 መርሃ ግብር፣ የሥራ ሰልፍ እና የተረጋገጠ ገቢ ለማየት በአስተዳዳሪ መለያ ይግቡ።'
                  : 'Sign in with an Admin account to operate the 12-agent 2070 neural constellation, manage 24/7 scheduled tasks, approve proposals, and inspect verified revenue.'}
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full py-2.5 rounded-lg text-xs font-semibold bg-[#C59B38] text-[#070E0B] hover:bg-[#D8AD47] transition-colors"
              >
                {user ? 'Switch / Verify Admin Account' : 'Sign In as Admin'}
              </button>
            </div>

            <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                {isAm ? 'ግልጽ የአገልግሎት ክፍያ መርሃ ግብር' : 'Transparent Fee Schedule (Shown Before Purchase)'}
              </h3>
              <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B]">
                {publicFees.slice(0, 6).map((fee) => (
                  <div key={fee.fee_key} className="py-2.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#121A15] dark:text-[#FAF8F3]">
                        {isAm && fee.label_am ? fee.label_am : fee.label_en}
                      </p>
                      <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                        {isAm && fee.description_am ? fee.description_am : fee.description_en}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] whitespace-nowrap tabular-nums">
                      {fee.fee_type === 'percent' ? `${fee.fee_value}%` : formatMoney(fee.fee_value, currency, rates)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin Full 2070 Operating Console */}
      {isAdmin && (
        <>
          {error && (
            <div className="p-4 rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-200 text-xs flex items-center justify-between gap-3">
              <span>{error}</span>
              <button type="button" onClick={loadOverview} className="underline font-semibold">
                Retry
              </button>
            </div>
          )}

          {/* Daily Business Performance Strip */}
          {metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <MetricCard
                label="Daily Visitors"
                value={metrics.dailyVisitors.toLocaleString()}
                sub={`${metrics.activeNow} live · ${metrics.organicSearchVisitors} organic`}
              />
              <MetricCard
                label="Buyer Requests"
                value={metrics.buyerRequests.toLocaleString()}
                sub={`${metrics.supplierMatches} supplier matches`}
              />
              <MetricCard
                label="Sellers & Leads"
                value={metrics.sellerRegistrations.toLocaleString()}
                sub={`${metrics.qualifiedLeads} qualified leads`}
              />
              <MetricCard
                label="Completed Sales"
                value={metrics.completedSales.toLocaleString()}
                sub={`GMV ${formatMoney(metrics.completedSalesGmvEtb, currency, rates)}`}
              />
              <MetricCard
                label="Commissions"
                value={formatMoney(metrics.commissionEarnedEtb, currency, rates)}
                sub={`Pending ${formatMoney(metrics.pendingCommissionsEtb, currency, rates)}`}
              />
              <MetricCard
                label="Actual Net Revenue"
                value={formatMoney(metrics.actualNetRevenueEtb, currency, rates)}
                sub={`AI Cost ${formatMoney(metrics.operatingCostEtb, currency, rates)} · ${metrics.totalAgentErrors} err`}
              />
            </div>
          )}

          {/* Sub-Navigation */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E3DDD0] dark:border-[#1E362B]">
            {(
              [
                { id: 'money-intelligence', label: '💎 Money Intelligence (50 Opps · 100 Products · Overnight Report)' },
                { id: 'closing-board', label: '🔥 6:30 AM Closing Board (20 Deals · 25 Proposals)' },
                { id: 'workforce', label: '12 AI Workforce & Network' },
                { id: 'tasks-reports', label: `24/7 Tasks & Reports (${tasks.length})` },
                { id: 'buyer-requests', label: `Product Discovery & Sourcing (${buyerRequests.length})` },
                { id: 'approvals', label: `Human Approvals (${pendingProposalsCount})` },
                { id: 'revenue-costs', label: 'Revenue Intelligence, Fees & Costs' },
                { id: 'seo-marketing', label: 'Global SEO, Content & Traffic' },
                { id: 'logs-credentials', label: 'AI History & API Status' },
              ] as Array<{ id: CommandSectionTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`px-3.5 py-2 rounded-t-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  section === t.id
                    ? 'border-[#0F291E] dark:border-[#E2BC5B] text-[#0F291E] dark:text-[#E2BC5B] bg-white dark:bg-[#0D1713]'
                    : 'border-transparent text-[#5A635D] dark:text-[#98A69D] hover:text-[#121A15] dark:hover:text-[#FAF8F3]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* SECTION -1: FINDIT MONEY INTELLIGENCE (BLACK & GOLD OVERNIGHT HUNT + OPERATION FIRST DOLLAR) */}
          {section === 'money-intelligence' && (
            <FinditMoneyIntelligence
              authToken={authToken}
              isAm={isAm}
              currency={currency}
              rates={rates}
              onNotify={onNotify}
            />
          )}

          {/* SECTION 0: 6:30 AM CLOSING COMMAND BOARD (20 DEALS · 25 PROPOSALS · 1-PAGE BROKERAGE AGREEMENT) */}
          {section === 'closing-board' && (
            <ClosingCommandBoard
              authToken={authToken}
              isAm={isAm}
              currency={currency}
              rates={rates}
              onNotify={onNotify}
            />
          )}

          {/* SECTION 1: ANIMATED 12-AGENT NETWORK + 12 SPECIALIZED AGENTS */}
          {section === 'workforce' && (
            <div className="space-y-6">
              {/* Interactive 2070 Orbital Neural Network Visualization + Inspector */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-[#070E0B] text-[#FAF8F3] rounded-2xl border border-[#1E3B2E] p-5">
                <div className="lg:col-span-7 flex flex-col items-center justify-center relative min-h-[340px]">
                  <div className="w-full flex items-center justify-between text-xs font-mono text-[#9BB8A8] mb-2">
                    <span>LIVE 12-AGENT COORDINATION GRAPH</span>
                    <span className="tabular-nums">
                      {scheduler?.enabled ? 'AUTO-CYCLE: ON' : 'AUTO-CYCLE: PAUSED'}
                    </span>
                  </div>

                  <svg
                    viewBox="0 0 440 320"
                    className="w-full max-w-[460px] h-[300px] select-none"
                    role="img"
                    aria-label="12 Specialized AI Agents Orbital Network"
                  >
                    {/* Subtle orbital rings */}
                    <circle
                      cx="220"
                      cy="160"
                      r="122"
                      fill="none"
                      stroke="#1D3A2D"
                      strokeWidth="1"
                      strokeDasharray="4 6"
                      className={scheduler?.enabled ? 'origin-[220px_160px] animate-[spin_45s_linear_infinite] motion-reduce:animate-none' : ''}
                    />
                    <circle cx="220" cy="160" r="68" fill="none" stroke="#152B21" strokeWidth="1" />

                    {/* Spokes + Outer 11 Specialized Nodes */}
                    {outer11Agents.map((agent, idx) => {
                      const angle = (idx / Math.max(1, outer11Agents.length)) * Math.PI * 2 - Math.PI / 2;
                      const x = 220 + Math.cos(angle) * 122;
                      const y = 160 + Math.sin(angle) * 118;
                      const isSelected = selectedAgentKey === agent.agent_key;
                      const isRunning = runningAgent === agent.agent_key || agent.last_status === 'running';
                      const isErr = agent.last_status === 'error';
                      const isPaused = agent.enabled !== 1;
                      const nodeColor = isErr
                        ? '#DC2626'
                        : isPaused
                          ? '#475569'
                          : isRunning
                            ? '#E2BC5B'
                            : '#22C55E';

                      return (
                        <g
                          key={agent.agent_key}
                          onClick={() => setSelectedAgentKey(agent.agent_key)}
                          className="cursor-pointer"
                        >
                          <line
                            x1="220"
                            y1="160"
                            x2={x}
                            y2={y}
                            stroke={isSelected ? '#E2BC5B' : isPaused ? '#1F2F28' : '#26533D'}
                            strokeWidth={isSelected ? 1.75 : 1}
                          />
                          {isRunning && (
                            <circle
                              cx={x}
                              cy={y}
                              r="17"
                              fill="none"
                              stroke="#E2BC5B"
                              strokeWidth="1.2"
                              className="animate-ping motion-reduce:animate-none"
                            />
                          )}
                          <circle
                            cx={x}
                            cy={y}
                            r={isSelected ? 15 : 12}
                            fill="#0D1914"
                            stroke={isSelected ? '#E2BC5B' : nodeColor}
                            strokeWidth={isSelected ? 2.2 : 1.5}
                          />
                          <text
                            x={x}
                            y={y + 3.5}
                            textAnchor="middle"
                            fontSize="9"
                            fontFamily="monospace"
                            fontWeight="700"
                            fill="#FAF8F3"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </text>
                        </g>
                      );
                    })}

                    {/* Central Hub: Executive Director AI */}
                    <g
                      onClick={() => setSelectedAgentKey('executive_director')}
                      className="cursor-pointer"
                    >
                      <circle
                        cx="220"
                        cy="160"
                        r="30"
                        fill="#0F2C1E"
                        stroke={selectedAgentKey === 'executive_director' ? '#E2BC5B' : '#C59B38'}
                        strokeWidth="2.2"
                      />
                      <text x="220" y="157" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700" fill="#E2BC5B">
                        EXEC
                      </text>
                      <text x="220" y="169" textAnchor="middle" fontSize="8" fontFamily="monospace" fill="#FAF8F3">
                        DIR AI
                      </text>
                    </g>
                  </svg>
                </div>

                {/* Selected Node Live Inspector */}
                <div className="lg:col-span-5 flex flex-col justify-between bg-[#0B1712] border border-[#1E3B2E] rounded-xl p-4 space-y-4">
                  {selectedAgent ? (
                    <>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#E2BC5B]">
                          <span>NODE INSPECTOR · {selectedAgent.agent_key}</span>
                          <span>{selectedAgent.last_status.toUpperCase()}</span>
                        </div>
                        <h2 className="text-lg font-bold text-[#FAF8F3]">
                          {isAm && selectedAgent.display_name_am
                            ? selectedAgent.display_name_am
                            : selectedAgent.display_name}
                        </h2>
                        <p className="text-xs text-[#B7CFC3] leading-relaxed">{selectedAgent.role_summary}</p>
                      </div>

                      <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#1A3127] text-center">
                        <div>
                          <p className="text-[10px] font-mono text-[#88A596]">RUNS</p>
                          <p className="text-sm font-mono font-bold tabular-nums">{selectedAgent.total_runs}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-mono text-[#88A596]">CACHE HITS</p>
                          <p className="text-sm font-mono font-bold tabular-nums">{selectedAgent.cache_hits}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-mono text-[#88A596]">ERRORS</p>
                          <p className="text-sm font-mono font-bold tabular-nums">{selectedAgent.error_count}</p>
                        </div>
                      </div>

                      <div className="text-xs text-[#D5E6DC] min-h-[48px]">
                        {selectedAgent.last_summary || 'Ready for next scheduled execution.'}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1A3127]">
                        <div className="inline-flex rounded-lg border border-[#264638] overflow-hidden">
                          {(['READ', 'PROPOSE', 'EXECUTE'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => handleUpdateAgent(selectedAgent.agent_key, { permissionMode: mode })}
                              className={`px-2 py-1 text-[11px] font-mono font-semibold ${
                                selectedAgent.permission_mode === mode
                                  ? 'bg-[#C59B38] text-[#070E0B]'
                                  : 'text-[#B7CFC3] hover:bg-[#13261E]'
                              }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={runningAgent === selectedAgent.agent_key}
                            onClick={() => handleRunAgent(selectedAgent.agent_key, false)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#C59B38] text-[#070E0B] hover:bg-[#D8AD47] disabled:opacity-50"
                          >
                            {runningAgent === selectedAgent.agent_key ? 'Running...' : 'Run Agent'}
                          </button>
                          <button
                            type="button"
                            disabled={runningAgent === selectedAgent.agent_key}
                            onClick={() => handleRunAgent(selectedAgent.agent_key, true)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#2C5241] text-[#FAF8F3] hover:bg-[#13261E]"
                          >
                            Fresh
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#9BB8A8]">
                      {executiveDirectorAgent ? executiveDirectorAgent.display_name : 'Select an agent node to inspect.'}
                    </p>
                  )}
                </div>
              </div>

              {/* Filter Bar for 12 Specialized Agents */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-semibold text-[#3C4640] dark:text-[#B7CFC3]">
                  12 Specialized Autonomous Agents ({filteredAgents.length} shown)
                </p>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EDE7DA] dark:bg-[#0D1713] border border-[#DDD4C2] dark:border-[#1E362B]">
                  {(['all', 'active', 'paused', 'error'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setAgentFilter(f)}
                      className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors capitalize ${
                        agentFilter === f
                          ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B]'
                          : 'text-[#4B554F] dark:text-[#9BB8A8]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              {/* 12 Agents Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredAgents.map((agent, index) => (
                  <div
                    key={agent.agent_key}
                    className={`bg-white dark:bg-[#0D1713] border rounded-2xl p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                      selectedAgentKey === agent.agent_key
                        ? 'border-[#C59B38]'
                        : 'border-[#E3DDD0] dark:border-[#1E362B]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-[11px] font-mono text-[#6B736E] dark:text-[#8EAB9C]">
                            {String(index + 1).padStart(2, '0')} · {agent.last_status.toUpperCase()} · {formatTs(agent.last_run_at)}
                          </p>
                          <h3 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3] mt-0.5">
                            {isAm && agent.display_name_am ? agent.display_name_am : agent.display_name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUpdateAgent(agent.agent_key, { enabled: agent.enabled !== 1 })}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                            agent.enabled
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                              : 'bg-zinc-100 text-zinc-700 border border-zinc-300 dark:bg-zinc-800 dark:text-zinc-300'
                          }`}
                        >
                          {agent.enabled ? 'Active' : 'Paused'}
                        </button>
                      </div>

                      <p className="text-xs text-[#5A635D] dark:text-[#98A69D] leading-relaxed">
                        {agent.role_summary}
                      </p>

                      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EFECE4] dark:border-[#172B22] text-center">
                        <div>
                          <p className="text-[10px] font-mono text-[#6B736E]">RUNS</p>
                          <p className="text-xs font-mono font-bold tabular-nums">{agent.total_runs}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-mono text-[#6B736E]">CACHE</p>
                          <p className="text-xs font-mono font-bold tabular-nums">{agent.cache_hits}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-mono text-[#6B736E]">ERR</p>
                          <p className="text-xs font-mono font-bold tabular-nums">{agent.error_count}</p>
                        </div>
                      </div>

                      {agent.last_summary && (
                        <p className="text-[11px] text-[#2E3832] dark:text-[#CBD5CE] pt-1.5 border-t border-[#EFECE4] dark:border-[#172B22] line-clamp-2">
                          {agent.last_summary}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EFECE4] dark:border-[#172B22]">
                      <div className="inline-flex items-center rounded-lg border border-[#D8D0C0] dark:border-[#244033] overflow-hidden">
                        {(['READ', 'PROPOSE', 'EXECUTE'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => handleUpdateAgent(agent.agent_key, { permissionMode: mode })}
                            className={`px-2 py-1 text-[10px] font-mono font-semibold transition-colors ${
                              agent.permission_mode === mode
                                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B]'
                                : 'text-[#5A635D] dark:text-[#98A69D] hover:bg-[#FAF8F3] dark:hover:bg-[#13261E]'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={runningAgent === agent.agent_key}
                          onClick={() => handleRunAgent(agent.agent_key, false)}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B] disabled:opacity-50 whitespace-nowrap"
                        >
                          {runningAgent === agent.agent_key ? 'Running...' : 'Run'}
                        </button>
                        <button
                          type="button"
                          disabled={runningAgent === agent.agent_key}
                          onClick={() => handleRunAgent(agent.agent_key, true)}
                          className="px-2 py-1 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#244033] whitespace-nowrap"
                        >
                          Fresh
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 2: 24/7 TASK QUEUE & EXECUTIVE DIRECTOR REPORTS */}
          {section === 'tasks-reports' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Enqueue Task + Durable Queue List */}
              <div className="lg:col-span-7 space-y-4">
                <form
                  onSubmit={(e) => handleEnqueueTask(e, false)}
                  className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3] flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#C59B38]" />
                      <span>Schedule 24/7 Autonomous Task</span>
                    </h2>
                    <button
                      type="button"
                      onClick={handleProcessQueueNow}
                      disabled={processingQueue}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B] disabled:opacity-50"
                    >
                      {processingQueue ? 'Processing...' : 'Run Pending Queue'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <select
                      value={newTaskAgent}
                      onChange={(e) => setNewTaskAgent(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                    >
                      {agents.map((a) => (
                        <option key={a.agent_key} value={a.agent_key}>
                          {a.display_name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Task title (e.g., Audit Amharic coffee SEO)"
                      className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                    />
                    <select
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value)}
                      className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                    >
                      <option value="1">Priority 1 (Urgent)</option>
                      <option value="3">Priority 3 (High)</option>
                      <option value="5">Priority 5 (Normal)</option>
                      <option value="8">Priority 8 (Low)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={enqueuingTask}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0F291E] text-[#FAF8F3] disabled:opacity-50"
                    >
                      Add to 24/7 Queue
                    </button>
                    <button
                      type="button"
                      disabled={enqueuingTask}
                      onClick={(e) => handleEnqueueTask(e as any, true)}
                      className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#D8D0C0] dark:border-[#244033]"
                    >
                      Queue & Run Now
                    </button>
                  </div>
                </form>

                <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-bold">Durable Queue ({tasks.length})</h3>
                  {tasks.length === 0 ? (
                    <p className="text-xs text-[#5A635D] py-6 text-center">
                      No queued tasks yet. Add a task above or click Run 12-Agent Cycle.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] max-h-[420px] overflow-y-auto text-xs">
                      {tasks.map((task) => (
                        <div key={task.task_uid} className="py-3 flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <p className="font-mono text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                              {task.status.toUpperCase()} · {task.agent_key} · P{task.priority} · {formatTs(task.scheduled_for)}
                            </p>
                            <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3]">{task.title}</p>
                            {task.result_summary && (
                              <p className="text-[#4B554F] dark:text-[#B7CFC3]">{task.result_summary}</p>
                            )}
                            {task.error_message && (
                              <p className="text-red-600 dark:text-red-300">{task.error_message}</p>
                            )}
                          </div>
                          {task.status === 'failed' && (
                            <button
                              type="button"
                              onClick={() => handleRetryTask(task.task_uid)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D8D0C0] dark:border-[#244033] text-xs font-semibold shrink-0"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Executive Director AI Daily Performance Reports */}
              <div className="lg:col-span-5 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 sm:p-5 space-y-4 h-fit">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                    Executive Director AI Daily Reports
                  </h2>
                  <span className="text-xs font-mono text-[#C59B38] tabular-nums">
                    {dailyReports.length} Reports
                  </span>
                </div>

                {dailyReports.length === 0 ? (
                  <p className="text-xs text-[#5A635D] py-6 text-center">
                    No cycle reports generated yet. Run the 12-Agent Cycle to generate today&apos;s verified performance snapshot.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] max-h-[540px] overflow-y-auto text-xs">
                    {dailyReports.map((rep) => {
                      let recs: string[] = [];
                      try {
                        recs = JSON.parse(rep.recommendations_json || '[]');
                      } catch {
                        recs = [];
                      }
                      return (
                        <div key={rep.report_uid} className="py-3 space-y-1.5">
                          <div className="flex items-center justify-between font-mono text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                            <span>{rep.report_date} · {rep.report_uid}</span>
                            <span className="tabular-nums font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                              {formatMoney(rep.verified_revenue_etb, currency, rates)}
                            </span>
                          </div>
                          <p className="text-[#121A15] dark:text-[#FAF8F3] leading-relaxed">
                            {isAm && rep.summary_am ? rep.summary_am : rep.summary_en}
                          </p>
                          <p className="text-[11px] font-mono text-[#5A635D] tabular-nums">
                            Tasks Completed: {rep.tasks_completed} · Failed: {rep.tasks_failed} · AI Cost: ${rep.ai_cost_usd}
                          </p>
                          {recs.length > 0 && (
                            <ul className="list-disc pl-4 text-[11px] text-[#4B554F] dark:text-[#B7CFC3] space-y-0.5">
                              {recs.map((r, i) => (
                                <li key={i}>{r}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 3: BUYER SOURCING & CUSTOMER SUPPORT AI */}
          {section === 'buyer-requests' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
                  <h2 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                    Create Consented Buyer Request
                  </h2>
                  <form onSubmit={handleSubmitBuyerRequest} className="space-y-3">
                    <input
                      type="text"
                      required
                      value={reqProductQuery}
                      onChange={(e) => setReqProductQuery(e.target.value)}
                      placeholder="Product needed (e.g., Solar Inverter, White Honey)"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={reqCity}
                        onChange={(e) => setReqCity(e.target.value)}
                        className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                      >
                        {ETHIOPIAN_CITIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={reqQty}
                        onChange={(e) => setReqQty(e.target.value)}
                        placeholder="Quantity"
                        className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={reqName}
                        onChange={(e) => setReqName(e.target.value)}
                        placeholder="Buyer name"
                        className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                      />
                      <input
                        type="text"
                        required
                        value={reqContact}
                        onChange={(e) => setReqContact(e.target.value)}
                        placeholder="Phone / Email"
                        className="px-2.5 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                      />
                    </div>
                    <label className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={reqConsent}
                        onChange={(e) => setReqConsent(e.target.checked)}
                      />
                      <span>Buyer explicitly consented to supplier quote matching</span>
                    </label>
                    <button
                      type="submit"
                      disabled={submittingReq}
                      className="w-full py-2 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B]"
                    >
                      {submittingReq ? 'Matching...' : 'Match Verified Suppliers'}
                    </button>
                  </form>
                </div>

                <CustomerSupportBox
                  isAm={isAm}
                  currency={currency}
                  rates={rates}
                  question={supportQuestion}
                  setQuestion={setSupportQuestion}
                  city={supportCity}
                  setCity={setSupportCity}
                  loading={supportLoading}
                  result={supportAnswer}
                  onSubmit={handleAskCustomerSupport}
                />
              </div>

              <div className="lg:col-span-7 space-y-3">
                {buyerRequests.length === 0 ? (
                  <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-8 text-center text-xs text-[#5A635D]">
                    No buyer sourcing requests recorded yet. Submit a buyer request to match verified suppliers.
                  </div>
                ) : (
                  buyerRequests.map((reqRow) => {
                    const draft = offerDraftByReq[reqRow.request_uid] || {
                      sellerName: '',
                      unitPriceEtb: '',
                      moq: '1',
                      deliveryDays: '3',
                      city: reqRow.city,
                    };
                    return (
                      <div
                        key={reqRow.request_uid}
                        className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                              {reqRow.product_query} ({reqRow.quantity} units)
                            </p>
                            <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                              {reqRow.buyer_name} · {reqRow.city} · {reqRow.request_uid} · Status: {reqRow.status}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                            {reqRow.offers?.length || 0} Offers
                          </span>
                        </div>

                        {Array.isArray(reqRow.offers) && reqRow.offers.length > 0 && (
                          <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl overflow-hidden">
                            {reqRow.offers.map((o) => (
                              <div
                                key={o.offer_uid}
                                className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#070E0B] flex items-center justify-between gap-2 text-xs"
                              >
                                <span>
                                  <strong>{o.seller_name}</strong> · {formatMoney(o.unit_price_etb, currency, rates)} · MOQ {o.moq} · {o.delivery_days}d · {o.status}
                                </span>
                                {o.status !== 'selected' && (
                                  <button
                                    type="button"
                                    onClick={() => handleSelectOffer(reqRow.request_uid, o.offer_uid)}
                                    className="px-2 py-1 rounded bg-[#0F291E] text-[#FAF8F3] text-[11px] font-semibold"
                                  >
                                    Select
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-[#EFECE4] dark:border-[#172B22]">
                          <input
                            type="text"
                            placeholder="Supplier name"
                            value={draft.sellerName}
                            onChange={(e) =>
                              setOfferDraftByReq((p) => ({
                                ...p,
                                [reqRow.request_uid]: { ...draft, sellerName: e.target.value },
                              }))
                            }
                            className="sm:col-span-2 px-2 py-1.5 text-xs rounded border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                          />
                          <input
                            type="number"
                            placeholder="ETB / unit"
                            value={draft.unitPriceEtb}
                            onChange={(e) =>
                              setOfferDraftByReq((p) => ({
                                ...p,
                                [reqRow.request_uid]: { ...draft, unitPriceEtb: e.target.value },
                              }))
                            }
                            className="px-2 py-1.5 text-xs rounded border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                          />
                          <input
                            type="number"
                            placeholder="MOQ"
                            value={draft.moq}
                            onChange={(e) =>
                              setOfferDraftByReq((p) => ({
                                ...p,
                                [reqRow.request_uid]: { ...draft, moq: e.target.value },
                              }))
                            }
                            className="px-2 py-1.5 text-xs rounded border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddManualOffer(reqRow.request_uid)}
                            className="px-2.5 py-1.5 rounded bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B] text-xs font-semibold"
                          >
                            Add Quote
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: HUMAN APPROVALS */}
          {section === 'approvals' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-3">
                {proposals.length === 0 ? (
                  <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-8 text-center text-xs text-[#5A635D]">
                    No pending or past agent proposals. Run any agent in PROPOSE mode to generate reviewable actions.
                  </div>
                ) : (
                  proposals.map((p) => (
                    <div
                      key={p.proposal_uid}
                      className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5A635D] dark:text-[#98A69D]">
                          <span className="font-bold uppercase text-[#0F291E] dark:text-[#E2BC5B]">{p.agent_key}</span>
                          <span>· {p.approval_type}</span>
                          <span>· {p.status.toUpperCase()}</span>
                        </div>
                        <p className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">{p.title}</p>
                        <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">{p.summary}</p>
                      </div>
                      {p.status === 'pending' && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleDecideProposal(p.proposal_uid, 'approve')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F291E] text-[#FAF8F3] hover:bg-[#173D2D]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecideProposal(p.proposal_uid, 'reject')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-300 text-red-700 dark:text-red-300"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-4 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3 h-fit">
                <div className="flex items-center gap-2 text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Mandatory Human Approval Locks</span>
                </div>
                <ul className="text-xs text-[#4D5550] dark:text-[#BCC7C0] space-y-2 list-disc pl-4">
                  <li>Financial transactions & payment receipt settlements</li>
                  <li>B2B supplier contracts & sponsorship agreements</li>
                  <li>Refunds & customer dispute payouts</li>
                  <li>Publishing third-party unverified stock or prices</li>
                  <li>Sending bulk/external seller invitations</li>
                </ul>
              </div>
            </div>
          )}

          {/* SECTION 5: REVENUE, FEES & COST CONTROL */}
          {section === 'revenue-costs' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3] flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-[#C59B38]" />
                    <span>10 Multi-Revenue Channels (FINDIT Revenue Intelligence)</span>
                  </h2>
                  <span className="text-xs font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                    Net: {formatMoney(metrics.actualNetRevenueEtb, currency, rates)}
                  </span>
                </div>

                {/* 9-Stage Revenue Pipeline Visualization */}
                <div className="bg-[#FAF8F3] dark:bg-[#070E0B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl p-3 space-y-1.5">
                  <p className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#C59B38]">
                    9-Stage Revenue Intelligence Pipeline
                  </p>
                  <div className="flex items-center gap-1 overflow-x-auto text-[10px] font-mono font-semibold py-1">
                    {[
                      'DISCOVER',
                      'VERIFY',
                      'EVALUATE',
                      'APPROVE',
                      'PUBLISH',
                      'ATTRACT',
                      'CONVERT',
                      'EARN',
                      'RECONCILE',
                    ].map((st, sIdx) => (
                      <span key={st} className="flex items-center gap-1 shrink-0">
                        <span className="px-1.5 py-0.5 rounded bg-[#EDE7DA] dark:bg-[#1E362B] text-[#121A15] dark:text-[#FAF8F3]">
                          {st}
                        </span>
                        {sIdx < 8 && <span className="text-[#8E9C94]">→</span>}
                      </span>
                    ))}
                  </div>
                  <p className="text-[10px] text-[#5A635D] dark:text-[#98A69D]">
                    Every opportunity is verified with cost, supplier reliability, commission, expected gross/net profit, and risk score.
                  </p>
                </div>

                <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] text-xs">
                  {[
                    ['1. Affiliate Commissions (Authorized Merchants)', overview.revenueStreams?.affiliateCommissionsEtb],
                    ['2. Verified Referral & Order Brokerage Commissions', overview.revenueStreams?.verifiedReferralAndOrderCommissionsEtb],
                    ['3. Seller Subscriptions', overview.revenueStreams?.sellerSubscriptionsEtb],
                    ['4. Sponsored Category Placements', overview.revenueStreams?.advertisingPackagesEtb],
                    ['5. Featured Product Listings', overview.revenueStreams?.featuredListingsEtb],
                    ['6. Qualified Buyer / B2B RFQ Leads', overview.revenueStreams?.qualifiedBusinessLeadsEtb],
                    ['7. Digital Products & Software Deliverables', overview.revenueStreams?.digitalProductCommissionsEtb],
                    ['8. Wholesale & Supplier Connections (BIM / Equipment)', overview.revenueStreams?.wholesaleConnectionsEtb],
                    ['9. Premium Seller Business Tools', overview.revenueStreams?.premiumSellerToolsEtb],
                    ['10. Verified Seller Inspection & Certification', overview.revenueStreams?.verifiedSellerServicesEtb],
                  ].map(([label, amount]) => (
                    <div key={String(label)} className="py-2 flex items-center justify-between">
                      <span className="font-medium text-[#2E3832] dark:text-[#CBD5CE] truncate pr-2">{label}</span>
                      <span className="font-mono font-bold tabular-nums shrink-0">{formatMoney(Number(amount || 0), currency, rates)}</span>
                    </div>
                  ))}
                  <div className="py-2.5 flex items-center justify-between text-amber-800 dark:text-amber-300">
                    <span>Pending Commissions / Unverified Receipts (Excluded from Net)</span>
                    <span className="font-mono font-bold tabular-nums">{formatMoney(metrics.pendingCommissionsEtb, currency, rates)}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EDE7DA] dark:border-[#1E362B] space-y-2">
                  <h3 className="text-xs font-bold text-[#5A635D]">
                    Transparent Fee Schedule (Shown Before Purchase)
                  </h3>
                  <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl overflow-hidden">
                    {feeSchedule.map((f) => (
                      <div key={f.fee_key} className="px-3 py-2 bg-[#FAF8F3] dark:bg-[#070E0B] text-xs flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">{f.label_en}</span>
                        <span className="font-mono tabular-nums text-[#0F291E] dark:text-[#E2BC5B] shrink-0">
                          {f.fee_type === 'percent' ? `${f.fee_value}%` : formatMoney(f.fee_value, currency, rates)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4 h-fit">
                <h2 className="text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
                  24/7 Scheduler, Cost Control & Cache Rules
                </h2>
                <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAF8F3] dark:bg-[#070E0B] p-3 rounded-xl border border-[#EDE7DA] dark:border-[#1E362B]">
                  <div>
                    <p className="text-[#5A635D]">AI Spend (30d)</p>
                    <p className="font-mono font-bold tabular-nums">${overview.operatingCosts.cost30dUsd}</p>
                  </div>
                  <div>
                    <p className="text-[#5A635D]">Remaining Today</p>
                    <p className="font-mono font-bold tabular-nums">${overview.operatingCosts.remainingDailyBudgetUsd}</p>
                  </div>
                  <div>
                    <p className="text-[#5A635D]">Cache Hits Saved</p>
                    <p className="font-mono font-bold tabular-nums">{overview.operatingCosts.totalCacheHits}</p>
                  </div>
                  <div>
                    <p className="text-[#5A635D]">Calls (Last 1h)</p>
                    <p className="font-mono font-bold tabular-nums">
                      {overview.operatingCosts.aiCallsLastHour} / {overview.operatingCosts.maxAiCallsPerHour}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveCostSettings} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">Daily AI Cap (USD)</label>
                      <input
                        type="number"
                        step="0.25"
                        min={0}
                        value={dailyBudgetInput}
                        onChange={(e) => setDailyBudgetInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Monthly Cap (USD)</label>
                      <input
                        type="number"
                        step="1"
                        min={0}
                        value={monthlyBudgetInput}
                        onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Cache TTL (min)</label>
                      <input
                        type="number"
                        min={15}
                        max={1440}
                        value={cacheTtlInput}
                        onChange={(e) => setCacheTtlInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Max AI Calls / Hr</label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={maxCallsInput}
                        onChange={(e) => setMaxCallsInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] font-mono"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block font-semibold mb-1">24/7 Cycle Interval (minutes)</label>
                      <input
                        type="number"
                        min={5}
                        max={1440}
                        value={schedulerIntervalInput}
                        onChange={(e) => setSchedulerIntervalInput(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B] font-mono"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferLocalRules}
                      onChange={(e) => setPreferLocalRules(e.target.checked)}
                    />
                    <span>Prioritize zero-cost SQL/rule matching before paid LLM calls</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="w-full py-2 rounded-lg font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B]"
                  >
                    {savingSettings ? 'Saving...' : 'Save Scheduler, Budget & Cache Rules'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* SECTION 6: SEO, CONTENT & MARKETING */}
          {section === 'seo-marketing' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Search className="w-4 h-4 text-[#C59B38]" />
                    <span>Popular Buyer Searches & Bilingual SEO Coverage</span>
                  </h2>
                  <span className="text-xs font-mono text-[#5A635D]">
                    {overview.seoHealth.withAmharicTitle}/{overview.seoHealth.approvedProducts} Amharic Titles
                  </span>
                </div>
                {metrics.popularSearches.length === 0 ? (
                  <p className="text-xs text-[#5A635D]">No search phrases recorded yet today.</p>
                ) : (
                  <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] text-xs">
                    {metrics.popularSearches.map((s: any) => (
                      <div key={s.phrase} className="py-2 flex items-center justify-between">
                        <span className="font-medium">{s.phrase}</span>
                        <span className="font-mono tabular-nums text-[#5A635D]">
                          {s.searches} searches · {s.activeMatchingListings} listings · {s.searchToClickPct}% click
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-[#C59B38]" />
                    <span>Channel Performance & Growth Studio</span>
                  </h2>
                  {onOpenGrowthCommand && (
                    <button
                      type="button"
                      onClick={onOpenGrowthCommand}
                      className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B] underline"
                    >
                      Open Outreach & Studio
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] text-xs">
                  {overview.marketingPerformance.trafficSources.map((src: any) => (
                    <div key={src.source} className="py-2 flex items-center justify-between">
                      <span>{src.source}</span>
                      <span className="font-mono tabular-nums">
                        {src.visitors} visitors · {src.conversions} sales ({src.conversionRatePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 7: AI ACTIVITY HISTORY & CREDENTIALS */}
          {section === 'logs-credentials' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[#C59B38]" />
                  <span>Connected Services & API Credentials</span>
                </h2>
                <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-xl overflow-hidden">
                  {overview.externalServices.map((svc: any) => (
                    <div key={svc.id} className="p-3 bg-[#FAF8F3] dark:bg-[#070E0B] space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{svc.name}</span>
                        <span
                          className={`font-mono font-bold ${
                            svc.connected ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {svc.connected ? 'Connected' : 'Not Connected'}
                        </span>
                      </div>
                      <p className="text-[#5A635D] dark:text-[#98A69D]">{svc.detail}</p>
                      <p className="text-[10px] font-mono text-[#6B736E]">Env: {svc.requiredEnv}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-7 bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#C59B38]" />
                  <span>AI Activity History & Error Log</span>
                </h2>
                <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] max-h-[460px] overflow-y-auto text-xs">
                  {(overview.logs || []).length === 0 ? (
                    <p className="py-6 text-center text-[#5A635D]">No AI Command events logged yet.</p>
                  ) : (
                    overview.logs.map((l: any) => (
                      <div key={l.log_uid} className="py-2.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold">{l.agent_key} · {l.permission_mode}</span>
                          <span
                            className={
                              l.status === 'error'
                                ? 'text-red-600 font-bold'
                                : l.cache_hit
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-[#5A635D]'
                            }
                          >
                            {l.cache_hit ? 'CACHED ($0)' : l.status.toUpperCase()} · {l.created_at}
                          </span>
                        </div>
                        <p className="font-semibold text-[#121A15] dark:text-[#FAF8F3]">{l.action}</p>
                        {l.details && <p className="text-[#5A635D] dark:text-[#98A69D]">{l.details}</p>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function HudStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'emerald' | 'gold' | 'amber' | 'crimson' | 'neutral';
}) {
  const valueTone =
    tone === 'emerald'
      ? 'text-[#7BE5AA]'
      : tone === 'gold'
        ? 'text-[#E2BC5B]'
        : tone === 'amber'
          ? 'text-[#F5C677]'
          : tone === 'crimson'
            ? 'text-[#F87171]'
            : 'text-[#FAF8F3]';

  return (
    <div className="bg-[#0B1712] border border-[#1E3B2E] rounded-xl p-3 space-y-0.5">
      <p className="text-[11px] font-medium text-[#8EAB9C] truncate">{label}</p>
      <p className={`text-sm font-mono font-bold tabular-nums truncate ${valueTone}`}>{value}</p>
      <p className="text-[10px] font-mono text-[#719081] truncate tabular-nums">{sub}</p>
    </div>
  );
}

function MetricCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-xl p-3.5 space-y-1">
      <p className="text-[11px] font-medium text-[#5A635D] dark:text-[#98A69D] truncate">{label}</p>
      <p className="text-lg sm:text-xl font-display font-bold text-[#121A15] dark:text-[#FAF8F3] tabular-nums truncate">
        {value}
      </p>
      <p className="text-[10px] text-[#6B736E] dark:text-[#8E9C94] truncate tabular-nums">{sub}</p>
    </div>
  );
}

function CustomerSupportBox({
  isAm,
  currency,
  rates,
  question,
  setQuestion,
  city,
  setCity,
  loading,
  result,
  onSubmit,
}: {
  isAm: boolean;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  question: string;
  setQuestion: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  loading: boolean;
  result: {
    answer: string;
    matchedProducts: Array<{
      id: number;
      title: string;
      title_am: string;
      price_etb: number;
      city: string;
      moq: number;
      wholesale_price_etb: number | null;
    }>;
  } | null;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="bg-white dark:bg-[#0D1713] border border-[#E3DDD0] dark:border-[#1E362B] rounded-2xl p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-[#121A15] dark:text-[#FAF8F3]">
        <Bot className="w-4 h-4 text-[#C59B38]" />
        <span>{isAm ? 'የደንበኞች ድጋፍ AI (እንግሊዝኛ እና አማርኛ)' : 'Customer Support AI (EN / AM Live Catalog Assist)'}</span>
      </div>
      <form onSubmit={onSubmit} className="space-y-2.5">
        <div className="flex gap-2">
          <input
            type="text"
            required
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              isAm
                ? 'ስለ ዋጋ፣ መላኪያ ወይም B2B ብዛት ይጠይቁ...'
                : 'Ask about verified stock, COD delivery, or B2B MOQ...'
            }
            className="flex-1 px-3 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
          />
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="px-2 py-2 text-xs rounded-lg border border-[#D8D0C0] dark:border-[#244033] bg-[#FAF8F3] dark:bg-[#070E0B]"
          >
            {ETHIOPIAN_CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#070E0B] disabled:opacity-50"
        >
          {loading ? (isAm ? 'በመመለስ ላይ...' : 'Checking catalog...') : isAm ? 'መልስ አግኝ' : 'Ask Support AI'}
        </button>
      </form>

      {result && (
        <div className="pt-2 border-t border-[#EDE7DA] dark:border-[#1E362B] space-y-2 text-xs">
          <p className="whitespace-pre-line text-[#2E3832] dark:text-[#D5E6DC] leading-relaxed">{result.answer}</p>
          {result.matchedProducts?.length > 0 && (
            <div className="divide-y divide-[#EDE7DA] dark:divide-[#1E362B] border border-[#EDE7DA] dark:border-[#1E362B] rounded-lg overflow-hidden">
              {result.matchedProducts.map((p) => (
                <div key={p.id} className="px-3 py-2 flex items-center justify-between gap-2 bg-[#FAF8F3] dark:bg-[#070E0B]">
                  <span className="font-semibold truncate">{isAm && p.title_am ? p.title_am : p.title}</span>
                  <span className="font-mono tabular-nums text-[#0F291E] dark:text-[#E2BC5B] shrink-0">
                    {formatMoney(p.price_etb, currency, rates)} · {p.city}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
