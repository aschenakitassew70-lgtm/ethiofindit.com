import crypto from 'node:crypto';
import { db } from './db.ts';

export type GovernanceActionCategory = 'A' | 'B' | 'C';

export type ProtectedDomain =
  | 'payments'
  | 'customer_pii'
  | 'external_messaging'
  | 'public_publishing'
  | 'account_permissions'
  | 'business_agreements'
  | 'irreversible_db'
  | 'internal_drafts'
  | 'read_only_research';

export type GovernanceStatus = 'auto_approved' | 'pending_approval' | 'approved' | 'rejected' | 'executed';

export interface GovernanceAuthorizationRecord {
  id: number;
  request_id: string;
  action_category: GovernanceActionCategory;
  protected_domain: ProtectedDomain;
  action_title: string;
  action_payload: Record<string, unknown>;
  requested_by_user_id: number | null;
  requested_by_agent: string;
  status: GovernanceStatus;
  approved_by_user_id: number | null;
  executed_by_user_id: number | null;
  approver_notes: string;
  requested_at: string;
  approved_at: string | null;
  executed_at: string | null;
  created_at: string;
}

export const PROTECTED_DOMAINS: ReadonlyArray<ProtectedDomain> = [
  'payments',
  'customer_pii',
  'external_messaging',
  'public_publishing',
  'account_permissions',
  'business_agreements',
  'irreversible_db',
];

function makeReqId(): string {
  return `gov_${Date.now().toString().slice(-6)}_${crypto.randomBytes(3).toString('hex')}`;
}

export function classifyActionCategory(
  domain: ProtectedDomain | string,
  actionType = ''
): GovernanceActionCategory {
  const normDomain = (domain || '').toLowerCase();
  const normAction = (actionType || '').toLowerCase();

  if (
    PROTECTED_DOMAINS.includes(normDomain as ProtectedDomain) ||
    /payment|payout|escrow|publish|send_message|outreach|permission|role|delete|drop|contract|agreement|pii/.test(
      normAction
    )
  ) {
    return 'C';
  }

  if (
    normDomain === 'internal_drafts' ||
    /draft|blueprint|stage|create_task|forecast|simulate|knowledge_draft/.test(normAction)
  ) {
    return 'B';
  }

  return 'A';
}

function formatGovernanceRow(row: Record<string, unknown>): GovernanceAuthorizationRecord {
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(String(row.action_payload_json || '{}'));
  } catch {
    payload = {};
  }
  return {
    id: Number(row.id),
    request_id: String(row.request_id),
    action_category: String(row.action_category) as GovernanceActionCategory,
    protected_domain: String(row.protected_domain) as ProtectedDomain,
    action_title: String(row.action_title),
    action_payload: payload,
    requested_by_user_id: row.requested_by_user_id ? Number(row.requested_by_user_id) : null,
    requested_by_agent: String(row.requested_by_agent || 'system'),
    status: String(row.status) as GovernanceStatus,
    approved_by_user_id: row.approved_by_user_id ? Number(row.approved_by_user_id) : null,
    executed_by_user_id: row.executed_by_user_id ? Number(row.executed_by_user_id) : null,
    approver_notes: String(row.approver_notes || ''),
    requested_at: String(row.requested_at),
    approved_at: row.approved_at ? String(row.approved_at) : null,
    executed_at: row.executed_at ? String(row.executed_at) : null,
    created_at: String(row.created_at),
  };
}

export function submitAuthorizationRequest(params: {
  protectedDomain: ProtectedDomain;
  actionType?: string;
  actionTitle: string;
  actionPayload?: Record<string, unknown>;
  requestedByUserId?: number | null;
  requestedByAgent?: string;
}): GovernanceAuthorizationRecord {
  const category = classifyActionCategory(params.protectedDomain, params.actionType || params.actionTitle);
  const initialStatus: GovernanceStatus = category === 'C' ? 'pending_approval' : 'auto_approved';
  const requestId = makeReqId();

  db.prepare(
    `INSERT INTO governance_authorizations (
      request_id, action_category, protected_domain, action_title, action_payload_json,
      requested_by_user_id, requested_by_agent, status, approved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    requestId,
    category,
    params.protectedDomain,
    params.actionTitle.trim().slice(0, 220),
    JSON.stringify(params.actionPayload || {}),
    params.requestedByUserId ?? null,
    (params.requestedByAgent || 'system').trim().slice(0, 80),
    initialStatus,
    initialStatus === 'auto_approved' ? new Date().toISOString() : null
  );

  const row = db
    .prepare('SELECT * FROM governance_authorizations WHERE request_id = ?')
    .get(requestId) as Record<string, unknown>;
  return formatGovernanceRow(row);
}

export function decideAuthorizationRequest(params: {
  requestId: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
  notes?: string;
}): GovernanceAuthorizationRecord {
  const existing = db
    .prepare('SELECT * FROM governance_authorizations WHERE request_id = ?')
    .get(params.requestId) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error(`Governance authorization request "${params.requestId}" not found.`);
  }

  const nextStatus: GovernanceStatus = params.decision === 'approve' ? 'approved' : 'rejected';
  db.prepare(
    `UPDATE governance_authorizations
     SET status = ?, approved_by_user_id = ?, approver_notes = ?, approved_at = datetime('now')
     WHERE request_id = ?`
  ).run(nextStatus, params.adminUserId, (params.notes || '').trim().slice(0, 500), params.requestId);

  const updated = db
    .prepare('SELECT * FROM governance_authorizations WHERE request_id = ?')
    .get(params.requestId) as Record<string, unknown>;
  return formatGovernanceRow(updated);
}

export function executeAuthorizedAction(params: {
  requestId: string;
  executedByUserId: number;
}): GovernanceAuthorizationRecord {
  const existing = db
    .prepare('SELECT * FROM governance_authorizations WHERE request_id = ?')
    .get(params.requestId) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error(`Governance authorization request "${params.requestId}" not found.`);
  }

  const record = formatGovernanceRow(existing);
  if (record.action_category === 'C' && record.status !== 'approved') {
    throw new Error(
      `Category C action "${record.action_title}" (${record.protected_domain}) cannot execute without explicit human admin approval (current status: ${record.status}).`
    );
  }
  if (record.status === 'rejected') {
    throw new Error(`Action "${record.action_title}" was rejected and cannot be executed.`);
  }

  db.prepare(
    `UPDATE governance_authorizations
     SET status = 'executed', executed_by_user_id = ?, executed_at = datetime('now')
     WHERE request_id = ?`
  ).run(params.executedByUserId, params.requestId);

  const updated = db
    .prepare('SELECT * FROM governance_authorizations WHERE request_id = ?')
    .get(params.requestId) as Record<string, unknown>;
  return formatGovernanceRow(updated);
}

export function listGovernanceRequests(limit = 40): GovernanceAuthorizationRecord[] {
  const rows = db
    .prepare('SELECT * FROM governance_authorizations ORDER BY id DESC LIMIT ?')
    .all(Math.max(1, Math.min(200, limit))) as Array<Record<string, unknown>>;
  return rows.map(formatGovernanceRow);
}
