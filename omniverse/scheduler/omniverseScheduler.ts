import crypto from 'node:crypto';
import {
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
  setOmniverseSetting,
  type OmniverseAgentKey,
} from '../db/omniverseDb.ts';
import { executeOmniverseAgentTask, type OmniverseTaskRow } from '../agents/omniverseAgents.ts';

export function enqueueOmniverseTask(params: {
  agentKey: OmniverseAgentKey;
  taskType: string;
  title: string;
  payload?: Record<string, unknown>;
  priority?: number;
  maxRetries?: number;
  dedupeKey?: string | null;
  requiresApproval?: boolean;
  actor?: string;
}): { enqueued: boolean; deduplicated: boolean; taskUid: string; id: number } {
  initOmniverseDatabase();

  if (params.dedupeKey) {
    const existing = omniverseDb
      .prepare(
        `SELECT id, task_uid FROM omniverse_tasks
         WHERE dedupe_key = ? AND status IN ('queued', 'running', 'retry_wait', 'awaiting_approval')`
      )
      .get(params.dedupeKey) as { id: number; task_uid: string } | undefined;
    if (existing) {
      return { enqueued: false, deduplicated: true, taskUid: existing.task_uid, id: existing.id };
    }
  }

  const taskUid = `OMN-TSK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_tasks (
        task_uid, dedupe_key, agent_key, task_type, title, priority, status,
        payload_json, max_retries, requires_approval, approval_status
      ) VALUES (?, ?, ?, ?, ?, ?, 'queued', ?, ?, ?, ?)`
    )
    .run(
      taskUid,
      params.dedupeKey || null,
      params.agentKey,
      params.taskType.slice(0, 80),
      params.title.slice(0, 180),
      Math.max(1, Math.min(10, Number(params.priority ?? 5))),
      JSON.stringify(params.payload || {}),
      Math.max(0, Math.min(5, Number(params.maxRetries ?? 3))),
      params.requiresApproval ? 1 : 0,
      params.requiresApproval ? 'pending' : 'not_required'
    );

  logOmniverseAudit({
    actor: params.actor || 'omniverse_scheduler',
    actorRole: 'system',
    action: 'enqueue_task',
    entityType: 'omniverse_tasks',
    entityId: taskUid,
    details: { agentKey: params.agentKey, taskType: params.taskType },
  });

  return { enqueued: true, deduplicated: false, taskUid, id: Number(res.lastInsertRowid) };
}

/**
 * Recovers tasks left in 'running' state after an unexpected crash or server restart.
 */
export function recoverInterruptedTasks(workerId = 'recovery'): number {
  initOmniverseDatabase();
  const stuck = omniverseDb
    .prepare(`SELECT id, task_uid FROM omniverse_tasks WHERE status = 'running'`)
    .all() as Array<{ id: number; task_uid: string }>;

  if (stuck.length === 0) return 0;

  const updateStmt = omniverseDb.prepare(
    `UPDATE omniverse_tasks
     SET status = 'queued',
         scheduled_for = datetime('now'),
         updated_at = datetime('now')
     WHERE id = ?`
  );
  for (const row of stuck) {
    updateStmt.run(row.id);
    logOmniverseAudit({
      actor: workerId,
      actorRole: 'worker',
      action: 'recover_interrupted_task',
      entityType: 'omniverse_tasks',
      entityId: row.task_uid,
    });
  }
  return stuck.length;
}

export function claimNextReadyTask(): OmniverseTaskRow | null {
  initOmniverseDatabase();
  const factoryState = getOmniverseSetting('factory_state', 'paused');
  const emergencyStop = getOmniverseSetting('emergency_stop', '0') === '1';
  if (emergencyStop || factoryState !== 'running') {
    return null;
  }

  const candidate = omniverseDb
    .prepare(
      `SELECT * FROM omniverse_tasks
       WHERE status IN ('queued', 'retry_wait')
         AND scheduled_for <= datetime('now')
       ORDER BY priority ASC, CASE WHEN started_at IS NOT NULL THEN 0 ELSE 1 END ASC, id ASC
       LIMIT 1`
    )
    .get() as OmniverseTaskRow | undefined;

  if (!candidate) return null;

  const upd = omniverseDb
    .prepare(
      `UPDATE omniverse_tasks
       SET status = 'running',
           started_at = COALESCE(started_at, datetime('now')),
           updated_at = datetime('now')
       WHERE id = ? AND status IN ('queued', 'retry_wait')`
    )
    .run(candidate.id);

  if (upd.changes === 0) return null;
  return omniverseDb.prepare('SELECT * FROM omniverse_tasks WHERE id = ?').get(candidate.id) as OmniverseTaskRow;
}

export async function processSingleTask(task: OmniverseTaskRow): Promise<{
  status: 'completed' | 'awaiting_approval' | 'retry_wait' | 'dead_letter';
  error?: string;
}> {
  try {
    const exec = await executeOmniverseAgentTask(task);
    omniverseDb
      .prepare(
        `UPDATE omniverse_tasks
         SET status = ?,
             result_json = ?,
             error_message = NULL,
             completed_at = datetime('now'),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(exec.outcome, JSON.stringify(exec.result), task.id);
    return { status: exec.outcome };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown task failure';
    const nextRetryCount = task.retry_count + 1;

    omniverseDb
      .prepare(
        `UPDATE omniverse_agents
         SET status = 'error', last_error = ?, total_runs = total_runs + 1, failed_runs = failed_runs + 1, updated_at = datetime('now')
         WHERE agent_key = ?`
      )
      .run(msg.slice(0, 300), task.agent_key);

    if (nextRetryCount > task.max_retries) {
      // Escalate permanently failing task to Dead-Letter Queue (never silently discard!)
      omniverseDb
        .prepare(
          `UPDATE omniverse_tasks
           SET status = 'dead_letter', retry_count = ?, error_message = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(nextRetryCount, msg.slice(0, 500), task.id);

      omniverseDb
        .prepare(
          `INSERT INTO omniverse_dead_letter_queue (
            task_uid, agent_key, task_type, payload_json, checkpoint_json, error_message, attempts
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          task.task_uid,
          task.agent_key,
          task.task_type,
          task.payload_json,
          task.checkpoint_json,
          msg.slice(0, 500),
          nextRetryCount
        );

      logOmniverseAudit({
        actor: task.agent_key,
        actorRole: 'worker',
        action: 'escalate_to_dead_letter_queue',
        entityType: 'omniverse_dead_letter_queue',
        entityId: task.task_uid,
        details: { error: msg, attempts: nextRetryCount },
      });

      return { status: 'dead_letter', error: msg };
    }

    // Schedule exponential backoff retry (30s * 2^attempt)
    const backoffSeconds = 30 * Math.pow(2, nextRetryCount - 1);
    omniverseDb
      .prepare(
        `UPDATE omniverse_tasks
         SET status = 'retry_wait',
             retry_count = ?,
             error_message = ?,
             scheduled_for = datetime('now', '+' || ? || ' seconds'),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(nextRetryCount, msg.slice(0, 500), backoffSeconds, task.id);

    logOmniverseAudit({
      actor: task.agent_key,
      actorRole: 'worker',
      action: 'schedule_retry_backoff',
      entityType: 'omniverse_tasks',
      entityId: task.task_uid,
      details: { attempt: nextRetryCount, backoffSeconds, error: msg },
    });

    return { status: 'retry_wait', error: msg };
  }
}

export function enqueueDueScheduledJobs(): number {
  initOmniverseDatabase();
  const factoryState = getOmniverseSetting('factory_state', 'paused');
  const emergencyStop = getOmniverseSetting('emergency_stop', '0') === '1';
  if (emergencyStop || factoryState !== 'running') return 0;

  const dueAgents = omniverseDb
    .prepare(
      `SELECT agent_key, display_name, schedule_minutes
       FROM omniverse_agents
       WHERE enabled = 1
         AND (last_run_at IS NULL OR datetime(last_run_at, '+' || schedule_minutes || ' minutes') <= datetime('now'))`
    )
    .all() as Array<{ agent_key: OmniverseAgentKey; display_name: string; schedule_minutes: number }>;

  let count = 0;
  const hourBucket = new Date().toISOString().slice(0, 13);
  for (const agent of dueAgents) {
    const res = enqueueOmniverseTask({
      agentKey: agent.agent_key,
      taskType: 'scheduled_cycle',
      title: `Scheduled cycle · ${agent.display_name}`,
      priority: agent.agent_key === 'chief_ai_operations_manager' ? 2 : 5,
      dedupeKey: `sched_${agent.agent_key}_${hourBucket}`,
      actor: 'omniverse_scheduler',
    });
    if (res.enqueued) count += 1;
  }
  return count;
}

export function controlFactoryState(params: {
  action: 'start' | 'pause' | 'resume' | 'emergency_stop';
  actor: string;
}): { factoryState: string; emergencyStop: boolean } {
  initOmniverseDatabase();
  if (params.action === 'start' || params.action === 'resume') {
    setOmniverseSetting('emergency_stop', '0');
    setOmniverseSetting('factory_state', 'running');
  } else if (params.action === 'pause') {
    setOmniverseSetting('factory_state', 'paused');
  } else if (params.action === 'emergency_stop') {
    setOmniverseSetting('emergency_stop', '1');
    setOmniverseSetting('factory_state', 'stopped');
  }

  logOmniverseAudit({
    actor: params.actor,
    actorRole: 'admin',
    action: `factory_${params.action}`,
    entityType: 'omniverse_settings',
    entityId: 'factory_state',
  });

  return {
    factoryState: getOmniverseSetting('factory_state', 'paused'),
    emergencyStop: getOmniverseSetting('emergency_stop', '0') === '1',
  };
}

export function runDailySystemReconciliation(actor = 'reconciliation_engine') {
  initOmniverseDatabase();
  const unfinishedTasks = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_tasks WHERE status IN ('queued', 'running', 'retry_wait')").get() as {
      c: number;
    }
  ).c;
  const deadLetters = (
    omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_dead_letter_queue WHERE resolved = 0').get() as { c: number }
  ).c;
  const pendingProducts = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_products WHERE approval_status = 'pending_approval'").get() as {
      c: number;
    }
  ).c;
  const missingProductInfo = (
    omniverseDb
      .prepare("SELECT COUNT(*) as c FROM omniverse_products WHERE description_en = '' OR description_am = ''")
      .get() as { c: number }
  ).c;
  const pendingEmails = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_campaigns WHERE status = 'awaiting_approval'").get() as {
      c: number;
    }
  ).c;
  const failedEmails = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_campaigns WHERE status IN ('bounced', 'provider_error')").get() as {
      c: number;
    }
  ).c;
  const unansweredLeads = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_leads WHERE follow_up_status = 'pending'").get() as { c: number }
  ).c;
  const pendingRevenue = (
    omniverseDb.prepare("SELECT COUNT(*) as c FROM omniverse_revenue WHERE approval_status = 'pending_owner_approval'").get() as {
      c: number;
    }
  ).c;

  const report = {
    reconciledAt: new Date().toISOString(),
    unfinishedTasks,
    deadLetters,
    pendingProducts,
    missingProductInfo,
    pendingEmails,
    failedEmails,
    unansweredLeads,
    pendingRevenue,
  };
  setOmniverseSetting('last_reconciliation_at', report.reconciledAt);
  logOmniverseAudit({
    actor,
    actorRole: 'system',
    action: 'daily_reconciliation',
    entityType: 'omniverse_system',
    entityId: 'reconciliation',
    details: report,
  });
  return report;
}
