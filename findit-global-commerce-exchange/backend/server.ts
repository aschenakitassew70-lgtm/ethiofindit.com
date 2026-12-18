import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { createFgcxDb, makeUid, seedFgcxConfiguration, type FgcxDatabase } from './db.ts';
import { interpretBuyerRequirement } from './aiAdapter.ts';
import { runPermittedDiscovery } from './discoveryConnectors.ts';
import { runTransparentMatching } from './matchingEngine.ts';
import { enqueueAgentTask, FGCX_AGENTS, processNextQueuedTasks } from './agentsAndWorker.ts';

export interface FgcxAppInstance {
  app: Express;
  db: FgcxDatabase;
  close: () => void;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

function hashSecret(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function writeAudit(
  db: FgcxDatabase,
  actorType: string,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string | number,
  details: Record<string, unknown> = {}
): void {
  db.prepare(
    `INSERT INTO audit_events (uid, actor_type, actor_id, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(makeUid('AUD'), actorType, actorId, action, entityType, String(entityId), JSON.stringify(details));
}

export function createFgcxApp(customDbPath?: string): FgcxAppInstance {
  const db = createFgcxDb(customDbPath);
  seedFgcxConfiguration(db);

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const apiRateBuckets = new Map<string, RateBucket>();

  function requireOperator(req: Request, res: Response, next: NextFunction): void {
    const configured = process.env.FGCX_ADMIN_PASSCODE?.trim();
    if (!configured) {
      // Zero-budget isolated local operator mode unless explicit passcode is set
      next();
      return;
    }
    const provided = String(req.headers['x-fgcx-operator'] || '').trim();
    if (provided !== configured) {
      res.status(401).json({ error: 'Valid x-fgcx-operator credential required.' });
      return;
    }
    next();
  }

  function requireApiScope(requiredScope: string) {
    return (req: Request, res: Response, next: NextFunction) => {
      const auth = String(req.headers.authorization || '');
      const rawKey = auth.startsWith('Bearer ') ? auth.slice(7).trim() : String(req.headers['x-api-key'] || '').trim();
      if (!rawKey) {
        res.status(401).json({ error: 'AI-to-AI API key required (Authorization: Bearer <key> or x-api-key).' });
        return;
      }

      const keyHash = hashSecret(rawKey);
      const conn = db
        .prepare("SELECT * FROM integration_connections WHERE api_key_hash = ? AND health_status != 'disabled' LIMIT 1")
        .get(keyHash) as Record<string, unknown> | undefined;

      if (!conn) {
        res.status(401).json({ error: 'Invalid or disabled API key.' });
        return;
      }

      const scopes = JSON.parse(String(conn.scopes_json || '[]')) as string[];
      if (!scopes.includes(requiredScope) && !scopes.includes('*')) {
        writeAudit(db, 'api_client', String(conn.connection_uid), 'scope_denied', 'endpoint', req.path, { requiredScope });
        res.status(403).json({ error: `Missing required API scope: ${requiredScope}` });
        return;
      }

      const limit = Math.max(1, Number(conn.rate_limit_per_min || 30));
      const now = Date.now();
      const bucketKey = String(conn.connection_uid);
      const existing = apiRateBuckets.get(bucketKey);
      if (!existing || existing.resetAt <= now) {
        apiRateBuckets.set(bucketKey, { count: 1, resetAt: now + 60_000 });
      } else if (existing.count >= limit) {
        res.status(429).json({ error: `Rate limit exceeded (${limit}/min).` });
        return;
      } else {
        existing.count += 1;
      }

      (req as Request & { fgcxApiClient?: Record<string, unknown> }).fgcxApiClient = conn;
      writeAudit(db, 'api_client', String(conn.connection_uid), `api_${req.method.toLowerCase()}`, 'route', req.path);
      next();
    };
  }

  // Health & Command Center Overview
  app.get('/api/fgcx/health', (_req, res) => {
    const tablesCount = (
      db.prepare("SELECT COUNT(*) as c FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").get() as { c: number }
    ).c;
    res.json({
      ok: true,
      service: 'FINDIT GLOBAL COMMERCE EXCHANGE (FGCX)',
      isolatedDatabase: true,
      tablesCount,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/fgcx/command-center', (_req, res) => {
    const activity = {
      buyerRequests: (db.prepare('SELECT COUNT(*) as c FROM buyer_requests WHERE deleted_at IS NULL').get() as { c: number }).c,
      countriesRepresented: (
        db.prepare('SELECT COUNT(DISTINCT country) as c FROM (SELECT destination_country as country FROM buyer_requests WHERE deleted_at IS NULL UNION SELECT country FROM suppliers WHERE deleted_at IS NULL)').get() as { c: number }
      ).c,
      verifiedSuppliers: (db.prepare('SELECT COUNT(*) as c FROM suppliers WHERE verification_level >= 1 AND deleted_at IS NULL').get() as { c: number }).c,
      activeOffers: (db.prepare('SELECT COUNT(*) as c FROM supplier_products WHERE status = "active" AND deleted_at IS NULL').get() as { c: number }).c,
      pendingQuotations: (db.prepare('SELECT COUNT(*) as c FROM quotations WHERE status = "submitted"').get() as { c: number }).c,
      activeDeals: (db.prepare('SELECT COUNT(*) as c FROM deal_rooms WHERE milestone_status NOT IN ("completed","disputed") AND deleted_at IS NULL').get() as { c: number }).c,
      completedTransactions: (db.prepare('SELECT COUNT(*) as c FROM orders WHERE order_status = "completed" AND deleted_at IS NULL').get() as { c: number }).c,
    };

    const revenueRows = db
      .prepare('SELECT source, stage, COALESCE(SUM(amount), 0) as total, COUNT(*) as count FROM revenue_records GROUP BY source, stage')
      .all() as Array<{ source: string; stage: string; total: number; count: number }>;

    const sumStage = (st: string) =>
      revenueRows.filter((r) => r.stage === st).reduce((acc, r) => acc + Number(r.total || 0), 0);

    const receivedRevenue = sumStage('payment_received');
    const refundedRevenue = sumStage('refunded');

    const revenue = {
      forecastRevenue: sumStage('forecast'),
      pendingCommissions: sumStage('pending_commission'),
      approvedCommissions: sumStage('approved_commission'),
      invoiceIssued: sumStage('invoice_issued'),
      actualReceivedRevenue: receivedRevenue,
      refundedRevenue,
      netRealizedRevenue: Number((receivedRevenue - refundedRevenue).toFixed(2)),
      supplierSubscriptions: revenueRows
        .filter((r) => r.source === 'supplier_subscription' && r.stage === 'payment_received')
        .reduce((a, r) => a + Number(r.total), 0),
      enterpriseSubscriptions: revenueRows
        .filter((r) => ['procurement_software', 'api_enterprise'].includes(r.source) && r.stage === 'payment_received')
        .reduce((a, r) => a + Number(r.total), 0),
      operatingExpenses: 0,
      breakdown: revenueRows,
    };

    const operations = {
      agentsRegistered: FGCX_AGENTS.length,
      queuedTasks: (db.prepare("SELECT COUNT(*) as c FROM agent_tasks WHERE status IN ('pending','running')").get() as { c: number }).c,
      awaitingHumanTasks: (db.prepare("SELECT COUNT(*) as c FROM agent_tasks WHERE status = 'awaiting_human'").get() as { c: number }).c,
      failedTasks: (db.prepare("SELECT COUNT(*) as c FROM agent_tasks WHERE status = 'failed'").get() as { c: number }).c,
      lastSuccessfulExecution:
        (db.prepare("SELECT MAX(created_at) as ts FROM agent_execution_logs WHERE outcome = 'succeeded'").get() as { ts: string | null }).ts,
      verificationBacklog: (db.prepare('SELECT COUNT(*) as c FROM suppliers WHERE verification_level < 2 AND deleted_at IS NULL').get() as { c: number }).c,
      activeConnectors: (db.prepare('SELECT COUNT(*) as c FROM source_permissions WHERE active = 1').get() as { c: number }).c,
    };

    const trust = {
      verificationBreakdown: db
        .prepare('SELECT verification_level, COUNT(*) as count FROM suppliers WHERE deleted_at IS NULL GROUP BY verification_level ORDER BY verification_level ASC')
        .all(),
      disputedDeals: (db.prepare("SELECT COUNT(*) as c FROM disputes WHERE status IN ('open','under_review','escalated')").get() as { c: number }).c,
      challengedVerifications: (db.prepare("SELECT COUNT(*) as c FROM supplier_verifications WHERE challenge_status = 'challenged'").get() as { c: number }).c,
      reviewsCount: (db.prepare('SELECT COUNT(*) as c FROM reviews').get() as { c: number }).c,
    };

    const configRows = db.prepare('SELECT config_key, config_value FROM platform_configuration').all() as Array<{ config_key: string; config_value: string }>;
    const config: Record<string, string> = {};
    for (const r of configRows) config[r.config_key] = r.config_value;

    res.json({ activity, revenue, operations, trust, config });
  });

  // PART C: Universal Buyer Request Engine
  app.get('/api/fgcx/requests', (_req, res) => {
    const requests = db
      .prepare(
        `SELECT r.*, ba.contact_name, ba.organization_name, ba.account_type, ba.email as buyer_email,
                rs.product_name, rs.structured_specs_json, rs.uid as spec_uid
         FROM buyer_requests r
         JOIN buyer_accounts ba ON ba.id = r.buyer_account_id
         LEFT JOIN request_specifications rs ON rs.buyer_request_id = r.id
         WHERE r.deleted_at IS NULL
         ORDER BY r.id DESC LIMIT 100`
      )
      .all();
    res.json({ requests });
  });

  app.post('/api/fgcx/requests', async (req, res) => {
    const body = req.body || {};
    const contactName = String(body.contactName || '').trim();
    const email = String(body.email || '').trim();
    const prompt = String(body.naturalLanguagePrompt || '').trim();
    const consentGranted = body.consentToShareWithSuppliers === true;

    if (contactName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Valid buyer contactName and email are required.' });
      return;
    }
    if (prompt.length < 8) {
      res.status(400).json({ error: 'Describe the required product or commercial specification (min 8 chars).' });
      return;
    }
    if (!consentGranted) {
      res.status(400).json({ error: 'Explicit buyer consent must be recorded before creating a shareable trade request.' });
      return;
    }

    let buyer = db.prepare('SELECT id FROM buyer_accounts WHERE LOWER(email) = LOWER(?) AND deleted_at IS NULL LIMIT 1').get(email) as
      | { id: number }
      | undefined;

    if (!buyer) {
      const bIns = db
        .prepare(
          `INSERT INTO buyer_accounts (uid, account_type, organization_name, contact_name, email, phone, country, city, preferred_language, preferred_currency)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          makeUid('BUY'),
          ['individual', 'business', 'enterprise'].includes(String(body.accountType)) ? body.accountType : 'business',
          String(body.organizationName || '').trim().slice(0, 140),
          contactName.slice(0, 120),
          email.slice(0, 160),
          String(body.phone || '').trim().slice(0, 40),
          String(body.destinationCountry || 'Ethiopia').trim().slice(0, 80),
          String(body.destinationCity || 'Addis Ababa').trim().slice(0, 80),
          body.language === 'am' ? 'am' : 'en',
          String(body.budgetCurrency || 'ETB').toUpperCase().slice(0, 6)
        );
      buyer = { id: Number(bIns.lastInsertRowid) };
    }

    const quantity = Math.max(1, Math.round(Number(body.quantity || 1)));
    const budgetAmount = body.budgetAmount ? Number(body.budgetAmount) : null;
    const budgetCurrency = String(body.budgetCurrency || 'ETB').toUpperCase().slice(0, 6);
    const category = String(body.category || 'Commercial Coffee & Agro-Processing Equipment').trim().slice(0, 120);
    const destinationCountry = String(body.destinationCountry || 'Ethiopia').trim().slice(0, 80);
    const destinationCity = String(body.destinationCity || 'Addis Ababa').trim().slice(0, 80);
    const deliveryReq = String(body.deliveryRequirements || '').trim().slice(0, 500);
    const qualityReq = String(body.qualityRequirements || '').trim().slice(0, 500);
    const warrantyReq = String(body.warrantyRequirements || '').trim().slice(0, 500);
    const installReq = String(body.installationRequirements || '').trim().slice(0, 500);
    const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 10) : [];

    const interpreted = await interpretBuyerRequirement(db, {
      prompt,
      language: body.language === 'am' ? 'am' : 'en',
      category,
      quantity,
      budgetAmount,
      budgetCurrency,
      destinationCity,
      deliveryRequirements: deliveryReq,
      qualityRequirements: qualityReq,
      warrantyRequirements: warrantyReq,
      installationRequirements: installReq,
    });

    const requestRef = makeUid('REQ');
    const clarificationStatus = interpreted.missing_fields.length === 0 ? 'validated' : 'needs_clarification';

    const rIns = db
      .prepare(
        `INSERT INTO buyer_requests (
          request_ref, buyer_account_id, language, natural_language_prompt, category, quantity, budget_amount, budget_currency,
          destination_country, destination_city, delivery_requirements, quality_requirements, warranty_requirements,
          installation_service_requirements, attachments_json, voice_transcript, missing_fields_json, clarification_status, status, consent_granted
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)`
      )
      .run(
        requestRef,
        buyer.id,
        body.language === 'am' ? 'am' : 'en',
        prompt,
        category,
        quantity,
        budgetAmount,
        budgetCurrency,
        destinationCountry,
        destinationCity,
        deliveryReq,
        qualityReq,
        warrantyReq,
        installReq,
        JSON.stringify(attachments),
        String(body.voiceTranscript || '').trim().slice(0, 1000),
        JSON.stringify(interpreted.missing_fields),
        clarificationStatus
      );
    const requestId = Number(rIns.lastInsertRowid);

    const specUid = makeUid('SPC');
    db.prepare(
      `INSERT INTO request_specifications (uid, buyer_request_id, version, product_name, structured_specs_json, compliance_standards, target_unit_price, target_currency, validated_by)
       VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?)`
    ).run(
      specUid,
      requestId,
      interpreted.product_name,
      JSON.stringify(interpreted.structured_specs),
      qualityReq || 'Pending clarification',
      budgetAmount && quantity > 0 ? Number((budgetAmount / quantity).toFixed(2)) : null,
      budgetCurrency,
      interpreted.provider_used
    );

    db.prepare(
      `INSERT INTO consent_records (uid, subject_type, subject_id, purpose, granted)
       VALUES (?, 'buyer', ?, 'share_requirement_with_verified_suppliers', 1)`
    ).run(makeUid('CNS'), buyer.id);

    enqueueAgentTask(db, {
      agentKey: 'supplier_matching',
      taskType: 'match_buyer_request',
      payload: { buyerRequestId: requestId },
    });
    writeAudit(db, 'buyer', String(buyer.id), 'submit_buyer_request', 'buyer_request', requestRef, { clarificationStatus });

    const created = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(requestId);
    const spec = db.prepare('SELECT * FROM request_specifications WHERE buyer_request_id = ?').get(requestId);

    res.status(201).json({
      request: created,
      specification: spec,
      clarification: {
        status: clarificationStatus,
        missingFields: interpreted.missing_fields,
        questionsEn: interpreted.clarification_questions_en,
        questionsAm: interpreted.clarification_questions_am,
      },
    });
  });

  // PART D & E: Suppliers, Products, Multi-Level Verification (0..5) & Discovery
  app.get('/api/fgcx/suppliers', (_req, res) => {
    const suppliers = db
      .prepare(
        `SELECT s.*,
                (SELECT COUNT(*) FROM supplier_products sp WHERE sp.supplier_id = s.id AND sp.deleted_at IS NULL) as products_count
         FROM suppliers s WHERE s.deleted_at IS NULL ORDER BY s.verification_level DESC, s.id DESC LIMIT 100`
      )
      .all();
    const verifications = db.prepare('SELECT * FROM supplier_verifications ORDER BY id DESC LIMIT 100').all();
    const sources = db.prepare('SELECT * FROM source_permissions ORDER BY id ASC').all();
    const products = db
      .prepare(
        `SELECT sp.*, s.legal_name as supplier_name, s.verification_level
         FROM supplier_products sp JOIN suppliers s ON s.id = sp.supplier_id
         WHERE sp.deleted_at IS NULL AND s.deleted_at IS NULL ORDER BY sp.id DESC LIMIT 150`
      )
      .all();
    res.json({ suppliers, verifications, sources, products });
  });

  app.post('/api/fgcx/suppliers', (req, res) => {
    const b = req.body || {};
    const legalName = String(b.legalName || '').trim();
    if (legalName.length < 2) {
      res.status(400).json({ error: 'Supplier legalName is required.' });
      return;
    }
    const uid = makeUid('SUP');
    const ins = db
      .prepare(
        `INSERT INTO suppliers (
          uid, legal_name, trade_name, supplier_type, country, city, primary_category, contact_email, contact_phone, website, source_connector, verification_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      )
      .run(
        uid,
        legalName.slice(0, 160),
        String(b.tradeName || legalName).trim().slice(0, 160),
        ['manufacturer', 'wholesaler', 'distributor', 'reseller', 'service_provider'].includes(String(b.supplierType))
          ? b.supplierType
          : 'manufacturer',
        String(b.country || 'Ethiopia').trim().slice(0, 80),
        String(b.city || 'Addis Ababa').trim().slice(0, 80),
        String(b.primaryCategory || 'Commercial Coffee & Agro-Processing Equipment').trim().slice(0, 120),
        String(b.contactEmail || '').trim().slice(0, 160),
        String(b.contactPhone || '').trim().slice(0, 40),
        String(b.website || '').trim().slice(0, 240),
        String(b.sourceConnector || 'direct_registry').trim().slice(0, 60)
      );
    const id = Number(ins.lastInsertRowid);
    writeAudit(db, 'supplier', uid, 'register_supplier', 'supplier', id);
    res.status(201).json({ supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(id) });
  });

  app.post('/api/fgcx/suppliers/:id/verify', requireOperator, (req, res) => {
    const supplierId = Number(req.params.id);
    const sup = db.prepare('SELECT * FROM suppliers WHERE id = ? AND deleted_at IS NULL').get(supplierId) as Record<string, unknown> | undefined;
    if (!sup) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    const level = Math.round(Number(req.body?.targetLevel));
    const verifiedBy = String(req.body?.verifiedBy || '').trim();
    const evidenceSummary = String(req.body?.evidenceSummary || '').trim();
    const evidenceReference = String(req.body?.evidenceReference || '').trim();

    if (!Number.isInteger(level) || level < 0 || level > 5) {
      res.status(400).json({ error: 'targetLevel must be between 0 and 5.' });
      return;
    }
    if (level > 0 && (verifiedBy.length < 2 || evidenceSummary.length < 8)) {
      res.status(400).json({ error: 'Never claim verification Level 1-5 without verifiedBy and actual examined evidenceSummary.' });
      return;
    }

    const verUid = makeUid('VER');
    db.prepare(
      `INSERT INTO supplier_verifications (uid, supplier_id, target_level, verified_by, evidence_summary, evidence_reference)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(verUid, supplierId, level, verifiedBy || 'system', evidenceSummary || 'Initial prospect intake (Level 0)', evidenceReference);

    db.prepare("UPDATE suppliers SET verification_level = ?, updated_at = datetime('now') WHERE id = ?").run(level, supplierId);
    writeAudit(db, 'verifier', verifiedBy || 'operator', 'verify_supplier', 'supplier', supplierId, { level, verUid });

    res.json({
      ok: true,
      supplier: db.prepare('SELECT * FROM suppliers WHERE id = ?').get(supplierId),
      verification: db.prepare('SELECT * FROM supplier_verifications WHERE uid = ?').get(verUid),
    });
  });

  app.post('/api/fgcx/verifications/:id/challenge', (req, res) => {
    const verId = Number(req.params.id);
    const notes = String(req.body?.challengeNotes || '').trim();
    if (notes.length < 5) {
      res.status(400).json({ error: 'Provide specific challengeNotes explaining the disputed record.' });
      return;
    }
    const r = db
      .prepare("UPDATE supplier_verifications SET challenge_status = 'challenged', challenge_notes = ? WHERE id = ?")
      .run(notes.slice(0, 500), verId);
    if (r.changes === 0) {
      res.status(404).json({ error: 'Verification record not found.' });
      return;
    }
    res.json({ ok: true, verification: db.prepare('SELECT * FROM supplier_verifications WHERE id = ?').get(verId) });
  });

  app.post('/api/fgcx/suppliers/:id/products', (req, res) => {
    const supplierId = Number(req.params.id);
    const sup = db.prepare('SELECT id, source_connector FROM suppliers WHERE id = ? AND deleted_at IS NULL').get(supplierId) as
      | { id: number; source_connector: string }
      | undefined;
    if (!sup) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }
    const b = req.body || {};
    const title = String(b.title || '').trim();
    const unitPrice = Number(b.unitPrice || 0);
    if (title.length < 2 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(400).json({ error: 'Product title and positive unitPrice are required.' });
      return;
    }
    const sourceId = String(b.sourceId || sup.source_connector || 'direct_registry').trim();
    const srcPerm = db.prepare('SELECT * FROM source_permissions WHERE source_id = ? AND active = 1').get(sourceId) as
      | Record<string, unknown>
      | undefined;
    if (!srcPerm) {
      res.status(403).json({ error: `Source connector "${sourceId}" is not permitted or inactive.` });
      return;
    }

    const uid = makeUid('SKU');
    const ins = db
      .prepare(
        `INSERT INTO supplier_products (
          uid, supplier_id, sku, title, title_am, category, specs_json, unit_price, currency, moq,
          origin_country, lead_time_days, warranty_months, installation_included, source_id, attribution_text
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        uid,
        supplierId,
        String(b.sku || uid).trim().slice(0, 60),
        title.slice(0, 180),
        String(b.titleAm || '').trim().slice(0, 180),
        String(b.category || 'Commercial Coffee & Agro-Processing Equipment').trim().slice(0, 120),
        JSON.stringify(b.specs || {}),
        unitPrice,
        String(b.currency || 'ETB').toUpperCase().slice(0, 6),
        Math.max(1, Math.round(Number(b.moq || 1))),
        String(b.originCountry || 'Ethiopia').trim().slice(0, 80),
        Math.max(1, Math.round(Number(b.leadTimeDays || 14))),
        Math.max(0, Math.round(Number(b.warrantyMonths || 12))),
        b.installationIncluded ? 1 : 0,
        sourceId,
        String(srcPerm.attribution_required || '')
      );
    const prodId = Number(ins.lastInsertRowid);

    db.prepare(
      `INSERT INTO supplier_inventory_snapshots (uid, supplier_product_id, available_qty, warehouse_city, evidence_note)
       VALUES (?, ?, ?, ?, ?)`
    ).run(makeUid('INV'), prodId, Math.max(0, Math.round(Number(b.availableQty || 5))), String(b.warehouseCity || 'Addis Ababa'), 'Supplier-reported initial stock');

    res.status(201).json({ product: db.prepare('SELECT * FROM supplier_products WHERE id = ?').get(prodId) });
  });

  app.post('/api/fgcx/discovery/search', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    const out = await runPermittedDiscovery(db, { query, category: req.body?.category });
    res.json(out);
  });

  // PART F: Transparent 5-Factor Matching
  app.post('/api/fgcx/requests/:id/match', (req, res) => {
    const requestId = Number(req.params.id);
    const offers = runTransparentMatching(db, requestId);
    db.prepare("UPDATE buyer_requests SET status = 'matching', updated_at = datetime('now') WHERE id = ? AND status = 'open'").run(requestId);
    writeAudit(db, 'system', 'matching_engine', 'run_transparent_matching', 'buyer_request', requestId, { offersCount: offers.length });
    res.json({ offers });
  });

  // PART G: Quotations & Deal Room Engine
  app.get('/api/fgcx/deal-rooms', (_req, res) => {
    const rooms = db
      .prepare(
        `SELECT dr.*, br.request_ref, br.natural_language_prompt, s.legal_name as supplier_name, ba.contact_name as buyer_name
         FROM deal_rooms dr
         JOIN buyer_requests br ON br.id = dr.buyer_request_id
         JOIN suppliers s ON s.id = dr.supplier_id
         JOIN buyer_accounts ba ON ba.id = dr.buyer_account_id
         WHERE dr.deleted_at IS NULL
         ORDER BY dr.id DESC LIMIT 100`
      )
      .all();
    const quotations = db
      .prepare(
        `SELECT q.*, s.legal_name as supplier_name, s.verification_level, br.request_ref
         FROM quotations q
         JOIN suppliers s ON s.id = q.supplier_id
         JOIN buyer_requests br ON br.id = q.buyer_request_id
         ORDER BY q.id DESC LIMIT 120`
      )
      .all();
    const rfqs = db
      .prepare(
        `SELECT r.*, s.legal_name as supplier_name, br.request_ref
         FROM quotation_requests r
         JOIN suppliers s ON s.id = r.supplier_id
         JOIN buyer_requests br ON br.id = r.buyer_request_id
         ORDER BY r.id DESC LIMIT 120`
      )
      .all();
    res.json({ rooms, quotations, rfqs });
  });

  app.post('/api/fgcx/rfqs', (req, res) => {
    const buyerRequestId = Number(req.body?.buyerRequestId);
    const supplierId = Number(req.body?.supplierId);
    if (!buyerRequestId || !supplierId) {
      res.status(400).json({ error: 'buyerRequestId and supplierId are required.' });
      return;
    }
    const rfqRef = makeUid('RFQ');
    const ins = db
      .prepare(
        `INSERT INTO quotation_requests (rfq_ref, buyer_request_id, supplier_id, due_date, status)
         VALUES (?, ?, ?, ?, 'sent')`
      )
      .run(rfqRef, buyerRequestId, supplierId, String(req.body?.dueDate || ''));
    db.prepare("UPDATE buyer_requests SET status = 'rfq_sent', updated_at = datetime('now') WHERE id = ? AND status IN ('open','matching')").run(
      buyerRequestId
    );
    writeAudit(db, 'operator', 'rfq_manager', 'issue_rfq', 'quotation_request', rfqRef, { buyerRequestId, supplierId });
    res.status(201).json({ rfq: db.prepare('SELECT * FROM quotation_requests WHERE id = ?').get(ins.lastInsertRowid) });
  });

  app.post('/api/fgcx/quotations', (req, res) => {
    const b = req.body || {};
    const rfqId = Number(b.rfqId);
    const rfq = db.prepare('SELECT * FROM quotation_requests WHERE id = ?').get(rfqId) as Record<string, unknown> | undefined;
    if (!rfq) {
      res.status(404).json({ error: 'Quotation request (RFQ) not found.' });
      return;
    }
    const unitPrice = Number(b.unitPrice);
    const quantity = Math.max(1, Math.round(Number(b.quantity || 1)));
    const shippingCost = b.shippingCost !== undefined && b.shippingCost !== '' ? Number(b.shippingCost) : null;
    const taxesDuties = b.taxesDuties !== undefined && b.taxesDuties !== '' ? Number(b.taxesDuties) : null;
    const shippingTaxLabel = shippingCost !== null && taxesDuties !== null ? 'verified' : shippingCost !== null ? 'estimated' : 'unknown';

    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      res.status(400).json({ error: 'Positive unitPrice is required.' });
      return;
    }

    const prevCount = (
      db.prepare('SELECT COUNT(*) as c FROM quotations WHERE rfq_id = ?').get(rfqId) as { c: number }
    ).c;
    const version = prevCount + 1;
    if (prevCount > 0) {
      db.prepare("UPDATE quotations SET status = 'superseded', updated_at = datetime('now') WHERE rfq_id = ? AND status = 'submitted'").run(rfqId);
    }

    const totalQuoted = Number((unitPrice * quantity + (shippingCost || 0) + (taxesDuties || 0)).toFixed(2));
    const quoteRef = makeUid('QTE');
    const qIns = db
      .prepare(
        `INSERT INTO quotations (
          quote_ref, rfq_id, buyer_request_id, supplier_id, version, unit_price, quantity, shipping_cost, taxes_duties,
          shipping_tax_label, total_quoted, currency, lead_time_days, warranty_terms, incoterms, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted')`
      )
      .run(
        quoteRef,
        rfqId,
        rfq.buyer_request_id,
        rfq.supplier_id,
        version,
        unitPrice,
        quantity,
        shippingCost,
        taxesDuties,
        shippingTaxLabel,
        totalQuoted,
        String(b.currency || 'ETB').toUpperCase().slice(0, 6),
        Math.max(1, Math.round(Number(b.leadTimeDays || 14))),
        String(b.warrantyTerms || '12 months standard warranty').slice(0, 300),
        String(b.incoterms || 'EXW').slice(0, 20)
      );

    db.prepare("UPDATE quotation_requests SET status = 'responded', updated_at = datetime('now') WHERE id = ?").run(rfqId);
    writeAudit(db, 'supplier', String(rfq.supplier_id), 'submit_quotation', 'quotation', quoteRef, { version, totalQuoted });
    res.status(201).json({ quotation: db.prepare('SELECT * FROM quotations WHERE id = ?').get(qIns.lastInsertRowid) });
  });

  app.post('/api/fgcx/quotations/:id/approve', (req, res) => {
    const quoteId = Number(req.params.id);
    const q = db.prepare('SELECT * FROM quotations WHERE id = ?').get(quoteId) as Record<string, unknown> | undefined;
    if (!q) {
      res.status(404).json({ error: 'Quotation not found.' });
      return;
    }
    const approverName = String(req.body?.humanApproverName || '').trim();
    if (approverName.length < 2) {
      res.status(400).json({ error: 'Human buyer approver name is required — AI cannot accept binding quotations alone.' });
      return;
    }

    const reqRow = db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(q.buyer_request_id) as Record<string, unknown>;
    db.prepare("UPDATE quotations SET status = 'buyer_approved', human_approved_by = ?, updated_at = datetime('now') WHERE id = ?").run(
      approverName,
      quoteId
    );
    db.prepare("UPDATE buyer_requests SET status = 'in_deal', updated_at = datetime('now') WHERE id = ?").run(q.buyer_request_id);

    let room = db.prepare('SELECT * FROM deal_rooms WHERE buyer_request_id = ? AND supplier_id = ? AND deleted_at IS NULL LIMIT 1').get(
      q.buyer_request_id,
      q.supplier_id
    ) as Record<string, unknown> | undefined;

    if (!room) {
      const roomRef = makeUid('DLR');
      const rIns = db
        .prepare(
          `INSERT INTO deal_rooms (room_ref, buyer_request_id, buyer_account_id, supplier_id, selected_quote_id, buyer_approved, milestone_status)
           VALUES (?, ?, ?, ?, ?, 1, 'terms_agreed')`
        )
        .run(roomRef, q.buyer_request_id, reqRow.buyer_account_id, q.supplier_id, quoteId);
      room = db.prepare('SELECT * FROM deal_rooms WHERE id = ?').get(rIns.lastInsertRowid) as Record<string, unknown>;
    } else {
      db.prepare("UPDATE deal_rooms SET selected_quote_id = ?, buyer_approved = 1, milestone_status = 'terms_agreed', updated_at = datetime('now') WHERE id = ?").run(
        quoteId,
        room.id
      );
      room = db.prepare('SELECT * FROM deal_rooms WHERE id = ?').get(room.id) as Record<string, unknown>;
    }

    writeAudit(db, 'buyer_human', approverName, 'approve_quotation', 'quotation', String(q.quote_ref), { roomRef: room.room_ref });
    res.json({ quotation: db.prepare('SELECT * FROM quotations WHERE id = ?').get(quoteId), dealRoom: room });
  });

  app.get('/api/fgcx/deal-rooms/:id/workspace', (req, res) => {
    const id = Number(req.params.id);
    const room = db.prepare('SELECT * FROM deal_rooms WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!room) {
      res.status(404).json({ error: 'Deal room not found.' });
      return;
    }
    const messages = db.prepare('SELECT * FROM deal_messages WHERE deal_room_id = ? ORDER BY id ASC').all(id);
    const negotiations = db.prepare('SELECT * FROM negotiations WHERE deal_room_id = ? ORDER BY id DESC').all(id);
    const contracts = db.prepare('SELECT * FROM contracts WHERE deal_room_id = ? ORDER BY id DESC').all(id);
    const agreements = db.prepare('SELECT * FROM commission_agreements WHERE deal_room_id = ? ORDER BY id DESC').all(id);
    res.json({ room, messages, negotiations, contracts, agreements });
  });

  app.post('/api/fgcx/deal-rooms/:id/confirm-and-order', (req, res) => {
    const roomId = Number(req.params.id);
    const room = db.prepare('SELECT * FROM deal_rooms WHERE id = ? AND deleted_at IS NULL').get(roomId) as Record<string, unknown> | undefined;
    if (!room) {
      res.status(404).json({ error: 'Deal room not found.' });
      return;
    }
    const sellerConfirmedBy = String(req.body?.sellerConfirmedBy || '').trim();
    const agreedRatePct = Math.max(0, Math.min(20, Number(req.body?.commissionRatePct ?? 3.0)));
    if (sellerConfirmedBy.length < 2) {
      res.status(400).json({ error: 'Human seller confirmation name is required.' });
      return;
    }
    const quote = db.prepare('SELECT * FROM quotations WHERE id = ?').get(room.selected_quote_id) as Record<string, unknown> | undefined;
    if (!quote) {
      res.status(400).json({ error: 'No approved quotation attached to deal room.' });
      return;
    }

    const contractRef = makeUid('CNT');
    const cIns = db
      .prepare(
        `INSERT INTO contracts (contract_ref, deal_room_id, quote_id, contract_summary, buyer_signed_by, supplier_signed_by, status)
         VALUES (?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(
        contractRef,
        roomId,
        quote.id,
        `Contract for ${quote.quantity} units @ ${quote.unit_price} ${quote.currency} (${quote.incoterms})`,
        String(quote.human_approved_by || 'Buyer Confirmed'),
        sellerConfirmedBy
      );

    const agrRef = makeUid('AGR');
    const agrIns = db
      .prepare(
        `INSERT INTO commission_agreements (agreement_ref, deal_room_id, supplier_id, fee_type, rate_pct, currency, accepted_by_human, status)
         VALUES (?, ?, ?, 'deal_commission', ?, ?, ?, 'active')`
      )
      .run(agrRef, roomId, room.supplier_id, agreedRatePct, quote.currency, sellerConfirmedBy);

    const orderRef = makeUid('ORD');
    const oIns = db
      .prepare(
        `INSERT INTO orders (order_ref, deal_room_id, contract_id, buyer_account_id, supplier_id, total_amount, currency, order_status, payment_status, commission_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'confirmed', 'unpaid', 'pending')`
      )
      .run(orderRef, roomId, cIns.lastInsertRowid, room.buyer_account_id, room.supplier_id, quote.total_quoted, quote.currency);

    const commissionAmount = Number(((Number(quote.total_quoted) * agreedRatePct) / 100).toFixed(2));
    db.prepare(
      `INSERT INTO revenue_records (revenue_ref, source, party_type, party_id, agreement_id, order_id, amount, currency, stage)
       VALUES (?, 'deal_commission', 'supplier', ?, ?, ?, ?, ?, 'pending_commission')`
    ).run(makeUid('REV'), room.supplier_id, agrIns.lastInsertRowid, oIns.lastInsertRowid, commissionAmount, quote.currency);

    db.prepare("UPDATE deal_rooms SET seller_confirmed = 1, milestone_status = 'in_fulfillment', updated_at = datetime('now') WHERE id = ?").run(roomId);
    db.prepare("UPDATE quotations SET status = 'seller_confirmed', updated_at = datetime('now') WHERE id = ?").run(quote.id);
    db.prepare("UPDATE buyer_requests SET status = 'ordered', updated_at = datetime('now') WHERE id = ?").run(room.buyer_request_id);

    writeAudit(db, 'seller_human', sellerConfirmedBy, 'confirm_deal_create_order', 'order', orderRef, { contractRef, commissionAmount });

    res.status(201).json({
      order: db.prepare('SELECT * FROM orders WHERE id = ?').get(oIns.lastInsertRowid),
      contract: db.prepare('SELECT * FROM contracts WHERE id = ?').get(cIns.lastInsertRowid),
      agreement: db.prepare('SELECT * FROM commission_agreements WHERE id = ?').get(agrIns.lastInsertRowid),
    });
  });

  // PART H & I: Transaction Execution, Shipments, Payment Reconciliation & Revenue Ledger
  app.get('/api/fgcx/orders', (_req, res) => {
    const orders = db
      .prepare(
        `SELECT o.*, s.legal_name as supplier_name, ba.contact_name as buyer_name
         FROM orders o
         JOIN suppliers s ON s.id = o.supplier_id
         JOIN buyer_accounts ba ON ba.id = o.buyer_account_id
         WHERE o.deleted_at IS NULL
         ORDER BY o.id DESC LIMIT 100`
      )
      .all();
    const payments = db.prepare('SELECT * FROM payment_records ORDER BY id DESC LIMIT 100').all();
    const shipments = db.prepare('SELECT * FROM shipment_events ORDER BY id DESC LIMIT 100').all();
    const revenueRecords = db.prepare('SELECT * FROM revenue_records ORDER BY id DESC LIMIT 150').all();
    res.json({ orders, payments, shipments, revenueRecords });
  });

  app.post('/api/fgcx/orders/:id/shipments', (req, res) => {
    const orderId = Number(req.params.id);
    const ord = db.prepare('SELECT id FROM orders WHERE id = ? AND deleted_at IS NULL').get(orderId);
    if (!ord) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const milestone = String(req.body?.milestone || '').trim();
    const location = String(req.body?.location || '').trim();
    if (!milestone || !location) {
      res.status(400).json({ error: 'location and milestone are required.' });
      return;
    }
    db.prepare(
      `INSERT INTO shipment_events (uid, order_id, location, milestone, carrier_reference, evidence_note)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(makeUid('SHP'), orderId, location, milestone, String(req.body?.carrierReference || ''), String(req.body?.evidenceNote || ''));

    if (milestone.toLowerCase().includes('deliver')) {
      db.prepare("UPDATE orders SET shipment_status = 'delivered', order_status = 'delivered', updated_at = datetime('now') WHERE id = ?").run(orderId);
    } else {
      db.prepare("UPDATE orders SET shipment_status = 'in_transit', order_status = 'shipped', updated_at = datetime('now') WHERE id = ?").run(orderId);
    }
    res.status(201).json({ order: db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) });
  });

  app.post('/api/fgcx/orders/:id/payments/reconcile', requireOperator, (req, res) => {
    const orderId = Number(req.params.id);
    const ord = db.prepare('SELECT * FROM orders WHERE id = ? AND deleted_at IS NULL').get(orderId) as Record<string, unknown> | undefined;
    if (!ord) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const provider = String(req.body?.provider || 'bank_wire');
    const providerTxnId = String(req.body?.providerTransactionId || '').trim();
    const evidenceType = String(req.body?.evidenceType || '');
    const verifiedBy = String(req.body?.verifiedBy || '').trim();
    const amount = Number(req.body?.amount || 0);

    if (!providerTxnId || amount <= 0 || verifiedBy.length < 2) {
      res.status(400).json({ error: 'providerTransactionId, positive amount, and verifiedBy are required.' });
      return;
    }
    // Enforce Rule: Never mark an order paid using a screenshot alone!
    if (evidenceType === 'screenshot_only') {
      const payRef = makeUid('PAY');
      db.prepare(
        `INSERT INTO payment_records (payment_ref, order_id, provider, provider_transaction_id, amount, currency, evidence_type, reconciliation_status)
         VALUES (?, ?, ?, ?, ?, ?, 'screenshot_only', 'pending_verification')`
      ).run(payRef, orderId, provider, providerTxnId, amount, ord.currency);
      res.status(400).json({
        error: 'Blocked: Orders cannot be marked paid using a screenshot alone. Authorized bank settlement, webhook, or cleared statement required.',
        paymentRef: payRef,
      });
      return;
    }
    if (!['bank_settlement_advice', 'provider_webhook', 'cleared_statement'].includes(evidenceType)) {
      res.status(400).json({ error: 'Valid authorized evidenceType is required.' });
      return;
    }

    const payRef = makeUid('PAY');
    db.prepare(
      `INSERT INTO payment_records (payment_ref, order_id, provider, provider_transaction_id, amount, currency, evidence_type, reconciliation_status, verified_by, verified_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'verified_settled', ?, datetime('now'))`
    ).run(payRef, orderId, provider, providerTxnId, amount, ord.currency, evidenceType, verifiedBy);

    db.prepare("UPDATE orders SET payment_status = 'paid_verified', order_status = 'completed', commission_status = 'settled', updated_at = datetime('now') WHERE id = ?").run(orderId);
    db.prepare("UPDATE deal_rooms SET milestone_status = 'completed', updated_at = datetime('now') WHERE id = ?").run(ord.deal_room_id);
    db.prepare(
      `UPDATE revenue_records
       SET stage = 'payment_received', confirmation_reference = ?, payment_provider = ?, updated_at = datetime('now')
       WHERE order_id = ? AND stage IN ('pending_commission','approved_commission','invoice_issued')`
    ).run(providerTxnId, provider, orderId);

    // Update real supplier completion history (Trust metric)
    const doneCount = (
      db.prepare("SELECT COUNT(*) as c FROM orders WHERE supplier_id = ? AND order_status = 'completed'").get(ord.supplier_id) as { c: number }
    ).c;
    db.prepare("UPDATE suppliers SET completed_orders_count = ?, fulfillment_success_rate = 100, updated_at = datetime('now') WHERE id = ?").run(
      doneCount,
      ord.supplier_id
    );

    writeAudit(db, 'reconciliation_operator', verifiedBy, 'reconcile_verified_payment', 'order', String(ord.order_ref), { payRef, providerTxnId, amount });
    res.status(201).json({
      payment: db.prepare('SELECT * FROM payment_records WHERE payment_ref = ?').get(payRef),
      order: db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId),
    });
  });

  // PART J: 15-Agent Workforce & Durable Queue Endpoints
  app.get('/api/fgcx/agents', (_req, res) => {
    const tasks = db.prepare('SELECT * FROM agent_tasks ORDER BY id DESC LIMIT 80').all();
    const logs = db.prepare('SELECT * FROM agent_execution_logs ORDER BY id DESC LIMIT 100').all();
    const auditEvents = db.prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT 100').all();
    res.json({ agents: FGCX_AGENTS, tasks, logs, auditEvents });
  });

  app.post('/api/fgcx/agents/process-queue', async (_req, res) => {
    const processed = await processNextQueuedTasks(db, 15);
    res.json({ ok: true, processed });
  });

  // PART L: Scoped Public AI-to-AI API Management & Scoped Endpoints
  app.get('/api/fgcx/integrations', (_req, res) => {
    const rows = db
      .prepare('SELECT id, connection_uid, partner_name, connection_type, scopes_json, rate_limit_per_min, webhook_url, health_status, created_at FROM integration_connections ORDER BY id DESC')
      .all();
    res.json({ connections: rows });
  });

  app.post('/api/fgcx/integrations/api-clients', requireOperator, (req, res) => {
    const partnerName = String(req.body?.partnerName || '').trim();
    const scopes = Array.isArray(req.body?.scopes) ? req.body.scopes : ['catalog:read'];
    if (partnerName.length < 2) {
      res.status(400).json({ error: 'partnerName is required.' });
      return;
    }
    const rawApiKey = `fgcx_live_${crypto.randomBytes(18).toString('hex')}`;
    const connUid = makeUid('API');
    db.prepare(
      `INSERT INTO integration_connections (connection_uid, partner_name, connection_type, api_key_hash, scopes_json, rate_limit_per_min, health_status)
       VALUES (?, ?, 'ai_agent_api', ?, ?, ?, 'healthy')`
    ).run(connUid, partnerName.slice(0, 120), hashSecret(rawApiKey), JSON.stringify(scopes), Math.max(5, Number(req.body?.rateLimitPerMin || 30)));

    writeAudit(db, 'operator', 'admin', 'issue_ai_api_key', 'integration_connection', connUid, { scopes });
    res.status(201).json({ connectionUid: connUid, apiKey: rawApiKey, scopes });
  });

  // External AI-to-AI Scoped Endpoints (Strict PII Redaction)
  app.get('/api/fgcx/v1/suppliers/search', requireApiScope('catalog:read'), async (req, res) => {
    const q = String(req.query.q || '').trim();
    const discovery = await runPermittedDiscovery(db, { query: q });
    res.json({ query: q, connectors: discovery.connectors });
  });

  app.post('/api/fgcx/v1/requests', requireApiScope('requests:write'), async (req, res) => {
    const b = req.body || {};
    if (!b.consentToShareWithSuppliers || !b.naturalLanguagePrompt) {
      res.status(400).json({ error: 'consentToShareWithSuppliers and naturalLanguagePrompt are required.' });
      return;
    }
    const buyerUid = makeUid('BUY');
    const bIns = db
      .prepare("INSERT INTO buyer_accounts (uid, account_type, organization_name, contact_name, email) VALUES (?, 'enterprise', ?, 'Authorized Agent Buyer', ?)")
      .run(buyerUid, String(b.organizationName || 'Partner Org'), `agent+${buyerUid.toLowerCase()}@redacted.local`);
    const requestRef = makeUid('REQ');
    db.prepare(
      `INSERT INTO buyer_requests (request_ref, buyer_account_id, language, natural_language_prompt, category, quantity, budget_currency, destination_country, destination_city, status, consent_granted)
       VALUES (?, ?, 'en', ?, ?, ?, ?, ?, ?, 'open', 1)`
    ).run(
      requestRef,
      bIns.lastInsertRowid,
      String(b.naturalLanguagePrompt).slice(0, 1000),
      String(b.category || 'Commercial Coffee & Agro-Processing Equipment'),
      Math.max(1, Number(b.quantity || 1)),
      String(b.budgetCurrency || 'ETB').toUpperCase(),
      String(b.destinationCountry || 'Ethiopia'),
      String(b.destinationCity || 'Addis Ababa')
    );
    res.status(201).json({ requestRef, status: 'open', note: 'Submitted by scoped AI partner with private PII redacted.' });
  });

  app.get('/api/fgcx/v1/orders/:ref/status', requireApiScope('orders:read'), (req, res) => {
    const row = db
      .prepare('SELECT order_ref, order_status, payment_status, shipment_status, total_amount, currency, updated_at FROM orders WHERE order_ref = ? AND deleted_at IS NULL')
      .get(String(req.params.ref));
    if (!row) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    res.json({ order: row });
  });

  app.get('/api/fgcx/v1/commissions', requireApiScope('commissions:read'), (_req, res) => {
    const rows = db
      .prepare('SELECT revenue_ref, source, amount, currency, stage, created_at FROM revenue_records ORDER BY id DESC LIMIT 50')
      .all();
    res.json({ commissions: rows });
  });

  // Serve built FGCX SPA if present
  const distDir = path.resolve(process.cwd(), 'findit-global-commerce-exchange/dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return {
    app,
    db,
    close: () => {
      db.close();
    },
  };
}

const isEntrypoint = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isEntrypoint) {
  const port = Number(process.env.FGCX_PORT || 4100);
  const instance = createFgcxApp();
  const interval = setInterval(() => {
    void processNextQueuedTasks(instance.db, 5);
  }, 15_000);
  instance.app.listen(port, () => {
    console.log(`FINDIT Global Commerce Exchange (FGCX) listening independently on http://localhost:${port}`);
  });
  process.on('SIGINT', () => {
    clearInterval(interval);
    instance.close();
    process.exit(0);
  });
}
