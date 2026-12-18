import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { db, hashToken, initDatabase } from '../src/server/db.ts';
import { selectModelForTask } from '../src/server/aiEngine.ts';
import {
  classifyActionCategory,
  executeAuthorizedAction,
  submitAuthorizationRequest,
  decideAuthorizationRequest,
} from '../src/server/governanceGateway.ts';
import { queryScopedKnowledge, recordKnowledgeEntry, verifyKnowledgeEntry } from '../src/server/knowledgeEngine.ts';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

async function main() {
  initDatabase();
  const createdIds = {
    tokens: [] as string[],
    govRequests: [] as string[],
    knowledgeEntries: [] as string[],
    workflows: [] as string[],
    findings: [] as string[],
    snapshots: [] as string[],
    testUserEmail: `verify_buyer_${Date.now()}@test.local`,
  };

  let createdAdminId: number | null = null;

  try {
    console.log('1. Verifying AI model task routing...');
    assert.equal(selectModelForTask('gemini', 'research_analysis', ['gemini-4-hydrogen', 'gemini-4-neon']), 'gemini-4-hydrogen');
    assert.equal(selectModelForTask('openai', 'architecture_forecast', ['gpt-4o-mini', 'gpt-4o']), 'gpt-4o');
    assert.equal(selectModelForTask('openai', 'quick_tag', ['gpt-4o-mini', 'gpt-4o']), 'gpt-4o-mini');
    assert.equal(selectModelForTask('anthropic', 'workflow_review', ['claude-sonnet-4-20250514']), 'claude-sonnet-4-20250514');

    console.log('2. Verifying Category A/B/C Governance Gateway & Category C approval block...');
    assert.equal(classifyActionCategory('read_only_research', 'scan_catalog'), 'A');
    assert.equal(classifyActionCategory('internal_drafts', 'prepare_draft'), 'B');
    assert.equal(classifyActionCategory('payments', 'release_payout'), 'C');
    assert.equal(classifyActionCategory('public_publishing', 'publish_article'), 'C');

    let adminRow = db.prepare("SELECT id, email FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as
      | { id: number; email: string }
      | undefined;
    if (!adminRow) {
      const tempEmail = `verify_admin_${Date.now()}@test.local`;
      const ins = db
        .prepare(
          `INSERT INTO users (name, email, password_hash, role, phone, city, country)
           VALUES ('Verify Admin', ?, ?, 'admin', '0900094852', 'Arba Minch', 'Ethiopia')`
        )
        .run(tempEmail, hashToken('ephemeral-only'));
      createdAdminId = Number(ins.lastInsertRowid);
      adminRow = { id: createdAdminId, email: tempEmail };
    }
    assert.ok(adminRow, 'Admin user must exist');

    const catCReq = submitAuthorizationRequest({
      protectedDomain: 'external_messaging',
      actionType: 'send_seller_invite',
      actionTitle: 'Test Category C Gate Verification',
      requestedByUserId: adminRow.id,
      requestedByAgent: 'verify_script',
    });
    createdIds.govRequests.push(catCReq.request_id);
    assert.equal(catCReq.action_category, 'C');
    assert.equal(catCReq.status, 'pending_approval');

    assert.throws(
      () => executeAuthorizedAction({ requestId: catCReq.request_id, executedByUserId: adminRow.id }),
      /cannot execute without explicit human admin approval/i
    );

    const approvedCatC = decideAuthorizationRequest({
      requestId: catCReq.request_id,
      decision: 'approve',
      adminUserId: adminRow.id,
      notes: 'Verified by automated suite',
    });
    assert.equal(approvedCatC.status, 'approved');
    assert.equal(approvedCatC.approved_by_user_id, adminRow.id);

    const executedCatC = executeAuthorizedAction({
      requestId: catCReq.request_id,
      executedByUserId: adminRow.id,
    });
    assert.equal(executedCatC.status, 'executed');
    assert.equal(executedCatC.executed_by_user_id, adminRow.id);

    console.log('3. Verifying Knowledge Engine verification separation & role scoping...');
    const aiKnowledge = recordKnowledgeEntry({
      knowledgeType: 'business_opportunity',
      title: 'Test Unverified Hypothesis',
      content: 'Unverified hypothesis for Arba Minch solar pumps.',
      verificationStatus: 'unverified_ai_output',
      accessScope: 'public_catalog',
      createdBy: 'verify_script',
    });
    createdIds.knowledgeEntries.push(aiKnowledge.entry_id);

    const buyerBefore = queryScopedKnowledge({ role: 'buyer', query: 'Test Unverified Hypothesis' });
    assert.equal(buyerBefore.length, 0, 'Unverified AI output must never leak to non-admin roles');

    const adminBefore = queryScopedKnowledge({ role: 'admin', query: 'Test Unverified Hypothesis' });
    assert.equal(adminBefore.length, 1, 'Admin must see unverified AI output for review');

    const verifiedKnow = verifyKnowledgeEntry({
      entryId: aiKnowledge.entry_id,
      verificationStatus: 'human_reviewed',
      verifiedByUserId: adminRow.id,
    });
    assert.equal(verifiedKnow.verification_status, 'human_reviewed');

    const buyerAfter = queryScopedKnowledge({ role: 'buyer', query: 'Test Unverified Hypothesis' });
    assert.equal(buyerAfter.length, 1, 'Public catalog knowledge is visible once human_reviewed');

    console.log('4. Verifying live HTTP RBAC (401 unauthenticated / 403 non-admin)...');
    const unauthOverview = await fetch(`${BASE_URL}/api/admin/architecture/overview`);
    assert.equal(unauthOverview.status, 401);

    const unauthBackup = await fetch(`${BASE_URL}/api/admin/backup`);
    assert.equal(unauthBackup.status, 401);

    // Register disposable buyer user to test 403 RBAC
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Verify Buyer',
        email: createdIds.testUserEmail,
        password: 'TestPassword123!',
        phone: '0911000099',
        role: 'buyer',
      }),
    });
    assert.equal(regRes.status, 201, 'Buyer registration should succeed');
    const regJson = (await regRes.json()) as { token: string };
    const buyerArchRes = await fetch(`${BASE_URL}/api/admin/architecture/overview`, {
      headers: { Authorization: `Bearer ${regJson.token}` },
    });
    assert.equal(buyerArchRes.status, 403, 'Buyer must be denied admin architecture endpoint');

    console.log('5. Verifying Admin Architecture Overview, Market Simulation, and Directive 9 Workflow...');
    const adminRawToken = crypto.randomBytes(32).toString('hex');
    const adminTokenHash = hashToken(adminRawToken);
    createdIds.tokens.push(adminTokenHash);
    db.prepare(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', '+1 hour'))`).run(
      adminTokenHash,
      adminRow.id
    );

    const overviewRes = await fetch(`${BASE_URL}/api/admin/architecture/overview`, {
      headers: { Authorization: `Bearer ${adminRawToken}` },
    });
    assert.equal(overviewRes.status, 200);
    const overview = (await overviewRes.json()) as {
      modules: Array<{ index: number; id: string }>;
      expansionPolicies: Array<{ regionCode: string }>;
      defaultForecast: { measuredBaseline: { approvedProducts: number }; assumptionEstimate: Record<string, unknown> };
    };
    assert.equal(overview.modules.length, 12, 'Must expose all 12 modular engines');
    assert.deepEqual(
      overview.expansionPolicies.map((p) => p.regionCode),
      ['ET', 'KE', 'UG', 'GLOBAL']
    );
    assert.ok(overview.defaultForecast.measuredBaseline.approvedProducts > 0);
    assert.ok(overview.defaultForecast.assumptionEstimate);

    const forecastRes = await fetch(`${BASE_URL}/api/admin/architecture/forecast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({ geoFocus: 'arba_minch', horizonDays: 60, growthAssumptionPct: 25 }),
    });
    assert.equal(forecastRes.status, 200);
    const forecastJson = (await forecastRes.json()) as {
      forecast: { horizonDays: number; growthAssumptionPct: number; measuredBaseline: { approvedProducts: number } };
    };
    assert.equal(forecastJson.forecast.horizonDays, 60);
    assert.equal(forecastJson.forecast.growthAssumptionPct, 25);
    assert.equal(
      forecastJson.forecast.measuredBaseline.approvedProducts,
      overview.defaultForecast.measuredBaseline.approvedProducts
    );

    const wfStartRes = await fetch(`${BASE_URL}/api/admin/architecture/workflows/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({
        requestTitle: 'Verify Directive 9 Solar Expansion',
        geoFocus: 'arba_minch',
        targetCategory: 'industrial-equipment',
      }),
    });
    assert.equal(wfStartRes.status, 201);
    const wfStartJson = (await wfStartRes.json()) as {
      workflow: {
        workflow_id: string;
        current_stage: string;
        status: string;
        research_finding_id: string;
        snapshot_id: string;
        governance_request_id: string;
        next_action_payload: { knowledgeEntryId?: string };
      };
    };
    const wf = wfStartJson.workflow;
    createdIds.workflows.push(wf.workflow_id);
    if (wf.research_finding_id) createdIds.findings.push(wf.research_finding_id);
    if (wf.snapshot_id) createdIds.snapshots.push(wf.snapshot_id);
    if (wf.governance_request_id) createdIds.govRequests.push(wf.governance_request_id);
    if (wf.next_action_payload?.knowledgeEntryId) {
      createdIds.knowledgeEntries.push(wf.next_action_payload.knowledgeEntryId);
    }

    assert.equal(wf.current_stage, 'HUMAN_REVIEW');
    assert.equal(wf.status, 'awaiting_human_review');

    const wfApproveRes = await fetch(`${BASE_URL}/api/admin/architecture/workflows/${wf.workflow_id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminRawToken}`,
      },
      body: JSON.stringify({ decision: 'approve', notes: 'Approved in verification test' }),
    });
    assert.equal(wfApproveRes.status, 200);
    const wfApproved = (await wfApproveRes.json()) as {
      workflow: {
        current_stage: string;
        status: string;
        execution_log: Array<{ stage: string }>;
      };
    };
    assert.equal(wfApproved.workflow.current_stage, 'EXECUTION_LOG');
    assert.equal(wfApproved.workflow.status, 'completed');
    assert.ok(wfApproved.workflow.execution_log.some((e) => e.stage === 'APPROVED_NEXT_ACTION'));
    assert.ok(wfApproved.workflow.execution_log.some((e) => e.stage === 'EXECUTION_LOG'));

    console.log('6. Verifying Backup Export endpoint...');
    const backupRes = await fetch(`${BASE_URL}/api/admin/backup`, {
      headers: { Authorization: `Bearer ${adminRawToken}` },
    });
    assert.equal(backupRes.status, 200);
    const backupJson = (await backupRes.json()) as { exportedAt?: string; counts?: { products: number } };
    assert.ok(backupJson.exportedAt);
    assert.ok((backupJson.counts?.products || 0) > 0);

    console.log('ALL 2036 ARCHITECTURE VERIFICATION CHECKS PASSED!');
  } finally {
    // Clean up all ephemeral test records cleanly
    for (const tok of createdIds.tokens) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tok);
    }
    for (const wfId of createdIds.workflows) {
      db.prepare('DELETE FROM workflow_runs WHERE workflow_id = ?').run(wfId);
      db.prepare('DELETE FROM fie_agent_messages WHERE correlation_id = ?').run(wfId);
      db.prepare('DELETE FROM knowledge_entries WHERE source_ref = ?').run(wfId);
      db.prepare("DELETE FROM fie_seller_leads WHERE invitation_draft_en LIKE '%' || ? || '%'").run(wfId);
    }
    for (const govId of createdIds.govRequests) {
      db.prepare('DELETE FROM governance_authorizations WHERE request_id = ?').run(govId);
    }
    for (const knowId of createdIds.knowledgeEntries) {
      db.prepare('DELETE FROM knowledge_entries WHERE entry_id = ?').run(knowId);
    }
    for (const fid of createdIds.findings) {
      db.prepare('DELETE FROM fie_research_findings WHERE finding_id = ?').run(fid);
    }
    for (const sid of createdIds.snapshots) {
      db.prepare('DELETE FROM intelligence_opportunities WHERE snapshot_id = ?').run(sid);
      db.prepare('DELETE FROM intelligence_snapshots WHERE snapshot_id = ?').run(sid);
    }
    db.prepare('DELETE FROM users WHERE email = ?').run(createdIds.testUserEmail);
    if (createdAdminId) {
      db.prepare('DELETE FROM users WHERE id = ?').run(createdAdminId);
    }
    db.prepare("DELETE FROM audit_logs WHERE details LIKE '%verify%' OR action LIKE 'directive9_workflow%' OR target_id LIKE 'wf_%' OR target_id LIKE 'gov_%' OR action LIKE 'knowledge_%' OR action LIKE 'governance_%'").run();
  }
}

main().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
