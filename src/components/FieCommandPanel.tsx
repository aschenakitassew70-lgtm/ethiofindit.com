import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileText,
  Globe,
  MessageSquare,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface FieOverviewData {
  autonomyLevels: Array<{ level: number; label: string; rule: string }>;
  messages: Array<{
    id: number;
    message_id: string;
    sender_agent: string;
    recipient_agent: string;
    message_type: string;
    correlation_id: string;
    payload: Record<string, unknown>;
    status: string;
    created_at: string;
  }>;
  findings: Array<{
    id: number;
    finding_id: string;
    source_type: string;
    source_url: string;
    source_title: string;
    city_focus: string;
    summary: string;
    opportunities: string[];
    confidence: number;
    fetched_at: string;
  }>;
  sellerLeads: Array<{
    id: number;
    lead_id: string;
    business_name: string;
    category_slug: string;
    city: string;
    public_contact: string;
    source_url: string;
    invitation_draft_en: string;
    invitation_draft_am: string;
    approval_status: 'pending_approval' | 'approved_sent' | 'rejected';
    created_at: string;
  }>;
  contentDrafts: Array<{
    id: number;
    content_id: string;
    content_type: string;
    title: string;
    title_am: string;
    slug: string;
    target_city: string;
    target_category: string;
    body_en: string;
    body_am: string;
    seo_keywords: string;
    approval_status: 'pending_approval' | 'approved_published' | 'rejected';
    published_at: string | null;
    created_at: string;
  }>;
  trustReviews: Array<{
    id: number;
    target_type: string;
    target_id: number;
    risk_score: number;
    reasons: string[];
    status: string;
    reviewer_notes: string;
    created_at: string;
  }>;
  counts: {
    pendingSellerLeads: number;
    pendingContentDrafts: number;
    publishedContent: number;
    pendingTrustReviews: number;
    messagesTotal: number;
  };
}

interface FieCommandPanelProps {
  authToken: string | null;
  onNotify: (msg: string) => void;
  onRefreshParent?: () => void;
}

const FIE_AGENT_CARDS: Array<{
  id: string;
  code: string;
  name: string;
  level: 1 | 2 | 3 | 4;
  summary: string;
}> = [
  { id: 'global_research', code: 'A', name: 'Global Research Agent', level: 1, summary: 'SSRF-safe + robots.txt web research & supply gap detection' },
  { id: 'marketplace_intel', code: 'B', name: 'Marketplace Intelligence', level: 2, summary: 'Duplicate scan, category-median price outliers & city gaps' },
  { id: 'seller_acquisition', code: 'C', name: 'Seller Acquisition Agent', level: 4, summary: 'Discovers prospects & drafts EN/AM invites (Level 4 hold)' },
  { id: 'buyer_intelligence', code: 'D', name: 'Buyer Intelligence Agent', level: 1, summary: 'Bilingual shopping match + Addis/regional courier logic' },
  { id: 'content_intelligence', code: 'E', name: 'Content Intelligence', level: 2, summary: 'Drafts EN/AM SEO guides & spotlights (Level 4 publish gate)' },
  { id: 'marketing_intelligence', code: 'F', name: 'Marketing Intelligence', level: 4, summary: 'Campaign analytics & ?item= social creatives (Level 4 hold)' },
  { id: 'trust_safety', code: 'G', name: 'Trust & Safety Agent', level: 3, summary: 'Reversible pending flags & >=70 risk escalations (no auto-ban)' },
  { id: 'business_development', code: 'H', name: 'Business Development', level: 3, summary: 'Arba Minch -> Ethiopia -> East Africa expansion blueprints' },
  { id: 'analytics_performance', code: 'I', name: 'Analytics & Performance', level: 1, summary: 'Honest order/conversion truth, AI spend & bottlenecks' },
];

const LEVEL_BADGE: Record<number, string> = {
  1: 'bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7]',
  2: 'bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300',
  3: 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300',
  4: 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300',
};

export function FieCommandPanel({ authToken, onNotify, onRefreshParent }: FieCommandPanelProps) {
  const [overview, setOverview] = useState<FieOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [publicUrl, setPublicUrl] = useState('');
  const [cityFocus, setCityFocus] = useState('Arba Minch');
  const [buyerQuery, setBuyerQuery] = useState('Toyota Hilux or Solar in Addis Ababa');
  const [runningCycle, setRunningCycle] = useState(false);
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [lastAgentOutput, setLastAgentOutput] = useState<{ agentId: string; data: unknown } | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  async function loadOverview() {
    if (!authToken) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await fetch('/api/admin/fie/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as FieOverviewData;
        setOverview(json);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load FIE overview');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, [authToken]);

  async function handleRunCycle() {
    if (!authToken) return;
    try {
      setRunningCycle(true);
      const res = await fetch('/api/admin/fie/run-cycle', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          publicUrl: publicUrl.trim() || undefined,
          cityFocus,
          geoFocus: cityFocus === 'Arba Minch' ? 'arba_minch' : 'ethiopia',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Coordinated FIE cycle failed');
      }
      setLastAgentOutput({ agentId: 'coordinated_cycle', data: json });
      onNotify(`Coordinated FIE Cycle (${json.correlationId}) completed across all 9 agents.`);
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cycle execution failed');
    } finally {
      setRunningCycle(false);
    }
  }

  async function handleRunSingleAgent(agentId: string) {
    if (!authToken) return;
    try {
      setRunningAgentId(agentId);
      const input: Record<string, unknown> = { cityFocus, city: cityFocus };
      if (agentId === 'global_research' && publicUrl.trim()) {
        input.url = publicUrl.trim();
      }
      if (agentId === 'buyer_intelligence') {
        input.query = buyerQuery;
        input.city = cityFocus;
      }
      const res = await fetch('/api/admin/fie/run-agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ agentId, input }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || `Agent ${agentId} failed`);
      }
      setLastAgentOutput({ agentId, data: json.result });
      onNotify(`FIE Agent "${agentId}" completed cleanly.`);
      await loadOverview();
      onRefreshParent?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Agent run failed');
    } finally {
      setRunningAgentId(null);
    }
  }

  async function handleLeadDecision(leadId: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    setActingId(leadId);
    try {
      const res = await fetch(`/api/admin/fie/seller-leads/${leadId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ decision, notes: `Admin ${decision}d via FIE Command` }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Decision failed');
      onNotify(`Seller outreach lead ${leadId} ${decision}d.`);
      loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Lead decision failed');
    } finally {
      setActingId(null);
    }
  }

  async function handleContentDecision(contentId: string, decision: 'approve' | 'reject') {
    if (!authToken) return;
    setActingId(contentId);
    try {
      const res = await fetch(`/api/admin/fie/content/${contentId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ decision }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Decision failed');
      onNotify(`Content draft ${contentId} ${decision === 'approve' ? 'published' : 'rejected'}.`);
      loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Content decision failed');
    } finally {
      setActingId(null);
    }
  }

  async function handleTrustDecision(id: number, decision: 'dismiss' | 'escalate' | 'resolve') {
    if (!authToken) return;
    setActingId(`trust-${id}`);
    try {
      const res = await fetch(`/api/admin/fie/trust-reviews/${id}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ decision, notes: `Admin marked ${decision}` }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Trust decision failed');
      onNotify(`Trust review #${id} marked ${decision}.`);
      loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Trust decision failed');
    } finally {
      setActingId(null);
    }
  }

  if (loading && !overview) {
    return (
      <div className="py-12 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
        Loading FINDIT INTELLIGENCE ENGINE (9-Agent FIE Command)...
      </div>
    );
  }

  const pendingLeads = (overview?.sellerLeads || []).filter((l) => l.approval_status === 'pending_approval');
  const pendingContent = (overview?.contentDrafts || []).filter((c) => c.approval_status === 'pending_approval');
  const openTrust = (overview?.trustReviews || []).filter((t) => t.status === 'pending' || t.status === 'escalated');

  return (
    <div className="space-y-6">
      {/* KPI & Coordinated Cycle Control Bar */}
      <div className="bg-[#121A15] text-white rounded-2xl p-5 border border-[#24322A] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#D8FF3E]" />
              <h2 className="font-display text-lg font-semibold">
                FINDIT INTELLIGENCE ENGINE (FIE) · 9-Agent Command
              </h2>
            </div>
            <p className="text-xs text-[#AEB8B1]">
              Centralized multi-agent orchestration with structured message bus, SSRF &amp; robots.txt guarded public research, and strict Level 4 human approval gates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#1E2A23] text-white border border-[#2E4036] hover:bg-[#27382E]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              type="button"
              disabled={runningCycle}
              onClick={handleRunCycle}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#D8FF3E] text-[#121A15] hover:brightness-95 disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningCycle ? 'Running All 9 Agents...' : 'Run Coordinated FIE Cycle'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-[11px] text-[#AEB8B1] mb-1">Optional Public Research URL (SSRF + robots.txt checked)</label>
            <input
              type="url"
              placeholder="https://example.com/product-page (leave blank for internal telemetry)"
              value={publicUrl}
              onChange={(e) => setPublicUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0D1310] border border-[#2E4036] text-white placeholder-[#6D7B72]"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#AEB8B1] mb-1">Ethiopian City Focus</label>
            <select
              value={cityFocus}
              onChange={(e) => setCityFocus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0D1310] border border-[#2E4036] text-white"
            >
              <option value="Arba Minch">Arba Minch (Phase 1 Hub)</option>
              <option value="Addis Ababa">Addis Ababa</option>
              <option value="Hawassa">Hawassa</option>
              <option value="Bahir Dar">Bahir Dar</option>
              <option value="Adama">Adama</option>
              <option value="Dire Dawa">Dire Dawa</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-[#AEB8B1] mb-1">Buyer Intelligence Test Query</label>
            <input
              type="text"
              value={buyerQuery}
              onChange={(e) => setBuyerQuery(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0D1310] border border-[#2E4036] text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1 text-xs">
          <div className="p-3 rounded-xl bg-[#19241E] border border-[#24322A]">
            <span className="text-[11px] text-[#AEB8B1]">Bus Messages</span>
            <p className="font-mono text-lg font-bold text-[#D8FF3E]">{overview?.counts.messagesTotal || 0}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#19241E] border border-[#24322A]">
            <span className="text-[11px] text-[#AEB8B1]">Research Findings</span>
            <p className="font-mono text-lg font-bold text-white">{overview?.findings.length || 0}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#19241E] border border-[#24322A]">
            <span className="text-[11px] text-[#AEB8B1]">Pending Seller Outreach</span>
            <p className="font-mono text-lg font-bold text-amber-400">{overview?.counts.pendingSellerLeads || 0}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#19241E] border border-[#24322A]">
            <span className="text-[11px] text-[#AEB8B1]">Pending SEO Content</span>
            <p className="font-mono text-lg font-bold text-sky-300">{overview?.counts.pendingContentDrafts || 0}</p>
          </div>
          <div className="p-3 rounded-xl bg-[#19241E] border border-[#24322A]">
            <span className="text-[11px] text-[#AEB8B1]">Published Guides</span>
            <p className="font-mono text-lg font-bold text-[#6EE7B7]">{overview?.counts.publishedContent || 0}</p>
          </div>
        </div>
      </div>

      {/* 4-Level Autonomy Policy Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {(overview?.autonomyLevels || []).map((lvl) => (
          <div
            key={lvl.level}
            className="p-3.5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1"
          >
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${LEVEL_BADGE[lvl.level]}`}>
              {lvl.label}
            </span>
            <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8] leading-snug">{lvl.rule}</p>
          </div>
        ))}
      </div>

      {/* 9-Agent Launchpad */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-[#0F291E] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              9 Specialized FIE Agents (A–I)
            </h3>
          </div>
          <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
            Click any agent to execute live against database &amp; safe connectors
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {FIE_AGENT_CARDS.map((ag) => (
            <div
              key={ag.id}
              className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-xs text-[#121A15] dark:text-white">
                    {ag.code}. {ag.name}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${LEVEL_BADGE[ag.level]}`}>
                    Level {ag.level}
                  </span>
                </div>
                <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8] leading-relaxed">{ag.summary}</p>
              </div>
              <button
                type="button"
                disabled={runningAgentId === ag.id}
                onClick={() => handleRunSingleAgent(ag.id)}
                className="inline-flex items-center justify-center gap-1.5 w-full py-1.5 rounded-lg text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] disabled:opacity-40"
              >
                <Play className="w-3 h-3" />
                <span>{runningAgentId === ag.id ? 'Executing...' : 'Run Agent'}</span>
              </button>
            </div>
          ))}
        </div>

        {lastAgentOutput && (
          <div className="p-3.5 bg-[#0D1310] text-[#D8FF3E] rounded-xl border border-[#24322A] space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span>Latest Output: {lastAgentOutput.agentId}</span>
              <button
                type="button"
                onClick={() => setLastAgentOutput(null)}
                className="text-[11px] text-[#AEB8B1] hover:text-white"
              >
                Clear
              </button>
            </div>
            <pre className="text-[11px] font-mono text-[#E4E6DF] overflow-x-auto max-h-56">
              {JSON.stringify(lastAgentOutput.data, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Level 4 Human Approval Queues: Seller Outreach & Content Publishing */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Seller Acquisition Outreach Queue */}
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
                Level 4 · Seller Outreach Approval ({pendingLeads.length} pending)
              </h3>
            </div>
          </div>

          {pendingLeads.length === 0 ? (
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
              No pending seller acquisition invitations. Run Seller Acquisition Agent or Coordinated FIE Cycle to stage leads.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {pendingLeads.map((lead) => (
                <div
                  key={lead.lead_id}
                  className="p-3.5 bg-[#FAFFE6] dark:bg-[#192620] border border-[#C59B38]/40 rounded-xl space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#121A15] dark:text-white">{lead.business_name}</span>
                    <span className="font-mono text-[10px] text-[#5C665F] dark:text-[#A3B1A8]">
                      {lead.city} · {lead.lead_id}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#2B372F] dark:text-[#D5DFD9]">{lead.invitation_draft_en}</p>
                  <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">{lead.invitation_draft_am}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={actingId === lead.lead_id}
                      onClick={() => handleLeadDecision(lead.lead_id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#275A39] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve Outreach
                    </button>
                    <button
                      type="button"
                      disabled={actingId === lead.lead_id}
                      onClick={() => handleLeadDecision(lead.lead_id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#DC2626] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Content Publishing Approval Queue */}
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
                Level 4 · Content Publishing Approval ({pendingContent.length} pending)
              </h3>
            </div>
          </div>

          {pendingContent.length === 0 ? (
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
              No unpublished SEO guides or spotlights awaiting approval.
            </p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {pendingContent.map((c) => (
                <div
                  key={c.content_id}
                  className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#121A15] dark:text-white">{c.title}</span>
                    <span className="font-mono text-[10px] text-[#5C665F] dark:text-[#A3B1A8]">
                      {c.target_city} · {c.content_id}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-[#275A39] dark:text-[#6EE7B7]">{c.title_am}</p>
                  <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8] line-clamp-3">{c.body_en}</p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={actingId === c.content_id}
                      onClick={() => handleContentDecision(c.content_id, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#275A39] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      disabled={actingId === c.content_id}
                      onClick={() => handleContentDecision(c.content_id, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-[#DC2626] text-white rounded-lg font-semibold disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Inter-Agent Message Bus & Global Research Findings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <MessageSquare className="w-4 h-4 text-[#275A39] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
              Inter-Agent Structured Message Bus ({overview?.messages.length || 0})
            </h3>
          </div>
          {(overview?.messages.length || 0) === 0 ? (
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">No inter-agent bus events logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 text-xs">
              {(overview?.messages || []).map((m) => (
                <div
                  key={m.message_id}
                  className="p-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
                    <span className="font-bold text-[#121A15] dark:text-[#D8FF3E]">
                      {m.sender_agent} → {m.recipient_agent}
                    </span>
                    <span className="text-[#5C665F] dark:text-[#98A69D]">{m.message_type}</span>
                  </div>
                  <p className="text-[11px] font-mono text-[#525D55] dark:text-[#A3B1A8] truncate">
                    {JSON.stringify(m.payload)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
            <Globe className="w-4 h-4 text-[#0F291E] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
              Global Research Findings ({overview?.findings.length || 0})
            </h3>
          </div>
          {(overview?.findings.length || 0) === 0 ? (
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">No research reports recorded yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1 text-xs">
              {(overview?.findings || []).map((f) => (
                <div
                  key={f.finding_id}
                  className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#121A15] dark:text-white">{f.source_title}</span>
                    <span className="font-mono text-[10px] text-[#275A39] dark:text-[#6EE7B7]">
                      {f.confidence}% conf.
                    </span>
                  </div>
                  <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">{f.summary}</p>
                  {f.source_url && (
                    <p className="text-[10px] font-mono text-sky-700 dark:text-sky-300 truncate">{f.source_url}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Trust & Safety Escalations Queue */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
              Level 3 · Trust &amp; Safety Reversible Flag Queue ({openTrust.length} open)
            </h3>
          </div>
          <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
            Zero auto-bans — human admin review required
          </span>
        </div>

        {openTrust.length === 0 ? (
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            No unresolved Trust &amp; Safety flags right now.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {openTrust.map((tr) => (
              <div
                key={tr.id}
                className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#121A15] dark:text-white uppercase">
                    {tr.target_type} #{tr.target_id}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                      tr.risk_score >= 70
                        ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    Risk {tr.risk_score}/100 · {tr.status}
                  </span>
                </div>
                <ul className="list-disc pl-4 text-[11px] text-[#525D55] dark:text-[#A3B1A8] space-y-0.5">
                  {tr.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={actingId === `trust-${tr.id}`}
                    onClick={() => handleTrustDecision(tr.id, 'resolve')}
                    className="px-2.5 py-1 bg-[#275A39] text-white rounded font-semibold disabled:opacity-50"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={actingId === `trust-${tr.id}`}
                    onClick={() => handleTrustDecision(tr.id, 'escalate')}
                    className="px-2.5 py-1 bg-amber-600 text-white rounded font-semibold disabled:opacity-50"
                  >
                    <AlertTriangle className="w-3 h-3 inline mr-1" />
                    Escalate
                  </button>
                  <button
                    type="button"
                    disabled={actingId === `trust-${tr.id}`}
                    onClick={() => handleTrustDecision(tr.id, 'dismiss')}
                    className="px-2.5 py-1 bg-gray-600 text-white rounded font-semibold disabled:opacity-50"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
