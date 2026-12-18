import crypto from 'node:crypto';
import { db } from './db.ts';
import { getAiControlStatus } from './aiEngine.ts';
import {
  decideAuthorizationRequest,
  executeAuthorizedAction,
  listGovernanceRequests,
  submitAuthorizationRequest,
} from './governanceGateway.ts';
import { queryScopedKnowledge, recordKnowledgeEntry, verifyKnowledgeEntry } from './knowledgeEngine.ts';
import {
  getExternalResearchStatus,
  prepareImplementationBlueprint,
  runFirstIntelligenceLoop,
  type GeoPhase,
} from './intelligenceCore.ts';
import {
  runGlobalResearchAgent,
  runMarketplaceIntelAgent,
  runMarketingIntelligenceAgent,
  runSellerAcquisitionAgent,
} from './finditIntelligenceEngine.ts';

export interface ModularEngineContract {
  index: number;
  id: string;
  name: string;
  moduleFiles: string[];
  serviceBoundary: string;
  status: 'operational' | 'partial_env_dependent';
  dependencies: Array<{ name: string; configured: boolean; note: string }>;
  liveMetricLabel: string;
}

export interface GlobalExpansionPolicy {
  regionCode: 'ET' | 'KE' | 'UG' | 'GLOBAL';
  phase: string;
  regionName: string;
  primaryHubs: string[];
  defaultCurrency: 'ETB' | 'USD' | 'EUR';
  supportedCurrencies: string[];
  languages: string[];
  fulfillmentPolicy: string;
  paymentPolicy: string;
  rolloutStatus: 'active_production' | 'configured_readiness';
}

export interface MarketSimulationResult {
  generatedAt: string;
  geoFocus: GeoPhase;
  horizonDays: number;
  growthAssumptionPct: number;
  currencyRates: { ETB: number; USD: number; EUR: number };
  measuredBaseline: {
    approvedProducts: number;
    wholesaleCapableProducts: number;
    verifiedSellers: number;
    recordedOrders: number;
    recordedRevenueEtb: number;
    openBuyerAlerts: number;
    totalSearchEvents: number;
    openWholesaleRfqs: number;
  };
  assumptionEstimate: {
    projectedMonthlyOrders: number;
    projectedHorizonRevenueEtb: number;
    projectedHorizonRevenueUsd: number;
    projectedHorizonRevenueEur: number;
    topUndersuppliedCategories: Array<{ slug: string; name_en: string; currentListings: number }>;
    methodologyNote: string;
  };
}

export type Directive9Stage =
  | 'REQUEST'
  | 'RESEARCH'
  | 'ANALYSIS'
  | 'OPPORTUNITY_REPORT'
  | 'HUMAN_REVIEW'
  | 'APPROVED_NEXT_ACTION'
  | 'EXECUTION_LOG';

export interface WorkflowRunRecord {
  id: number;
  workflow_id: string;
  request_title: string;
  request_notes: string;
  geo_phase: GeoPhase;
  target_category: string;
  requested_by: number | null;
  current_stage: Directive9Stage;
  research_finding_id: string;
  snapshot_id: string;
  opportunity_id: string;
  governance_request_id: string;
  next_action_type: string;
  next_action_payload: Record<string, unknown>;
  execution_log: Array<{ stage: string; timestamp: string; actor: string; summary: string }>;
  status: 'in_progress' | 'awaiting_human_review' | 'completed' | 'rejected';
  created_at: string;
  updated_at: string;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString().slice(-6)}_${crypto.randomBytes(3).toString('hex')}`;
}

function getCurrencyRates(): { ETB: number; USD: number; EUR: number } {
  const rows = db
    .prepare("SELECT key, value FROM platform_settings WHERE key IN ('usd_rate_etb', 'eur_rate_etb')")
    .all() as Array<{ key: string; value: string }>;
  let usd = 125;
  let eur = 135;
  for (const r of rows) {
    const val = Number(r.value);
    if (r.key === 'usd_rate_etb' && Number.isFinite(val) && val > 0) usd = val;
    if (r.key === 'eur_rate_etb' && Number.isFinite(val) && val > 0) eur = val;
  }
  return { ETB: 1, USD: usd, EUR: eur };
}

export function getGlobalExpansionPolicies(): GlobalExpansionPolicy[] {
  const rates = getCurrencyRates();
  return [
    {
      regionCode: 'ET',
      phase: 'Phase 1 & 2 · Primary Domestic Network',
      regionName: 'Ethiopia (Arba Minch Launch Hub -> Nationwide)',
      primaryHubs: ['Arba Minch', 'Addis Ababa', 'Hawassa', 'Bahir Dar', 'Adama', 'Dire Dawa'],
      defaultCurrency: 'ETB',
      supportedCurrencies: ['ETB', 'USD', 'EUR'],
      languages: ['English', 'Amharic (አማርኛ)'],
      fulfillmentPolicy: 'Addis Ababa Courier, Regional Bus Cargo, Cash on Delivery (COD), Digital Instant Notes',
      paymentPolicy: `Telebirr / CBE Verified Desk + Escrow Release · Configured rates: 1 USD=${rates.USD} ETB, 1 EUR=${rates.EUR} ETB`,
      rolloutStatus: 'active_production',
    },
    {
      regionCode: 'KE',
      phase: 'Phase 3 · East Africa Cross-Border',
      regionName: 'Kenya (Nairobi / Mombasa Corridor)',
      primaryHubs: ['Nairobi', 'Mombasa'],
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'ETB', 'EUR'],
      languages: ['English', 'Swahili (planned pack)'],
      fulfillmentPolicy: 'Cross-border B2B RFQ & regional freight quote desk via verified exporters',
      paymentPolicy: 'Commercial Bank Wire & Escrow Settlement in USD/EUR',
      rolloutStatus: 'configured_readiness',
    },
    {
      regionCode: 'UG',
      phase: 'Phase 3 · East Africa Cross-Border',
      regionName: 'Uganda (Kampala Commercial Hub)',
      primaryHubs: ['Kampala'],
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'ETB', 'EUR'],
      languages: ['English'],
      fulfillmentPolicy: 'Wholesale RFQ & export customs documentation workflow',
      paymentPolicy: 'USD/EUR Trade Invoice + Human-Verified Escrow',
      rolloutStatus: 'configured_readiness',
    },
    {
      regionCode: 'GLOBAL',
      phase: 'Phase 4 · International Export & Diaspora',
      regionName: 'Global Diaspora & Export Sourcing (EU / US / GCC)',
      primaryHubs: ['International Air Freight / DHL Export Desk'],
      defaultCurrency: 'USD',
      supportedCurrencies: ['USD', 'EUR', 'ETB'],
      languages: ['English', 'Amharic (አማርኛ)'],
      fulfillmentPolicy: 'International order quote route (/api/orders/international-inquiry) with admin export verification',
      paymentPolicy: 'USD/EUR configured conversion rates with explicit export shipping quotes',
      rolloutStatus: 'active_production',
    },
  ];
}

export function getArchitectureInventory(): ModularEngineContract[] {
  const aiControl = getAiControlStatus();
  const extResearch = getExternalResearchStatus();

  const geminiConfigured = aiControl.providers.some((p) => p.id === 'gemini' && p.isConfigured);
  const ebayConfigured = Boolean(process.env.EBAY_CLIENT_ID?.trim() && process.env.EBAY_CLIENT_SECRET?.trim());

  const counts = {
    findings: (db.prepare('SELECT COUNT(*) as c FROM fie_research_findings').get() as { c: number }).c,
    snapshots: (db.prepare('SELECT COUNT(*) as c FROM intelligence_snapshots').get() as { c: number }).c,
    agents: (db.prepare('SELECT COUNT(*) as c FROM ai_agent_registry').get() as { c: number }).c,
    blueprints: (db.prepare('SELECT COUNT(*) as c FROM intelligence_blueprints').get() as { c: number }).c,
    leads: (db.prepare('SELECT COUNT(*) as c FROM fie_seller_leads').get() as { c: number }).c,
    products: (db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }).c,
    workflows: (db.prepare('SELECT COUNT(*) as c FROM workflow_runs').get() as { c: number }).c,
    knowledge: (db.prepare('SELECT COUNT(*) as c FROM knowledge_entries').get() as { c: number }).c,
    govRequests: (db.prepare('SELECT COUNT(*) as c FROM governance_authorizations').get() as { c: number }).c,
    contentDrafts: (db.prepare('SELECT COUNT(*) as c FROM fie_content_drafts').get() as { c: number }).c,
  };

  return [
    {
      index: 1,
      id: 'global_discovery_engine',
      name: 'Global Discovery Engine',
      moduleFiles: ['src/server/connectors.ts', 'src/server/finditIntelligenceEngine.ts'],
      serviceBoundary: 'SSRF-safe public web inspection (robots.txt aware), URL metadata parsing & sourcing link connectors',
      status: ebayConfigured ? 'operational' : 'partial_env_dependent',
      dependencies: [
        { name: 'Public HTTP/HTML Metadata Fetcher', configured: true, note: 'Active with private-IP SSRF blocker' },
        { name: 'eBay / Amazon / Alibaba Live APIs', configured: ebayConfigured, note: ebayConfigured ? 'eBay Browse API configured' : 'Manual URL import active; external API keys optional' },
      ],
      liveMetricLabel: `${counts.findings} research finding(s) recorded`,
    },
    {
      index: 2,
      id: 'intelligence_reasoning_core',
      name: 'Intelligence & Reasoning Core',
      moduleFiles: ['src/server/intelligenceCore.ts', 'src/server/aiEngine.ts'],
      serviceBoundary: 'Task-based AI model routing, bounded request timeouts, marketplace snapshot synthesis & opportunity scoring',
      status: geminiConfigured ? 'operational' : 'partial_env_dependent',
      dependencies: [
        { name: 'Gemini / OpenAI / Anthropic Gateway', configured: geminiConfigured, note: extResearch.note },
      ],
      liveMetricLabel: `${counts.snapshots} marketplace snapshot(s)`,
    },
    {
      index: 3,
      id: 'ai_agent_orchestration',
      name: 'AI Agent Orchestration Engine',
      moduleFiles: ['src/server/aiOrchestrator.ts', 'src/server/finditIntelligenceEngine.ts'],
      serviceBoundary: '9-role FIE agent registry, inter-agent message bus, 4-level autonomy enforcement & task queue',
      status: 'operational',
      dependencies: [{ name: 'SQLite Orchestrator & FIE Message Bus', configured: true, note: 'Active' }],
      liveMetricLabel: `${counts.agents} registered specialized agent(s)`,
    },
    {
      index: 4,
      id: 'business_creation_engine',
      name: 'Business Creation Engine',
      moduleFiles: ['src/server/intelligenceCore.ts'],
      serviceBoundary: 'Generates structured business concepts, revenue models, risk profiles & 7-day validation experiments',
      status: 'operational',
      dependencies: [{ name: 'Opportunity-to-Blueprint Pipeline', configured: true, note: 'Active with human approval gate' }],
      liveMetricLabel: `${counts.blueprints} generated business blueprint(s)`,
    },
    {
      index: 5,
      id: 'website_app_creation_engine',
      name: 'Website & Application Creation Engine',
      moduleFiles: ['src/server/intelligenceCore.ts'],
      serviceBoundary: 'Produces bilingual EN/AM landing specs, SEO page slugs, conversion CTAs & catalog drafts ready to stage',
      status: 'operational',
      dependencies: [{ name: 'Catalog & Landing Spec Generator', configured: true, note: 'Active' }],
      liveMetricLabel: `${counts.blueprints} web/catalog spec(s)`,
    },
    {
      index: 6,
      id: 'market_simulation_forecasting',
      name: 'Market Simulation & Forecasting Engine',
      moduleFiles: ['src/server/ecosystemArchitecture.ts'],
      serviceBoundary: 'Separates measured SQLite baseline from explicit growth-assumption projections in ETB/USD/EUR',
      status: 'operational',
      dependencies: [{ name: 'Live SQLite Telemetry & Currency Rates', configured: true, note: 'Active (no fabricated numbers)' }],
      liveMetricLabel: `Live baseline over ${counts.products} approved listing(s)`,
    },
    {
      index: 7,
      id: 'global_business_network',
      name: 'Global Business Network',
      moduleFiles: ['src/server/connectors.ts', 'src/server/finditIntelligenceEngine.ts'],
      serviceBoundary: 'Ethiopian supplier acquisition leads, wholesale MOQ/RFQ matching & cross-border sourcing links',
      status: 'operational',
      dependencies: [{ name: 'Wholesale RFQ & Seller Lead Registry', configured: true, note: 'Admin approval required before contact' }],
      liveMetricLabel: `${counts.leads} tracked seller lead(s)`,
    },
    {
      index: 8,
      id: 'marketplace_intelligence_engine',
      name: 'Marketplace Intelligence Engine',
      moduleFiles: ['src/server/finditIntelligenceEngine.ts'],
      serviceBoundary: 'Category price median anomaly detection, duplicate scan, Arba Minch & regional city gap tracking',
      status: 'operational',
      dependencies: [{ name: 'Catalog & Telemetry Scanner', configured: true, note: 'Active' }],
      liveMetricLabel: `${counts.products} indexed product(s)`,
    },
    {
      index: 9,
      id: 'automation_workflow_engine',
      name: 'Automation & Workflow Engine',
      moduleFiles: ['src/server/ecosystemArchitecture.ts'],
      serviceBoundary: 'Stateful Directive 9 pipeline: REQUEST -> RESEARCH -> ANALYSIS -> OPPORTUNITY REPORT -> HUMAN REVIEW -> EXECUTION LOG',
      status: 'operational',
      dependencies: [{ name: 'SQLite workflow_runs + Governance Gate', configured: true, note: 'Pauses automatically at HUMAN REVIEW' }],
      liveMetricLabel: `${counts.workflows} tracked workflow run(s)`,
    },
    {
      index: 10,
      id: 'knowledge_memory_engine',
      name: 'Knowledge & Memory Engine',
      moduleFiles: ['src/server/knowledgeEngine.ts'],
      serviceBoundary: 'Structured memory separating unverified AI hypotheses from human-reviewed outcomes and approved SOPs with role scopes',
      status: 'operational',
      dependencies: [{ name: 'SQLite knowledge_entries + Scope Filter', configured: true, note: 'Active' }],
      liveMetricLabel: `${counts.knowledge} knowledge entry/entries`,
    },
    {
      index: 11,
      id: 'media_generation_engine',
      name: 'Media Generation Engine',
      moduleFiles: ['src/server/finditIntelligenceEngine.ts', 'src/server/ai.ts'],
      serviceBoundary: 'Bilingual EN/AM promotional copy, WhatsApp/Telegram campaign creatives & SEO guide drafts (text/copy active; external video/audio rendering unconfigured)',
      status: geminiConfigured ? 'operational' : 'partial_env_dependent',
      dependencies: [
        { name: 'Bilingual Marketing & SEO Copy Engine', configured: true, note: 'Active with human publish gate' },
        { name: 'External Video/Media Render API', configured: false, note: 'Not connected; honest capability status reported' },
      ],
      liveMetricLabel: `${counts.contentDrafts} promotional/SEO draft(s)`,
    },
    {
      index: 12,
      id: 'security_governance_engine',
      name: 'Security & Governance Engine',
      moduleFiles: ['src/server/governanceGateway.ts'],
      serviceBoundary: 'Classifies actions A/B/C, blocks unapproved Category C domains & logs requested_by / approved_by / executed_by',
      status: 'operational',
      dependencies: [{ name: 'Centralized Category A/B/C Gateway', configured: true, note: 'Mandatory for payments, PII, publishing & outreach' }],
      liveMetricLabel: `${counts.govRequests} audited authorization record(s)`,
    },
  ];
}

export function runMarketForecast(params: {
  geoFocus?: GeoPhase;
  horizonDays?: number;
  growthAssumptionPct?: number;
} = {}): MarketSimulationResult {
  const geoFocus = params.geoFocus || 'arba_minch';
  const horizonDays = Math.max(7, Math.min(365, Math.round(Number(params.horizonDays || 30))));
  const growthAssumptionPct = Math.max(-50, Math.min(200, Number(params.growthAssumptionPct ?? 15)));
  const rates = getCurrencyRates();

  const approvedProducts = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }
  ).c;
  const wholesaleCapableProducts = (
    db
      .prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved' AND ((wholesale_price_etb IS NOT NULL AND wholesale_price_etb > 0) OR listing_type = 'wholesale')")
      .get() as { c: number }
  ).c;
  const verifiedSellers = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller' AND seller_verified = 1").get() as { c: number }
  ).c;
  const ordersRow = db
    .prepare("SELECT COUNT(*) as c, COALESCE(SUM(total_etb), 0) as rev FROM orders WHERE order_status != 'cancelled'")
    .get() as { c: number; rev: number };
  const openBuyerAlerts = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status = 'new'").get() as { c: number }
  ).c;
  const totalSearchEvents = (
    db.prepare("SELECT COUNT(*) as c FROM user_events WHERE event_type = 'search'").get() as { c: number }
  ).c;
  const openWholesaleRfqs = (
    db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c: number }
  ).c;

  const undersupplied = db
    .prepare(
      `SELECT c.slug, c.name_en, COUNT(p.id) as currentListings
       FROM categories c
       LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
       GROUP BY c.slug, c.name_en
       ORDER BY currentListings ASC
       LIMIT 5`
    )
    .all() as Array<{ slug: string; name_en: string; currentListings: number }>;

  const growthMultiplier = 1 + growthAssumptionPct / 100;
  const horizonScale = horizonDays / 30;
  // Base strictly on measured orders or open intent signals (if zero orders exist, project from open alerts/RFQs conservatively without inflating)
  const measuredOrderRate = Number(ordersRow.c || 0);
  const measuredRev = Number(ordersRow.rev || 0);
  const avgOrderEtb = measuredOrderRate > 0 ? measuredRev / measuredOrderRate : 0;

  const projectedMonthlyOrders =
    measuredOrderRate > 0
      ? Number((measuredOrderRate * growthMultiplier).toFixed(1))
      : Number(((openBuyerAlerts + openWholesaleRfqs) * 0.25 * growthMultiplier).toFixed(1));
  const projectedHorizonRevenueEtb =
    measuredOrderRate > 0
      ? Math.round(avgOrderEtb * projectedMonthlyOrders * horizonScale)
      : 0;

  return {
    generatedAt: new Date().toISOString(),
    geoFocus,
    horizonDays,
    growthAssumptionPct,
    currencyRates: rates,
    measuredBaseline: {
      approvedProducts,
      wholesaleCapableProducts,
      verifiedSellers,
      recordedOrders: measuredOrderRate,
      recordedRevenueEtb: Math.round(measuredRev),
      openBuyerAlerts,
      totalSearchEvents,
      openWholesaleRfqs,
    },
    assumptionEstimate: {
      projectedMonthlyOrders,
      projectedHorizonRevenueEtb,
      projectedHorizonRevenueUsd: Number((projectedHorizonRevenueEtb / rates.USD).toFixed(2)),
      projectedHorizonRevenueEur: Number((projectedHorizonRevenueEtb / rates.EUR).toFixed(2)),
      topUndersuppliedCategories: undersupplied,
      methodologyNote:
        measuredOrderRate > 0
          ? `Projection applies explicit +${growthAssumptionPct}% scenario multiplier over ${measuredOrderRate} measured database order(s) across ${horizonDays} days.`
          : 'Zero confirmed orders exist in DB yet; projected order volume reflects 25% scenario conversion of open buyer alerts/RFQs and revenue estimate remains 0 ETB until verified orders are recorded.',
    },
  };
}

function formatWorkflowRow(r: Record<string, unknown>): WorkflowRunRecord {
  let payload: Record<string, unknown> = {};
  let logs: Array<{ stage: string; timestamp: string; actor: string; summary: string }> = [];
  try {
    payload = JSON.parse(String(r.next_action_payload_json || '{}'));
  } catch {
    payload = {};
  }
  try {
    logs = JSON.parse(String(r.execution_log_json || '[]'));
  } catch {
    logs = [];
  }
  return {
    id: Number(r.id),
    workflow_id: String(r.workflow_id),
    request_title: String(r.request_title),
    request_notes: String(r.request_notes || ''),
    geo_phase: String(r.geo_phase) as GeoPhase,
    target_category: String(r.target_category || ''),
    requested_by: r.requested_by ? Number(r.requested_by) : null,
    current_stage: String(r.current_stage) as Directive9Stage,
    research_finding_id: String(r.research_finding_id || ''),
    snapshot_id: String(r.snapshot_id || ''),
    opportunity_id: String(r.opportunity_id || ''),
    governance_request_id: String(r.governance_request_id || ''),
    next_action_type: String(r.next_action_type || 'prepare_blueprint'),
    next_action_payload: payload,
    execution_log: logs,
    status: String(r.status) as WorkflowRunRecord['status'],
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export async function startDirective9Workflow(params: {
  requestTitle: string;
  requestNotes?: string;
  geoFocus?: GeoPhase;
  targetCategory?: string;
  publicUrl?: string;
  adminUserId: number;
}): Promise<WorkflowRunRecord> {
  const workflowId = makeId('wf');
  const geoFocus: GeoPhase = params.geoFocus || 'arba_minch';
  const cityLabel = geoFocus === 'arba_minch' ? 'Arba Minch' : geoFocus === 'ethiopia' ? 'Ethiopia' : geoFocus === 'east_africa' ? 'East Africa' : 'Global';
  const logs: Array<{ stage: string; timestamp: string; actor: string; summary: string }> = [
    {
      stage: 'REQUEST',
      timestamp: new Date().toISOString(),
      actor: `admin:${params.adminUserId}`,
      summary: `Initiated Directive 9 workflow "${params.requestTitle}" (${geoFocus})`,
    },
  ];

  // Stage 2: RESEARCH (Category A)
  const research = await runGlobalResearchAgent({
    url: params.publicUrl?.trim() || undefined,
    query: params.requestTitle,
    cityFocus: cityLabel,
    correlationId: workflowId,
  });
  logs.push({
    stage: 'RESEARCH',
    timestamp: new Date().toISOString(),
    actor: 'agent:global_research',
    summary: `Recorded research finding ${research.findingId}: ${research.summary.slice(0, 140)}`,
  });

  // Stage 3: ANALYSIS (Category A/B)
  const [marketIntel, coreLoop] = await Promise.all([
    runMarketplaceIntelAgent({ correlationId: workflowId }),
    runFirstIntelligenceLoop({ geoFocus, useAiSynthesis: false }),
  ]);
  const topOpp = coreLoop.opportunities[0];
  logs.push({
    stage: 'ANALYSIS',
    timestamp: new Date().toISOString(),
    actor: 'agent:marketplace_intel+intelligence_core',
    summary: `Scanned ${marketIntel.scannedProducts} listings (${marketIntel.underservedCities[0]?.city || 'Arba Minch'} underserved) and generated snapshot ${coreLoop.snapshot.snapshot_id}.`,
  });

  // Stage 4: OPPORTUNITY REPORT + Unverified AI Knowledge Record
  const oppTitle = topOpp?.title || `${params.requestTitle} (${cityLabel})`;
  const oppId = topOpp?.opportunity_id || '';
  const knowledgeHypothesis = recordKnowledgeEntry({
    knowledgeType: 'business_opportunity',
    title: `Opportunity Report: ${oppTitle}`,
    content: topOpp
      ? `${topOpp.customer_problem} | Target: ${topOpp.target_market} | Score: ${topOpp.opportunity_score}/100 | Validation: ${topOpp.first_validation_experiment}`
      : research.summary,
    verificationStatus: 'unverified_ai_output',
    accessScope: 'admin_only',
    geoPhase: geoFocus,
    categorySlug: params.targetCategory || topOpp?.category_slug || '',
    sourceRef: workflowId,
    createdBy: 'directive9_workflow',
  });
  logs.push({
    stage: 'OPPORTUNITY_REPORT',
    timestamp: new Date().toISOString(),
    actor: 'knowledge_engine',
    summary: `Ranked top opportunity (${oppId || 'research-only'}) and stored unverified AI hypothesis ${knowledgeHypothesis.entry_id}.`,
  });

  // Stage 5: HUMAN REVIEW (Mandatory Category C Gate)
  const govReq = submitAuthorizationRequest({
    protectedDomain: 'public_publishing',
    actionType: 'directive9_next_action',
    actionTitle: `Approve Directive 9 Next Action for "${oppTitle}"`,
    actionPayload: {
      workflowId,
      opportunityId: oppId,
      knowledgeEntryId: knowledgeHypothesis.entry_id,
      recommendedAction: 'stage_seller_lead_and_promo_draft',
      targetCategory: params.targetCategory || topOpp?.category_slug || 'electronics-gadgets',
      city: cityLabel,
    },
    requestedByUserId: params.adminUserId,
    requestedByAgent: 'directive9_orchestrator',
  });
  logs.push({
    stage: 'HUMAN_REVIEW',
    timestamp: new Date().toISOString(),
    actor: 'governance_gateway',
    summary: `Submitted Category C gate ${govReq.request_id} (${govReq.status}). Execution paused awaiting human admin approval.`,
  });

  db.prepare(
    `INSERT INTO workflow_runs (
      workflow_id, request_title, request_notes, geo_phase, target_category, requested_by,
      current_stage, research_finding_id, snapshot_id, opportunity_id, governance_request_id,
      next_action_type, next_action_payload_json, execution_log_json, status
    ) VALUES (?, ?, ?, ?, ?, ?, 'HUMAN_REVIEW', ?, ?, ?, ?, ?, ?, ?, 'awaiting_human_review')`
  ).run(
    workflowId,
    params.requestTitle.trim().slice(0, 200),
    (params.requestNotes || '').trim().slice(0, 1000),
    geoFocus,
    (params.targetCategory || topOpp?.category_slug || '').trim(),
    params.adminUserId,
    research.findingId,
    coreLoop.snapshot.snapshot_id,
    oppId,
    govReq.request_id,
    'stage_blueprint_and_outreach_draft',
    JSON.stringify({
      knowledgeEntryId: knowledgeHypothesis.entry_id,
      city: cityLabel,
    }),
    JSON.stringify(logs)
  );

  const row = db
    .prepare('SELECT * FROM workflow_runs WHERE workflow_id = ?')
    .get(workflowId) as Record<string, unknown>;
  return formatWorkflowRow(row);
}

export async function advanceDirective9Workflow(params: {
  workflowId: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
  notes?: string;
}): Promise<WorkflowRunRecord> {
  const existing = db
    .prepare('SELECT * FROM workflow_runs WHERE workflow_id = ?')
    .get(params.workflowId) as Record<string, unknown> | undefined;
  if (!existing) {
    throw new Error(`Workflow run "${params.workflowId}" not found.`);
  }
  const wf = formatWorkflowRow(existing);
  if (wf.status !== 'awaiting_human_review') {
    throw new Error(`Workflow "${params.workflowId}" is already ${wf.status}.`);
  }

  const logs = [...wf.execution_log];
  const govDecision = decideAuthorizationRequest({
    requestId: wf.governance_request_id,
    decision: params.decision,
    adminUserId: params.adminUserId,
    notes: params.notes,
  });

  if (params.decision === 'reject') {
    logs.push({
      stage: 'HUMAN_REVIEW',
      timestamp: new Date().toISOString(),
      actor: `admin:${params.adminUserId}`,
      summary: `Rejected Category C gate ${govDecision.request_id}. ${params.notes || 'No further action executed.'}`,
    });
    db.prepare(
      `UPDATE workflow_runs
       SET current_stage = 'HUMAN_REVIEW', execution_log_json = ?, status = 'rejected', updated_at = datetime('now')
       WHERE workflow_id = ?`
    ).run(JSON.stringify(logs), wf.workflow_id);
    const updated = db.prepare('SELECT * FROM workflow_runs WHERE workflow_id = ?').get(wf.workflow_id) as Record<string, unknown>;
    return formatWorkflowRow(updated);
  }

  logs.push({
    stage: 'APPROVED_NEXT_ACTION',
    timestamp: new Date().toISOString(),
    actor: `admin:${params.adminUserId}`,
    summary: `Approved Category C gate ${govDecision.request_id}. Executing staged blueprint, seller lead draft, and marketing creative.`,
  });

  // Execute approved next actions safely inside sandboxed draft tables + promote verified knowledge
  const executedGov = executeAuthorizedAction({
    requestId: wf.governance_request_id,
    executedByUserId: params.adminUserId,
  });

  const cityName = String(wf.next_action_payload.city || 'Arba Minch');
  const categorySlug = wf.target_category || 'electronics-gadgets';

  let blueprintId = '';
  if (wf.opportunity_id) {
    const bp = prepareImplementationBlueprint(wf.opportunity_id);
    blueprintId = bp.blueprint_id;
  }

  const [leadDraft, marketingDraft] = await Promise.all([
    runSellerAcquisitionAgent({
      categorySlug,
      city: cityName,
      correlationId: wf.workflow_id,
    }),
    runMarketingIntelligenceAgent({
      correlationId: wf.workflow_id,
    }),
  ]);

  const knowledgeEntryId = String(wf.next_action_payload.knowledgeEntryId || '');
  if (knowledgeEntryId) {
    verifyKnowledgeEntry({
      entryId: knowledgeEntryId,
      verificationStatus: 'human_reviewed',
      verifiedByUserId: params.adminUserId,
    });
  }

  recordKnowledgeEntry({
    knowledgeType: 'project_decision',
    title: `Executed Directive 9 Workflow: ${wf.request_title}`,
    content: `Approved by admin:${params.adminUserId} via ${executedGov.request_id}. Staged blueprint=${blueprintId || 'none'}, sellerLead=${leadDraft.leadId}, promoTarget=${marketingDraft.targetProduct?.sku || marketingDraft.targetProduct?.id || 'n/a'}.`,
    verificationStatus: 'human_reviewed',
    accessScope: 'admin_only',
    geoPhase: wf.geo_phase,
    categorySlug,
    sourceRef: wf.workflow_id,
    createdBy: `admin:${params.adminUserId}`,
  });

  logs.push({
    stage: 'EXECUTION_LOG',
    timestamp: new Date().toISOString(),
    actor: `admin:${params.adminUserId}`,
    summary: `Completed execution log (gov=${executedGov.request_id}, blueprint=${blueprintId || 'n/a'}, sellerLead=${leadDraft.leadId}).`,
  });

  db.prepare(
    `UPDATE workflow_runs
     SET current_stage = 'EXECUTION_LOG', execution_log_json = ?, status = 'completed', updated_at = datetime('now')
     WHERE workflow_id = ?`
  ).run(JSON.stringify(logs), wf.workflow_id);

  const updated = db
    .prepare('SELECT * FROM workflow_runs WHERE workflow_id = ?')
    .get(wf.workflow_id) as Record<string, unknown>;
  return formatWorkflowRow(updated);
}

export function listWorkflowRuns(limit = 20): WorkflowRunRecord[] {
  const rows = db
    .prepare('SELECT * FROM workflow_runs ORDER BY id DESC LIMIT ?')
    .all(Math.max(1, Math.min(100, limit))) as Array<Record<string, unknown>>;
  return rows.map(formatWorkflowRow);
}

export function getArchitectureOverview(adminRole: 'buyer' | 'seller' | 'admin' | 'guest' = 'admin') {
  return {
    modules: getArchitectureInventory(),
    expansionPolicies: getGlobalExpansionPolicies(),
    governanceRequests: listGovernanceRequests(40),
    knowledgeEntries: queryScopedKnowledge({ role: adminRole, limit: 40 }),
    workflows: listWorkflowRuns(20),
    defaultForecast: runMarketForecast({ geoFocus: 'arba_minch', horizonDays: 30, growthAssumptionPct: 15 }),
  };
}
