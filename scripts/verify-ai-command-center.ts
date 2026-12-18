import assert from 'node:assert/strict';
import express from 'express';
import { db, initDatabase } from '../src/server/db.ts';
import { initAiTables } from '../src/server/aiEngine.ts';
import { registerAiCommandCenterRoutes } from '../src/server/aiCommandCenterRoutes.ts';

async function run() {
  initDatabase();
  initAiTables();

  const app = express();
  app.use(express.json());

  const attachUser = (req: any, _res: any, next: any) => {
    const authHeader = String(req.headers.authorization || '');
    if (authHeader === 'Bearer test-admin-token') {
      req.user = { id: 1, name: 'Admin', email: 'aschenakitassew69@gmail.com', role: 'admin', phone: '0716904480' };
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

  try {
    // 1. Public transparent fees
    const feesRes = await fetch(`${baseUrl}/api/ai-command/public-fees`);
    assert.equal(feesRes.status, 200);
    const feesData = (await feesRes.json()) as { fees: any[] };
    assert.ok(feesData.fees.length >= 7, 'Expected >= 7 transparent fee items');

    // 2. Consent enforcement on buyer requests
    const badReqRes = await fetch(`${baseUrl}/api/ai-command/buyer-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        buyerName: 'Abebe',
        buyerContact: '+251911223344',
        productQuery: 'Solar Inverter',
        quantity: 2,
        consentGranted: false,
      }),
    });
    assert.equal(badReqRes.status, 400, 'Must reject buyer request without consent');

    // 3. Valid consented buyer request -> auto supplier matching
    const goodReqRes = await fetch(`${baseUrl}/api/ai-command/buyer-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-buyer-token' },
      body: JSON.stringify({
        buyerName: 'Abebe Bekele',
        buyerContact: '+251911223344',
        city: 'Addis Ababa',
        productQuery: 'Coffee',
        quantity: 5,
        targetBudgetEtb: 5000,
        consentGranted: true,
      }),
    });
    assert.equal(goodReqRes.status, 201);
    const goodReqData = (await goodReqRes.json()) as { request: { request_uid: string }; matchedOffers: any[] };
    assert.ok(goodReqData.request.request_uid.startsWith('breq_'));

    // 4. Unauthenticated / buyer access to admin endpoints blocked
    const unauthAdmin = await fetch(`${baseUrl}/api/admin/ai-command/overview`);
    assert.equal(unauthAdmin.status, 401);
    const buyerAdmin = await fetch(`${baseUrl}/api/admin/ai-command/overview`, {
      headers: { Authorization: 'Bearer test-buyer-token' },
    });
    assert.equal(buyerAdmin.status, 403);

    // 5. Admin overview + 12 agents + permission updates + legacy alias compatibility
    const adminOvRes = await fetch(`${baseUrl}/api/admin/ai-command/overview`, {
      headers: { Authorization: 'Bearer test-admin-token' },
    });
    assert.equal(adminOvRes.status, 200);
    const ov = (await adminOvRes.json()) as { agents: any[]; metrics: any; externalServices: any[]; scheduler: any };
    assert.equal(ov.agents.length, 12, 'Must expose all 12 specialized AI agents');
    assert.ok(typeof ov.scheduler?.enabled === 'boolean');
    assert.ok(typeof ov.metrics.actualNetRevenueEtb === 'number');
    assert.ok(Array.isArray(ov.externalServices) && ov.externalServices.length >= 4);

    // 6. Legacy alias permission change & fresh run backward compatibility
    const patchRes = await fetch(`${baseUrl}/api/admin/ai-command/agents/product_radar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ permissionMode: 'READ' }),
    });
    assert.equal(patchRes.status, 200);

    const runRes = await fetch(`${baseUrl}/api/admin/ai-command/agents/product_radar/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ forceRefresh: true }),
    });
    assert.equal(runRes.status, 200);
    const runData = (await runRes.json()) as { cacheHit: boolean; summary: string };
    assert.equal(runData.cacheHit, false);

    // Second immediate run should hit cache ($0)
    const cachedRunRes = await fetch(`${baseUrl}/api/admin/ai-command/agents/product_radar/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ forceRefresh: false }),
    });
    assert.equal(cachedRunRes.status, 200);
    const cachedData = (await cachedRunRes.json()) as { cacheHit: boolean };
    assert.equal(cachedData.cacheHit, true);

    // Restore default PROPOSE permission
    await fetch(`${baseUrl}/api/admin/ai-command/agents/product_radar`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token' },
      body: JSON.stringify({ permissionMode: 'PROPOSE' }),
    });

    // Clean up synthetic test buyer request
    db.prepare('DELETE FROM ai_command_buyer_offers WHERE request_uid = ?').run(goodReqData.request.request_uid);
    db.prepare('DELETE FROM ai_command_buyer_requests WHERE request_uid = ?').run(goodReqData.request.request_uid);

    console.log('AI Command Center verification passed: 12 agents + legacy compatibility, consent matching, caching, RBAC, and transparent fees OK.');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
