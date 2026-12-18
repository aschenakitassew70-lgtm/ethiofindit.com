import {
  Activity,
  AlertCircle,
  Bot,
  CheckCircle,
  CheckCircle2,
  Cpu,
  DollarSign,
  Lock,
  Play,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CurrencyCode, GatewayStatus, MarketplaceUser } from '../types/marketplace';
import { FieCommandPanel } from './FieCommandPanel';
import { IntelligenceCorePanel } from './IntelligenceCorePanel';
import { ArchitectureControlPanel } from './ArchitectureControlPanel';

interface AiControlCenterProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  gatewayStatus: GatewayStatus;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNotify: (msg: string) => void;
}

interface AiProviderInfo {
  id: string;
  name: string;
  enabled: boolean;
  isConfigured: boolean;
  models: string[];
}

interface AiUsageLog {
  id: number;
  provider_id: string;
  task_type: string;
  model_name?: string;
  latency_ms?: number;
  tokens_used: number;
  cost_usd: number;
  status: string;
  error_message: string;
  created_at: string;
}

interface AiControlState {
  providers: AiProviderInfo[];
  settings: Record<string, string>;
  usageSummary: {
    todaySpentUsd: number;
    monthSpentUsd: number;
    totalCalls: number;
    errorRate: number;
  };
  recentLogs: AiUsageLog[];
}

interface WorkforceAgent {
  id: string;
  name: string;
  role_description: string;
  system_instructions: string;
  permission_level: 1 | 2 | 3 | 4;
  deployment_status: 'deployed' | 'ready' | 'not_deployed';
  enabled: boolean;
  allowed_tools: string[];
  total_runs: number;
  failed_runs: number;
  last_run_at: string | null;
}

interface WorkforceTask {
  id: number;
  task_id: string;
  agent_id: string;
  task_type: string;
  task_title: string;
  input_data: unknown;
  status: 'QUEUED' | 'RUNNING' | 'AWAITING_APPROVAL' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  permission_level: 1 | 2 | 3 | 4;
  requires_approval: boolean;
  approver_notes: string;
  result_data: unknown;
  error_details: string;
  retry_count: number;
  created_at: string;
  completed_at: string | null;
}

interface WorkforceOverview {
  agents: WorkforceAgent[];
  tasks: WorkforceTask[];
  dailySummary: {
    date: string;
    registeredAgentsCount: number;
    activeAgentsCount: number;
    tasksTotal: number;
    tasksAwaitingApproval: number;
    tasksCompleted: number;
    tasksFailed: number;
    searchesToday: number;
    ordersToday: number;
    platformSafetyIndex: number;
  };
  externalIntegrations: Array<{
    id: string;
    name: string;
    status: 'CONNECTED' | 'NOT CONNECTED';
    detail: string;
  }>;
}

const PERMISSION_LABELS: Record<1 | 2 | 3 | 4, { label: string; style: string }> = {
  1: {
    label: 'Level 1 · Research & Analytics',
    style: 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]',
  },
  2: {
    label: 'Level 2 · Drafts & Recommendations',
    style: 'bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300',
  },
  3: {
    label: 'Level 3 · Reversible Internal Ops',
    style: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300',
  },
  4: {
    label: 'Level 4 · Human Approval Gate',
    style: 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300',
  },
};

export function AiControlCenter({
  user,
  authToken,
  onNotify,
}: AiControlCenterProps) {
  const [sectionTab, setSectionTab] = useState<'fie' | 'intelligence' | 'architecture' | 'workforce' | 'providers'>('fie');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AiControlState | null>(null);
  const [workforce, setWorkforce] = useState<WorkforceOverview | null>(null);
  const [dailyLimitInput, setDailyLimitInput] = useState('25.0');
  const [monthlyLimitInput, setMonthlyLimitInput] = useState('350.0');
  const [defaultProvider, setDefaultProvider] = useState('gemini');
  const [saving, setSaving] = useState(false);
  const [testingProvider, setTestingProvider] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; message: string; latencyMs?: number }>
  >({});

  // Task creation & execution state
  const [dispatchAgentId, setDispatchAgentId] = useState('global_research');
  const [dispatchTitle, setDispatchTitle] = useState('Daily Catalog Demand & Gap Analysis');
  const [dispatchPayload, setDispatchPayload] = useState('{}');
  const [dispatching, setDispatching] = useState(false);
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [actingTaskId, setActingTaskId] = useState<string | null>(null);

  async function loadAiStatus() {
    if (!authToken || user?.role !== 'admin') {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const headers = { Authorization: `Bearer ${authToken}` };
      const [ctrlRes, wfRes] = await Promise.all([
        fetch('/api/admin/ai-control', { headers }),
        fetch('/api/admin/ai-workforce/overview', { headers }),
      ]);
      if (ctrlRes.ok) {
        const json = (await ctrlRes.json()) as AiControlState;
        setData(json);
        if (json.settings?.daily_limit_usd) setDailyLimitInput(json.settings.daily_limit_usd);
        if (json.settings?.monthly_limit_usd) setMonthlyLimitInput(json.settings.monthly_limit_usd);
        if (json.settings?.default_provider) setDefaultProvider(json.settings.default_provider);
      }
      if (wfRes.ok) {
        const wfJson = (await wfRes.json()) as WorkforceOverview;
        setWorkforce(wfJson);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error loading AI control center');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAiStatus();
  }, [authToken, user?.role]);

  async function handleToggleProvider(providerId: string, currentEnabled: boolean) {
    if (!data) return;
    const toggles: Record<string, boolean> = {};
    for (const p of data.providers) {
      toggles[p.id] = p.id === providerId ? !currentEnabled : p.enabled;
    }
    await saveAiSettings({ providerToggles: toggles });
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    await saveAiSettings({
      daily_limit_usd: Number(dailyLimitInput),
      monthly_limit_usd: Number(monthlyLimitInput),
      default_provider: defaultProvider,
    });
  }

  async function saveAiSettings(patch: {
    daily_limit_usd?: number;
    monthly_limit_usd?: number;
    default_provider?: string;
    providerToggles?: Record<string, boolean>;
  }) {
    if (!authToken || user?.role !== 'admin') return;
    try {
      setSaving(true);
      const res = await fetch('/api/admin/ai-control', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || 'Failed to update AI control settings');
      }
      const updated = (await res.json()) as AiControlState;
      setData(updated);
      onNotify('AI Intelligence Engine settings updated successfully.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestProvider(providerId: string) {
    if (!authToken || user?.role !== 'admin') return;
    try {
      setTestingProvider(providerId);
      const res = await fetch('/api/admin/ai-control/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ providerId }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Connection test failed');
      }
      setTestResults((prev) => ({
        ...prev,
        [providerId]: { ok: Boolean(json.ok), message: json.message || '', latencyMs: json.latencyMs },
      }));
      onNotify(json.ok ? `${providerId.toUpperCase()} live test succeeded.` : `${providerId.toUpperCase()} test: ${json.message}`);
      loadAiStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection test failed';
      setTestResults((prev) => ({ ...prev, [providerId]: { ok: false, message: msg } }));
      onNotify(msg);
    } finally {
      setTestingProvider(null);
    }
  }

  async function handleToggleAgent(agent: WorkforceAgent) {
    if (!authToken) return;
    const res = await fetch(`/api/admin/ai-workforce/agents/${agent.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ enabled: !agent.enabled }),
    });
    if (res.ok) {
      onNotify(`${agent.name} ${!agent.enabled ? 'activated' : 'paused'}.`);
      loadAiStatus();
    } else {
      const d = await res.json();
      onNotify(d.error || 'Failed to update agent.');
    }
  }

  async function handleQuickRunAgent(agent: WorkforceAgent) {
    if (!authToken) return;
    setRunningAgentId(agent.id);
    try {
      const defaultInputs: Record<string, unknown> = {
        global_research: { cityFocus: 'Arba Minch' },
        marketplace_intel: { scanAll: true },
        seller_acquisition: { city: 'Arba Minch', categorySlug: 'solar-energy-power' },
        buyer_intelligence: { query: 'Toyota Hilux or Solar under 50000', city: 'Addis Ababa' },
        content_intelligence: { targetCity: 'Arba Minch', targetCategory: 'vehicles' },
        marketing_intelligence: {},
        trust_safety: { scanAll: true },
        business_development: { geoFocus: 'arba_minch' },
        analytics_performance: { report: 'daily_summary' },
      };
      const res = await fetch('/api/admin/ai-workforce/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          agentId: agent.id,
          taskType: 'on_demand_run',
          taskTitle: `On-Demand ${agent.name} Run`,
          inputData: defaultInputs[agent.id] || {},
          executeImmediately: true,
        }),
      });
      const dataJson = await res.json();
      if (!res.ok) {
        onNotify(dataJson.error || 'Agent run failed.');
        return;
      }
      onNotify(`${agent.name}: ${dataJson.task?.status || 'Executed'}`);
      loadAiStatus();
    } finally {
      setRunningAgentId(null);
    }
  }

  async function handleDispatchCustomTask(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    let parsedInput: Record<string, unknown> = {};
    try {
      parsedInput = dispatchPayload.trim() ? JSON.parse(dispatchPayload) : {};
    } catch {
      onNotify('Input payload must be valid JSON.');
      return;
    }
    setDispatching(true);
    try {
      const res = await fetch('/api/admin/ai-workforce/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          agentId: dispatchAgentId,
          taskType: 'manual_dispatch',
          taskTitle: dispatchTitle,
          inputData: parsedInput,
          executeImmediately: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Task dispatch failed.');
        return;
      }
      onNotify(`Task ${d.task?.task_id} -> ${d.task?.status}`);
      loadAiStatus();
    } finally {
      setDispatching(false);
    }
  }

  async function handleTaskAction(taskId: string, action: 'execute' | 'approve' | 'reject') {
    if (!authToken) return;
    setActingTaskId(taskId);
    try {
      const res = await fetch(`/api/admin/ai-workforce/tasks/${taskId}/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ notes: `Admin ${action} via AI Control Center` }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || `Task ${action} failed.`);
        return;
      }
      onNotify(`Task ${taskId} ${action}d (${d.task?.status}).`);
      loadAiStatus();
    } finally {
      setActingTaskId(null);
    }
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center">
        <div className="p-8 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl space-y-4">
          <Lock className="w-10 h-10 mx-auto text-[#5C665F] dark:text-[#A3B1A8]" />
          <h2 className="font-display text-xl font-semibold text-[#121A15] dark:text-white">Admin Access Required</h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            The AI Control Center is restricted to verified Marketplace Administrators. Please sign in with your admin credentials.
          </p>
        </div>
      </div>
    );
  }

  if (loading && !data && !workforce) {
    return (
      <div className="max-w-7xl mx-auto py-20 px-4 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
        Loading AI Workforce &amp; Intelligence Engine telemetry...
      </div>
    );
  }

  const dailyLimit = Number(data?.settings?.daily_limit_usd || 25);
  const monthlyLimit = Number(data?.settings?.monthly_limit_usd || 350);
  const todaySpent = data?.usageSummary?.todaySpentUsd || 0;
  const monthSpent = data?.usageSummary?.monthSpentUsd || 0;
  const awaitingTasks = (workforce?.tasks || []).filter((t) => t.status === 'AWAITING_APPROVAL');

  return (
    <section className="max-w-7xl mx-auto px-2 sm:px-4 py-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E6DF] dark:border-[#24322A] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#121A15] dark:text-[#D8FF3E]" />
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#121A15] dark:text-white">
              Controlled AI Workforce &amp; Intelligence Center
            </h1>
          </div>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
            9-Agent FINDIT INTELLIGENCE ENGINE (FIE) orchestration with 4-Level controlled autonomy, 2036 Intelligence Core, and honest telemetry.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex flex-wrap p-1 bg-[#EAECE3] dark:bg-[#141D18] rounded-lg border border-[#DCE0D5] dark:border-[#24322A] text-xs">
            <button
              type="button"
              onClick={() => setSectionTab('fie')}
              className={`px-3 py-1.5 rounded font-semibold ${
                sectionTab === 'fie'
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B1A8]'
              }`}
            >
              FIE Command (9 Agents)
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('intelligence')}
              className={`px-3 py-1.5 rounded font-semibold ${
                sectionTab === 'intelligence'
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B1A8]'
              }`}
            >
              2036 Intelligence Core
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('architecture')}
              className={`px-3 py-1.5 rounded font-semibold ${
                sectionTab === 'architecture'
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B1A8]'
              }`}
            >
              2036 Architecture &amp; Governance
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('workforce')}
              className={`px-3 py-1.5 rounded font-semibold ${
                sectionTab === 'workforce'
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B1A8]'
              }`}
            >
              9-Agent Task Queue ({awaitingTasks.length} pending)
            </button>
            <button
              type="button"
              onClick={() => setSectionTab('providers')}
              className={`px-3 py-1.5 rounded font-semibold ${
                sectionTab === 'providers'
                  ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs'
                  : 'text-[#525D55] dark:text-[#A3B1A8]'
              }`}
            >
              Model Adapters &amp; Spend
            </button>
          </div>
          <button
            type="button"
            onClick={loadAiStatus}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white dark:bg-[#141D18] text-[#121A15] dark:text-white border border-[#DCE0D5] dark:border-[#24322A] rounded-lg hover:bg-[#EFF1EA] dark:hover:bg-[#1E2A23]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {sectionTab === 'fie' && (
        <FieCommandPanel authToken={authToken} onNotify={onNotify} onRefreshParent={loadAiStatus} />
      )}

      {sectionTab === 'intelligence' && (
        <IntelligenceCorePanel authToken={authToken} onNotify={onNotify} onRefreshParent={loadAiStatus} />
      )}

      {sectionTab === 'architecture' && (
        <ArchitectureControlPanel authToken={authToken} onNotify={onNotify} onRefreshParent={loadAiStatus} />
      )}

      {sectionTab === 'workforce' && workforce && (
        <div className="space-y-6">
          {/* Daily Business Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-[#121A15] text-white rounded-xl p-4 border border-[#24322A]">
              <span className="text-[11px] text-[#AEB8B1]">Active AI Agents</span>
              <p className="font-mono text-2xl font-bold text-[#D8FF3E] mt-1">
                {workforce.dailySummary.activeAgentsCount} / {workforce.dailySummary.registeredAgentsCount}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Awaiting Founder Approval</span>
              <p className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {workforce.dailySummary.tasksAwaitingApproval}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Completed Tasks</span>
              <p className="font-mono text-2xl font-bold text-[#275A39] dark:text-[#6EE7B7] mt-1">
                {workforce.dailySummary.tasksCompleted}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Searches / Orders Today</span>
              <p className="font-mono text-2xl font-bold text-[#121A15] dark:text-white mt-1">
                {workforce.dailySummary.searchesToday} / {workforce.dailySummary.ordersToday}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4">
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Platform Safety Index</span>
              <p className="font-mono text-2xl font-bold text-[#121A15] dark:text-white mt-1">
                {workforce.dailySummary.platformSafetyIndex}%
              </p>
            </div>
          </div>

          {/* 8-Role AI Agent Registry */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-[#0F291E] dark:text-[#D8FF3E]" />
                <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                  9-Role FIE Workforce Registry
                </h2>
              </div>
              <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                Zero-spend rule: Level 4 external actions strictly require Admin approval
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {workforce.agents.map((agent) => {
                const perm = PERMISSION_LABELS[agent.permission_level] || PERMISSION_LABELS[1];
                return (
                  <div
                    key={agent.id}
                    className="p-4 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-[#121A15] dark:text-white">
                          {agent.name}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${perm.style}`}>
                          {perm.label}
                        </span>
                      </div>
                      <p className="text-xs text-[#525D55] dark:text-[#A3B1A8] leading-relaxed">
                        {agent.role_description}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#5C665F] dark:text-[#98A69D]">
                        <span>Status: {agent.deployment_status}</span>
                        <span>·</span>
                        <span>Runs: {agent.total_runs}</span>
                        <span>·</span>
                        <span>Failed: {agent.failed_runs}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E4E6DF] dark:border-[#24322A]">
                      <button
                        type="button"
                        onClick={() => handleToggleAgent(agent)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          agent.enabled
                            ? 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]'
                            : 'bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {agent.enabled ? 'Active (Click to Pause)' : 'Paused (Click to Enable)'}
                      </button>
                      <button
                        type="button"
                        disabled={!agent.enabled || runningAgentId === agent.id}
                        onClick={() => handleQuickRunAgent(agent)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] disabled:opacity-40"
                      >
                        <Play className="w-3 h-3" />
                        <span>{runningAgentId === agent.id ? 'Running...' : 'Run Now'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Approval Inbox & Manual Dispatch */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Founder &amp; Admin Approval Inbox ({awaitingTasks.length})
              </h2>
              {awaitingTasks.length === 0 ? (
                <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                  No Level 2 or Level 3 AI tasks waiting for approval right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {awaitingTasks.map((t) => (
                    <div
                      key={t.task_id}
                      className="p-3.5 bg-[#FAFFE6] dark:bg-[#192620] border border-[#C59B38]/40 rounded-xl text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#121A15] dark:text-white">
                          {t.task_title} ({t.agent_id})
                        </span>
                        <span className="font-mono text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                          Level {t.permission_level} · {t.task_id}
                        </span>
                      </div>
                      {t.result_data != null && (
                        <pre className="p-2.5 bg-white dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-[11px] font-mono overflow-x-auto max-h-40">
                          {JSON.stringify(t.result_data, null, 2)}
                        </pre>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actingTaskId === t.task_id}
                          onClick={() => handleTaskAction(t.task_id, 'approve')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#275A39] text-white rounded-lg font-semibold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Apply
                        </button>
                        <button
                          type="button"
                          disabled={actingTaskId === t.task_id}
                          onClick={() => handleTaskAction(t.task_id, 'reject')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#DC2626] text-white rounded-lg font-semibold disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Dispatch New Workforce Task
              </h2>
              <form onSubmit={handleDispatchCustomTask} className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">Agent Role</label>
                  <select
                    value={dispatchAgentId}
                    onChange={(e) => setDispatchAgentId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  >
                    {workforce.agents.map((ag) => (
                      <option key={ag.id} value={ag.id}>
                        {ag.name} (Level {ag.permission_level})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">Task Title *</label>
                  <input
                    required
                    value={dispatchTitle}
                    onChange={(e) => setDispatchTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">JSON Input Payload</label>
                  <textarea
                    rows={3}
                    value={dispatchPayload}
                    onChange={(e) => setDispatchPayload(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono text-[#121A15] dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={dispatching}
                  className="w-full py-2.5 font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg disabled:opacity-50"
                >
                  {dispatching ? 'Executing Task...' : 'Enqueue & Execute Task'}
                </button>
              </form>
            </div>
          </div>

          {/* Honest External Integrations Status */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              External Integrations Connection Status (Verified Truth)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {workforce.externalIntegrations.map((integ) => (
                <div
                  key={integ.id}
                  className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#121A15] dark:text-white">{integ.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        integ.status === 'CONNECTED'
                          ? 'bg-[#E8F5E9] text-[#275A39] dark:bg-emerald-950/60 dark:text-[#6EE7B7]'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                      }`}
                    >
                      {integ.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">{integ.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Task Queue & Execution History */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Workforce Task Queue &amp; Execution History ({workforce.tasks.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                    <th className="py-2.5 px-4 font-medium">Task ID</th>
                    <th className="py-2.5 px-4 font-medium">Agent</th>
                    <th className="py-2.5 px-4 font-medium">Title</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                  {workforce.tasks.map((t) => (
                    <tr key={t.task_id}>
                      <td className="py-2.5 px-4 font-mono text-[11px]">{t.task_id}</td>
                      <td className="py-2.5 px-4 uppercase font-semibold">{t.agent_id}</td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#121A15] dark:text-white">{t.task_title}</div>
                        {t.error_details && (
                          <div className="text-[11px] text-red-600 dark:text-red-400">{t.error_details}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] font-semibold">{t.status}</td>
                      <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                        {(t.status === 'QUEUED' || t.status === 'FAILED') && (
                          <button
                            type="button"
                            disabled={actingTaskId === t.task_id}
                            onClick={() => handleTaskAction(t.task_id, 'execute')}
                            className="px-2.5 py-1 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded font-semibold"
                          >
                            {t.status === 'FAILED' ? 'Retry' : 'Run'}
                          </button>
                        )}
                        {t.status === 'AWAITING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              disabled={actingTaskId === t.task_id}
                              onClick={() => handleTaskAction(t.task_id, 'approve')}
                              className="px-2 py-1 bg-[#275A39] text-white rounded font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={actingTaskId === t.task_id}
                              onClick={() => handleTaskAction(t.task_id, 'reject')}
                              className="px-2 py-1 bg-[#DC2626] text-white rounded font-semibold"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {sectionTab === 'providers' && (
        <div className="space-y-8">
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#121A15] text-white rounded-xl p-5 space-y-1 border border-[#24322A]">
              <div className="flex items-center justify-between text-xs text-[#AEB8B1]">
                <span>Today&apos;s AI Spend / Limit</span>
                <DollarSign className="w-4 h-4 text-[#D8FF3E]" />
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#D8FF3E]">
                ${todaySpent.toFixed(2)} <span className="text-xs text-[#AEB8B1]">/ ${dailyLimit}</span>
              </p>
              <div className="w-full bg-[#24322A] h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-[#D8FF3E] h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (todaySpent / dailyLimit) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <div className="flex items-center justify-between text-xs text-[#616B64] dark:text-[#98A69D]">
                <span>Monthly AI Spend / Limit</span>
                <Activity className="w-4 h-4 text-[#121A15] dark:text-white" />
              </div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-white">
                ${monthSpent.toFixed(2)} <span className="text-xs text-[#616B64]">/ ${monthlyLimit}</span>
              </p>
              <div className="w-full bg-[#E4E6DF] dark:bg-[#24322A] h-1.5 rounded-full overflow-hidden mt-2">
                <div
                  className="bg-[#121A15] dark:bg-[#D8FF3E] h-full rounded-full transition-all"
                  style={{ width: `${Math.min(100, (monthSpent / monthlyLimit) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#616B64] dark:text-[#98A69D]">Total AI Invocations</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-white">
                {data?.usageSummary?.totalCalls || 0}
              </p>
              <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] pt-1">Across Shopping, Sourcing &amp; Advisor</p>
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#616B64] dark:text-[#98A69D]">Model Error Rate</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-white">
                {data?.usageSummary?.errorRate || 0}%
              </p>
              <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] pt-1">Automatic fallback active</p>
            </div>
          </div>

          {/* Providers & Adapters */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                      Connected AI Providers &amp; Adapters
                    </h2>
                    <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                      Plug-and-play model adapter architecture with secure server-side credential management.
                    </p>
                  </div>
                  <Cpu className="w-5 h-5 text-[#5C665F] dark:text-[#A3B1A8]" />
                </div>

                <div className="space-y-3">
                  {data?.providers.map((prov) => (
                    <div
                      key={prov.id}
                      className="p-4 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#121A15] dark:text-white">{prov.name}</span>
                          {prov.isConfigured ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7] rounded">
                              <CheckCircle className="w-3 h-3" /> API Key Detected
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 rounded">
                              <AlertCircle className="w-3 h-3" /> Key Missing / Env Not Set
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                          Models: {prov.models.join(', ')}
                        </p>
                        {testResults[prov.id] && (
                          <p
                            className={`text-[11px] font-medium ${
                              testResults[prov.id].ok
                                ? 'text-[#275A39] dark:text-[#6EE7B7]'
                                : 'text-[#DC2626] dark:text-red-400'
                            }`}
                          >
                            {testResults[prov.id].ok ? 'Live OK' : 'Test Failed'}
                            {testResults[prov.id].latencyMs ? ` (${testResults[prov.id].latencyMs}ms)` : ''}:{' '}
                            {testResults[prov.id].message}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={testingProvider === prov.id}
                          onClick={() => handleTestProvider(prov.id)}
                          className="px-2.5 py-1.5 text-[11px] font-semibold bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white hover:bg-[#EFF1EA] dark:hover:bg-[#24322A] disabled:opacity-50"
                        >
                          {testingProvider === prov.id ? 'Testing...' : 'Test Live Connection'}
                        </button>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={prov.enabled}
                            onChange={() => handleToggleProvider(prov.id, prov.enabled)}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-[#DCE0D5] peer-focus:outline-none rounded-full peer dark:bg-[#24322A] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[#DCE0D5] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#275A39]" />
                        </label>
                        <span className="text-xs font-medium text-[#121A15] dark:text-white w-14">
                          {prov.enabled ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4 text-xs space-y-2 text-[#5C665F] dark:text-[#A3B1A8]">
                  <div className="flex items-center gap-2 font-semibold text-[#121A15] dark:text-white">
                    <Shield className="w-4 h-4 text-[#275A39] dark:text-[#6EE7B7]" />
                    <span>Security &amp; API Key Isolation</span>
                  </div>
                  <p>
                    All API keys (<code className="font-mono text-[11px]">GEMINI_API_KEY</code>, <code className="font-mono text-[11px]">OPENAI_API_KEY</code>, <code className="font-mono text-[11px]">ANTHROPIC_API_KEY</code>) are stored securely on the server environment. Keys are never exposed in frontend code, browser local storage, or public database documents.
                  </p>
                </div>
              </div>
            </div>

            {/* Spend Limits & Orchestration Settings */}
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-4">
                  <Settings className="w-5 h-5 text-[#5C665F] dark:text-[#A3B1A8]" />
                  <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                    Spending &amp; Orchestration
                  </h2>
                </div>

                <form onSubmit={handleSaveSettings} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#121A15] dark:text-white">Default Primary AI Provider</label>
                    <select
                      value={defaultProvider}
                      onChange={(e) => setDefaultProvider(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                    >
                      <option value="gemini">Google Gemini (Recommended)</option>
                      <option value="openai">OpenAI GPT-4o</option>
                      <option value="anthropic">Anthropic Claude</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#121A15] dark:text-white">Daily Spending Limit (USD)</label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={dailyLimitInput}
                      onChange={(e) => setDailyLimitInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[#121A15] dark:text-white">Monthly Spending Limit (USD)</label>
                    <input
                      type="number"
                      step="10"
                      min="5"
                      value={monthlyLimitInput}
                      onChange={(e) => setMonthlyLimitInput(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full py-2.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:brightness-95 disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save AI Control Settings'}
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Recent AI Telemetry & Usage Logs */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Recent AI Telemetry &amp; Invocation Logs
              </h2>
            </div>
            {data?.recentLogs.length === 0 ? (
              <p className="p-6 text-xs text-[#5C665F] dark:text-[#A3B1A8]">No AI telemetry logs recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                      <th className="py-2.5 px-4 font-medium">Task Type</th>
                      <th className="py-2.5 px-4 font-medium">Provider / Model</th>
                      <th className="py-2.5 px-4 font-medium text-right">Latency</th>
                      <th className="py-2.5 px-4 font-medium text-right">Tokens</th>
                      <th className="py-2.5 px-4 font-medium text-right">Cost (USD)</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                    {data?.recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-3 px-4 font-semibold text-[#121A15] dark:text-white uppercase">{log.task_type}</td>
                        <td className="py-3 px-4 text-[#5C665F] dark:text-[#A3B1A8]">
                          {log.provider_id}
                          {log.model_name ? ` (${log.model_name})` : ''}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#5C665F] dark:text-[#A3B1A8]">
                          {log.latency_ms ? `${log.latency_ms}ms` : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{log.tokens_used}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">${log.cost_usd.toFixed(4)}</td>
                        <td className="py-3 px-4">
                          {log.status === 'success' ? (
                            <span className="px-2 py-0.5 bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7] rounded text-[10px] font-semibold">
                              Success
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 rounded text-[10px] font-semibold" title={log.error_message}>
                              Error
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                          {log.created_at}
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
    </section>
  );
}
