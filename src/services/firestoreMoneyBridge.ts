import { doc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface FirestoreMoneyBridgeRequestInput {
  request_uid: string;
  product_or_service: string;
  description?: string;
  country: string;
  delivery_destination: string;
  budget_amount?: number;
  budget_currency: 'ETB' | 'USD' | 'EUR';
  quantity: number;
  preferred_delivery_date?: string;
  contact_info: string;
  language?: 'en' | 'am';
  attachment_url?: string;
  consent_granted: boolean;
  created_at?: string;
}

export async function syncMoneyBridgeRequestToFirestore(
  input: FirestoreMoneyBridgeRequestInput
): Promise<{ synced: boolean; reason?: string }> {
  const safeId = input.request_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const payload: Record<string, unknown> = {
    request_uid: safeId,
    product_or_service: String(input.product_or_service || '').trim().slice(0, 240),
    description: String(input.description || '').trim().slice(0, 2500),
    country: String(input.country || 'Ethiopia').trim().slice(0, 80),
    delivery_destination: String(input.delivery_destination || 'Addis Ababa').trim().slice(0, 160),
    budget_amount: Math.max(0, Number(input.budget_amount) || 0),
    budget_currency: ['ETB', 'USD', 'EUR'].includes(input.budget_currency) ? input.budget_currency : 'ETB',
    quantity: Math.max(1, Math.floor(Number(input.quantity) || 1)),
    preferred_delivery_date: String(input.preferred_delivery_date || '').trim().slice(0, 40),
    contact_info: String(input.contact_info || '').trim().slice(0, 160),
    language: input.language === 'am' ? 'am' : 'en',
    attachment_url: String(input.attachment_url || '').trim().slice(0, 1000),
    pipeline_stage: 'NEW REQUEST',
    consent_granted: Boolean(input.consent_granted),
    created_at: String(input.created_at || new Date().toISOString()).slice(0, 64),
  };

  if (auth.currentUser?.uid) {
    payload.buyer_uid = auth.currentUser.uid;
  }

  try {
    await setDoc(doc(db, 'money_bridge_requests', safeId), payload);
    return { synced: true };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `money_bridge_requests/${safeId}`);
    } catch {
      // Non-fatal fallback: SQLite backend persists authoritatively even if client Firestore is offline
    }
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore write unavailable',
    };
  }
}

export async function syncAdminOpsSnapshotToFirestore(params: {
  agents: Array<{
    agent_key: string;
    display_name: string;
    status: string;
    runs_today: number;
    errors_today: number;
    last_run_at?: string;
    last_summary?: string;
  }>;
  logs: Array<{
    log_uid: string;
    agent_key: string;
    agent_name?: string;
    task_name: string;
    data_source?: string;
    execution_status: string;
    result_summary?: string;
    failure_reason?: string;
    created_at: string;
  }>;
}): Promise<{ synced: boolean; count: number; reason?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return {
      synced: false,
      count: 0,
      reason: 'Sign in with verified Admin Google account to sync 24/7 telemetry directly to Firestore.',
    };
  }

  let count = 0;
  try {
    for (const agent of params.agents.slice(0, 10)) {
      const safeKey = agent.agent_key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      const docData = {
        agent_key: safeKey,
        display_name: String(agent.display_name || '').slice(0, 120),
        status: ['live', 'paused', 'stopped', 'error', 'standby'].includes(agent.status) ? agent.status : 'standby',
        runs_today: Math.max(0, Math.floor(Number(agent.runs_today) || 0)),
        errors_today: Math.max(0, Math.floor(Number(agent.errors_today) || 0)),
        last_run_at: String(agent.last_run_at || '').slice(0, 64),
        last_summary: String(agent.last_summary || '').slice(0, 1000),
      };
      await setDoc(doc(db, 'ops_agents', safeKey), docData, { merge: true });
      count += 1;
    }

    for (const log of params.logs.slice(0, 15)) {
      const safeLogId = log.log_uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
      const logDoc = {
        log_uid: safeLogId,
        agent_key: String(log.agent_key || '').slice(0, 64),
        agent_name: String(log.agent_name || '').slice(0, 120),
        task_name: String(log.task_name || '').slice(0, 200),
        data_source: String(log.data_source || '').slice(0, 160),
        execution_status: ['ok', 'warning', 'error', 'skipped', 'awaiting_approval'].includes(log.execution_status)
          ? log.execution_status
          : 'ok',
        result_summary: String(log.result_summary || '').slice(0, 1000),
        failure_reason: String(log.failure_reason || '').slice(0, 500),
        created_at: String(log.created_at || new Date().toISOString()).slice(0, 64),
      };
      await setDoc(doc(db, 'ops_activity_logs', safeLogId), logDoc, { merge: true });
      count += 1;
    }

    return { synced: true, count };
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, 'ops_agents');
    } catch {
      // Return diagnostic gracefully
    }
    return {
      synced: false,
      count,
      reason: err instanceof Error ? err.message : 'Firestore Admin sync blocked',
    };
  }
}
