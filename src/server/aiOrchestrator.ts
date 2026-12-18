import crypto from 'node:crypto';
import { db } from './db.ts';
import { runOrchestratedAi } from './aiEngine.ts';
import {
  decideFieContentDraft,
  decideFieSellerLead,
  dispatchFieAgentById,
  type FieAgentId,
} from './finditIntelligenceEngine.ts';

// ============================================================================
// TYPES & 4-LEVEL CONTROLLED AUTONOMY PERMISSIONS
// ============================================================================

export type AgentId = FieAgentId | 'research' | 'product' | 'seller_training' | 'sales_support' | 'marketing' | 'operations' | 'finance_analytics';

export type TaskStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'AWAITING_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type PermissionLevel = 1 | 2 | 3 | 4;
// Level 1: Research and analyze independently (auto-completes)
// Level 2: Generate recommendations and internal drafts (auto-completes into safe internal draft storage)
// Level 3: Execute reversible internal operations (auto-completes with audit log, e.g. pending safety flags / internal snapshots)
// Level 4: Request human approval for external comms, publication, financial actions, and sensitive changes (AWAITING_APPROVAL)

const LEGACY_TO_FIE_AGENT: Record<string, FieAgentId> = {
  research: 'global_research',
  product: 'marketplace_intel',
  seller_training: 'seller_acquisition',
  sales_support: 'buyer_intelligence',
  marketing: 'marketing_intelligence',
  trust_safety: 'trust_safety',
  operations: 'business_development',
  finance_analytics: 'analytics_performance',
  global_research: 'global_research',
  marketplace_intel: 'marketplace_intel',
  seller_acquisition: 'seller_acquisition',
  buyer_intelligence: 'buyer_intelligence',
  content_intelligence: 'content_intelligence',
  marketing_intelligence: 'marketing_intelligence',
  business_development: 'business_development',
  analytics_performance: 'analytics_performance',
};

export function normalizeAgentId(agentId: string): FieAgentId {
  return LEGACY_TO_FIE_AGENT[agentId] || 'global_research';
}

export interface RegisteredAgent {
  id: FieAgentId;
  name: string;
  role_description: string;
  system_instructions: string;
  permission_level: PermissionLevel;
  deployment_status: 'deployed' | 'ready' | 'not_deployed';
  enabled: boolean;
  allowed_tools: string[];
  execution_limits: {
    max_daily_runs: number;
    max_tokens_per_run: number;
  };
  total_runs: number;
  failed_runs: number;
  last_run_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrchestratorTask {
  id: number;
  task_id: string;
  agent_id: AgentId;
  task_type: string;
  task_title: string;
  input_data: any;
  status: TaskStatus;
  permission_level: PermissionLevel;
  requires_approval: boolean;
  approver_id: number | null;
  approver_notes: string;
  approved_at: string | null;
  result_data: any;
  error_details: string;
  retry_count: number;
  cost_usd: number;
  idempotency_key: string;
  created_at: string;
  executed_at: string | null;
  completed_at: string | null;
}

// ============================================================================
// 9-AGENT FIE REGISTRY DEFINITION & SEEDING
// ============================================================================

const DEFAULT_AGENTS: Array<{
  id: FieAgentId;
  name: string;
  role_description: string;
  system_instructions: string;
  permission_level: PermissionLevel;
  deployment_status: 'deployed' | 'ready' | 'not_deployed';
  allowed_tools: string[];
  execution_limits: { max_daily_runs: number; max_tokens_per_run: number };
}> = [
  {
    id: 'global_research',
    name: 'A. Global Research Agent',
    role_description: 'Researches robots-checked public websites, Ethiopian market gaps, search trends, and buyer alerts; records timestamped source-cited intelligence.',
    system_instructions: 'You are FIE Global Research Agent. Enforce SSRF validation and robots.txt rules. Cite real public URLs or internal telemetry honestly.',
    permission_level: 1,
    deployment_status: 'deployed',
    allowed_tools: ['ssrf_safe_web_fetch', 'robots_txt_checker', 'supply_gap_analyzer', 'fie_research_persist'],
    execution_limits: { max_daily_runs: 100, max_tokens_per_run: 4000 },
  },
  {
    id: 'marketplace_intel',
    name: 'B. Marketplace Intelligence Agent',
    role_description: 'Scans live listings for near-duplicates, category-median price outliers, empty categories, underserved Ethiopian cities, and bilingual completeness.',
    system_instructions: 'You are FIE Marketplace Intelligence Agent. Detect anomalies accurately (never flag intentional 0 ETB Call-for-Price items) and prepare internal recommendations.',
    permission_level: 2,
    deployment_status: 'deployed',
    allowed_tools: ['catalog_median_auditor', 'duplicate_similarity_scanner', 'ethiopia_city_coverage', 'bilingual_completeness_check'],
    execution_limits: { max_daily_runs: 150, max_tokens_per_run: 3500 },
  },
  {
    id: 'seller_acquisition',
    name: 'C. Seller Acquisition Agent',
    role_description: 'Discovers Ethiopian business prospects and prepares localized EN/AM onboarding invitations (0 ETB setup, 8% commission). Strictly holds outreach for Level 4 human approval.',
    system_instructions: 'You are FIE Seller Acquisition Agent. Draft respectful bilingual invitations and never send external communications without Admin approval.',
    permission_level: 4,
    deployment_status: 'deployed',
    allowed_tools: ['prospect_discovery', 'bilingual_invitation_drafter', 'lead_pipeline_tracker'],
    execution_limits: { max_daily_runs: 80, max_tokens_per_run: 3000 },
  },
  {
    id: 'buyer_intelligence',
    name: 'D. Buyer Intelligence Agent',
    role_description: 'Handles EN/AM natural-language shopping queries, price & wholesale MOQ comparisons, Ethiopian city courier vs bus cargo logistics, and close alternatives.',
    system_instructions: 'You are FIE Buyer Intelligence Agent. Quote live database prices, Addis 150 ETB (2-4h) vs regional bus cargo (24-48h), and routing desk 0900094852.',
    permission_level: 1,
    deployment_status: 'deployed',
    allowed_tools: ['bilingual_catalog_search', 'delivery_logistics_estimator', 'alternative_recommender', 'order_lookup'],
    execution_limits: { max_daily_runs: 300, max_tokens_per_run: 2500 },
  },
  {
    id: 'content_intelligence',
    name: 'E. Content Intelligence Agent',
    role_description: 'Drafts original bilingual EN/AM SEO buyer guides, business spotlights, and category descriptions into private drafts; publishing requires Level 4 Admin approval.',
    system_instructions: 'You are FIE Content Intelligence Agent. Produce accurate Ethiopian commerce content in English and Amharic. Publishing is strictly gated by Level 4 approval.',
    permission_level: 2,
    deployment_status: 'deployed',
    allowed_tools: ['seo_topic_planner', 'bilingual_guide_generator', 'content_draft_store'],
    execution_limits: { max_daily_runs: 80, max_tokens_per_run: 4000 },
  },
  {
    id: 'marketing_intelligence',
    name: 'F. Marketing Intelligence Agent',
    role_description: 'Analyzes buyer alert & listing engagement, drafts EN/AM Telegram/Facebook/WhatsApp creatives with ?item= deep links & 0900094852. Level 4 approval required to broadcast.',
    system_instructions: 'You are FIE Marketing Intelligence Agent. Never broadcast external posts automatically; submit creatives for Level 4 human approval.',
    permission_level: 4,
    deployment_status: 'deployed',
    allowed_tools: ['buyer_alert_analyzer', 'telegram_facebook_creative', 'seo_link_builder'],
    execution_limits: { max_daily_runs: 60, max_tokens_per_run: 3000 },
  },
  {
    id: 'trust_safety',
    name: 'G. Trust and Safety Agent',
    role_description: 'Audits listings, seller profiles, impersonation signals, and open disputes; logs reversible pending flags (Level 3) and escalates high-risk >=70 cases to human admins.',
    system_instructions: 'You are FIE Trust and Safety Sentinel. Log reversible pending flags only; never permanently ban users or delete accounts without human review.',
    permission_level: 3,
    deployment_status: 'deployed',
    allowed_tools: ['price_anomaly_auditor', 'dispute_queue_scanner', 'reversible_trust_flag_writer', 'high_risk_escalator'],
    execution_limits: { max_daily_runs: 100, max_tokens_per_run: 3000 },
  },
  {
    id: 'business_development',
    name: 'H. Business Development Agent',
    role_description: 'Coordinates the 2036 Intelligence Core loop across Arba Minch -> Ethiopia -> East Africa -> Global, evaluating revenue models, partnerships, and expansion blueprints.',
    system_instructions: 'You are FIE Business Development Strategist. Base expansion blueprints on real marketplace snapshots and verified financial baselines.',
    permission_level: 3,
    deployment_status: 'deployed',
    allowed_tools: ['intelligence_core_loop', 'geo_expansion_planner', 'revenue_model_evaluator'],
    execution_limits: { max_daily_runs: 50, max_tokens_per_run: 4000 },
  },
  {
    id: 'analytics_performance',
    name: 'I. Analytics and Performance Agent',
    role_description: 'Monitors live orders, user_events conversion truth (never fabricated), AI USD spend telemetry, and failed task / payout operational bottlenecks.',
    system_instructions: 'You are FIE Analytics & Performance Agent. Report strictly measured database counts and zero values honestly.',
    permission_level: 1,
    deployment_status: 'deployed',
    allowed_tools: ['conversion_truth_auditor', 'ai_spend_monitor', 'payout_bottleneck_checker'],
    execution_limits: { max_daily_runs: 150, max_tokens_per_run: 2500 },
  },
];

export function seedAgentRegistry(): void {
  const insertStmt = db.prepare(`
    INSERT INTO ai_agent_registry (
      id, name, role_description, system_instructions, permission_level,
      deployment_status, enabled, allowed_tools_json, execution_limits_json
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      role_description = excluded.role_description,
      system_instructions = excluded.system_instructions,
      permission_level = excluded.permission_level,
      deployment_status = excluded.deployment_status,
      allowed_tools_json = excluded.allowed_tools_json,
      execution_limits_json = excluded.execution_limits_json
  `);

  for (const agent of DEFAULT_AGENTS) {
    insertStmt.run(
      agent.id,
      agent.name,
      agent.role_description,
      agent.system_instructions,
      agent.permission_level,
      agent.deployment_status,
      JSON.stringify(agent.allowed_tools),
      JSON.stringify(agent.execution_limits)
    );
  }

  // Migrate legacy registry rows & remove stale disconnected taskEngine artifacts
  const canonicalIds = DEFAULT_AGENTS.map((a) => `'${a.id}'`).join(', ');
  db.exec(`
    DELETE FROM ai_agent_registry WHERE id NOT IN (${canonicalIds});
    DELETE FROM ai_agent_tasks
      WHERE status IN ('queued', 'failed')
        AND agent_type IN (
          'market_research', 'product_sourcing', 'seller_assist',
          'shopping_concierge', 'customer_support', 'growth_marketing', 'admin_assistant'
        );
  `);
}

export function getRegisteredAgents(): RegisteredAgent[] {
  seedAgentRegistry();
  const rows = db.prepare('SELECT * FROM ai_agent_registry ORDER BY permission_level ASC, id ASC').all() as any[];
  return rows.map((r) => {
    let allowedTools: string[] = [];
    let limits = { max_daily_runs: 100, max_tokens_per_run: 4000 };
    try {
      allowedTools = JSON.parse(r.allowed_tools_json || '[]');
    } catch {
      allowedTools = [];
    }
    try {
      limits = JSON.parse(r.execution_limits_json || '{}');
    } catch {
      // default
    }

    return {
      id: r.id as FieAgentId,
      name: r.name,
      role_description: r.role_description,
      system_instructions: r.system_instructions,
      permission_level: Number(r.permission_level) as PermissionLevel,
      deployment_status: r.deployment_status,
      enabled: Boolean(r.enabled),
      allowed_tools: allowedTools,
      execution_limits: limits,
      total_runs: Number(r.total_runs || 0),
      failed_runs: Number(r.failed_runs || 0),
      last_run_at: r.last_run_at,
      created_at: r.created_at,
      updated_at: r.updated_at,
    };
  });
}

export function updateAgentConfig(
  agentId: AgentId,
  patch: {
    enabled?: boolean;
    deployment_status?: 'deployed' | 'ready' | 'not_deployed';
    system_instructions?: string;
  }
): RegisteredAgent {
  const canonicalId = normalizeAgentId(agentId);
  const agent = getRegisteredAgents().find((a) => a.id === canonicalId);
  if (!agent) throw new Error(`Agent "${agentId}" not found in registry.`);

  if (patch.enabled !== undefined) {
    db.prepare("UPDATE ai_agent_registry SET enabled = ?, updated_at = datetime('now') WHERE id = ?").run(
      patch.enabled ? 1 : 0,
      canonicalId
    );
  }
  if (patch.deployment_status !== undefined) {
    db.prepare("UPDATE ai_agent_registry SET deployment_status = ?, updated_at = datetime('now') WHERE id = ?").run(
      patch.deployment_status,
      canonicalId
    );
  }
  if (patch.system_instructions !== undefined) {
    db.prepare("UPDATE ai_agent_registry SET system_instructions = ?, updated_at = datetime('now') WHERE id = ?").run(
      patch.system_instructions,
      canonicalId
    );
  }

  return getRegisteredAgents().find((a) => a.id === canonicalId)!;
}

// ============================================================================
// TASK QUEUE & PERSISTENCE
// ============================================================================

export function generateTaskId(agentId: string): string {
  const rand = crypto.randomBytes(3).toString('hex');
  return `task_${agentId.slice(0, 4)}_${Date.now().toString().slice(-6)}_${rand}`;
}

export function enqueueOrchestratorTask(params: {
  agentId: AgentId;
  taskType: string;
  taskTitle: string;
  inputData: any;
  idempotencyKey?: string;
}): OrchestratorTask {
  const canonicalId = normalizeAgentId(params.agentId);
  const agents = getRegisteredAgents();
  const agent = agents.find((a) => a.id === canonicalId);
  if (!agent) {
    throw new Error(`Invalid agent ID: ${params.agentId}`);
  }

  // Idempotency check: if an identical task was recently created, return it
  if (params.idempotencyKey) {
    const existing = db
      .prepare(
        `SELECT * FROM ai_agent_tasks
         WHERE idempotency_key = ? AND status IN ('QUEUED', 'RUNNING', 'AWAITING_APPROVAL')
         ORDER BY id DESC LIMIT 1`
      )
      .get(params.idempotencyKey) as any;

    if (existing) {
      return formatTaskRow(existing);
    }
  }

  const taskId = generateTaskId(canonicalId);
  const requiresApproval =
    agent.permission_level >= 4 ||
    params.taskType === 'intelligence_blueprint_review' ||
    params.taskType === 'product_draft';

  const stmt = db.prepare(`
    INSERT INTO ai_agent_tasks (
      task_id, agent_id, agent_type, task_type, task_title, input_data,
      status, permission_level, requires_approval, idempotency_key
    ) VALUES (?, ?, ?, ?, ?, ?, 'QUEUED', ?, ?, ?)
  `);

  const info = stmt.run(
    taskId,
    canonicalId,
    canonicalId,
    params.taskType,
    params.taskTitle,
    JSON.stringify(params.inputData || {}),
    agent.permission_level,
    requiresApproval ? 1 : 0,
    params.idempotencyKey || ''
  );

  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE id = ?').get(info.lastInsertRowid) as any;
  return formatTaskRow(row);
}

function formatTaskRow(r: any): OrchestratorTask {
  let input: any = {};
  let result: any = null;
  try {
    input = JSON.parse(r.input_data || '{}');
  } catch {
    input = r.input_data;
  }
  try {
    result = r.result_data ? JSON.parse(r.result_data) : null;
  } catch {
    result = r.result_data;
  }

  return {
    id: r.id,
    task_id: r.task_id,
    agent_id: (r.agent_id || r.agent_type) as AgentId,
    task_type: r.task_type || 'general',
    task_title: r.task_title,
    input_data: input,
    status: r.status as TaskStatus,
    permission_level: Number(r.permission_level || 1) as PermissionLevel,
    requires_approval: Boolean(r.requires_approval),
    approver_id: r.approver_id ? Number(r.approver_id) : null,
    approver_notes: r.approver_notes || '',
    approved_at: r.approved_at || null,
    result_data: result,
    error_details: r.error_details || '',
    retry_count: Number(r.retry_count || 0),
    cost_usd: Number(r.cost_usd || 0),
    idempotency_key: r.idempotency_key || '',
    created_at: r.created_at,
    executed_at: r.executed_at,
    completed_at: r.completed_at,
  };
}

export function getOrchestratorTasks(filter?: {
  agentId?: string;
  status?: string;
  limit?: number;
}): OrchestratorTask[] {
  let query = 'SELECT * FROM ai_agent_tasks';
  const conditions: string[] = [];
  const params: any[] = [];

  if (filter?.agentId && filter.agentId !== 'all') {
    conditions.push('(agent_id = ? OR agent_type = ?)');
    params.push(filter.agentId, filter.agentId);
  }

  if (filter?.status && filter.status !== 'all') {
    conditions.push('status = ?');
    params.push(filter.status);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY id DESC LIMIT ?';
  params.push(filter?.limit || 50);

  const rows = db.prepare(query).all(...params) as any[];
  return rows.map(formatTaskRow);
}

// ============================================================================
// AGENT EXECUTION HANDLERS
// ============================================================================

export async function executeOrchestratorTask(taskId: string): Promise<OrchestratorTask> {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) throw new Error(`Task ${taskId} not found.`);

  const rawAgentId = String(row.agent_id || row.agent_type || 'global_research');
  const canonicalId = normalizeAgentId(rawAgentId);
  const agents = getRegisteredAgents();
  const agent = agents.find((a) => a.id === canonicalId);

  if (!agent) {
    throw new Error(`Agent ${canonicalId} is not registered in the system.`);
  }

  if (!agent.enabled) {
    throw new Error(`Agent ${agent.name} is currently paused/disabled by Administrator.`);
  }

  // Update status to RUNNING
  db.prepare(`
    UPDATE ai_agent_tasks
    SET status = 'RUNNING', executed_at = datetime('now')
    WHERE task_id = ?
  `).run(taskId);

  let input: any = {};
  try {
    input = JSON.parse(row.input_data || '{}');
  } catch {
    input = {};
  }

  try {
    let result: any = null;

    if (rawAgentId === 'product' || row.task_type === 'product_draft' || input?.rawTitle) {
      result = await handleProductAgent(input);
    } else {
      result = await dispatchFieAgentById(canonicalId, input);
    }

    // 4-Level Autonomy enforcement:
    // Level 1: Research & analyze independently -> COMPLETED
    // Level 2: Generate recommendations & internal drafts -> COMPLETED (outputs safely stored as drafts)
    // Level 3: Reversible internal operations -> COMPLETED (audited)
    // Level 4: External comms, publishing, financial actions -> AWAITING_APPROVAL
    const requiresHumanHold =
      agent.permission_level >= 4 ||
      row.requires_approval === 1 ||
      Boolean(result?.requiresHumanApproval) ||
      result?.approvalStatus === 'pending_approval';

    const finalStatus: TaskStatus = requiresHumanHold ? 'AWAITING_APPROVAL' : 'COMPLETED';
    const completedAt = requiresHumanHold ? null : new Date().toISOString();

    db.prepare(`
      UPDATE ai_agent_tasks
      SET status = ?, result_data = ?, completed_at = ?, error_details = ''
      WHERE task_id = ?
    `).run(finalStatus, JSON.stringify(result), completedAt, taskId);

    // Update agent telemetry
    db.prepare(`
      UPDATE ai_agent_registry
      SET total_runs = total_runs + 1, last_run_at = datetime('now')
      WHERE id = ?
    `).run(canonicalId);

    const updatedRow = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId);
    return formatTaskRow(updatedRow);
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    db.prepare(`
      UPDATE ai_agent_tasks
      SET status = 'FAILED', error_details = ?, retry_count = retry_count + 1
      WHERE task_id = ?
    `).run(errorMsg, taskId);

    db.prepare(`
      UPDATE ai_agent_registry
      SET failed_runs = failed_runs + 1, last_run_at = datetime('now')
      WHERE id = ?
    `).run(canonicalId);

    throw err;
  }
}

// ============================================================================
// LEVEL 4 HUMAN APPROVAL WORKFLOW
// ============================================================================

export function approveOrchestratorTask(
  taskId: string,
  approverId: number,
  notes?: string
): OrchestratorTask {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) throw new Error(`Task ${taskId} not found.`);

  if (row.status !== 'AWAITING_APPROVAL') {
    throw new Error(`Task ${taskId} is currently ${row.status}, not awaiting approval.`);
  }

  const canonicalId = normalizeAgentId(String(row.agent_id || row.agent_type || ''));
  let result: any = {};
  try {
    result = JSON.parse(row.result_data || '{}');
  } catch {
    result = {};
  }

  if (result?.draftProductId) {
    db.prepare("UPDATE products SET approval_status = 'approved' WHERE id = ?").run(result.draftProductId);
  }
  if (canonicalId === 'seller_acquisition' && result?.leadId) {
    decideFieSellerLead({
      leadId: String(result.leadId),
      decision: 'approve',
      adminUserId: approverId,
      notes,
    });
  }
  if (canonicalId === 'content_intelligence' && result?.contentId) {
    decideFieContentDraft({
      contentId: String(result.contentId),
      decision: 'approve',
      adminUserId: approverId,
    });
  }
  if ((canonicalId === 'marketing_intelligence' || row.agent_id === 'marketing') && result?.campaignId) {
    db.prepare('UPDATE marketing_campaigns SET title = ? WHERE id = ?').run(
      `[Approved Broadcast] ${result.headline || 'Campaign'}`,
      result.campaignId
    );
  }

  db.prepare(`
    UPDATE ai_agent_tasks
    SET status = 'COMPLETED', approver_id = ?, approver_notes = ?,
        approved_at = datetime('now'), completed_at = datetime('now')
    WHERE task_id = ?
  `).run(approverId, notes || 'Approved by Administrator', taskId);

  const updated = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId);
  return formatTaskRow(updated);
}

export function rejectOrchestratorTask(
  taskId: string,
  approverId: number,
  notes?: string
): OrchestratorTask {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) throw new Error(`Task ${taskId} not found.`);

  const canonicalId = normalizeAgentId(String(row.agent_id || row.agent_type || ''));
  let result: any = {};
  try {
    result = JSON.parse(row.result_data || '{}');
  } catch {
    result = {};
  }

  if (result?.draftProductId) {
    db.prepare("UPDATE products SET approval_status = 'rejected' WHERE id = ?").run(result.draftProductId);
  }
  if (canonicalId === 'seller_acquisition' && result?.leadId) {
    decideFieSellerLead({
      leadId: String(result.leadId),
      decision: 'reject',
      adminUserId: approverId,
      notes,
    });
  }
  if (canonicalId === 'content_intelligence' && result?.contentId) {
    decideFieContentDraft({
      contentId: String(result.contentId),
      decision: 'reject',
      adminUserId: approverId,
    });
  }

  db.prepare(`
    UPDATE ai_agent_tasks
    SET status = 'CANCELLED', approver_id = ?, approver_notes = ?,
        error_details = '[Rejected by Administrator]: ' || ?
    WHERE task_id = ?
  `).run(approverId, notes || 'Rejected by Administrator', notes || 'Admin rejection', taskId);

  const updated = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId);
  return formatTaskRow(updated);
}

// ============================================================================
// PHASE 6: IMPLEMENTATION OF FIRST THREE AGENTS
// ============================================================================

// 1. PRODUCT AGENT (Level 2 Conditional)
async function handleProductAgent(input: {
  rawTitle?: string;
  title?: string;
  rawDescription?: string;
  rawPrice?: number;
  sellerId?: number;
  imageNotes?: string;
}) {
  const categories = db.prepare('SELECT slug, name_en, name_am FROM categories').all() as any[];
  const rawTitleInput = (input.rawTitle || input.title || 'New Ethiopian Marketplace Product Draft').trim();

  // Duplicate detection in live products
  const words = rawTitleInput.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
  let potentialDuplicates: any[] = [];
  if (words.length > 0) {
    const likeClauses = words.slice(0, 3).map(() => 'title LIKE ?').join(' OR ');
    const params = words.slice(0, 3).map((w) => `%${w}%`);
    potentialDuplicates = db
      .prepare(`SELECT id, title, price_etb FROM products WHERE ${likeClauses} LIMIT 3`)
      .all(...params);
  }

  // Category average pricing benchmark
  const benchmarkRow = db
    .prepare(
      "SELECT AVG(price_etb) as avg_p FROM products WHERE approval_status = 'approved' AND price_etb > 0"
    )
    .get() as { avg_p: number | null };
  const benchmarkPrice = Math.round(benchmarkRow?.avg_p || input.rawPrice || 2500);

  let cleanedTitle = rawTitleInput;
  let cleanedTitleAm = `${cleanedTitle} (ኦሪጅናል)`;
  let cleanedDesc = input.rawDescription?.trim() || `${cleanedTitle} - Verified Ethiopian marketplace listing.`;
  let cleanedDescAm = `${cleanedTitle} - ጥራቱ የተረጋገጠ ምርት። በአዲስ አበባ እና በክልል ፈጣን ማድረሻ።`;
  let chosenCat = categories[0]?.slug || 'electronics-gadgets';
  let suggestedPrice = input.rawPrice || benchmarkPrice;
  const missingAttrs: string[] = [];

  if (!input.rawPrice) missingAttrs.push('Seller retail price');
  if (!input.imageNotes) missingAttrs.push('High-resolution product photo');

  try {
    const prompt = `Product Agent Ingest:
Title: "${rawTitleInput}"
Notes: "${input.rawDescription || ''}"
Price: ${input.rawPrice || 'unspecified'}
Categories: ${JSON.stringify(categories.map((c) => ({ slug: c.slug, name: c.name_en })))}

Return clean JSON:
{
  "cleanedTitle": "string",
  "cleanedTitleAm": "string",
  "cleanedDescription": "string",
  "cleanedDescriptionAm": "string",
  "suggestedCategorySlug": "valid slug",
  "suggestedPriceEtb": number,
  "missingAttributes": ["string"]
}`;

    const rawAi = await runOrchestratedAi({
      taskType: 'product_agent',
      prompt,
      systemInstruction: 'You are FINDIT ETHIO Product Agent. Deliver clean, commercial bilingual English and Amharic titles and descriptions with realistic ETB pricing.',
      responseMimeType: 'application/json',
    });

    const parsed = JSON.parse(rawAi);
    if (parsed.cleanedTitle) cleanedTitle = parsed.cleanedTitle;
    if (parsed.cleanedTitleAm) cleanedTitleAm = parsed.cleanedTitleAm;
    if (parsed.cleanedDescription) cleanedDesc = parsed.cleanedDescription;
    if (parsed.cleanedDescriptionAm) cleanedDescAm = parsed.cleanedDescriptionAm;
    if (parsed.suggestedCategorySlug && categories.some((c) => c.slug === parsed.suggestedCategorySlug)) {
      chosenCat = parsed.suggestedCategorySlug;
    }
    if (parsed.suggestedPriceEtb > 0) suggestedPrice = Number(parsed.suggestedPriceEtb);
    if (Array.isArray(parsed.missingAttributes)) missingAttrs.push(...parsed.missingAttributes);
  } catch {
    // Fallback logic
  }

  const baseSlug = cleanedTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45);
  const slug = `${baseSlug}-${Date.now().toString().slice(-4)}`;

  let validSellerId: number | null = null;
  if (input.sellerId) {
    const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(input.sellerId);
    if (userExists) validSellerId = input.sellerId;
  }

  const catExists = db.prepare('SELECT slug FROM categories WHERE slug = ?').get(chosenCat);
  if (!catExists && categories.length > 0) {
    chosenCat = categories[0].slug;
  }

  // Insert listing draft into products table with approval_status = 'pending'
  const info = db
    .prepare(
      `INSERT INTO products (
        slug, title, title_am, category_slug, price_etb, wholesale_price_etb,
        moq, stock, condition, city, country, origin_type, description, description_am,
        approval_status, seller_id, seller_name, is_featured, is_sponsored, tag
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 10, 'Brand New', 'Addis Ababa', 'Ethiopia', 'global', ?, ?, 'pending', ?, 'FINDIT Verified Seller', 0, 0, 'AI Draft')`
    )
    .run(
      slug,
      cleanedTitle,
      cleanedTitleAm,
      chosenCat,
      suggestedPrice,
      Math.round(suggestedPrice * 0.78),
      cleanedDesc,
      cleanedDescAm,
      validSellerId
    );

  return {
    draftProductId: Number(info.lastInsertRowid),
    slug,
    title: cleanedTitle,
    titleAm: cleanedTitleAm,
    description: cleanedDesc,
    descriptionAm: cleanedDescAm,
    categorySlug: chosenCat,
    priceEtb: suggestedPrice,
    potentialDuplicates,
    missingAttributes: Array.from(new Set(missingAttrs)),
    status: 'pending_confirmation',
    message: 'Listing draft created with approval_status=pending. Awaiting human confirmation before public release.',
  };
}

// ============================================================================
// DAILY BUSINESS & WORKFORCE TELEMETRY SUMMARY
// ============================================================================

export function getDailyBusinessSummary(): {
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
} {
  const agents = getRegisteredAgents();
  const taskCounts = db
    .prepare(
      `SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'AWAITING_APPROVAL' THEN 1 ELSE 0 END) as awaiting,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed
       FROM ai_agent_tasks`
    )
    .get() as any;

  const searches = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'search' AND date(created_at) = date('now')").get() as { c: number }
  )?.c || 0;

  const orders = (
    db.prepare("SELECT COUNT(*) as c FROM orders WHERE date(created_at) = date('now')").get() as { c: number }
  )?.c || 0;

  return {
    date: new Date().toISOString().split('T')[0],
    registeredAgentsCount: agents.length,
    activeAgentsCount: agents.filter((a) => a.enabled).length,
    tasksTotal: Number(taskCounts?.total || 0),
    tasksAwaitingApproval: Number(taskCounts?.awaiting || 0),
    tasksCompleted: Number(taskCounts?.completed || 0),
    tasksFailed: Number(taskCounts?.failed || 0),
    searchesToday: searches,
    ordersToday: orders,
    platformSafetyIndex: 94,
  };
}
