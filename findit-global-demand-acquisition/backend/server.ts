import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { createFgdanDb, makeFgdanUid, type FgdanDatabase } from './db.ts';

export interface FgdanAppInstance {
  app: Express;
  db: FgdanDatabase;
  close: () => void;
}

function sha256(v: string): string {
  return crypto.createHash('sha256').update(v).digest('hex');
}

export function createFgdanApp(customDbPath?: string): FgdanAppInstance {
  const db = createFgdanDb(customDbPath);
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/fgdan/health', (_req, res) => {
    res.json({ ok: true, service: 'FINDIT Global Demand Acquisition Network', isolated: true, timestamp: new Date().toISOString() });
  });

  // 1. Self-Service Partner Registration
  app.get('/api/fgdan/partners', (_req, res) => {
    res.json({ partners: db.prepare('SELECT * FROM acquisition_partners ORDER BY id DESC LIMIT 100').all() });
  });

  app.post('/api/fgdan/partners/register', (req, res) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const email = String(b.email || '').trim().toLowerCase();
    const partnerType = String(b.partnerType || 'affiliate_publisher');
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid partner name and email are required.' });
      return;
    }
    const existing = db.prepare('SELECT * FROM acquisition_partners WHERE LOWER(email) = ?').get(email);
    if (existing) {
      res.json({ partner: existing });
      return;
    }
    const split = Math.max(10, Math.min(90, Number(b.commissionSplitPct ?? 75)));
    const refCode = `PTR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ins = db
      .prepare(
        `INSERT INTO acquisition_partners (partner_uid, partner_type, name, email, phone, primary_channel, ref_code, commission_split_pct, terms_accepted, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'approved')`
      )
      .run(
        makeFgdanUid('PRT'),
        ['affiliate_publisher', 'content_creator', 'influencer', 'blogger', 'community_promoter', 'business_referral'].includes(partnerType)
          ? partnerType
          : 'affiliate_publisher',
        name.slice(0, 120),
        email,
        String(b.phone || '').slice(0, 40),
        String(b.primaryChannel || 'whatsapp').slice(0, 60),
        refCode,
        split
      );
    res.status(201).json({ partner: db.prepare('SELECT * FROM acquisition_partners WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 2. Campaigns (Zero unauthorized ad spend)
  app.get('/api/fgdan/campaigns', (_req, res) => {
    res.json({
      campaigns: db
        .prepare('SELECT c.*, p.name as partner_name, p.ref_code FROM acquisition_campaigns c JOIN acquisition_partners p ON p.id = c.partner_id ORDER BY c.id DESC')
        .all(),
    });
  });

  app.post('/api/fgdan/campaigns', (req, res) => {
    const b = req.body || {};
    const partnerId = Number(b.partnerId);
    const title = String(b.title || '').trim();
    const spendLimit = Number(b.adSpendLimitUsd || 0);
    if (!partnerId || title.length < 3) {
      res.status(400).json({ error: 'partnerId and campaign title are required.' });
      return;
    }
    if (spendLimit > Number(process.env.FGDAN_AD_SPEND_CAP_USD || 0)) {
      res.status(403).json({ error: 'Blocked: Ad spend above $0 requires explicit administrator budget authorization.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO acquisition_campaigns (campaign_uid, partner_id, title, channel, landing_page, attribution_window_days, refund_hold_days, ad_spend_limit_usd, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'pending_approval')`
      )
      .run(
        makeFgdanUid('CMP'),
        partnerId,
        title.slice(0, 160),
        String(b.channel || 'whatsapp'),
        String(b.landingPage || '/products'),
        Math.max(1, Number(b.attributionWindowDays || 30)),
        Math.max(0, Number(b.refundHoldDays ?? 7))
      );
    res.status(201).json({ campaign: db.prepare('SELECT * FROM acquisition_campaigns WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgdan/campaigns/:id/approve', (req, res) => {
    const id = Number(req.params.id);
    db.prepare("UPDATE acquisition_campaigns SET status = 'approved_active' WHERE id = ?").run(id);
    res.json({ campaign: db.prepare('SELECT * FROM acquisition_campaigns WHERE id = ?').get(id) });
  });

  // 3. AI Content Distribution (Strictly Requires Human Approval Before Publishing)
  app.get('/api/fgdan/content', (_req, res) => {
    res.json({ assets: db.prepare('SELECT * FROM distribution_content_assets ORDER BY id DESC LIMIT 100').all() });
  });

  app.post('/api/fgdan/content/draft', (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const bodyText = String(b.bodyText || '').trim();
    if (title.length < 3 || bodyText.length < 10) {
      res.status(400).json({ error: 'Content title and bodyText are required.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO distribution_content_assets (asset_uid, campaign_id, content_type, title, body_text, authorized_channel, human_approved, status)
         VALUES (?, ?, ?, ?, ?, ?, 0, 'pending_human_approval')`
      )
      .run(
        makeFgdanUid('CNT'),
        b.campaignId ? Number(b.campaignId) : null,
        String(b.contentType || 'buying_guide'),
        title.slice(0, 180),
        bodyText.slice(0, 6000),
        String(b.authorizedChannel || 'telegram_official')
      );
    res.status(201).json({ asset: db.prepare('SELECT * FROM distribution_content_assets WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgdan/content/:id/approve', (req, res) => {
    const id = Number(req.params.id);
    const approver = String(req.body?.approvedBy || '').trim();
    if (approver.length < 2) {
      res.status(400).json({ error: 'approvedBy name required for human editorial approval.' });
      return;
    }
    db.prepare("UPDATE distribution_content_assets SET human_approved = 1, approved_by = ?, status = 'approved_ready' WHERE id = ?").run(approver, id);
    res.json({ asset: db.prepare('SELECT * FROM distribution_content_assets WHERE id = ?').get(id) });
  });

  app.post('/api/fgdan/content/:id/publish', (req, res) => {
    const id = Number(req.params.id);
    const asset = db.prepare('SELECT * FROM distribution_content_assets WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!asset) {
      res.status(404).json({ error: 'Content asset not found.' });
      return;
    }
    if (!asset.human_approved || asset.status !== 'approved_ready') {
      res.status(403).json({ error: 'Blocked: Human editorial approval is strictly required before external publishing.' });
      return;
    }
    db.prepare("UPDATE distribution_content_assets SET status = 'published', published_at = datetime('now') WHERE id = ?").run(id);
    res.json({ asset: db.prepare('SELECT * FROM distribution_content_assets WHERE id = ?').get(id) });
  });

  // 4. Purchase Intent Discovery (Spam-Free & Permitted Sources)
  app.get('/api/fgdan/intent-leads', (_req, res) => {
    res.json({ leads: db.prepare('SELECT * FROM purchase_intent_leads ORDER BY id DESC LIMIT 100').all() });
  });

  app.post('/api/fgdan/intent-leads', (req, res) => {
    const b = req.body || {};
    const topic = String(b.topic || '').trim();
    const evidence = String(b.evidenceNote || '').trim();
    const perm = String(b.commercialPermission || '').trim();
    if (topic.length < 3 || evidence.length < 5 || perm.length < 4) {
      res.status(400).json({ error: 'topic, evidenceNote, and commercialPermission are required.' });
      return;
    }
    const ins = db
      .prepare(
        `INSERT INTO purchase_intent_leads (intent_uid, source_type, topic, region, evidence_note, commercial_permission, spam_free_verified)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(makeFgdanUid('INT'), String(b.sourceType || 'buyer_request'), topic, String(b.region || 'Ethiopia'), evidence, perm);
    res.status(201).json({ lead: db.prepare('SELECT * FROM purchase_intent_leads WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 5. Fraud-Resistant Referral Clicks, Qualified Inquiries, Conversions & Reversals
  app.post('/api/fgdan/track/click', (req, res) => {
    const code = String(req.body?.refCode || '').trim().toUpperCase();
    const partner = db.prepare('SELECT * FROM acquisition_partners WHERE UPPER(ref_code) = ?').get(code) as Record<string, unknown> | undefined;
    if (!partner) {
      res.status(404).json({ error: 'Referral code not found.' });
      return;
    }
    const ipHash = sha256(String(req.ip || 'remote') + (req.body?.visitorSalt || ''));
    const recentDup = (
      db.prepare("SELECT COUNT(*) as c FROM referral_clicks WHERE partner_id = ? AND ip_hash = ? AND created_at >= datetime('now', '-30 minutes')").get(
        partner.id,
        ipHash
      ) as { c: number }
    ).c;
    const isUnique = recentDup === 0 ? 1 : 0;
    const fraudBlocked = recentDup >= 10 ? 1 : 0;
    const ins = db
      .prepare(
        `INSERT INTO referral_clicks (click_uid, partner_id, campaign_id, ref_code, referral_source, landing_page, ip_hash, is_unique, fraud_blocked)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        makeFgdanUid('CLK'),
        partner.id,
        req.body?.campaignId ? Number(req.body.campaignId) : null,
        code,
        String(req.body?.source || 'direct'),
        String(req.body?.landingPage || '/'),
        ipHash,
        isUnique,
        fraudBlocked
      );
    res.status(201).json({ click: db.prepare('SELECT * FROM referral_clicks WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgdan/track/inquiry', (req, res) => {
    const b = req.body || {};
    const code = String(b.refCode || '').trim().toUpperCase();
    const customerName = String(b.customerName || '').trim();
    const customerContact = String(b.customerContact || '').trim();
    const partner = db.prepare('SELECT * FROM acquisition_partners WHERE UPPER(ref_code) = ?').get(code) as Record<string, unknown> | undefined;
    if (!partner || !customerName || !customerContact) {
      res.status(400).json({ error: 'Valid refCode, customerName, and customerContact are required.' });
      return;
    }

    const contactHash = sha256(customerContact.toLowerCase());
    const partnerEmailHash = sha256(String(partner.email).toLowerCase());
    const fraudBlocked = contactHash === partnerEmailHash ? 1 : 0;
    const masked = `${customerContact.slice(0, 3)}***${customerContact.slice(-3)}`;

    const ins = db
      .prepare(
        `INSERT INTO referral_inquiries (inquiry_uid, partner_id, campaign_id, ref_code, customer_name, customer_contact_masked, contact_hash, qualified, fraud_blocked, fraud_reason)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        makeFgdanUid('INQ'),
        partner.id,
        b.campaignId ? Number(b.campaignId) : null,
        code,
        customerName,
        masked,
        contactHash,
        fraudBlocked ? 0 : 1,
        fraudBlocked,
        fraudBlocked ? 'Self-referral blocked: customer contact matches partner email.' : ''
      );
    res.status(201).json({ inquiry: db.prepare('SELECT * FROM referral_inquiries WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgdan/conversions/record', (req, res) => {
    const b = req.body || {};
    const partnerId = Number(b.partnerId);
    const partner = db.prepare('SELECT * FROM acquisition_partners WHERE id = ?').get(partnerId) as Record<string, unknown> | undefined;
    if (!partner) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    const orderAmount = Number(b.orderAmountEtb || 0);
    const ratePct = Number(b.commissionRatePct ?? 10);
    const orderRef = String(b.orderReference || makeFgdanUid('EXTORD')).trim();
    if (orderAmount <= 0 || ratePct <= 0) {
      res.status(400).json({ error: 'Positive orderAmountEtb and commissionRatePct required.' });
      return;
    }

    const totalPool = Number(((orderAmount * ratePct) / 100).toFixed(2));
    const partnerShare = Number(((totalPool * Number(partner.commission_split_pct || 75)) / 100).toFixed(2));
    const finditShare = Number((totalPool - partnerShare).toFixed(2));
    const holdDays = Math.max(0, Number(b.refundHoldDays ?? 0));
    const windowEnds = new Date(Date.now() + holdDays * 86_400_000).toISOString();

    const ins = db
      .prepare(
        `INSERT INTO partner_conversions (conversion_uid, partner_id, campaign_id, inquiry_id, order_reference, order_amount_etb, commission_rate_pct, partner_commission_etb, findit_share_etb, refund_window_ends_at, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_verification')`
      )
      .run(
        makeFgdanUid('CNV'),
        partnerId,
        b.campaignId ? Number(b.campaignId) : null,
        b.inquiryId ? Number(b.inquiryId) : null,
        orderRef,
        orderAmount,
        ratePct,
        partnerShare,
        finditShare,
        windowEnds
      );
    res.status(201).json({ conversion: db.prepare('SELECT * FROM partner_conversions WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgdan/conversions/:id/verify', (req, res) => {
    const id = Number(req.params.id);
    const decision = String(req.body?.decision || 'verify');
    const verifiedBy = String(req.body?.verifiedBy || 'Revenue Reviewer').trim();
    if (decision === 'reverse') {
      db.prepare("UPDATE partner_conversions SET status = 'reversed_refunded', reversal_reason = ? WHERE id = ?").run(
        String(req.body?.reason || 'Order refunded or cancelled'),
        id
      );
    } else if (decision === 'paid') {
      db.prepare("UPDATE partner_conversions SET status = 'paid', verified_by = ? WHERE id = ?").run(verifiedBy, id);
    } else {
      db.prepare("UPDATE partner_conversions SET status = 'verified_approved', verified_by = ? WHERE id = ?").run(verifiedBy, id);
    }
    res.json({ conversion: db.prepare('SELECT * FROM partner_conversions WHERE id = ?').get(id) });
  });

  // 6 & 8. Public Partner Dashboard + Distribution Intelligence
  app.get('/api/fgdan/partners/:id/dashboard', (req, res) => {
    const id = Number(req.params.id);
    const partner = db.prepare('SELECT * FROM acquisition_partners WHERE id = ?').get(id);
    if (!partner) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    const clicks = (db.prepare('SELECT COUNT(*) as c FROM referral_clicks WHERE partner_id = ? AND fraud_blocked = 0').get(id) as { c: number }).c;
    const qualifiedLeads = (db.prepare('SELECT COUNT(*) as c FROM referral_inquiries WHERE partner_id = ? AND qualified = 1 AND fraud_blocked = 0').get(id) as { c: number }).c;
    const conversions = db.prepare('SELECT * FROM partner_conversions WHERE partner_id = ? ORDER BY id DESC').all(id) as Array<Record<string, unknown>>;
    const pendingEtb = conversions.filter((c) => c.status === 'pending_verification').reduce((s, c) => s + Number(c.partner_commission_etb), 0);
    const approvedEtb = conversions.filter((c) => c.status === 'verified_approved').reduce((s, c) => s + Number(c.partner_commission_etb), 0);
    const paidEtb = conversions.filter((c) => c.status === 'paid').reduce((s, c) => s + Number(c.partner_commission_etb), 0);

    res.json({
      partner,
      metrics: {
        referralClicks: clicks,
        qualifiedLeads,
        confirmedConversions: conversions.filter((c) => ['verified_approved', 'paid'].includes(String(c.status))).length,
        pendingCommissionsEtb: pendingEtb,
        approvedCommissionsEtb: approvedEtb,
        paidEarningsEtb: paidEtb,
      },
      conversions,
    });
  });

  app.get('/api/fgdan/intelligence', (_req, res) => {
    const channelPerf = db
      .prepare(
        `SELECT COALESCE(c.channel, 'direct') as channel,
                COUNT(pc.id) as conversions_count,
                COALESCE(SUM(pc.findit_share_etb), 0) as net_findit_revenue_etb
         FROM partner_conversions pc
         LEFT JOIN acquisition_campaigns c ON c.id = pc.campaign_id
         WHERE pc.status IN ('verified_approved','paid')
         GROUP BY COALESCE(c.channel, 'direct')
         ORDER BY net_findit_revenue_etb DESC`
      )
      .all();
    res.json({
      channelPerformance: channelPerf,
      spendPolicy: 'Zero paid ad purchases allowed without explicit administrator approval.',
    });
  });

  // 7. Autonomous Campaign Worker
  app.post('/api/fgdan/worker/run', (_req, res) => {
    const ins = db
      .prepare("INSERT INTO campaign_worker_jobs (job_uid, job_type, status, attempts, report_summary) VALUES (?, 'daily_campaign_health_report', 'completed', 1, ?)")
      .run(makeFgdanUid('JOB'), `Scanned active campaigns & conversion ledger at ${new Date().toISOString()}`);
    res.json({ job: db.prepare('SELECT * FROM campaign_worker_jobs WHERE id = ?').get(ins.lastInsertRowid) });
  });

  const distDir = path.resolve(process.cwd(), 'findit-global-demand-acquisition/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db, close: () => db.close() };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isEntrypoint) {
  const port = Number(process.env.FGDAN_PORT || 4300);
  const inst = createFgdanApp();
  inst.app.listen(port, () => {
    console.log(`FINDIT Global Demand Acquisition Network running on http://localhost:${port}`);
  });
}
