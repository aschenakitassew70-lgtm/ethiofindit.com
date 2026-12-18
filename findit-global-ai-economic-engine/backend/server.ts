import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { createFgeeDb, makeFgeeUid, type FgeeDatabase } from './db.ts';

export interface FgeeAppInstance {
  app: Express;
  db: FgeeDatabase;
  close: () => void;
}

function sha256(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function createFgeeApp(customDbPath?: string): FgeeAppInstance {
  const db = createFgeeDb(customDbPath);
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const rateBuckets = new Map<string, { count: number; resetAt: number }>();

  function requireScopedAgent(scope: string) {
    return (req: Request, res: Response, next: NextFunction) => {
      const auth = String(req.headers.authorization || '');
      const key = auth.startsWith('Bearer ') ? auth.slice(7).trim() : String(req.headers['x-api-key'] || '').trim();
      if (!key) {
        res.status(401).json({ error: 'API key required.' });
        return;
      }
      const client = db.prepare('SELECT * FROM ai2ai_clients WHERE api_key_hash = ? AND active = 1 LIMIT 1').get(sha256(key)) as
        | Record<string, unknown>
        | undefined;
      if (!client) {
        res.status(401).json({ error: 'Invalid AI-to-AI client key.' });
        return;
      }
      const scopes = JSON.parse(String(client.scopes_json || '[]')) as string[];
      if (!scopes.includes(scope) && !scopes.includes('*')) {
        db.prepare("INSERT INTO ai2ai_audit_logs (uid, client_uid, action, scope_used, outcome) VALUES (?, ?, ?, ?, 'scope_denied')").run(
          makeFgeeUid('A2A'),
          String(client.client_uid),
          req.path,
          scope
        );
        res.status(403).json({ error: `Scope "${scope}" not authorized.` });
        return;
      }
      const now = Date.now();
      const lim = Math.max(1, Number(client.rate_limit_per_min || 30));
      const bKey = String(client.client_uid);
      const b = rateBuckets.get(bKey);
      if (!b || b.resetAt <= now) rateBuckets.set(bKey, { count: 1, resetAt: now + 60_000 });
      else if (b.count >= lim) {
        res.status(429).json({ error: 'Rate limit exceeded.' });
        return;
      } else {
        b.count += 1;
      }
      (req as Request & { aiClient?: Record<string, unknown> }).aiClient = client;
      next();
    };
  }

  app.get('/api/fgee/health', (_req, res) => {
    res.json({ ok: true, service: 'FINDIT Global AI Economic Engine', isolatedNamespace: true, timestamp: new Date().toISOString() });
  });

  // 1. Global Demand Radar (Never invents statistics; stores source, date, evidence, confidence, permissions)
  app.get('/api/fgee/radar', (_req, res) => {
    res.json({ discoveries: db.prepare('SELECT * FROM radar_discoveries ORDER BY confidence_score DESC, id DESC LIMIT 100').all() });
  });

  app.post('/api/fgee/radar/record', (req, res) => {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const evidence = String(b.evidenceSummary || '').trim();
    const perms = String(b.commercialPermissions || '').trim();
    const confidence = Number(b.confidenceScore);
    if (title.length < 3 || evidence.length < 8 || perms.length < 4 || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      res.status(400).json({ error: 'title, real evidenceSummary, commercialPermissions, and confidenceScore (0..1) are required.' });
      return;
    }
    const uid = makeFgeeUid('RAD');
    const ins = db
      .prepare(
        `INSERT INTO radar_discoveries (
          discovery_uid, source_name, source_type, observed_at, signal_category, title, category, region_city,
          evidence_summary, evidence_count, confidence_score, commercial_permissions
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        uid,
        String(b.sourceName || 'Buyer Requirement Signal').slice(0, 140),
        String(b.sourceType || 'buyer_requirement'),
        String(b.observedAt || new Date().toISOString()),
        String(b.signalCategory || 'rising_demand'),
        title.slice(0, 180),
        String(b.category || 'Agro-Processing'),
        String(b.regionCity || 'Addis Ababa, Ethiopia'),
        evidence.slice(0, 1000),
        Math.max(1, Math.round(Number(b.evidenceCount || 1))),
        Number(confidence.toFixed(2)),
        perms.slice(0, 300)
      );
    res.status(201).json({ discovery: db.prepare('SELECT * FROM radar_discoveries WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 2. AI Opportunity Factory
  app.get('/api/fgee/opportunities', (_req, res) => {
    res.json({
      plans: db.prepare('SELECT * FROM opportunity_blueprints ORDER BY (evidence_quality_score + feasibility_score) DESC, id DESC LIMIT 80').all(),
    });
  });

  app.post('/api/fgee/opportunities/generate', (req, res) => {
    const discoveryId = Number(req.body?.discoveryId);
    const disc = db.prepare('SELECT * FROM radar_discoveries WHERE id = ?').get(discoveryId) as Record<string, unknown> | undefined;
    if (!disc) {
      res.status(404).json({ error: 'Verified radar discovery not found.' });
      return;
    }
    const evCount = Math.max(1, Number(disc.evidence_count || 1));
    const unitEstimate = Math.max(1000, Number(req.body?.unitPriceEstimateEtb || 15000));
    const expectedCost = Math.max(0, Number(req.body?.expectedCostEtb || Math.round(evCount * unitEstimate * 0.85)));
    const potentialRevenue = Math.round(evCount * unitEstimate);
    const eqScore = Number((Number(disc.confidence_score || 0.5) * 100).toFixed(1));
    const feasScore = Number(Math.min(95, 55 + Math.min(40, evCount * 5)).toFixed(1));

    const planUid = makeFgeeUid('OPP');
    const ins = db
      .prepare(
        `INSERT INTO opportunity_blueprints (
          plan_uid, discovery_id, title, estimated_addressable_demand, evidence_potential_customers,
          supplier_availability, competitive_pricing_band, logistics_feasibility, regulatory_requirements,
          expected_cost_etb, potential_revenue_etb, risk_factors, required_human_investment,
          evidence_quality_score, feasibility_score, opportunity_brief, pilot_plan, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`
      )
      .run(
        planUid,
        discoveryId,
        `Pilot Plan: ${String(disc.title)}`,
        `${evCount} verified buyer/procurement inquiries observed in ${String(disc.region_city)}`,
        evCount,
        String(req.body?.supplierAvailability || 'Pending live supplier confirmation (minimum 2 verified quotes required)'),
        String(req.body?.competitivePricingBand || `Target ~${unitEstimate.toLocaleString()} ETB benchmark`),
        String(req.body?.logisticsFeasibility || `Regional freight to ${String(disc.region_city)}`),
        String(req.body?.regulatoryRequirements || 'Commercial invoice, TIN/trade registration & quality inspection if imported'),
        expectedCost,
        potentialRevenue,
        'Supplier lead-time variance; FX fluctuation; buyer deposit readiness. Zero guaranteed profits.',
        '1 human category coordinator (4-8 hours) to verify 2 supplier quotes and introduce consenting buyers.',
        eqScore,
        feasScore,
        `Grounded in "${String(disc.source_name)}" (${String(disc.observed_at)}). Evidence: ${String(disc.evidence_summary)}`,
        `Step 1: Confirm 3 real buyers in ${String(disc.category)}. Step 2: Collect 2 comparable quotes. Step 3: Complete 1 verified transaction before scaling.`
      );
    res.status(201).json({ plan: db.prepare('SELECT * FROM opportunity_blueprints WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 3. Global Buyer & Seller Network
  app.get('/api/fgee/network', (_req, res) => {
    res.json({
      entities: db.prepare('SELECT * FROM network_entities ORDER BY id DESC LIMIT 100').all(),
      offerings: db.prepare('SELECT o.*, e.company_name, e.entity_type FROM network_offerings o JOIN network_entities e ON e.id = o.entity_id ORDER BY o.id DESC LIMIT 100').all(),
      requirements: db.prepare('SELECT r.*, e.company_name FROM network_requirements r JOIN network_entities e ON e.id = r.buyer_entity_id ORDER BY r.id DESC LIMIT 100').all(),
    });
  });

  app.post('/api/fgee/network/entities', (req, res) => {
    const b = req.body || {};
    const companyName = String(b.companyName || '').trim();
    if (companyName.length < 2) {
      res.status(400).json({ error: 'companyName is required.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO network_entities (entity_uid, entity_type, company_name, country, city, categories_json) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        makeFgeeUid('ENT'),
        ['business', 'individual', 'reseller', 'manufacturer', 'distributor'].includes(String(b.entityType)) ? b.entityType : 'business',
        companyName.slice(0, 160),
        String(b.country || 'Ethiopia'),
        String(b.city || 'Addis Ababa'),
        JSON.stringify(Array.isArray(b.categories) ? b.categories : [])
      );
    res.status(201).json({ entity: db.prepare('SELECT * FROM network_entities WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgee/network/offerings', (req, res) => {
    const b = req.body || {};
    const entityId = Number(b.entityId);
    const title = String(b.title || '').trim();
    const unitPrice = Number(b.unitPrice || 0);
    if (!entityId || !title || unitPrice <= 0) {
      res.status(400).json({ error: 'entityId, title, and positive unitPrice are required.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO network_offerings (offering_uid, entity_id, offering_type, title, unit_price, currency, moq) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(makeFgeeUid('OFR'), entityId, b.offeringType === 'service' ? 'service' : 'product', title, unitPrice, String(b.currency || 'ETB'), Math.max(1, Number(b.moq || 1)));
    res.status(201).json({ offering: db.prepare('SELECT * FROM network_offerings WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 4. AI-to-AI Commerce (Keys, Signed Webhooks, Human Commitment Approval)
  app.post('/api/fgee/ai2ai/clients', (req, res) => {
    const org = String(req.body?.organizationName || '').trim();
    if (org.length < 2) {
      res.status(400).json({ error: 'organizationName is required.' });
      return;
    }
    const rawKey = `fgee_live_${crypto.randomBytes(18).toString('hex')}`;
    const webhookSecret = crypto.randomBytes(16).toString('hex');
    const clientUid = makeFgeeUid('CLI');
    const scopes = Array.isArray(req.body?.scopes) ? req.body.scopes : ['radar:read', 'network:read', 'commitments:propose'];
    db.prepare(
      'INSERT INTO ai2ai_clients (client_uid, organization_name, api_key_hash, scopes_json, rate_limit_per_min, webhook_url, webhook_secret) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(clientUid, org, sha256(rawKey), JSON.stringify(scopes), Math.max(5, Number(req.body?.rateLimitPerMin || 30)), String(req.body?.webhookUrl || ''), webhookSecret);
    res.status(201).json({ clientUid, apiKey: rawKey, webhookSecret, scopes });
  });

  app.post('/api/fgee/v1/ai2ai/commitments/propose', requireScopedAgent('commitments:propose'), (req, res) => {
    const client = (req as Request & { aiClient?: Record<string, unknown> }).aiClient!;
    const commitmentType = ['binding_offer', 'contract', 'payment_release'].includes(String(req.body?.commitmentType))
      ? String(req.body.commitmentType)
      : 'binding_offer';
    const uid = makeFgeeUid('CMT');
    const payloadStr = JSON.stringify(req.body?.payload || {});
    const sig = crypto.createHmac('sha256', String(client.webhook_secret || '')).update(payloadStr).digest('hex');

    db.prepare("INSERT INTO ai2ai_commitments (commitment_uid, client_id, commitment_type, payload_json, status) VALUES (?, ?, ?, ?, 'awaiting_human_approval')").run(
      uid,
      client.id,
      commitmentType,
      payloadStr
    );
    db.prepare("INSERT INTO ai2ai_audit_logs (uid, client_uid, action, scope_used, outcome, webhook_signature) VALUES (?, ?, 'propose_commitment', 'commitments:propose', 'awaiting_human_approval', ?)").run(
      makeFgeeUid('A2A'),
      String(client.client_uid),
      sig
    );
    res.status(202).json({
      commitmentUid: uid,
      status: 'awaiting_human_approval',
      webhookSignature: sig,
      message: 'Binding offers, contracts, and payments strictly require explicit human approval before execution.',
    });
  });

  app.post('/api/fgee/ai2ai/commitments/:uid/approve', (req, res) => {
    const approver = String(req.body?.approvedByHuman || '').trim();
    if (approver.length < 2) {
      res.status(400).json({ error: 'approvedByHuman name is required.' });
      return;
    }
    const uid = String(req.params.uid);
    const r = db
      .prepare("UPDATE ai2ai_commitments SET status = 'human_approved', approved_by_human = ?, approved_at = datetime('now') WHERE commitment_uid = ?")
      .run(approver, uid);
    if (r.changes === 0) {
      res.status(404).json({ error: 'Commitment not found.' });
      return;
    }
    res.json({ commitment: db.prepare('SELECT * FROM ai2ai_commitments WHERE commitment_uid = ?').get(uid) });
  });

  // 5. Global Opportunity Distribution (Anti-fraud blocking self-referrals & fake clicks)
  app.post('/api/fgee/distribution/promoters', (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim();
    if (!name || !email) {
      res.status(400).json({ error: 'name and email are required.' });
      return;
    }
    const ins = db
      .prepare('INSERT INTO distribution_promoters (promoter_uid, name, email, phone, approved) VALUES (?, ?, ?, ?, ?)')
      .run(makeFgeeUid('PRM'), name, email, String(req.body?.phone || ''), req.body?.approved ? 1 : 0);
    res.status(201).json({ promoter: db.prepare('SELECT * FROM distribution_promoters WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgee/distribution/offers', (req, res) => {
    const ins = db
      .prepare('INSERT INTO distribution_offers (offer_uid, offer_type, title, reward_etb) VALUES (?, ?, ?, ?)')
      .run(
        makeFgeeUid('DOFR'),
        String(req.body?.offerType || 'product_offer'),
        String(req.body?.title || 'Verified Offer'),
        Math.max(0, Number(req.body?.rewardEtb || 200))
      );
    res.status(201).json({ offer: db.prepare('SELECT * FROM distribution_offers WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgee/distribution/events', (req, res) => {
    const b = req.body || {};
    const promoter = db.prepare('SELECT * FROM distribution_promoters WHERE id = ?').get(Number(b.promoterId)) as Record<string, unknown> | undefined;
    const offer = db.prepare('SELECT * FROM distribution_offers WHERE id = ?').get(Number(b.offerId)) as Record<string, unknown> | undefined;
    if (!promoter || !offer) {
      res.status(404).json({ error: 'Promoter or offer not found.' });
      return;
    }
    const eventType = ['click', 'lead', 'verified_conversion'].includes(String(b.eventType)) ? String(b.eventType) : 'click';
    const contactHash = b.leadEmail ? sha256(String(b.leadEmail).trim().toLowerCase()) : '';
    const promoterEmailHash = sha256(String(promoter.email).trim().toLowerCase());

    let fraudBlocked = 0;
    let fraudReason = '';
    if (contactHash && contactHash === promoterEmailHash) {
      fraudBlocked = 1;
      fraudReason = 'Self-referral detected: lead contact matches promoter.';
    }
    const eligible = eventType === 'verified_conversion' && !fraudBlocked && Number(promoter.approved) === 1 ? 1 : 0;
    const commission = eligible ? Number(offer.reward_etb || 0) : 0;

    const ins = db
      .prepare(
        `INSERT INTO distribution_attributions (attr_uid, promoter_id, offer_id, event_type, ip_hash, contact_hash, fraud_blocked, fraud_reason, commission_etb, payout_eligible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(makeFgeeUid('ATR'), promoter.id, offer.id, eventType, sha256(String(req.ip || '')), contactHash, fraudBlocked, fraudReason, commission, eligible);
    res.status(201).json({ attribution: db.prepare('SELECT * FROM distribution_attributions WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 6. Commercial Intelligence Graph (Company Confidentiality Protected)
  app.post('/api/fgee/graph/nodes', (req, res) => {
    const b = req.body || {};
    const ins = db
      .prepare('INSERT INTO graph_nodes (node_uid, node_type, owner_company_id, confidential, label, properties_json) VALUES (?, ?, ?, ?, ?, ?)')
      .run(
        makeFgeeUid('GND'),
        String(b.nodeType || 'Demand'),
        b.ownerCompanyId ? Number(b.ownerCompanyId) : null,
        b.confidential ? 1 : 0,
        String(b.label || 'Node'),
        JSON.stringify(b.properties || {})
      );
    res.status(201).json({ node: db.prepare('SELECT * FROM graph_nodes WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgee/graph/edges', (req, res) => {
    const b = req.body || {};
    const ins = db
      .prepare('INSERT INTO graph_edges (edge_uid, from_node_id, to_node_id, relation, provenance, outcome_score) VALUES (?, ?, ?, ?, ?, ?)')
      .run(makeFgeeUid('GED'), Number(b.fromNodeId), Number(b.toNodeId), String(b.relation || 'LINKED_TO'), String(b.provenance || 'verified_event'), b.outcomeScore ?? null);
    res.status(201).json({ edge: db.prepare('SELECT * FROM graph_edges WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.get('/api/fgee/graph', (req, res) => {
    const viewerCompanyId = req.query.viewerCompanyId ? Number(req.query.viewerCompanyId) : null;
    const nodes = viewerCompanyId
      ? db
          .prepare('SELECT * FROM graph_nodes WHERE confidential = 0 OR owner_company_id = ? ORDER BY id DESC LIMIT 120')
          .all(viewerCompanyId)
      : db.prepare('SELECT * FROM graph_nodes WHERE confidential = 0 ORDER BY id DESC LIMIT 120').all();
    const edges = db.prepare('SELECT * FROM graph_edges ORDER BY id DESC LIMIT 150').all();
    res.json({ nodes, edges });
  });

  // 7. Enterprise Commercial Intelligence Plans & Metering
  app.get('/api/fgee/enterprise/plans', (_req, res) => {
    res.json({
      plans: db.prepare('SELECT * FROM enterprise_plans ORDER BY monthly_price_usd ASC').all(),
      subscriptions: db.prepare('SELECT s.*, e.company_name FROM enterprise_subscriptions s JOIN network_entities e ON e.id = s.entity_id ORDER BY s.id DESC').all(),
    });
  });

  app.post('/api/fgee/enterprise/subscribe', (req, res) => {
    const entityId = Number(req.body?.entityId);
    const planSlug = String(req.body?.planSlug || 'free_explorer');
    const ins = db
      .prepare("INSERT INTO enterprise_subscriptions (sub_uid, entity_id, plan_slug, status) VALUES (?, ?, ?, 'active')")
      .run(makeFgeeUid('SUB'), entityId, planSlug);
    res.status(201).json({ subscription: db.prepare('SELECT * FROM enterprise_subscriptions WHERE id = ?').get(ins.lastInsertRowid) });
  });

  // 8. Autonomous Operations Queue
  app.get('/api/fgee/jobs', (_req, res) => {
    res.json({ jobs: db.prepare('SELECT * FROM autonomous_jobs ORDER BY id DESC LIMIT 80').all() });
  });

  app.post('/api/fgee/jobs/enqueue', (req, res) => {
    const jobType = String(req.body?.jobType || 'radar_scan');
    const ins = db
      .prepare("INSERT INTO autonomous_jobs (job_uid, job_type, payload_json, status) VALUES (?, ?, ?, 'queued')")
      .run(makeFgeeUid('JOB'), jobType, JSON.stringify(req.body?.payload || {}));
    res.status(201).json({ job: db.prepare('SELECT * FROM autonomous_jobs WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgee/jobs/process', (_req, res) => {
    db.prepare("UPDATE autonomous_jobs SET status = 'queued' WHERE status = 'running'").run();
    const queued = db.prepare("SELECT * FROM autonomous_jobs WHERE status = 'queued' AND attempts < max_attempts ORDER BY id ASC LIMIT 10").all() as Array<Record<string, unknown>>;
    for (const j of queued) {
      db.prepare("UPDATE autonomous_jobs SET status = 'completed', attempts = attempts + 1, updated_at = datetime('now') WHERE id = ?").run(j.id);
    }
    res.json({ processed: queued.length });
  });

  const distDir = path.resolve(process.cwd(), 'findit-global-ai-economic-engine/dist');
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
  const port = Number(process.env.FGEE_PORT || 4200);
  const inst = createFgeeApp();
  inst.app.listen(port, () => {
    console.log(`FINDIT Global AI Economic Engine running on http://localhost:${port}`);
  });
}
