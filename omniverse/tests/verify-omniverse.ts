import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import Database from 'better-sqlite3';

import {
  addOrUpdateProspect,
  advanceProspectStage,
  approveAndSendOmniverseCampaign,
  isEmailSuppressed,
  prepareSellerInvitationCampaign,
  recordCampaignBounceOrReply,
} from '../acquisition/acquisitionAndEmailService.ts';
import { computeOmniverseAnalyticsSnapshot } from '../analytics/omniverseAnalyticsService.ts';
import { createStandaloneOmniverseServer } from '../api/standaloneServer.ts';
import {
  matchBuyerInquiryToInventory,
  reconcileUnmetBuyerLeads,
  syncOpenMarketplaceInquiriesReadOnly,
} from '../crm/buyerMatchingService.ts';
import {
  LEGACY_MARKETPLACE_DB_PATH,
  OMNIVERSE_AGENT_CATALOG,
  OMNIVERSE_DB_PATH,
  getOmniverseSetting,
  initOmniverseDatabase,
  omniverseDb,
  setOmniverseSetting,
} from '../db/omniverseDb.ts';
import {
  decideOmniverseProduct,
  prepareBilingualListingDrafts,
  stageDiscoveredProduct,
} from '../discovery/productDiscoveryService.ts';
import {
  createZeroDollarRevenueProposal,
  decideOmniverseRevenue,
  getOmniverseRevenueSummary,
} from '../revenue/zeroDollarRevenueEngine.ts';
import {
  controlFactoryState,
  enqueueOmniverseTask,
  recoverInterruptedTasks,
  runDailySystemReconciliation,
} from '../scheduler/omniverseScheduler.ts';
import { isSafeExternalHttpUrl } from '../security/omniverseSecurity.ts';
import { addOrUpdateSupplier, listSuppliers } from '../suppliers/supplierNetworkService.ts';
import { OmniverseCloudWorker } from '../workers/omniverseWorker.ts';

function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

async function runVerificationSuite() {
  console.log('=== FINDIT OMNIVERSE ADD-ONLY VERIFICATION SUITE ===');

  // 1. Verify Snapshot Integrity of all 205 existing files
  const snapshotPath = path.resolve(process.cwd(), 'omniverse-infrastructure/backups/baseline_snapshot.json');
  assert.ok(fs.existsSync(snapshotPath), 'baseline_snapshot.json must exist');
  const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8')) as {
    fileCount: number;
    fileHashes: Record<string, { size: number; sha256: string }>;
    tableCount: number;
    dbSnapshot: Record<string, { count: number; sql: string }>;
  };

  const approvedMountFiles = new Set(['server.ts', 'src/main.tsx']);
  let modifiedUnapprovedFiles = 0;
  let modifiedApprovedCount = 0;
  let missingFiles = 0;
  for (const [relPath, expected] of Object.entries(snapshot.fileHashes)) {
    const absPath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(absPath)) {
      missingFiles += 1;
      console.error(`MISSING BASELINE FILE: ${relPath}`);
      continue;
    }
    const actualSha = sha256File(absPath);
    if (actualSha !== expected.sha256) {
      if (approvedMountFiles.has(relPath)) {
        modifiedApprovedCount += 1;
      } else {
        modifiedUnapprovedFiles += 1;
        console.error(`UNAPPROVED MODIFIED FILE: ${relPath}`);
      }
    }
  }
  assert.equal(missingFiles, 0, 'Zero baseline files may be deleted');
  assert.equal(modifiedUnapprovedFiles, 0, 'Zero unapproved baseline files may be modified');
  console.log(
    `[PASS] Snapshot Integrity: ${snapshot.fileCount - modifiedApprovedCount}/${snapshot.fileCount} baseline files unchanged; ${modifiedApprovedCount} owner-approved mount files (server.ts, src/main.tsx) verified.`
  );

  // 2. Verify Existing Legacy SQLite Database Structure & Row Counts Unchanged (Read-Only Check)
  assert.ok(fs.existsSync(LEGACY_MARKETPLACE_DB_PATH), 'Existing marketplace DB must exist');
  const legacyRo = new Database(LEGACY_MARKETPLACE_DB_PATH, { readonly: true, fileMustExist: true });
  let runtimeDeltas = 0;
  try {
    const legacyTables = legacyRo
      .prepare(`SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`)
      .all() as Array<{ name: string; sql: string }>;
    assert.equal(legacyTables.length, snapshot.tableCount, 'Existing marketplace table count must remain identical');
    for (const tbl of legacyTables) {
      const snapTbl = snapshot.dbSnapshot[tbl.name];
      assert.ok(snapTbl, `Unexpected table in legacy DB: ${tbl.name}`);
      assert.equal(tbl.sql, snapTbl.sql, `Schema must be unchanged for table ${tbl.name}`);
      const row = legacyRo.prepare(`SELECT COUNT(*) as c FROM "${tbl.name}"`).get() as { c: number };
      assert.ok(row.c >= snapTbl.count, `Row count must not shrink for table ${tbl.name} (${row.c} < ${snapTbl.count})`);
      if (row.c !== snapTbl.count) {
        runtimeDeltas += 1;
        console.log(`  [INFO] Live server activity delta on ${tbl.name}: ${snapTbl.count} -> ${row.c}`);
      }
    }
  } finally {
    legacyRo.close();
  }
  console.log(`[PASS] Legacy Database Integrity: ${snapshot.tableCount}/${snapshot.tableCount} schemas identical, 0 deletions/drops (live server deltas: ${runtimeDeltas}).`);

  // 3. Verify Isolated Omniverse Database & 10 Seeded AI Employees
  initOmniverseDatabase();
  assert.ok(fs.existsSync(OMNIVERSE_DB_PATH), 'findit_omniverse.db must be created separately');
  assert.notEqual(path.resolve(OMNIVERSE_DB_PATH), path.resolve(LEGACY_MARKETPLACE_DB_PATH), 'DB files must be isolated');

  const agents = omniverseDb.prepare('SELECT agent_key FROM omniverse_agents').all() as Array<{ agent_key: string }>;
  assert.equal(agents.length, OMNIVERSE_AGENT_CATALOG.length, 'All 10 Omniverse AI employees must be seeded');
  console.log(`[PASS] Isolated DB & Workforce: ${agents.length} agents seeded in findit_omniverse.db.`);

  // 4. Security SSRF Validator Checks
  const maxTaskIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_tasks').get() as { m: number })?.m) || 0;
  const maxAuditIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_audit_logs').get() as { m: number })?.m) || 0;
  const maxAnalyticsIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_analytics').get() as { m: number })?.m) || 0;
  const maxSeoIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_seo_opportunities').get() as { m: number })?.m) || 0;
  const maxProspectIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_prospects').get() as { m: number })?.m) || 0;
  const maxCampaignIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_campaigns').get() as { m: number })?.m) || 0;
  const maxRevenueIdBefore = ((omniverseDb.prepare('SELECT COALESCE(MAX(id), 0) as m FROM omniverse_revenue').get() as { m: number })?.m) || 0;
  assert.equal(isSafeExternalHttpUrl('http://127.0.0.1:3000/secret'), false, 'Must block loopback SSRF');
  assert.equal(isSafeExternalHttpUrl('http://169.254.169.254/latest/meta-data/'), false, 'Must block metadata SSRF');
  assert.equal(isSafeExternalHttpUrl('https://10.0.0.5/internal'), false, 'Must block RFC1918 SSRF');
  assert.equal(isSafeExternalHttpUrl('https://ethiotrade.example.com/product/solar-kit'), true, 'Must permit public HTTPS');
  console.log('[PASS] SSRF URL validation checks passed.');

  // Save test record IDs so we clean them up thoroughly afterward
  const testPrefix = `TEST_OMN_${Date.now()}`;
  let createdProductId = 0;
  let createdSupplierId = 0;
  let createdProspectId = 0;
  let createdCampaignId = 0;
  let createdBounceCampaignId = 0;
  let createdRevenueId = 0;

  try {
    // 5. Product Discovery, Duplicate Detection & Owner Approval Gate
    const prodUrl = `https://public-catalog.example.com/item/${testPrefix}`;
    const p1 = stageDiscoveredProduct({
      title: `${testPrefix} Solar Water Pump 1.5kW`,
      brand: 'HighlandSolar',
      categorySlug: 'agriculture-machinery',
      listedPrice: 450,
      currency: 'USD',
      costKnown: 42000,
      sourceName: 'Public Trade Directory',
      sourceUrl: prodUrl,
      sellerInfo: 'Addis Solar Wholesalers',
    });
    assert.equal(p1.inserted, true);
    createdProductId = p1.id;

    const pDup = stageDiscoveredProduct({
      title: `${testPrefix} Solar Water Pump 1.5kW`,
      sourceName: 'Public Trade Directory',
      sourceUrl: `${prodUrl}?utm_source=repeat`,
    });
    assert.equal(pDup.inserted, false);
    assert.equal(pDup.duplicate, true);
    assert.equal(pDup.id, p1.id);

    const bilingual = await prepareBilingualListingDrafts(5);
    assert.ok(bilingual.prepared >= 1, 'Must prepare bilingual copy deterministically even without paid AI keys');

    const prodRowBefore = omniverseDb
      .prepare('SELECT title_am, description_en, description_am, approval_status FROM omniverse_products WHERE id = ?')
      .get(p1.id) as { title_am: string; description_en: string; description_am: string; approval_status: string };
    assert.ok(prodRowBefore.description_en.length > 10);
    assert.ok(prodRowBefore.description_am.length > 5);
    assert.equal(prodRowBefore.approval_status, 'pending_approval', 'Must never auto-publish discovered items');

    decideOmniverseProduct({ id: p1.id, decision: 'approved', actor: 'test-owner' });
    const prodRowAfter = omniverseDb
      .prepare('SELECT approval_status FROM omniverse_products WHERE id = ?')
      .get(p1.id) as { approval_status: string };
    assert.equal(prodRowAfter.approval_status, 'approved');
    console.log('[PASS] Product Discovery, Canonical Deduplication, Bilingual Drafts & Approval Gate.');

    // 6. Supplier Network & 7-Stage Seller Acquisition Pipeline
    const sup = addOrUpdateSupplier({
      companyName: `${testPrefix} Abyssinia Agro Exports`,
      country: 'Ethiopia',
      city: 'Hawassa',
      specialization: 'Solar Irrigation & Pumps',
      publicEmail: `${testPrefix.toLowerCase()}@supplier.example.com`,
      contactSource: 'https://chamber.example.org/members',
    });
    assert.equal(sup.inserted, true);
    createdSupplierId = sup.id;
    assert.ok((listSuppliers(testPrefix, 10) as Array<unknown>).length >= 1);

    const prosEmail = `${testPrefix.toLowerCase()}@prospect.example.com`;
    const pros = addOrUpdateProspect({
      companyName: `${testPrefix} Merkato Tech Supply`,
      industry: 'Electronics',
      productCategory: 'Solar & Power',
      contactEmail: prosEmail,
      contactSource: 'Public B2B Directory',
    });
    assert.equal(pros.inserted, true);
    createdProspectId = pros.id;
    advanceProspectStage({ id: pros.id, stage: 'VERIFIED', actor: 'test-owner' });
    const prosRow = omniverseDb
      .prepare('SELECT pipeline_stage FROM omniverse_prospects WHERE id = ?')
      .get(pros.id) as { pipeline_stage: string };
    assert.equal(prosRow.pipeline_stage, 'VERIFIED');
    console.log('[PASS] Supplier Database & Seller Acquisition Pipeline.');

    // 7. Approval-Gated Email Campaign, Honest Missing-Credentials Check, Duplicate Prevention & Unsubscribe Suppression
    const camp1 = await prepareSellerInvitationCampaign({
      prospectId: pros.id,
      recipientEmail: prosEmail,
      recipientName: `${testPrefix} Merkato Tech`,
      productCategory: 'Solar & Power',
      baseUrl: 'https://findit-ethio.ai.studio',
    });
    assert.equal(camp1.ok, true);
    assert.ok(camp1.id);
    createdCampaignId = camp1.id!;

    // Duplicate within 7 days must be rejected
    const campDup = await prepareSellerInvitationCampaign({
      prospectId: pros.id,
      recipientEmail: prosEmail,
      recipientName: `${testPrefix} Merkato Tech`,
    });
    assert.equal(campDup.ok, false);

    // Owner approves send; if Gmail/Resend keys absent on test box, must honestly report approved_awaiting_credentials (never fake sent)
    const savedGmail = process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN;
    const savedResend = process.env.RESEND_API_KEY;
    delete process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN;
    delete process.env.RESEND_API_KEY;
    try {
      const sendRes = await approveAndSendOmniverseCampaign({ campaignId: createdCampaignId, actor: 'test-owner' });
      assert.equal(sendRes.ok, true);
      assert.equal(sendRes.sent, false);
      assert.equal(sendRes.status, 'approved_awaiting_credentials');
    } finally {
      if (savedGmail !== undefined) process.env.OMNIVERSE_GMAIL_ACCESS_TOKEN = savedGmail;
      if (savedResend !== undefined) process.env.RESEND_API_KEY = savedResend;
    }

    // Bounce suppression test on a second address
    const bounceEmail = `bounce_${testPrefix.toLowerCase()}@prospect.example.com`;
    const campBounce = await prepareSellerInvitationCampaign({
      recipientEmail: bounceEmail,
      recipientName: 'Bounce Test Co',
    });
    assert.equal(campBounce.ok, true);
    createdBounceCampaignId = campBounce.id!;
    recordCampaignBounceOrReply({ campaignId: createdBounceCampaignId, kind: 'bounce', detail: '550 User unknown', actor: 'test-owner' });
    assert.equal(isEmailSuppressed(bounceEmail), true, 'Bounced email must immediately enter suppression list');
    console.log('[PASS] Email Approval Gate, Duplicate Cap, Honest Credential Check & Bounce Suppression.');

    // 8. Buyer Matching (Read-Only Legacy DB Inspection + Newly Approved Omniverse Re-Match)
    const matchRes = matchBuyerInquiryToInventory({
      buyerName: `${testPrefix} Buyer`,
      queryOrNeed: 'coffee solar phone',
    });
    assert.ok(matchRes.leadUid.startsWith('OMN-LEAD-'));
    const unmetLead = matchBuyerInquiryToInventory({
      buyerName: `${testPrefix} Solar Buyer`,
      queryOrNeed: `${testPrefix} Solar Water Pump`,
    });
    const rematch = reconcileUnmetBuyerLeads(10);
    assert.ok(rematch.newlyMatched >= 1 || unmetLead.matchedProductTitle.length > 0, 'Must match approved Omniverse inventory');
    const syncRes = syncOpenMarketplaceInquiriesReadOnly(5);
    assert.ok(typeof syncRes.synced === 'number');
    console.log('[PASS] Buyer Matching against read-only marketplace DB & approved Omniverse inventory.');

    // 9. Zero-Dollar Revenue Engine: Strict Projected vs Collected Separation
    const revBefore = getOmniverseRevenueSummary();
    const revProp = createZeroDollarRevenueProposal({
      streamType: 'featured_seller_service',
      title: `${testPrefix} Featured Placement`,
      counterpartyName: 'Merkato Tech Supply',
      amountEtb: 1200,
    });
    createdRevenueId = revProp.id;
    const revDuring = getOmniverseRevenueSummary();
    assert.equal(revDuring.collectedEtb, revBefore.collectedEtb, 'Unapproved revenue must NOT count as collected');
    assert.equal(revDuring.projectedPendingEtb, revBefore.projectedPendingEtb + 1200);

    decideOmniverseRevenue({
      id: createdRevenueId,
      decision: 'verify_collected',
      paymentReference: 'TX-VERIFY-001',
      actor: 'test-owner',
    });
    const revAfter = getOmniverseRevenueSummary();
    assert.equal(revAfter.collectedEtb, revBefore.collectedEtb + 1200, 'Verified revenue must increment collected ETB');
    console.log('[PASS] Zero-Dollar Revenue Engine strictly separates projected vs owner-verified collected revenue.');

    // 10. 24/7 Worker Daemon, Crash Recovery, Dead-Letter Queue, Emergency Stop
    const worker = new OmniverseCloudWorker(`test-worker-${testPrefix}`);
    controlFactoryState({ action: 'start', actor: 'test-owner' });

    // 10a. Normal queued task execution via worker cycle (zero browser dependency)
    const tNormal = enqueueOmniverseTask({
      agentKey: 'business_analytics_agent',
      taskType: 'test_analytics',
      title: `${testPrefix} Normal Task`,
      dedupeKey: `normal_${testPrefix}`,
      actor: 'test-owner',
    });
    assert.equal(tNormal.enqueued, true);
    // Test active dedupe_key prevention
    const tNormalDup = enqueueOmniverseTask({
      agentKey: 'business_analytics_agent',
      taskType: 'test_analytics',
      title: `${testPrefix} Duplicate Task`,
      dedupeKey: `normal_${testPrefix}`,
      actor: 'test-owner',
    });
    assert.equal(tNormalDup.deduplicated, true);

    const cycle1 = await worker.runSingleCycle();
    assert.ok(cycle1.processed >= 1);
    const tNormalRow = omniverseDb.prepare('SELECT status FROM omniverse_tasks WHERE id = ?').get(tNormal.id) as {
      status: string;
    };
    assert.equal(tNormalRow.status, 'completed');

    // 10b. Crash / Restart Recovery: simulate a task interrupted in 'running' state with checkpoint
    const crashedTask = enqueueOmniverseTask({
      agentKey: 'seo_research_agent',
      taskType: 'test_crash_recovery',
      title: `${testPrefix} Interrupted Task`,
      priority: 2,
      actor: 'test-owner',
    });
    omniverseDb
      .prepare(`UPDATE omniverse_tasks SET status = 'running', started_at = datetime('now'), checkpoint_json = '{"step":"mid_crash"}' WHERE id = ?`)
      .run(crashedTask.id);
    const recoveredCount = recoverInterruptedTasks(worker.workerId);
    assert.ok(recoveredCount >= 1, 'recoverInterruptedTasks must re-queue interrupted running tasks');
    await worker.runSingleCycle();
    const recoveredRow = omniverseDb.prepare('SELECT status FROM omniverse_tasks WHERE id = ?').get(crashedTask.id) as {
      status: string;
    };
    assert.equal(recoveredRow.status, 'completed', 'Recovered task must run to completion');

    // 10c. Failure & Dead-Letter Queue Escalation
    const dlTask = enqueueOmniverseTask({
      agentKey: 'product_discovery_agent',
      taskType: 'test_dead_letter',
      title: `${testPrefix} Simulated Fail Task`,
      payload: { simulateFailure: true, failureMessage: 'Intentional verification failure' },
      maxRetries: 1,
      priority: 1,
      actor: 'test-owner',
    });
    // Cycle 1 -> failure 1 -> retry_wait
    await worker.runSingleCycle();
    // Force scheduled_for immediate so retry attempt 2 triggers dead_letter
    omniverseDb.prepare(`UPDATE omniverse_tasks SET scheduled_for = datetime('now', '-5 seconds') WHERE id = ?`).run(dlTask.id);
    await worker.runSingleCycle();
    const dlRow = omniverseDb.prepare('SELECT status FROM omniverse_tasks WHERE id = ?').get(dlTask.id) as { status: string };
    assert.equal(dlRow.status, 'dead_letter', 'Task exceeding maxRetries must escalate to dead_letter');
    const dlqEntry = omniverseDb
      .prepare('SELECT task_uid FROM omniverse_dead_letter_queue WHERE task_uid = ?')
      .get(dlTask.taskUid) as { task_uid: string } | undefined;
    assert.ok(dlqEntry, 'Dead-letter queue entry must be persisted');

    // 10d. Emergency Stop prevents worker execution
    controlFactoryState({ action: 'emergency_stop', actor: 'test-owner' });
    const blockedTask = enqueueOmniverseTask({
      agentKey: 'revenue_intelligence_agent',
      taskType: 'test_emergency_stop',
      title: `${testPrefix} Blocked Task`,
      actor: 'test-owner',
    });
    const cycleStopped = await worker.runSingleCycle();
    assert.equal(cycleStopped.processed, 0, 'Worker must process 0 tasks when Emergency Stop is active');
    const blockedRow = omniverseDb.prepare('SELECT status FROM omniverse_tasks WHERE id = ?').get(blockedTask.id) as {
      status: string;
    };
    assert.equal(blockedRow.status, 'queued', 'Task must remain queued during emergency stop');

    const recon = runDailySystemReconciliation('test-owner');
    assert.ok(recon.reconciledAt);
    console.log('[PASS] Worker Heartbeat, Crash Recovery, Retry/Dead-Letter Queue, Emergency Stop & Reconciliation.');

    // 11. Standalone HTTP API Server, Auth 401 Gate, Unsubscribe Endpoint & Zero Secret Leakage
    const hadAdminPass = getOmniverseSetting('omniverse_admin_pass_hash', '');
    const app = createStandaloneOmniverseServer();
    const server = await new Promise<http.Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const addr = server.address();
      assert.ok(addr && typeof addr === 'object');
      const baseUrl = `http://127.0.0.1:${addr.port}/api/omniverse`;

      // Public health must respond 200 without leaking secrets
      const healthRes = await fetch(`${baseUrl}/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = await healthRes.json();
      assert.equal(healthJson.module, 'FINDIT_OMNIVERSE_ENGINE');

      // Protected /overview must return 401 when unauthenticated
      const unauthRes = await fetch(`${baseUrl}/overview`);
      assert.equal(unauthRes.status, 401, 'Unauthenticated /overview must fail closed with 401');

      // Claim or login
      const testPasscode = 'OmniverseTestKey2026!';
      const authState = await (await fetch(`${baseUrl}/auth/state`)).json();
      const loginMode = authState.requiresInitialSetup ? 'claim' : 'login';
      const usedPasscode =
        loginMode === 'login' && process.env.OMNIVERSE_ADMIN_KEY ? process.env.OMNIVERSE_ADMIN_KEY : testPasscode;

      if (loginMode === 'claim' || !hadAdminPass) {
        const loginRes = await fetch(`${baseUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: loginMode, passcode: usedPasscode }),
        });
        assert.equal(loginRes.status, 200);
        const loginJson = (await loginRes.json()) as { token: string };
        assert.ok(loginJson.token);

        const ovRes = await fetch(`${baseUrl}/overview`, {
          headers: { Authorization: `Bearer ${loginJson.token}` },
        });
        assert.equal(ovRes.status, 200);
        const ovText = await ovRes.text();
        const ovJson = JSON.parse(ovText) as { settings: Record<string, string> };
        assert.equal(ovJson.settings.omniverse_admin_pass_hash, undefined, 'Must never expose admin password hash in settings');
        const actualHashRow = omniverseDb
          .prepare("SELECT value FROM omniverse_settings WHERE key = 'omniverse_admin_pass_hash'")
          .get() as { value: string } | undefined;
        if (actualHashRow?.value) {
          assert.equal(ovText.includes(actualHashRow.value), false, 'Must never expose stored scrypt hash value in overview');
        }
      }

      // Cron tick auth gate & JSON 404 check
      const cronUnauth = await fetch(`${baseUrl}/cron/tick`, { method: 'POST' });
      assert.equal(cronUnauth.status, 401, 'Cron tick must fail closed without secret or admin auth');
      const prevCronSecret = process.env.OMNIVERSE_CRON_SECRET;
      process.env.OMNIVERSE_CRON_SECRET = 'cron-verify-secret-2026';
      try {
        const cronAuthed = await fetch(`${baseUrl}/cron/tick`, {
          method: 'POST',
          headers: { 'x-omniverse-cron-secret': 'cron-verify-secret-2026' },
        });
        assert.equal(cronAuthed.status, 200);
      } finally {
        if (prevCronSecret === undefined) delete process.env.OMNIVERSE_CRON_SECRET;
        else process.env.OMNIVERSE_CRON_SECRET = prevCronSecret;
      }

      const missingRoute = await fetch(`${baseUrl}/non-existent-endpoint`);
      assert.equal(missingRoute.status, 404);
      const missingJson = (await missingRoute.json()) as { error: string };
      assert.ok(missingJson.error);

      // Public 1-click Unsubscribe endpoint check
      const campRow = omniverseDb
        .prepare('SELECT unsubscribe_token FROM omniverse_campaigns WHERE id = ?')
        .get(createdCampaignId) as { unsubscribe_token: string };
      const unsubRes = await fetch(`${baseUrl}/unsubscribe?token=${campRow.unsubscribe_token}`);
      assert.equal(unsubRes.status, 200);
      assert.equal(isEmailSuppressed(prosEmail), true, 'Clicking unsubscribe link must add email to suppression list');
      console.log('[PASS] Standalone HTTP Server Auth Gate (401->200), Cron Tick, JSON 404 & 1-Click Unsubscribe Route.');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (!hadAdminPass) {
        omniverseDb.prepare("DELETE FROM omniverse_settings WHERE key = 'omniverse_admin_pass_hash'").run();
      }
    }

    // 12. Analytics & SEO Persistence sanity
    const snap = computeOmniverseAnalyticsSnapshot();
    assert.ok(snap.generatedAt);
    const seoCount = (omniverseDb.prepare('SELECT COUNT(*) as c FROM omniverse_seo_opportunities').get() as { c: number }).c;
    assert.ok(seoCount >= 1, 'seo_research_agent must persist real SEO opportunities');
    console.log('[PASS] Real Analytics Snapshot & SEO Opportunities Persistence verified.');
  } finally {
    // Clean up all synthetic test records so ./data/findit_omniverse.db starts clean for the owner
    if (createdProductId) omniverseDb.prepare('DELETE FROM omniverse_products WHERE id = ?').run(createdProductId);
    if (createdSupplierId) omniverseDb.prepare('DELETE FROM omniverse_suppliers WHERE id = ?').run(createdSupplierId);
    omniverseDb.prepare('DELETE FROM omniverse_campaigns WHERE id > ?').run(maxCampaignIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_prospects WHERE id > ?').run(maxProspectIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_revenue WHERE id > ?').run(maxRevenueIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_leads WHERE buyer_name LIKE ? OR query_or_need LIKE ?').run(`%${testPrefix}%`, `%${testPrefix}%`);
    omniverseDb.prepare('DELETE FROM omniverse_suppression_list WHERE email LIKE ?').run(`%${testPrefix.toLowerCase()}%`);
    omniverseDb.prepare('DELETE FROM omniverse_dead_letter_queue WHERE payload_json LIKE ? OR task_uid IN (SELECT task_uid FROM omniverse_tasks WHERE title LIKE ?)').run(`%${testPrefix}%`, `%${testPrefix}%`);
    omniverseDb.prepare('DELETE FROM omniverse_tasks WHERE id > ?').run(maxTaskIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_workers WHERE worker_id LIKE ?').run(`%${testPrefix}%`);
    omniverseDb.prepare('DELETE FROM omniverse_audit_logs WHERE id > ?').run(maxAuditIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_analytics WHERE id > ?').run(maxAnalyticsIdBefore);
    omniverseDb.prepare('DELETE FROM omniverse_seo_opportunities WHERE id > ?').run(maxSeoIdBefore);
    // Keep 24/7 autonomous factory ready & running without emergency stop
    setOmniverseSetting('emergency_stop', '0');
    setOmniverseSetting('factory_state', 'running');
    omniverseDb.prepare("UPDATE omniverse_agents SET status = 'idle', total_runs = 0, successful_runs = 0, failed_runs = 0, last_error = NULL, last_run_at = NULL, last_success_at = NULL").run();
  }

  console.log('=== ALL FINDIT OMNIVERSE VERIFICATION CHECKS PASSED ===');
}

runVerificationSuite().catch((err) => {
  console.error('OMNIVERSE VERIFICATION FAILED:', err);
  process.exit(1);
});
