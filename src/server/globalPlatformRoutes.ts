import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import { Type } from '@google/genai';
import { db } from './db.ts';
import { GLOBAL_DIVISIONS_CATALOG } from '../data/globalDivisions.ts';
import { runOrchestratedAi } from './aiEngine.ts';
import type { GlobalDivisionSlug, GlobalSearchResultItem } from '../types/globalPlatform.ts';

export interface GlobalAuthUser {
  id: number;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'admin';
  phone: string;
  city: string;
  country: string;
  subscription_tier: 'free' | 'professional' | 'business';
  seller_verified: number;
  verification_status: string;
  suspended: number;
  referral_code: string;
  created_at: string;
}

export interface GlobalRouterDeps {
  attachUser: (req: Request & { user?: GlobalAuthUser }, res: Response, next: NextFunction) => void;
  requireAuth: (req: Request & { user?: GlobalAuthUser }, res: Response, next: NextFunction) => void;
  requireRole: (roles: Array<'buyer' | 'seller' | 'admin'>) => (req: Request & { user?: GlobalAuthUser }, res: Response, next: NextFunction) => void;
  aiLimiter: (req: Request, res: Response, next: NextFunction) => void;
  sanitizeExternalUrl: (url: string | undefined | null) => string;
  logAudit: (actorUserId: number | null, action: string, entityType: string, entityId: string, details: Record<string, unknown>) => void;
}

type AuthedReq = Request & { user?: GlobalAuthUser };

function safeJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean);
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean);
    } catch {
      return raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function getEnabledDivisionSet(): Set<string> {
  const rows = db
    .prepare('SELECT slug, enabled FROM global_division_settings')
    .all() as Array<{ slug: string; enabled: number }>;
  const enabled = new Set<string>();
  for (const r of rows) {
    if (r.enabled === 1) enabled.add(r.slug);
  }
  return enabled;
}

function scoreTextMatch(haystack: string, query: string): number {
  const h = haystack.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return 1;
  if (h.includes(q)) return 100;
  const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
  let score = 0;
  for (const tok of tokens) {
    if (h.includes(tok)) {
      score += 35;
    } else if (tok.length >= 4) {
      // Basic typo tolerance: prefix or 3-char sliding window
      const pref = tok.slice(0, 3);
      if (h.includes(pref)) score += 12;
    }
  }
  return score;
}

export function createGlobalPlatformRouter(deps: GlobalRouterDeps): express.Router {
  const router = express.Router();
  const { attachUser, requireAuth, requireRole, aiLimiter, sanitizeExternalUrl, logAudit } = deps;

  // =========================================================================
  // 1. DIVISIONS DIRECTORY & FEATURE REGISTRY
  // =========================================================================
  router.get('/divisions', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT division_id, slug, name, name_am, tagline, enabled, sort_order, config_json, updated_at
         FROM global_division_settings
         ORDER BY sort_order ASC`
      )
      .all() as Array<{
      division_id: string;
      slug: GlobalDivisionSlug;
      name: string;
      name_am: string;
      tagline: string;
      enabled: number;
      sort_order: number;
      config_json: string;
      updated_at: string;
    }>;

    const divisions = rows.map((r) => {
      const staticDef = GLOBAL_DIVISIONS_CATALOG.find((d) => d.slug === r.slug || d.id === r.division_id);
      return {
        id: r.division_id,
        slug: r.slug,
        name: r.name,
        nameAm: r.name_am,
        tagline: r.tagline,
        enabled: r.enabled === 1,
        sortOrder: r.sort_order,
        features: staticDef?.features || [],
        updatedAt: r.updated_at,
      };
    });

    res.json({ divisions });
  });

  // =========================================================================
  // 2. UNIVERSAL GLOBAL SEARCH ACROSS ALL 10 DIVISIONS
  // =========================================================================
  router.get('/search', attachUser, (req: AuthedReq, res) => {
    const q = String(req.query.q || '').trim().slice(0, 120);
    const divisionFilter = String(req.query.division || 'all').trim().toLowerCase();
    const enabledSet = getEnabledDivisionSet();
    const results: Array<GlobalSearchResultItem & { _score: number }> = [];

    const wantDiv = (slug: GlobalDivisionSlug) =>
      enabledSet.has(slug) && (divisionFilter === 'all' || divisionFilter === slug);

    if (wantDiv('market')) {
      const products = db
        .prepare(
          `SELECT id, sku, title, title_am, category_slug, price_etb, city, condition, brand
           FROM products
           WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))
           ORDER BY is_featured DESC, id DESC LIMIT 180`
        )
        .all() as Array<{
        id: number;
        sku: string;
        title: string;
        title_am: string;
        category_slug: string;
        price_etb: number;
        city: string;
        condition: string;
        brand: string;
      }>;

      for (const p of products) {
        const s = scoreTextMatch(`${p.title} ${p.title_am} ${p.category_slug} ${p.brand} ${p.city}`, q);
        if (s > 0) {
          results.push({
            id: `market-${p.id}`,
            rawId: p.id,
            division: 'market',
            type: 'Product Listing',
            title: p.title,
            titleAm: p.title_am,
            subtitle: `${p.category_slug} · ${p.condition || 'New'} · ${p.city}`,
            priceEtb: p.price_etb,
            location: p.city,
            badge: p.sku || 'MARKET',
            targetTab: 'marketplace',
            _score: s + 5,
          });
        }
      }
    }

    if (wantDiv('jobs')) {
      const jobs = db
        .prepare("SELECT id, company_name, title, title_am, job_scope, category, location, salary_display FROM global_jobs WHERE status = 'approved' ORDER BY id DESC LIMIT 120")
        .all() as Array<{
        id: number;
        company_name: string;
        title: string;
        title_am: string;
        job_scope: string;
        category: string;
        location: string;
        salary_display: string;
      }>;
      for (const j of jobs) {
        const s = scoreTextMatch(`${j.title} ${j.title_am} ${j.company_name} ${j.category} ${j.location} ${j.job_scope}`, q);
        if (s > 0) {
          results.push({
            id: `job-${j.id}`,
            rawId: j.id,
            division: 'jobs',
            type: `${j.job_scope.toUpperCase()} Job`,
            title: j.title,
            titleAm: j.title_am,
            subtitle: `${j.company_name} · ${j.salary_display}`,
            location: j.location,
            badge: j.category,
            targetTab: 'jobs',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('learn')) {
      const courses = db
        .prepare("SELECT id, instructor_name, academy, title, title_am, level, price_etb FROM global_learn_courses WHERE status = 'approved' ORDER BY id DESC LIMIT 120")
        .all() as Array<{
        id: number;
        instructor_name: string;
        academy: string;
        title: string;
        title_am: string;
        level: string;
        price_etb: number;
      }>;
      for (const c of courses) {
        const s = scoreTextMatch(`${c.title} ${c.title_am} ${c.academy} ${c.instructor_name} ${c.level}`, q);
        if (s > 0) {
          results.push({
            id: `course-${c.id}`,
            rawId: c.id,
            division: 'learn',
            type: 'Course',
            title: c.title,
            titleAm: c.title_am,
            subtitle: `${c.instructor_name} · ${c.level} · ${c.academy}`,
            priceEtb: c.price_etb,
            badge: c.price_etb === 0 ? 'FREE' : 'COURSE',
            targetTab: 'learn',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('digital-store')) {
      const apps = db
        .prepare("SELECT id, developer_name, category, title, title_am, license_type, price_etb, official_url FROM global_digital_store_items WHERE status = 'approved' ORDER BY id DESC LIMIT 120")
        .all() as Array<{
        id: number;
        developer_name: string;
        category: string;
        title: string;
        title_am: string;
        license_type: string;
        price_etb: number;
        official_url: string;
      }>;
      for (const a of apps) {
        const s = scoreTextMatch(`${a.title} ${a.title_am} ${a.category} ${a.developer_name} ${a.license_type}`, q);
        if (s > 0) {
          results.push({
            id: `app-${a.id}`,
            rawId: a.id,
            division: 'digital-store',
            type: a.category.toUpperCase(),
            title: a.title,
            titleAm: a.title_am,
            subtitle: `${a.developer_name} · ${a.license_type}`,
            priceEtb: a.price_etb,
            badge: a.price_etb === 0 ? 'FREE' : 'PRO',
            url: a.official_url,
            targetTab: 'digital-store',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('sports')) {
      const sports = db
        .prepare('SELECT id, item_type, region, league, title, title_am, source_name FROM global_sports_items ORDER BY id DESC LIMIT 80')
        .all() as Array<{
        id: number;
        item_type: string;
        region: string;
        league: string;
        title: string;
        title_am: string;
        source_name: string;
      }>;
      for (const sp of sports) {
        const s = scoreTextMatch(`${sp.title} ${sp.title_am} ${sp.league} ${sp.region} ${sp.source_name}`, q);
        if (s > 0) {
          results.push({
            id: `sports-${sp.id}`,
            rawId: sp.id,
            division: 'sports',
            type: `${sp.region.toUpperCase()} ${sp.item_type}`,
            title: sp.title,
            titleAm: sp.title_am,
            subtitle: `${sp.league} · ${sp.source_name}`,
            badge: sp.region === 'ethiopian' ? 'ETHIOPIA' : 'GLOBAL',
            targetTab: 'sports',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('social')) {
      const posts = db
        .prepare("SELECT id, author_name, post_type, group_slug, title, body FROM global_social_posts WHERE status = 'approved' ORDER BY id DESC LIMIT 80")
        .all() as Array<{
        id: number;
        author_name: string;
        post_type: string;
        group_slug: string;
        title: string;
        body: string;
      }>;
      for (const po of posts) {
        const s = scoreTextMatch(`${po.title} ${po.body} ${po.author_name} ${po.group_slug}`, q);
        if (s > 0) {
          results.push({
            id: `social-${po.id}`,
            rawId: po.id,
            division: 'social',
            type: `Social ${po.post_type}`,
            title: po.title || po.body.slice(0, 60),
            subtitle: `By ${po.author_name} · #${po.group_slug}`,
            badge: po.group_slug,
            targetTab: 'social',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('play')) {
      const games = db
        .prepare("SELECT id, developer_name, game_type, title, title_am, genre FROM global_play_games WHERE status = 'approved' ORDER BY id DESC LIMIT 60")
        .all() as Array<{
        id: number;
        developer_name: string;
        game_type: string;
        title: string;
        title_am: string;
        genre: string;
      }>;
      for (const g of games) {
        const s = scoreTextMatch(`${g.title} ${g.title_am} ${g.genre} ${g.developer_name}`, q);
        if (s > 0) {
          results.push({
            id: `play-${g.id}`,
            rawId: g.id,
            division: 'play',
            type: g.genre,
            title: g.title,
            titleAm: g.title_am,
            subtitle: `${g.developer_name} · ${g.game_type === 'browser_playable' ? 'Playable in Browser' : 'Directory'}`,
            badge: g.game_type === 'browser_playable' ? 'PLAY NOW' : 'DIRECTORY',
            targetTab: 'play',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('creator')) {
      const assets = db
        .prepare("SELECT id, creator_name, asset_type, title, title_am, price_etb FROM global_creator_assets WHERE status = 'approved' ORDER BY id DESC LIMIT 60")
        .all() as Array<{
        id: number;
        creator_name: string;
        asset_type: string;
        title: string;
        title_am: string;
        price_etb: number;
      }>;
      for (const cr of assets) {
        const s = scoreTextMatch(`${cr.title} ${cr.title_am} ${cr.creator_name} ${cr.asset_type}`, q);
        if (s > 0) {
          results.push({
            id: `creator-${cr.id}`,
            rawId: cr.id,
            division: 'creator',
            type: cr.asset_type.replace('_', ' '),
            title: cr.title,
            titleAm: cr.title_am,
            subtitle: `By ${cr.creator_name}`,
            priceEtb: cr.price_etb,
            badge: 'CREATOR',
            targetTab: 'creator',
            _score: s,
          });
        }
      }
    }

    if (wantDiv('services')) {
      const services = db
        .prepare("SELECT id, provider_name, category, title, title_am, city, price_from_etb FROM global_services WHERE status = 'approved' ORDER BY id DESC LIMIT 80")
        .all() as Array<{
        id: number;
        provider_name: string;
        category: string;
        title: string;
        title_am: string;
        city: string;
        price_from_etb: number;
      }>;
      for (const sv of services) {
        const s = scoreTextMatch(`${sv.title} ${sv.title_am} ${sv.provider_name} ${sv.category} ${sv.city}`, q);
        if (s > 0) {
          results.push({
            id: `service-${sv.id}`,
            rawId: sv.id,
            division: 'services',
            type: sv.category.replace('-', ' '),
            title: sv.title,
            titleAm: sv.title_am,
            subtitle: `${sv.provider_name} · ${sv.city}`,
            priceEtb: sv.price_from_etb,
            location: sv.city,
            badge: 'SERVICE',
            targetTab: 'services',
            _score: s,
          });
        }
      }
    }

    results.sort((a, b) => b._score - a._score);
    const trimmed = results.slice(0, 80).map(({ _score, ...rest }) => rest);

    if (q.length >= 2) {
      db.prepare('INSERT INTO global_search_logs (query_text, division, results_count, user_id) VALUES (?, ?, ?, ?)').run(
        q,
        divisionFilter,
        trimmed.length,
        req.user?.id || null
      );
    }

    const divisionCounts: Record<string, number> = {};
    for (const item of results) {
      divisionCounts[item.division] = (divisionCounts[item.division] || 0) + 1;
    }

    res.json({
      query: q,
      total: results.length,
      divisionCounts,
      results: trimmed,
    });
  });

  // =========================================================================
  // 3. UNIVERSAL ACCOUNT PROFILE, ROLES, SAVED ITEMS & FOLLOWS
  // =========================================================================
  router.get('/profile', requireAuth, (req: AuthedReq, res) => {
    const uid = req.user!.id;
    let ext = db.prepare('SELECT * FROM user_extended_profiles WHERE user_id = ?').get(uid) as
      | Record<string, unknown>
      | undefined;

    if (!ext) {
      const initialRoles = req.user!.role === 'seller' ? ['buyer', 'seller'] : ['buyer'];
      db.prepare('INSERT OR IGNORE INTO user_extended_profiles (user_id, roles_json) VALUES (?, ?)').run(
        uid,
        JSON.stringify(initialRoles)
      );
      ext = db.prepare('SELECT * FROM user_extended_profiles WHERE user_id = ?').get(uid) as Record<string, unknown>;
    }

    const savedItems = db
      .prepare('SELECT * FROM global_saved_items WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
      .all(uid);

    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(uid);

    res.json({
      profile: {
        user_id: uid,
        roles: safeJsonArray(ext.roles_json),
        headline: String(ext.headline || ''),
        bio: String(ext.bio || ''),
        skills: safeJsonArray(ext.skills_json),
        portfolio_url: String(ext.portfolio_url || ''),
        cv_summary: String(ext.cv_summary || ''),
        cv_experience: String(ext.cv_experience || ''),
        cv_education: String(ext.cv_education || ''),
        followers_count: Number(ext.followers_count || 0),
        following_count: Number(ext.following_count || 0),
        subscription_tier: req.user!.subscription_tier,
        updated_at: String(ext.updated_at || ''),
      },
      savedItems,
      notifications,
    });
  });

  router.put('/profile', requireAuth, (req: AuthedReq, res) => {
    const uid = req.user!.id;
    const body = req.body as Record<string, unknown>;
    const allowedRoles = new Set(['buyer', 'seller', 'employer', 'creator', 'professional', 'instructor', 'developer']);
    const roles = safeJsonArray(body.roles).filter((r) => allowedRoles.has(r));
    if (roles.length === 0) roles.push('buyer');

    const headline = String(body.headline || '').trim().slice(0, 140);
    const bio = String(body.bio || '').trim().slice(0, 1200);
    const skills = safeJsonArray(body.skills).slice(0, 20);
    const portfolioUrl = sanitizeExternalUrl(String(body.portfolio_url || ''));
    const cvSummary = String(body.cv_summary || '').trim().slice(0, 1500);
    const cvExperience = String(body.cv_experience || '').trim().slice(0, 3000);
    const cvEducation = String(body.cv_education || '').trim().slice(0, 1500);

    db.prepare(
      `INSERT INTO user_extended_profiles (user_id, roles_json, headline, bio, skills_json, portfolio_url, cv_summary, cv_experience, cv_education, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         roles_json = excluded.roles_json,
         headline = excluded.headline,
         bio = excluded.bio,
         skills_json = excluded.skills_json,
         portfolio_url = excluded.portfolio_url,
         cv_summary = excluded.cv_summary,
         cv_experience = excluded.cv_experience,
         cv_education = excluded.cv_education,
         updated_at = datetime('now')`
    ).run(uid, JSON.stringify(roles), headline, bio, JSON.stringify(skills), portfolioUrl, cvSummary, cvExperience, cvEducation);

    res.json({ ok: true });
  });

  router.post('/save', requireAuth, (req: AuthedReq, res) => {
    const uid = req.user!.id;
    const { itemType, itemId, title, division, metadata } = req.body as {
      itemType?: string;
      itemId?: string | number;
      title?: string;
      division?: string;
      metadata?: Record<string, unknown>;
    };
    if (!itemType || itemId === undefined || !title) {
      res.status(400).json({ error: 'itemType, itemId, and title are required.' });
      return;
    }
    db.prepare(
      `INSERT OR REPLACE INTO global_saved_items (user_id, item_type, item_id, title, division, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      uid,
      String(itemType).slice(0, 40),
      String(itemId).slice(0, 80),
      String(title).slice(0, 200),
      String(division || 'market').slice(0, 40),
      JSON.stringify(metadata || {})
    );
    res.status(201).json({ ok: true });
  });

  router.delete('/save/:id', requireAuth, (req: AuthedReq, res) => {
    db.prepare('DELETE FROM global_saved_items WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user!.id);
    res.json({ ok: true });
  });

  router.post('/follow', requireAuth, (req: AuthedReq, res) => {
    const uid = req.user!.id;
    const targetUserId = Number(req.body?.targetUserId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0 || targetUserId === uid) {
      res.status(400).json({ error: 'Valid target user ID required.' });
      return;
    }
    const existing = db
      .prepare('SELECT 1 FROM user_follows WHERE follower_id = ? AND following_id = ?')
      .get(uid, targetUserId);
    let following = false;
    if (existing) {
      db.prepare('DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?').run(uid, targetUserId);
    } else {
      db.prepare('INSERT INTO user_follows (follower_id, following_id) VALUES (?, ?)').run(uid, targetUserId);
      following = true;
    }
    const f1 = (db.prepare('SELECT COUNT(*) as c FROM user_follows WHERE follower_id = ?').get(uid) as { c: number }).c;
    const f2 = (db.prepare('SELECT COUNT(*) as c FROM user_follows WHERE following_id = ?').get(targetUserId) as { c: number }).c;
    db.prepare('INSERT OR IGNORE INTO user_extended_profiles (user_id) VALUES (?)').run(uid);
    db.prepare('INSERT OR IGNORE INTO user_extended_profiles (user_id) VALUES (?)').run(targetUserId);
    db.prepare('UPDATE user_extended_profiles SET following_count = ? WHERE user_id = ?').run(f1, uid);
    db.prepare('UPDATE user_extended_profiles SET followers_count = ? WHERE user_id = ?').run(f2, targetUserId);
    res.json({ following, targetFollowersCount: f2 });
  });

  // =========================================================================
  // 4. DIVISION B: FINDIT JOBS
  // =========================================================================
  router.get('/jobs', (req, res) => {
    const scope = String(req.query.scope || 'all').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = db
      .prepare(
        `SELECT j.*, (SELECT COUNT(*) FROM global_job_applications a WHERE a.job_id = j.id) as applications_count
         FROM global_jobs j
         WHERE j.status = 'approved'
         ORDER BY j.id DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = rows.filter((j) => {
      if (scope !== 'all' && j.job_scope !== scope) return false;
      if (q) {
        const hay = `${j.title} ${j.title_am} ${j.company_name} ${j.location} ${j.category} ${j.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const skilledWorkers = db
      .prepare(
        `SELECT u.id, u.name, u.city, u.country, p.headline, p.skills_json, p.portfolio_url
         FROM users u
         JOIN user_extended_profiles p ON p.user_id = u.id
         WHERE p.roles_json LIKE '%professional%' OR p.roles_json LIKE '%creator%' OR p.skills_json != '[]'
         ORDER BY p.updated_at DESC LIMIT 20`
      )
      .all();

    res.json({ jobs: filtered, skilledWorkers });
  });

  router.post('/jobs', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const companyName = String(body.company_name || '').trim();
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    if (!companyName || !title || description.length < 20) {
      res.status(400).json({ error: 'Company name, job title, and detailed description (20+ chars) are required.' });
      return;
    }
    const skills = safeJsonArray(body.skills).slice(0, 15);
    const scope = ['global', 'ethiopian', 'remote', 'freelance', 'internship'].includes(String(body.job_scope))
      ? String(body.job_scope)
      : 'ethiopian';

    const info = db
      .prepare(
        `INSERT INTO global_jobs (employer_id, company_name, title, title_am, job_scope, category, location, employment_type, salary_display, description, skills_json, experience_level, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        req.user!.id,
        companyName.slice(0, 100),
        title.slice(0, 140),
        String(body.title_am || '').trim().slice(0, 140),
        scope,
        String(body.category || 'General').trim().slice(0, 60),
        String(body.location || 'Addis Ababa').trim().slice(0, 80),
        String(body.employment_type || 'Full-time').trim().slice(0, 40),
        String(body.salary_display || 'Competitive').trim().slice(0, 80),
        description.slice(0, 3000),
        JSON.stringify(skills),
        String(body.experience_level || 'Mid-Level').trim().slice(0, 40)
      );

    // Ensure employer role attached
    db.prepare('INSERT OR IGNORE INTO user_extended_profiles (user_id, roles_json) VALUES (?, ?)').run(
      req.user!.id,
      JSON.stringify(['buyer', 'employer'])
    );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/jobs/:id/apply', requireAuth, (req: AuthedReq, res) => {
    const jobId = Number(req.params.id);
    const job = db.prepare("SELECT id, employer_id, title FROM global_jobs WHERE id = ? AND status = 'approved'").get(jobId) as
      | { id: number; employer_id: number | null; title: string }
      | undefined;
    if (!job) {
      res.status(404).json({ error: 'Job listing not found.' });
      return;
    }
    const coverNote = String(req.body?.cover_note || '').trim().slice(0, 2000);
    const portfolioLink = sanitizeExternalUrl(String(req.body?.portfolio_link || ''));
    const profile = db.prepare('SELECT cv_summary, cv_experience, cv_education, skills_json FROM user_extended_profiles WHERE user_id = ?').get(
      req.user!.id
    ) as Record<string, unknown> | undefined;

    try {
      db.prepare(
        `INSERT INTO global_job_applications (job_id, applicant_id, cover_note, cv_snapshot_json, portfolio_link)
         VALUES (?, ?, ?, ?, ?)`
      ).run(jobId, req.user!.id, coverNote, JSON.stringify(profile || {}), portfolioLink);
    } catch {
      res.status(409).json({ error: 'You have already applied to this position.' });
      return;
    }

    if (job.employer_id) {
      db.prepare(
        `INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, 'job')`
      ).run(job.employer_id, 'New Job Application', `${req.user!.name} applied for "${job.title}".`);
    }

    res.status(201).json({ ok: true });
  });

  router.get('/my-applications', requireAuth, (req: AuthedReq, res) => {
    const rows = db
      .prepare(
        `SELECT a.*, j.title as job_title, j.company_name, j.location, j.salary_display
         FROM global_job_applications a
         JOIN global_jobs j ON j.id = a.job_id
         WHERE a.applicant_id = ?
         ORDER BY a.created_at DESC`
      )
      .all(req.user!.id);
    res.json({ applications: rows });
  });

  router.get('/employer/candidates', requireAuth, (req: AuthedReq, res) => {
    const isAdmin = req.user!.role === 'admin';
    const rows = db
      .prepare(
        `SELECT a.*, j.title as job_title, j.company_name, u.name as applicant_name, u.email as applicant_email, u.phone as applicant_phone
         FROM global_job_applications a
         JOIN global_jobs j ON j.id = a.job_id
         JOIN users u ON u.id = a.applicant_id
         WHERE ${isAdmin ? '1=1' : 'j.employer_id = ?'}
         ORDER BY a.created_at DESC`
      )
      .all(...(isAdmin ? [] : [req.user!.id]));
    res.json({ candidates: rows });
  });

  router.patch('/employer/applications/:id', requireAuth, (req: AuthedReq, res) => {
    const appId = Number(req.params.id);
    const status = String(req.body?.status || '').trim();
    if (!['submitted', 'shortlisted', 'interview', 'accepted', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const row = db
      .prepare(
        `SELECT a.id, j.employer_id FROM global_job_applications a JOIN global_jobs j ON j.id = a.job_id WHERE a.id = ?`
      )
      .get(appId) as { id: number; employer_id: number | null } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Application not found.' });
      return;
    }
    if (req.user!.role !== 'admin' && row.employer_id !== req.user!.id) {
      res.status(403).json({ error: 'Only the employer or admin can update candidate status.' });
      return;
    }
    db.prepare('UPDATE global_job_applications SET status = ? WHERE id = ?').run(status, appId);
    res.json({ ok: true });
  });

  router.post('/jobs/interview-coach', aiLimiter, attachUser, async (req: AuthedReq, res) => {
    const roleTitle = String(req.body?.roleTitle || 'Software / Business Specialist').trim().slice(0, 120);
    const answer = String(req.body?.answer || '').trim().slice(0, 1500);
    try {
      const raw = await runOrchestratedAi({
        taskType: 'career_interview_coach',
        prompt: `Role: "${roleTitle}". Candidate answer/question: "${answer || 'Give me 4 realistic interview questions and a strong response structure for this role in Ethiopia and remote international hiring.'}"`,
        systemInstruction:
          'You are the FINDIT JOBS AI Interview Coach. Return JSON with fields: questions (string[]), feedback (string), strongExample (string). Be concrete, practical, and honest.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: { type: Type.ARRAY, items: { type: Type.STRING } },
            feedback: { type: Type.STRING },
            strongExample: { type: Type.STRING },
          },
          required: ['questions', 'feedback', 'strongExample'],
        },
      });
      res.json({ result: JSON.parse(raw), provider: 'ai' });
    } catch {
      res.json({
        provider: 'local_fallback',
        result: {
          questions: [
            `Walk through a measurable project you delivered relevant to ${roleTitle}.`,
            'How do you communicate clearly across bilingual or remote distributed teams?',
            'Describe a technical or operational bottleneck you diagnosed under tight deadlines.',
            'What would your first 30-day execution checklist look like if hired?',
          ],
          feedback: answer
            ? 'Good start. Tighten your response using STAR format: Situation, Task, exact Action you owned, and measurable Result (numbers or time saved).'
            : 'Structure every answer with measurable outcomes, tools used, and customer or revenue impact.',
          strongExample: `In my previous role, I standardized reporting workflows for ${roleTitle}, cutting handoff delays by 35% and documenting repeatable SOPs for the team.`,
        },
      });
    }
  });

  // =========================================================================
  // 5. DIVISION D: FINDIT LEARN
  // =========================================================================
  router.get('/courses', attachUser, (req: AuthedReq, res) => {
    const academy = String(req.query.academy || 'all').trim();
    const courses = db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM global_learn_enrollments e WHERE e.course_id = c.id) as enrollments_count
         FROM global_learn_courses c
         WHERE c.status = 'approved'
         ORDER BY c.id DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const filtered = academy === 'all' ? courses : courses.filter((c) => c.academy === academy);
    const enrollments = req.user
      ? db.prepare('SELECT * FROM global_learn_enrollments WHERE user_id = ?').all(req.user.id)
      : [];

    res.json({ courses: filtered, enrollments });
  });

  router.post('/courses', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    if (!title || description.length < 15) {
      res.status(400).json({ error: 'Course title and description (15+ chars) are required.' });
      return;
    }
    const lessons = Array.isArray(body.lessons) && body.lessons.length > 0
      ? body.lessons
      : [{ id: 'm1', title: 'Module 1: Core Foundations', durationMin: 30, summary: description.slice(0, 140) }];

    const info = db
      .prepare(
        `INSERT INTO global_learn_courses (instructor_id, instructor_name, academy, title, title_am, level, price_etb, duration_hours, lessons_json, description, certificate_enabled, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'approved')`
      )
      .run(
        req.user!.id,
        req.user!.name,
        String(body.academy || 'tutorials').slice(0, 40),
        title.slice(0, 140),
        String(body.title_am || '').trim().slice(0, 140),
        ['Beginner', 'Intermediate', 'Advanced'].includes(String(body.level)) ? String(body.level) : 'Beginner',
        Math.max(0, Number(body.price_etb) || 0),
        Math.max(1, Number(body.duration_hours) || 2),
        JSON.stringify(lessons),
        description.slice(0, 2500)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/courses/:id/enroll', requireAuth, (req: AuthedReq, res) => {
    const courseId = Number(req.params.id);
    const course = db.prepare("SELECT id, title FROM global_learn_courses WHERE id = ? AND status = 'approved'").get(courseId) as
      | { id: number; title: string }
      | undefined;
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    db.prepare('INSERT OR IGNORE INTO global_learn_enrollments (course_id, user_id) VALUES (?, ?)').run(courseId, req.user!.id);
    const enrollment = db
      .prepare('SELECT * FROM global_learn_enrollments WHERE course_id = ? AND user_id = ?')
      .get(courseId, req.user!.id);
    res.json({ enrollment });
  });

  router.post('/courses/:id/progress', requireAuth, (req: AuthedReq, res) => {
    const courseId = Number(req.params.id);
    const course = db.prepare('SELECT lessons_json FROM global_learn_courses WHERE id = ?').get(courseId) as
      | { lessons_json: string }
      | undefined;
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    let totalLessons = 1;
    try {
      const parsed = JSON.parse(course.lessons_json);
      if (Array.isArray(parsed) && parsed.length > 0) totalLessons = parsed.length;
    } catch {
      totalLessons = 1;
    }
    const completed = safeJsonArray(req.body?.completedLessons);
    const pct = Math.min(100, Math.round((completed.length / totalLessons) * 100));
    const certCode = pct >= 100 ? `FIN-CERT-${courseId}-${req.user!.id}-${crypto.randomBytes(2).toString('hex').toUpperCase()}` : null;

    db.prepare(
      `INSERT INTO global_learn_enrollments (course_id, user_id, progress_pct, completed_lessons_json, certificate_code, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(course_id, user_id) DO UPDATE SET
         progress_pct = excluded.progress_pct,
         completed_lessons_json = excluded.completed_lessons_json,
         certificate_code = COALESCE(global_learn_enrollments.certificate_code, excluded.certificate_code),
         updated_at = datetime('now')`
    ).run(courseId, req.user!.id, pct, JSON.stringify(completed), certCode);

    const updated = db
      .prepare('SELECT * FROM global_learn_enrollments WHERE course_id = ? AND user_id = ?')
      .get(courseId, req.user!.id);
    res.json({ enrollment: updated });
  });

  // =========================================================================
  // 6. DIVISION G: FINDIT DIGITAL STORE
  // =========================================================================
  router.get('/digital-store', (req, res) => {
    const category = String(req.query.category || 'all').trim();
    const items = db
      .prepare("SELECT * FROM global_digital_store_items WHERE status = 'approved' ORDER BY id DESC")
      .all() as Array<Record<string, unknown>>;
    const filtered = category === 'all' ? items : items.filter((i) => i.category === category);
    res.json({ items: filtered });
  });

  router.post('/digital-store', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const summary = String(body.summary || '').trim();
    const officialUrl = sanitizeExternalUrl(String(body.official_url || ''));
    if (!title || summary.length < 15 || !officialUrl) {
      res.status(400).json({ error: 'Title, description (15+ chars), and valid https:// official developer URL are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_digital_store_items (developer_id, developer_name, category, title, title_am, summary, official_url, license_type, version_label, price_etb, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        req.user!.id,
        String(body.developer_name || req.user!.name).trim().slice(0, 80),
        String(body.category || 'productivity').slice(0, 40),
        title.slice(0, 120),
        String(body.title_am || '').trim().slice(0, 120),
        summary.slice(0, 1000),
        officialUrl,
        String(body.license_type || 'Official Verified Link').trim().slice(0, 60),
        String(body.version_label || 'v1.0').trim().slice(0, 30),
        Math.max(0, Number(body.price_etb) || 0)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/digital-store/:id/review', requireAuth, (req: AuthedReq, res) => {
    const itemId = Number(req.params.id);
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
    const comment = String(req.body?.comment || '').trim().slice(0, 600);
    db.prepare(
      `INSERT INTO global_digital_reviews (item_id, user_id, user_name, rating, comment)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(item_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment`
    ).run(itemId, req.user!.id, req.user!.name, rating, comment);

    const stats = db
      .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM global_digital_reviews WHERE item_id = ?')
      .get(itemId) as { avg_r: number; cnt: number };
    db.prepare('UPDATE global_digital_store_items SET avg_rating = ?, reviews_count = ? WHERE id = ?').run(
      Number((stats.avg_r || rating).toFixed(1)),
      stats.cnt || 1,
      itemId
    );
    res.json({ ok: true, avg_rating: Number((stats.avg_r || rating).toFixed(1)), reviews_count: stats.cnt });
  });

  // =========================================================================
  // 7. DIVISION F: FINDIT SPORTS
  // =========================================================================
  router.get('/sports', (req, res) => {
    const region = String(req.query.region || 'all').trim();
    const itemType = String(req.query.type || 'all').trim();
    const items = db.prepare('SELECT * FROM global_sports_items ORDER BY id DESC').all() as Array<Record<string, unknown>>;
    const filtered = items.filter((it) => {
      if (region !== 'all' && it.region !== region) return false;
      if (itemType !== 'all' && it.item_type !== itemType) return false;
      return true;
    });
    res.json({ items: filtered });
  });

  router.post('/sports', requireRole(['admin']), (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Sports headline or fixture title is required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_sports_items (item_type, region, league, title, title_am, home_team, away_team, score_or_time, status_label, source_name, source_url, summary)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        String(body.item_type || 'news').slice(0, 30),
        String(body.region || 'ethiopian').slice(0, 30),
        String(body.league || 'Ethiopian Premier League').slice(0, 80),
        title.slice(0, 180),
        String(body.title_am || '').slice(0, 180),
        String(body.home_team || '').slice(0, 80),
        String(body.away_team || '').slice(0, 80),
        String(body.score_or_time || '').slice(0, 80),
        String(body.status_label || 'Verified Desk Update').slice(0, 60),
        String(body.source_name || 'FINDIT Sports Desk').slice(0, 80),
        sanitizeExternalUrl(String(body.source_url || '')),
        String(body.summary || '').slice(0, 1500)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // =========================================================================
  // 8. DIVISION C: FINDIT SOCIAL
  // =========================================================================
  router.get('/social/posts', (req, res) => {
    const postType = String(req.query.type || 'all').trim();
    const group = String(req.query.group || 'all').trim();
    const posts = db
      .prepare("SELECT * FROM global_social_posts WHERE status = 'approved' ORDER BY id DESC LIMIT 100")
      .all() as Array<Record<string, unknown>>;
    const filtered = posts.filter((p) => {
      if (postType !== 'all' && p.post_type !== postType) return false;
      if (group !== 'all' && p.group_slug !== group) return false;
      return true;
    });
    res.json({ posts: filtered });
  });

  router.post('/social/posts', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const text = String(body.body || '').trim();
    if (text.length < 3) {
      res.status(400).json({ error: 'Post content is required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_social_posts (author_id, author_name, post_type, group_slug, title, body, media_url, embed_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        req.user!.id,
        req.user!.name,
        ['post', 'photo', 'short_video', 'long_video', 'story', 'forum', 'livestream'].includes(String(body.post_type))
          ? String(body.post_type)
          : 'post',
        String(body.group_slug || 'general').trim().slice(0, 50),
        String(body.title || '').trim().slice(0, 160),
        text.slice(0, 2500),
        sanitizeExternalUrl(String(body.media_url || '')),
        sanitizeExternalUrl(String(body.embed_url || ''))
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/social/posts/:id/like', requireAuth, (req: AuthedReq, res) => {
    const postId = Number(req.params.id);
    const existing = db.prepare('SELECT 1 FROM global_social_likes WHERE post_id = ? AND user_id = ?').get(postId, req.user!.id);
    if (existing) {
      db.prepare('DELETE FROM global_social_likes WHERE post_id = ? AND user_id = ?').run(postId, req.user!.id);
    } else {
      db.prepare('INSERT INTO global_social_likes (post_id, user_id) VALUES (?, ?)').run(postId, req.user!.id);
    }
    const cnt = (db.prepare('SELECT COUNT(*) as c FROM global_social_likes WHERE post_id = ?').get(postId) as { c: number }).c;
    db.prepare('UPDATE global_social_posts SET likes_count = ? WHERE id = ?').run(cnt, postId);
    res.json({ liked: !existing, likes_count: cnt });
  });

  router.get('/social/posts/:id/comments', (req, res) => {
    const comments = db
      .prepare('SELECT * FROM global_social_comments WHERE post_id = ? ORDER BY created_at ASC LIMIT 80')
      .all(Number(req.params.id));
    res.json({ comments });
  });

  router.post('/social/posts/:id/comments', requireAuth, (req: AuthedReq, res) => {
    const postId = Number(req.params.id);
    const text = String(req.body?.body || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Comment text is required.' });
      return;
    }
    db.prepare('INSERT INTO global_social_comments (post_id, user_id, user_name, body) VALUES (?, ?, ?, ?)').run(
      postId,
      req.user!.id,
      req.user!.name,
      text.slice(0, 800)
    );
    const cnt = (db.prepare('SELECT COUNT(*) as c FROM global_social_comments WHERE post_id = ?').get(postId) as { c: number }).c;
    db.prepare('UPDATE global_social_posts SET comments_count = ? WHERE id = ?').run(cnt, postId);
    res.status(201).json({ ok: true, comments_count: cnt });
  });

  // =========================================================================
  // 9. DIVISION E: FINDIT PLAY
  // =========================================================================
  router.get('/play/games', (_req, res) => {
    const games = db.prepare("SELECT * FROM global_play_games WHERE status = 'approved' ORDER BY id ASC").all();
    res.json({ games });
  });

  router.post('/play/games', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const officialUrl = sanitizeExternalUrl(String(body.official_url || ''));
    if (!title || description.length < 15) {
      res.status(400).json({ error: 'Game title and description are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_play_games (developer_id, developer_name, game_type, engine_key, title, title_am, genre, description, official_url, status)
         VALUES (?, ?, ?, 'external-directory', ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        req.user!.id,
        req.user!.name,
        officialUrl ? 'android_directory' : 'community',
        title.slice(0, 120),
        String(body.title_am || '').slice(0, 120),
        String(body.genre || 'Arcade').slice(0, 50),
        description.slice(0, 1000),
        officialUrl
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/play/games/:id/play', (req, res) => {
    const id = Number(req.params.id);
    db.prepare('UPDATE global_play_games SET plays_count = plays_count + 1 WHERE id = ?').run(id);
    const g = db.prepare('SELECT plays_count FROM global_play_games WHERE id = ?').get(id) as { plays_count: number } | undefined;
    res.json({ plays_count: g?.plays_count || 0 });
  });

  // =========================================================================
  // 10. DIVISION H: FINDIT CREATOR
  // =========================================================================
  router.get('/creator/assets', (_req, res) => {
    const assets = db.prepare("SELECT * FROM global_creator_assets WHERE status = 'approved' ORDER BY id DESC").all();
    res.json({ assets });
  });

  router.post('/creator/assets', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    if (!title || description.length < 12) {
      res.status(400).json({ error: 'Title and description are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_creator_assets (creator_id, creator_name, asset_type, title, title_am, description, license_summary, price_etb, preview_palette, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        req.user!.id,
        req.user!.name,
        String(body.asset_type || 'template').slice(0, 40),
        title.slice(0, 120),
        String(body.title_am || '').slice(0, 120),
        description.slice(0, 1200),
        String(body.license_summary || 'Commercial License').slice(0, 80),
        Math.max(0, Number(body.price_etb) || 0),
        String(body.preview_palette || '#0F291E:#C59B38').slice(0, 40)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  // =========================================================================
  // 11. DIVISION I: FINDIT SERVICES
  // =========================================================================
  router.get('/services', (req, res) => {
    const category = String(req.query.category || 'all').trim();
    const city = String(req.query.city || 'All').trim();
    const rows = db.prepare("SELECT * FROM global_services WHERE status = 'approved' ORDER BY id DESC").all() as Array<Record<string, unknown>>;
    const filtered = rows.filter((s) => {
      if (category !== 'all' && s.category !== category) return false;
      if (city !== 'All' && String(s.city).toLowerCase() !== city.toLowerCase()) return false;
      return true;
    });
    res.json({ services: filtered });
  });

  router.post('/services', requireAuth, (req: AuthedReq, res) => {
    const body = req.body as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    if (!title || description.length < 15) {
      res.status(400).json({ error: 'Service title and description (15+ chars) are required.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_services (provider_id, provider_name, category, title, title_am, city, price_from_etb, response_sla, phone, description, verified, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'approved')`
      )
      .run(
        req.user!.id,
        String(body.provider_name || req.user!.name).trim().slice(0, 100),
        String(body.category || 'home-repairs').slice(0, 40),
        title.slice(0, 140),
        String(body.title_am || '').trim().slice(0, 140),
        String(body.city || req.user!.city || 'Addis Ababa').trim().slice(0, 60),
        Math.max(0, Number(body.price_from_etb) || 500),
        String(body.response_sla || 'Same-day response').trim().slice(0, 60),
        String(body.phone || req.user!.phone || '0716904480').trim().slice(0, 30),
        description.slice(0, 1500)
      );
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  router.post('/services/:id/book', attachUser, (req: AuthedReq, res) => {
    const serviceId = Number(req.params.id);
    const service = db.prepare("SELECT id, title, provider_id FROM global_services WHERE id = ? AND status = 'approved'").get(serviceId) as
      | { id: number; title: string; provider_id: number | null }
      | undefined;
    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    const customerName = String(req.body?.customer_name || req.user?.name || '').trim();
    const customerPhone = String(req.body?.customer_phone || req.user?.phone || '').trim();
    if (!customerName || !customerPhone) {
      res.status(400).json({ error: 'Contact name and phone number are required to book a service.' });
      return;
    }
    const info = db
      .prepare(
        `INSERT INTO global_service_bookings (service_id, user_id, customer_name, customer_phone, city, preferred_date, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        serviceId,
        req.user?.id || null,
        customerName.slice(0, 80),
        customerPhone.slice(0, 30),
        String(req.body?.city || 'Addis Ababa').trim().slice(0, 60),
        String(req.body?.preferred_date || '').trim().slice(0, 40),
        String(req.body?.notes || '').trim().slice(0, 600)
      );
    res.status(201).json({ bookingId: Number(info.lastInsertRowid), serviceTitle: service.title });
  });

  router.get('/my-bookings', requireAuth, (req: AuthedReq, res) => {
    const bookings = db
      .prepare(
        `SELECT b.*, s.title as service_title
         FROM global_service_bookings b
         JOIN global_services s ON s.id = b.service_id
         WHERE b.user_id = ?
         ORDER BY b.created_at DESC`
      )
      .all(req.user!.id);
    res.json({ bookings });
  });

  // =========================================================================
  // 12. DIVISION J: FINDIT INTELLIGENCE (CONTEXT-AWARE AI)
  // =========================================================================
  router.post('/ai/assist', aiLimiter, attachUser, async (req: AuthedReq, res) => {
    const division = String(req.body?.division || 'intelligence').trim();
    const agentMode = String(req.body?.mode || 'universal').trim();
    const language = req.body?.language === 'am' ? 'am' : 'en';
    const prompt = String(req.body?.prompt || '').trim().slice(0, 2000);
    if (!prompt) {
      res.status(400).json({ error: 'Please enter a prompt or question.' });
      return;
    }

    try {
      const replyText = await runOrchestratedAi({
        taskType: `global_ai_${agentMode}`,
        prompt: `Division Context: ${division} | Agent Mode: ${agentMode} | Language: ${language === 'am' ? 'Amharic + English terms' : 'English'}\nUser Request: ${prompt}`,
        systemInstruction:
          'You are FINDIT AI inside FINDIT GLOBAL & FINDIT ETHIO. Provide accurate, practical, zero-fluff guidance tailored to the active division (Marketplace, Jobs, Social, Learn, Play, Sports, Digital Store, Creator, Services). Never claim to have executed payments, external emails, or unconfirmed purchases—state clearly when human confirmation is required.',
      });
      res.json({
        reply: replyText,
        provider: 'ai',
        humanApprovalRequired: true,
        division,
      });
    } catch {
      const localSummary =
        language === 'am'
          ? `[FINDIT AI · ${division.toUpperCase()}] ጥያቄዎ ተቀብሏል፦ "${prompt.slice(0, 100)}". በአሁኑ ጊዜ የውጭ AI ቁልፍ (API Key) ስላልተገናኘ ይህ አካባቢያዊ መመሪያ ነው። ማንኛውም ክፍያ ወይም መልዕክት ከመላኩ በፊት የእርስዎ ማረጋገጫ ያስፈልጋል።`
          : `[FINDIT AI · ${division.toUpperCase()} Local Copilot] Structured plan for "${prompt.slice(0, 100)}": 1) Filter verified Ethiopian & global entries inside ${division}. 2) Compare pricing in ETB/USD or official license terms. 3) Review and confirm before publishing or contacting providers (human approval required).`;
      res.json({
        reply: localSummary,
        provider: 'local_fallback',
        humanApprovalRequired: true,
        division,
      });
    }
  });

  // =========================================================================
  // 13. GLOBAL ADMIN COMMAND CENTER
  // =========================================================================
  router.get('/admin/overview', requireRole(['admin']), (_req, res) => {
    const divisions = db.prepare('SELECT * FROM global_division_settings ORDER BY sort_order ASC').all();
    const counts = {
      jobs: (db.prepare('SELECT COUNT(*) as c FROM global_jobs').get() as { c: number }).c,
      applications: (db.prepare('SELECT COUNT(*) as c FROM global_job_applications').get() as { c: number }).c,
      courses: (db.prepare('SELECT COUNT(*) as c FROM global_learn_courses').get() as { c: number }).c,
      enrollments: (db.prepare('SELECT COUNT(*) as c FROM global_learn_enrollments').get() as { c: number }).c,
      digitalApps: (db.prepare('SELECT COUNT(*) as c FROM global_digital_store_items').get() as { c: number }).c,
      sports: (db.prepare('SELECT COUNT(*) as c FROM global_sports_items').get() as { c: number }).c,
      socialPosts: (db.prepare('SELECT COUNT(*) as c FROM global_social_posts').get() as { c: number }).c,
      games: (db.prepare('SELECT COUNT(*) as c FROM global_play_games').get() as { c: number }).c,
      creatorAssets: (db.prepare('SELECT COUNT(*) as c FROM global_creator_assets').get() as { c: number }).c,
      services: (db.prepare('SELECT COUNT(*) as c FROM global_services').get() as { c: number }).c,
      bookings: (db.prepare('SELECT COUNT(*) as c FROM global_service_bookings').get() as { c: number }).c,
    };

    const topSearches = db
      .prepare(
        `SELECT query_text, division, COUNT(*) as searches, AVG(results_count) as avg_results
         FROM global_search_logs
         GROUP BY LOWER(query_text), division
         ORDER BY searches DESC LIMIT 20`
      )
      .all();

    const recentJobs = db.prepare('SELECT id, title, company_name, status, created_at FROM global_jobs ORDER BY id DESC LIMIT 15').all();
    const recentCourses = db.prepare('SELECT id, title, instructor_name, status, created_at FROM global_learn_courses ORDER BY id DESC LIMIT 15').all();
    const recentApps = db.prepare('SELECT id, title, developer_name, status, created_at FROM global_digital_store_items ORDER BY id DESC LIMIT 15').all();
    const recentPosts = db.prepare('SELECT id, title, author_name, body, status, created_at FROM global_social_posts ORDER BY id DESC LIMIT 15').all();
    const recentServices = db.prepare('SELECT id, title, provider_name, status, created_at FROM global_services ORDER BY id DESC LIMIT 15').all();

    res.json({
      divisions,
      counts,
      topSearches,
      moderationQueues: {
        jobs: recentJobs,
        courses: recentCourses,
        digitalApps: recentApps,
        socialPosts: recentPosts,
        services: recentServices,
      },
    });
  });

  router.patch('/admin/divisions/:id', requireRole(['admin']), (req: AuthedReq, res) => {
    const idOrSlug = String(req.params.id || '').trim();
    const enabled = req.body?.enabled ? 1 : 0;
    const row = db
      .prepare('SELECT division_id, slug, name FROM global_division_settings WHERE division_id = ? OR slug = ?')
      .get(idOrSlug, idOrSlug) as { division_id: string; slug: string; name: string } | undefined;

    if (!row) {
      res.status(404).json({ error: 'Division not found.' });
      return;
    }

    db.prepare("UPDATE global_division_settings SET enabled = ?, updated_at = datetime('now') WHERE division_id = ?").run(
      enabled,
      row.division_id
    );
    logAudit(req.user!.id, enabled ? 'division_enabled' : 'division_disabled', 'global_division', row.division_id, {
      slug: row.slug,
      name: row.name,
    });
    res.json({ ok: true, division_id: row.division_id, enabled: enabled === 1 });
  });

  router.patch('/admin/moderate', requireRole(['admin']), (req: AuthedReq, res) => {
    const { entityType, id, status } = req.body as { entityType?: string; id?: number; status?: string };
    const cleanStatus = ['approved', 'pending', 'rejected', 'removed', 'closed'].includes(String(status))
      ? String(status)
      : '';
    const numId = Number(id);
    if (!cleanStatus || !Number.isInteger(numId) || numId <= 0) {
      res.status(400).json({ error: 'Valid entityType, id, and status are required.' });
      return;
    }

    const tableMap: Record<string, string> = {
      job: 'global_jobs',
      course: 'global_learn_courses',
      app: 'global_digital_store_items',
      post: 'global_social_posts',
      service: 'global_services',
      game: 'global_play_games',
      asset: 'global_creator_assets',
    };

    const table = tableMap[String(entityType)];
    if (!table) {
      res.status(400).json({ error: 'Unsupported moderation entityType.' });
      return;
    }

    db.prepare(`UPDATE ${table} SET status = ? WHERE id = ?`).run(cleanStatus, numId);
    logAudit(req.user!.id, 'global_content_moderation', String(entityType), String(numId), { status: cleanStatus });
    res.json({ ok: true });
  });

  return router;
}
