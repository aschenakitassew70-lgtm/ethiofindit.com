import crypto from 'node:crypto';
import { db } from './db.ts';
import {
  runMarketResearchAgent,
  runProductSourcingAgent,
  runSellerAgent,
  runBuyerConciergeAgent,
  runCustomerSupportAgent,
  runGrowthMarketingAgent,
  runTrustSafetyAgent,
  runAdminAssistantAgent,
} from './aiAgents.ts';

export interface AgentTask {
  id: number;
  task_id: string;
  agent_type: string;
  task_title: string;
  input_data: any;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'awaiting_approval';
  approval_status: 'none' | 'pending' | 'approved' | 'rejected';
  result_data: any;
  error_details: string;
  retry_count: number;
  cost_usd: number;
  created_at: string;
  executed_at: string | null;
}

export function generateTaskId(agentType: string): string {
  const prefix = agentType.slice(0, 3).toLowerCase();
  const rand = crypto.randomBytes(3).toString('hex');
  return `${prefix}_${Date.now()}_${rand}`;
}

export function enqueueTask(params: {
  agentType: string;
  taskTitle: string;
  inputData: any;
  requiresApproval?: boolean;
}): AgentTask {
  const taskId = generateTaskId(params.agentType);
  const approvalStatus = params.requiresApproval ? 'pending' : 'none';

  const stmt = db.prepare(`
    INSERT INTO ai_agent_tasks (
      task_id, agent_type, task_title, input_data, status, approval_status
    ) VALUES (?, ?, ?, ?, 'queued', ?)
  `);

  const info = stmt.run(
    taskId,
    params.agentType,
    params.taskTitle,
    JSON.stringify(params.inputData || {}),
    approvalStatus
  );

  return {
    id: Number(info.lastInsertRowid),
    task_id: taskId,
    agent_type: params.agentType,
    task_title: params.taskTitle,
    input_data: params.inputData,
    status: 'queued',
    approval_status: approvalStatus as any,
    result_data: null,
    error_details: '',
    retry_count: 0,
    cost_usd: 0,
    created_at: new Date().toISOString(),
    executed_at: null,
  };
}

export function getTasks(filter?: {
  agentType?: string;
  status?: string;
  limit?: number;
}): AgentTask[] {
  let query = 'SELECT * FROM ai_agent_tasks';
  const conditions: string[] = [];
  const params: any[] = [];

  if (filter?.agentType && filter.agentType !== 'all') {
    conditions.push('agent_type = ?');
    params.push(filter.agentType);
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

  const rows = db.prepare(query).all(...params) as Array<{
    id: number;
    task_id: string;
    agent_type: string;
    task_title: string;
    input_data: string;
    status: string;
    approval_status: string;
    result_data: string;
    error_details: string;
    retry_count: number;
    cost_usd: number;
    created_at: string;
    executed_at: string | null;
  }>;

  return rows.map((r) => {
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
      agent_type: r.agent_type,
      task_title: r.task_title,
      input_data: input,
      status: r.status as any,
      approval_status: r.approval_status as any,
      result_data: result,
      error_details: r.error_details || '',
      retry_count: r.retry_count || 0,
      cost_usd: r.cost_usd || 0,
      created_at: r.created_at,
      executed_at: r.executed_at,
    };
  });
}

export async function executeTask(taskId: string): Promise<AgentTask> {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) {
    throw new Error(`Task ${taskId} not found.`);
  }

  // Mark task as running
  db.prepare("UPDATE ai_agent_tasks SET status = 'running' WHERE task_id = ?").run(taskId);

  let input: any = {};
  try {
    input = JSON.parse(row.input_data || '{}');
  } catch {
    input = {};
  }

  try {
    let result: any = null;
    const agent = row.agent_type;

    if (agent === 'market_research') {
      result = await runMarketResearchAgent();
    } else if (agent === 'product_sourcing') {
      result = await runProductSourcingAgent(input);
    } else if (agent === 'seller_assist') {
      result = await runSellerAgent(input.action || 'audit_listings', input.sellerId || 1, input.extraData);
    } else if (agent === 'shopping_concierge') {
      result = await runBuyerConciergeAgent(input.query || '', input.language || 'en', input.buyerInfo);
    } else if (agent === 'customer_support') {
      result = await runCustomerSupportAgent(input);
    } else if (agent === 'growth_marketing') {
      result = await runGrowthMarketingAgent();
    } else if (agent === 'trust_safety') {
      result = await runTrustSafetyAgent();
    } else if (agent === 'admin_assistant') {
      result = await runAdminAssistantAgent(input.prompt || 'Marketplace status report');
    } else {
      throw new Error(`Unknown agent type: ${agent}`);
    }

    const isSensitive = row.approval_status === 'pending' || agent === 'product_sourcing';
    const finalStatus = isSensitive ? 'awaiting_approval' : 'completed';
    const finalApprovalStatus = isSensitive ? 'pending' : 'approved';

    db.prepare(`
      UPDATE ai_agent_tasks
      SET status = ?, approval_status = ?, result_data = ?, executed_at = datetime('now')
      WHERE task_id = ?
    `).run(finalStatus, finalApprovalStatus, JSON.stringify(result), taskId);

    return getTasks({ limit: 1 }).find(t => t.task_id === taskId)!;
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    db.prepare(`
      UPDATE ai_agent_tasks
      SET status = 'failed', error_details = ?, retry_count = retry_count + 1, executed_at = datetime('now')
      WHERE task_id = ?
    `).run(errorMsg, taskId);

    throw err;
  }
}

export function approveTask(taskId: string, adminNotes?: string): AgentTask {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) throw new Error(`Task ${taskId} not found.`);

  // If this was a product sourcing task, approve the draft product!
  if (row.agent_type === 'product_sourcing') {
    try {
      const res = JSON.parse(row.result_data || '{}');
      if (res?.draftProductId) {
        db.prepare("UPDATE products SET approval_status = 'approved' WHERE id = ?").run(res.draftProductId);
      }
    } catch {
      // ignore parse err
    }
  }

  db.prepare(`
    UPDATE ai_agent_tasks
    SET status = 'completed', approval_status = 'approved',
        error_details = ?
    WHERE task_id = ?
  `).run(adminNotes ? `[Admin Approved]: ${adminNotes}` : '', taskId);

  return getTasks({ limit: 1 }).find(t => t.task_id === taskId)!;
}

export function rejectTask(taskId: string, adminNotes?: string): AgentTask {
  const row = db.prepare('SELECT * FROM ai_agent_tasks WHERE task_id = ?').get(taskId) as any;
  if (!row) throw new Error(`Task ${taskId} not found.`);

  // If this was a product sourcing task, delete or reject the draft product
  if (row.agent_type === 'product_sourcing') {
    try {
      const res = JSON.parse(row.result_data || '{}');
      if (res?.draftProductId) {
        db.prepare("UPDATE products SET approval_status = 'rejected' WHERE id = ?").run(res.draftProductId);
      }
    } catch {
      // ignore parse err
    }
  }

  db.prepare(`
    UPDATE ai_agent_tasks
    SET status = 'failed', approval_status = 'rejected',
        error_details = ?
    WHERE task_id = ?
  `).run(adminNotes ? `[Admin Rejected]: ${adminNotes}` : '[Admin Rejected]', taskId);

  return getTasks({ limit: 1 }).find(t => t.task_id === taskId)!;
}

export function seedInitialAgentTasks(): void {
  const count = (db.prepare('SELECT COUNT(*) as c FROM ai_agent_tasks').get() as { c: number }).c;
  if (count === 0) {
    enqueueTask({
      agentType: 'market_research',
      taskTitle: 'Daily Ethiopian Market Demand & Sourcing Gap Audit',
      inputData: { focus: 'Addis Ababa & Regional Hubs' },
      requiresApproval: false,
    });
    enqueueTask({
      agentType: 'trust_safety',
      taskTitle: 'Automated Catalog Price Outlier & Merchant Risk Audit',
      inputData: { targetType: 'all' },
      requiresApproval: false,
    });
    enqueueTask({
      agentType: 'growth_marketing',
      taskTitle: 'Weekly High-Margin Telegram & WhatsApp Promotional Broadcast',
      inputData: { channels: ['telegram', 'whatsapp'] },
      requiresApproval: true,
    });
  }
}
