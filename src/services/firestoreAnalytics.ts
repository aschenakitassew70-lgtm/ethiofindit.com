import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { MoneyRadarSummary } from '../types/moneyRadar';

const ANALYTICS_DAILY_COLLECTION = 'analytics_daily';
const ANALYTICS_POLICIES_COLLECTION = 'analytics_policies';

const LAST_SYNC_STORAGE_KEY = 'findit_mr_last_fs_sync_v1';

/**
 * Sync compact daily aggregated Money Radar snapshot (ZERO PII) to Firestore
 * strictly when signed in as verified Firebase Admin, throttled to prevent excessive writes.
 */
export async function syncAdminDailyAnalyticsSnapshot(
  summary: MoneyRadarSummary,
  force = false
): Promise<{ synced: boolean; reason?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return { synced: false, reason: 'Firebase Admin sign-in not active.' };
  }

  const now = Date.now();
  try {
    const lastSync = Number(localStorage.getItem(LAST_SYNC_STORAGE_KEY) || '0');
    if (!force && now - lastSync < 5 * 60 * 1000) {
      return { synced: false, reason: 'Throttled (recent sync within 5 minutes).' };
    }
  } catch {
    // ignore storage limits
  }

  const dateKey = (summary.toDate || new Date().toISOString().slice(0, 10)).replace(/[^a-zA-Z0-9_-]/g, '-');
  const payload = {
    date_key: dateKey,
    unique_visitors: Number(summary.liveVisitors.uniqueVisitorsToday || 0),
    total_sessions: Number(summary.liveVisitors.totalSessionsToday || 0),
    page_views: Number(summary.liveVisitors.totalPageViewsToday || 0),
    searches_count: Number(summary.searchIntelligence.totalSearches || 0),
    enquiries_count: Number(summary.behavior.enquirySubmissions || 0),
    confirmed_orders: Number(summary.revenueIntelligence.confirmedSalesCount || 0),
    confirmed_revenue_etb: Number(summary.revenueIntelligence.confirmedTransactionRevenueEtb || 0),
    top_searches_json: JSON.stringify(summary.searchIntelligence.topPhrases.slice(0, 10)).slice(0, 3900),
    top_cities_json: JSON.stringify(summary.geography.ethiopiaCities.slice(0, 10)).slice(0, 1900),
    top_sources_json: JSON.stringify(summary.trafficSources).slice(0, 1900),
    updated_at: new Date().toISOString().slice(0, 64),
  };

  try {
    await setDoc(doc(db, ANALYTICS_DAILY_COLLECTION, dateKey), payload, { merge: true });
    try {
      localStorage.setItem(LAST_SYNC_STORAGE_KEY, String(now));
    } catch {
      // ignore
    }
    return { synced: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${ANALYTICS_DAILY_COLLECTION}/${dateKey}`);
    throw err;
  }
}

export async function syncAdminAnalyticsPolicy(params: {
  retentionDays: number;
  ga4Enabled: boolean;
  dedupeWindowSec?: number;
}): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return false;
  const safeRetention = Math.max(7, Math.min(365, Math.round(params.retentionDays)));
  const safeDedupe = Math.max(1, Math.min(300, Math.round(params.dedupeWindowSec || 5)));
  try {
    await setDoc(
      doc(db, ANALYTICS_POLICIES_COLLECTION, 'default'),
      {
        retention_days: safeRetention,
        ga4_enabled: Boolean(params.ga4Enabled),
        dedupe_window_sec: safeDedupe,
        updated_by_uid: currentUser.uid.slice(0, 128),
        updated_at: new Date().toISOString().slice(0, 64),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${ANALYTICS_POLICIES_COLLECTION}/default`);
    return false;
  }
}

export async function fetchAdminAnalyticsPolicyFromFirestore(): Promise<{
  retention_days: number;
  ga4_enabled: boolean;
  dedupe_window_sec: number;
} | null> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) return null;
  try {
    const snap = await getDoc(doc(db, ANALYTICS_POLICIES_COLLECTION, 'default'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      retention_days: Number(d.retention_days || 90),
      ga4_enabled: Boolean(d.ga4_enabled),
      dedupe_window_sec: Number(d.dedupe_window_sec || 5),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${ANALYTICS_POLICIES_COLLECTION}/default`);
    return null;
  }
}
