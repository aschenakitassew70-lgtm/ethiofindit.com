import type { Express, Request, RequestHandler, Response } from 'express';
import {
  addMotorcycleOfferVerified,
  decideMoneyHunterApproval,
  generateMarketingCampaignForOffer,
  getAdminMoneyHunterDashboard,
  getPublicMoneyHunterSnapshot,
  getRequiredConnectionsStatus,
  markCommissionReceived,
  recordConfirmedSaleOrCommission,
  runMotorcycleDiscoveryCycle,
  startMoneyHunterSchedulerIfEnabled,
  submitMotorcycleBuyerInquiry,
  trackReferralLinkClick,
  updateMoneyHunterScheduler,
  updateSellerPartnership,
  type MoneyHunterCondition,
  type MoneyHunterPartnershipStatus,
} from './moneyHunterAiEngine.ts';

interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone: string;
  [key: string]: unknown;
}

type AuthedReq = Request & { user?: AuthUser };

export interface MoneyHunterRouterDeps {
  attachUser: RequestHandler;
  requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  aiLimiter: RequestHandler;
  leadsLimiter: RequestHandler;
  getPublicBaseUrl: (req: Request) => string;
}

export function registerMoneyHunterAiRoutes(app: Express, deps: MoneyHunterRouterDeps): void {
  startMoneyHunterSchedulerIfEnabled();
  const adminOnly = deps.requireRole(['admin']);

  // Trackable referral click redirect
  app.get('/api/money-hunter/r/:code', (req: Request, res: Response) => {
    const code = String(req.params.code || '').trim();
    const { found, targetUrl } = trackReferralLinkClick(
      code,
      String(req.headers.referer || ''),
      String(req.headers['user-agent'] || '')
    );
    if (!found) {
      res.status(404).json({ error: 'Referral link not found or expired.' });
      return;
    }
    res.redirect(302, targetUrl);
  });

  // Public overview of verified Ethiopian motorcycle offers & scan state (no PII)
  app.get('/api/money-hunter/public', (_req: Request, res: Response) => {
    try {
      res.json(getPublicMoneyHunterSnapshot());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load motorcycle offers.' });
    }
  });

  // Public / Buyer consented motorcycle request + automated dealer match
  app.post('/api/money-hunter/buyer-inquiries', deps.leadsLimiter, deps.attachUser, (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const result = submitMotorcycleBuyerInquiry({
        buyerName: String(body.buyerName || req.user?.name || '').trim(),
        buyerContact: String(body.buyerContact || req.user?.phone || req.user?.email || '').trim(),
        preferredModel: String(body.preferredModel || '').trim(),
        budgetEtb: Number(body.budgetEtb || 0),
        city: String(body.city || 'Addis Ababa').trim(),
        notes: String(body.notes || '').trim(),
        consentGranted: body.consentGranted === true,
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid buyer inquiry.' });
    }
  });

  // Admin: Full dashboard snapshot
  app.get('/api/money-hunter/admin/dashboard', adminOnly, (_req: Request, res: Response) => {
    try {
      res.json(getAdminMoneyHunterDashboard());
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Money Hunter dashboard.' });
    }
  });

  // Admin: External connection check
  app.get('/api/money-hunter/admin/connections', adminOnly, (_req: Request, res: Response) => {
    res.json({ connections: getRequiredConnectionsStatus() });
  });

  // Admin: Trigger live motorcycle discovery scan immediately
  app.post('/api/money-hunter/admin/discover', deps.aiLimiter, adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const queryHint = String(body.queryHint || '').trim();
      const result = await runMotorcycleDiscoveryCycle('manual', queryHint);
      res.json({ result, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Discovery run failed.' });
    }
  });

  // Admin: Manually log & verify a real motorcycle dealer offer URL
  app.post('/api/money-hunter/admin/offers', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const resOffer = await addMotorcycleOfferVerified({
        modelName: String(body.modelName || '').trim(),
        brand: String(body.brand || '').trim(),
        priceEtb: body.priceEtb ? Number(body.priceEtb) : null,
        condition: (String(body.condition || 'unknown') as MoneyHunterCondition),
        city: String(body.city || 'Addis Ababa').trim(),
        sellerName: String(body.sellerName || '').trim(),
        sellerContact: String(body.sellerContact || '').trim(),
        sourceUrl: String(body.sourceUrl || '').trim(),
        notes: String(body.notes || '').trim(),
        verifyUrlLive: body.verifyUrlLive !== false,
      });
      res.status(resOffer.created ? 201 : 200).json({ ...resOffer, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save motorcycle offer.' });
    }
  });

  // Admin: Update seller partnership terms & agreed commission
  app.patch('/api/money-hunter/admin/sellers/:sellerUid', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const sellerUid = String(req.params.sellerUid || '').trim();
      const body = (req.body || {}) as Record<string, unknown>;
      const seller = updateSellerPartnership(sellerUid, {
        partnershipStatus: body.partnershipStatus
          ? (String(body.partnershipStatus) as MoneyHunterPartnershipStatus)
          : undefined,
        agreedCommissionRate:
          body.agreedCommissionRate !== undefined && body.agreedCommissionRate !== null
            ? Number(body.agreedCommissionRate)
            : undefined,
        agreedFlatEtb:
          body.agreedFlatEtb !== undefined && body.agreedFlatEtb !== null
            ? Number(body.agreedFlatEtb)
            : undefined,
        permissionGranted:
          body.permissionGranted !== undefined ? body.permissionGranted === true : undefined,
      });
      res.json({ seller, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to update seller partnership.' });
    }
  });

  // Admin: Generate bilingual English + Amharic marketing post & trackable referral link
  app.post('/api/money-hunter/admin/marketing', deps.aiLimiter, adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const offerUid = String(body.offerUid || '').trim();
      const channel =
        body.channel === 'facebook' || body.channel === 'telegram' ? body.channel : 'direct';
      const baseUrl = deps.getPublicBaseUrl(req);
      const link = await generateMarketingCampaignForOffer(offerUid, channel, baseUrl);
      res.status(201).json({ link, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to generate marketing campaign.' });
    }
  });

  // Admin: Approve or Reject queued outreach / intro / sale verification
  app.post('/api/money-hunter/admin/approvals/:approvalUid', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const approvalUid = String(req.params.approvalUid || '').trim();
      const decision = req.body?.decision === 'reject' ? 'reject' : 'approve';
      const approval = decideMoneyHunterApproval(approvalUid, decision, req.user?.email || 'admin');
      res.json({ approval, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval decision failed.' });
    }
  });

  // Admin: Record confirmed motorcycle sale & commission
  app.post('/api/money-hunter/admin/commissions', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const status =
        body.status === 'commission_received' || body.status === 'sale_confirmed'
          ? body.status
          : 'pending_sale_approval';
      const commission = recordConfirmedSaleOrCommission({
        offerUid: String(body.offerUid || '').trim(),
        sellerUid: String(body.sellerUid || '').trim(),
        buyerUid: String(body.buyerUid || '').trim(),
        saleAmountEtb: Number(body.saleAmountEtb || 0),
        commissionEtb: Number(body.commissionEtb || 0),
        commissionRate: Number(body.commissionRate || 0),
        status,
        receiptReference: String(body.receiptReference || '').trim(),
      });
      res.status(201).json({ commission, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to log commission.' });
    }
  });

  // Admin: Confirm actual referral payout money received
  app.post('/api/money-hunter/admin/commissions/:commissionUid/receive', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const commissionUid = String(req.params.commissionUid || '').trim();
      const receiptReference = String(req.body?.receiptReference || '').trim();
      const commission = markCommissionReceived(commissionUid, receiptReference);
      res.json({ commission, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to mark commission received.' });
    }
  });

  // Admin: Toggle or configure 24/7 autonomous discovery scheduler
  app.post('/api/money-hunter/admin/scheduler', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const enabled = req.body?.enabled === true;
      const intervalMinutes = Number(req.body?.intervalMinutes || 360);
      const scheduler = updateMoneyHunterScheduler(enabled, intervalMinutes);
      res.json({ scheduler, dashboard: getAdminMoneyHunterDashboard() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update scheduler.' });
    }
  });
}
