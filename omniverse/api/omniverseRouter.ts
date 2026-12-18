import express, { type Express, type Request, type Response } from 'express';
import {
  getOmniverseSetting,
  initOmniverseDatabase,
  omniverseDb,
  setOmniverseSetting,
  type OmniverseAgentKey,
} from '../db/omniverseDb.ts';
import {
  addOrUpdateProspect,
  advanceProspectStage,
  approveAndSendOmniverseCampaign,
  PIPELINE_STAGES,
  prepareSellerInvitationCampaign,
  recordCampaignBounceOrReply,
  suppressEmailByToken,
  type PipelineStage,
} from '../acquisition/acquisitionAndEmailService.ts';
import { computeOmniverseAnalyticsSnapshot } from '../analytics/omniverseAnalyticsService.ts';
import { matchBuyerInquiryToInventory } from '../crm/buyerMatchingService.ts';
import {
  batchApprovePreparedProducts,
  decideOmniverseProduct,
  prepareBilingualListingDrafts,
  scoutPublicProductUrl,
  stageDiscoveredProduct,
} from '../discovery/productDiscoveryService.ts';
import crypto from 'node:crypto';
import { resolveOmniverseActorFromRequest } from '../security/omniverseSecurity.ts';
import {
  createZeroDollarRevenueProposal,
  decideOmniverseRevenue,
  type OmniverseRevenueStream,
} from '../revenue/zeroDollarRevenueEngine.ts';
import {
  controlFactoryState,
  enqueueOmniverseTask,
  runDailySystemReconciliation,
} from '../scheduler/omniverseScheduler.ts';
import {
  claimOrLoginOmniverseAdmin,
  getExternalCredentialHealth,
  getOmniverseAuthConfigurationState,
  requireOmniverseAdmin,
  type OmniverseAuthedRequest,
} from '../security/omniverseSecurity.ts';
import { addOrUpdateSupplier, listSuppliers } from '../suppliers/supplierNetworkService.ts';
import { OmniverseCloudWorker } from '../workers/omniverseWorker.ts';

let sharedWorkerInstance: OmniverseCloudWorker | null = null;

export function getOrCreateOmniverseWorker(): OmniverseCloudWorker {
  if (!sharedWorkerInstance) {
    sharedWorkerInstance = new OmniverseCloudWorker('omniverse-cloud-worker-primary');
  }
  return sharedWorkerInstance;
}

export function createOmniverseRouter(): express.Router {
  initOmniverseDatabase();
  const router = express.Router();
  router.use(express.json({ limit: '1mb' }));

  // Public health check (no secrets exposed)
  router.get('/health', (_req: Request, res: Response) => {
    const factoryState = getOmniverseSetting('factory_state', 'paused');
    const emergencyStop = getOmniverseSetting('emergency_stop', '0') === '1';
    const workers = omniverseDb.prepare('SELECT worker_id, status, last_heartbeat_at FROM omniverse_workers').all();
    res.json({
      ok: true,
      module: 'FINDIT_OMNIVERSE_ENGINE',
      factoryState,
      emergencyStop,
      workers,
      timestamp: new Date().toISOString(),
    });
  });

  // Public auth state check + passcode login / first-run claim
  router.get('/auth/state', (_req: Request, res: Response) => {
    res.json(getOmniverseAuthConfigurationState());
  });

  const authAttemptBuckets = new Map<string, { count: number; resetAt: number }>();

  router.post('/auth/login', (req: Request, res: Response) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = authAttemptBuckets.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      authAttemptBuckets.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    } else if (bucket.count >= 25) {
      res.status(429).json({ error: 'Too many Omniverse authentication attempts. Please wait and try again.' });
      return;
    } else {
      bucket.count += 1;
    }

    const mode = req.body?.mode === 'claim' ? 'claim' : 'login';
    const passcode = String(req.body?.passcode || '');
    const email = req.body?.email ? String(req.body.email) : undefined;
    const result = claimOrLoginOmniverseAdmin({ passcode, mode, email });
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ ok: true, token: result.token, actor: result.actor });
  });

  // Public GDPR/CAN-SPAM one-click email unsubscribe endpoint
  router.get('/unsubscribe', (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    if (!token) {
      res.status(400).send('Unsubscribe token is missing.');
      return;
    }
    const result = suppressEmailByToken(token, 'recipient_unsubscribed');
    if (!result.ok) {
      res.status(404).send('Unsubscribe token was not recognized or already expired.');
      return;
    }
    res
      .status(200)
      .setHeader('Content-Type', 'text/html; charset=utf-8')
      .send(
        `<!doctype html><html><body style="font-family:system-ui,sans-serif;max-width:520px;margin:48px auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
           <h2>You have been unsubscribed</h2>
           <p>Your business address has been added to the FINDIT OMNIVERSE suppression list. You will not receive further outreach invitations.</p>
         </body></html>`
      );
  });

  // Protected Admin Endpoints below
  router.get('/overview', requireOmniverseAdmin, (_req: OmniverseAuthedRequest, res: Response) => {
    const analytics = computeOmniverseAnalyticsSnapshot();
    const agents = omniverseDb.prepare('SELECT * FROM omniverse_agents ORDER BY agent_key ASC').all();
    const workers = omniverseDb.prepare('SELECT * FROM omniverse_workers ORDER BY last_heartbeat_at DESC').all();
    const products = omniverseDb.prepare('SELECT * FROM omniverse_products ORDER BY id DESC LIMIT 40').all();
    const suppliers = listSuppliers('', 40);
    const prospects = omniverseDb.prepare('SELECT * FROM omniverse_prospects ORDER BY id DESC LIMIT 40').all();
    const campaigns = omniverseDb.prepare('SELECT * FROM omniverse_campaigns ORDER BY id DESC LIMIT 40').all();
    const leads = omniverseDb.prepare('SELECT * FROM omniverse_leads ORDER BY id DESC LIMIT 40').all();
    const tasks = omniverseDb.prepare('SELECT * FROM omniverse_tasks ORDER BY id DESC LIMIT 60').all();
    const deadLetters = omniverseDb.prepare('SELECT * FROM omniverse_dead_letter_queue ORDER BY id DESC LIMIT 30').all();
    const seoOpportunities = omniverseDb.prepare('SELECT * FROM omniverse_seo_opportunities ORDER BY demand_count DESC, id DESC LIMIT 20').all();
    const auditLogs = omniverseDb.prepare('SELECT * FROM omniverse_audit_logs ORDER BY id DESC LIMIT 60').all();
    const settingsRows = omniverseDb
      .prepare("SELECT key, value FROM omniverse_settings WHERE key != 'omniverse_admin_pass_hash'")
      .all() as Array<{ key: string; value: string }>;
    const settings: Record<string, string> = {};
    for (const r of settingsRows) settings[r.key] = r.value;

    res.json({
      analytics,
      agents,
      workers,
      products,
      suppliers,
      prospects,
      campaigns,
      leads,
      tasks,
      deadLetters,
      seoOpportunities,
      auditLogs,
      settings,
      credentials: getExternalCredentialHealth(),
    });
  });

  // External Cloud Scheduler / Cron wakeup endpoint (protected by OMNIVERSE_CRON_SECRET or Admin auth)
  router.post('/cron/tick', async (req: Request, res: Response) => {
    const cronSecret = (process.env.OMNIVERSE_CRON_SECRET || '').trim();
    const headerSecret = String(req.headers['x-omniverse-cron-secret'] || '').trim();
    let authorized = false;
    if (cronSecret.length >= 12 && headerSecret.length === cronSecret.length) {
      authorized = crypto.timingSafeEqual(Buffer.from(headerSecret), Buffer.from(cronSecret));
    }
    if (!authorized) {
      const actor = resolveOmniverseActorFromRequest(req);
      if (!actor) {
        res.status(401).json({ error: 'Valid cron secret or Omniverse Admin authorization required.' });
        return;
      }
    }
    const worker = getOrCreateOmniverseWorker();
    const outcome = await worker.runSingleCycle();
    res.json({ ok: true, ...outcome });
  });

  router.post('/factory/control', requireOmniverseAdmin, async (req: OmniverseAuthedRequest, res: Response) => {
    const action = String(req.body?.action || '');
    if (!['start', 'pause', 'resume', 'emergency_stop'].includes(action)) {
      res.status(400).json({ error: 'Invalid factory control action.' });
      return;
    }
    const actor = req.omniverseActor?.email || 'admin';
    const state = controlFactoryState({
      action: action as 'start' | 'pause' | 'resume' | 'emergency_stop',
      actor,
    });
    if (action === 'start' || action === 'resume') {
      const worker = getOrCreateOmniverseWorker();
      await worker.runSingleCycle();
    }
    res.json({ ok: true, ...state });
  });

  router.post('/worker/run-cycle', requireOmniverseAdmin, async (_req: OmniverseAuthedRequest, res: Response) => {
    const worker = getOrCreateOmniverseWorker();
    const outcome = await worker.runSingleCycle();
    res.json({ ok: true, ...outcome });
  });

  router.post('/tasks', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const agentKey = String(req.body?.agentKey || '') as OmniverseAgentKey;
      const taskType = String(req.body?.taskType || 'manual_run');
      const title = String(req.body?.title || `Manual task · ${agentKey}`);
      const queued = enqueueOmniverseTask({
        agentKey,
        taskType,
        title,
        payload: req.body?.payload || {},
        priority: Number(req.body?.priority || 3),
        dedupeKey: req.body?.dedupeKey || null,
        actor: req.omniverseActor?.email || 'admin',
      });
      res.status(201).json({ ok: true, ...queued });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to enqueue task' });
    }
  });

  router.post('/products/scout-url', requireOmniverseAdmin, async (req: OmniverseAuthedRequest, res: Response) => {
    const url = String(req.body?.url || '').trim();
    const categorySlug = String(req.body?.categorySlug || 'electronics-gadgets').trim();
    const result = await scoutPublicProductUrl(url, categorySlug, req.omniverseActor?.email || 'admin');
    if (!result.ok) {
      res.status(400).json({ error: result.message });
      return;
    }
    res.status(201).json(result);
  });

  router.post('/products', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const result = stageDiscoveredProduct(
        {
          title: String(req.body?.title || ''),
          brand: String(req.body?.brand || ''),
          model: String(req.body?.model || ''),
          categorySlug: String(req.body?.categorySlug || 'general'),
          listedPrice: req.body?.listedPrice ? Number(req.body.listedPrice) : null,
          currency: String(req.body?.currency || 'ETB'),
          costKnown: req.body?.costKnown ? Number(req.body.costKnown) : null,
          sourceName: String(req.body?.sourceName || 'Public Catalog'),
          sourceUrl: String(req.body?.sourceUrl || ''),
          sellerInfo: String(req.body?.sellerInfo || ''),
        },
        req.omniverseActor?.email || 'admin'
      );
      res.status(201).json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid product payload' });
    }
  });

  router.post('/products/prepare-listings', requireOmniverseAdmin, async (_req: OmniverseAuthedRequest, res: Response) => {
    const out = await prepareBilingualListingDrafts(5);
    res.json({ ok: true, ...out });
  });

  router.post('/products/batch-approve', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const out = batchApprovePreparedProducts(req.omniverseActor?.email || 'admin');
    res.json({ ok: true, ...out });
  });

  router.post('/products/:id/decision', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    const decision = req.body?.decision === 'approved' ? 'approved' : 'rejected';
    const out = decideOmniverseProduct({ id, decision, actor: req.omniverseActor?.email || 'admin' });
    res.json(out);
  });

  router.post('/suppliers', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const out = addOrUpdateSupplier(
        {
          companyName: String(req.body?.companyName || ''),
          country: String(req.body?.country || 'Ethiopia'),
          city: String(req.body?.city || ''),
          specialization: String(req.body?.specialization || ''),
          publicEmail: String(req.body?.publicEmail || ''),
          publicPhone: String(req.body?.publicPhone || ''),
          websiteUrl: String(req.body?.websiteUrl || ''),
          contactSource: String(req.body?.contactSource || 'Public Directory'),
        },
        req.omniverseActor?.email || 'admin'
      );
      res.status(201).json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save supplier' });
    }
  });

  router.post('/prospects', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const out = addOrUpdateProspect(
        {
          companyName: String(req.body?.companyName || ''),
          industry: String(req.body?.industry || 'Commerce'),
          productCategory: String(req.body?.productCategory || 'General'),
          country: String(req.body?.country || 'Ethiopia'),
          city: String(req.body?.city || 'Addis Ababa'),
          contactEmail: String(req.body?.contactEmail || ''),
          contactPhone: String(req.body?.contactPhone || ''),
          websiteUrl: String(req.body?.websiteUrl || ''),
          contactSource: String(req.body?.contactSource || 'Public Business Listing'),
        },
        req.omniverseActor?.email || 'admin'
      );
      res.status(201).json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save prospect' });
    }
  });

  router.patch('/prospects/:id/stage', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const stage = String(req.body?.stage || '') as PipelineStage;
    if (!PIPELINE_STAGES.includes(stage)) {
      res.status(400).json({ error: 'Invalid pipeline stage.' });
      return;
    }
    const out = advanceProspectStage({
      id: Number(req.params.id),
      stage,
      replyClassification: req.body?.replyClassification ? String(req.body.replyClassification) : undefined,
      actor: req.omniverseActor?.email || 'admin',
    });
    res.json(out);
  });

  router.post('/campaigns/prepare', requireOmniverseAdmin, async (req: OmniverseAuthedRequest, res: Response) => {
    const out = await prepareSellerInvitationCampaign({
      prospectId: req.body?.prospectId ? Number(req.body.prospectId) : null,
      recipientEmail: String(req.body?.recipientEmail || ''),
      recipientName: String(req.body?.recipientName || ''),
      productCategory: String(req.body?.productCategory || 'Marketplace'),
      baseUrl: String(req.body?.baseUrl || `${req.protocol}://${req.get('host')}`),
      actor: req.omniverseActor?.email || 'admin',
    });
    if (!out.ok) {
      res.status(400).json({ error: out.error });
      return;
    }
    res.status(201).json(out);
  });

  router.post('/campaigns/:id/approve-send', requireOmniverseAdmin, async (req: OmniverseAuthedRequest, res: Response) => {
    const out = await approveAndSendOmniverseCampaign({
      campaignId: Number(req.params.id),
      actor: req.omniverseActor?.email || 'admin',
    });
    res.json(out);
  });

  router.post('/campaigns/batch-approve-send', requireOmniverseAdmin, async (req: OmniverseAuthedRequest, res: Response) => {
    const rows = omniverseDb
      .prepare(`SELECT id FROM omniverse_campaigns WHERE status = 'awaiting_approval' ORDER BY id ASC LIMIT 10`)
      .all() as Array<{ id: number }>;
    let approved = 0;
    let sent = 0;
    let lastMessage = 'No pending drafts to process.';
    for (const r of rows) {
      const outcome = await approveAndSendOmniverseCampaign({
        campaignId: r.id,
        actor: req.omniverseActor?.email || 'admin',
      });
      if (outcome.ok) approved += 1;
      if (outcome.sent) sent += 1;
      lastMessage = outcome.message;
      if (outcome.status === 'daily_limit_reached') break;
    }
    res.json({ ok: true, approved, sent, message: lastMessage });
  });

  router.post('/campaigns/:id/event', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const kind = String(req.body?.kind || '') as 'bounce' | 'reply_interested' | 'reply_declined';
    if (!['bounce', 'reply_interested', 'reply_declined'].includes(kind)) {
      res.status(400).json({ error: 'Invalid campaign event kind.' });
      return;
    }
    const out = recordCampaignBounceOrReply({
      campaignId: Number(req.params.id),
      kind,
      detail: req.body?.detail ? String(req.body.detail) : undefined,
      actor: req.omniverseActor?.email || 'admin',
    });
    res.json(out);
  });

  router.post('/leads/match', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const out = matchBuyerInquiryToInventory({
        buyerName: String(req.body?.buyerName || 'Prospective Buyer'),
        buyerContact: String(req.body?.buyerContact || ''),
        queryOrNeed: String(req.body?.queryOrNeed || ''),
        actor: req.omniverseActor?.email || 'admin',
      });
      res.status(201).json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to match lead' });
    }
  });

  router.post('/revenue/proposals', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    try {
      const out = createZeroDollarRevenueProposal({
        streamType: String(req.body?.streamType || 'featured_seller_service') as OmniverseRevenueStream,
        title: String(req.body?.title || ''),
        counterpartyName: String(req.body?.counterpartyName || ''),
        amountEtb: Number(req.body?.amountEtb || 0),
        paymentChannel: String(req.body?.paymentChannel || 'manual_verification'),
        paymentReference: String(req.body?.paymentReference || ''),
        notes: String(req.body?.notes || ''),
        actor: req.omniverseActor?.email || 'admin',
      });
      res.status(201).json({ ok: true, ...out });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create revenue proposal' });
    }
  });

  router.post('/revenue/:id/decision', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const decision = req.body?.decision === 'verify_collected' ? 'verify_collected' : 'reject';
    const out = decideOmniverseRevenue({
      id: Number(req.params.id),
      decision,
      paymentReference: req.body?.paymentReference ? String(req.body.paymentReference) : undefined,
      actor: req.omniverseActor?.email || 'admin',
    });
    res.json(out);
  });

  router.post('/reconciliation', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const report = runDailySystemReconciliation(req.omniverseActor?.email || 'admin');
    res.json({ ok: true, report });
  });

  router.patch('/settings', requireOmniverseAdmin, (req: OmniverseAuthedRequest, res: Response) => {
    const numericKeys = ['ai_daily_budget_usd', 'ai_monthly_budget_usd', 'email_daily_send_limit', 'scout_interval_minutes'];
    const flagKeys = [
      'auto_grounded_discovery',
      'auto_prepare_campaigns',
      'auto_stage_revenue_proposals',
      'auto_send_approved_emails',
    ];
    const updates: Record<string, string> = {};
    for (const k of numericKeys) {
      if (req.body?.[k] !== undefined) {
        const val = String(Math.max(0, Number(req.body[k]) || 0));
        setOmniverseSetting(k, val);
        updates[k] = val;
      }
    }
    for (const k of flagKeys) {
      if (req.body?.[k] !== undefined) {
        const val = req.body[k] === true || req.body[k] === '1' || req.body[k] === 1 ? '1' : '0';
        setOmniverseSetting(k, val);
        updates[k] = val;
      }
    }
    res.json({ ok: true, updates });
  });

  router.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Omniverse API route not found.' });
  });

  return router;
}

export function registerOmniverseEngine(app: Express): void {
  app.use('/api/omniverse', createOmniverseRouter());
  if (process.env.OMNIVERSE_AUTO_START_WORKER !== 'false') {
    getOrCreateOmniverseWorker().startDaemon(25_000);
  }
}
