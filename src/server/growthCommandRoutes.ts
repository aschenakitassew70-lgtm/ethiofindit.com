import crypto from 'node:crypto';
import type { Express, Request, RequestHandler, Response } from 'express';
import { db } from './db.ts';
import {
  ContentStudioAgent,
  getFirst7DayLaunchPlan,
  getGrowthAutomationState,
  getGrowthCommandOverview,
  getMyRevenueDashboardSummary,
  initGrowthCommandTables,
  logGrowthAudit,
  MerchantAcquisitionAgent,
  runScheduledCadence,
  SponsorDiscoveryAgent,
  SponsorSalesAndRevenueAgent,
  toggleFirst7DayLaunchStep,
  TrafficAndSEOAgent,
  type GrowthOperatingMode,
  type MarketingStudioAsset,
  type SponsorAgreementInvoice,
  type SponsorshipPackage,
  type SponsorProspect,
} from './growthCommandEngine.ts';
import {
  ApolloAgent,
  checkBudgetGuard,
  getFourAgentsOverview,
  initFourAgentTables,
  MetricoolAgent,
  OpenSeoAgent,
  testAgentConnection,
  TinyFishAgent,
  updateAgentBudget,
  type FourAgentKey,
} from './fourAgentsEngine.ts';


interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone: string;
  [key: string]: unknown;
}

type AuthedReq = Request & { user?: AuthUser };

export interface GrowthCommandRouterDeps {
  attachUser: RequestHandler;
  requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => RequestHandler;
  aiLimiter: RequestHandler;
  leadsLimiter: RequestHandler;
  getPublicBaseUrl: (req: Request) => string;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function registerGrowthCommandRoutes(app: Express, deps: GrowthCommandRouterDeps): void {
  initGrowthCommandTables();
  const adminOnly = deps.requireRole(['admin']);

  // 1. Unified Command Center Overview & My Revenue Dashboard (100% Real Analytics, Revenue Ledger & Integrations)
  app.get('/api/admin/growth-command/overview', adminOnly, (_req: AuthedReq, res: Response) => {
    try {
      const overview = getGrowthCommandOverview();
      const myRevenue = getMyRevenueDashboardSummary();
      const launchPlan = getFirst7DayLaunchPlan();
      const merchantOpportunities = MerchantAcquisitionAgent.inspectMerchantOpportunities();
      const monetizationReceipts = db
        .prepare('SELECT * FROM monetization_receipts ORDER BY id DESC LIMIT 30')
        .all();
      const sponsorInquiries = db
        .prepare('SELECT * FROM sponsor_inquiries ORDER BY id DESC LIMIT 30')
        .all();
      res.json({
        overview,
        myRevenue,
        launchPlan,
        merchantOpportunities,
        monetizationReceipts,
        sponsorInquiries,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load command overview' });
    }
  });

  app.get('/api/admin/growth-command/my-revenue', adminOnly, (_req: AuthedReq, res: Response) => {
    try {
      res.json({ myRevenue: getMyRevenueDashboardSummary() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load My Revenue Dashboard' });
    }
  });

  app.get('/api/admin/growth-command/merchant-agent', adminOnly, (_req: AuthedReq, res: Response) => {
    res.json({ merchantOpportunities: MerchantAcquisitionAgent.inspectMerchantOpportunities() });
  });

  app.post(
    '/api/admin/growth-command/merchant-agent/prepare-invite',
    deps.aiLimiter,
    adminOnly,
    async (req: AuthedReq, res: Response) => {
      try {
        const merchantName = String(req.body?.merchantName || '').trim();
        if (merchantName.length < 2) {
          res.status(400).json({ error: 'Merchant or business name is required.' });
          return;
        }
        const draft = await MerchantAcquisitionAgent.prepareMerchantInvitationDraft({
          merchantName,
          merchantCity: String(req.body?.merchantCity || 'Addis Ababa').trim(),
          focusTopic: String(req.body?.focusTopic || 'Verified Storefront & Lead Growth').trim(),
          productId: req.body?.productId ? Number(req.body.productId) : null,
          language: ['en', 'am', 'bilingual'].includes(String(req.body?.language))
            ? (String(req.body.language) as 'en' | 'am' | 'bilingual')
            : 'bilingual',
          baseUrl: deps.getPublicBaseUrl(req),
          actorUserId: req.user?.id,
        });
        res.status(201).json({ ok: true, draft });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to prepare merchant invitation' });
      }
    }
  );

  app.get('/api/admin/growth-command/launch-7day', adminOnly, (_req: AuthedReq, res: Response) => {
    res.json({ launchPlan: getFirst7DayLaunchPlan() });
  });

  app.post('/api/admin/growth-command/launch-7day/toggle', adminOnly, (req: AuthedReq, res: Response) => {
    const dayKey = String(req.body?.dayKey || '').trim();
    const completed = Boolean(req.body?.completed);
    if (!/^day_[1-7]$/.test(dayKey)) {
      res.status(400).json({ error: 'Invalid dayKey (expected day_1..day_7).' });
      return;
    }
    res.json({ ok: true, launchPlan: toggleFirst7DayLaunchStep(dayKey, completed, req.user?.id) });
  });

  // 2. AI Traffic & SEO Intelligence + Bilingual Guide Publishing
  app.get('/api/admin/growth-command/seo-traffic', adminOnly, (_req: AuthedReq, res: Response) => {
    const report = TrafficAndSEOAgent.inspectTechnicalAndContentGaps();
    res.json({ report });
  });

  app.post(
    '/api/admin/growth-command/seo-traffic/generate-guide',
    deps.aiLimiter,
    adminOnly,
    async (req: AuthedReq, res: Response) => {
      try {
        const targetCategory = String(req.body?.targetCategory || 'electronics-gadgets').trim();
        const targetCity = String(req.body?.targetCity || 'Addis Ababa').trim();
        const focusKeyword = String(req.body?.focusKeyword || '').trim();
        const draft = await TrafficAndSEOAgent.generateLandingGuideDraft({
          targetCategory,
          targetCity,
          focusKeyword,
          actorUserId: req.user?.id,
        });
        res.status(201).json({ draft });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to draft guide' });
      }
    }
  );

  app.patch('/api/admin/growth-command/guides/:contentId/decision', adminOnly, (req: AuthedReq, res: Response) => {
    const decision = String(req.body?.decision || '').trim();
    if (!['approved', 'rejected'].includes(decision)) {
      res.status(400).json({ error: 'Decision must be approved or rejected.' });
      return;
    }
    const contentId = String(req.params.contentId || '').trim();
    const row = db.prepare('SELECT id, title, slug FROM fie_content_drafts WHERE content_id = ?').get(contentId) as
      | { id: number; title: string; slug: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Guide draft not found.' });
      return;
    }
    db.prepare(
      `UPDATE fie_content_drafts
       SET approval_status = ?, published_at = CASE WHEN ? = 'approved' THEN datetime('now') ELSE NULL END
       WHERE content_id = ?`
    ).run(decision, decision, contentId);

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'SEOAgent',
      action: `guide_${decision}`,
      targetType: 'fie_content_drafts',
      targetId: contentId,
      details: { title: row.title, slug: row.slug },
    });
    res.json({ ok: true, contentId, approvalStatus: decision });
  });

  // Public approved guide fetch for /guides/:slug
  app.get('/api/guides/:slug', (req: Request, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const guide = db
      .prepare("SELECT * FROM fie_content_drafts WHERE slug = ? AND approval_status = 'approved'")
      .get(slug);
    if (!guide) {
      res.status(404).json({ error: 'Published guide not found.' });
      return;
    }
    res.json({ guide });
  });

  // 3. Sponsor Discovery & Searchable CRM
  app.get('/api/admin/growth-command/sponsors', adminOnly, (req: AuthedReq, res: Response) => {
    const prospects = SponsorDiscoveryAgent.listProspects({
      sector: String(req.query.sector || 'All'),
      status: String(req.query.status || 'All'),
      q: String(req.query.q || ''),
    });
    res.json({ prospects });
  });

  app.post(
    '/api/admin/growth-command/sponsors/discover',
    deps.aiLimiter,
    adminOnly,
    async (req: AuthedReq, res: Response) => {
      try {
        const sector = String(req.body?.sector || 'Electronics & Smartphone Distributors').trim();
        const country = String(req.body?.country || 'Ethiopia').trim();
        const result = await SponsorDiscoveryAgent.discoverProspects({
          sector,
          country,
          actorUserId: req.user?.id,
        });
        res.json({ ok: true, ...result });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Discovery failed' });
      }
    }
  );

  app.post('/api/admin/growth-command/sponsors', adminOnly, (req: AuthedReq, res: Response) => {
    const companyName = String(req.body?.companyName || '').trim();
    if (companyName.length < 2) {
      res.status(400).json({ error: 'Company name is required.' });
      return;
    }
    const existing = db
      .prepare('SELECT id FROM sponsor_prospects WHERE lower(company_name) = lower(?)')
      .get(companyName) as { id: number } | undefined;
    if (existing) {
      res.status(409).json({ error: 'Duplicate prospect already exists in CRM.' });
      return;
    }

    const uid = `SPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const website = String(req.body?.officialWebsite || '').trim();
    const safeWeb = /^https?:\/\//i.test(website) ? website : '';
    const email = String(req.body?.contactEmail || '').trim();
    const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '';

    const r = db
      .prepare(
        `INSERT INTO sponsor_prospects
           (prospect_uid, company_name, official_website, contact_email, partnership_contact,
            sector_category, country, advertising_opportunity, suggested_package_slug,
            commercial_fit_score, research_source, evidence_note, contact_status, unsubscribe_token)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admin Added', ?, 'researched', ?)`
      )
      .run(
        uid,
        companyName.slice(0, 140),
        safeWeb.slice(0, 300),
        safeEmail.slice(0, 160),
        String(req.body?.partnershipContact || '').slice(0, 160),
        String(req.body?.sectorCategory || 'Local & International Businesses').slice(0, 80),
        String(req.body?.country || 'Ethiopia').slice(0, 60),
        String(req.body?.advertisingOpportunity || '').slice(0, 400),
        String(req.body?.suggestedPackageSlug || 'growth'),
        Math.min(99, Math.max(40, Number(req.body?.commercialFitScore || 80))),
        String(req.body?.evidenceNote || '').slice(0, 400),
        crypto.randomBytes(12).toString('hex')
      );

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'SponsorDiscoveryAgent',
      action: 'add_prospect_manual',
      targetType: 'sponsor_prospects',
      targetId: uid,
      details: { companyName },
    });

    res.status(201).json({ id: Number(r.lastInsertRowid), prospectUid: uid });
  });

  app.patch('/api/admin/growth-command/sponsors/:id', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const prospect = db.prepare('SELECT * FROM sponsor_prospects WHERE id = ?').get(id) as
      | SponsorProspect
      | undefined;
    if (!prospect) {
      res.status(404).json({ error: 'Prospect not found.' });
      return;
    }

    const email = req.body?.contact_email !== undefined ? String(req.body.contact_email).trim() : prospect.contact_email;
    const status = req.body?.contact_status !== undefined ? String(req.body.contact_status).trim() : prospect.contact_status;
    const notes = req.body?.reply_notes !== undefined ? String(req.body.reply_notes).trim() : prospect.reply_notes;
    const subject =
      req.body?.outreach_subject !== undefined ? String(req.body.outreach_subject).trim() : prospect.outreach_subject;
    const draft =
      req.body?.outreach_draft !== undefined ? String(req.body.outreach_draft).trim() : prospect.outreach_draft;

    db.prepare(
      `UPDATE sponsor_prospects
       SET contact_email = ?, contact_status = ?, reply_notes = ?, outreach_subject = ?, outreach_draft = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(email.slice(0, 160), status, notes.slice(0, 1000), subject.slice(0, 200), draft.slice(0, 5000), id);

    res.json({ ok: true });
  });

  // 4. Compliant Sponsor Outreach Draft & Human-Approved Dispatch
  app.post(
    '/api/admin/growth-command/sponsors/:id/draft-outreach',
    deps.aiLimiter,
    adminOnly,
    async (req: AuthedReq, res: Response) => {
      try {
        const id = Number(req.params.id);
        const baseUrl = deps.getPublicBaseUrl(req);
        const result = await SponsorDiscoveryAgent.prepareOutreachDraft(id, baseUrl, req.user?.id);
        res.json({ ok: true, ...result });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to prepare outreach draft' });
      }
    }
  );

  app.post('/api/admin/growth-command/sponsors/:id/approve-send', adminOnly, async (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const prospect = db.prepare('SELECT * FROM sponsor_prospects WHERE id = ?').get(id) as
      | SponsorProspect
      | undefined;
    if (!prospect) {
      res.status(404).json({ error: 'Prospect not found.' });
      return;
    }
    if (prospect.unsubscribed) {
      res.status(400).json({ error: 'Prospect is unsubscribed and blocked from email outreach.' });
      return;
    }

    const state = getGrowthAutomationState();
    if (state.emailsSentToday >= state.dailyEmailCap) {
      res.status(429).json({
        error: `Daily compliant email limit reached (${state.emailsSentToday}/${state.dailyEmailCap}). Adjust cap or wait until tomorrow.`,
      });
      return;
    }

    const recipientEmail = String(req.body?.contactEmail || prospect.contact_email || '').trim();
    const subject = String(req.body?.subject || prospect.outreach_subject || '').trim();
    const body = String(req.body?.body || prospect.outreach_draft || '').trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail)) {
      res.status(400).json({ error: 'Valid public business email required before sending.' });
      return;
    }
    if (!subject || !body) {
      res.status(400).json({ error: 'Outreach subject and body cannot be empty.' });
      return;
    }

    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const fromAddr = (process.env.EMAIL_FROM || 'partnerships@finditethio.com').trim();

    if (resendKey) {
      try {
        const sendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [recipientEmail],
            subject,
            text: body,
          }),
        });
        if (!sendRes.ok) {
          const errText = await sendRes.text();
          res.status(502).json({ error: `Email provider rejected send: ${errText.slice(0, 200)}` });
          return;
        }
        db.prepare(
          `UPDATE sponsor_prospects
           SET contact_email = ?, outreach_subject = ?, outreach_draft = ?,
               contact_status = 'approved_sent', sent_at = datetime('now'), updated_at = datetime('now')
           WHERE id = ?`
        ).run(recipientEmail, subject, body, id);

        logGrowthAudit({
          actorUserId: req.user?.id,
          actorRole: 'admin',
          agentName: 'SponsorSalesAgent',
          action: 'send_approved_sponsor_email',
          targetType: 'sponsor_prospects',
          targetId: String(id),
          details: { recipientEmail, provider: 'resend' },
        });
        res.json({ ok: true, deliveryMode: 'resend_sent', recipientEmail });
        return;
      } catch (err) {
        res.status(502).json({ error: err instanceof Error ? err.message : 'Email send failed' });
        return;
      }
    }

    // Honest fallback when RESEND_API_KEY is not configured: mark approved for manual email client send
    db.prepare(
      `UPDATE sponsor_prospects
       SET contact_email = ?, outreach_subject = ?, outreach_draft = ?,
           contact_status = 'approved_manual', updated_at = datetime('now')
       WHERE id = ?`
    ).run(recipientEmail, subject, body, id);

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'SponsorSalesAgent',
      action: 'approve_sponsor_email_manual',
      targetType: 'sponsor_prospects',
      targetId: String(id),
      details: { recipientEmail, note: 'RESEND_API_KEY not configured; queued for manual email client' },
    });

    res.json({
      ok: true,
      deliveryMode: 'manual_required',
      message: 'Approved and saved. Configure RESEND_API_KEY in Settings > Secrets for direct server sending, or open your mail client.',
      mailtoUrl: `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
    });
  });

  app.get('/api/sponsors/unsubscribe', (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    if (!token) {
      res.status(400).send('Invalid unsubscribe link.');
      return;
    }
    const row = db.prepare('SELECT id, company_name FROM sponsor_prospects WHERE unsubscribe_token = ?').get(token) as
      | { id: number; company_name: string }
      | undefined;
    if (row) {
      db.prepare(
        `UPDATE sponsor_prospects SET unsubscribed = 1, contact_status = 'unsubscribed', updated_at = datetime('now') WHERE id = ?`
      ).run(row.id);
    }
    res.status(200).setHeader('Content-Type', 'text/html').send(
      `<!doctype html><html><body style="font-family:sans-serif;padding:40px;max-width:560px;margin:auto;">
        <h2>Opt-Out Confirmed</h2>
        <p>${row ? `${escapeHtml(row.company_name)} has been removed from FINDIT ETHIO sponsorship outreach.` : 'Your preference has been recorded.'}</p>
      </body></html>`
    );
  });

  // 5. Sponsorship Packages, Media Kit, Proposals, Invoices & Public Sponsor Inquiry
  app.get('/api/sponsors/media-kit', (_req: Request, res: Response) => {
    res.json({ mediaKit: SponsorSalesAndRevenueAgent.getMediaKitAndRateCard() });
  });

  app.post('/api/sponsors/inquire', deps.leadsLimiter, (req: Request, res: Response) => {
    const companyName = String(req.body?.companyName || '').trim();
    const contactName = String(req.body?.contactName || '').trim();
    const contactEmail = String(req.body?.contactEmail || '').trim();
    if (companyName.length < 2 || contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      res.status(400).json({ error: 'Valid company name, contact name, and business email are required.' });
      return;
    }

    const pkgSlug = String(req.body?.packageSlug || 'growth').trim();
    const country = String(req.body?.country || 'Ethiopia').trim();
    const phone = String(req.body?.phone || '').trim();
    const website = /^https?:\/\//i.test(String(req.body?.website || '').trim())
      ? String(req.body.website).trim()
      : '';
    const goal = String(req.body?.campaignGoal || '').trim();
    const budgetNote = String(req.body?.budgetNote || '').trim();

    const r = db
      .prepare(
        `INSERT INTO sponsor_inquiries
           (company_name, contact_name, contact_email, phone, website, package_slug, country, budget_note, campaign_goal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        companyName.slice(0, 140),
        contactName.slice(0, 120),
        contactEmail.slice(0, 160),
        phone.slice(0, 40),
        website.slice(0, 300),
        pkgSlug.slice(0, 40),
        country.slice(0, 60),
        budgetNote.slice(0, 200),
        goal.slice(0, 1000)
      );

    // Also upsert into CRM prospects cleanly if new
    const exists = db
      .prepare('SELECT id FROM sponsor_prospects WHERE lower(company_name) = lower(?)')
      .get(companyName);
    if (!exists) {
      db.prepare(
        `INSERT INTO sponsor_prospects
           (prospect_uid, company_name, official_website, contact_email, partnership_contact,
            sector_category, country, advertising_opportunity, suggested_package_slug,
            commercial_fit_score, research_source, evidence_note, contact_status, unsubscribe_token)
         VALUES (?, ?, ?, ?, ?, 'Inbound Sponsor Inquiry', ?, ?, ?, 95, 'Direct Sponsor Form', ?, 'replied', ?)`
      ).run(
        `SPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        companyName.slice(0, 140),
        website.slice(0, 300),
        contactEmail.slice(0, 160),
        `${contactName}${phone ? ` (${phone})` : ''}`.slice(0, 180),
        country.slice(0, 60),
        goal.slice(0, 400) || `Inbound inquiry for ${pkgSlug}`,
        pkgSlug,
        `Submitted direct inquiry on FINDIT ETHIO.`,
        crypto.randomBytes(12).toString('hex')
      );
    }

    res.status(201).json({ ok: true, inquiryId: Number(r.lastInsertRowid) });
  });

  app.get('/api/admin/growth-command/packages', adminOnly, (_req: AuthedReq, res: Response) => {
    const rows = db.prepare('SELECT * FROM sponsorship_packages ORDER BY tier_order ASC').all() as SponsorshipPackage[];
    res.json({ packages: rows });
  });

  app.patch('/api/admin/growth-command/packages/:slug', adminOnly, (req: AuthedReq, res: Response) => {
    const slug = String(req.params.slug || '').trim();
    const pkg = db.prepare('SELECT * FROM sponsorship_packages WHERE slug = ?').get(slug) as
      | SponsorshipPackage
      | undefined;
    if (!pkg) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }

    const priceEtb = Math.max(0, Number(req.body?.price_etb ?? pkg.price_etb));
    const priceUsd = Math.max(0, Number(req.body?.price_usd ?? pkg.price_usd));
    const durationDays = Math.max(1, Math.round(Number(req.body?.duration_days ?? pkg.duration_days)));
    const inventorySlots = Math.max(1, Math.round(Number(req.body?.inventory_slots ?? pkg.inventory_slots)));
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : pkg.active;

    db.prepare(
      `UPDATE sponsorship_packages
       SET price_etb = ?, price_usd = ?, duration_days = ?, inventory_slots = ?, active = ?, updated_at = datetime('now')
       WHERE slug = ?`
    ).run(priceEtb, priceUsd, durationDays, inventorySlots, active, slug);

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'RevenueAgent',
      action: 'update_sponsorship_package',
      targetType: 'sponsorship_packages',
      targetId: slug,
      details: { priceEtb, priceUsd, durationDays, inventorySlots, active },
    });

    res.json({ ok: true });
  });

  app.get('/api/admin/growth-command/invoices', adminOnly, (_req: AuthedReq, res: Response) => {
    const invoices = db
      .prepare('SELECT * FROM sponsor_agreements_invoices ORDER BY id DESC LIMIT 100')
      .all() as SponsorAgreementInvoice[];
    res.json({ invoices });
  });

  app.post('/api/admin/growth-command/invoices', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const companyName = String(req.body?.companyName || '').trim();
      const contactEmail = String(req.body?.contactEmail || '').trim();
      const packageSlug = String(req.body?.packageSlug || 'growth').trim();
      const prospectId = req.body?.prospectId ? Number(req.body.prospectId) : null;
      if (companyName.length < 2) {
        res.status(400).json({ error: 'Company name is required.' });
        return;
      }
      const created = SponsorSalesAndRevenueAgent.createProposalAndInvoice({
        prospectId,
        companyName,
        contactEmail,
        packageSlug,
        paymentMethod: String(req.body?.paymentMethod || 'telebirr_or_bank'),
        actorUserId: req.user?.id,
      });
      res.status(201).json({ ok: true, ...created });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create proposal invoice' });
    }
  });

  app.post('/api/admin/growth-command/invoices/:id/mark-paid', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const id = Number(req.params.id);
      const ref = String(req.body?.paymentReference || '').trim();
      const result = SponsorSalesAndRevenueAgent.markInvoicePaid(id, ref, req.user?.id);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to verify payment' });
    }
  });

  app.patch('/api/admin/growth-command/invoices/:id/status', adminOnly, (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const inv = db.prepare('SELECT * FROM sponsor_agreements_invoices WHERE id = ?').get(id) as
      | SponsorAgreementInvoice
      | undefined;
    if (!inv) {
      res.status(404).json({ error: 'Invoice not found.' });
      return;
    }
    const agreementStatus = req.body?.agreement_status || inv.agreement_status;
    if (!['draft', 'sent', 'signed', 'cancelled'].includes(agreementStatus)) {
      res.status(400).json({ error: 'Invalid agreement status.' });
      return;
    }
    const impressions =
      req.body?.impressions_delivered !== undefined
        ? Math.max(0, Number(req.body.impressions_delivered))
        : inv.impressions_delivered;
    const clicks =
      req.body?.clicks_delivered !== undefined
        ? Math.max(0, Number(req.body.clicks_delivered))
        : inv.clicks_delivered;

    db.prepare(
      `UPDATE sponsor_agreements_invoices
       SET agreement_status = ?, impressions_delivered = ?, clicks_delivered = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(agreementStatus, impressions, clicks, id);

    res.json({ ok: true });
  });

  // 6. Content & Social Media Studio (Draft -> Edit -> Approve -> Publish)
  app.get('/api/admin/growth-command/studio', adminOnly, (_req: AuthedReq, res: Response) => {
    const assets = db
      .prepare('SELECT * FROM marketing_studio_assets ORDER BY id DESC LIMIT 60')
      .all() as MarketingStudioAsset[];
    res.json({ assets });
  });

  app.post(
    '/api/admin/growth-command/studio/generate',
    deps.aiLimiter,
    adminOnly,
    async (req: AuthedReq, res: Response) => {
      try {
        const channel = String(req.body?.channel || 'facebook') as MarketingStudioAsset['channel'];
        const topicOrFocus = String(req.body?.topicOrFocus || '').trim();
        const productId = req.body?.productId ? Number(req.body.productId) : null;
        const targetLanguage = (['en', 'am', 'bilingual'].includes(String(req.body?.targetLanguage))
          ? String(req.body.targetLanguage)
          : 'bilingual') as 'en' | 'am' | 'bilingual';

        const created = await ContentStudioAgent.generateAsset({
          channel,
          topicOrFocus,
          productId,
          targetLanguage,
          baseUrl: deps.getPublicBaseUrl(req),
          actorUserId: req.user?.id,
        });
        res.status(201).json({ ok: true, asset: created });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to generate studio asset' });
      }
    }
  );

  app.patch('/api/admin/growth-command/studio/:id', adminOnly, async (req: AuthedReq, res: Response) => {
    const id = Number(req.params.id);
    const asset = db.prepare('SELECT * FROM marketing_studio_assets WHERE id = ?').get(id) as
      | MarketingStudioAsset
      | undefined;
    if (!asset) {
      res.status(404).json({ error: 'Studio asset not found.' });
      return;
    }

    const nextTitle = req.body?.title !== undefined ? String(req.body.title).trim().slice(0, 140) : asset.title;
    const nextBody =
      req.body?.content_body !== undefined ? String(req.body.content_body).trim().slice(0, 5000) : asset.content_body;
    const nextStatus = req.body?.status !== undefined ? String(req.body.status).trim() : asset.status;
    if (!['draft', 'approved', 'published', 'archived'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }

    let publishedRef = asset.published_channel_ref;
    if (nextStatus === 'published') {
      const tgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
      const tgChat = (process.env.TELEGRAM_CHANNEL_ID || '').trim();
      const webhookUrl = (process.env.SOCIAL_PUBLISH_WEBHOOK_URL || '').trim();

      if (tgToken && tgChat) {
        try {
          const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: tgChat, text: `${nextTitle}\n\n${nextBody}` }),
          });
          if (tgRes.ok) {
            publishedRef = 'telegram_channel_dispatched';
          }
        } catch {
          // leave publishedRef empty if dispatch fails
        }
      } else if (webhookUrl && /^https:\/\//i.test(webhookUrl)) {
        try {
          const hookRes = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channel: asset.channel, title: nextTitle, content: nextBody, ctaUrl: asset.cta_url }),
          });
          if (hookRes.ok) {
            publishedRef = 'social_webhook_dispatched';
          }
        } catch {
          // ignore
        }
      } else {
        publishedRef = 'approved_ready_to_copy (connect TELEGRAM_BOT_TOKEN or SOCIAL_PUBLISH_WEBHOOK_URL for auto-post)';
      }
    }

    db.prepare(
      `UPDATE marketing_studio_assets
       SET title = ?, content_body = ?, status = ?, published_channel_ref = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(nextTitle, nextBody, nextStatus, publishedRef, id);

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'ContentAgent',
      action: `studio_asset_${nextStatus}`,
      targetType: 'marketing_studio_assets',
      targetId: asset.asset_uid,
      details: { publishedRef },
    });

    res.json({ ok: true, status: nextStatus, publishedRef });
  });

  // 7. Operating Modes, 8 Modular Agents, Scheduler & Audit Log
  app.get('/api/admin/growth-command/workforce', adminOnly, (_req: AuthedReq, res: Response) => {
    initGrowthCommandTables();
    const agents = db.prepare('SELECT * FROM growth_modular_agents ORDER BY agent_key ASC').all();
    const schedulerLogs = db.prepare('SELECT * FROM growth_scheduler_logs ORDER BY id DESC LIMIT 30').all();
    const auditLogs = db.prepare('SELECT * FROM growth_audit_logs ORDER BY id DESC LIMIT 50').all();
    const automationState = getGrowthAutomationState();
    res.json({ agents, schedulerLogs, auditLogs, automationState });
  });

  app.post('/api/admin/growth-command/mode', adminOnly, (req: AuthedReq, res: Response) => {
    const mode = String(req.body?.operatingMode || '').trim() as GrowthOperatingMode;
    if (!['OFF', 'ASSISTED', 'CONTROLLED', 'ADVANCED'].includes(mode)) {
      res.status(400).json({ error: 'Operating mode must be OFF, ASSISTED, CONTROLLED, or ADVANCED.' });
      return;
    }
    db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('operating_mode', ?)").run(mode);
    if (req.body?.schedulerEnabled !== undefined) {
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('scheduler_enabled', ?)").run(
        req.body.schedulerEnabled ? '1' : '0'
      );
    }
    if (req.body?.dailyEmailCap !== undefined) {
      const cap = Math.min(200, Math.max(1, Math.round(Number(req.body.dailyEmailCap))));
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('daily_email_cap', ?)").run(
        String(cap)
      );
    }
    if (req.body?.maxDailyAiRuns !== undefined) {
      const maxRuns = Math.min(500, Math.max(5, Math.round(Number(req.body.maxDailyAiRuns))));
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('max_daily_ai_runs', ?)").run(
        String(maxRuns)
      );
    }

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'GovernanceGateway',
      action: 'update_operating_mode',
      targetType: 'growth_automation_state',
      targetId: mode,
      details: { mode },
    });

    res.json({ ok: true, automationState: getGrowthAutomationState() });
  });

  app.post('/api/admin/growth-command/agents/:agentKey/toggle', adminOnly, (req: AuthedReq, res: Response) => {
    const key = String(req.params.agentKey || '').trim();
    const existing = db.prepare('SELECT agent_key, enabled FROM growth_modular_agents WHERE agent_key = ?').get(key) as
      | { agent_key: string; enabled: number }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Modular agent not found.' });
      return;
    }
    const nextEnabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : existing.enabled ? 0 : 1;
    db.prepare('UPDATE growth_modular_agents SET enabled = ? WHERE agent_key = ?').run(nextEnabled, key);
    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: key,
      action: nextEnabled ? 'enable_agent' : 'disable_agent',
      targetType: 'growth_modular_agents',
      targetId: key,
    });
    res.json({ ok: true, agentKey: key, enabled: Boolean(nextEnabled) });
  });

  app.post('/api/admin/growth-command/scheduler/run', adminOnly, async (req: AuthedReq, res: Response) => {
    const cadence = String(req.body?.cadence || '1h') as '15m' | '1h' | 'daily' | 'weekly' | 'monthly';
    if (!['15m', '1h', 'daily', 'weekly', 'monthly'].includes(cadence)) {
      res.status(400).json({ error: 'Invalid cadence.' });
      return;
    }
    const out = await runScheduledCadence(cadence, 'manual', req.user?.id);
    res.json(out);
  });

  // 8. Monetization Receipt Logger (Fixes PaidMonetizationModal -> Auditable SQLite Ledger)
  app.post('/api/monetization/submit-receipt', deps.leadsLimiter, deps.attachUser, (req: AuthedReq, res: Response) => {
    initGrowthCommandTables();
    const tierKey = String(req.body?.tierKey || '').trim();
    const tierMap: Record<string, { name: string; amountEtb: number }> = {
      spotlight: { name: 'Homepage Spotlight Boost', amountEtb: 1500 },
      paid_business_profile: { name: 'Paid Verified Business Profile', amountEtb: 1800 },
      pro_seller: { name: 'Verified Pro Seller + Selam AI', amountEtb: 3000 },
    };
    const cfg = tierMap[tierKey];
    if (!cfg) {
      res.status(400).json({ error: 'Invalid paid tier selected.' });
      return;
    }

    const receiptRef = String(req.body?.paymentRef || `FE-BST-${Date.now().toString().slice(-4)}`)
      .trim()
      .slice(0, 64);
    if (receiptRef.length < 4) {
      res.status(400).json({ error: 'Enter a valid payment reference (minimum 4 characters).' });
      return;
    }
    const existing = db.prepare('SELECT id FROM monetization_receipts WHERE receipt_ref = ?').get(receiptRef);
    if (existing) {
      res.status(409).json({ error: 'This payment reference has already been submitted.' });
      return;
    }

    const partnerName = String(req.body?.partnerName || req.user?.name || 'Marketplace Partner').trim().slice(0, 120);
    const partnerPhone = String(req.body?.partnerPhone || req.user?.phone || '').trim().slice(0, 40);
    const listingTitle = String(req.body?.listingTitle || 'Active Storefront').trim().slice(0, 160);
    const paymentEvidence = String(req.body?.paymentEvidence || '').trim().slice(0, 500);

    const ins = db
      .prepare(
        `INSERT INTO monetization_receipts
           (receipt_ref, user_id, partner_name, partner_phone, tier_key, tier_name, listing_title, amount_etb, payment_channel, payment_evidence, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'telebirr_or_cbe', ?, 'pending_verification')`
      )
      .run(
        receiptRef,
        req.user?.id ?? null,
        partnerName,
        partnerPhone,
        tierKey,
        cfg.name,
        listingTitle,
        cfg.amountEtb,
        paymentEvidence
      );

    res.status(201).json({
      ok: true,
      id: Number(ins.lastInsertRowid),
      receiptRef,
      tierKey,
      tierName: cfg.name,
      amountEtb: cfg.amountEtb,
      status: 'pending_verification',
    });
  });

  app.post('/api/admin/growth-command/receipts/:id/verify', adminOnly, (req: AuthedReq, res: Response) => {
    initGrowthCommandTables();
    const id = Number(req.params.id);
    const rec = db.prepare('SELECT * FROM monetization_receipts WHERE id = ?').get(id) as
      | {
          id: number;
          user_id: number | null;
          receipt_ref: string;
          tier_key: string;
          tier_name: string;
          partner_name: string;
          amount_etb: number;
          status: string;
        }
      | undefined;
    if (!rec) {
      res.status(404).json({ error: 'Receipt not found.' });
      return;
    }
    if (rec.status === 'verified_paid') {
      res.json({ ok: true, alreadyVerified: true });
      return;
    }

    const ledgerSource =
      rec.tier_key === 'pro_seller'
        ? 'seller_subscription'
        : rec.tier_key === 'paid_business_profile'
          ? 'business_service'
          : 'featured_listing';
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE monetization_receipts
         SET status = 'verified_paid', verified_by = ?, verified_at = datetime('now')
         WHERE id = ?`
      ).run(req.user?.id ?? null, id);

      if (rec.user_id) {
        if (rec.tier_key === 'pro_seller') {
          db.prepare("UPDATE users SET subscription_tier = 'professional', seller_verified = 1 WHERE id = ?").run(
            rec.user_id
          );
          db.prepare('UPDATE products SET seller_verified = 1 WHERE seller_id = ?').run(rec.user_id);
        } else if (rec.tier_key === 'paid_business_profile') {
          db.prepare('UPDATE users SET seller_verified = 1 WHERE id = ?').run(rec.user_id);
          db.prepare('UPDATE products SET seller_verified = 1 WHERE seller_id = ?').run(rec.user_id);
        }
      }

      db.prepare(
        `INSERT INTO revenue_ledger (source, reference_id, amount_etb, description)
         VALUES (?, ?, ?, ?)`
      ).run(ledgerSource, rec.receipt_ref, rec.amount_etb, `${rec.tier_name} · ${rec.partner_name}`);
    });
    tx();

    logGrowthAudit({
      actorUserId: req.user?.id,
      actorRole: 'admin',
      agentName: 'RevenueAgent',
      action: 'verify_monetization_receipt',
      targetType: 'monetization_receipts',
      targetId: rec.receipt_ref,
      details: { amountEtb: rec.amount_etb, ledgerSource },
    });

    res.json({ ok: true, receiptRef: rec.receipt_ref, amountEtb: rec.amount_etb });
  });

  // ==========================================================================
  // 9. FOUR-AGENT BUSINESS ACTIVATION (Metricool, OpenSEO, Apollo.io, TinyFish)
  // ==========================================================================
  app.get('/api/admin/four-agents/overview', adminOnly, async (_req: AuthedReq, res: Response) => {
    try {
      initFourAgentTables();
      const overview = getFourAgentsOverview();
      const metricoolAttribution = MetricoolAgent.getSocialPerformanceAndAttribution();
      res.json({
        ...overview,
        metricoolAttribution,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load four-agent overview' });
    }
  });

  app.post('/api/admin/four-agents/:agentKey/test-connection', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const key = String(req.params.agentKey || '').toLowerCase() as FourAgentKey;
      if (!['metricool', 'openseo', 'apollo', 'tinyfish'].includes(key)) {
        res.status(400).json({ error: 'Invalid agent key (expected metricool, openseo, apollo, or tinyfish).' });
        return;
      }
      const testResult = await testAgentConnection(key);
      res.json(testResult);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Connection test failed' });
    }
  });

  app.post('/api/admin/four-agents/:agentKey/run', adminOnly, async (req: AuthedReq, res: Response) => {
    try {
      const key = String(req.params.agentKey || '').toLowerCase() as FourAgentKey;
      if (!['metricool', 'openseo', 'apollo', 'tinyfish'].includes(key)) {
        res.status(400).json({ error: 'Invalid agent key.' });
        return;
      }
      const baseUrl = deps.getPublicBaseUrl(req);

      if (key === 'metricool') {
        const task = MetricoolAgent.createWeeklyMarketingCalendarTask(baseUrl, req.user?.id);
        res.status(201).json({ ok: true, task });
        return;
      }

      if (key === 'openseo') {
        const audit = await OpenSeoAgent.runTechnicalSeoAudit(baseUrl);
        res.json({ ok: true, audit });
        return;
      }

      if (key === 'apollo') {
        const sector = String(req.body?.sector || 'Electronics & Mobile Distributors');
        const country = String(req.body?.country || 'Ethiopia');
        const discovery = await ApolloAgent.runProspectingDiscovery({
          sector,
          country,
          actorUserId: req.user?.id,
        });
        res.json({ ok: true, ...discovery });
        return;
      }

      if (key === 'tinyfish') {
        const cat = String(req.body?.categorySlug || 'electronics-gadgets');
        const guard = checkBudgetGuard('tinyfish', 0);
        if (!guard.allowed) {
          res.status(402).json({ error: guard.reason });
          return;
        }
        const research = await TinyFishAgent.runOpportunityResearch(cat, req.user?.id);
        res.json({ ok: true, research });
        return;
      }
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to run agent task' });
    }
  });

  app.post('/api/admin/four-agents/tasks/:id/decision', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || '').trim();
      if (!['approve', 'reject'].includes(decision)) {
        res.status(400).json({ error: 'Decision must be approve or reject.' });
        return;
      }

      const task = db.prepare('SELECT * FROM four_agent_tasks WHERE id = ?').get(id) as
        | { id: number; agent_key: string; title: string; status: string }
        | undefined;
      if (!task) {
        res.status(404).json({ error: 'Task not found.' });
        return;
      }

      const nextStatus = decision === 'approve' ? 'completed' : 'rejected';
      db.prepare(`
        UPDATE four_agent_tasks
        SET status = ?, approved_by = ?, executed_at = datetime('now')
        WHERE id = ?
      `).run(nextStatus, req.user?.id ?? null, id);

      logGrowthAudit({
        actorUserId: req.user?.id,
        actorRole: 'admin',
        agentName: task.agent_key,
        action: `task_${decision}`,
        targetType: 'four_agent_tasks',
        targetId: String(id),
        details: { title: task.title, decision },
      });

      res.json({ ok: true, taskId: id, status: nextStatus });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to process task decision' });
    }
  });

  app.post('/api/admin/four-agents/:agentKey/budget', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const key = String(req.params.agentKey || '').toLowerCase() as FourAgentKey;
      if (!['metricool', 'openseo', 'apollo', 'tinyfish'].includes(key)) {
        res.status(400).json({ error: 'Invalid agent key.' });
        return;
      }
      const budgetLimitUsd = Number(req.body?.budgetLimitUsd || 0);
      const updated = updateAgentBudget(key, budgetLimitUsd, req.user?.id);
      res.json({ ok: true, config: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update budget limit' });
    }
  });

  app.post('/api/admin/four-agents/openseo/apply-safe-fixes', adminOnly, (req: AuthedReq, res: Response) => {
    try {
      const result = OpenSeoAgent.applySafeSeoFixes(req.user?.id);
      res.json({ ok: true, ...result });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to apply safe SEO fixes' });
    }
  });
}

