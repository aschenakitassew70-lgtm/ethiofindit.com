import { initOmniverseDatabase, omniverseDb, openReadOnlyMarketplaceDb } from '../db/omniverseDb.ts';
import { getOmniverseRevenueSummary } from '../revenue/zeroDollarRevenueEngine.ts';

export function computeOmniverseAnalyticsSnapshot() {
  initOmniverseDatabase();

  const productsStats = omniverseDb
    .prepare(
      `SELECT
         COUNT(*) as total,
         COALESCE(SUM(CASE WHEN date(created_at) = date('now') THEN 1 ELSE 0 END), 0) as today,
         COALESCE(SUM(CASE WHEN approval_status = 'pending_approval' THEN 1 ELSE 0 END), 0) as pending_approval,
         COALESCE(SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END), 0) as approved
       FROM omniverse_products`
    )
    .get() as { total: number; today: number; pending_approval: number; approved: number };

  const supplierCount = (omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_suppliers').get() as { c: number }).c;

  const prospectPipeline = omniverseDb
    .prepare(
      `SELECT pipeline_stage, COUNT(*) as c
       FROM omniverse_prospects
       GROUP BY pipeline_stage`
    )
    .all() as Array<{ pipeline_stage: string; c: number }>;

  const emailStats = omniverseDb
    .prepare(
      `SELECT
         COUNT(*) as total_drafts,
         COALESCE(SUM(CASE WHEN status = 'awaiting_approval' THEN 1 ELSE 0 END), 0) as awaiting_approval,
         COALESCE(SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END), 0) as sent_count,
         COALESCE(SUM(CASE WHEN reply_status IS NOT NULL AND reply_status != 'unsubscribed' THEN 1 ELSE 0 END), 0) as replies_count
       FROM omniverse_campaigns`
    )
    .get() as { total_drafts: number; awaiting_approval: number; sent_count: number; replies_count: number };

  const leadsStats = omniverseDb
    .prepare(
      `SELECT
         COUNT(*) as total,
         COALESCE(SUM(CASE WHEN status = 'matched' THEN 1 ELSE 0 END), 0) as matched
       FROM omniverse_leads`
    )
    .get() as { total: number; matched: number };

  const taskStats = omniverseDb
    .prepare(
      `SELECT
         COUNT(*) as total,
         COALESCE(SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END), 0) as queued,
         COALESCE(SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END), 0) as running,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) as completed,
         COALESCE(SUM(CASE WHEN status = 'awaiting_approval' THEN 1 ELSE 0 END), 0) as awaiting_approval,
         COALESCE(SUM(CASE WHEN status = 'retry_wait' THEN 1 ELSE 0 END), 0) as retry_wait,
         COALESCE(SUM(CASE WHEN status = 'dead_letter' THEN 1 ELSE 0 END), 0) as dead_letter
       FROM omniverse_tasks`
    )
    .get() as Record<string, number>;

  // Read-only marketplace signals (zero writes to legacy DB)
  let marketplaceSnapshot = {
    approvedProducts: 0,
    verifiedSellers: 0,
    totalInquiries: 0,
    confirmedOrders: 0,
    popularSearches: [] as Array<{ query: string; searches: number }>,
    dailyVisitors: 0,
  };

  const legacyDb = openReadOnlyMarketplaceDb();
  if (legacyDb) {
    try {
      marketplaceSnapshot.approvedProducts = (
        legacyDb.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }
      ).c;
      marketplaceSnapshot.verifiedSellers = (
        legacyDb.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller' AND seller_verified = 1").get() as { c: number }
      ).c;
      marketplaceSnapshot.totalInquiries = (legacyDb.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c;
      marketplaceSnapshot.confirmedOrders = (
        legacyDb.prepare("SELECT COUNT(*) as c FROM orders WHERE payment_status = 'paid'").get() as { c: number }
      ).c;
      marketplaceSnapshot.dailyVisitors = (
        legacyDb
          .prepare("SELECT COUNT(DISTINCT session_id) as c FROM user_events WHERE date(created_at) = date('now')")
          .get() as { c: number }
      ).c;
      marketplaceSnapshot.popularSearches = legacyDb
        .prepare(
          `SELECT query_text as query, COUNT(*) as searches
           FROM user_events
           WHERE event_type IN ('search', 'search_zero_results') AND trim(query_text) != ''
           GROUP BY query_text
           ORDER BY searches DESC
           LIMIT 8`
        )
        .all() as Array<{ query: string; searches: number }>;
    } catch {
      // ignore if schema differs
    } finally {
      legacyDb.close();
    }
  }

  const revenue = getOmniverseRevenueSummary();
  const todayKey = new Date().toISOString().slice(0, 10);

  // Persist real analytics snapshot in omniverse_analytics
  omniverseDb
    .prepare(
      `INSERT INTO omniverse_analytics (metric_date, metric_key, metric_value, dimensions_json)
       VALUES (?, 'daily_snapshot', ?, ?)
       ON CONFLICT(metric_date, metric_key) DO UPDATE SET metric_value = excluded.metric_value, dimensions_json = excluded.dimensions_json`
    )
    .run(
      todayKey,
      revenue.collectedEtb,
      JSON.stringify({
        productsDiscovered: productsStats.total,
        suppliers: supplierCount,
        emailsSent: emailStats.sent_count,
        leadsTotal: leadsStats.total,
        tasksCompleted: taskStats.completed,
      })
    );

  return {
    products: productsStats,
    suppliers: { total: supplierCount },
    prospects: {
      total: prospectPipeline.reduce((acc, r) => acc + r.c, 0),
      byStage: prospectPipeline,
    },
    emails: emailStats,
    leads: leadsStats,
    tasks: taskStats,
    revenue,
    marketplaceSnapshot,
    generatedAt: new Date().toISOString(),
  };
}
