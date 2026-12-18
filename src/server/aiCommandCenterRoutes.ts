import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db } from './db.ts';
import {
  ALL_VALID_AGENT_KEYS,
  createProposal,
  createPublicBuyerRequest,
  decideProposal,
  enqueueAiCommandTask,
  executeAutonomous247Cycle,
  getAiCommandCenterOverview,
  initAiCommandCenterTables,
  logAiCommandEvent,
  matchBuyerRequestToVerifiedSuppliers,
  processPendingCommandTasks,
  retryCommandTask,
  runAiCommandAgent,
  runCustomerSupportAssistant,
  startAiCommandAutomationScheduler,
  updateAiCommandSettings,
  type AiCommandAgentKey,
  type AiCommandPermissionMode,
  type HumanApprovalType,
} from './aiCommandCenterEngine.ts';

import {
  executeOvernightSprintCycle,
  getHighTicketSprintOverview,
  initHighTicketSprintTables,
  seedHighTicketSprintData,
  updateProposalStatus,
} from './highTicketSprintService.ts';
import {
  advanceOpportunityStage,
  approveSalesMaterial,
  approveSellerProspect,
  decideCatalog100Item,
  getOvernightMoneyHuntOverview,
  initOvernightMoneyHuntTables,
  seedOvernightMoneyHuntData,
  startTodayMoneyMission,
  toggleSeoImprovement,
} from './overnightMoneyHuntEngine.ts';

interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone: string;
  [key: string]: unknown;
}

type AuthedReq = Request & { user?: AuthUser };

export interface AiCommandRouterDeps {
  attachUser: RequestHandler;
  requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  aiLimiter: RequestHandler;
  leadsLimiter: RequestHandler;
}

const VALID_AGENT_KEYS = ALL_VALID_AGENT_KEYS;

const VALID_PERMISSIONS: ReadonlyArray<AiCommandPermissionMode> = ['READ', 'PROPOSE', 'EXECUTE'];

export function registerAiCommandCenterRoutes(app: Express, deps: AiCommandRouterDeps): void {
  initAiCommandCenterTables();
  initHighTicketSprintTables();
  seedHighTicketSprintData();
  initOvernightMoneyHuntTables();
  seedOvernightMoneyHuntData();
  startAiCommandAutomationScheduler();
  const adminOnly = deps.requireRole(['admin']);

  // Public transparent fee schedule (always visible before purchase/upgrade)
  app.get('/api/ai-command/public-fees', (_req: Request, res: Response) => {
    try {
      const fees = db.prepare('SELECT * FROM ai_command_fee_schedule ORDER BY rowid ASC').all();
      res.json({ fees });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load fee schedule' });
    }
  });

  // Public / Buyer consented product sourcing request + immediate supplier match
  app.post('/api/ai-command/buyer-requests', deps.leadsLimiter, deps.attachUser, (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = createPublicBuyerRequest({
        buyerUserId: req.user?.id ?? null,
        buyerName: String(body.buyerName || req.user?.name || '').trim(),
        buyerContact: String(body.buyerContact || req.user?.phone || req.user?.email || '').trim(),
        city: String(body.city || 'Addis Ababa').trim(),
        categorySlug: String(body.categorySlug || 'all').trim(),
        productQuery: String(body.productQuery || '').trim(),
        quantity: Number(body.quantity || 1),
        targetBudgetEtb: body.targetBudgetEtb ? Number(body.targetBudgetEtb) : null,
        notes: String(body.notes || '').trim(),
        consentGranted: body.consentGranted === true,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid buyer request payload' });
    }
  });

  // Authenticated buyer/seller/admin list of their buyer requests + offers
  app.get('/api/ai-command/my-buyer-requests', deps.attachUser, (req: AuthedReq, res: Response) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const rows =
      req.user.role === 'admin'
        ? db.prepare('SELECT * FROM ai_command_buyer_requests ORDER BY id DESC LIMIT 30').all()
        : db
            .prepare('SELECT * FROM ai_command_buyer_requests WHERE buyer_user_id = ? ORDER BY id DESC LIMIT 20')
            .all(req.user.id);
    const offers = db.prepare('SELECT * FROM ai_command_buyer_offers ORDER BY unit_price_etb ASC').all() as Array<{
      request_uid: string;
      [key: string]: unknown;
    }>;
    res.json({
      requests: (rows as Array<{ request_uid: string }>).map((r) => ({
        ...r,
        offers: offers.filter((o) => o.request_uid === r.request_uid),
      })),
    });
  });

  // Track specific buyer request by request_uid
  app.get('/api/ai-command/buyer-requests/:uid', deps.attachUser, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const row = db.prepare('SELECT * FROM ai_command_buyer_requests WHERE request_uid = ?').get(uid) as
      | { buyer_user_id: number | null; buyer_contact: string; [key: string]: unknown }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Buyer request not found' });
      return;
    }
    const offers = db
      .prepare('SELECT * FROM ai_command_buyer_offers WHERE request_uid = ? ORDER BY unit_price_etb ASC')
      .all(uid);
    // Redact buyer contact for non-owners/non-admins
    const canSeeContact = req.user?.role === 'admin' || (req.user?.id && row.buyer_user_id === req.user.id);
    res.json({
      request: {
        ...row,
        buyer_contact: canSeeContact ? row.buyer_contact : '***protected***',
      },
      offers,
    });
  });

  // Select a supplier offer on a buyer request
  app.post('/api/ai-command/buyer-requests/:uid/select-offer', deps.attachUser, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const offerUid = String(req.body?.offerUid || '').trim();
    const existingReq = db.prepare('SELECT * FROM ai_command_buyer_requests WHERE request_uid = ?').get(uid) as
      | { buyer_user_id: number | null }
      | undefined;
    if (!existingReq) {
      res.status(404).json({ error: 'Buyer request not found' });
      return;
    }
    if (req.user?.role !== 'admin' && existingReq.buyer_user_id && req.user?.id !== existingReq.buyer_user_id) {
      res.status(403).json({ error: 'Not authorized to modify this buyer request' });
      return;
    }
    const offer = db
      .prepare('SELECT * FROM ai_command_buyer_offers WHERE offer_uid = ? AND request_uid = ?')
      .get(offerUid, uid);
    if (!offer) {
      res.status(404).json({ error: 'Offer not found' });
      return;
    }
    db.prepare("UPDATE ai_command_buyer_offers SET status = CASE WHEN offer_uid = ? THEN 'selected' ELSE 'declined' END WHERE request_uid = ?").run(
      offerUid,
      uid
    );
    db.prepare("UPDATE ai_command_buyer_requests SET status = 'quoted', updated_at = datetime('now') WHERE request_uid = ?").run(uid);
    res.json({ ok: true, offerUid });
  });

  // Admin Dashboard Overview
  app.get('/api/admin/ai-command/overview', adminOnly, (_req: AuthedReq, res: Response) => {
    try {
      res.json(getAiCommandCenterOverview());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI Command Center overview' });
    }
  });

  // Admin Update Agent Permission Mode / Enable / Budget
  app.patch('/api/admin/ai-command/agents/:agentKey', adminOnly, (req: AuthedReq, res: Response) => {
    const agentKey = String(req.params.agentKey || '') as AiCommandAgentKey;
    if (!VALID_AGENT_KEYS.includes(agentKey)) {
      res.status(404).json({ error: 'Unknown AI Command agent' });
      return;
    }

    const permissionMode = req.body?.permissionMode as AiCommandPermissionMode | undefined;
    const enabled = req.body?.enabled as boolean | undefined;
    const dailyBudgetUsd = req.body?.dailyBudgetUsd as number | undefined;
    const cacheTtlMinutes = req.body?.cacheTtlMinutes as number | undefined;

    if (permissionMode && !VALID_PERMISSIONS.includes(permissionMode)) {
      res.status(400).json({ error: 'Permission mode must be READ, PROPOSE, or EXECUTE' });
      return;
    }

    const cur = db.prepare('SELECT * FROM ai_command_agents WHERE agent_key = ?').get(agentKey) as
      | { permission_mode: AiCommandPermissionMode; enabled: number; daily_budget_usd: number; cache_ttl_minutes: number }
      | undefined;
    if (!cur) {
      res.status(404).json({ error: 'Agent record not found' });
      return;
    }

    const nextPerm = permissionMode || cur.permission_mode;
    const nextEnabled = typeof enabled === 'boolean' ? (enabled ? 1 : 0) : cur.enabled;
    const nextBudget =
      typeof dailyBudgetUsd === 'number' && Number.isFinite(dailyBudgetUsd) && dailyBudgetUsd >= 0
        ? dailyBudgetUsd
        : cur.daily_budget_usd;
    const nextCache =
      typeof cacheTtlMinutes === 'number' && Number.isFinite(cacheTtlMinutes)
        ? Math.max(15, Math.min(1440, Math.round(cacheTtlMinutes)))
        : cur.cache_ttl_minutes;

    db.prepare(
      `UPDATE ai_command_agents
       SET permission_mode = ?, enabled = ?, daily_budget_usd = ?, cache_ttl_minutes = ?
       WHERE agent_key = ?`
    ).run(nextPerm, nextEnabled, nextBudget, nextCache, agentKey);

    logAiCommandEvent({
      agentKey,
      permissionMode: nextPerm,
      action: `Admin updated agent policy (${nextPerm}, enabled=${nextEnabled === 1})`,
      status: 'ok',
    });

    res.json({
      agent: db.prepare('SELECT * FROM ai_command_agents WHERE agent_key = ?').get(agentKey),
    });
  });

  // Admin Run Single Agent
  app.post('/api/admin/ai-command/agents/:agentKey/run', deps.aiLimiter, adminOnly, async (req: AuthedReq, res: Response) => {
    const agentKey = String(req.params.agentKey || '') as AiCommandAgentKey;
    if (!VALID_AGENT_KEYS.includes(agentKey)) {
      res.status(404).json({ error: 'Unknown AI Command agent' });
      return;
    }
    try {
      const result = await runAiCommandAgent({
        agentKey,
        actorUserId: req.user?.id ?? null,
        forceRefresh: Boolean(req.body?.forceRefresh),
        useAiEnhancement: Boolean(req.body?.useAiEnhancement),
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Agent run failed' });
    }
  });

  // Customer Support AI Assistant (EN/AM grounded strictly in verified catalog & policies)
  app.post('/api/ai-command/support-assist', deps.aiLimiter, async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = await runCustomerSupportAssistant({
        question: String(body.question || ''),
        language: body.language === 'am' ? 'am' : 'en',
        city: String(body.city || 'Addis Ababa'),
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Support request failed' });
    }
  });

  // Admin Run All 12 Agents + Process Tasks + Compile Executive Director Daily Report
  app.post('/api/admin/ai-command/run-all', deps.aiLimiter, adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const forceRefresh = Boolean(req.body?.forceRefresh);
      const out = await executeAutonomous247Cycle({
        actorUserId: req.user?.id ?? null,
        forceRefresh,
        trigger: 'manual',
      });
      res.json({
        ...out,
        scheduler: {
          enabled: out.scheduler.schedulerEnabled,
          intervalMinutes: out.scheduler.schedulerIntervalMinutes,
          lastCycleAt: out.scheduler.lastCycleAt,
          nextCycleAt: out.scheduler.nextCycleAt,
          lastCycleStatus: out.scheduler.lastCycleStatus,
          cycleCount: out.scheduler.schedulerCycleCount,
        },
      });
    } catch (err) {
      res.status(409).json({ error: err instanceof Error ? err.message : 'Autonomous cycle could not start' });
    }
  });

  // Admin 24/7 Scheduler Control (Start/Pause, Interval, Run Now)
  app.patch('/api/admin/ai-command/scheduler', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const updated = updateAiCommandSettings({
        schedulerEnabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : undefined,
        schedulerIntervalMinutes:
          req.body?.intervalMinutes !== undefined ? Number(req.body.intervalMinutes) : undefined,
      });
      logAiCommandEvent({
        agentKey: 'executive_director',
        permissionMode: 'EXECUTE',
        action: `Admin set 24/7 scheduler (${updated.schedulerEnabled ? 'ACTIVE' : 'PAUSED'}, ${updated.schedulerIntervalMinutes}m)`,
        status: 'ok',
      });
      if (req.body?.runNow === true) {
        const cycle = await executeAutonomous247Cycle({
          actorUserId: req.user?.id ?? null,
          forceRefresh: Boolean(req.body?.forceRefresh),
          trigger: 'manual',
        });
        res.json({
          scheduler: {
            enabled: cycle.scheduler.schedulerEnabled,
            intervalMinutes: cycle.scheduler.schedulerIntervalMinutes,
            lastCycleAt: cycle.scheduler.lastCycleAt,
            nextCycleAt: cycle.scheduler.nextCycleAt,
            lastCycleStatus: cycle.scheduler.lastCycleStatus,
            cycleCount: cycle.scheduler.schedulerCycleCount,
          },
          cycle,
        });
        return;
      }
      res.json({
        scheduler: {
          enabled: updated.schedulerEnabled,
          intervalMinutes: updated.schedulerIntervalMinutes,
          lastCycleAt: updated.lastCycleAt,
          nextCycleAt: updated.nextCycleAt,
          lastCycleStatus: updated.lastCycleStatus,
          cycleCount: updated.schedulerCycleCount,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update 24/7 scheduler' });
    }
  });

  // Admin Enqueue Task into 24/7 Queue
  app.post('/api/admin/ai-command/tasks', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const agentKey = String(req.body?.agentKey || '') as AiCommandAgentKey;
      const title = String(req.body?.title || '');
      const priority = req.body?.priority !== undefined ? Number(req.body.priority) : 5;
      const task = enqueueAiCommandTask({
        agentKey,
        title,
        priority,
        scheduledFor: typeof req.body?.scheduledFor === 'string' ? req.body.scheduledFor : undefined,
      });
      if (req.body?.executeNow === true) {
        const processed = await processPendingCommandTasks({ limit: 5, forceRefresh: false });
        res.status(201).json({ task, processed });
        return;
      }
      res.status(201).json({ task });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to queue task' });
    }
  });

  // Admin Process Pending Queue Now
  app.post('/api/admin/ai-command/tasks/process', deps.aiLimiter, adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const processed = await processPendingCommandTasks({
        limit: Number(req.body?.limit || 12),
        forceRefresh: Boolean(req.body?.forceRefresh),
      });
      res.json({ processed });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Queue processing failed' });
    }
  });

  // Admin Retry Failed Queue Task
  app.post('/api/admin/ai-command/tasks/:taskUid/retry', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const task = retryCommandTask(String(req.params.taskUid || ''));
      res.json({ task });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Task not found' });
    }
  });

  // Admin Cost & Cache Settings
  app.patch('/api/admin/ai-command/settings', adminOnly, (req: AuthedReq, res: Response) => {
    const updated = updateAiCommandSettings({
      dailyBudgetUsd: req.body?.dailyBudgetUsd !== undefined ? Number(req.body.dailyBudgetUsd) : undefined,
      monthlyBudgetUsd: req.body?.monthlyBudgetUsd !== undefined ? Number(req.body.monthlyBudgetUsd) : undefined,
      cacheTtlMinutes: req.body?.cacheTtlMinutes !== undefined ? Number(req.body.cacheTtlMinutes) : undefined,
      maxAiCallsPerHour: req.body?.maxAiCallsPerHour !== undefined ? Number(req.body.maxAiCallsPerHour) : undefined,
      preferLocalRules: typeof req.body?.preferLocalRules === 'boolean' ? req.body.preferLocalRules : undefined,
      schedulerEnabled: typeof req.body?.schedulerEnabled === 'boolean' ? req.body.schedulerEnabled : undefined,
      schedulerIntervalMinutes:
        req.body?.schedulerIntervalMinutes !== undefined ? Number(req.body.schedulerIntervalMinutes) : undefined,
    });
    logAiCommandEvent({
      agentKey: 'revenue_optimization',
      permissionMode: 'READ',
      action: 'Updated AI Command cost budget & cache settings',
      status: 'ok',
      details: JSON.stringify(updated),
    });
    res.json({ settings: updated });
  });

  // Admin Decide Human Approval Proposal
  app.post('/api/admin/ai-command/proposals/:proposalUid/decide', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const decision = req.body?.decision === 'approve' ? 'approve' : req.body?.decision === 'reject' ? 'reject' : null;
      if (!decision) {
        res.status(400).json({ error: 'decision must be approve or reject' });
        return;
      }
      const updated = decideProposal({
        proposalUid: String(req.params.proposalUid || ''),
        decision,
        adminUserId: req.user?.id || 0,
        note: String(req.body?.note || ''),
      });
      res.json({ proposal: updated });
    } catch (err) {
      res.status(404).json({ error: err instanceof Error ? err.message : 'Proposal update failed' });
    }
  });

  // Admin Create Protected Proposal (e.g. fee schedule update must go through human approval)
  app.post('/api/admin/ai-command/proposals', adminOnly, (req: AuthedReq, res: Response) => {
    const agentKey = (VALID_AGENT_KEYS.includes(req.body?.agentKey) ? req.body.agentKey : 'revenue') as AiCommandAgentKey;
    const approvalType = (req.body?.approvalType || 'standard') as HumanApprovalType;
    const title = String(req.body?.title || '').trim();
    const summary = String(req.body?.summary || '').trim();
    if (title.length < 3) {
      res.status(400).json({ error: 'Proposal title is required' });
      return;
    }
    const proposal = createProposal({
      agentKey,
      approvalType,
      title,
      summary,
      payload: typeof req.body?.payload === 'object' && req.body.payload ? req.body.payload : {},
    });
    res.status(201).json({ proposal });
  });

  // Admin Trigger Buyer Request Match or Add Offer
  app.post('/api/admin/ai-command/buyer-requests/:uid/match', adminOnly, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const offers = matchBuyerRequestToVerifiedSuppliers(uid);
    res.json({ requestUid: uid, offers });
  });

  app.post('/api/admin/ai-command/buyer-requests/:uid/offers', adminOnly, (req: AuthedReq, res: Response) => {
    const uid = String(req.params.uid || '').trim();
    const existingReq = db.prepare('SELECT * FROM ai_command_buyer_requests WHERE request_uid = ?').get(uid);
    if (!existingReq) {
      res.status(404).json({ error: 'Buyer request not found' });
      return;
    }
    const sellerName = String(req.body?.sellerName || '').trim();
    const unitPriceEtb = Number(req.body?.unitPriceEtb || 0);
    if (sellerName.length < 2 || !Number.isFinite(unitPriceEtb) || unitPriceEtb <= 0) {
      res.status(400).json({ error: 'Valid supplier name and unit price ETB are required' });
      return;
    }
    const offerUid = `boff_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    db.prepare(`
      INSERT INTO ai_command_buyer_offers (
        offer_uid, request_uid, seller_name, seller_verified, unit_price_etb, moq, delivery_days, city, notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'offered')
    `).run(
      offerUid,
      uid,
      sellerName.slice(0, 120),
      req.body?.sellerVerified ? 1 : 0,
      Math.round(unitPriceEtb),
      Math.max(1, Math.round(Number(req.body?.moq || 1))),
      Math.max(1, Math.round(Number(req.body?.deliveryDays || 3))),
      String(req.body?.city || 'Addis Ababa').slice(0, 80),
      String(req.body?.notes || 'Verified quote added after supplier confirmation.').slice(0, 500)
    );
    const totalOffers = (
      db.prepare('SELECT COUNT(*) as c FROM ai_command_buyer_offers WHERE request_uid = ?').get(uid) as { c: number }
    ).c;
    db.prepare("UPDATE ai_command_buyer_requests SET matched_suppliers_count = ?, status = 'matched', updated_at = datetime('now') WHERE request_uid = ?").run(
      totalOffers,
      uid
    );
    res.status(201).json({ offer: db.prepare('SELECT * FROM ai_command_buyer_offers WHERE offer_uid = ?').get(offerUid) });
  });

  // High-Ticket Deal & Revenue Sprint Endpoints (6:30 AM Closing Board)
  app.get('/api/admin/high-ticket-sprint/overview', adminOnly, (_req: AuthedReq, res: Response) => {
    try {
      const overview = getHighTicketSprintOverview();
      res.json(overview);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get sprint overview' });
    }
  });

  app.post('/api/admin/high-ticket-sprint/run', adminOnly, async (_req: AuthedReq, res: Response) => {
    try {
      const result = await executeOvernightSprintCycle();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Sprint cycle failed' });
    }
  });

  app.post('/api/admin/high-ticket-sprint/proposals/:invoiceNumber/status', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const status = req.body?.status;
      if (!['draft_ready', 'sent', 'paid', 'declined'].includes(status)) {
        res.status(400).json({ error: 'Invalid proposal status' });
        return;
      }
      const updated = updateProposalStatus(String(req.params.invoiceNumber || ''), status);
      if (!updated) {
        res.status(404).json({ error: 'Proposal not found' });
        return;
      }
      res.json({ proposal: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update proposal status' });
    }
  });

  // Public summary for storefront live status
  app.get('/api/high-ticket-sprint/public-summary', (_req: Request, res: Response) => {
    try {
      const overview = getHighTicketSprintOverview();
      res.json({
        sprintActive: overview.sprintActive,
        dealsCount: overview.dealsCount,
        proposalsCount: overview.proposalsCount,
        totalAssetValuationEtb: overview.totalAssetValuationEtb,
        targetClosingWindow: overview.targetClosingWindow,
      });
    } catch {
      res.json({ sprintActive: true, dealsCount: 20, proposalsCount: 25 });
    }
  });

  // ============================================================================
  // OVERNIGHT MONEY HUNT & SELF-GROWING REVENUE AUTOPILOT ENDPOINTS (ADMIN ONLY)
  // ============================================================================
  app.get('/api/admin/overnight-money-hunt/overview', adminOnly, (_req: AuthedReq, res: Response) => {
    try {
      res.json(getOvernightMoneyHuntOverview());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Money Intelligence overview' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/start-mission', adminOnly, async (_req: AuthedReq, res: Response) => {
    try {
      const result = await startTodayMoneyMission();
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to run money mission' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/catalog/:id/decide', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const decision = req.body?.decision;
      if (!['approve_and_publish', 'approve_only', 'reject'].includes(decision)) {
        res.status(400).json({ error: 'Invalid catalog decision' });
        return;
      }
      const result = decideCatalog100Item(String(req.params.id || ''), decision);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to decide catalog item' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/seo/:id/toggle', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const apply = req.body?.apply === true;
      const updated = toggleSeoImprovement(String(req.params.id || ''), apply);
      res.json({ seoItem: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to toggle SEO optimization' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/prospects/:id/approve', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const action = req.body?.action;
      if (!['approve_to_invite', 'mark_invited', 'decline'].includes(action)) {
        res.status(400).json({ error: 'Invalid prospect action' });
        return;
      }
      const updated = approveSellerProspect(String(req.params.id || ''), action);
      res.json({ prospect: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update prospect' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/materials/:id/approve', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const updated = approveSalesMaterial(String(req.params.id || ''));
      res.json({ material: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to approve material' });
    }
  });

  app.post('/api/admin/overnight-money-hunt/opportunities/:id/advance', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const updated = advanceOpportunityStage(String(req.params.id || ''));
      res.json({ opportunity: updated });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to advance opportunity' });
    }
  });
}

