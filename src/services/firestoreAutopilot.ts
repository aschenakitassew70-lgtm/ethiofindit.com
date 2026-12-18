import { doc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface OvernightIntelligenceReportDoc {
  report_id: string;
  report_date: string;
  summary_en: string;
  summary_am: string;
  tasks_completed: number;
  tasks_failed: number;
  verified_revenue_etb: number;
  ai_cost_usd: number;
  created_at: string;
}

const DAILY_REPORTS_COLLECTION = 'ai_command_daily_reports';

/**
 * Syncs the "FINDIT ETHIO — OVERNIGHT INTELLIGENCE REPORT" to the existing
 * Firestore `ai_command_daily_reports` collection using verified Firebase Admin auth
 * and strictly conforming to `isValidAiCommandDailyReport` in firestore.rules.
 */
export async function syncOvernightIntelligenceReportToFirestore(
  payload: OvernightIntelligenceReportDoc
): Promise<{ synced: boolean; reason?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return {
      synced: false,
      reason: 'Sign in with Google Admin in Firebase Auth to sync reports directly to Firestore.',
    };
  }

  const safeId = payload.report_id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const sanitizedDoc: OvernightIntelligenceReportDoc = {
    report_id: safeId,
    report_date: String(payload.report_date).slice(0, 32),
    summary_en: String(payload.summary_en || '').slice(0, 2000),
    summary_am: String(payload.summary_am || '').slice(0, 2000),
    tasks_completed: Math.max(0, Math.round(Number(payload.tasks_completed || 0))),
    tasks_failed: Math.max(0, Math.round(Number(payload.tasks_failed || 0))),
    verified_revenue_etb: Number(payload.verified_revenue_etb || 0),
    ai_cost_usd: Math.max(0, Number(payload.ai_cost_usd || 0)),
    created_at: String(payload.created_at || new Date().toISOString()).slice(0, 64),
  };

  try {
    await setDoc(doc(db, DAILY_REPORTS_COLLECTION, safeId), sanitizedDoc, { merge: true });
    return { synced: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${DAILY_REPORTS_COLLECTION}/${safeId}`);
    return {
      synced: false,
      reason: err instanceof Error ? err.message : 'Firestore write denied',
    };
  }
}
