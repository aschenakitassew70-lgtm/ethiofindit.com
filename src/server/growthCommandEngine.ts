import crypto from 'node:crypto';
import { db } from './db.ts';
import { createGeminiClient, getAiControlStatus, logAiUsage, checkSpendingLimits } from './aiEngine.ts';
import { computeMoneyRadarSummary } from './moneyRadar.ts';

export type GrowthOperatingMode = 'OFF' | 'ASSISTED' | 'CONTROLLED' | 'ADVANCED';

export interface GrowthAutomationState {
  operatingMode: GrowthOperatingMode;
  schedulerEnabled: boolean;
  dailyEmailCap: number;
  emailsSentToday: number;
  maxDailyAiRuns: number;
  aiRunsToday: number;
  lastRun15m: string | null;
  lastRun1h: string | null;
  lastRunDaily: string | null;
  lastRunWeekly: string | null;
  lastRunMonthly: string | null;
}

export interface SponsorProspect {
  id: number;
  prospect_uid: string;
  company_name: string;
  official_website: string;
  contact_email: string;
  partnership_contact: string;
  sector_category: string;
  country: string;
  advertising_opportunity: string;
  suggested_package_slug: string;
  commercial_fit_score: number;
  research_source: string;
  evidence_note: string;
  contact_status:
    | 'researched'
    | 'draft_awaiting_approval'
    | 'approved_sent'
    | 'approved_manual'
    | 'replied'
    | 'negotiating'
    | 'converted'
    | 'unsubscribed'
    | 'declined';
  outreach_subject: string;
  outreach_draft: string;
  unsubscribe_token: string;
  unsubscribed: number;
  sent_at: string | null;
  reply_notes: string;
  created_at: string;
  updated_at: string;
}

export interface SponsorshipPackage {
  slug: string;
  name: string;
  tier_order: number;
  price_etb: number;
  price_usd: number;
  duration_days: number;
  inventory_slots: number;
  slots_used: number;
  placement_scope: string;
  features_json: string;
  active: number;
  updated_at: string;
}

export interface SponsorAgreementInvoice {
  id: number;
  invoice_number: string;
  prospect_id: number | null;
  company_name: string;
  contact_email: string;
  package_slug: string;
  package_name: string;
  amount_etb: number;
  amount_usd: number;
  duration_days: number;
  proposal_text: string;
  agreement_status: 'draft' | 'sent' | 'signed' | 'cancelled';
  payment_status: 'unpaid' | 'pending_verification' | 'paid' | 'refunded';
  payment_method: string;
  payment_reference: string;
  impressions_delivered: number;
  clicks_delivered: number;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketingStudioAsset {
  id: number;
  asset_uid: string;
  channel:
    | 'facebook'
    | 'instagram'
    | 'tiktok_script'
    | 'youtube_shorts'
    | 'product_ad'
    | 'banner_copy'
    | 'business_intro'
    | 'seo_article'
    | 'email_campaign'
    | 'weekly_calendar';
  title: string;
  target_language: 'en' | 'am' | 'bilingual';
  product_id: number | null;
  content_body: string;
  cta_url: string;
  status: 'draft' | 'approved' | 'published' | 'archived';
  published_channel_ref: string;
  created_at: string;
  updated_at: string;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function initGrowthCommandTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS growth_automation_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS growth_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_role TEXT DEFAULT 'system',
      agent_name TEXT DEFAULT 'System',
      action TEXT NOT NULL,
      target_type TEXT DEFAULT '',
      target_id TEXT DEFAULT '',
      operating_mode TEXT DEFAULT 'CONTROLLED',
      details_json TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS growth_scheduler_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cadence TEXT NOT NULL,
      agent_name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      summary TEXT NOT NULL DEFAULT '',
      retry_count INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsor_prospects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prospect_uid TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      official_website TEXT DEFAULT '',
      contact_email TEXT DEFAULT '',
      partnership_contact TEXT DEFAULT '',
      sector_category TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'Ethiopia',
      advertising_opportunity TEXT DEFAULT '',
      suggested_package_slug TEXT DEFAULT 'growth',
      commercial_fit_score INTEGER NOT NULL DEFAULT 70,
      research_source TEXT DEFAULT '',
      evidence_note TEXT DEFAULT '',
      contact_status TEXT NOT NULL DEFAULT 'researched',
      outreach_subject TEXT DEFAULT '',
      outreach_draft TEXT DEFAULT '',
      unsubscribe_token TEXT NOT NULL DEFAULT '',
      unsubscribed INTEGER NOT NULL DEFAULT 0,
      sent_at TEXT,
      reply_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsorship_packages (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      tier_order INTEGER NOT NULL DEFAULT 1,
      price_etb REAL NOT NULL DEFAULT 0,
      price_usd REAL NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      inventory_slots INTEGER NOT NULL DEFAULT 10,
      slots_used INTEGER NOT NULL DEFAULT 0,
      placement_scope TEXT NOT NULL DEFAULT '',
      features_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsor_agreements_invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT NOT NULL UNIQUE,
      prospect_id INTEGER,
      company_name TEXT NOT NULL,
      contact_email TEXT DEFAULT '',
      package_slug TEXT NOT NULL,
      package_name TEXT NOT NULL,
      amount_etb REAL NOT NULL DEFAULT 0,
      amount_usd REAL NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL DEFAULT 30,
      proposal_text TEXT DEFAULT '',
      agreement_status TEXT NOT NULL DEFAULT 'draft',
      payment_status TEXT NOT NULL DEFAULT 'unpaid',
      payment_method TEXT DEFAULT 'bank_transfer',
      payment_reference TEXT DEFAULT '',
      impressions_delivered INTEGER NOT NULL DEFAULT 0,
      clicks_delivered INTEGER NOT NULL DEFAULT 0,
      paid_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsor_inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      phone TEXT DEFAULT '',
      website TEXT DEFAULT '',
      package_slug TEXT DEFAULT 'growth',
      country TEXT DEFAULT 'Ethiopia',
      budget_note TEXT DEFAULT '',
      campaign_goal TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS marketing_studio_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      asset_uid TEXT NOT NULL UNIQUE,
      channel TEXT NOT NULL,
      title TEXT NOT NULL,
      target_language TEXT NOT NULL DEFAULT 'bilingual',
      product_id INTEGER,
      content_body TEXT NOT NULL,
      cta_url TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      published_channel_ref TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS affiliate_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      partner_network TEXT DEFAULT 'direct',
      session_id TEXT DEFAULT '',
      referrer TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS monetization_receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_ref TEXT NOT NULL UNIQUE,
      user_id INTEGER DEFAULT NULL,
      partner_name TEXT NOT NULL,
      partner_phone TEXT DEFAULT '',
      tier_key TEXT NOT NULL,
      tier_name TEXT NOT NULL,
      listing_title TEXT DEFAULT '',
      amount_etb REAL NOT NULL DEFAULT 0,
      payment_channel TEXT DEFAULT 'telebirr_or_cbe',
      status TEXT NOT NULL DEFAULT 'pending_verification',
      verified_by INTEGER DEFAULT NULL,
      verified_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS growth_modular_agents (
      agent_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      division_scope TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      cadence TEXT NOT NULL DEFAULT 'daily',
      requires_approval_for_external INTEGER NOT NULL DEFAULT 1,
      total_runs INTEGER NOT NULL DEFAULT 0,
      last_run_at TEXT,
      last_summary TEXT DEFAULT ''
    );
  `);

  try {
    db.exec(`ALTER TABLE monetization_receipts ADD COLUMN payment_evidence TEXT DEFAULT ''`);
  } catch {
    // column already exists
  }

  const setDefault = db.prepare('INSERT OR IGNORE INTO growth_automation_state (key, value) VALUES (?, ?)');
  setDefault.run('operating_mode', 'CONTROLLED');
  setDefault.run('scheduler_enabled', '1');
  setDefault.run('daily_email_cap', '15');
  setDefault.run('max_daily_ai_runs', '40');
  setDefault.run('ai_runs_today_date', new Date().toISOString().slice(0, 10));
  setDefault.run('ai_runs_today_count', '0');
  setDefault.run('launch_7day_completed_json', '[]');

  // Seed 4 canonical editable sponsorship packages
  const upsertPkg = db.prepare(`
    INSERT OR IGNORE INTO sponsorship_packages
      (slug, name, tier_order, price_etb, price_usd, duration_days, inventory_slots, slots_used, placement_scope, features_json, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 1)
  `);
  upsertPkg.run(
    'starter',
    'STARTER SPONSOR',
    1,
    12500,
    100,
    30,
    12,
    'Category Sponsorship + Business Profile + Banner',
    JSON.stringify([
      'Sponsored category placement in 1 high-intent Ethiopian or Global category',
      'Verified Business Profile with direct contact & website link',
      'Promotional category banner placement',
    ])
  );
  upsertPkg.run(
    'growth',
    'GROWTH SPONSOR',
    2,
    35000,
    280,
    30,
    8,
    'Homepage Ad + Product Placement + Analytics + Social',
    JSON.stringify([
      'Homepage Spotlight advertising placement',
      'Sponsored product/service card boost across catalog & search',
      'Real-time campaign analytics in Sponsor report',
      'Approved social media campaign feature (Telegram & Facebook)',
    ])
  );
  upsertPkg.run(
    'premium',
    'PREMIUM SPONSOR',
    3,
    85000,
    680,
    30,
    4,
    'Premium Homepage + Dedicated Landing Page + Campaign + Report',
    JSON.stringify([
      'Premium Homepage hero/editorial banner placement',
      'Dedicated SEO-indexed brand & product landing page',
      'Full product awareness campaign across EN & Amharic guides',
      'Monthly verified performance & search conversion report',
    ])
  );
  upsertPkg.run(
    'global_partner',
    'GLOBAL PARTNER',
    4,
    250000,
    2000,
    90,
    2,
    'Exclusive Multi-Country Partnership + Custom Brand Hub',
    JSON.stringify([
      'Exclusive negotiated category or regional advertising partnership',
      'Multi-country campaign exposure (Ethiopia, East Africa & Diaspora)',
      'Dedicated brand hub & bilingual promotional series',
      'Custom Money Radar campaign attribution & quarterly review',
    ])
  );

  // Seed 8 modular AI agents
  const upsertAgent = db.prepare(`
    INSERT OR IGNORE INTO growth_modular_agents
      (agent_key, display_name, division_scope, enabled, cadence, requires_approval_for_external)
    VALUES (?, ?, ?, 1, ?, ?)
  `);
  upsertAgent.run('TrafficAgent', 'TrafficAgent · Demand & Keyword Intelligence', 'Search & Global Traffic', 'daily', 0);
  upsertAgent.run('SEOAgent', 'SEOAgent · Landing Pages, Schema & Index Audit', 'Technical & Bilingual SEO', 'daily', 1);
  upsertAgent.run('SponsorDiscoveryAgent', 'SponsorDiscoveryAgent · Prospect Research CRM', 'Sponsorship Pipeline', 'daily', 0);
  upsertAgent.run('SponsorSalesAgent', 'SponsorSalesAgent · Proposals & Media Kit', 'Advertising Revenue', 'hourly', 1);
  upsertAgent.run('ContentAgent', 'ContentAgent · Multi-Channel Social Studio', 'Marketing Studio', 'daily', 1);
  upsertAgent.run('RevenueAgent', 'RevenueAgent · Monetization & Ledger Ops', 'Verified Revenue', 'monthly', 1);
  upsertAgent.run('CustomerConversionAgent', 'CustomerConversionAgent · Bilingual Inquiry Closer', 'Shopper Conversion', '15m', 0);
  upsertAgent.run('AnalyticsAgent', 'AnalyticsAgent · Real Telemetry & Anomaly Monitor', 'Money Radar Core', 'hourly', 0);

  // Seed verified baseline corporate reference prospects (explicitly marked as public registry — no invented emails or claimed interest)
  const existingProspectCount = (db.prepare('SELECT COUNT(*) as c FROM sponsor_prospects').get() as { c: number }).c;
  if (existingProspectCount === 0) {
    const seedProspects: Array<{
      company: string;
      website: string;
      sector: string;
      country: string;
      opp: string;
      pkg: string;
      fit: number;
      note: string;
    }> = [
      {
        company: 'Ethio Telecom / Telebirr Ecosystem',
        website: 'https://www.ethiotelecom.et',
        sector: 'Telecommunications & Mobile Money',
        country: 'Ethiopia',
        opp: 'Telebirr merchant & fintech checkout sponsorship across Marketplace and Digital Store',
        pkg: 'global_partner',
        fit: 94,
        note: 'Public institutional listing; partnership email must be verified via official corporate relations page before outreach.',
      },
      {
        company: 'Safaricom Ethiopia (M-PESA)',
        website: 'https://www.safaricom.et',
        sector: 'Telecommunications & Digital Payments',
        country: 'Ethiopia',
        opp: 'Smartphone bundle & M-PESA merchant onboarding sponsorship in Electronics & Jobs',
        pkg: 'premium',
        fit: 92,
        note: 'Public institutional website verified; submit via official Safaricom Ethiopia enterprise partner desk.',
      },
      {
        company: 'Commercial Bank of Ethiopia (CBE)',
        website: 'https://www.combanketh.et',
        sector: 'Banks & Financial Institutions',
        country: 'Ethiopia',
        opp: 'SME export finance & diaspora remittance banner sponsorship on Wholesale & Real Estate',
        pkg: 'premium',
        fit: 89,
        note: 'Public corporate domain verified; requires formal banking marketing submission.',
      },
      {
        company: 'Awash Bank',
        website: 'https://www.awashbank.com',
        sector: 'Banks & Financial Institutions',
        country: 'Ethiopia',
        opp: 'Business & merchant loan visibility across Seller Portal and Wholesale B2B',
        pkg: 'growth',
        fit: 86,
        note: 'Public banking website verified; contact requires official marketing desk verification.',
      },
      {
        company: 'TECNO Mobile Ethiopia',
        website: 'https://www.tecno-mobile.com/et',
        sector: 'Smartphone Distributors & Electronics',
        country: 'Ethiopia',
        opp: 'Sponsored smartphone launches & verified dealer directory in Electronics & PC',
        pkg: 'growth',
        fit: 91,
        note: 'High commercial relevance to top smartphone searches in Addis Ababa.',
      },
      {
        company: 'Belayab Motors & EV Mobility',
        website: 'https://belayabmotors.com',
        sector: 'Vehicle & Motorcycle Dealers',
        country: 'Ethiopia',
        opp: 'Featured EV SUV & commercial fleet showcase inside /cars and /motors',
        pkg: 'premium',
        fit: 90,
        note: 'Matches high-ticket automotive & spare-parts buyer demand on FINDIT ETHIO.',
      },
      {
        company: 'Flintstone Engineering & Real Estate',
        website: 'https://www.flintstonehomes.com',
        sector: 'Real Estate & Construction',
        country: 'Ethiopia',
        opp: 'Sponsored Addis Ababa residential property showcase inside /real-estate',
        pkg: 'growth',
        fit: 84,
        note: 'Public real estate company; outreach requires verified corporate contact check.',
      },
      {
        company: 'Ethiopian Airlines Skylight & Holidays',
        website: 'https://www.ethiopianairlines.com',
        sector: 'Travel, Aviation & Hospitality',
        country: 'Ethiopia',
        opp: 'Diaspora travel, cargo export & hospitality sponsorship across Global Hub',
        pkg: 'global_partner',
        fit: 88,
        note: 'Public aviation & cargo leader; commercial fit for export wholesale & diaspora traffic.',
      },
      {
        company: 'ALX Ethiopia & Tech Education Hubs',
        website: 'https://www.alxafrica.com/ethiopia',
        sector: 'Universities & Educational Institutions',
        country: 'Ethiopia',
        opp: 'Cohort sponsorship & career placement pipeline in /jobs and /learn',
        pkg: 'starter',
        fit: 87,
        note: 'Aligned with Ethiopian youth tech hiring and online course learners.',
      },
      {
        company: 'Tomoca & Specialty Export Roasters',
        website: 'https://www.tomocacoffee.com',
        sector: 'Importers, Exporters & Wholesalers',
        country: 'Ethiopia',
        opp: 'Featured wholesale coffee export pavilion & diaspora gift pack placement',
        pkg: 'starter',
        fit: 85,
        note: 'Strong fit for /wholesale B2B RFQ inquiries and coffee-spices category.',
      },
    ];

    const ins = db.prepare(`
      INSERT INTO sponsor_prospects (
        prospect_uid, company_name, official_website, contact_email, partnership_contact,
        sector_category, country, advertising_opportunity, suggested_package_slug,
        commercial_fit_score, research_source, evidence_note, contact_status, unsubscribe_token
      ) VALUES (?, ?, ?, '', 'Verify via official corporate portal', ?, ?, ?, ?, ?, 'Public Corporate Registry (Unverified Contact)', ?, 'researched', ?)
    `);

    for (const p of seedProspects) {
      ins.run(
        `SPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        p.company,
        p.website,
        p.sector,
        p.country,
        p.opp,
        p.pkg,
        p.fit,
        p.note,
        crypto.randomBytes(12).toString('hex')
      );
    }
  }
}

export function getGrowthAutomationState(): GrowthAutomationState {
  initGrowthCommandTables();
  const rows = db.prepare('SELECT key, value FROM growth_automation_state').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  const today = new Date().toISOString().slice(0, 10);
  const emailsSentToday = (
    db
      .prepare("SELECT COUNT(*) as c FROM sponsor_prospects WHERE contact_status = 'approved_sent' AND date(sent_at) = date('now')")
      .get() as { c: number }
  ).c;

  const aiDate = map.ai_runs_today_date || today;
  const aiRunsToday = aiDate === today ? Number(map.ai_runs_today_count || 0) : 0;

  return {
    operatingMode: (['OFF', 'ASSISTED', 'CONTROLLED', 'ADVANCED'].includes(map.operating_mode)
      ? map.operating_mode
      : 'CONTROLLED') as GrowthOperatingMode,
    schedulerEnabled: map.scheduler_enabled !== '0',
    dailyEmailCap: Math.max(1, Number(map.daily_email_cap || 15)),
    emailsSentToday,
    maxDailyAiRuns: Math.max(5, Number(map.max_daily_ai_runs || 40)),
    aiRunsToday,
    lastRun15m: map.last_run_15m || null,
    lastRun1h: map.last_run_1h || null,
    lastRunDaily: map.last_run_daily || null,
    lastRunWeekly: map.last_run_weekly || null,
    lastRunMonthly: map.last_run_monthly || null,
  };
}

export function logGrowthAudit(params: {
  actorUserId?: number | null;
  actorRole?: string;
  agentName: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
}): void {
  initGrowthCommandTables();
  const state = getGrowthAutomationState();
  db.prepare(
    `INSERT INTO growth_audit_logs (actor_user_id, actor_role, agent_name, action, target_type, target_id, operating_mode, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    params.actorUserId ?? null,
    params.actorRole || 'system',
    params.agentName,
    params.action,
    params.targetType || '',
    params.targetId || '',
    state.operatingMode,
    JSON.stringify(params.details || {})
  );
}

function incrementDailyAiCounter(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  const st = getGrowthAutomationState();
  if (st.aiRunsToday >= st.maxDailyAiRuns || !checkSpendingLimits()) {
    return false;
  }
  const nextCount = st.aiRunsToday + 1;
  db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('ai_runs_today_date', ?)").run(today);
  db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('ai_runs_today_count', ?)").run(
    String(nextCount)
  );
  return true;
}

async function callConfiguredAiText(
  taskType: string,
  systemInstruction: string,
  prompt: string,
  useSearchGrounding = false
): Promise<{ ok: boolean; text: string; provider: string; error?: string }> {
  const state = getGrowthAutomationState();
  if (state.operatingMode === 'OFF') {
    return { ok: false, text: '', provider: 'disabled', error: 'AI operating mode is OFF.' };
  }
  if (!incrementDailyAiCounter()) {
    return { ok: false, text: '', provider: 'quota_guard', error: 'Daily AI execution quota reached.' };
  }

  const aiCtrl = getAiControlStatus();
  const defaultProv = aiCtrl.settings.default_provider || 'gemini';
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY || '').trim();
  const anthropicKey = (process.env.ANTHROPIC_API_KEY || '').trim();

  const startedAt = Date.now();

  if ((defaultProv === 'gemini' || !openaiKey) && geminiKey && geminiKey !== 'MY_GEMINI_API_KEY') {
    try {
      const ai = createGeminiClient(geminiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction: systemInstruction,
        tools: useSearchGrounding ? [{ type: 'google_search' }] : undefined,
        store: false,
      });
      const out = (interaction.output_text || '').trim();
      logAiUsage({
        providerId: 'gemini',
        taskType,
        modelName: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        tokensUsed: Math.ceil((prompt.length + out.length) / 4),
        costUsd: 0.0004,
        status: 'success',
      });
      return { ok: true, text: out, provider: 'gemini' };
    } catch (err) {
      logAiUsage({
        providerId: 'gemini',
        taskType,
        modelName: 'gemini-4-hydrogen',
        latencyMs: Date.now() - startedAt,
        tokensUsed: 0,
        costUsd: 0,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Gemini call failed',
      });
    }
  }

  if (openaiKey && openaiKey !== 'MY_OPENAI_API_KEY') {
    try {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const out = (json.choices?.[0]?.message?.content || '').trim();
        logAiUsage({
          providerId: 'openai',
          taskType,
          modelName: 'gpt-4o-mini',
          latencyMs: Date.now() - startedAt,
          tokensUsed: Math.ceil((prompt.length + out.length) / 4),
          costUsd: 0.0005,
          status: 'success',
        });
        return { ok: true, text: out, provider: 'openai' };
      }
    } catch {
      // fall through
    }
  }

  if (anthropicKey && anthropicKey !== 'MY_ANTHROPIC_API_KEY') {
    try {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1200,
          system: systemInstruction,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { content?: Array<{ text?: string }> };
        const out = (json.content?.[0]?.text || '').trim();
        logAiUsage({
          providerId: 'anthropic',
          taskType,
          modelName: 'claude-sonnet-4-20250514',
          latencyMs: Date.now() - startedAt,
          tokensUsed: Math.ceil((prompt.length + out.length) / 4),
          costUsd: 0.001,
          status: 'success',
        });
        return { ok: true, text: out, provider: 'anthropic' };
      }
    } catch {
      // fall through
    }
  }

  return {
    ok: false,
    text: '',
    provider: 'deterministic_local',
    error: 'No external AI key configured or available; deterministic local engine used.',
  };
}

// ============================================================================
// AGENT 1 & 8: AnalyticsAgent + Command Center Telemetry (100% Real DB Data)
// ============================================================================
export function getGrowthCommandOverview() {
  initGrowthCommandTables();
  const todayRadar = computeMoneyRadarSummary({ range: 'today' });
  const weekRadar = computeMoneyRadarSummary({ range: '7d' });
  const monthRadar = computeMoneyRadarSummary({ range: '30d' });

  // Visitor & geographic breakdown from real user_events
  const returningRows = db
    .prepare(
      `SELECT COUNT(*) as c FROM (
         SELECT session_id, COUNT(DISTINCT date(created_at)) as active_days
         FROM user_events
         WHERE created_at >= datetime('now', '-30 days')
         GROUP BY session_id
         HAVING active_days > 1
       )`
    )
    .get() as { c: number };

  const countriesRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(TRIM(country), ''), 'Ethiopia') as country,
              COUNT(DISTINCT session_id) as visitors,
              COUNT(*) as events
       FROM user_events
       WHERE created_at >= datetime('now', '-30 days')
       GROUP BY country
       ORDER BY visitors DESC
       LIMIT 12`
    )
    .all() as Array<{ country: string; visitors: number; events: number }>;

  const topCategories = db
    .prepare(
      `SELECT COALESCE(NULLIF(e.category_slug, ''), p.category_slug, 'general') as resolved_slug,
              COALESCE(c.name_en, e.category_slug, 'General') as category_name,
              COUNT(*) as hits
       FROM user_events e
       LEFT JOIN products p ON p.id = e.product_id
       LEFT JOIN categories c ON c.slug = COALESCE(NULLIF(e.category_slug, ''), p.category_slug)
       WHERE e.created_at >= datetime('now', '-30 days')
       GROUP BY resolved_slug
       ORDER BY hits DESC
       LIMIT 10`
    )
    .all()
    .map((r: any) => ({ category_slug: r.resolved_slug, category_name: r.category_name, hits: r.hits })) as Array<{
    category_slug: string;
    category_name: string;
    hits: number;
  }>;

  const topPages = db
    .prepare(
      `SELECT COALESCE(NULLIF(page_path, ''), '/') as page_path,
              COUNT(*) as views,
              COUNT(DISTINCT session_id) as unique_visitors
       FROM user_events
       WHERE event_type = 'page_view' AND created_at >= datetime('now', '-30 days')
       GROUP BY page_path
       ORDER BY views DESC
       LIMIT 10`
    )
    .all() as Array<{ page_path: string; views: number; unique_visitors: number }>;

  const sellerCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller'").get() as { c: number }).c;
  const buyerCount = (db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'buyer'").get() as { c: number }).c;
  const activeProducts = (
    db.prepare("SELECT COUNT(*) as c FROM products WHERE approval_status = 'approved'").get() as { c: number }
  ).c;
  const paidOrders = (
    db.prepare("SELECT COUNT(*) as c, COALESCE(SUM(total_etb), 0) as gmv FROM orders WHERE payment_status = 'paid'").get() as {
      c: number;
      gmv: number;
    }
  );
  const totalOrders = (db.prepare('SELECT COUNT(*) as c FROM orders').get() as { c: number }).c;
  const inquiriesCount = (db.prepare('SELECT COUNT(*) as c FROM inquiries').get() as { c: number }).c;
  const rfqsCount = (db.prepare('SELECT COUNT(*) as c FROM wholesale_rfqs').get() as { c: number }).c;

  // Real Traffic Sources (Google organic vs social referral)
  const trafficSources30d = weekRadar.trafficSources.length > 0 ? monthRadar.trafficSources : todayRadar.trafficSources;
  const googleOrganicVisitors = trafficSources30d.find((s) => s.source === 'Google Organic Search')?.visitors || 0;
  const socialReferralVisitors = trafficSources30d
    .filter((s) => ['Facebook', 'TikTok', 'Telegram', 'Referral Websites'].includes(s.source))
    .reduce((sum: number, s) => sum + s.visitors, 0);

  const searches30d = monthRadar.searchIntelligence.totalSearches || 0;
  const searchToInquiryRatePct =
    searches30d > 0 ? Number((((inquiriesCount + rfqsCount) / searches30d) * 100).toFixed(1)) : 0;

  // Revenue Ledger (Verified earned revenue only — excludes unpaid invoices)
  const revenueByStream = db
    .prepare(
      `SELECT source, COALESCE(SUM(amount_etb), 0) as total_etb, COUNT(*) as entries
       FROM revenue_ledger
       GROUP BY source
       ORDER BY total_etb DESC`
    )
    .all() as Array<{ source: string; total_etb: number; entries: number }>;

  const verifiedRevenueTotalEtb = revenueByStream.reduce((s, r) => s + Number(r.total_etb || 0), 0);
  const advertisingRevenueEtb = revenueByStream
    .filter((r) => ['featured_listing', 'sponsored_ad', 'sponsor_package', 'banner_ad'].includes(r.source))
    .reduce((s, r) => s + Number(r.total_etb || 0), 0);
  const affiliateRevenueEtb = revenueByStream
    .filter((r) => r.source === 'affiliate_referral')
    .reduce((s, r) => s + Number(r.total_etb || 0), 0);

  const sponsorshipPipelineRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as pipeline_etb, COUNT(*) as deals
       FROM sponsor_agreements_invoices
       WHERE payment_status IN ('unpaid', 'pending_verification') AND agreement_status != 'cancelled'`
    )
    .get() as { pipeline_etb: number; deals: number };

  const affiliateClicksTotal = (db.prepare('SELECT COUNT(*) as c FROM affiliate_clicks').get() as { c: number }).c;

  const integrations = {
    geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    openaiConfigured: Boolean((process.env.OPENAI_API_KEY || '').trim()),
    anthropicConfigured: Boolean((process.env.ANTHROPIC_API_KEY || '').trim()),
    resendEmailConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
    ga4Configured: Boolean((process.env.GA_MEASUREMENT_ID || '').trim()),
    gscConfigured: Boolean((process.env.GOOGLE_SITE_VERIFICATION || '').trim()),
    chapaConfigured: Boolean((process.env.CHAPA_SECRET_KEY || '').trim()),
    stripeConfigured: Boolean((process.env.STRIPE_SECRET_KEY || '').trim()),
    socialWebhookConfigured: Boolean((process.env.SOCIAL_PUBLISH_WEBHOOK_URL || '').trim()),
    telegramBotConfigured: Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim() && (process.env.TELEGRAM_CHANNEL_ID || '').trim()),
  };

  return {
    visitors: {
      daily: todayRadar.liveVisitors.uniqueVisitorsToday,
      weekly: weekRadar.liveVisitors.uniqueVisitorsInRange,
      monthly: monthRadar.liveVisitors.uniqueVisitorsInRange,
      sessionsMonthly: monthRadar.liveVisitors.totalSessionsInRange,
      pageViewsMonthly: monthRadar.liveVisitors.totalPageViewsInRange,
      returningVisitors30d: Math.max(returningRows.c, monthRadar.liveVisitors.returningVisitors),
      activeNow: todayRadar.liveVisitors.activeNow,
      googleOrganicVisitors30d: googleOrganicVisitors,
      socialReferralVisitors30d: socialReferralVisitors,
      cities: monthRadar.geography.ethiopiaCities,
      countries: countriesRows,
      trafficSources: trafficSources30d,
    },
    searchAndCatalog: {
      mostSearched: monthRadar.searchIntelligence.topPhrases.map((p) => ({
        query: p.phrase,
        searches: p.searches,
      })),
      zeroResultSearches: monthRadar.searchIntelligence.zeroResultSearches,
      topCategories,
      topPages,
      searchToInquiryRatePct,
      totalInquiries: inquiriesCount,
      totalRfqs: rfqsCount,
    },
    commerceAndRevenue: {
      sellerRegistrations: sellerCount,
      buyerRegistrations: buyerCount,
      activeProductListings: activeProducts,
      totalOrders,
      paidOrdersCount: paidOrders.c,
      paidGmvEtb: paidOrders.gmv,
      advertisingRevenueEtb,
      sponsorshipPipelineEtb: sponsorshipPipelineRow.pipeline_etb,
      sponsorshipPipelineDeals: sponsorshipPipelineRow.deals,
      affiliateClicksTotal,
      affiliateRevenueEtb,
      verifiedTotalRevenueEtb: verifiedRevenueTotalEtb,
      revenueByStream,
    },
    automationState: getGrowthAutomationState(),
    integrations,
  };
}

// ============================================================================
// AGENT 2: TrafficAgent & SEOAgent (Real Search Gaps, Audit, Landing Guides)
// ============================================================================
export const TrafficAndSEOAgent = {
  inspectTechnicalAndContentGaps() {
    initGrowthCommandTables();
    const zeroResult = db
      .prepare(
        `SELECT query_text as query, COUNT(*) as count
         FROM user_events
         WHERE event_type = 'search' AND query_text != '' AND COALESCE(search_results_count, 0) = 0
         GROUP BY lower(query_text)
         ORDER BY count DESC
         LIMIT 15`
      )
      .all() as Array<{ query: string; count: number }>;

    const topSearches = db
      .prepare(
        `SELECT query_text as query, COUNT(*) as count
         FROM user_events
         WHERE event_type = 'search' AND query_text != ''
         GROUP BY lower(query_text)
         ORDER BY count DESC
         LIMIT 20`
      )
      .all() as Array<{ query: string; count: number }>;

    const missingMetadataProducts = db
      .prepare(
        `SELECT id, slug, title, category_slug, city, views,
                CASE WHEN description IS NULL OR length(trim(description)) < 40 THEN 1 ELSE 0 END as needs_description,
                CASE WHEN title_am IS NULL OR trim(title_am) = '' THEN 1 ELSE 0 END as needs_amharic,
                CASE WHEN image_url IS NULL OR trim(image_url) = '' THEN 1 ELSE 0 END as needs_image
         FROM products
         WHERE approval_status = 'approved'
           AND (length(trim(COALESCE(description, ''))) < 40 OR trim(COALESCE(title_am, '')) = '' OR trim(COALESCE(image_url, '')) = '')
         ORDER BY views DESC
         LIMIT 25`
      )
      .all();

    const lowViewPages = db
      .prepare(
        `SELECT id, slug, title, category_slug, city, price_etb, views
         FROM products
         WHERE approval_status = 'approved'
         ORDER BY views ASC, id DESC
         LIMIT 12`
      )
      .all();

    const categoryInventory = db
      .prepare(
        `SELECT c.slug, c.name_en, c.name_am, COUNT(p.id) as listing_count
         FROM categories c
         LEFT JOIN products p ON p.category_slug = c.slug AND p.approval_status = 'approved'
         GROUP BY c.slug
         ORDER BY listing_count ASC, c.name_en ASC`
      )
      .all() as Array<{ slug: string; name_en: string; name_am: string; listing_count: number }>;

    const approvedGuides = db
      .prepare(
        `SELECT content_id, title, title_am, slug, target_city, target_category, approval_status, created_at
         FROM fie_content_drafts
         ORDER BY id DESC
         LIMIT 25`
      )
      .all();

    return {
      zeroResultSearches: zeroResult,
      topSearches,
      missingMetadataProducts,
      lowTrafficListings: lowViewPages,
      undersuppliedCategories: categoryInventory.slice(0, 8),
      guidesAndDrafts: approvedGuides,
    };
  },

  async generateLandingGuideDraft(params: {
    targetCategory: string;
    targetCity: string;
    focusKeyword?: string;
    actorUserId?: number | null;
  }) {
    initGrowthCommandTables();
    const catSlug = (params.targetCategory || 'electronics-gadgets').trim();
    const city = (params.targetCity || 'Addis Ababa').trim();
    const catRow = db.prepare('SELECT name_en, name_am FROM categories WHERE slug = ?').get(catSlug) as
      | { name_en: string; name_am: string }
      | undefined;

    const matchingProducts = db
      .prepare(
        `SELECT id, slug, title, title_am, price_etb, city
         FROM products
         WHERE approval_status = 'approved' AND (category_slug = ? OR city LIKE ?)
         ORDER BY is_featured DESC, views DESC
         LIMIT 6`
      )
      .all(catSlug, `%${city}%`) as Array<{
      id: number;
      slug: string;
      title: string;
      title_am: string;
      price_etb: number;
      city: string;
    }>;

    const catName = catRow?.name_en || catSlug.replace(/-/g, ' ');
    const slugBase = `${catSlug}-${city.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-guide`;
    const uniqueSlug = `${slugBase}-${Date.now().toString().slice(-4)}`;
    const focusKw = (params.focusKeyword || `${catName} in ${city} Ethiopia`).trim();

    const fallbackTitle = `${catName} in ${city}: Verified Buyer & Wholesale Price Guide`;
    const fallbackTitleAm = `${catRow?.name_am || catName} በ${city} — የተረጋገጠ የገበያ መመሪያ`;
    const internalLinksList = matchingProducts
      .map((p) => `- [${p.title}](/product/${p.slug || p.id}) (${p.price_etb > 0 ? `${Math.round(p.price_etb).toLocaleString()} ETB` : 'Call for Price'})`)
      .join('\n');

    const fallbackBodyEn =
      `Looking to buy or source ${catName} in ${city}, Ethiopia? FINDIT ETHIO lists ${matchingProducts.length} active verified options with transparent ETB pricing, Cash on Delivery inspection, and Telebirr/CBE support.\n\n` +
      `### Available Verified Listings\n${internalLinksList || 'Browse the live category directory for current verified listings.'}\n\n` +
      `### Buyer & B2B Checklist\n1. Compare retail ETB pricing alongside wholesale MOQ quotes.\n2. Confirm pickup or regional bus/courier delivery in ${city}.\n3. Use Telebirr escrow or inspect goods on delivery before releasing funds.`;

    const fallbackBodyAm =
      `በ${city} ውስጥ ${catRow?.name_am || catName} መግዛት ወይም በጅምላ ማግኘት ይፈልጋሉ? በFINDIT ETHIO የተረጋገጡ ሻጮችን ዋጋ በብር (ETB) ያነጻጽሩ፣ በቴሌብር ወይም ሲደርስ ክፍያ በደህንነት ይግዙ።`;

    let title = fallbackTitle;
    let titleAm = fallbackTitleAm;
    let bodyEn = fallbackBodyEn;
    let bodyAm = fallbackBodyAm;
    let keywords = `${focusKw}, ${catName} Ethiopia, buy ${catSlug} ${city}, FINDIT ETHIO`;

    const aiRes = await callConfiguredAiText(
      'seo_landing_guide',
      'You are an Ethiopian & global e-commerce SEO director. Never invent product listings or fake prices. Use only the provided products. Return valid JSON only.',
      `Write an original, high-intent English + Amharic buyer guide for "${focusKw}".
Verified inventory available: ${JSON.stringify(matchingProducts)}.
Return JSON: {"title":"<=68 chars","title_am":"Amharic headline","body_en":"3 concise structured paragraphs including markdown internal links to /product/<slug> and /category/${catSlug}","body_am":"2 helpful Amharic buyer paragraphs","seo_keywords":"comma separated keywords"}`
    );

    if (aiRes.ok && aiRes.text) {
      const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = safeJsonParse<Record<string, string>>(cleaned, {});
      if (parsed.title) title = parsed.title.slice(0, 140);
      if (parsed.title_am) titleAm = parsed.title_am.slice(0, 180);
      if (parsed.body_en) bodyEn = parsed.body_en.slice(0, 4000);
      if (parsed.body_am) bodyAm = parsed.body_am.slice(0, 3000);
      if (parsed.seo_keywords) keywords = parsed.seo_keywords.slice(0, 300);
    }

    const contentId = `GUIDE-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO fie_content_drafts
         (content_id, content_type, title, title_am, slug, target_city, target_category, body_en, body_am, seo_keywords, approval_status)
       VALUES (?, 'seo_landing_guide', ?, ?, ?, ?, ?, ?, ?, ?, 'pending_approval')`
    ).run(contentId, title, titleAm, uniqueSlug, city, catSlug, bodyEn, bodyAm, keywords);

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key IN ('TrafficAgent', 'SEOAgent')`
    ).run(`Generated SEO guide draft "${title}" for ${city}`);

    logGrowthAudit({
      actorUserId: params.actorUserId,
      actorRole: 'admin',
      agentName: 'SEOAgent',
      action: 'create_seo_guide_draft',
      targetType: 'fie_content_drafts',
      targetId: contentId,
      details: { title, slug: uniqueSlug, city, catSlug },
    });

    return { contentId, slug: uniqueSlug, title, titleAm, approvalStatus: 'pending_approval' };
  },
};

// ============================================================================
// AGENT 3: SponsorDiscoveryAgent (Real Public Research + Deduplication + CRM)
// ============================================================================
export const SponsorDiscoveryAgent = {
  listProspects(filters?: { sector?: string; status?: string; q?: string }): SponsorProspect[] {
    initGrowthCommandTables();
    let sql = 'SELECT * FROM sponsor_prospects WHERE 1=1';
    const args: unknown[] = [];
    if (filters?.sector && filters.sector !== 'All') {
      sql += ' AND sector_category = ?';
      args.push(filters.sector);
    }
    if (filters?.status && filters.status !== 'All') {
      sql += ' AND contact_status = ?';
      args.push(filters.status);
    }
    if (filters?.q && filters.q.trim()) {
      sql += ' AND (company_name LIKE ? OR sector_category LIKE ? OR country LIKE ? OR advertising_opportunity LIKE ?)';
      const pat = `%${filters.q.trim()}%`;
      args.push(pat, pat, pat, pat);
    }
    sql += ' ORDER BY commercial_fit_score DESC, id DESC LIMIT 150';
    return db.prepare(sql).all(...args) as SponsorProspect[];
  },

  async discoverProspects(params: { sector: string; country?: string; actorUserId?: number | null }) {
    initGrowthCommandTables();
    const sector = (params.sector || 'Electronics & Smartphone Distributors').trim();
    const country = (params.country || 'Ethiopia').trim();

    const aiRes = await callConfiguredAiText(
      'sponsor_discovery_agent',
      'You are an advertising partnerships researcher. Identify real, publicly established companies in the requested industry and country that legitimately buy B2B or consumer advertising. NEVER invent contact emails or phone numbers. Leave contact_email empty unless publicly verified directly from official search citations.',
      `Find 4 well-known, publicly operating companies in "${sector}" serving "${country}" (local or international brands).
Return valid JSON array only: [{"company_name":"","official_website":"https://...","contact_email":"","partnership_contact":"role or public URL","advertising_opportunity":"specific fit for marketplace buyers","suggested_package_slug":"starter|growth|premium|global_partner","commercial_fit_score":75,"evidence_note":"why publicly relevant"}]`,
      true
    );

    type DiscoveredRow = {
      company_name?: string;
      official_website?: string;
      contact_email?: string;
      partnership_contact?: string;
      advertising_opportunity?: string;
      suggested_package_slug?: string;
      commercial_fit_score?: number;
      evidence_note?: string;
    };

    let candidates: DiscoveredRow[] = [];
    if (aiRes.ok && aiRes.text) {
      const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = safeJsonParse<DiscoveredRow[]>(cleaned, []);
      if (Array.isArray(parsed)) candidates = parsed;
    }

    const fallbackPool: Record<string, DiscoveredRow[]> = {
      'Telecommunications companies': [
        {
          company_name: 'Ethio Telecom Wholesale & Enterprise',
          official_website: 'https://www.ethiotelecom.et',
          partnership_contact: 'Verify via Corporate Enterprise Portal',
          advertising_opportunity: 'Sponsored SME cloud, fiber & digital payment promotion',
          suggested_package_slug: 'premium',
          commercial_fit_score: 90,
          evidence_note: 'Established Ethiopian national telecom provider.',
        },
      ],
      'Banks and financial institutions': [
        {
          company_name: 'Dashen Bank S.C.',
          official_website: 'https://dashenbanksc.com',
          partnership_contact: 'Verify via Dashen Corporate Communications',
          advertising_opportunity: 'Amole digital wallet & SME trade credit placement',
          suggested_package_slug: 'growth',
          commercial_fit_score: 88,
          evidence_note: 'Major Ethiopian commercial bank with merchant payment ecosystem.',
        },
        {
          company_name: 'Bank of Abyssinia (Apollo)',
          official_website: 'https://www.bankofabyssinia.com',
          partnership_contact: 'Verify via Bank of Abyssinia Marketing Desk',
          advertising_opportunity: 'Digital banking & importer finance banner sponsorship',
          suggested_package_slug: 'growth',
          commercial_fit_score: 86,
          evidence_note: 'Leading digital banking & trade finance institution in Ethiopia.',
        },
      ],
      'Universities and educational institutions': [
        {
          company_name: 'Addis Ababa University Innovation & Career Center',
          official_website: 'https://www.aau.edu.et',
          partnership_contact: 'Verify via University External Relations',
          advertising_opportunity: 'Graduate hiring & verified training promotion on /jobs and /learn',
          suggested_package_slug: 'starter',
          commercial_fit_score: 82,
          evidence_note: 'Public flagship Ethiopian higher education institution.',
        },
      ],
      'Fashion and beauty brands': [
        {
          company_name: 'SoleRebels Footwear Ethiopia',
          official_website: 'https://www.solerebels.com',
          partnership_contact: 'Verify via official website contact page',
          advertising_opportunity: 'Featured Made-in-Ethiopia artisan footwear & export showcase',
          suggested_package_slug: 'starter',
          commercial_fit_score: 85,
          evidence_note: 'Globally recognized Ethiopian artisan footwear exporter.',
        },
      ],
    };

    if (candidates.length === 0) {
      candidates = fallbackPool[sector] || [
        {
          company_name: `${country} ${sector} Association Partner`,
          official_website: '',
          partnership_contact: 'Add verified official domain & contact before outreach',
          advertising_opportunity: `Sponsored directory placement inside FINDIT ETHIO ${sector}`,
          suggested_package_slug: 'starter',
          commercial_fit_score: 72,
          evidence_note: 'Local category template queued for manual contact verification (no external key configured).',
        },
      ];
    }

    let inserted = 0;
    let duplicates = 0;

    for (const c of candidates) {
      const name = String(c.company_name || '').trim();
      if (!name || name.length < 3) continue;
      const exists = db
        .prepare('SELECT id FROM sponsor_prospects WHERE lower(company_name) = lower(?)')
        .get(name) as { id: number } | undefined;
      if (exists) {
        duplicates += 1;
        continue;
      }

      const safeWebsite = String(c.official_website || '').startsWith('http') ? String(c.official_website) : '';
      const safeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c.contact_email || '').trim())
        ? String(c.contact_email).trim()
        : '';
      const validPkg = ['starter', 'growth', 'premium', 'global_partner'].includes(String(c.suggested_package_slug || ''))
        ? String(c.suggested_package_slug)
        : 'growth';

      db.prepare(
        `INSERT INTO sponsor_prospects (
          prospect_uid, company_name, official_website, contact_email, partnership_contact,
          sector_category, country, advertising_opportunity, suggested_package_slug,
          commercial_fit_score, research_source, evidence_note, contact_status, unsubscribe_token
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'researched', ?)`
      ).run(
        `SPR-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        name.slice(0, 140),
        safeWebsite.slice(0, 300),
        safeEmail.slice(0, 160),
        String(c.partnership_contact || 'Verify official corporate email').slice(0, 180),
        sector.slice(0, 80),
        country.slice(0, 60),
        String(c.advertising_opportunity || '').slice(0, 400),
        validPkg,
        Math.min(99, Math.max(40, Number(c.commercial_fit_score || 75))),
        aiRes.ok ? 'Gemini Google Search Grounding' : 'Public Sector Template (Unverified Contact)',
        String(c.evidence_note || '').slice(0, 400),
        crypto.randomBytes(12).toString('hex')
      );
      inserted += 1;
    }

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key = 'SponsorDiscoveryAgent'`
    ).run(`Added ${inserted} prospects (${duplicates} duplicates skipped) in ${sector}`);

    logGrowthAudit({
      actorUserId: params.actorUserId,
      actorRole: 'admin',
      agentName: 'SponsorDiscoveryAgent',
      action: 'discover_prospects',
      targetType: 'sponsor_prospects',
      targetId: sector,
      details: { sector, country, inserted, duplicates, provider: aiRes.provider },
    });

    return { inserted, duplicates, provider: aiRes.provider };
  },

  async prepareOutreachDraft(prospectId: number, baseUrl: string, actorUserId?: number | null) {
    initGrowthCommandTables();
    const prospect = db.prepare('SELECT * FROM sponsor_prospects WHERE id = ?').get(prospectId) as
      | SponsorProspect
      | undefined;
    if (!prospect) throw new Error('Prospect not found.');
    if (prospect.unsubscribed) throw new Error('Prospect has opted out / unsubscribed.');

    const overview = getGrowthCommandOverview();
    const pkg = db.prepare('SELECT * FROM sponsorship_packages WHERE slug = ?').get(prospect.suggested_package_slug) as
      | SponsorshipPackage
      | undefined;

    const realVisitors30d = overview.visitors.monthly;
    const realSearches30d = overview.searchAndCatalog.mostSearched.reduce(
      (s: number, r: { query: string; searches: number }) => s + r.searches,
      0
    );
    const activeListings = overview.commerceAndRevenue.activeProductListings;

    const unsubUrl = `${baseUrl}/api/sponsors/unsubscribe?token=${encodeURIComponent(prospect.unsubscribe_token)}`;
    const defaultSubject = `Sponsorship Partnership: ${prospect.company_name} × FINDIT ETHIO (${prospect.sector_category})`;
    const defaultDraft =
      `Hello ${prospect.company_name} Partnerships Team,\n\n` +
      `We are reaching out from FINDIT ETHIO (${baseUrl}), an Ethiopian and global bilingual marketplace connecting verified buyers, B2B importers, and businesses across ${activeListings} active catalog listings and ${overview.visitors.cities.length} Ethiopian cities.\n\n` +
      `Opportunity for ${prospect.company_name}: ${prospect.advertising_opportunity || `Featured placement in ${prospect.sector_category}`}.\n` +
      `• Recommended Tier: ${pkg ? `${pkg.name} (${pkg.price_etb.toLocaleString()} ETB / ${pkg.duration_days} days)` : 'Growth Sponsor'}\n` +
      `• Observed Platform Metrics (30d): ${realVisitors30d} unique tracked visitors, ${realSearches30d} recorded searches.\n\n` +
      `Reply to review our rate card or schedule a brief introduction.\n\n` +
      `Best regards,\nFINDIT ETHIO Partnerships Desk\nAddis Ababa, Ethiopia | Support: 0716904480\n\n` +
      `Opt out of sponsorship emails: ${unsubUrl}`;

    let subject = defaultSubject;
    let draftBody = defaultDraft;

    const aiRes = await callConfiguredAiText(
      'sponsor_outreach_draft',
      'Write a respectful, compliant, concise B2B sponsorship outreach email. NEVER exaggerate traffic numbers or claim prior interest. Use strictly the real metrics supplied and preserve the unsubscribe URL verbatim.',
      `Prospect: ${prospect.company_name} (${prospect.sector_category}, ${prospect.country})
Opportunity: ${prospect.advertising_opportunity}
Real 30-day unique visitors: ${realVisitors30d}, active listings: ${activeListings}
Package: ${pkg?.name || 'Growth Sponsor'} (${pkg?.price_etb || 35000} ETB)
Required unsubscribe footer link: ${unsubUrl}
Return JSON: {"subject":"","body":""}`
    );

    if (aiRes.ok && aiRes.text) {
      const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = safeJsonParse<{ subject?: string; body?: string }>(cleaned, {});
      if (parsed.subject) subject = parsed.subject.slice(0, 160);
      if (parsed.body) {
        draftBody = parsed.body.includes(unsubUrl) ? parsed.body : `${parsed.body}\n\nOpt out: ${unsubUrl}`;
      }
    }

    db.prepare(
      `UPDATE sponsor_prospects
       SET outreach_subject = ?, outreach_draft = ?, contact_status = 'draft_awaiting_approval', updated_at = datetime('now')
       WHERE id = ?`
    ).run(subject, draftBody, prospectId);

    logGrowthAudit({
      actorUserId,
      actorRole: 'admin',
      agentName: 'SponsorSalesAgent',
      action: 'draft_outreach_awaiting_approval',
      targetType: 'sponsor_prospects',
      targetId: String(prospectId),
      details: { company: prospect.company_name },
    });

    return { subject, draftBody, status: 'draft_awaiting_approval' };
  },
};

// ============================================================================
// AGENT 4 & 6: SponsorSalesAgent & RevenueAgent (Packages, Proposals, Invoices)
// ============================================================================
export const SponsorSalesAndRevenueAgent = {
  getMediaKitAndRateCard() {
    initGrowthCommandTables();
    const overview = getGrowthCommandOverview();
    const packages = db
      .prepare('SELECT * FROM sponsorship_packages ORDER BY tier_order ASC')
      .all() as SponsorshipPackage[];

    return {
      generatedAt: new Date().toISOString(),
      verifiedAudienceSnapshot: {
        uniqueVisitorsDaily: overview.visitors.daily,
        uniqueVisitorsWeekly: overview.visitors.weekly,
        uniqueVisitorsMonthly: overview.visitors.monthly,
        pageViewsMonthly: overview.visitors.pageViewsMonthly,
        activeListings: overview.commerceAndRevenue.activeProductListings,
        topCities: overview.visitors.cities.slice(0, 5),
        topSearchedKeywords: overview.searchAndCatalog.mostSearched.slice(0, 5),
        note: 'All audience figures reflect live recorded telemetry in FINDIT Money Radar.',
      },
      packages: packages.map((p) => ({
        ...p,
        features: safeJsonParse<string[]>(p.features_json, []),
      })),
    };
  },

  createProposalAndInvoice(params: {
    prospectId?: number | null;
    companyName: string;
    contactEmail: string;
    packageSlug: string;
    paymentMethod?: string;
    actorUserId?: number | null;
  }) {
    initGrowthCommandTables();
    const pkg = db.prepare('SELECT * FROM sponsorship_packages WHERE slug = ?').get(params.packageSlug) as
      | SponsorshipPackage
      | undefined;
    if (!pkg) throw new Error('Sponsorship package not found.');

    const overview = getGrowthCommandOverview();
    const invNum = `FE-SPN-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const proposalText =
      `SPONSORSHIP PROPOSAL & AGREEMENT DRAFT (${invNum})\n` +
      `Prepared For: ${params.companyName}\n` +
      `Package: ${pkg.name} — ${pkg.price_etb.toLocaleString()} ETB (~$${pkg.price_usd} USD) for ${pkg.duration_days} days\n` +
      `Scope: ${pkg.placement_scope}\n` +
      `Actual Platform Telemetry Snapshot: ${overview.visitors.monthly} monthly unique visitors · ${overview.commerceAndRevenue.activeProductListings} verified listings · Bilingual EN/Amharic coverage.\n` +
      `Payment Terms: Unpaid proposals do not activate ad inventory until payment is confirmed via Telebirr, CBE, or Chapa/Stripe.`;

    const result = db
      .prepare(
        `INSERT INTO sponsor_agreements_invoices
           (invoice_number, prospect_id, company_name, contact_email, package_slug, package_name,
            amount_etb, amount_usd, duration_days, proposal_text, agreement_status, payment_status, payment_method)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', 'unpaid', ?)`
      )
      .run(
        invNum,
        params.prospectId ?? null,
        params.companyName.trim().slice(0, 140),
        params.contactEmail.trim().slice(0, 160),
        pkg.slug,
        pkg.name,
        pkg.price_etb,
        pkg.price_usd,
        pkg.duration_days,
        proposalText,
        params.paymentMethod || 'telebirr_or_bank'
      );

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key = 'SponsorSalesAgent'`
    ).run(`Created proposal invoice ${invNum} for ${params.companyName}`);

    logGrowthAudit({
      actorUserId: params.actorUserId,
      actorRole: 'admin',
      agentName: 'SponsorSalesAgent',
      action: 'create_sponsor_invoice',
      targetType: 'sponsor_agreements_invoices',
      targetId: invNum,
      details: { companyName: params.companyName, packageSlug: pkg.slug, amountEtb: pkg.price_etb },
    });

    return { id: Number(result.lastInsertRowid), invoiceNumber: invNum, proposalText };
  },

  markInvoicePaid(invoiceId: number, paymentReference: string, actorUserId?: number | null) {
    initGrowthCommandTables();
    const inv = db.prepare('SELECT * FROM sponsor_agreements_invoices WHERE id = ?').get(invoiceId) as
      | SponsorAgreementInvoice
      | undefined;
    if (!inv) throw new Error('Invoice not found.');
    if (inv.payment_status === 'paid') {
      return { alreadyPaid: true, invoice: inv };
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE sponsor_agreements_invoices
         SET agreement_status = 'signed', payment_status = 'paid', payment_reference = ?, paid_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(paymentReference.trim().slice(0, 100) || `VERIFIED-${inv.invoice_number}`, invoiceId);

      db.prepare(
        `UPDATE sponsorship_packages SET slots_used = slots_used + 1, updated_at = datetime('now') WHERE slug = ?`
      ).run(inv.package_slug);

      if (inv.prospect_id) {
        db.prepare(
          `UPDATE sponsor_prospects SET contact_status = 'converted', updated_at = datetime('now') WHERE id = ?`
        ).run(inv.prospect_id);
      }

      db.prepare(
        `INSERT INTO revenue_ledger (source, reference_id, amount_etb, description)
         VALUES ('sponsor_package', ?, ?, ?)`
      ).run(inv.invoice_number, inv.amount_etb, `${inv.package_name} paid by ${inv.company_name}`);
    });
    tx();

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key = 'RevenueAgent'`
    ).run(`Verified paid sponsor invoice ${inv.invoice_number} (+${inv.amount_etb} ETB)`);

    logGrowthAudit({
      actorUserId,
      actorRole: 'admin',
      agentName: 'RevenueAgent',
      action: 'verify_paid_sponsor_invoice',
      targetType: 'sponsor_agreements_invoices',
      targetId: inv.invoice_number,
      details: { amountEtb: inv.amount_etb, paymentReference },
    });

    return { alreadyPaid: false, invoiceNumber: inv.invoice_number, amountEtb: inv.amount_etb };
  },
};

// ============================================================================
// AGENT 5: ContentAgent (Multi-Channel Marketing Studio)
// ============================================================================
export const ContentStudioAgent = {
  async generateAsset(params: {
    channel: MarketingStudioAsset['channel'];
    topicOrFocus?: string;
    productId?: number | null;
    targetLanguage?: 'en' | 'am' | 'bilingual';
    baseUrl: string;
    actorUserId?: number | null;
  }) {
    initGrowthCommandTables();
    const prod = params.productId
      ? (db
          .prepare('SELECT id, slug, title, title_am, price_etb, city, category_slug FROM products WHERE id = ?')
          .get(params.productId) as
          | { id: number; slug: string; title: string; title_am: string; price_etb: number; city: string; category_slug: string }
          | undefined)
      : (db
          .prepare('SELECT id, slug, title, title_am, price_etb, city, category_slug FROM products WHERE approval_status = \'approved\' ORDER BY is_featured DESC, views DESC LIMIT 1')
          .get() as
          | { id: number; slug: string; title: string; title_am: string; price_etb: number; city: string; category_slug: string }
          | undefined);

    const lang = params.targetLanguage || 'bilingual';
    const focus = (params.topicOrFocus || prod?.title || 'Verified Ethiopian Marketplace Deals').trim();
    const ctaUrl = prod ? `${params.baseUrl}/product/${prod.slug || prod.id}` : params.baseUrl;
    const priceLabel = prod && prod.price_etb > 0 ? `${Math.round(prod.price_etb).toLocaleString()} ETB` : 'Verified Direct Quote';

    const channelLabels: Record<MarketingStudioAsset['channel'], string> = {
      facebook: 'Facebook Post Campaign',
      instagram: 'Instagram Carousel Caption',
      tiktok_script: 'TikTok 30s Hook Script',
      youtube_shorts: 'YouTube Shorts Script',
      product_ad: 'Product Spotlight Ad Copy',
      banner_copy: 'Homepage Banner Headline & CTA',
      business_intro: 'B2B Partner Introduction',
      seo_article: 'SEO Editorial Article Draft',
      email_campaign: 'Buyer/Seller Email Newsletter',
      weekly_calendar: '7-Day Promotional Calendar',
    };

    const fallbackTitle = `${channelLabels[params.channel]}: ${focus.slice(0, 70)}`;
    const fallbackBody =
      `[${channelLabels[params.channel]} — Pending Admin Approval]\n\n` +
      `Focus: ${focus}\n` +
      (prod ? `Featured Verified Listing: ${prod.title} (${priceLabel} · ${prod.city})\n` : '') +
      `Key Value Props:\n` +
      `• Upfront ETB pricing & Telebirr / Cash on Delivery support\n` +
      `• Direct seller communication across Addis Ababa & Ethiopian regions\n` +
      (lang !== 'en' ? `\nAmharic Copy: በFINDIT ETHIO ላይ የተረጋገጡ ሻጮችን በቀጥታ ያግኙ — ${focus} (${priceLabel})።\n` : '') +
      `\nCall to Action: ${ctaUrl}`;

    let title = fallbackTitle;
    let body = fallbackBody;

    const aiRes = await callConfiguredAiText(
      `content_studio_${params.channel}`,
      'You are FINDIT ETHIO Marketing Director. Create authentic, high-converting marketing assets grounded strictly in verified product details and transparent ETB pricing. Never invent discounts or false claims.',
      `Create a ${channelLabels[params.channel]} in language mode "${lang}" for topic: "${focus}".
Real product context: ${prod ? JSON.stringify(prod) : 'Platform-wide marketplace campaign'}.
CTA URL: ${ctaUrl}.
Return JSON: {"title":"concise asset title","content_body":"ready-to-review copy with hashtags/beats where applicable"}`
    );

    if (aiRes.ok && aiRes.text) {
      const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = safeJsonParse<{ title?: string; content_body?: string }>(cleaned, {});
      if (parsed.title) title = parsed.title.slice(0, 140);
      if (parsed.content_body) body = parsed.content_body.slice(0, 5000);
    }

    const assetUid = `AST-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const res = db
      .prepare(
        `INSERT INTO marketing_studio_assets (asset_uid, channel, title, target_language, product_id, content_body, cta_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')`
      )
      .run(assetUid, params.channel, title, lang, prod?.id ?? null, body, ctaUrl);

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key = 'ContentAgent'`
    ).run(`Drafted ${params.channel} asset ${assetUid}`);

    logGrowthAudit({
      actorUserId: params.actorUserId,
      actorRole: 'admin',
      agentName: 'ContentAgent',
      action: 'create_marketing_asset_draft',
      targetType: 'marketing_studio_assets',
      targetId: assetUid,
      details: { channel: params.channel, title },
    });

    return {
      id: Number(res.lastInsertRowid),
      assetUid,
      title,
      contentBody: body,
      status: 'draft',
    };
  },
};

// ============================================================================
// AGENT 9: Bounded Controlled Automation Scheduler (15m / 1h / daily / weekly / monthly)
// ============================================================================
export async function runScheduledCadence(
  cadence: '15m' | '1h' | 'daily' | 'weekly' | 'monthly',
  triggerSource: 'cron' | 'manual',
  actorUserId?: number | null
): Promise<{ status: string; summary: string; cadence: string }> {
  initGrowthCommandTables();
  const state = getGrowthAutomationState();
  if (state.operatingMode === 'OFF') {
    return { status: 'skipped', summary: 'Operating mode is OFF.', cadence };
  }
  if (triggerSource === 'cron' && !state.schedulerEnabled) {
    return { status: 'skipped', summary: 'Background scheduler disabled by Admin.', cadence };
  }

  const startedAt = Date.now();
  let agentName = 'AnalyticsAgent';
  let summary = '';

  try {
    if (cadence === '15m') {
      agentName = 'CustomerConversionAgent';
      const openInquiries = (db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'open'").get() as { c: number }).c;
      const openRfqs = (db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c: number }).c;
      summary = `Checked conversion queue: ${openInquiries} open inquiries and ${openRfqs} open B2B RFQs ready for seller follow-up.`;
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('last_run_15m', datetime('now'))").run();
    } else if (cadence === '1h') {
      agentName = 'AnalyticsAgent';
      const ov = getGrowthCommandOverview();
      summary = `Hourly pulse: ${ov.visitors.daily} unique visitors today, ${ov.visitors.activeNow} active sessions, ${ov.commerceAndRevenue.verifiedTotalRevenueEtb.toLocaleString()} ETB verified ledger total.`;
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('last_run_1h', datetime('now'))").run();
    } else if (cadence === 'daily') {
      agentName = 'TrafficAgent';
      const gaps = TrafficAndSEOAgent.inspectTechnicalAndContentGaps();
      summary = `Daily SEO & Sponsor check: ${gaps.zeroResultSearches.length} zero-result search gaps, ${gaps.missingMetadataProducts.length} listings needing bilingual/SEO metadata.`;
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('last_run_daily', datetime('now'))").run();
    } else if (cadence === 'weekly') {
      agentName = 'SEOAgent';
      const ov = getGrowthCommandOverview();
      summary = `Weekly Growth Report: ${ov.visitors.weekly} weekly unique visitors, ${ov.visitors.googleOrganicVisitors30d} Google organic sessions (30d), ${ov.commerceAndRevenue.sponsorshipPipelineDeals} open sponsor pipeline deals.`;
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('last_run_weekly', datetime('now'))").run();
    } else {
      agentName = 'RevenueAgent';
      const ov = getGrowthCommandOverview();
      summary = `Monthly Monetization Audit: Verified revenue ${ov.commerceAndRevenue.verifiedTotalRevenueEtb.toLocaleString()} ETB; Ad revenue ${ov.commerceAndRevenue.advertisingRevenueEtb.toLocaleString()} ETB; Pipeline ${ov.commerceAndRevenue.sponsorshipPipelineEtb.toLocaleString()} ETB.`;
      db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('last_run_monthly', datetime('now'))").run();
    }

    db.prepare(
      `UPDATE growth_modular_agents SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = ? WHERE agent_key = ?`
    ).run(summary, agentName);

    db.prepare(
      `INSERT INTO growth_scheduler_logs (cadence, agent_name, status, summary, duration_ms)
       VALUES (?, ?, 'completed', ?, ?)`
    ).run(cadence, agentName, summary, Date.now() - startedAt);

    logGrowthAudit({
      actorUserId,
      actorRole: triggerSource === 'manual' ? 'admin' : 'scheduler',
      agentName,
      action: `scheduler_${cadence}`,
      targetType: 'growth_scheduler_logs',
      targetId: cadence,
      details: { summary, triggerSource },
    });

    return { status: 'completed', summary, cadence };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Scheduler task error';
    db.prepare(
      `INSERT INTO growth_scheduler_logs (cadence, agent_name, status, summary, retry_count, duration_ms)
       VALUES (?, ?, 'failed', ?, 1, ?)`
    ).run(cadence, agentName, errMsg, Date.now() - startedAt);
    return { status: 'failed', summary: errMsg, cadence };
  }
}

let growthCronTimer15m: NodeJS.Timeout | null = null;
let growthCronTimer1h: NodeJS.Timeout | null = null;

export function startGrowthAutomationScheduler(): void {
  initGrowthCommandTables();
  if (!growthCronTimer15m) {
    growthCronTimer15m = setInterval(() => {
      runScheduledCadence('15m', 'cron').catch(() => {});
    }, 15 * 60 * 1000);
  }
  if (!growthCronTimer1h) {
    growthCronTimer1h = setInterval(() => {
      runScheduledCadence('1h', 'cron').catch(() => {});
    }, 60 * 60 * 1000);
  }
}

// ============================================================================
// SECTION G: MY REVENUE DASHBOARD (9 Live Verified DB Metrics + Pending Queue)
// ============================================================================
export function getMyRevenueDashboardSummary() {
  initGrowthCommandTables();

  const todayRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as entries
       FROM revenue_ledger
       WHERE date(created_at) = date('now')`
    )
    .get() as { total: number; entries: number };

  const monthlyRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as entries
       FROM revenue_ledger
       WHERE created_at >= datetime('now', '-30 days')`
    )
    .get() as { total: number; entries: number };

  // Pending payments across all commerce & monetization rails
  const pendingOrders = db
    .prepare(
      `SELECT id, order_number as ref_code, buyer_name as party_name, payment_method, payment_reference, payment_evidence, total_etb as amount_etb, payment_status, created_at
       FROM orders
       WHERE payment_status IN ('pending_verification', 'cod_pending') AND order_status NOT IN ('cancelled', 'refunded')
       ORDER BY id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingSubscriptions = db
    .prepare(
      `SELECT sr.id, sr.payment_reference as ref_code, sr.receipt_number, u.name as party_name, sr.requested_tier, sr.amount_etb, sr.payment_evidence, sr.created_at
       FROM subscription_requests sr
       JOIN users u ON u.id = sr.user_id
       WHERE sr.status = 'pending'
       ORDER BY sr.id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingPromotions = db
    .prepare(
      `SELECT lp.id, lp.payment_reference as ref_code, lp.receipt_number, u.name as party_name, lp.boost_type, lp.amount_etb, lp.payment_evidence, lp.created_at
       FROM listing_promotions lp
       JOIN users u ON u.id = lp.seller_id
       WHERE lp.status = 'pending'
       ORDER BY lp.id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingLeadPacks = db
    .prepare(
      `SELECT lcp.id, lcp.purchase_uid as ref_code, lcp.receipt_number, u.name as party_name, lcp.credits_count, lcp.amount_etb, lcp.payment_reference, lcp.payment_evidence, lcp.created_at
       FROM lead_credit_purchases lcp
       JOIN users u ON u.id = lcp.seller_id
       WHERE lcp.status = 'pending_verification'
       ORDER BY lcp.id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingReceipts = db
    .prepare(
      `SELECT id, receipt_ref as ref_code, partner_name as party_name, tier_name, amount_etb, payment_evidence, created_at
       FROM monetization_receipts
       WHERE status = 'pending_verification'
       ORDER BY id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingSponsorInvoices = db
    .prepare(
      `SELECT id, invoice_number as ref_code, company_name as party_name, package_name, amount_etb, payment_status, created_at
       FROM sponsor_agreements_invoices
       WHERE payment_status IN ('unpaid', 'pending_verification') AND agreement_status != 'cancelled'
       ORDER BY id DESC LIMIT 25`
    )
    .all() as Array<Record<string, any>>;

  const pendingPaymentsQueue = [
    ...pendingOrders.map((r) => ({
      kind: 'order' as const,
      id: r.id,
      refCode: r.ref_code,
      partyName: r.party_name,
      label: `Order (${r.payment_method})`,
      paymentReference: r.payment_reference || '',
      paymentEvidence: r.payment_evidence || '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
    ...pendingSubscriptions.map((r) => ({
      kind: 'subscription' as const,
      id: r.id,
      refCode: r.receipt_number || r.ref_code,
      partyName: r.party_name,
      label: `Seller Plan: ${String(r.requested_tier).toUpperCase()}`,
      paymentReference: r.ref_code || '',
      paymentEvidence: r.payment_evidence || '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
    ...pendingPromotions.map((r) => ({
      kind: 'promotion' as const,
      id: r.id,
      refCode: r.receipt_number || r.ref_code,
      partyName: r.party_name,
      label: `Listing Boost / Profile: ${String(r.boost_type).replace(/_/g, ' ')}`,
      paymentReference: r.ref_code || '',
      paymentEvidence: r.payment_evidence || '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
    ...pendingLeadPacks.map((r) => ({
      kind: 'lead_pack' as const,
      id: r.id,
      refCode: r.receipt_number || r.ref_code,
      partyName: r.party_name,
      label: `Lead Pack (${r.credits_count} Qualified Leads)`,
      paymentReference: r.payment_reference || '',
      paymentEvidence: r.payment_evidence || '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
    ...pendingReceipts.map((r) => ({
      kind: 'monetization_receipt' as const,
      id: r.id,
      refCode: r.ref_code,
      partyName: r.party_name,
      label: `Upgrade Receipt: ${r.tier_name}`,
      paymentReference: r.ref_code || '',
      paymentEvidence: r.payment_evidence || '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
    ...pendingSponsorInvoices.map((r) => ({
      kind: 'sponsor_invoice' as const,
      id: r.id,
      refCode: r.ref_code,
      partyName: r.party_name,
      label: `Sponsor Invoice: ${r.package_name}`,
      paymentReference: '',
      paymentEvidence: '',
      amountEtb: Number(r.amount_etb || 0),
      createdAt: r.created_at,
    })),
  ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const pendingPaymentsTotalEtb = pendingPaymentsQueue.reduce((s, x) => s + x.amountEtb, 0);

  // Metric 4: Paid Subscriptions
  const paidSubsLedger = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as cnt
       FROM revenue_ledger
       WHERE source = 'seller_subscription'`
    )
    .get() as { total: number; cnt: number };
  const activePaidSellersCount = (
    db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'seller' AND subscription_tier IN ('professional', 'business')").get() as { c: number }
  ).c;

  // Metric 5: Featured Listings Sold (featured + sponsored + paid business profiles)
  const featuredSoldRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as cnt
       FROM revenue_ledger
       WHERE source IN ('featured_listing', 'sponsored_ad', 'business_service')`
    )
    .get() as { total: number; cnt: number };

  // Metric 6: Qualified Leads Sold
  const leadsSoldLedger = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as cnt
       FROM revenue_ledger
       WHERE source = 'pay_per_lead'`
    )
    .get() as { total: number; cnt: number };
  const qualifiedLeadsBilled = db
    .prepare(
      `SELECT COUNT(*) as cnt, COALESCE(SUM(billed_etb), 0) as billed_etb
       FROM seller_leads
       WHERE is_billable = 1`
    )
    .get() as { cnt: number; billed_etb: number };

  // Metric 7: Verified Commissions (Platform Order Commissions + Referral Commissions)
  const settledOrderComm = db
    .prepare(
      `SELECT COALESCE(SUM(commission_amount_etb), 0) as total, COUNT(*) as cnt
       FROM commissions
       WHERE status = 'settled'`
    )
    .get() as { total: number; cnt: number };
  const referralSummary = db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN status = 'owed' THEN commission_etb ELSE 0 END), 0) as owed_etb,
         COALESCE(SUM(CASE WHEN status = 'paid' THEN commission_etb ELSE 0 END), 0) as paid_etb,
         COALESCE(SUM(CASE WHEN status IN ('owed', 'paid') THEN 1 ELSE 0 END), 0) as verified_count
       FROM referral_commissions`
    )
    .get() as { owed_etb: number; paid_etb: number; verified_count: number };

  // Metric 8: Sponsor Revenue
  const sponsorRevenueRow = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as cnt
       FROM sponsor_agreements_invoices
       WHERE payment_status = 'paid'`
    )
    .get() as { total: number; cnt: number };

  // Metric 9: Outstanding Merchant Balances (Available Seller Wallets + Escrow Holds + Pending Payouts + Owed Referral Commissions)
  const walletSums = db
    .prepare(
      `SELECT COALESCE(SUM(available_balance_etb), 0) as avail,
              COALESCE(SUM(held_balance_etb), 0) as held
       FROM seller_wallets`
    )
    .get() as { avail: number; held: number };
  const pendingPayouts = db
    .prepare(
      `SELECT COALESCE(SUM(amount_etb), 0) as total, COUNT(*) as cnt
       FROM payout_requests
       WHERE status = 'pending'`
    )
    .get() as { total: number; cnt: number };

  const owedReferralList = db
    .prepare(
      `SELECT rc.*, u.name as promoter_name, u.phone as promoter_phone
       FROM referral_commissions rc
       JOIN users u ON u.id = rc.promoter_user_id
       WHERE rc.status IN ('pending_delivery', 'owed', 'paid')
       ORDER BY rc.id DESC LIMIT 40`
    )
    .all();

  const outstandingMerchantBalancesEtb =
    Number(walletSums.avail || 0) + Number(walletSums.held || 0) + Number(referralSummary.owed_etb || 0);

  return {
    todayRevenueEtb: Number(todayRow.total || 0),
    todayRevenueEntries: todayRow.entries,
    monthlyRevenueEtb: Number(monthlyRow.total || 0),
    monthlyRevenueEntries: monthlyRow.entries,
    pendingPaymentsTotalEtb,
    pendingPaymentsCount: pendingPaymentsQueue.length,
    pendingPaymentsQueue,
    paidSubscriptionsEtb: Number(paidSubsLedger.total || 0),
    paidSubscriptionsCount: Math.max(paidSubsLedger.cnt, activePaidSellersCount),
    featuredListingsSoldEtb: Number(featuredSoldRow.total || 0),
    featuredListingsSoldCount: featuredSoldRow.cnt,
    qualifiedLeadsSoldEtb: Number(leadsSoldLedger.total || 0),
    qualifiedLeadPacksCount: leadsSoldLedger.cnt,
    qualifiedLeadsBilledCount: qualifiedLeadsBilled.cnt,
    verifiedCommissionsEtb: Number(settledOrderComm.total || 0),
    verifiedCommissionOrdersCount: settledOrderComm.cnt,
    referralCommissionsOwedEtb: Number(referralSummary.owed_etb || 0),
    referralCommissionsPaidEtb: Number(referralSummary.paid_etb || 0),
    referralVerifiedCount: referralSummary.verified_count,
    sponsorRevenueEtb: Number(sponsorRevenueRow.total || 0),
    sponsorPaidDealsCount: sponsorRevenueRow.cnt,
    outstandingMerchantBalancesEtb,
    merchantWalletAvailableEtb: Number(walletSums.avail || 0),
    merchantWalletHeldEtb: Number(walletSums.held || 0),
    pendingPayoutsEtb: Number(pendingPayouts.total || 0),
    pendingPayoutsCount: pendingPayouts.cnt,
    owedReferralList,
  };
}

// ============================================================================
// SECTION E: AI MERCHANT & INVENTORY SALES AGENT (Approval-Gated)
// ============================================================================
export const MerchantAcquisitionAgent = {
  inspectMerchantOpportunities() {
    initGrowthCommandTables();
    const topBoostCandidates = db
      .prepare(
        `SELECT p.id, p.title, p.city, p.price_etb, p.views,
                (COALESCE(p.call_clicks, 0) + COALESCE(p.email_clicks, 0) + (SELECT COUNT(*) FROM inquiries inq WHERE inq.product_id = p.id)) as inquiries_count,
                p.agreed_commission_rate,
                p.is_featured, p.is_sponsored, p.seller_id, p.seller_name, u.phone as seller_phone, u.subscription_tier
         FROM products p
         LEFT JOIN users u ON u.id = p.seller_id
         WHERE p.approval_status = 'approved' AND (p.is_featured = 0 OR p.is_sponsored = 0)
         ORDER BY (p.views + (COALESCE(p.call_clicks, 0) + COALESCE(p.email_clicks, 0)) * 12) DESC
         LIMIT 10`
      )
      .all();

    const freeTierMerchants = db
      .prepare(
        `SELECT u.id, u.name, u.email, u.phone, u.city, u.subscription_tier,
                COUNT(p.id) as listing_count,
                COALESCE(SUM(p.views), 0) as total_views,
                COALESCE(lba.lead_credits_balance, 0) as lead_credits_balance
         FROM users u
         LEFT JOIN products p ON p.seller_id = u.id AND p.approval_status = 'approved'
         LEFT JOIN lead_billing_accounts lba ON lba.seller_id = u.id
         WHERE u.role = 'seller'
         GROUP BY u.id
         ORDER BY total_views DESC, listing_count DESC
         LIMIT 15`
      )
      .all();

    const seoGaps = TrafficAndSEOAgent.inspectTechnicalAndContentGaps();

    return {
      topBoostCandidates,
      freeTierMerchants,
      undersuppliedCategories: seoGaps.undersuppliedCategories,
      zeroResultSearches: seoGaps.zeroResultSearches,
    };
  },

  async prepareMerchantInvitationDraft(params: {
    merchantName: string;
    merchantCity?: string;
    focusTopic: string;
    productId?: number | null;
    language?: 'en' | 'am' | 'bilingual';
    baseUrl: string;
    actorUserId?: number | null;
  }) {
    initGrowthCommandTables();
    const prod = params.productId
      ? (db.prepare('SELECT id, slug, title, price_etb, city FROM products WHERE id = ?').get(params.productId) as
          | { id: number; slug: string; title: string; price_etb: number; city: string }
          | undefined)
      : undefined;

    const ctaUrl = prod ? `${params.baseUrl}/product/${prod.slug || prod.id}` : `${params.baseUrl}/sell`;
    const lang = params.language || 'bilingual';

    const fallbackTitle = `Partner Invite & Boost Proposal: ${params.merchantName}`;
    const fallbackBody =
      `Selam ${params.merchantName},\n\n` +
      `We noticed active buyer interest on FINDIT ETHIO in ${params.merchantCity || prod?.city || 'Ethiopia'} around ${params.focusTopic}.\n` +
      (prod
        ? `Your listing "${prod.title}" (${Math.round(prod.price_etb).toLocaleString()} ETB) is eligible for:\n`
        : `Your business is invited to activate:\n`) +
      `• Homepage Spotlight Boost (1,500 ETB / 7 days) or Paid Verified Business Profile (1,800 ETB)\n` +
      `• Pay-Per-Lead Qualified Buyer Inquiries (75 ETB/qualified lead — zero charge for duplicates)\n` +
      `• Verified Pro Seller + Selam AI Auto-Quoter (1,500–3,000 ETB/mo)\n\n` +
      (lang !== 'en'
        ? `በFINDIT ETHIO ላይ ምርቶችዎን እና የንግድ ገጽዎን በቴሌብር ወይም በCBE በቀላሉ በማስተዋወቅ ሽያጭዎን ያሳድጉ።\n\n`
        : '') +
      `Action link: ${ctaUrl}`;

    let title = fallbackTitle;
    let body = fallbackBody;

    const aiRes = await callConfiguredAiText(
      'merchant_sales_invite',
      'You are the FINDIT ETHIO Commercial Partnerships Manager. Write an honest, concise, personalized merchant invitation and upgrade recommendation. Never fabricate buyer numbers or fake guarantees.',
      `Write a personalized merchant invitation for "${params.merchantName}" in "${params.merchantCity || 'Addis Ababa'}" focusing on "${params.focusTopic}".
Language mode: ${lang}.
Real product: ${prod ? JSON.stringify(prod) : 'None selected'}.
CTA URL: ${ctaUrl}.
Return JSON: {"title":"short title","content_body":"complete ready-to-approve WhatsApp/Email invitation"}`
    );

    if (aiRes.ok && aiRes.text) {
      const cleaned = aiRes.text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      const parsed = safeJsonParse<{ title?: string; content_body?: string }>(cleaned, {});
      if (parsed.title) title = parsed.title.slice(0, 140);
      if (parsed.content_body) body = parsed.content_body.slice(0, 5000);
    }

    const assetUid = `INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const res = db
      .prepare(
        `INSERT INTO marketing_studio_assets (asset_uid, channel, title, target_language, product_id, content_body, cta_url, status)
         VALUES (?, 'business_intro', ?, ?, ?, ?, ?, 'draft')`
      )
      .run(assetUid, title, lang, prod?.id ?? null, body, ctaUrl);

    logGrowthAudit({
      actorUserId: params.actorUserId,
      actorRole: 'admin',
      agentName: 'SponsorSalesAgent',
      action: 'draft_merchant_invitation',
      targetType: 'marketing_studio_assets',
      targetId: assetUid,
      details: { merchantName: params.merchantName },
    });

    return {
      id: Number(res.lastInsertRowid),
      assetUid,
      title,
      contentBody: body,
      status: 'draft',
    };
  },
};

// ============================================================================
// SECTION H: FIRST 7-DAY REVENUE LAUNCH EXECUTION PLAN (DB-Backed Milestones)
// ============================================================================
export function getFirst7DayLaunchPlan() {
  initGrowthCommandTables();
  const rev = getMyRevenueDashboardSummary();
  const stateRow = db
    .prepare("SELECT value FROM growth_automation_state WHERE key = 'launch_7day_completed_json'")
    .get() as { value: string } | undefined;
  const manualDone = new Set<string>(safeJsonParse<string[]>(stateRow?.value, []));

  const referralCount = (db.prepare('SELECT COUNT(*) as c FROM referral_links').get() as { c: number }).c;
  const commissionProducts = (
    db.prepare('SELECT COUNT(*) as c FROM products WHERE agreed_commission_rate IS NOT NULL AND agreed_commission_rate > 0').get() as { c: number }
  ).c;
  const leadConsentCount = (
    db.prepare('SELECT COUNT(*) as c FROM lead_billing_accounts WHERE pay_per_lead_enabled = 1').get() as { c: number }
  ).c;
  const outreachDrafts = (
    db.prepare("SELECT COUNT(*) as c FROM sponsor_prospects WHERE contact_status != 'researched'").get() as { c: number }
  ).c;
  const studioCount = (db.prepare('SELECT COUNT(*) as c FROM marketing_studio_assets').get() as { c: number }).c;

  const days = [
    {
      dayKey: 'day_1',
      day: 1,
      title: 'Verify Payment Rails & Merchant Receipt Flow',
      objective: 'Confirm Telebirr (0916904480), CBE (1000194852001), or Chapa/Stripe settings and test manual receipt submission.',
      targetTab: 'overview',
      autoCompleted: rev.pendingPaymentsCount > 0 || rev.monthlyRevenueEntries > 0,
      liveMetric: `${rev.pendingPaymentsCount} pending · ${rev.monthlyRevenueEntries} verified ledger entries`,
    },
    {
      dayKey: 'day_2',
      day: 2,
      title: 'Activate Paid Seller Tiers & Business Profiles',
      objective: 'Enable Pro Seller (1,500–3,000 ETB), Paid Business Profile (1,800 ETB), and Featured Listing upgrades.',
      targetTab: 'monetization',
      autoCompleted: rev.paidSubscriptionsCount > 0 || rev.featuredListingsSoldCount > 0,
      liveMetric: `${rev.paidSubscriptionsCount} paid plans · ${rev.featuredListingsSoldCount} boosts sold`,
    },
    {
      dayKey: 'day_3',
      day: 3,
      title: 'Set Agreed Sales Commissions & Launch Referral Links',
      objective: 'Configure agreed product commission % and create trackable (?ref=FE-...) promoter referral links.',
      targetTab: 'outreach',
      autoCompleted: commissionProducts > 0 && referralCount > 0,
      liveMetric: `${commissionProducts} custom-commission products · ${referralCount} active referral links`,
    },
    {
      dayKey: 'day_4',
      day: 4,
      title: 'Onboard First Pay-Per-Lead Merchants',
      objective: 'Get seller Pay-Per-Lead consent opted in and issue first Qualified Lead Credit Pack (anti-fraud rules active).',
      targetTab: 'monetization',
      autoCompleted: leadConsentCount > 0 || rev.qualifiedLeadPacksCount > 0,
      liveMetric: `${leadConsentCount} opted-in sellers · ${rev.qualifiedLeadPacksCount} lead packs sold`,
    },
    {
      dayKey: 'day_5',
      day: 5,
      title: 'Run AI Sales Agent & Approve Merchant/Sponsor Outreach',
      objective: 'Review AI-prepared merchant invitations, social media posts, and sponsor proposals (approval required).',
      targetTab: 'studio',
      autoCompleted: outreachDrafts > 0 || studioCount > 0,
      liveMetric: `${outreachDrafts} sponsor outreach touches · ${studioCount} marketing drafts`,
    },
    {
      dayKey: 'day_6',
      day: 6,
      title: 'Issue First Sponsor Proposal Invoice',
      objective: 'Match active audience telemetry from Money Radar to a local telecom, bank, auto, or wholesale sponsor package.',
      targetTab: 'packages',
      autoCompleted: rev.sponsorPaidDealsCount > 0 || rev.pendingPaymentsQueue.some((p) => p.kind === 'sponsor_invoice'),
      liveMetric: `${rev.sponsorPaidDealsCount} paid sponsors · ${formatNum(rev.sponsorRevenueEtb)} ETB verified`,
    },
    {
      dayKey: 'day_7',
      day: 7,
      title: 'Clear First Verified Revenue & Reconcile Merchant Payouts',
      objective: 'Verify first payment receipt or delivered commission order and settle merchant/promoter balances.',
      targetTab: 'overview',
      autoCompleted: rev.monthlyRevenueEtb > 0,
      liveMetric: `${formatNum(rev.monthlyRevenueEtb)} ETB verified (30d) · ${formatNum(rev.outstandingMerchantBalancesEtb)} ETB owed`,
    },
  ].map((d) => ({
    ...d,
    completed: d.autoCompleted || manualDone.has(d.dayKey),
    manualChecked: manualDone.has(d.dayKey),
  }));

  return {
    days,
    completedCount: days.filter((d) => d.completed).length,
    totalCount: days.length,
  };
}

function formatNum(n: number): string {
  return Math.round(n || 0).toLocaleString('en-US');
}

export function toggleFirst7DayLaunchStep(dayKey: string, completed: boolean, actorUserId?: number | null) {
  initGrowthCommandTables();
  const stateRow = db
    .prepare("SELECT value FROM growth_automation_state WHERE key = 'launch_7day_completed_json'")
    .get() as { value: string } | undefined;
  const arr = safeJsonParse<string[]>(stateRow?.value, []);
  const set = new Set(arr);
  if (completed) {
    set.add(dayKey);
  } else {
    set.delete(dayKey);
  }
  db.prepare("INSERT OR REPLACE INTO growth_automation_state (key, value) VALUES ('launch_7day_completed_json', ?)").run(
    JSON.stringify(Array.from(set))
  );
  logGrowthAudit({
    actorUserId,
    actorRole: 'admin',
    agentName: 'RevenueAgent',
    action: completed ? 'complete_launch_day' : 'uncheck_launch_day',
    targetType: 'launch_7day',
    targetId: dayKey,
  });
  return getFirst7DayLaunchPlan();
}
