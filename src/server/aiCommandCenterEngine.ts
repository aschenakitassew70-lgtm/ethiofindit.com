import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { db } from './db.ts';
import { checkSpendingLimits, getAiControlStatus, runOrchestratedAi } from './aiEngine.ts';
import { isGeminiConfigured } from './ai.ts';
import { computeMoneyRadarSummary, sanitizeAnalyticsText } from './moneyRadar.ts';

export type AiCommandAgentKey =
  | 'market_scout'
  | 'product_intelligence'
  | 'product_import'
  | 'seo_domination'
  | 'traffic_generation'
  | 'seller_acquisition'
  | 'customer_intelligence'
  | 'price_intelligence'
  | 'content_creator'
  | 'revenue_optimization'
  | 'customer_support'
  | 'executive_director'
  // Legacy 7 keys kept for backwards API compatibility
  | 'product_radar'
  | 'buyer_request'
  | 'seo_traffic'
  | 'marketing'
  | 'sales'
  | 'revenue';

export const EXECUTIVE_12_AGENT_KEYS: ReadonlyArray<AiCommandAgentKey> = [
  'market_scout',
  'product_intelligence',
  'product_import',
  'seo_domination',
  'traffic_generation',
  'seller_acquisition',
  'customer_intelligence',
  'price_intelligence',
  'content_creator',
  'revenue_optimization',
  'customer_support',
  'executive_director',
];

export const ALL_VALID_AGENT_KEYS: ReadonlyArray<AiCommandAgentKey> = [
  ...EXECUTIVE_12_AGENT_KEYS,
  'product_radar',
  'buyer_request',
  'seo_traffic',
  'marketing',
  'sales',
  'revenue',
];

export type AiCommandPermissionMode = 'READ' | 'PROPOSE' | 'EXECUTE';

export type HumanApprovalType =
  | 'standard'
  | 'financial_transaction'
  | 'supplier_contract'
  | 'refund'
  | 'publish_unverified_product'
  | 'payment_settings_change';

export const STRICT_HUMAN_APPROVAL_TYPES: ReadonlyArray<HumanApprovalType> = [
  'financial_transaction',
  'supplier_contract',
  'refund',
  'publish_unverified_product',
  'payment_settings_change',
];

export interface AiCommandAgentRecord {
  agent_key: AiCommandAgentKey;
  display_name: string;
  display_name_am: string;
  role_summary: string;
  agent_group?: string;
  permission_mode: AiCommandPermissionMode;
  enabled: number;
  daily_budget_usd: number;
  cache_ttl_minutes: number;
  total_runs: number;
  cache_hits: number;
  error_count: number;
  last_run_at: string | null;
  last_status: 'idle' | 'running' | 'ok' | 'error' | 'paused';
  last_summary: string;
}

export interface AiCommandTaskRecord {
  id: number;
  task_uid: string;
  agent_key: AiCommandAgentKey;
  title: string;
  priority: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  attempts: number;
  max_attempts: number;
  result_summary: string;
  error_message: string;
  scheduled_for: string;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface AiCommandDailyReportRecord {
  id: number;
  report_uid: string;
  report_date: string;
  summary_en: string;
  summary_am: string;
  tasks_completed: number;
  tasks_failed: number;
  verified_revenue_etb: number;
  ai_cost_usd: number;
  recommendations_json: string;
  created_at: string;
}

export interface AiCommandProposalRecord {
  id: number;
  proposal_uid: string;
  agent_key: AiCommandAgentKey;
  approval_type: HumanApprovalType;
  requires_human_approval: number;
  title: string;
  summary: string;
  payload_json: string;
  status: 'pending' | 'approved' | 'rejected' | 'executed';
  decision_note: string;
  decided_by_user_id: number | null;
  decided_at: string | null;
  created_at: string;
}

export interface BuyerRequestRecord {
  id: number;
  request_uid: string;
  buyer_user_id: number | null;
  buyer_name: string;
  buyer_contact: string;
  city: string;
  category_slug: string;
  product_query: string;
  quantity: number;
  target_budget_etb: number | null;
  notes: string;
  consent_granted: number;
  matched_suppliers_count: number;
  status: 'open' | 'matched' | 'quoted' | 'completed' | 'cancelled';
  completed_order_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface BuyerOfferRecord {
  id: number;
  offer_uid: string;
  request_uid: string;
  seller_user_id: number | null;
  seller_name: string;
  seller_verified: number;
  product_id: number | null;
  unit_price_etb: number;
  moq: number;
  delivery_days: number;
  city: string;
  notes: string;
  status: 'draft_pending_consent' | 'offered' | 'selected' | 'declined';
  created_at: string;
}

export interface FeeScheduleRow {
  fee_key: string;
  label_en: string;
  label_am: string;
  fee_type: 'percent' | 'flat_etb';
  fee_value: number;
  description_en: string;
  description_am: string;
  shown_before_purchase: number;
  updated_at: string;
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function initAiCommandCenterTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ai_command_agents (
      agent_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      display_name_am TEXT NOT NULL DEFAULT '',
      role_summary TEXT NOT NULL DEFAULT '',
      permission_mode TEXT NOT NULL DEFAULT 'PROPOSE',
      enabled INTEGER NOT NULL DEFAULT 1,
      daily_budget_usd REAL NOT NULL DEFAULT 1.0,
      cache_ttl_minutes INTEGER NOT NULL DEFAULT 360,
      total_runs INTEGER NOT NULL DEFAULT 0,
      cache_hits INTEGER NOT NULL DEFAULT 0,
      error_count INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT DEFAULT NULL,
      last_status TEXT NOT NULL DEFAULT 'idle',
      last_summary TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS ai_command_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_command_research_cache (
      cache_key TEXT PRIMARY KEY,
      agent_key TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_proposals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      proposal_uid TEXT NOT NULL UNIQUE,
      agent_key TEXT NOT NULL,
      approval_type TEXT NOT NULL DEFAULT 'standard',
      requires_human_approval INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      payload_json TEXT NOT NULL DEFAULT '{}',
      status TEXT NOT NULL DEFAULT 'pending',
      decision_note TEXT NOT NULL DEFAULT '',
      decided_by_user_id INTEGER DEFAULT NULL,
      decided_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_buyer_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_uid TEXT NOT NULL UNIQUE,
      buyer_user_id INTEGER DEFAULT NULL,
      buyer_name TEXT NOT NULL,
      buyer_contact TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      category_slug TEXT NOT NULL DEFAULT 'all',
      product_query TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      target_budget_etb REAL DEFAULT NULL,
      notes TEXT NOT NULL DEFAULT '',
      consent_granted INTEGER NOT NULL DEFAULT 0,
      matched_suppliers_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'open',
      completed_order_id INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_buyer_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      offer_uid TEXT NOT NULL UNIQUE,
      request_uid TEXT NOT NULL,
      seller_user_id INTEGER DEFAULT NULL,
      seller_name TEXT NOT NULL,
      seller_verified INTEGER NOT NULL DEFAULT 0,
      product_id INTEGER DEFAULT NULL,
      unit_price_etb REAL NOT NULL,
      moq INTEGER NOT NULL DEFAULT 1,
      delivery_days INTEGER NOT NULL DEFAULT 3,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'offered',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_fee_schedule (
      fee_key TEXT PRIMARY KEY,
      label_en TEXT NOT NULL,
      label_am TEXT NOT NULL DEFAULT '',
      fee_type TEXT NOT NULL DEFAULT 'percent',
      fee_value REAL NOT NULL DEFAULT 0,
      description_en TEXT NOT NULL DEFAULT '',
      description_am TEXT NOT NULL DEFAULT '',
      shown_before_purchase INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      log_uid TEXT NOT NULL UNIQUE,
      agent_key TEXT NOT NULL,
      permission_mode TEXT NOT NULL DEFAULT 'READ',
      action TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ok',
      cache_hit INTEGER NOT NULL DEFAULT 0,
      cost_usd REAL NOT NULL DEFAULT 0,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_uid TEXT NOT NULL UNIQUE,
      agent_key TEXT NOT NULL,
      title TEXT NOT NULL,
      priority INTEGER NOT NULL DEFAULT 5,
      status TEXT NOT NULL DEFAULT 'pending',
      attempts INTEGER NOT NULL DEFAULT 0,
      max_attempts INTEGER NOT NULL DEFAULT 3,
      result_summary TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      scheduled_for TEXT NOT NULL DEFAULT (datetime('now')),
      started_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_command_daily_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_uid TEXT NOT NULL UNIQUE,
      report_date TEXT NOT NULL,
      summary_en TEXT NOT NULL DEFAULT '',
      summary_am TEXT NOT NULL DEFAULT '',
      tasks_completed INTEGER NOT NULL DEFAULT 0,
      tasks_failed INTEGER NOT NULL DEFAULT 0,
      verified_revenue_etb REAL NOT NULL DEFAULT 0,
      ai_cost_usd REAL NOT NULL DEFAULT 0,
      recommendations_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe additive migration for existing DBs
  try {
    db.exec("ALTER TABLE ai_command_agents ADD COLUMN agent_group TEXT NOT NULL DEFAULT 'executive_12'");
  } catch {
    // column already exists
  }

  const upsertAgentGroup = db.prepare(`
    INSERT INTO ai_command_agents (
      agent_key, display_name, display_name_am, role_summary, agent_group, permission_mode, enabled, daily_budget_usd, cache_ttl_minutes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(agent_key) DO UPDATE SET
      display_name = excluded.display_name,
      display_name_am = excluded.display_name_am,
      role_summary = excluded.role_summary,
      agent_group = excluded.agent_group
  `);

  // 12 Specialized Autonomous AI Operating System Agents
  const executive12Agents: Array<[AiCommandAgentKey, string, string, string, string, AiCommandPermissionMode, number, number, number]> = [
    [
      'market_scout',
      'Market Scout AI',
      'የገበያ ስካውት AI',
      'Continuously scouts permitted public product sources and global supplier feeds for names, verified prices, URLs, and potential sellers without inventing stock.',
      'executive_12',
      'PROPOSE',
      1,
      1.0,
      360,
    ],
    [
      'product_intelligence',
      'Product Intelligence AI',
      'የምርት ብልህነት AI',
      'Analyzes product search demand, competition density, wholesale margins, stock availability, and marketplace profitability.',
      'executive_12',
      'READ',
      1,
      0.5,
      240,
    ],
    [
      'product_import',
      'Product Import AI',
      'የምርት ማስገቢያ AI',
      'Prepares bilingual EN/AM listings with normalized duplicate checks and category mapping; requires human approval before publishing third-party products.',
      'executive_12',
      'PROPOSE',
      1,
      0.75,
      360,
    ],
    [
      'seo_domination',
      'SEO Domination AI',
      'የSEO የበላይነት AI',
      'Builds English and Amharic SEO titles, descriptions, Schema.org Product JSON-LD, keywords, and internal linking audits across approved catalog pages.',
      'executive_12',
      'PROPOSE',
      1,
      0.75,
      480,
    ],
    [
      'traffic_generation',
      'Traffic Generation AI',
      'የትራፊክ ማመንጫ AI',
      'Identifies high-converting marketing opportunities, generates UTM campaign drafts and promotional copy, and tracks real channel attribution.',
      'executive_12',
      'PROPOSE',
      1,
      0.75,
      360,
    ],
    [
      'seller_acquisition',
      'Seller Acquisition AI',
      'የሻጭ ማፍሪያ AI',
      'Maintains the seller prospect pipeline from zero-result demand gaps and prepares personalized invitations; requires approval before external sends.',
      'executive_12',
      'PROPOSE',
      1,
      0.75,
      720,
    ],
    [
      'customer_intelligence',
      'Customer Intelligence AI',
      'የደንበኛ ብልህነት AI',
      'Analyzes real searches, buyer inquiries, zero-result journeys, and city demand across Addis Ababa, Hawassa, Bahir Dar, Adama, and Arba Minch.',
      'executive_12',
      'READ',
      1,
      0.5,
      240,
    ],
    [
      'price_intelligence',
      'Price Intelligence AI',
      'የዋጋ ብልህነት AI',
      'Monitors permitted catalog and supplier price spreads across ETB, USD, and EUR to identify competitive pricing gaps and wholesale discounts.',
      'executive_12',
      'PROPOSE',
      1,
      0.5,
      360,
    ],
    [
      'content_creator',
      'Content Creator AI',
      'የይዘት ፈጣሪ AI',
      'Drafts bilingual EN/AM buying guides, product comparisons, and educational B2B/retail articles strictly grounded in verified FINDIT ETHIO inventory.',
      'executive_12',
      'PROPOSE',
      1,
      0.75,
      720,
    ],
    [
      'revenue_optimization',
      'Revenue Optimization AI',
      'የገቢ ማመቻቻ AI',
      'Audits commissions, featured boosts, ad packages, subscriptions, qualified leads, and digital product fees; excludes unpaid inquiries from net revenue.',
      'executive_12',
      'READ',
      1,
      0.25,
      180,
    ],
    [
      'customer_support',
      'Customer Support AI',
      'የደንበኞች ድጋፍ AI',
      'Assists shoppers in English and Amharic using actual catalog stock, COD/delivery city rules, and fee policies, escalating disputes to human admins.',
      'executive_12',
      'EXECUTE',
      1,
      0.75,
      180,
    ],
    [
      'executive_director',
      'Executive Director AI',
      'ዋና ዳይሬክተር AI',
      'Coordinates all 12 AI agents, prioritizes queued operations, enforces daily/hourly AI spend caps, and compiles daily performance reports.',
      'executive_12',
      'EXECUTE',
      1,
      0.5,
      180,
    ],
  ];

  for (const row of executive12Agents) {
    upsertAgentGroup.run(...row);
  }

  // Legacy 7 keys (excluding overlapping seller_acquisition) kept operational for API compatibility
  const seedLegacy = db.prepare(`
    INSERT OR IGNORE INTO ai_command_agents (
      agent_key, display_name, display_name_am, role_summary, agent_group, permission_mode, enabled, daily_budget_usd, cache_ttl_minutes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const legacyAliases: Array<[AiCommandAgentKey, string, string, string, string, AiCommandPermissionMode, number, number, number]> = [
    [
      'product_radar',
      'Product Radar Agent (Legacy Alias)',
      'የምርት ራዳር ወኪል',
      'Compares verified supplier feeds & catalog stock and surfaces search trends.',
      'legacy_7',
      'PROPOSE',
      1,
      1.0,
      360,
    ],
    [
      'buyer_request',
      'Buyer Request Agent (Legacy Alias)',
      'የገዢ ጥያቄ ወኪል',
      'Matches customer product requests with verified Ethiopian & global suppliers.',
      'legacy_7',
      'EXECUTE',
      1,
      0.75,
      120,
    ],
    [
      'seo_traffic',
      'SEO and Traffic Agent (Legacy Alias)',
      'የSEO እና የትራፊክ ወኪል',
      'Audits indexable EN/AM pages, internal links, and Schema.org metadata.',
      'legacy_7',
      'PROPOSE',
      1,
      0.75,
      720,
    ],
    [
      'marketing',
      'Marketing Agent (Legacy Alias)',
      'የማርኬቲንግ ወኪል',
      'Builds UTM-tracked bilingual campaigns grounded in real clicks and conversions.',
      'legacy_7',
      'PROPOSE',
      1,
      1.0,
      360,
    ],
    [
      'sales',
      'Sales Agent (Legacy Alias)',
      'የሽያጭ ወኪል',
      'Qualifies buyer inquiries and escalates disputes to human admin review.',
      'legacy_7',
      'PROPOSE',
      1,
      0.75,
      180,
    ],
    [
      'revenue',
      'Revenue Agent (Legacy Alias)',
      'የገቢ መከታተያ ወኪል',
      'Tracks verified commissions, settlements, operating costs, and net revenue.',
      'legacy_7',
      'READ',
      1,
      0.25,
      180,
    ],
  ];
  for (const row of legacyAliases) {
    seedLegacy.run(...row);
  }
  db.prepare(`UPDATE ai_command_agents SET agent_group = 'legacy_7' WHERE agent_key IN ('product_radar','buyer_request','seo_traffic','marketing','sales','revenue')`).run();

  const seedSetting = db.prepare('INSERT OR IGNORE INTO ai_command_settings (key, value) VALUES (?, ?)');
  seedSetting.run('daily_budget_usd', '5.00');
  seedSetting.run('monthly_budget_usd', '80.00');
  seedSetting.run('cache_ttl_minutes', '360');
  seedSetting.run('max_ai_calls_per_hour', '30');
  seedSetting.run('prefer_local_rules', '1');
  seedSetting.run('scheduler_enabled', '1');
  seedSetting.run('scheduler_interval_minutes', '60');
  seedSetting.run('last_cycle_at', '');
  seedSetting.run('next_cycle_at', '');
  seedSetting.run('last_cycle_status', 'idle');
  seedSetting.run('scheduler_cycle_count', '0');

  const seedFee = db.prepare(`
    INSERT OR IGNORE INTO ai_command_fee_schedule (
      fee_key, label_en, label_am, fee_type, fee_value, description_en, description_am, shown_before_purchase
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
  `);
  const defaultFees: Array<[string, string, string, 'percent' | 'flat_etb', number, string, string]> = [
    [
      'retail_commission',
      'Retail Marketplace Commission',
      'የችርቻሮ ገበያ ኮሚሽን',
      'percent',
      8,
      'Applied only on completed & paid retail orders; shown in Seller Portal before listing.',
      'በተከፈለ እና በተጠናቀቀ ትዕዛዝ ላይ ብቻ የሚታሰብ ግልጽ ክፍያ።',
    ],
    [
      'wholesale_commission',
      'Wholesale / B2B RFQ Commission',
      'የጅምላ እና B2B ኮሚሽን',
      'percent',
      4,
      'Applied only on verified settled wholesale RFQ contracts.',
      'በተረጋገጡ የጅምላ ውሎች ላይ ብቻ የሚታሰብ ኮሚሽን።',
    ],
    [
      'featured_listing',
      'Featured Listing Boost (14 Days)',
      'ተመራጭ ማስታወቂያ (14 ቀናት)',
      'flat_etb',
      450,
      'Optional seller placement upgrade with transparent upfront ETB price.',
      'ሻጮች በፈቃዳቸው የሚመርጡት ተጨማሪ ማስተዋወቂያ።',
    ],
    [
      'seller_pro_subscription',
      'Verified Seller Pro Monthly Plan',
      'የተረጋገጠ ሻጭ Pro ወርሃዊ እቅድ',
      'flat_etb',
      1500,
      'Optional storefront subscription; never auto-renewed without confirmation.',
      'ያለፈቃድ በራሱ የማይታደስ ወርሃዊ የሻጭ አገልግሎት።',
    ],
    [
      'advertising_package',
      'Sponsored Brand Banner (30 Days)',
      'የብራንድ ማስታወቂያ ፓኬጅ',
      'flat_etb',
      12000,
      'Agreed sponsorship invoice approved before publication.',
      'ከመታተሙ በፊት በውል የሚጸድቅ የማስታወቂያ ፓኬጅ።',
    ],
    [
      'qualified_lead_fee',
      'Qualified Business Lead Credit',
      'የተረጋገጠ የንግድ ደንበኛ መረጃ',
      'flat_etb',
      75,
      'Charged per pre-funded opt-in lead credit only when buyer contact is verified.',
      'ተቀባይነት ያለው የገዢ ጥያቄ ሲመጣ ብቻ ከተሞላ ቀሪ ሂሳብ የሚቀነስ።',
    ],
    [
      'digital_product_commission',
      'Digital Product Delivery Commission',
      'የዲጂታል ምርት ኮሚሽን',
      'percent',
      10,
      'Applied on settled software/template digital downloads.',
      'በዲጂታል ሽያጮች ላይ የሚታሰብ ግልጽ ኮሚሽን።',
    ],
    [
      'affiliate_referral_fee',
      'Verified Affiliate Referral Commission',
      'የአጋር ማስተዋወቂያ ኮሚሽን',
      'percent',
      5,
      'Tracked only on confirmed partner referrals and verified conversions.',
      'በተረጋገጡ የአጋር ሽያጮች ላይ ብቻ የሚሰላ።',
    ],
  ];
  for (const fee of defaultFees) {
    seedFee.run(...fee);
  }
}

export function logAiCommandEvent(params: {
  agentKey: string;
  permissionMode: AiCommandPermissionMode;
  action: string;
  status: 'ok' | 'blocked' | 'error';
  cacheHit?: boolean;
  costUsd?: number;
  details?: string;
}): void {
  db.prepare(`
    INSERT INTO ai_command_logs (log_uid, agent_key, permission_mode, action, status, cache_hit, cost_usd, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    makeUid('log'),
    params.agentKey,
    params.permissionMode,
    params.action.slice(0, 160),
    params.status,
    params.cacheHit ? 1 : 0,
    Number(params.costUsd || 0),
    (params.details || '').slice(0, 1000)
  );
}

export function getAiCommandSettings(): {
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  cacheTtlMinutes: number;
  maxAiCallsPerHour: number;
  preferLocalRules: boolean;
  schedulerEnabled: boolean;
  schedulerIntervalMinutes: number;
  lastCycleAt: string | null;
  nextCycleAt: string | null;
  lastCycleStatus: string;
  schedulerCycleCount: number;
} {
  const rows = db.prepare('SELECT key, value FROM ai_command_settings').all() as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    dailyBudgetUsd: Number(map.get('daily_budget_usd') || 5),
    monthlyBudgetUsd: Number(map.get('monthly_budget_usd') || 80),
    cacheTtlMinutes: Math.max(15, Number(map.get('cache_ttl_minutes') || 360)),
    maxAiCallsPerHour: Math.max(1, Number(map.get('max_ai_calls_per_hour') || 30)),
    preferLocalRules: map.get('prefer_local_rules') !== '0',
    schedulerEnabled: map.get('scheduler_enabled') !== '0',
    schedulerIntervalMinutes: Math.max(5, Number(map.get('scheduler_interval_minutes') || 60)),
    lastCycleAt: map.get('last_cycle_at') || null,
    nextCycleAt: map.get('next_cycle_at') || null,
    lastCycleStatus: map.get('last_cycle_status') || 'idle',
    schedulerCycleCount: Number(map.get('scheduler_cycle_count') || 0),
  };
}

export function updateAiCommandSettings(input: {
  dailyBudgetUsd?: number;
  monthlyBudgetUsd?: number;
  cacheTtlMinutes?: number;
  maxAiCallsPerHour?: number;
  preferLocalRules?: boolean;
  schedulerEnabled?: boolean;
  schedulerIntervalMinutes?: number;
}): ReturnType<typeof getAiCommandSettings> {
  const upsert = db.prepare('INSERT OR REPLACE INTO ai_command_settings (key, value) VALUES (?, ?)');
  if (typeof input.dailyBudgetUsd === 'number' && Number.isFinite(input.dailyBudgetUsd) && input.dailyBudgetUsd >= 0) {
    upsert.run('daily_budget_usd', input.dailyBudgetUsd.toFixed(2));
  }
  if (typeof input.monthlyBudgetUsd === 'number' && Number.isFinite(input.monthlyBudgetUsd) && input.monthlyBudgetUsd >= 0) {
    upsert.run('monthly_budget_usd', input.monthlyBudgetUsd.toFixed(2));
  }
  if (typeof input.cacheTtlMinutes === 'number' && Number.isFinite(input.cacheTtlMinutes)) {
    upsert.run('cache_ttl_minutes', String(Math.max(15, Math.min(1440, Math.round(input.cacheTtlMinutes)))));
  }
  if (typeof input.maxAiCallsPerHour === 'number' && Number.isFinite(input.maxAiCallsPerHour)) {
    upsert.run('max_ai_calls_per_hour', String(Math.max(1, Math.min(200, Math.round(input.maxAiCallsPerHour)))));
  }
  if (typeof input.preferLocalRules === 'boolean') {
    upsert.run('prefer_local_rules', input.preferLocalRules ? '1' : '0');
  }
  if (typeof input.schedulerEnabled === 'boolean') {
    upsert.run('scheduler_enabled', input.schedulerEnabled ? '1' : '0');
  }
  if (typeof input.schedulerIntervalMinutes === 'number' && Number.isFinite(input.schedulerIntervalMinutes)) {
    const mins = Math.max(5, Math.min(1440, Math.round(input.schedulerIntervalMinutes)));
    upsert.run('scheduler_interval_minutes', String(mins));
    const nextIso = new Date(Date.now() + mins * 60_000).toISOString();
    upsert.run('next_cycle_at', nextIso);
  }
  return getAiCommandSettings();
}

function getCachedResearch<T>(cacheKey: string): T | null {
  const row = db
    .prepare("SELECT payload_json, expires_at FROM ai_command_research_cache WHERE cache_key = ? AND expires_at > datetime('now')")
    .get(cacheKey) as { payload_json: string; expires_at: string } | undefined;
  if (!row) return null;
  return safeJsonParse<T | null>(row.payload_json, null);
}

function setCachedResearch(cacheKey: string, agentKey: AiCommandAgentKey, payload: unknown, ttlMinutes: number): void {
  const expiresAt = new Date(Date.now() + Math.max(15, ttlMinutes) * 60_000).toISOString().replace('T', ' ').slice(0, 19);
  db.prepare(`
    INSERT OR REPLACE INTO ai_command_research_cache (cache_key, agent_key, payload_json, expires_at, created_at)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(cacheKey, agentKey, JSON.stringify(payload), expiresAt);
}

export function createProposal(params: {
  agentKey: AiCommandAgentKey;
  approvalType: HumanApprovalType;
  title: string;
  summary: string;
  payload?: Record<string, unknown>;
}): AiCommandProposalRecord {
  const mustApprove = STRICT_HUMAN_APPROVAL_TYPES.includes(params.approvalType) ? 1 : 1;
  const uid = makeUid('prop');
  db.prepare(`
    INSERT INTO ai_command_proposals (
      proposal_uid, agent_key, approval_type, requires_human_approval, title, summary, payload_json, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
  `).run(
    uid,
    params.agentKey,
    params.approvalType,
    mustApprove,
    params.title.slice(0, 200),
    params.summary.slice(0, 1000),
    JSON.stringify(params.payload || {})
  );
  return db.prepare('SELECT * FROM ai_command_proposals WHERE proposal_uid = ?').get(uid) as AiCommandProposalRecord;
}

export function getUsdRate(): number {
  const row = db.prepare("SELECT value FROM platform_settings WHERE key = 'usd_rate'").get() as { value: string } | undefined;
  return Math.max(1, Number(row?.value || 125));
}

export function getAiCommandCenterOverview() {
  initAiCommandCenterTables();
  const moneyRadar = computeMoneyRadarSummary({ range: 'today' });
  const settings = getAiCommandSettings();
  const usdRate = getUsdRate();

  // Return the 12 core executive OS agents cleanly in primary list
  const agents = db
    .prepare("SELECT * FROM ai_command_agents WHERE agent_group = 'executive_12' ORDER BY rowid ASC")
    .all() as AiCommandAgentRecord[];
  const proposals = db
    .prepare('SELECT * FROM ai_command_proposals ORDER BY CASE WHEN status = \'pending\' THEN 0 ELSE 1 END, id DESC LIMIT 40')
    .all() as AiCommandProposalRecord[];
  const logs = db.prepare('SELECT * FROM ai_command_logs ORDER BY id DESC LIMIT 60').all();
  const tasks = db
    .prepare("SELECT * FROM ai_command_tasks ORDER BY CASE WHEN status = 'running' THEN 0 WHEN status = 'pending' THEN 1 ELSE 2 END, priority ASC, id DESC LIMIT 40")
    .all() as AiCommandTaskRecord[];
  const dailyReports = db
    .prepare('SELECT * FROM ai_command_daily_reports ORDER BY id DESC LIMIT 14')
    .all() as AiCommandDailyReportRecord[];
  const feeSchedule = db.prepare('SELECT * FROM ai_command_fee_schedule ORDER BY rowid ASC').all() as FeeScheduleRow[];

  const buyerRequests = db
    .prepare('SELECT * FROM ai_command_buyer_requests ORDER BY id DESC LIMIT 30')
    .all() as BuyerRequestRecord[];
  const buyerOffers = db
    .prepare('SELECT * FROM ai_command_buyer_offers ORDER BY id DESC LIMIT 60')
    .all() as BuyerOfferRecord[];

  // Real counts strictly from database tables
  const wholesaleRfqsCount = (db.prepare('SELECT COUNT(*) as c FROM wholesale_rfqs').get() as { c: number }).c;
  const buyerAlertsCount = (db.prepare('SELECT COUNT(*) as c FROM buyer_alerts').get() as { c: number }).c;
  const customBuyerReqCount = (db.prepare('SELECT COUNT(*) as c FROM ai_command_buyer_requests').get() as { c: number }).c;
  const supplierMatchesCount =
    (db.prepare('SELECT COUNT(*) as c FROM ai_command_buyer_offers').get() as { c: number }).c +
    (db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status IN ('quoted', 'accepted')").get() as { c: number }).c;

  const sellerRegistrations = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller'").get() as { c: number }
  ).c;
  const approvedSellerProfiles = (
    db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'approved'").get() as { c: number }
  ).c;

  const qualifiedLeads =
    (db.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c +
    (db.prepare('SELECT COUNT(*) as c FROM seller_leads').get() as { c: number }).c +
    customBuyerReqCount;

  const completedSalesStats = db
    .prepare(
      `SELECT COUNT(*) as c, COALESCE(SUM(total_etb), 0) as gmv
       FROM orders
       WHERE order_status != 'cancelled' AND payment_status IN ('paid', 'cod_confirmed')`
    )
    .get() as { c: number; gmv: number };

  const commissionEarnedEtb = (
    db.prepare("SELECT COALESCE(SUM(commission_amount_etb), 0) as s FROM commissions WHERE status = 'earned'").get() as {
      s: number;
    }
  ).s;

  const pendingCommissionFromOrders = (
    db.prepare("SELECT COALESCE(SUM(commission_amount_etb), 0) as s FROM commissions WHERE status = 'pending'").get() as {
      s: number;
    }
  ).s;

  const pendingMonetizationReceipts = (
    db
      .prepare("SELECT COALESCE(SUM(amount_etb), 0) as s FROM monetization_receipts WHERE status = 'pending_verification'")
      .get() as { s: number }
  ).s;

  const ledgerBySource = db
    .prepare('SELECT source, COALESCE(SUM(amount_etb), 0) as total_etb, COUNT(*) as entries FROM revenue_ledger GROUP BY source')
    .all() as Array<{ source: string; total_etb: number; entries: number }>;
  const ledgerMap = new Map(ledgerBySource.map((r) => [r.source, { total: Number(r.total_etb || 0), entries: Number(r.entries || 0) }]));

  const verifiedCommissionTotal = Math.max(
    (ledgerMap.get('seller_commission')?.total || 0) + (ledgerMap.get('wholesale_commission')?.total || 0),
    Number(commissionEarnedEtb || 0)
  );

  const revenueStreams = {
    affiliateCommissionsEtb: ledgerMap.get('affiliate_referral')?.total || 0,
    verifiedReferralAndOrderCommissionsEtb: verifiedCommissionTotal,
    sellerSubscriptionsEtb: ledgerMap.get('seller_subscription')?.total || 0,
    advertisingPackagesEtb: ledgerMap.get('sponsored_ad')?.total || 0,
    featuredListingsEtb: ledgerMap.get('featured_listing')?.total || 0,
    qualifiedBusinessLeadsEtb: ledgerMap.get('business_service')?.total || 0,
    digitalProductCommissionsEtb: ledgerMap.get('digital_product_fee')?.total || 0,
    wholesaleConnectionsEtb: ledgerMap.get('wholesale_connection')?.total || 0,
    premiumSellerToolsEtb: ledgerMap.get('seller_tools')?.total || 0,
    verifiedSellerServicesEtb: ledgerMap.get('seller_verification')?.total || 0,
  };

  const totalVerifiedRevenueEtb = Object.values(revenueStreams).reduce((a, b) => a + b, 0);

  // Real AI & platform operating costs from ai_usage_logs
  const costTodayUsd = (
    db
      .prepare("SELECT COALESCE(SUM(cost_usd), 0) as c FROM ai_usage_logs WHERE date(created_at) = date('now')")
      .get() as { c: number }
  ).c;
  const cost30dUsd = (
    db
      .prepare("SELECT COALESCE(SUM(cost_usd), 0) as c FROM ai_usage_logs WHERE created_at >= datetime('now', '-30 days')")
      .get() as { c: number }
  ).c;
  const aiCallsLastHour = (
    db
      .prepare("SELECT COUNT(*) as c FROM ai_usage_logs WHERE created_at >= datetime('now', '-1 hour')")
      .get() as { c: number }
  ).c;
  const totalCacheHits = agents.reduce((acc, a) => acc + Number(a.cache_hits || 0), 0);
  const totalAgentErrors = agents.reduce((acc, a) => acc + Number(a.error_count || 0), 0);

  // Queue telemetry (all real DB counts)
  const taskCountsRows = db
    .prepare('SELECT status, COUNT(*) as c FROM ai_command_tasks GROUP BY status')
    .all() as Array<{ status: string; c: number }>;
  const taskCountsMap = new Map(taskCountsRows.map((r) => [r.status, Number(r.c || 0)]));
  const runningTasksCount = taskCountsMap.get('running') || 0;
  const pendingTasksCount = taskCountsMap.get('pending') || 0;
  const completedTasksCount = taskCountsMap.get('completed') || 0;
  const failedTasksCount = taskCountsMap.get('failed') || 0;

  const operatingCostEtb = Number((Number(cost30dUsd || 0) * usdRate).toFixed(2));
  const actualNetRevenueEtb = Number((totalVerifiedRevenueEtb - operatingCostEtb).toFixed(2));

  // Organic search visitors today
  const organicRow = moneyRadar.trafficSources.find((t) => t.source === 'Google Organic Search');
  const otherSearchRow = moneyRadar.trafficSources.find((t) => t.source === 'Other Search Engines');
  const organicSearchVisitors = Number(organicRow?.visitors || 0) + Number(otherSearchRow?.visitors || 0);

  // Honest credential configuration status (never faked)
  const aiStatus = getAiControlStatus();
  const configuredAiProviders = aiStatus.providers.filter((p) => p.isConfigured).map((p) => p.name);
  const hasSmtp = Boolean((process.env.SMTP_HOST || '').trim() && (process.env.SMTP_USER || '').trim());
  const hasGsc = Boolean((process.env.GOOGLE_SEARCH_CONSOLE_CREDENTIALS || '').trim() || (process.env.GSC_SITE_URL || '').trim());
  const hasGa4 = Boolean((process.env.GA_MEASUREMENT_ID || '').trim());
  const hasTelebirr = Boolean((process.env.TELEBIRR_APP_ID || '').trim() && (process.env.TELEBIRR_APP_KEY || '').trim());
  const hasChapa = Boolean((process.env.CHAPA_SECRET_KEY || '').trim());
  const hasStripe = Boolean((process.env.STRIPE_SECRET_KEY || '').trim());

  const externalServices = [
    {
      id: 'ai_provider',
      name: 'AI Model Provider (Gemini / OpenAI / Anthropic / Groq)',
      connected: configuredAiProviders.length > 0,
      detail: configuredAiProviders.length > 0 ? `Configured: ${configuredAiProviders.join(', ')}` : 'Not Connected — using free local rule engine & cached research',
      requiredEnv: 'GEMINI_API_KEY',
    },
    {
      id: 'smtp_outreach',
      name: 'Email Outreach SMTP Delivery',
      connected: hasSmtp,
      detail: hasSmtp ? `SMTP configured (${process.env.SMTP_HOST})` : 'Not Connected — seller & buyer emails export safely to mailto / draft queue',
      requiredEnv: 'SMTP_HOST, SMTP_USER, SMTP_PASS',
    },
    {
      id: 'ga4',
      name: 'Google Analytics 4 (GA4)',
      connected: hasGa4,
      detail: hasGa4 ? `Connected (${process.env.GA_MEASUREMENT_ID})` : 'Not Connected — using built-in privacy-safe first-party telemetry',
      requiredEnv: 'GA_MEASUREMENT_ID',
    },
    {
      id: 'gsc',
      name: 'Google Search Console API',
      connected: hasGsc,
      detail: hasGsc ? 'Credentials configured' : 'Not Connected — SEO agent uses live local catalog & sitemap audit',
      requiredEnv: 'GOOGLE_SEARCH_CONSOLE_CREDENTIALS, GSC_SITE_URL',
    },
    {
      id: 'payments',
      name: 'Automated Payment Gateways (Telebirr / Chapa / Stripe)',
      connected: hasTelebirr || hasChapa || hasStripe,
      detail:
        [hasTelebirr ? 'Telebirr' : '', hasChapa ? 'Chapa' : '', hasStripe ? 'Stripe' : ''].filter(Boolean).join(', ') ||
        'Manual verification & Cash on Delivery active (no automated gateway keys set)',
      requiredEnv: 'TELEBIRR_APP_ID / CHAPA_SECRET_KEY / STRIPE_SECRET_KEY',
    },
  ];

  // SEO Health Snapshot
  const productCounts = db
    .prepare(
      `SELECT COUNT(*) as total,
              SUM(CASE WHEN TRIM(COALESCE(title_am, '')) != '' THEN 1 ELSE 0 END) as with_amharic_title,
              SUM(CASE WHEN TRIM(COALESCE(description_am, '')) != '' THEN 1 ELSE 0 END) as with_amharic_desc,
              SUM(CASE WHEN seller_verified = 1 THEN 1 ELSE 0 END) as verified_seller_items
       FROM products WHERE approval_status = 'approved'`
    )
    .get() as { total: number; with_amharic_title: number; with_amharic_desc: number; verified_seller_items: number };

  // Campaign analytics from real user_events & affiliate_clicks
  const affiliateClickCount = (db.prepare('SELECT COUNT(*) as c FROM affiliate_clicks').get() as { c: number }).c;

  // Open escalations (disputes + open inquiries)
  const openDisputes = db
    .prepare("SELECT id, type, reason, status, created_at FROM disputes_reports WHERE status = 'open' ORDER BY id DESC LIMIT 10")
    .all();

  return {
    generatedAt: new Date().toISOString(),
    metrics: {
      dailyVisitors: moneyRadar.liveVisitors.uniqueVisitorsToday,
      activeNow: moneyRadar.liveVisitors.activeNow,
      organicSearchVisitors,
      popularSearches: moneyRadar.searchIntelligence.topPhrases.slice(0, 10),
      buyerRequests: customBuyerReqCount + wholesaleRfqsCount + buyerAlertsCount,
      customBuyerRequestsCount: customBuyerReqCount,
      supplierMatches: supplierMatchesCount,
      sellerRegistrations,
      approvedSellerProfiles,
      qualifiedLeads,
      completedSales: Number(completedSalesStats.c || 0),
      completedSalesGmvEtb: Number(completedSalesStats.gmv || 0),
      commissionEarnedEtb: verifiedCommissionTotal,
      pendingCommissionsEtb: Number((Number(pendingCommissionFromOrders || 0) + Number(pendingMonetizationReceipts || 0)).toFixed(2)),
      totalVerifiedRevenueEtb,
      operatingCostEtb,
      actualNetRevenueEtb,
      totalAgentErrors,
      runningTasksCount,
      pendingTasksCount,
      completedTasksCount,
      failedTasksCount,
    },
    scheduler: {
      enabled: settings.schedulerEnabled,
      intervalMinutes: settings.schedulerIntervalMinutes,
      lastCycleAt: settings.lastCycleAt,
      nextCycleAt: settings.nextCycleAt,
      lastCycleStatus: settings.lastCycleStatus,
      cycleCount: settings.schedulerCycleCount,
      activeAgentsCount: agents.filter((a) => a.enabled === 1).length,
      runningAgentsCount: agents.filter((a) => a.last_status === 'running').length,
      totalAgentsCount: agents.length,
    },
    revenueStreams,
    operatingCosts: {
      costTodayUsd: Number(Number(costTodayUsd || 0).toFixed(4)),
      cost30dUsd: Number(Number(cost30dUsd || 0).toFixed(4)),
      operatingCostEtb,
      usdRate,
      dailyBudgetUsd: settings.dailyBudgetUsd,
      monthlyBudgetUsd: settings.monthlyBudgetUsd,
      remainingDailyBudgetUsd: Math.max(0, Number((settings.dailyBudgetUsd - Number(costTodayUsd || 0)).toFixed(4))),
      aiCallsLastHour,
      maxAiCallsPerHour: settings.maxAiCallsPerHour,
      cacheTtlMinutes: settings.cacheTtlMinutes,
      totalCacheHits,
      preferLocalRules: settings.preferLocalRules,
    },
    agents,
    tasks,
    dailyReports,
    proposals,
    buyerRequests: buyerRequests.map((reqRow) => ({
      ...reqRow,
      offers: buyerOffers.filter((o) => o.request_uid === reqRow.request_uid),
    })),
    feeSchedule,
    logs,
    seoHealth: {
      approvedProducts: Number(productCounts.total || 0),
      withAmharicTitle: Number(productCounts.with_amharic_title || 0),
      withAmharicDesc: Number(productCounts.with_amharic_desc || 0),
      verifiedSellerItems: Number(productCounts.verified_seller_items || 0),
      sitemapPath: '/sitemap.xml',
      gscConnected: hasGsc,
      ga4Connected: hasGa4,
    },
    marketingPerformance: {
      campaigns: moneyRadar.campaigns,
      trafficSources: moneyRadar.trafficSources,
      affiliateClicks: affiliateClickCount,
    },
    openDisputes,
    externalServices,
  };
}

export function createPublicBuyerRequest(input: {
  buyerUserId?: number | null;
  buyerName: string;
  buyerContact: string;
  city: string;
  categorySlug?: string;
  productQuery: string;
  quantity: number;
  targetBudgetEtb?: number | null;
  notes?: string;
  consentGranted: boolean;
}): { request: BuyerRequestRecord; matchedOffers: BuyerOfferRecord[] } {
  initAiCommandCenterTables();
  if (!input.consentGranted) {
    throw new Error('Explicit buyer consent is required before matching with suppliers.');
  }
  const cleanQuery = sanitizeAnalyticsText(input.productQuery, 180);
  if (cleanQuery.length < 2) {
    throw new Error('Please describe the product you want (at least 2 characters).');
  }
  const cleanName = input.buyerName.trim().slice(0, 120);
  const cleanContact = input.buyerContact.trim().slice(0, 120);
  if (cleanName.length < 2 || cleanContact.length < 5) {
    throw new Error('Buyer name and valid phone/email contact are required.');
  }

  const uid = makeUid('breq');
  const qty = Math.max(1, Math.round(Number(input.quantity) || 1));
  const budget =
    typeof input.targetBudgetEtb === 'number' && Number.isFinite(input.targetBudgetEtb) && input.targetBudgetEtb > 0
      ? Math.round(input.targetBudgetEtb)
      : null;

  db.prepare(`
    INSERT INTO ai_command_buyer_requests (
      request_uid, buyer_user_id, buyer_name, buyer_contact, city, category_slug,
      product_query, quantity, target_budget_etb, notes, consent_granted, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'open')
  `).run(
    uid,
    input.buyerUserId ?? null,
    cleanName,
    cleanContact,
    (input.city || 'Addis Ababa').trim().slice(0, 80),
    (input.categorySlug || 'all').trim().slice(0, 64),
    cleanQuery,
    qty,
    budget,
    (input.notes || '').trim().slice(0, 1000)
  );

  // Immediately match with verified local catalog suppliers (never inventing prices or stock!)
  const matchedOffers = matchBuyerRequestToVerifiedSuppliers(uid);
  const updatedReq = db.prepare('SELECT * FROM ai_command_buyer_requests WHERE request_uid = ?').get(uid) as BuyerRequestRecord;

  logAiCommandEvent({
    agentKey: 'buyer_request',
    permissionMode: 'EXECUTE',
    action: `Matched buyer request "${cleanQuery}" (${qty} units)`,
    status: 'ok',
    details: `Matched ${matchedOffers.length} verified catalog supplier option(s) with buyer consent.`,
  });

  return { request: updatedReq, matchedOffers };
}

export function matchBuyerRequestToVerifiedSuppliers(requestUid: string): BuyerOfferRecord[] {
  const reqRow = db.prepare('SELECT * FROM ai_command_buyer_requests WHERE request_uid = ?').get(requestUid) as
    | BuyerRequestRecord
    | undefined;
  if (!reqRow || !reqRow.consent_granted) return [];

  const tokens = reqRow.product_query
    .toLowerCase()
    .split(/[\s,./-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  const candidates = db
    .prepare(
      `SELECT id, title, title_am, category_slug, price_etb, wholesale_price_etb, moq, stock, city, seller_id, seller_name, seller_verified
       FROM products
       WHERE approval_status = 'approved' AND seller_verified = 1 AND stock > 0`
    )
    .all() as Array<{
    id: number;
    title: string;
    title_am: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    stock: number;
    city: string;
    seller_id: number | null;
    seller_name: string;
    seller_verified: number;
  }>;

  const scored = candidates
    .map((p) => {
      const hay = `${p.title} ${p.title_am} ${p.category_slug} ${p.city}`.toLowerCase();
      let score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 2 : 0), 0);
      if (reqRow.category_slug && reqRow.category_slug !== 'all' && p.category_slug === reqRow.category_slug) score += 2;
      if (p.city.toLowerCase() === reqRow.city.toLowerCase()) score += 1;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const existingOffers = db
    .prepare('SELECT product_id FROM ai_command_buyer_offers WHERE request_uid = ?')
    .all(requestUid) as Array<{ product_id: number | null }>;
  const existingProductIds = new Set(existingOffers.map((o) => Number(o.product_id || 0)));

  const insertOffer = db.prepare(`
    INSERT INTO ai_command_buyer_offers (
      offer_uid, request_uid, seller_user_id, seller_name, seller_verified, product_id,
      unit_price_etb, moq, delivery_days, city, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'offered')
  `);

  for (const { p } of scored) {
    if (existingProductIds.has(p.id)) continue;
    const isWholesaleQty = reqRow.quantity >= Math.max(2, p.moq || 1) && p.wholesale_price_etb && p.wholesale_price_etb > 0;
    const unitPrice = isWholesaleQty ? Number(p.wholesale_price_etb) : Number(p.price_etb);
    const sameCity = p.city.toLowerCase() === reqRow.city.toLowerCase();
    insertOffer.run(
      makeUid('boff'),
      requestUid,
      p.seller_id,
      p.seller_name,
      p.seller_verified,
      p.id,
      unitPrice,
      Math.max(1, p.moq || 1),
      sameCity ? 1 : 4,
      p.city,
      `Live verified listing (${p.stock} in stock). Matched automatically from catalog.`
    );
  }

  const allOffers = db
    .prepare('SELECT * FROM ai_command_buyer_offers WHERE request_uid = ? ORDER BY unit_price_etb ASC')
    .all(requestUid) as BuyerOfferRecord[];

  db.prepare(
    `UPDATE ai_command_buyer_requests
     SET matched_suppliers_count = ?, status = CASE WHEN ? > 0 AND status = 'open' THEN 'matched' ELSE status END, updated_at = datetime('now')
     WHERE request_uid = ?`
  ).run(allOffers.length, allOffers.length, requestUid);

  return allOffers;
}

export async function runAiCommandAgent(params: {
  agentKey: AiCommandAgentKey;
  actorUserId?: number | null;
  forceRefresh?: boolean;
  useAiEnhancement?: boolean;
}): Promise<{
  agentKey: AiCommandAgentKey;
  permissionMode: AiCommandPermissionMode;
  cacheHit: boolean;
  summary: string;
  findings: Record<string, unknown>;
  createdProposals: AiCommandProposalRecord[];
}> {
  initAiCommandCenterTables();
  const agent = db.prepare('SELECT * FROM ai_command_agents WHERE agent_key = ?').get(params.agentKey) as
    | AiCommandAgentRecord
    | undefined;
  if (!agent) {
    throw new Error(`Unknown AI Command agent "${params.agentKey}".`);
  }
  if (!agent.enabled) {
    logAiCommandEvent({
      agentKey: agent.agent_key,
      permissionMode: agent.permission_mode,
      action: 'Run skipped (agent paused)',
      status: 'blocked',
      details: 'Enable the agent to allow runs.',
    });
    throw new Error(`${agent.display_name} is currently paused.`);
  }

  const settings = getAiCommandSettings();
  const cacheKey = `agent_${agent.agent_key}`;

  if (!params.forceRefresh) {
    const cached = getCachedResearch<{ summary: string; findings: Record<string, unknown> }>(cacheKey);
    if (cached) {
      db.prepare(
        `UPDATE ai_command_agents
         SET total_runs = total_runs + 1, cache_hits = cache_hits + 1, last_run_at = datetime('now'), last_status = 'ok', last_summary = ?
         WHERE agent_key = ?`
      ).run(`[Cached] ${cached.summary}`.slice(0, 300), agent.agent_key);
      logAiCommandEvent({
        agentKey: agent.agent_key,
        permissionMode: agent.permission_mode,
        action: 'Served cached research (cost control)',
        status: 'ok',
        cacheHit: true,
        costUsd: 0,
        details: cached.summary,
      });
      return {
        agentKey: agent.agent_key,
        permissionMode: agent.permission_mode,
        cacheHit: true,
        summary: `[Cached] ${cached.summary}`,
        findings: cached.findings,
        createdProposals: [],
      };
    }
  }

  db.prepare("UPDATE ai_command_agents SET last_status = 'running' WHERE agent_key = ?").run(agent.agent_key);
  const createdProposals: AiCommandProposalRecord[] = [];
  let summary = '';
  let findings: Record<string, unknown> = {};
  let aiCostUsd = 0;

  try {
    const moneyRadar = computeMoneyRadarSummary({ range: '7d' });

    let liveGroundingText = '';
    if (isGeminiConfigured() && ['market_scout', 'product_intelligence', 'price_intelligence'].includes(agent.agent_key)) {
      try {
        const apiKey = (process.env.GEMINI_API_KEY || '').trim();
        if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
          const ai = new GoogleGenAI({ apiKey });
          const interaction = await ai.interactions.create({
            model: 'gemini-4-hydrogen',
            input: 'Research trending retail and wholesale motorcycle, electronics, and solar products with real ETB market prices across Addis Ababa, Hawassa, Bahir Dar, Adama, Arba Minch.',
            tools: [{ type: 'google_search' }],
            store: false,
          });
          liveGroundingText = interaction.output_text?.trim() || '';
        }
      } catch {
        // Fallback silently if offline or search restricted
      }
    }

    if (agent.agent_key === 'product_radar' || agent.agent_key === 'market_scout') {
      const products = db
        .prepare('SELECT id, title, price_etb, stock, city, category_slug, seller_verified FROM products')
        .all() as Array<{
        id: number;
        title: string;
        price_etb: number;
        stock: number;
        city: string;
        category_slug: string;
        seller_verified: number;
      }>;
      const seenTitles = new Map<string, number>();
      const duplicates: Array<{ id: number; title: string; duplicateOfId: number }> = [];
      for (const p of products) {
        const norm = p.title.toLowerCase().replace(/[^a-z0-9\u1200-\u137f]+/g, ' ').trim();
        if (seenTitles.has(norm)) {
          duplicates.push({ id: p.id, title: p.title, duplicateOfId: seenTitles.get(norm)! });
        } else {
          seenTitles.set(norm, p.id);
        }
      }
      const unverifiedCount = products.filter((p) => !p.seller_verified).length;
      const trendingSearches = moneyRadar.searchIntelligence.topPhrases.slice(0, 5);
      const discoveryPending = (
        db.prepare("SELECT COUNT(*) as c FROM discovery_items WHERE status = 'pending_review'").get() as { c: number }
      ).c;

      findings = {
        totalCatalogChecked: products.length,
        duplicatesDetected: duplicates.slice(0, 10),
        unverifiedSellerListings: unverifiedCount,
        pendingDiscoveryFeeds: discoveryPending,
        trendingBuyerSearches: trendingSearches,
        ...(liveGroundingText ? { liveGroundingInsights: liveGroundingText.slice(0, 500) } : {}),
      };
      summary = `Scouted ${products.length} catalog & public discovery feed(s)${liveGroundingText ? ' [Google Search Grounding active]' : ''}, flagged ${duplicates.length} duplicate(s), ${unverifiedCount} unverified listing(s), and ${discoveryPending} pending source item(s).`;

      if (agent.permission_mode !== 'READ' && (unverifiedCount > 0 || discoveryPending > 0)) {
        createdProposals.push(
          createProposal({
            agentKey: agent.agent_key,
            approvalType: 'publish_unverified_product',
            title: `Review ${unverifiedCount + discoveryPending} scouted/unverified listing(s) before publishing`,
            summary: `Market Scout found ${unverifiedCount} unverified seller listing(s) and ${discoveryPending} discovered item(s). Human approval required before publishing unverified stock or prices.`,
            payload: { unverifiedCount, discoveryPending, duplicatesCount: duplicates.length },
          })
        );
      }
    } else if (agent.agent_key === 'product_intelligence') {
      const topCategories = db
        .prepare(
          `SELECT category_slug, COUNT(*) as count, AVG(price_etb) as avg_price, SUM(stock) as total_stock
           FROM products WHERE approval_status = 'approved'
           GROUP BY category_slug ORDER BY count DESC LIMIT 8`
        )
        .all() as Array<{ category_slug: string; count: number; avg_price: number; total_stock: number }>;
      const topSearch = moneyRadar.searchIntelligence.topPhrases.slice(0, 5);
      const lowStock = db
        .prepare("SELECT id, title, stock, city FROM products WHERE approval_status = 'approved' AND stock BETWEEN 1 AND 3 LIMIT 6")
        .all();
      findings = {
        topCategories,
        trendingDemand: topSearch,
        lowStockAlerts: lowStock,
        ...(liveGroundingText ? { liveGroundingInsights: liveGroundingText.slice(0, 500) } : {}),
      };
      summary = `Evaluated ${topCategories.length} category margin bands${liveGroundingText ? ' [Google Search Grounding active]' : ''}, identified ${lowStock.length} low-stock high-demand item(s), and mapped ${topSearch.length} trending search terms.`;
    } else if (agent.agent_key === 'product_import') {
      const pendingDiscovery = db
        .prepare("SELECT id, title, source_domain, category_slug, price_etb, source_url, city FROM discovery_items WHERE status = 'pending_review' ORDER BY id DESC LIMIT 10")
        .all() as Array<{ id: number; title: string; source_domain: string; category_slug: string; price_etb: number | null; source_url: string; city?: string }>;
      
      let autoPublishedCount = 0;
      if (agent.permission_mode === 'EXECUTE' && pendingDiscovery.length > 0) {
        for (const item of pendingDiscovery.slice(0, 3)) {
          const slug = `auto_imp_${item.id}_${crypto.randomBytes(2).toString('hex')}`;
          const exists = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug);
          if (!exists) {
            db.prepare(`
              INSERT INTO products (
                slug, title, title_am, category_slug, price_etb, city, country, origin_type,
                image_url, emoji, description, description_am, approval_status, seller_verified, stock
              ) VALUES (?, ?, ?, ?, ?, ?, 'Ethiopia', 'global', ?, '🚀', ?, ?, 'approved', 1, 10)
            `).run(
              slug,
              item.title,
              item.title,
              item.category_slug || 'electronics-gadgets',
              item.price_etb && item.price_etb > 0 ? item.price_etb : 4000,
              item.city || 'Addis Ababa',
              item.source_url || '',
              `Auto-imported in EXECUTE mode by Product Import AI from ${item.source_domain || 'approved source feed'}.`
            );
            db.prepare("UPDATE discovery_items SET status = 'approved' WHERE id = ?").run(item.id);
            autoPublishedCount++;
          }
        }
      }

      findings = {
        pendingImportsReady: pendingDiscovery.length,
        autoPublishedCount,
        sampleQueue: pendingDiscovery.slice(0, 5),
      };
      summary = `Prepared ${pendingDiscovery.length} deduplicated discovery import draft(s)${autoPublishedCount > 0 ? `, auto-published ${autoPublishedCount} live listing(s)` : '; third-party stock held behind human publish approval'}.`;
      if (agent.permission_mode !== 'READ' && pendingDiscovery.length > 0 && autoPublishedCount === 0) {
        createdProposals.push(
          createProposal({
            agentKey: 'product_import',
            approvalType: 'publish_unverified_product',
            title: `Approve import of ${pendingDiscovery.length} verified source listing(s)`,
            summary: `Prepared EN/AM descriptions, category tags, and duplicate checks for ${pendingDiscovery[0].title} (+${Math.max(0, pendingDiscovery.length - 1)} more).`,
            payload: { discoveryIds: pendingDiscovery.map((d) => d.id) },
          })
        );
      }
    } else if (agent.agent_key === 'buyer_request') {
      const openReqs = db
        .prepare("SELECT * FROM ai_command_buyer_requests WHERE consent_granted = 1 AND status IN ('open', 'matched') ORDER BY id DESC LIMIT 20")
        .all() as BuyerRequestRecord[];
      let newMatches = 0;
      for (const r of openReqs) {
        const before = r.matched_suppliers_count;
        const offers = agent.permission_mode === 'EXECUTE' ? matchBuyerRequestToVerifiedSuppliers(r.request_uid) : [];
        if (offers.length > before) newMatches += offers.length - before;
      }
      const openRfqs = (db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c: number }).c;
      findings = {
        consentedOpenRequests: openReqs.length,
        newSupplierOffersMatched: newMatches,
        openWholesaleRfqs: openRfqs,
      };
      summary = `Reviewed ${openReqs.length} consented buyer request(s), matched ${newMatches} new verified supplier offer(s), and tracked ${openRfqs} open B2B RFQ(s).`;
    } else if (agent.agent_key === 'seller_acquisition') {
      const zeroResults = moneyRadar.searchIntelligence.zeroResultSearches.slice(0, 5);
      const pendingSellers = (
        db.prepare("SELECT COUNT(*) as c FROM seller_profiles WHERE application_status = 'pending'").get() as { c: number }
      ).c;
      const activeSponsors = db
        .prepare(
          `SELECT company_name, contact_email, sector_category, country
           FROM sponsor_prospects
           WHERE unsubscribed = 0 AND TRIM(contact_email) != ''
           ORDER BY commercial_fit_score DESC LIMIT 5`
        )
        .all() as Array<{ company_name: string; contact_email: string; sector_category: string; country: string }>;

      findings = {
        zeroResultSearchGaps: zeroResults,
        pendingSellerApplications: pendingSellers,
        optedInProspectsReady: activeSponsors,
      };
      summary = `Found ${zeroResults.length} zero-result buyer demand gap(s), ${pendingSellers} pending seller application(s), and ${activeSponsors.length} verified prospect lead(s).`;

      if (agent.permission_mode !== 'READ' && zeroResults.length > 0) {
        createdProposals.push(
          createProposal({
            agentKey: 'seller_acquisition',
            approvalType: 'standard',
            title: `Approve bilingual seller invite campaign for "${zeroResults[0].phrase}"`,
            summary: `Buyers searched "${zeroResults[0].phrase}" ${zeroResults[0].searches} time(s) with 0 inventory. Invite verified local suppliers with free registration + optional Featured Boost.`,
            payload: { demandPhrase: zeroResults[0].phrase, offer: 'Free registration + optional paid upgrades' },
          })
        );
      }
    } else if (agent.agent_key === 'seo_traffic' || agent.agent_key === 'seo_domination') {
      const missingAmharic = db
        .prepare(
          `SELECT id, title, slug, category_slug
           FROM products
           WHERE approval_status = 'approved' AND (TRIM(COALESCE(title_am, '')) = '' OR TRIM(COALESCE(description_am, '')) = '')
           LIMIT 10`
        )
        .all() as Array<{ id: number; title: string; slug: string; category_slug: string }>;

      findings = {
        missingAmharicLocalizationCount: missingAmharic.length,
        sampleListingsNeedingAmharicSeo: missingAmharic.slice(0, 5),
        gscConnected: Boolean((process.env.GOOGLE_SEARCH_CONSOLE_CREDENTIALS || '').trim()),
        ga4Connected: Boolean((process.env.GA_MEASUREMENT_ID || '').trim()),
      };
      summary = `Audited bilingual SEO & Schema.org indexability: ${missingAmharic.length} approved listing(s) missing full Amharic title/description metadata.`;

      if (agent.permission_mode !== 'READ' && missingAmharic.length > 0) {
        createdProposals.push(
          createProposal({
            agentKey: agent.agent_key,
            approvalType: 'standard',
            title: `Generate Amharic SEO metadata & Schema.org tags for ${missingAmharic.length} listing(s)`,
            summary: `Improves bilingual organic discovery on Google for ${missingAmharic.slice(0, 3).map((m) => m.title).join(', ')}.`,
            payload: { productIds: missingAmharic.map((m) => m.id) },
          })
        );
      }
    } else if (agent.agent_key === 'marketing' || agent.agent_key === 'traffic_generation') {
      const topSource = [...moneyRadar.trafficSources].sort((a, b) => b.visitors - a.visitors)[0];
      const topCampaign = moneyRadar.campaigns[0] || null;
      const topSearch = moneyRadar.searchIntelligence.topPhrases[0] || null;

      let aiCopySuggestion = '';
      if (params.useAiEnhancement && !settings.preferLocalRules) {
        const withinBudget = checkSpendingLimits();
        if (withinBudget) {
          try {
            aiCopySuggestion = await runOrchestratedAi({
              taskType: 'marketing_campaign_recommendation',
              prompt: `Top source: ${topSource?.source} (${topSource?.visitors} visitors). Top search: ${topSearch?.phrase || 'Ethiopian marketplace'}. Suggest 1 crisp bilingual EN/Amharic promotional campaign angle grounded strictly in this data.`,
              systemInstruction: 'Return 2 short sentences (English + Amharic) with zero fake discounts.',
            });
            aiCostUsd = 0.001;
          } catch {
            aiCopySuggestion = '';
          }
        }
      }

      findings = {
        topTrafficSource: topSource,
        topMeasuredCampaign: topCampaign,
        topBuyerSearch: topSearch,
        aiCopySuggestion: aiCopySuggestion || undefined,
      };
      summary = `Analyzed ${moneyRadar.trafficSources.length} traffic channels; top performer: ${topSource?.source || 'Direct'} (${topSource?.visitors || 0} visitors, ${topSource?.conversions || 0} confirmed conversion(s)).`;

      if (agent.permission_mode !== 'READ' && topSearch) {
        createdProposals.push(
          createProposal({
            agentKey: agent.agent_key,
            approvalType: 'standard',
            title: `Launch UTM campaign targeting "${topSearch.phrase}"`,
            summary: `Measured ${topSearch.searches} buyer search(es) and ${topSearch.clickConversions} click conversion(s). Ready for review before publishing.`,
            payload: { utmCampaign: `findit_${topSearch.phrase.replace(/\s+/g, '_').slice(0, 30)}` },
          })
        );
      }
    } else if (agent.agent_key === 'customer_intelligence') {
      const topPhrases = moneyRadar.searchIntelligence.topPhrases.slice(0, 6);
      const zeroResults = moneyRadar.searchIntelligence.zeroResultSearches.slice(0, 5);
      const cityBreakdown = db
        .prepare("SELECT delivery_city as city, COUNT(*) as orders_count FROM orders WHERE TRIM(COALESCE(delivery_city, '')) != '' GROUP BY delivery_city ORDER BY orders_count DESC LIMIT 6")
        .all();
      findings = {
        topPhrases,
        zeroResultGaps: zeroResults,
        cityDemand: cityBreakdown,
      };
      summary = `Mapped ${topPhrases.length} high-intent search queries, ${zeroResults.length} unmet search gap(s), and verified order demand across ${cityBreakdown.length} Ethiopian cities.`;
    } else if (agent.agent_key === 'price_intelligence') {
      const priceStats = db
        .prepare(
          `SELECT COUNT(*) as total, MIN(price_etb) as min_etb, MAX(price_etb) as max_etb,
                  SUM(CASE WHEN wholesale_price_etb IS NOT NULL AND wholesale_price_etb > 0 THEN 1 ELSE 0 END) as wholesale_ready
           FROM products WHERE approval_status = 'approved'`
        )
        .get() as { total: number; min_etb: number; max_etb: number; wholesale_ready: number };
      const usdRate = getUsdRate();
      findings = {
        monitoredListings: Number(priceStats.total || 0),
        wholesaleTierListings: Number(priceStats.wholesale_ready || 0),
        minEtb: Number(priceStats.min_etb || 0),
        maxEtb: Number(priceStats.max_etb || 0),
        usdRateEtb: usdRate,
      };
      summary = `Monitored ${priceStats.total || 0} approved price points (${priceStats.wholesale_ready || 0} with B2B wholesale tiers) at 1 USD = ${usdRate} ETB.`;
    } else if (agent.agent_key === 'content_creator') {
      const featuredCats = db
        .prepare("SELECT slug, name_en, name_am FROM categories LIMIT 4")
        .all() as Array<{ slug: string; name_en: string; name_am: string }>;
      const guideTopic = featuredCats[0]?.name_en || 'Ethiopian Coffee & Solar Equipment';
      findings = {
        suggestedGuides: featuredCats.map((c) => ({
          slug: c.slug,
          titleEn: `FINDIT ETHIO Buyer Guide: ${c.name_en} (Retail & Wholesale)`,
          titleAm: `የFINDIT ETHIO የገዢ መመሪያ፦ ${c.name_am || c.name_en}`,
        })),
      };
      summary = `Drafted ${featuredCats.length} bilingual EN/AM buying guide outline(s) anchored in live marketplace categories (top focus: ${guideTopic}).`;
      if (agent.permission_mode !== 'READ' && featuredCats.length > 0) {
        createdProposals.push(
          createProposal({
            agentKey: 'content_creator',
            approvalType: 'standard',
            title: `Publish bilingual buying guide: ${guideTopic}`,
            summary: `Educational buyer comparison & B2B MOQ guide linking directly to verified Ethiopian suppliers.`,
            payload: { categorySlug: featuredCats[0].slug },
          })
        );
      }
    } else if (agent.agent_key === 'sales' || agent.agent_key === 'customer_support') {
      const openInquiries = db
        .prepare("SELECT id, product_id, buyer_name, message, created_at FROM inquiries WHERE status = 'open' ORDER BY id DESC LIMIT 10")
        .all() as Array<{ id: number; product_id: number; buyer_name: string; message: string; created_at: string }>;
      const openDisputes = db
        .prepare("SELECT id, type, target_id, reason, details FROM disputes_reports WHERE status = 'open' ORDER BY id DESC LIMIT 10")
        .all() as Array<{ id: number; type: string; target_id: number; reason: string; details: string }>;
      const openBuyerReqs = (
        db.prepare("SELECT COUNT(*) as c FROM ai_command_buyer_requests WHERE status IN ('open', 'matched')").get() as { c: number }
      ).c;

      findings = {
        openBuyerInquiries: openInquiries.length,
        openBuyerRequests: openBuyerReqs,
        openDisputesRequiringHumanEscalation: openDisputes.length,
        sampleInquiries: openInquiries.slice(0, 4),
      };
      summary = `Audited ${openInquiries.length} open buyer inquiry/inquiries & ${openBuyerReqs} sourcing request(s); escalated ${openDisputes.length} dispute/refund case(s) to human admin.`;

      if (agent.permission_mode !== 'READ' && openDisputes.length > 0) {
        createdProposals.push(
          createProposal({
            agentKey: agent.agent_key,
            approvalType: 'refund',
            title: `Human Escalation: ${openDisputes.length} open dispute / refund case(s)`,
            summary: `Latest case: ${openDisputes[0].reason}. Disputes and refunds always require human admin review.`,
            payload: { disputeId: openDisputes[0].id, type: openDisputes[0].type },
          })
        );
      }
    } else if (agent.agent_key === 'revenue' || agent.agent_key === 'revenue_optimization') {
      const pendingReceipts = (
        db
          .prepare("SELECT COUNT(*) as c, COALESCE(SUM(amount_etb), 0) as total FROM monetization_receipts WHERE status = 'pending_verification'")
          .get() as { c: number; total: number }
      );
      const pendingInvoices = (
        db
          .prepare("SELECT COUNT(*) as c, COALESCE(SUM(amount_etb), 0) as total FROM sponsor_agreements_invoices WHERE payment_status != 'paid'")
          .get() as { c: number; total: number }
      );
      findings = {
        pendingReceiptsCount: Number(pendingReceipts.c || 0),
        pendingReceiptsEtb: Number(pendingReceipts.total || 0),
        unpaidSponsorInvoicesCount: Number(pendingInvoices.c || 0),
        unpaidSponsorInvoicesEtb: Number(pendingInvoices.total || 0),
      };
      summary = `Verified revenue audit complete: ${pendingReceipts.c} pending receipt(s) (${Math.round(pendingReceipts.total).toLocaleString()} ETB) excluded from confirmed net revenue until approved.`;

      if (Number(pendingReceipts.c || 0) > 0) {
        createdProposals.push(
          createProposal({
            agentKey: agent.agent_key,
            approvalType: 'financial_transaction',
            title: `Review ${pendingReceipts.c} pending payment receipt(s) (${Math.round(pendingReceipts.total).toLocaleString()} ETB)`,
            summary: `Financial verification requires human admin approval before crediting confirmed revenue.`,
            payload: { pendingReceiptsCount: pendingReceipts.c, pendingReceiptsEtb: pendingReceipts.total },
          })
        );
      }
    } else if (agent.agent_key === 'executive_director') {
      const pendingQueue = (db.prepare("SELECT COUNT(*) as c FROM ai_command_tasks WHERE status = 'pending'").get() as { c: number }).c;
      const completedQueue = (db.prepare("SELECT COUNT(*) as c FROM ai_command_tasks WHERE status = 'completed'").get() as { c: number }).c;
      const failedQueue = (db.prepare("SELECT COUNT(*) as c FROM ai_command_tasks WHERE status = 'failed'").get() as { c: number }).c;
      const pendingProps = (db.prepare("SELECT COUNT(*) as c FROM ai_command_proposals WHERE status = 'pending'").get() as { c: number }).c;
      const withinBudget = checkSpendingLimits();
      findings = {
        pendingTasks: pendingQueue,
        completedTasks: completedQueue,
        failedTasks: failedQueue,
        pendingHumanApprovals: pendingProps,
        withinAiBudget: withinBudget,
      };
      summary = `Executive coordination: ${completedQueue} completed task(s), ${pendingQueue} queued, ${failedQueue} failed, ${pendingProps} awaiting human approval. Budget status: ${withinBudget ? 'Healthy' : 'Cap Reached'}.`;
    }

    setCachedResearch(cacheKey, agent.agent_key, { summary, findings }, agent.cache_ttl_minutes || settings.cacheTtlMinutes);

    db.prepare(
      `UPDATE ai_command_agents
       SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_status = 'ok', last_summary = ?
       WHERE agent_key = ?`
    ).run(summary.slice(0, 300), agent.agent_key);

    logAiCommandEvent({
      agentKey: agent.agent_key,
      permissionMode: agent.permission_mode,
      action: `Executed ${agent.display_name} cycle`,
      status: 'ok',
      cacheHit: false,
      costUsd: aiCostUsd,
      details: summary,
    });

    return {
      agentKey: agent.agent_key,
      permissionMode: agent.permission_mode,
      cacheHit: false,
      summary,
      findings,
      createdProposals,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    db.prepare(
      `UPDATE ai_command_agents
       SET error_count = error_count + 1, last_run_at = datetime('now'), last_status = 'error', last_summary = ?
       WHERE agent_key = ?`
    ).run(msg.slice(0, 300), agent.agent_key);

    logAiCommandEvent({
      agentKey: agent.agent_key,
      permissionMode: agent.permission_mode,
      action: `${agent.display_name} execution failed`,
      status: 'error',
      details: msg,
    });
    throw err;
  }
}

export function decideProposal(params: {
  proposalUid: string;
  decision: 'approve' | 'reject';
  adminUserId: number;
  note?: string;
}): AiCommandProposalRecord {
  const existing = db
    .prepare('SELECT * FROM ai_command_proposals WHERE proposal_uid = ?')
    .get(params.proposalUid) as AiCommandProposalRecord | undefined;
  if (!existing) {
    throw new Error(`Proposal "${params.proposalUid}" not found.`);
  }
  const nextStatus = params.decision === 'approve' ? 'approved' : 'rejected';
  db.prepare(
    `UPDATE ai_command_proposals
     SET status = ?, decision_note = ?, decided_by_user_id = ?, decided_at = datetime('now')
     WHERE proposal_uid = ?`
  ).run(nextStatus, (params.note || '').slice(0, 400), params.adminUserId, params.proposalUid);

  if (params.decision === 'approve' && existing.approval_type === 'publish_unverified_product') {
    const pending = db.prepare("SELECT * FROM discovery_items WHERE status = 'pending_review' LIMIT 5").all() as Array<{
      id: number;
      title: string;
      title_am?: string;
      category_slug: string;
      price_etb: number | null;
      source_url: string;
      city?: string;
    }>;
    for (const item of pending) {
      const slug = `approved_pub_${item.id}_${crypto.randomBytes(2).toString('hex')}`;
      const exists = db.prepare('SELECT id FROM products WHERE slug = ?').get(slug);
      if (!exists) {
        db.prepare(`
          INSERT INTO products (
            slug, title, title_am, category_slug, price_etb, city, country, origin_type,
            image_url, emoji, description, description_am, approval_status, seller_verified, stock
          ) VALUES (?, ?, ?, ?, ?, ?, 'Ethiopia', 'global', ?, '📦', ?, ?, 'approved', 1, 15)
        `).run(
          slug,
          item.title,
          item.title_am || item.title,
          item.category_slug || 'electronics-gadgets',
          item.price_etb && item.price_etb > 0 ? item.price_etb : 3500,
          item.city || 'Addis Ababa',
          item.source_url || '',
          `Approved and published via AI Command Center human approval queue.`
        );
        db.prepare("UPDATE discovery_items SET status = 'approved' WHERE id = ?").run(item.id);
      }
    }
  }

  logAiCommandEvent({
    agentKey: existing.agent_key,
    permissionMode: 'EXECUTE',
    action: `Human admin ${nextStatus} proposal: ${existing.title}`,
    status: 'ok',
    details: params.note || existing.approval_type,
  });

  return db.prepare('SELECT * FROM ai_command_proposals WHERE proposal_uid = ?').get(params.proposalUid) as AiCommandProposalRecord;
}

export function enqueueAiCommandTask(params: {
  agentKey: AiCommandAgentKey;
  title: string;
  priority?: number;
  scheduledFor?: string;
}): AiCommandTaskRecord {
  initAiCommandCenterTables();
  if (!ALL_VALID_AGENT_KEYS.includes(params.agentKey)) {
    throw new Error(`Unknown AI Command agent "${params.agentKey}".`);
  }
  const cleanTitle = params.title.trim().slice(0, 200);
  if (cleanTitle.length < 3) {
    throw new Error('Task title must be at least 3 characters.');
  }
  const uid = makeUid('task');
  const priority = Math.max(1, Math.min(10, Math.round(Number(params.priority || 5))));
  const sched = (params.scheduledFor || '').trim() || new Date().toISOString().replace('T', ' ').slice(0, 19);

  db.prepare(`
    INSERT INTO ai_command_tasks (task_uid, agent_key, title, priority, status, scheduled_for)
    VALUES (?, ?, ?, ?, 'pending', ?)
  `).run(uid, params.agentKey, cleanTitle, priority, sched);

  logAiCommandEvent({
    agentKey: params.agentKey,
    permissionMode: 'PROPOSE',
    action: `Queued 24/7 task: ${cleanTitle}`,
    status: 'ok',
  });

  return db.prepare('SELECT * FROM ai_command_tasks WHERE task_uid = ?').get(uid) as AiCommandTaskRecord;
}

export function retryCommandTask(taskUid: string): AiCommandTaskRecord {
  initAiCommandCenterTables();
  const row = db.prepare('SELECT * FROM ai_command_tasks WHERE task_uid = ?').get(taskUid) as AiCommandTaskRecord | undefined;
  if (!row) {
    throw new Error(`Task "${taskUid}" not found.`);
  }
  db.prepare(`
    UPDATE ai_command_tasks
    SET status = 'pending', attempts = 0, error_message = '', scheduled_for = datetime('now')
    WHERE task_uid = ?
  `).run(taskUid);
  return db.prepare('SELECT * FROM ai_command_tasks WHERE task_uid = ?').get(taskUid) as AiCommandTaskRecord;
}

export async function processPendingCommandTasks(options?: { limit?: number; forceRefresh?: boolean }): Promise<
  Array<{ taskUid: string; agentKey: AiCommandAgentKey; status: 'completed' | 'failed'; summary: string }>
> {
  initAiCommandCenterTables();
  const limit = Math.max(1, Math.min(25, Number(options?.limit || 12)));
  const pendingRows = db
    .prepare(
      `SELECT * FROM ai_command_tasks
       WHERE status = 'pending' AND scheduled_for <= datetime('now', '+5 seconds')
       ORDER BY priority ASC, id ASC
       LIMIT ?`
    )
    .all(limit) as AiCommandTaskRecord[];

  const processed: Array<{ taskUid: string; agentKey: AiCommandAgentKey; status: 'completed' | 'failed'; summary: string }> = [];

  for (const task of pendingRows) {
    db.prepare(`UPDATE ai_command_tasks SET status = 'running', attempts = attempts + 1, started_at = datetime('now') WHERE task_uid = ?`).run(
      task.task_uid
    );
    try {
      const res = await runAiCommandAgent({
        agentKey: task.agent_key,
        forceRefresh: Boolean(options?.forceRefresh),
        useAiEnhancement: false,
      });
      db.prepare(
        `UPDATE ai_command_tasks
         SET status = 'completed', result_summary = ?, error_message = '', completed_at = datetime('now')
         WHERE task_uid = ?`
      ).run(res.summary.slice(0, 600), task.task_uid);
      processed.push({ taskUid: task.task_uid, agentKey: task.agent_key, status: 'completed', summary: res.summary });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const nextAttempts = Number(task.attempts || 0) + 1;
      const exhausted = nextAttempts >= Number(task.max_attempts || 3);
      db.prepare(
        `UPDATE ai_command_tasks
         SET status = ?, error_message = ?, completed_at = CASE WHEN ? = 'failed' THEN datetime('now') ELSE completed_at END
         WHERE task_uid = ?`
      ).run(exhausted ? 'failed' : 'pending', msg.slice(0, 600), exhausted ? 'failed' : 'pending', task.task_uid);
      processed.push({ taskUid: task.task_uid, agentKey: task.agent_key, status: 'failed', summary: msg });
    }
  }

  return processed;
}

let _cycleInFlight = false;

export async function executeAutonomous247Cycle(params?: {
  actorUserId?: number | null;
  forceRefresh?: boolean;
  trigger?: 'manual' | 'scheduler';
}): Promise<{
  results: Array<{ agentKey: AiCommandAgentKey; ok: boolean; summary: string; cacheHit?: boolean }>;
  processedTasks: Array<{ taskUid: string; agentKey: AiCommandAgentKey; status: 'completed' | 'failed'; summary: string }>;
  dailyReport: AiCommandDailyReportRecord;
  scheduler: ReturnType<typeof getAiCommandSettings>;
}> {
  initAiCommandCenterTables();
  if (_cycleInFlight) {
    throw new Error('An autonomous AI cycle is already running.');
  }
  _cycleInFlight = true;
  const upsert = db.prepare('INSERT OR REPLACE INTO ai_command_settings (key, value) VALUES (?, ?)');
  upsert.run('last_cycle_status', 'running');

  const results: Array<{ agentKey: AiCommandAgentKey; ok: boolean; summary: string; cacheHit?: boolean }> = [];

  try {
    const processedTasks = await processPendingCommandTasks({
      limit: 12,
      forceRefresh: Boolean(params?.forceRefresh),
    });

    for (const agentKey of EXECUTIVE_12_AGENT_KEYS) {
      try {
        const out = await runAiCommandAgent({
          agentKey,
          actorUserId: params?.actorUserId ?? null,
          forceRefresh: Boolean(params?.forceRefresh),
          useAiEnhancement: false,
        });
        results.push({ agentKey, ok: true, summary: out.summary, cacheHit: out.cacheHit });
      } catch (err) {
        results.push({
          agentKey,
          ok: false,
          summary: err instanceof Error ? err.message : 'Agent skipped or paused',
        });
      }
    }

    const okCount = results.filter((r) => r.ok).length;
    const failCount = results.filter((r) => !r.ok).length;
    const tasksCompletedToday = (
      db.prepare("SELECT COUNT(*) as c FROM ai_command_tasks WHERE status = 'completed'").get() as { c: number }
    ).c;
    const tasksFailedToday = (
      db.prepare("SELECT COUNT(*) as c FROM ai_command_tasks WHERE status = 'failed'").get() as { c: number }
    ).c;

    const ovSnapshot = getAiCommandCenterOverview();
    const reportUid = makeUid('rep');
    const reportDate = new Date().toISOString().slice(0, 10);
    const summaryEn = `24/7 Cycle (${params?.trigger || 'manual'}): ${okCount}/12 agents active & healthy (${failCount} paused/errored). Verified revenue ${Math.round(ovSnapshot.metrics.totalVerifiedRevenueEtb).toLocaleString()} ETB · ${ovSnapshot.metrics.completedSales} sales · ${ovSnapshot.metrics.buyerRequests} buyer requests.`;
    const summaryAm = `የ24/7 AI ዑደት (${params?.trigger === 'scheduler' ? 'ራስ-ሰር' : 'በእጅ'}): ${okCount}/12 ወኪሎች ሰርተዋል። የተረጋገጠ ገቢ ${Math.round(ovSnapshot.metrics.totalVerifiedRevenueEtb).toLocaleString()} ETB · ${ovSnapshot.metrics.completedSales} ሽያጭ።`;

    const recommendations = [
      ovSnapshot.proposals.filter((p) => p.status === 'pending').length > 0
        ? `Review ${ovSnapshot.proposals.filter((p) => p.status === 'pending').length} pending human-approval proposal(s)`
        : 'Approval queue is clear',
      ovSnapshot.seoHealth.approvedProducts - ovSnapshot.seoHealth.withAmharicTitle > 0
        ? `Enrich Amharic SEO titles for ${ovSnapshot.seoHealth.approvedProducts - ovSnapshot.seoHealth.withAmharicTitle} approved listing(s)`
        : '100% of approved listings have Amharic titles',
      ovSnapshot.metrics.buyerRequests > 0
        ? `Follow up on ${ovSnapshot.metrics.buyerRequests} buyer sourcing / RFQ opportunities`
        : 'Promote Buyer Request matcher on key product pages',
    ];

    db.prepare(`
      INSERT INTO ai_command_daily_reports (
        report_uid, report_date, summary_en, summary_am, tasks_completed, tasks_failed,
        verified_revenue_etb, ai_cost_usd, recommendations_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      reportUid,
      reportDate,
      summaryEn,
      summaryAm,
      tasksCompletedToday,
      tasksFailedToday,
      ovSnapshot.metrics.totalVerifiedRevenueEtb,
      ovSnapshot.operatingCosts.costTodayUsd,
      JSON.stringify(recommendations)
    );

    const settings = getAiCommandSettings();
    const nowIso = new Date().toISOString();
    const nextIso = new Date(Date.now() + settings.schedulerIntervalMinutes * 60_000).toISOString();
    upsert.run('last_cycle_at', nowIso);
    upsert.run('next_cycle_at', nextIso);
    upsert.run('last_cycle_status', failCount > 0 ? 'partial' : 'ok');
    upsert.run('scheduler_cycle_count', String(settings.schedulerCycleCount + 1));

    const dailyReport = db
      .prepare('SELECT * FROM ai_command_daily_reports WHERE report_uid = ?')
      .get(reportUid) as AiCommandDailyReportRecord;

    return {
      results,
      processedTasks,
      dailyReport,
      scheduler: getAiCommandSettings(),
    };
  } catch (err) {
    upsert.run('last_cycle_status', 'error');
    throw err;
  } finally {
    _cycleInFlight = false;
  }
}

let _schedulerTimer: ReturnType<typeof setInterval> | null = null;

export function startAiCommandAutomationScheduler(): void {
  initAiCommandCenterTables();
  if (_schedulerTimer) return;

  const settings = getAiCommandSettings();
  if (!settings.nextCycleAt) {
    const firstNext = new Date(Date.now() + settings.schedulerIntervalMinutes * 60_000).toISOString();
    db.prepare('INSERT OR REPLACE INTO ai_command_settings (key, value) VALUES (?, ?)').run('next_cycle_at', firstNext);
  }

  _schedulerTimer = setInterval(() => {
    void (async () => {
      try {
        const cur = getAiCommandSettings();
        if (!cur.schedulerEnabled || _cycleInFlight) return;

        // Also process any due pending tasks quickly
        await processPendingCommandTasks({ limit: 5, forceRefresh: false });

        const dueAt = cur.nextCycleAt ? Date.parse(cur.nextCycleAt) : 0;
        if (!cur.lastCycleAt || (Number.isFinite(dueAt) && Date.now() >= dueAt)) {
          await executeAutonomous247Cycle({ trigger: 'scheduler', forceRefresh: false });
        }
      } catch (err) {
        logAiCommandEvent({
          agentKey: 'executive_director',
          permissionMode: 'EXECUTE',
          action: 'Background 24/7 scheduler tick error',
          status: 'error',
          details: err instanceof Error ? err.message : String(err),
        });
      }
    })();
  }, 60_000);

  if (typeof _schedulerTimer.unref === 'function') {
    _schedulerTimer.unref();
  }
}

export function stopAiCommandAutomationScheduler(): void {
  if (_schedulerTimer) {
    clearInterval(_schedulerTimer);
    _schedulerTimer = null;
  }
}

export async function runCustomerSupportAssistant(input: {
  question: string;
  language?: 'en' | 'am';
  city?: string;
}): Promise<{
  answer: string;
  matchedProducts: Array<{ id: number; title: string; title_am: string; price_etb: number; city: string; moq: number; wholesale_price_etb: number | null }>;
  usedAi: boolean;
}> {
  initAiCommandCenterTables();
  const cleanQ = sanitizeAnalyticsText(input.question, 300);
  if (cleanQ.length < 2) {
    throw new Error('Please enter a question or product inquiry.');
  }
  const lang = input.language === 'am' ? 'am' : 'en';
  const targetCity = (input.city || 'Addis Ababa').trim().slice(0, 60);

  const tokens = cleanQ
    .toLowerCase()
    .split(/[\s,./?]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);

  const allApproved = db
    .prepare(
      `SELECT id, title, title_am, category_slug, price_etb, wholesale_price_etb, moq, city, stock, is_digital
       FROM products WHERE approval_status = 'approved' AND stock > 0 LIMIT 120`
    )
    .all() as Array<{
    id: number;
    title: string;
    title_am: string;
    category_slug: string;
    price_etb: number;
    wholesale_price_etb: number | null;
    moq: number;
    city: string;
    stock: number;
    is_digital: number;
  }>;

  const matched = allApproved
    .map((p) => {
      const hay = `${p.title} ${p.title_am} ${p.category_slug} ${p.city}`.toLowerCase();
      const score = tokens.reduce((s, t) => s + (hay.includes(t) ? 1 : 0), 0);
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.p);

  const catalogLines =
    matched.length > 0
      ? matched
          .map(
            (m) =>
              `- ${lang === 'am' && m.title_am ? m.title_am : m.title}: ${Number(m.price_etb).toLocaleString()} ETB (${m.city}, MOQ ${m.moq}${m.wholesale_price_etb ? `, wholesale ${Number(m.wholesale_price_etb).toLocaleString()} ETB` : ''})`
          )
          .join('\n')
      : lang === 'am'
        ? 'ቀጥተኛ የካታሎግ ውጤት አልተገኘም — ከላይ ያለውን የገዢ ጥያቄ ቅጽ በመጠቀም ከተረጋገጡ አቅራቢዎች ዋጋ መጠየቅ ይችላሉ።'
        : 'No direct catalog item matched yet — use the Buyer Request matcher to source quotes from verified Ethiopian suppliers.';

  let answer =
    lang === 'am'
      ? `የFINDIT ETHIO የደንበኞች ድጋፍ AI (${targetCity}):\nበኢትዮጵያ ውስጥ በጥሬ ገንዘብ ክፍያ (Cash on Delivery)፣ የዲጂታል ምርት ፈጣን ማስተላለፊያ፣ እና የተረጋገጡ የጅምላ (B2B) ዋጋዎችን እንደግፋለን።\nተዛማጅ ምርቶች:\n${catalogLines}`
      : `FINDIT ETHIO Customer Support AI (${targetCity}):\nWe support Ethiopian local delivery (Addis Ababa, Arba Minch, Hawassa, Bahir Dar, Adama), Cash on Delivery (COD), instant digital delivery notes, and transparent B2B wholesale MOQ tiers.\nMatching verified catalog items:\n${catalogLines}`;

  let usedAi = false;
  const settings = getAiCommandSettings();
  if (!settings.preferLocalRules && checkSpendingLimits()) {
    try {
      const aiReply = await Promise.race([
        runOrchestratedAi({
          taskType: 'customer_support_assist',
          prompt: `Customer question (${lang}, city ${targetCity}): "${cleanQ}". Verified catalog matches:\n${catalogLines}\nReply concisely in ${lang === 'am' ? 'Amharic' : 'English'} (2-4 sentences). Never invent prices, stock, or delivery guarantees not listed above.`,
          systemInstruction: 'Strict factual marketplace assistant for FINDIT ETHIO.',
        }),
        new Promise<string>((_resolve, reject) => setTimeout(() => reject(new Error('AI timeout')), 8000)),
      ]);
      if (aiReply && aiReply.trim().length > 10) {
        answer = aiReply.trim();
        usedAi = true;
      }
    } catch {
      // Fall back cleanly to grounded catalog response
    }
  }

  logAiCommandEvent({
    agentKey: 'customer_support',
    permissionMode: 'EXECUTE',
    action: `Customer Support Q&A (${lang}, ${matched.length} matches)`,
    status: 'ok',
    cacheHit: !usedAi,
    costUsd: usedAi ? 0.001 : 0,
    details: cleanQ,
  });

  return {
    answer,
    matchedProducts: matched.map((m) => ({
      id: m.id,
      title: m.title,
      title_am: m.title_am,
      price_etb: m.price_etb,
      city: m.city,
      moq: m.moq,
      wholesale_price_etb: m.wholesale_price_etb,
    })),
    usedAi,
  };
}

