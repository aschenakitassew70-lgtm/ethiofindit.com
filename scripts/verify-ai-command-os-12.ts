import assert from 'node:assert/strict';
import express from 'express';
import { db, initDatabase } from '../src/server/db.ts';
import { initAiTables } from '../src/server/aiEngine.ts';
import { EXECUTIVE_12_AGENT_KEYS, stopAiCommandAutomationScheduler } from '../src/server/aiCommandCenterEngine.ts';
import { registerAiCommandCenterRoutes } from '../src/server/aiCommandCenterRoutes.ts';

async function run() {
  initDatabase();
  initAiTables();

  const app = express();
  app.use(express.json());

  const attachUser = (req: any, _res: any, next: any) => {
    const authHeader = String(req.headers.authorization || '');
    if (authHeader === 'Bearer test-admin-token') {
      req.user = { id: 1, name: 'Admin', email: 'aschenaki.tassew70@gmail.com', role: 'admin', phone: '0716904480' };
    } else if (authHeader === 'Bearer test-buyer-token') {
      req.user = { id: 2, name: 'Buyer Test', email: 'buyer@example.com', role: 'buyer', phone: '0911000000' };
    }
    next();
  };

  const requireRole = (roles: Array<'buyer' | 'seller' | 'admin'>) => (req: any, res: any, next: any) => {
    attachUser(req, res, () => {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }
      if (!roles.includes(req.user.role)) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
      next();
    });
  };

  const noopLimiter = (_req: any, _res: any, next: any) => next();

  registerAiCommandCenterRoutes(app, {
    attachUser,
    requireRole,
    aiLimiter: noopLimiter,
    leadsLimiter: noopLimiter,
  });

  const server = app.listen(0);
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const createdTaskUids: string[] = [];
  const createdReportUids: string[] = [];

  try {
    // 1. Verify all 12 specialized agents exist in overview
    const ovRes = await fetch(`${baseUrl}/api/admin/ai-command/overview`, {
      headers: { Authorization: 'Bearer test-admin-token' },
    });
    assert.equal(ovRes.status, 200);
    const ov = (await ovRes.json()) as {
      agents: Array<{ agent_key: string }>;
      scheduler: { enabled: boolean; intervalMinutes: number };
      metrics: { completedTasksCount: number; pendingTasksCount: number; failedTasksCount: number };
    };
    assert.equal(ov.agents.length, 12, 'Expected exact 12 specialized AI agents');
    const keysSet = new Set(ov.agents.map((a) => a.agent_key));
    for (const k of EXECUTIVE_12_AGENT_KEYS) {
      assert.ok(keysSet.has(k), `Missing specialized agent key: ${k}`);
    }

    // 2. Verify scheduler toggle + interval update
    const schedRes = await fetch(`${baseUrl}/api/admin/ai-command/scheduler`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ enabled: true, intervalMinutes: 45 }),
    });
    assert.equal(schedRes.status, 200);
    const schedData = (await schedRes.json()) as { scheduler: { enabled: boolean; intervalMinutes: number } };
    assert.equal(schedData.scheduler.enabled, true);
    assert.equal(schedData.scheduler.intervalMinutes, 45);

    // Restore 60m default interval cleanly
    await fetch(`${baseUrl}/api/admin/ai-command/scheduler`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ enabled: true, intervalMinutes: 60 }),
    });

    // 3. Enqueue & process a task in the durable 24/7 queue
    const taskRes = await fetch(`${baseUrl}/api/admin/ai-command/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({
        agentKey: 'seo_domination',
        title: 'Audit Amharic SEO coverage for test cycle',
        priority: 2,
        executeNow: true,
      }),
    });
    assert.equal(taskRes.status, 201);
    const taskData = (await taskRes.json()) as {
      task: { task_uid: string };
      processed: Array<{ taskUid: string; status: string }>;
    };
    createdTaskUids.push(taskData.task.task_uid);
    assert.ok(taskData.processed.some((p) => p.taskUid === taskData.task.task_uid && p.status === 'completed'));

    // 4. Execute full 12-agent autonomous cycle + Executive Director report
    const runAllRes = await fetch(`${baseUrl}/api/admin/ai-command/run-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ forceRefresh: false }),
    });
    assert.equal(runAllRes.status, 200);
    const runAllData = (await runAllRes.json()) as {
      results: Array<{ agentKey: string; ok: boolean }>;
      dailyReport: { report_uid: string; summary_en: string; summary_am: string };
      scheduler: { lastCycleAt: string; nextCycleAt: string };
    };
    assert.equal(runAllData.results.length, 12);
    assert.equal(runAllData.results.filter((r) => r.ok).length, 12);
    assert.ok(runAllData.dailyReport.report_uid.startsWith('rep_'));
    createdReportUids.push(runAllData.dailyReport.report_uid);
    assert.ok(runAllData.scheduler.lastCycleAt);
    assert.ok(runAllData.scheduler.nextCycleAt);

    // 5. Public Customer Support AI grounded in real catalog & Ethiopian delivery
    const supportEnRes = await fetch(`${baseUrl}/api/ai-command/support-assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'coffee delivery', language: 'en', city: 'Addis Ababa' }),
    });
    assert.equal(supportEnRes.status, 200);
    const supportEn = (await supportEnRes.json()) as { answer: string; matchedProducts: any[] };
    assert.ok(supportEn.answer.includes('Cash on Delivery'));

    const supportAmRes = await fetch(`${baseUrl}/api/ai-command/support-assist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'ቡና', language: 'am', city: 'Arba Minch' }),
    });
    assert.equal(supportAmRes.status, 200);
    const supportAm = (await supportAmRes.json()) as { answer: string };
    assert.ok(supportAm.answer.includes('FINDIT ETHIO'));

    console.log('12-Agent 24/7 Autonomous OS verification passed cleanly.');
  } finally {
    for (const uid of createdTaskUids) {
      db.prepare('DELETE FROM ai_command_tasks WHERE task_uid = ?').run(uid);
    }
    for (const uid of createdReportUids) {
      db.prepare('DELETE FROM ai_command_daily_reports WHERE report_uid = ?').run(uid);
    }
    stopAiCommandAutomationScheduler();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
