import type { FgcxDatabase } from './db.ts';
import { makeUid } from './db.ts';
import { runPermittedDiscovery } from './discoveryConnectors.ts';
import { runTransparentMatching } from './matchingEngine.ts';

export interface AgentDefinition {
  key: string;
  name: string;
  scope: string;
  humanApprovalRequiredFor: string;
  maxAttempts: number;
}

export const FGCX_AGENTS: AgentDefinition[] = [
  { key: 'buyer_request_interpreter', name: 'Buyer Request Interpreter', scope: 'Convert EN/AM requests to structured specs', humanApprovalRequiredFor: 'None (advisory structuring)', maxAttempts: 3 },
  { key: 'global_supplier_discovery', name: 'Global Supplier Discovery Agent', scope: 'Query permitted supplier feeds & catalogs', humanApprovalRequiredFor: 'Adding new external API credentials', maxAttempts: 3 },
  { key: 'supplier_verification_assistant', name: 'Supplier Verification Assistant', scope: 'Review uploaded KYC & product authorization docs', humanApprovalRequiredFor: 'Granting Level 3-5 verification tier', maxAttempts: 2 },
  { key: 'product_specification', name: 'Product Specification Agent', scope: 'Normalize technical tolerances & compliance fields', humanApprovalRequiredFor: 'None', maxAttempts: 3 },
  { key: 'price_intelligence', name: 'Price Intelligence Agent', scope: 'Normalize landed cost using timestamped FX', humanApprovalRequiredFor: 'None', maxAttempts: 3 },
  { key: 'supplier_matching', name: 'Supplier Matching Agent', scope: 'Execute transparent 30/25/20/15/10 scoring', humanApprovalRequiredFor: 'None', maxAttempts: 3 },
  { key: 'rfq_manager', name: 'RFQ Manager', scope: 'Prepare & dispatch RFQs to matched suppliers', humanApprovalRequiredFor: 'Contractual RFQs above threshold', maxAttempts: 3 },
  { key: 'negotiation_assistant', name: 'Negotiation Assistant', scope: 'Draft counter-offer messages & term comparisons', humanApprovalRequiredFor: 'Accepting or sending binding quotes', maxAttempts: 2 },
  { key: 'deal_coordinator', name: 'Deal Coordinator', scope: 'Track deal room milestones & documents', humanApprovalRequiredFor: 'Contract signature & deal closure', maxAttempts: 3 },
  { key: 'order_tracking', name: 'Order Tracking Agent', scope: 'Monitor shipment_events & milestone deadlines', humanApprovalRequiredFor: 'Delivery completion override', maxAttempts: 3 },
  { key: 'customer_support', name: 'Customer Support Agent', scope: 'Answer clarification & workflow questions', humanApprovalRequiredFor: 'Dispute rulings', maxAttempts: 3 },
  { key: 'revenue_reconciliation', name: 'Revenue Reconciliation Agent', scope: 'Match verified payment evidence to invoices', humanApprovalRequiredFor: 'Marking manual wire settled / issuing refunds', maxAttempts: 2 },
  { key: 'fraud_detection', name: 'Fraud Detection Agent', scope: 'Detect duplicate identities & unverified claims', humanApprovalRequiredFor: 'Account suspension', maxAttempts: 2 },
  { key: 'market_intelligence', name: 'Market Intelligence Agent', scope: 'Summarize category shortages from real requests', humanApprovalRequiredFor: 'None', maxAttempts: 3 },
  { key: 'chief_operations', name: 'Chief Operations Agent', scope: 'Monitor task backlog, quotas & SLA alerts', humanApprovalRequiredFor: 'Quota/budget limit changes', maxAttempts: 2 },
];

export function enqueueAgentTask(
  db: FgcxDatabase,
  params: { agentKey: string; taskType: string; payload?: Record<string, unknown>; requiresHumanApproval?: boolean }
): { taskUid: string; id: number } {
  const agent = FGCX_AGENTS.find((a) => a.key === params.agentKey);
  if (!agent) throw new Error(`Unknown FGCX agent: ${params.agentKey}`);
  const taskUid = makeUid('TSK');
  const res = db
    .prepare(
      `INSERT INTO agent_tasks (task_uid, agent_key, task_type, payload_json, status, max_attempts, requires_human_approval)
       VALUES (?, ?, ?, ?, 'pending', ?, ?)`
    )
    .run(taskUid, agent.key, params.taskType, JSON.stringify(params.payload || {}), agent.maxAttempts, params.requiresHumanApproval ? 1 : 0);
  return { taskUid, id: Number(res.lastInsertRowid) };
}

export async function processNextQueuedTasks(db: FgcxDatabase, limit = 10): Promise<number> {
  // Recover any stale running tasks left over after a crash/restart back to pending
  db.prepare("UPDATE agent_tasks SET status = 'pending', updated_at = datetime('now') WHERE status = 'running'").run();

  const tasks = db
    .prepare(
      `SELECT * FROM agent_tasks
       WHERE status = 'pending' AND attempts < max_attempts
       ORDER BY id ASC LIMIT ?`
    )
    .all(limit) as Array<Record<string, unknown>>;

  let processed = 0;

  for (const t of tasks) {
    const taskId = Number(t.id);
    const agentKey = String(t.agent_key);
    const startMs = Date.now();
    db.prepare("UPDATE agent_tasks SET status = 'running', attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?").run(taskId);
    db.prepare("INSERT INTO agent_execution_logs (uid, task_id, agent_key, outcome, duration_ms, summary) VALUES (?, ?, ?, 'started', 0, ?)").run(
      makeUid('LOG'),
      taskId,
      agentKey,
      `Worker picked up ${String(t.task_type)}`
    );

    try {
      const payload = JSON.parse(String(t.payload_json || '{}')) as Record<string, unknown>;
      if (Number(t.requires_human_approval) === 1) {
        db.prepare("UPDATE agent_tasks SET status = 'awaiting_human', updated_at = datetime('now') WHERE id = ?").run(taskId);
        db.prepare("INSERT INTO agent_execution_logs (uid, task_id, agent_key, outcome, duration_ms, summary) VALUES (?, ?, ?, 'blocked_human', ?, ?)").run(
          makeUid('LOG'),
          taskId,
          agentKey,
          Date.now() - startMs,
          'Paused safely at human approval boundary.'
        );
        processed += 1;
        continue;
      }

      let summary = `Completed ${String(t.task_type)} successfully.`;
      if (agentKey === 'global_supplier_discovery' && payload.query) {
        const res = await runPermittedDiscovery(db, { query: String(payload.query), category: payload.category ? String(payload.category) : undefined });
        summary = `Queried ${res.connectors.length} permitted connectors.`;
      } else if (agentKey === 'supplier_matching' && payload.buyerRequestId) {
        const offers = runTransparentMatching(db, Number(payload.buyerRequestId));
        summary = `Computed ${offers.length} transparent weighted matches.`;
      }

      db.prepare("UPDATE agent_tasks SET status = 'completed', updated_at = datetime('now') WHERE id = ?").run(taskId);
      db.prepare("INSERT INTO agent_execution_logs (uid, task_id, agent_key, outcome, duration_ms, summary) VALUES (?, ?, ?, 'succeeded', ?, ?)").run(
        makeUid('LOG'),
        taskId,
        agentKey,
        Date.now() - startMs,
        summary
      );
      processed += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Task error';
      const attempts = Number(t.attempts || 0) + 1;
      const maxAttempts = Number(t.max_attempts || 3);
      const nextStatus = attempts >= maxAttempts ? 'failed' : 'pending';
      db.prepare("UPDATE agent_tasks SET status = ?, last_error = ?, updated_at = datetime('now') WHERE id = ?").run(nextStatus, msg, taskId);
      db.prepare("INSERT INTO agent_execution_logs (uid, task_id, agent_key, outcome, duration_ms, summary) VALUES (?, ?, ?, 'failed', ?, ?)").run(
        makeUid('LOG'),
        taskId,
        agentKey,
        Date.now() - startMs,
        msg
      );
    }
  }

  return processed;
}
