import { db } from './db.ts';
import type {
  GeoCityStat,
  MoneyRadarDateRange,
  MoneyRadarSummary,
  OpportunityRadarSignal,
  PeriodComparison,
  SearchPhraseRow,
  TrafficSourceRow,
} from '../types/moneyRadar.ts';

const ETHIOPIAN_CANONICAL_CITIES = [
  'Addis Ababa',
  'Adama',
  'Hawassa',
  'Arba Minch',
  'Bahir Dar',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
];

export function sanitizeAnalyticsText(raw: string, maxLen = 120): string {
  const cleaned = String(raw || '').trim().slice(0, maxLen);
  // Strip accidental emails, long card/phone digit sequences, or password-like key/value leaks
  if (!cleaned) return '';
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(cleaned)) {
    return '[redacted-email]';
  }
  if (/(?:password|passwd|pin|cvv|otp|secret|token)\s*[:=]/i.test(cleaned)) {
    return '[redacted-sensitive]';
  }
  if (/(?:\+?251|0)?\d[\d\s-]{8,}\d/.test(cleaned) && cleaned.replace(/\D/g, '').length >= 9) {
    return '[redacted-number]';
  }
  return cleaned;
}

export function normalizeCityName(rawCity: string): string {
  const lower = String(rawCity || '').trim().toLowerCase();
  if (!lower) return 'Addis Ababa';
  if (lower.includes('addis')) return 'Addis Ababa';
  if (lower.includes('adama') || lower.includes('nazret')) return 'Adama';
  if (lower.includes('hawassa') || lower.includes('awasa')) return 'Hawassa';
  if (lower.includes('arba') && lower.includes('minch')) return 'Arba Minch';
  if (lower.includes('bahir') && lower.includes('dar')) return 'Bahir Dar';
  if (lower.includes('dire') && lower.includes('dawa')) return 'Dire Dawa';
  if (lower.includes('mekel')) return 'Mekelle';
  if (lower.includes('jimma') || lower.includes('jima')) return 'Jimma';
  if (lower.includes('gondar') || lower.includes('gonder')) return 'Gondar';
  return rawCity.trim().slice(0, 60);
}

export function classifyTrafficSource(
  referrerSource: string,
  utmSource: string,
  utmMedium: string
): TrafficSourceRow['source'] {
  const combined = `${utmSource} ${utmMedium} ${referrerSource}`.toLowerCase();
  if (combined.includes('google') && !combined.includes('cpc') && !combined.includes('ads')) {
    return 'Google Organic Search';
  }
  if (combined.includes('facebook') || combined.includes('fb.') || combined.includes('fb_') || combined === 'fb') {
    return 'Facebook';
  }
  if (combined.includes('tiktok')) {
    return 'TikTok';
  }
  if (combined.includes('telegram') || combined.includes('t.me') || combined.includes('tg')) {
    return 'Telegram';
  }
  if (
    combined.includes('bing') ||
    combined.includes('yahoo') ||
    combined.includes('duckduckgo') ||
    combined.includes('yandex') ||
    combined.includes('baidu') ||
    combined.includes('google')
  ) {
    return 'Other Search Engines';
  }
  if (!referrerSource || referrerSource === 'direct' || referrerSource === '(direct)' || referrerSource === 'none') {
    return utmSource && utmSource !== 'direct' ? 'Referral Websites' : 'Direct';
  }
  return 'Referral Websites';
}

function detectScriptType(text: string): 'en' | 'am' | 'mixed' {
  const hasAmharic = /[\u1200-\u137F]/.test(text);
  const hasLatin = /[A-Za-z]/.test(text);
  if (hasAmharic && hasLatin) return 'mixed';
  if (hasAmharic) return 'am';
  return 'en';
}

function resolveDateBounds(range: MoneyRadarDateRange, customFrom?: string, customTo?: string): {
  range: MoneyRadarDateRange;
  fromSql: string;
  toSql: string;
  fromDate: string;
  toDate: string;
} {
  const now = new Date();
  const isoDay = (d: Date) => d.toISOString().slice(0, 10);
  const todayStr = isoDay(now);

  if (range === 'yesterday') {
    const y = new Date(now.getTime() - 86400_000);
    const yStr = isoDay(y);
    return {
      range: 'yesterday',
      fromSql: `${yStr} 00:00:00`,
      toSql: `${yStr} 23:59:59`,
      fromDate: yStr,
      toDate: yStr,
    };
  }
  if (range === '7d' || range === '30d' || range === '90d') {
    const days = range === '7d' ? 6 : range === '30d' ? 29 : 89;
    const start = new Date(now.getTime() - days * 86400_000);
    const sStr = isoDay(start);
    return {
      range,
      fromSql: `${sStr} 00:00:00`,
      toSql: `${todayStr} 23:59:59`,
      fromDate: sStr,
      toDate: todayStr,
    };
  }
  if (range === 'custom' && customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom)) {
    const safeTo = customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo) ? customTo : todayStr;
    const [fromFinal, toFinal] = customFrom <= safeTo ? [customFrom, safeTo] : [safeTo, customFrom];
    return {
      range: 'custom',
      fromSql: `${fromFinal} 00:00:00`,
      toSql: `${toFinal} 23:59:59`,
      fromDate: fromFinal,
      toDate: toFinal,
    };
  }
  return {
    range: 'today',
    fromSql: `${todayStr} 00:00:00`,
    toSql: `${todayStr} 23:59:59`,
    fromDate: todayStr,
    toDate: todayStr,
  };
}

function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) return current > 0 ? 100 : null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

function buildComparison(label: string, curStart: string, curEnd: string, prevStart: string, prevEnd: string): PeriodComparison {
  const curEvents = db
    .prepare(
      `SELECT COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(curStart, curEnd) as { visitors: number; sessions: number };

  const prevEvents = db
    .prepare(
      `SELECT COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(prevStart, prevEnd) as { visitors: number; sessions: number };

  const curOrders = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM orders
         WHERE order_status != 'cancelled'
           AND payment_status IN ('paid', 'cod_confirmed')
           AND created_at >= ? AND created_at <= ?`
      )
      .get(curStart, curEnd) as { c: number }
  ).c;

  const prevOrders = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM orders
         WHERE order_status != 'cancelled'
           AND payment_status IN ('paid', 'cod_confirmed')
           AND created_at >= ? AND created_at <= ?`
      )
      .get(prevStart, prevEnd) as { c: number }
  ).c;

  return {
    label,
    currentVisitors: Number(curEvents.visitors || 0),
    previousVisitors: Number(prevEvents.visitors || 0),
    visitorDeltaPct: pctDelta(Number(curEvents.visitors || 0), Number(prevEvents.visitors || 0)),
    currentSessions: Number(curEvents.sessions || 0),
    previousSessions: Number(prevEvents.sessions || 0),
    sessionDeltaPct: pctDelta(Number(curEvents.sessions || 0), Number(prevEvents.sessions || 0)),
    currentOrders: Number(curOrders || 0),
    previousOrders: Number(prevOrders || 0),
  };
}

export function getAdminPendingEnquiriesBadge(): {
  pendingEnquiriesBadge: number;
  openInquiries: number;
  openRfqs: number;
  newBuyerAlerts: number;
} {
  const openInquiries = (
    db.prepare("SELECT COUNT(*) as c FROM inquiries WHERE status = 'open'").get() as { c: number }
  ).c;
  const openRfqs = (
    db.prepare("SELECT COUNT(*) as c FROM wholesale_rfqs WHERE status = 'open'").get() as { c: number }
  ).c;
  const newBuyerAlerts = (
    db.prepare("SELECT COUNT(*) as c FROM buyer_alerts WHERE status = 'new'").get() as { c: number }
  ).c;
  return {
    pendingEnquiriesBadge: Number(openInquiries || 0) + Number(openRfqs || 0) + Number(newBuyerAlerts || 0),
    openInquiries: Number(openInquiries || 0),
    openRfqs: Number(openRfqs || 0),
    newBuyerAlerts: Number(newBuyerAlerts || 0),
  };
}

export function computeMoneyRadarSummary(params: {
  range?: string;
  from?: string;
  to?: string;
}): MoneyRadarSummary {
  const requestedRange = (
    ['today', 'yesterday', '7d', '30d', '90d', 'custom'].includes(String(params.range || ''))
      ? params.range
      : 'today'
  ) as MoneyRadarDateRange;

  const bounds = resolveDateBounds(requestedRange, params.from, params.to);
  const { fromSql, toSql, fromDate, toDate } = bounds;

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const yestStr = new Date(now.getTime() - 86400_000).toISOString().slice(0, 10);
  const d7Start = new Date(now.getTime() - 6 * 86400_000).toISOString().slice(0, 10);
  const d14Start = new Date(now.getTime() - 13 * 86400_000).toISOString().slice(0, 10);
  const d8End = new Date(now.getTime() - 7 * 86400_000).toISOString().slice(0, 10);
  const d30Start = new Date(now.getTime() - 29 * 86400_000).toISOString().slice(0, 10);
  const d60Start = new Date(now.getTime() - 59 * 86400_000).toISOString().slice(0, 10);
  const d31End = new Date(now.getTime() - 30 * 86400_000).toISOString().slice(0, 10);

  // 1. Live Visitors
  const todayCounts = db
    .prepare(
      `SELECT COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions,
              SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) as page_views
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(`${todayStr} 00:00:00`, `${todayStr} 23:59:59`) as {
    visitors: number;
    sessions: number;
    page_views: number;
  };

  const activeWindowMinutes = 5;
  const activeNow = (
    db
      .prepare("SELECT COUNT(DISTINCT session_id) as c FROM user_events WHERE created_at >= datetime('now', '-5 minutes')")
      .get() as { c: number }
  ).c;

  const rangeCounts = db
    .prepare(
      `SELECT COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions,
              SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) as page_views
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(fromSql, toSql) as {
    visitors: number;
    sessions: number;
    page_views: number;
  };

  // New vs Returning in selected range (comparing first_seen against fromSql)
  const visitorBreakdown = db
    .prepare(
      `SELECT
         SUM(CASE WHEN first_seen >= ? THEN 1 ELSE 0 END) as new_visitors,
         SUM(CASE WHEN first_seen < ? THEN 1 ELSE 0 END) as returning_visitors
       FROM (
         SELECT ue.session_id,
                (SELECT MIN(all_ev.created_at) FROM user_events all_ev WHERE all_ev.session_id = ue.session_id) as first_seen
         FROM user_events ue
         WHERE ue.created_at >= ? AND ue.created_at <= ?
         GROUP BY ue.session_id
       )`
    )
    .get(fromSql, fromSql, fromSql, toSql) as { new_visitors: number | null; returning_visitors: number | null };

  // Session duration & bounce stats
  const sessionStats = db
    .prepare(
      `SELECT session_id || '|' || date(created_at) as sess_key,
              COUNT(*) as event_cnt,
              MAX(COALESCE(duration_sec, 0)) as explicit_dur,
              CAST((julianday(MAX(created_at)) - julianday(MIN(created_at))) * 86400 AS INTEGER) as span_dur
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY sess_key`
    )
    .all(fromSql, toSql) as Array<{
    sess_key: string;
    event_cnt: number;
    explicit_dur: number;
    span_dur: number;
  }>;

  const totalSessionsInRange = Number(rangeCounts.sessions || 0);
  let totalDurSec = 0;
  let bouncedSessions = 0;
  for (const s of sessionStats) {
    const dur = Math.max(Number(s.explicit_dur || 0), Number(s.span_dur || 0));
    totalDurSec += dur;
    if (s.event_cnt <= 1 && dur < 10) {
      bouncedSessions += 1;
    }
  }
  const avgEngagementSec = sessionStats.length > 0 ? Math.round(totalDurSec / sessionStats.length) : 0;
  const bounceRatePct =
    sessionStats.length > 0 ? Number(((bouncedSessions / sessionStats.length) * 100).toFixed(1)) : 0;
  const engagementRatePct = Number(Math.max(0, 100 - bounceRatePct).toFixed(1));

  const comparisons = {
    daily: buildComparison('Today vs Yesterday', `${todayStr} 00:00:00`, `${todayStr} 23:59:59`, `${yestStr} 00:00:00`, `${yestStr} 23:59:59`),
    weekly: buildComparison('Last 7 Days vs Prior 7 Days', `${d7Start} 00:00:00`, `${todayStr} 23:59:59`, `${d14Start} 00:00:00`, `${d8End} 23:59:59`),
    monthly: buildComparison('Last 30 Days vs Prior 30 Days', `${d30Start} 00:00:00`, `${todayStr} 23:59:59`, `${d60Start} 00:00:00`, `${d31End} 23:59:59`),
  };

  // Hourly breakdown
  const hourlyRaw = db
    .prepare(
      `SELECT strftime('%H', created_at) as hr,
              COUNT(DISTINCT session_id) as visitors,
              SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) as page_views,
              SUM(CASE WHEN event_type = 'search' THEN 1 ELSE 0 END) as searches
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY hr`
    )
    .all(fromSql, toSql) as Array<{ hr: string; visitors: number; page_views: number; searches: number }>;
  const hourlyMap = new Map(hourlyRaw.map((r) => [r.hr, r]));
  const hourlyTraffic = Array.from({ length: 24 }, (_, idx) => {
    const h = String(idx).padStart(2, '0');
    const row = hourlyMap.get(h);
    return {
      hour: `${h}:00`,
      visitors: Number(row?.visitors || 0),
      pageViews: Number(row?.page_views || 0),
      searches: Number(row?.searches || 0),
    };
  });

  // Daily trend across range
  const dailyEventsRaw = db
    .prepare(
      `SELECT date(created_at) as d,
              COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions,
              SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) as page_views
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY d
       ORDER BY d ASC`
    )
    .all(fromSql, toSql) as Array<{ d: string; visitors: number; sessions: number; page_views: number }>;
  const dailyOrdersRaw = db
    .prepare(
      `SELECT date(created_at) as d, COUNT(*) as orders
       FROM orders
       WHERE order_status != 'cancelled' AND payment_status IN ('paid', 'cod_confirmed')
         AND created_at >= ? AND created_at <= ?
       GROUP BY d`
    )
    .all(fromSql, toSql) as Array<{ d: string; orders: number }>;
  const ordersByDay = new Map(dailyOrdersRaw.map((r) => [r.d, Number(r.orders || 0)]));
  const dailyTrend = dailyEventsRaw.map((r) => ({
    date: r.d,
    visitors: Number(r.visitors || 0),
    sessions: Number(r.sessions || 0),
    pageViews: Number(r.page_views || 0),
    orders: ordersByDay.get(r.d) || 0,
  }));

  // 2. Live Search Intelligence
  const searchRows = db
    .prepare(
      `SELECT LOWER(TRIM(query_text)) as phrase,
              COUNT(*) as searches,
              SUM(CASE WHEN search_results_count = 0 THEN 1 ELSE 0 END) as zero_cnt,
              MAX(created_at) as last_at
       FROM user_events
       WHERE event_type = 'search' AND TRIM(query_text) != ''
         AND created_at >= ? AND created_at <= ?
       GROUP BY LOWER(TRIM(query_text))
       ORDER BY searches DESC
       LIMIT 30`
    )
    .all(fromSql, toSql) as Array<{ phrase: string; searches: number; zero_cnt: number; last_at: string }>;

  const activeProducts = db
    .prepare(
      `SELECT id, title, title_am, brand, category_slug, price_etb, stock, views
       FROM products
       WHERE approval_status = 'approved' AND (expires_at IS NULL OR expires_at > datetime('now'))`
    )
    .all() as Array<{
    id: number;
    title: string;
    title_am: string;
    brand: string;
    category_slug: string;
    price_etb: number;
    stock: number;
    views: number;
  }>;

  // Sessions that searched AND then clicked/viewed a product
  const searchClickSessions = db
    .prepare(
      `SELECT LOWER(TRIM(s.query_text)) as phrase,
              COUNT(DISTINCT s.session_id) as search_sessions,
              COUNT(DISTINCT c.session_id) as converted_sessions
       FROM user_events s
       LEFT JOIN user_events c
         ON c.session_id = s.session_id
         AND c.created_at >= s.created_at
         AND c.event_type IN ('view', 'view_item', 'click', 'select_item')
       WHERE s.event_type = 'search' AND TRIM(s.query_text) != ''
         AND s.created_at >= ? AND s.created_at <= ?
       GROUP BY LOWER(TRIM(s.query_text))`
    )
    .all(fromSql, toSql) as Array<{ phrase: string; search_sessions: number; converted_sessions: number }>;
  const searchConversionMap = new Map(searchClickSessions.map((r) => [r.phrase, r]));

  const topPhrases: SearchPhraseRow[] = [];
  const zeroResultSearches: Array<{ phrase: string; searches: number; lastSearchedAt: string }> = [];
  const noListingSearches: Array<{ phrase: string; searches: number; activeMatches: number }> = [];
  const brandScore = new Map<string, number>();
  const productSearchScore = new Map<number, number>();

  for (const row of searchRows) {
    const cleanPhrase = sanitizeAnalyticsText(row.phrase, 100);
    if (!cleanPhrase || cleanPhrase.startsWith('[redacted')) continue;
    const tokens = cleanPhrase.split(/\s+/).filter((t) => t.length >= 2);
    const matches = activeProducts.filter((p) => {
      const hay = `${p.title} ${p.title_am} ${p.brand} ${p.category_slug}`.toLowerCase();
      return tokens.length > 0 && tokens.every((t) => hay.includes(t));
    });

    for (const m of matches.slice(0, 3)) {
      if (m.brand) {
        brandScore.set(m.brand, (brandScore.get(m.brand) || 0) + row.searches);
      }
      productSearchScore.set(m.id, (productSearchScore.get(m.id) || 0) + row.searches);
    }

    const conv = searchConversionMap.get(row.phrase);
    const clickConversions = Number(conv?.converted_sessions || 0);
    const searchSess = Number(conv?.search_sessions || row.searches || 1);
    const searchToClickPct = Number(Math.min(100, (clickConversions / Math.max(1, searchSess)) * 100).toFixed(1));

    topPhrases.push({
      phrase: cleanPhrase,
      scriptType: detectScriptType(cleanPhrase),
      searches: Number(row.searches || 0),
      zeroResultCount: Number(row.zero_cnt || 0),
      activeMatchingListings: matches.length,
      clickConversions,
      searchToClickPct,
    });

    if (Number(row.zero_cnt || 0) > 0) {
      zeroResultSearches.push({
        phrase: cleanPhrase,
        searches: Number(row.zero_cnt || 0),
        lastSearchedAt: row.last_at,
      });
    }
    if (matches.length === 0) {
      noListingSearches.push({
        phrase: cleanPhrase,
        searches: Number(row.searches || 0),
        activeMatches: 0,
      });
    }
  }

  // Merge explicit brand_tag searches
  const explicitBrandRows = db
    .prepare(
      `SELECT TRIM(brand_tag) as brand, COUNT(*) as c
       FROM user_events
       WHERE event_type = 'search' AND TRIM(brand_tag) != '' AND created_at >= ? AND created_at <= ?
       GROUP BY TRIM(brand_tag)`
    )
    .all(fromSql, toSql) as Array<{ brand: string; c: number }>;
  for (const eb of explicitBrandRows) {
    brandScore.set(eb.brand, (brandScore.get(eb.brand) || 0) + Number(eb.c || 0));
  }

  const mostSearchedBrands = Array.from(brandScore.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([brand, searches]) => ({ brand, searches }));

  const mostSearchedProducts = Array.from(productSearchScore.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([productId, searches]) => {
      const p = activeProducts.find((x) => x.id === productId);
      return {
        productId,
        title: p?.title || `Listing #${productId}`,
        titleAm: p?.title_am || '',
        searches,
        activeStock: Number(p?.stock || 0),
      };
    });

  const searchedCategoriesRaw = db
    .prepare(
      `SELECT ue.category_slug, COALESCE(c.name_en, ue.category_slug) as cat_name, COUNT(*) as searches
       FROM user_events ue
       LEFT JOIN categories c ON c.slug = ue.category_slug
       WHERE ue.event_type IN ('search', 'view', 'view_item', 'select_item')
         AND TRIM(ue.category_slug) != ''
         AND ue.created_at >= ? AND ue.created_at <= ?
       GROUP BY ue.category_slug
       ORDER BY searches DESC
       LIMIT 10`
    )
    .all(fromSql, toSql) as Array<{ category_slug: string; cat_name: string; searches: number }>;
  const mostSearchedCategories = searchedCategoriesRaw.map((r) => ({
    categorySlug: r.category_slug,
    categoryName: r.cat_name,
    searches: Number(r.searches || 0),
  }));

  const totalSearches = topPhrases.reduce((s, r) => s + r.searches, 0);
  const totalSearchSess = searchClickSessions.reduce((s, r) => s + Number(r.search_sessions || 0), 0);
  const totalSearchClicks = searchClickSessions.reduce((s, r) => s + Number(r.converted_sessions || 0), 0);
  const overallSearchToClickPct =
    totalSearchSess > 0 ? Number(Math.min(100, (totalSearchClicks / totalSearchSess) * 100).toFixed(1)) : 0;

  // 3. Traffic Source Intelligence
  const sessionSources = db
    .prepare(
      `SELECT session_id,
              MAX(COALESCE(NULLIF(TRIM(referrer_source), ''), 'direct')) as ref_src,
              MAX(COALESCE(NULLIF(TRIM(utm_source), ''), '')) as utm_src,
              MAX(COALESCE(NULLIF(TRIM(utm_medium), ''), '')) as utm_med,
              MAX(COALESCE(NULLIF(TRIM(utm_campaign), ''), '')) as utm_camp,
              COUNT(DISTINCT date(created_at)) as sess_cnt
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY session_id`
    )
    .all(fromSql, toSql) as Array<{
    session_id: string;
    ref_src: string;
    utm_src: string;
    utm_med: string;
    utm_camp: string;
    sess_cnt: number;
  }>;

  const purchaseSessionsRows = db
    .prepare(
      `SELECT DISTINCT session_id FROM user_events
       WHERE event_type = 'purchase' AND created_at >= ? AND created_at <= ?`
    )
    .all(fromSql, toSql) as Array<{ session_id: string }>;
  const purchaseSessionSet = new Set(purchaseSessionsRows.map((r) => r.session_id));

  const leadSessionsRows = db
    .prepare(
      `SELECT DISTINCT session_id FROM user_events
       WHERE event_type IN ('generate_lead', 'contact_seller', 'whatsapp_click')
         AND created_at >= ? AND created_at <= ?`
    )
    .all(fromSql, toSql) as Array<{ session_id: string }>;
  const leadSessionSet = new Set(leadSessionsRows.map((r) => r.session_id));

  const allSourcesOrder: TrafficSourceRow['source'][] = [
    'Google Organic Search',
    'Facebook',
    'TikTok',
    'Telegram',
    'Direct',
    'Other Search Engines',
    'Referral Websites',
  ];
  const sourceAcc = new Map<
    TrafficSourceRow['source'],
    { visitors: number; sessions: number; conversions: number }
  >(allSourcesOrder.map((s) => [s, { visitors: 0, sessions: 0, conversions: 0 }]));

  const campaignMap = new Map<
    string,
    { utmSource: string; utmMedium: string; utmCampaign: string; visitors: number; leads: number; orders: number }
  >();

  for (const s of sessionSources) {
    const srcBucket = classifyTrafficSource(s.ref_src, s.utm_src, s.utm_med);
    const cur = sourceAcc.get(srcBucket)!;
    cur.visitors += 1;
    cur.sessions += Number(s.sess_cnt || 1);
    if (purchaseSessionSet.has(s.session_id)) cur.conversions += 1;

    if (s.utm_src || s.utm_camp || s.utm_med) {
      const uSrc = s.utm_src || s.ref_src || 'direct';
      const uMed = s.utm_med || 'organic';
      const uCamp = s.utm_camp || '(not set)';
      const key = `${uSrc}|${uMed}|${uCamp}`;
      const existingCamp = campaignMap.get(key) || {
        utmSource: uSrc,
        utmMedium: uMed,
        utmCampaign: uCamp,
        visitors: 0,
        leads: 0,
        orders: 0,
      };
      existingCamp.visitors += 1;
      if (leadSessionSet.has(s.session_id)) existingCamp.leads += 1;
      if (purchaseSessionSet.has(s.session_id)) existingCamp.orders += 1;
      campaignMap.set(key, existingCamp);
    }
  }

  const totalClassifiedVisitors = Math.max(1, sessionSources.length);
  const trafficSources: TrafficSourceRow[] = allSourcesOrder.map((src) => {
    const d = sourceAcc.get(src)!;
    return {
      source: src,
      visitors: d.visitors,
      sessions: d.sessions,
      pctOfTotal: sessionSources.length > 0 ? Number(((d.visitors / totalClassifiedVisitors) * 100).toFixed(1)) : 0,
      conversions: d.conversions,
      conversionRatePct: d.visitors > 0 ? Number(((d.conversions / d.visitors) * 100).toFixed(1)) : 0,
    };
  });

  const campaigns = Array.from(campaignMap.values())
    .sort((a, b) => b.orders - a.orders || b.leads - a.leads || b.visitors - a.visitors)
    .slice(0, 12)
    .map((c) => ({
      ...c,
      conversionRatePct: c.visitors > 0 ? Number(((c.orders / c.visitors) * 100).toFixed(1)) : 0,
    }));

  // 4. Geographical Visitor Map (privacy-conscious aggregate city buckets)
  const geoRaw = db
    .prepare(
      `SELECT COALESCE(NULLIF(TRIM(city), ''), 'Addis Ababa') as raw_city,
              COALESCE(NULLIF(TRIM(country), ''), 'Ethiopia') as country,
              COUNT(DISTINCT session_id) as visitors,
              COUNT(DISTINCT session_id || '|' || date(created_at)) as sessions
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY raw_city, country`
    )
    .all(fromSql, toSql) as Array<{ raw_city: string; country: string; visitors: number; sessions: number }>;

  const ethioCityAgg = new Map<string, { visitors: number; sessions: number }>(
    ETHIOPIAN_CANONICAL_CITIES.map((c) => [c, { visitors: 0, sessions: 0 }])
  );
  ethioCityAgg.set('Other Ethiopia', { visitors: 0, sessions: 0 });
  const intlMap = new Map<string, number>();
  let internationalVisitors = 0;

  for (const row of geoRaw) {
    const isEth = row.country.toLowerCase().includes('ethiopia') || row.country === 'ET';
    if (isEth) {
      const canonicalCity = normalizeCityName(row.raw_city);
      const targetKey = ETHIOPIAN_CANONICAL_CITIES.includes(canonicalCity) ? canonicalCity : 'Other Ethiopia';
      const cur = ethioCityAgg.get(targetKey)!;
      cur.visitors += Number(row.visitors || 0);
      cur.sessions += Number(row.sessions || 0);
    } else {
      const ctry = row.country.slice(0, 60) || 'International';
      internationalVisitors += Number(row.visitors || 0);
      intlMap.set(ctry, (intlMap.get(ctry) || 0) + Number(row.visitors || 0));
    }
  }

  const totalGeoVisitors = Math.max(
    1,
    Array.from(ethioCityAgg.values()).reduce((s, v) => s + v.visitors, 0) + internationalVisitors
  );
  const ethiopiaCities: GeoCityStat[] = Array.from(ethioCityAgg.entries())
    .map(([city, stat]) => ({
      city,
      country: 'Ethiopia',
      visitors: stat.visitors,
      sessions: stat.sessions,
      pctOfTotal: Number(((stat.visitors / totalGeoVisitors) * 100).toFixed(1)),
    }))
    .sort((a, b) => b.visitors - a.visitors);

  const internationalRegions = Array.from(intlMap.entries())
    .map(([country, visitors]) => ({ country, visitors }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, 10);

  // 5. Visitor Behavior & Funnel
  const mostVisitedPages = (
    db
      .prepare(
        `SELECT COALESCE(NULLIF(TRIM(page_path), ''), '/') as page_path,
                COUNT(*) as views,
                COUNT(DISTINCT session_id) as unique_visitors
         FROM user_events
         WHERE event_type = 'page_view' AND created_at >= ? AND created_at <= ?
         GROUP BY page_path
         ORDER BY views DESC
         LIMIT 10`
      )
      .all(fromSql, toSql) as Array<{ page_path: string; views: number; unique_visitors: number }>
  ).map((r) => ({
    pagePath: r.page_path,
    views: Number(r.views || 0),
    uniqueVisitors: Number(r.unique_visitors || 0),
  }));

  const mostViewedProductsRaw = db
    .prepare(
      `SELECT p.id, p.sku, p.title, p.title_am, COALESCE(c.name_en, p.category_slug) as category_name,
              p.price_etb, p.stock, p.views,
              COALESCE((SELECT COUNT(*) FROM seller_leads sl WHERE sl.product_id = p.id), 0) +
              COALESCE((SELECT COUNT(*) FROM inquiries inq WHERE inq.product_id = p.id), 0) as contacts
       FROM products p
       LEFT JOIN categories c ON c.slug = p.category_slug
       WHERE p.approval_status = 'approved'
       ORDER BY p.views DESC, contacts DESC
       LIMIT 10`
    )
    .all() as Array<{
    id: number;
    sku: string;
    title: string;
    title_am: string;
    category_name: string;
    price_etb: number;
    stock: number;
    views: number;
    contacts: number;
  }>;

  const mostClickedCards = (
    db
      .prepare(
        `SELECT ue.product_id, p.title, COUNT(*) as clicks
         FROM user_events ue
         JOIN products p ON p.id = ue.product_id
         WHERE ue.event_type IN ('click', 'select_item')
           AND ue.created_at >= ? AND ue.created_at <= ?
         GROUP BY ue.product_id
         ORDER BY clicks DESC
         LIMIT 8`
      )
      .all(fromSql, toSql) as Array<{ product_id: number; title: string; clicks: number }>
  ).map((r) => ({ productId: r.product_id, title: r.title, clicks: Number(r.clicks || 0) }));

  const compareActivityCount = (
    db
      .prepare(
        "SELECT COUNT(*) as c FROM user_events WHERE event_type = 'compare_item' AND created_at >= ? AND created_at <= ?"
      )
      .get(fromSql, toSql) as { c: number }
  ).c;

  const topComparedProducts = (
    db
      .prepare(
        `SELECT ue.product_id, p.title, COUNT(*) as compares
         FROM user_events ue
         JOIN products p ON p.id = ue.product_id
         WHERE ue.event_type = 'compare_item' AND ue.created_at >= ? AND ue.created_at <= ?
         GROUP BY ue.product_id
         ORDER BY compares DESC
         LIMIT 5`
      )
      .all(fromSql, toSql) as Array<{ product_id: number; title: string; compares: number }>
  ).map((r) => ({ productId: r.product_id, title: r.title, compares: Number(r.compares || 0) }));

  const behaviorCounters = db
    .prepare(
      `SELECT
         SUM(CASE WHEN event_type = 'seller_profile_view' THEN 1 ELSE 0 END) as seller_visits,
         SUM(CASE WHEN event_type = 'contact_seller' THEN 1 ELSE 0 END) as contact_clicks,
         SUM(CASE WHEN event_type = 'whatsapp_click' THEN 1 ELSE 0 END) as wa_clicks,
         SUM(CASE WHEN event_type = 'add_to_favorites' THEN 1 ELSE 0 END) as favs,
         SUM(CASE WHEN event_type = 'generate_lead' THEN 1 ELSE 0 END) as leads,
         SUM(CASE WHEN event_type IN ('begin_checkout', 'cart_add') THEN 1 ELSE 0 END) as checkouts,
         SUM(CASE WHEN event_type = 'purchase' THEN 1 ELSE 0 END) as purchases
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(fromSql, toSql) as {
    seller_visits: number | null;
    contact_clicks: number | null;
    wa_clicks: number | null;
    favs: number | null;
    leads: number | null;
    checkouts: number | null;
    purchases: number | null;
  };

  const sellerLeadEvents = (
    db
      .prepare("SELECT COUNT(*) as c FROM seller_leads WHERE created_at >= ? AND created_at <= ?")
      .get(fromSql, toSql) as { c: number }
  ).c;
  const whatsappLeadEvents = (
    db
      .prepare("SELECT COUNT(*) as c FROM seller_leads WHERE channel = 'whatsapp' AND created_at >= ? AND created_at <= ?")
      .get(fromSql, toSql) as { c: number }
  ).c;
  const inquiriesRangeCount = (
    db
      .prepare('SELECT COUNT(*) as c FROM inquiries WHERE created_at >= ? AND created_at <= ?')
      .get(fromSql, toSql) as { c: number }
  ).c;
  const rfqsRangeCount = (
    db
      .prepare('SELECT COUNT(*) as c FROM wholesale_rfqs WHERE created_at >= ? AND created_at <= ?')
      .get(fromSql, toSql) as { c: number }
  ).c;

  // Distinct session progression through funnel stages
  const funnelSessions = db
    .prepare(
      `SELECT
         COUNT(DISTINCT session_id) as visitors,
         COUNT(DISTINCT CASE WHEN event_type = 'search' THEN session_id END) as searchers,
         COUNT(DISTINCT CASE WHEN event_type IN ('view', 'view_item', 'click', 'select_item') THEN session_id END) as viewers,
         COUNT(DISTINCT CASE WHEN event_type IN ('contact_seller', 'whatsapp_click', 'seller_profile_view') THEN session_id END) as contacters,
         COUNT(DISTINCT CASE WHEN event_type = 'generate_lead' THEN session_id END) as enquirers,
         COUNT(DISTINCT CASE WHEN event_type = 'purchase' THEN session_id END) as buyers
       FROM user_events
       WHERE created_at >= ? AND created_at <= ?`
    )
    .get(fromSql, toSql) as {
    visitors: number;
    searchers: number;
    viewers: number;
    contacters: number;
    enquirers: number;
    buyers: number;
  };

  const confirmedSalesStats = db
    .prepare(
      `SELECT COUNT(*) as confirmed_sales,
              COALESCE(SUM(total_etb), 0) as confirmed_revenue
       FROM orders
       WHERE order_status != 'cancelled'
         AND payment_status IN ('paid', 'cod_confirmed')
         AND created_at >= ? AND created_at <= ?`
    )
    .get(fromSql, toSql) as { confirmed_sales: number; confirmed_revenue: number };

  const enquiryCountCombined = Math.max(
    Number(funnelSessions.enquirers || 0),
    Number(inquiriesRangeCount || 0) + Number(rfqsRangeCount || 0)
  );
  const contactCountCombined = Math.max(
    Number(funnelSessions.contacters || 0),
    Number(sellerLeadEvents || 0)
  );
  const purchaseCountCombined = Math.max(
    Number(funnelSessions.buyers || 0),
    Number(confirmedSalesStats.confirmed_sales || 0)
  );

  const rawSteps: Array<{ step: MoneyRadarSummary['behavior']['funnel'][number]['step']; label: string; count: number }> = [
    { step: 'VISITOR', label: 'Unique Visitors', count: Number(funnelSessions.visitors || 0) },
    { step: 'SEARCH', label: 'Searched Catalog', count: Number(funnelSessions.searchers || 0) },
    { step: 'PRODUCT VIEW', label: 'Viewed Product', count: Number(funnelSessions.viewers || 0) },
    { step: 'SELLER CONTACT', label: 'Contacted Seller', count: contactCountCombined },
    { step: 'ENQUIRY', label: 'Submitted Enquiry / RFQ', count: enquiryCountCombined },
    { step: 'PURCHASE', label: 'Confirmed Purchase', count: purchaseCountCombined },
  ];

  const baseVisitors = Math.max(1, rawSteps[0].count);
  let biggestDropOff: { step: string; dropOffPct: number } | null = null;
  const funnel = rawSteps.map((st, idx) => {
    const prev = idx > 0 ? rawSteps[idx - 1].count : st.count;
    const dropOffFromPrevPct =
      idx > 0 && prev > 0 ? Number(Math.max(0, ((prev - st.count) / prev) * 100).toFixed(1)) : 0;
    if (idx > 0 && prev > 0 && (!biggestDropOff || dropOffFromPrevPct > biggestDropOff.dropOffPct)) {
      biggestDropOff = { step: `${rawSteps[idx - 1].step} -> ${st.step}`, dropOffPct: dropOffFromPrevPct };
    }
    return {
      step: st.step,
      label: st.label,
      count: st.count,
      pctOfVisitors: rawSteps[0].count > 0 ? Number(Math.min(100, (st.count / baseVisitors) * 100).toFixed(1)) : 0,
      dropOffFromPrevPct,
    };
  });

  // 6. Money & Revenue Intelligence (STRICT: confirmed/verified ledger & payments ONLY)
  const revenueLedgerRows = db
    .prepare(
      `SELECT source, COALESCE(SUM(amount_etb), 0) as total_etb, COUNT(*) as entries
       FROM revenue_ledger
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY source
       ORDER BY total_etb DESC`
    )
    .all(fromSql, toSql) as Array<{ source: string; total_etb: number; entries: number }>;

  const streamMap = new Map(revenueLedgerRows.map((r) => [r.source, { amount: Number(r.total_etb || 0), entries: Number(r.entries || 0) }]));
  const earnedCommissionFromOrders = (
    db
      .prepare(
        `SELECT COALESCE(SUM(commission_amount_etb), 0) as s
         FROM commissions
         WHERE status = 'earned' AND created_at >= ? AND created_at <= ?`
      )
      .get(fromSql, toSql) as { s: number }
  ).s;

  const finditCommissionsEtb = Math.max(
    (streamMap.get('seller_commission')?.amount || 0) + (streamMap.get('wholesale_commission')?.amount || 0),
    Number(earnedCommissionFromOrders || 0)
  );
  const featuredListingRevenueEtb = streamMap.get('featured_listing')?.amount || 0;
  const advertisingRevenueEtb = streamMap.get('sponsored_ad')?.amount || 0;
  const sellerSubscriptionRevenueEtb = streamMap.get('seller_subscription')?.amount || 0;
  const totalVerifiedPlatformRevenueEtb = revenueLedgerRows.reduce((s, r) => s + Number(r.total_etb || 0), 0);

  const confirmedTransactionRevenueEtb = Number(confirmedSalesStats.confirmed_revenue || 0);
  const confirmedSalesCount = Number(confirmedSalesStats.confirmed_sales || 0);
  const averageOrderValueEtb =
    confirmedSalesCount > 0 ? Math.round(confirmedTransactionRevenueEtb / confirmedSalesCount) : 0;

  const pendingBadge = getAdminPendingEnquiriesBadge();

  const streamLabelMap: Record<string, string> = {
    seller_commission: 'Retail Seller Commissions',
    wholesale_commission: 'Wholesale Trade Commissions',
    featured_listing: 'Featured Listing Placements',
    sponsored_ad: 'Advertising Revenue',
    seller_subscription: 'Seller Subscriptions',
    digital_product_fee: 'Digital Product Fees',
    business_service: 'Business Services',
    affiliate_referral: 'Affiliate Referrals',
  };

  const dailyRevTrendRaw = db
    .prepare(
      `SELECT date(created_at) as d,
              COUNT(*) as sales_cnt,
              COALESCE(SUM(total_etb), 0) as gmv_etb
       FROM orders
       WHERE order_status != 'cancelled' AND payment_status IN ('paid', 'cod_confirmed')
         AND created_at >= ? AND created_at <= ?
       GROUP BY d
       ORDER BY d ASC`
    )
    .all(fromSql, toSql) as Array<{ d: string; sales_cnt: number; gmv_etb: number }>;

  const dailyPlatformRevRaw = db
    .prepare(
      `SELECT date(created_at) as d, COALESCE(SUM(amount_etb), 0) as rev_etb
       FROM revenue_ledger
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY d`
    )
    .all(fromSql, toSql) as Array<{ d: string; rev_etb: number }>;
  const platByDay = new Map(dailyPlatformRevRaw.map((r) => [r.d, Number(r.rev_etb || 0)]));
  const revDateSet = new Set([...dailyRevTrendRaw.map((r) => r.d), ...dailyPlatformRevRaw.map((r) => r.d)]);
  const dailyRevenueTrend = Array.from(revDateSet)
    .sort()
    .map((d) => {
      const ord = dailyRevTrendRaw.find((x) => x.d === d);
      return {
        date: d,
        gmvEtb: Number(ord?.gmv_etb || 0),
        platformRevenueEtb: platByDay.get(d) || 0,
        salesCount: Number(ord?.sales_cnt || 0),
      };
    });

  // 7. Buyer Demand Opportunity Radar (minimum real sample thresholds)
  const MIN_SEARCH_THRESHOLD = 2;
  const MIN_VIEW_THRESHOLD = 5;
  const signals: OpportunityRadarSignal[] = [];

  for (const phrase of topPhrases) {
    if (phrase.searches >= MIN_SEARCH_THRESHOLD && phrase.activeMatchingListings === 0) {
      signals.push({
        id: `zero-${phrase.phrase}`,
        signalType: 'zero_result_gap',
        title: `Zero-Result Search Gap: "${phrase.phrase}"`,
        summary: `${phrase.searches} recorded searches returned 0 matching active listings.`,
        recommendation: `Onboard verified Ethiopian suppliers or wholesale sellers carrying "${phrase.phrase}" immediately.`,
        sampleSize: phrase.searches,
        metricBadge: `${phrase.searches} searches · 0 listings`,
      });
    } else if (phrase.searches >= MIN_SEARCH_THRESHOLD && phrase.activeMatchingListings <= 3) {
      signals.push({
        id: `low-sup-${phrase.phrase}`,
        signalType: 'high_demand_low_supply',
        title: `High Demand / Low Supply: "${phrase.phrase}"`,
        summary: `${phrase.searches} searches detected with only ${phrase.activeMatchingListings} matching active listing(s).`,
        recommendation: `Recruit additional verified suppliers for "${phrase.phrase}" to avoid missed buyer conversions.`,
        sampleSize: phrase.searches,
        metricBadge: `${phrase.searches} searches · ${phrase.activeMatchingListings} active`,
      });
    }
  }

  for (const prod of mostViewedProductsRaw) {
    if (prod.views >= MIN_VIEW_THRESHOLD && prod.contacts === 0) {
      signals.push({
        id: `low-contact-${prod.id}`,
        signalType: 'high_views_low_contacts',
        title: `High Views, Low Contacts: ${prod.title}`,
        summary: `${prod.views} product views recorded with 0 seller contact or enquiry clicks.`,
        recommendation: `Review upfront ETB price competitiveness, add clearer local delivery terms, or verify seller badge.`,
        sampleSize: prod.views,
        metricBadge: `${prod.views} views · 0 contacts`,
      });
    }
  }

  // Products with enquiries/leads but 0 confirmed sales
  const enquiryNoSalesRows = db
    .prepare(
      `SELECT id, title, sales_count, enq_cnt FROM (
         SELECT p.id, p.title, p.sales_count,
                (SELECT COUNT(*) FROM inquiries inq WHERE inq.product_id = p.id) +
                (SELECT COUNT(*) FROM seller_leads sl WHERE sl.product_id = p.id) as enq_cnt
         FROM products p
         WHERE p.approval_status = 'approved' AND p.sales_count = 0
       )
       WHERE enq_cnt >= 1
       ORDER BY enq_cnt DESC
       LIMIT 4`
    )
    .all() as Array<{ id: number; title: string; sales_count: number; enq_cnt: number }>;

  for (const row of enquiryNoSalesRows) {
    signals.push({
      id: `enq-nosale-${row.id}`,
      signalType: 'enquiries_no_sales',
      title: `Enquiries Without Confirmed Checkout: ${row.title}`,
      summary: `${row.enq_cnt} buyer enquiry/lead(s) logged with 0 confirmed platform orders yet.`,
      recommendation: `Enable Telebirr/CBE instant checkout or COD confirmation reminder for buyers messaging on this item.`,
      sampleSize: row.enq_cnt,
      metricBadge: `${row.enq_cnt} enquiries · 0 orders`,
    });
  }

  if (mostSearchedCategories[0] && mostSearchedCategories[0].searches >= MIN_SEARCH_THRESHOLD) {
    const topCat = mostSearchedCategories[0];
    signals.push({
      id: `grow-cat-${topCat.categorySlug}`,
      signalType: 'growing_category',
      title: `Top Demand Category: ${topCat.categoryName}`,
      summary: `${topCat.searches} category searches & views logged in the selected period.`,
      recommendation: `Prioritize featured inventory and wholesale supplier verification inside ${topCat.categoryName}.`,
      sampleSize: topCat.searches,
      metricBadge: `${topCat.searches} interactions`,
    });
  }

  const topCity = ethiopiaCities.find((c) => c.visitors > 0 && c.city !== 'Other Ethiopia');
  if (topCity && topCity.visitors >= MIN_SEARCH_THRESHOLD) {
    signals.push({
      id: `grow-city-${topCity.city}`,
      signalType: 'growing_city',
      title: `Active City Hub: ${topCity.city}`,
      summary: `${topCity.visitors} unique visitor(s) (${topCity.pctOfTotal}% of traffic) originating from ${topCity.city}.`,
      recommendation: `Highlight local verified sellers and fast local delivery badges for buyers in ${topCity.city}.`,
      sampleSize: topCity.visitors,
      metricBadge: `${topCity.visitors} visitors · ${topCity.pctOfTotal}%`,
    });
  }

  // 8. Client Evaluation ("WHO IS VISITING MY WEBSITE?")
  const newVis = Number(visitorBreakdown.new_visitors || 0);
  const retVis = Number(visitorBreakdown.returning_visitors || 0);
  const totalUnique = Number(rangeCounts.visitors || 0);
  const topCityLabel = topCity ? `${topCity.city} (${topCity.pctOfTotal}%)` : 'Ethiopia';
  const topSrc = [...trafficSources].sort((a, b) => b.visitors - a.visitors)[0];
  const topSrcLabel = topSrc && topSrc.visitors > 0 ? `${topSrc.source} (${topSrc.pctOfTotal}%)` : 'Direct visits';

  const buyerAlertsInRange = (
    db
      .prepare('SELECT COUNT(*) as c FROM buyer_alerts WHERE created_at >= ? AND created_at <= ?')
      .get(fromSql, toSql) as { c: number }
  ).c;

  // 9. Privacy & Retention
  const retentionSetting = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'analytics_retention_days'")
    .get() as { value: string } | undefined;
  const retentionDays = Math.max(7, Math.min(365, Number(retentionSetting?.value || 90) || 90));
  const totalStoredEvents = (db.prepare('SELECT COUNT(*) as c FROM user_events').get() as { c: number }).c;
  const gaMeasurementId = (process.env.GA_MEASUREMENT_ID || '').trim();

  return {
    generatedAt: new Date().toISOString(),
    range: bounds.range,
    fromDate,
    toDate,
    activityWindowMinutes: activeWindowMinutes,
    liveVisitors: {
      uniqueVisitorsToday: Number(todayCounts.visitors || 0),
      totalSessionsToday: Number(todayCounts.sessions || 0),
      totalPageViewsToday: Number(todayCounts.page_views || 0),
      activeNow: Number(activeNow || 0),
      uniqueVisitorsInRange: totalUnique,
      totalSessionsInRange,
      totalPageViewsInRange: Number(rangeCounts.page_views || 0),
      newVisitors: newVis,
      returningVisitors: retVis,
      avgEngagementSec,
      bounceRatePct,
      engagementRatePct,
      comparisons,
      hourlyTraffic,
      dailyTrend,
    },
    searchIntelligence: {
      totalSearches,
      overallSearchToClickPct,
      topPhrases,
      searchTrendsByHour: hourlyTraffic.map((h) => ({ hour: h.hour, searches: h.searches })),
      mostSearchedProducts,
      mostSearchedBrands,
      mostSearchedCategories,
      zeroResultSearches,
      noListingSearches,
    },
    trafficSources,
    campaigns,
    geography: {
      ethiopiaCities,
      internationalVisitors,
      internationalRegions,
    },
    behavior: {
      mostVisitedPages,
      mostViewedProducts: mostViewedProductsRaw.map((p) => ({
        id: p.id,
        sku: p.sku,
        title: p.title,
        titleAm: p.title_am || '',
        categoryName: p.category_name,
        priceEtb: Number(p.price_etb || 0),
        stock: Number(p.stock || 0),
        views: Number(p.views || 0),
        contacts: Number(p.contacts || 0),
      })),
      mostClickedCards,
      compareActivityCount: Number(compareActivityCount || 0),
      topComparedProducts,
      sellerProfileVisits: Number(behaviorCounters.seller_visits || 0),
      contactSellerClicks: Math.max(Number(behaviorCounters.contact_clicks || 0), Number(sellerLeadEvents || 0)),
      whatsappClicks: Math.max(Number(behaviorCounters.wa_clicks || 0), Number(whatsappLeadEvents || 0)),
      addToFavoritesEvents: Number(behaviorCounters.favs || 0),
      enquirySubmissions: Math.max(
        Number(behaviorCounters.leads || 0),
        Number(inquiriesRangeCount || 0) + Number(rfqsRangeCount || 0)
      ),
      checkoutStarts: Number(behaviorCounters.checkouts || 0),
      confirmedTransactions: Math.max(Number(behaviorCounters.purchases || 0), confirmedSalesCount),
      funnel,
      biggestDropOff,
    },
    revenueIntelligence: {
      confirmedTransactionRevenueEtb,
      finditCommissionsEtb,
      featuredListingRevenueEtb,
      advertisingRevenueEtb,
      sellerSubscriptionRevenueEtb,
      totalVerifiedPlatformRevenueEtb,
      pendingEnquiriesCount: pendingBadge.pendingEnquiriesBadge,
      confirmedSalesCount,
      averageOrderValueEtb,
      streams: revenueLedgerRows.map((r) => ({
        source: r.source,
        label: streamLabelMap[r.source] || r.source,
        amountEtb: Number(r.total_etb || 0),
        entries: Number(r.entries || 0),
      })),
      dailyRevenueTrend,
    },
    opportunityRadar: {
      signals: signals.slice(0, 12),
      minimumSearchThreshold: MIN_SEARCH_THRESHOLD,
      minimumViewThreshold: MIN_VIEW_THRESHOLD,
    },
    clientEvaluation: {
      summaryHeadline:
        totalUnique > 0
          ? `${totalUnique} unique anonymous visitors (${newVis} new, ${retVis} returning) led by ${topCityLabel} via ${topSrcLabel}.`
          : 'No anonymous visitor activity logged in the selected date window yet.',
      newVisitors: newVis,
      returningVisitors: retVis,
      interestedCategories: mostSearchedCategories.map((c) => ({
        category: c.categoryName,
        interestScore: c.searches,
      })),
      popularSearches: topPhrases.slice(0, 10).map((p) => ({ phrase: p.phrase, searches: p.searches })),
      frequentlyViewedProducts: mostViewedProductsRaw.slice(0, 8).map((p) => ({
        title: p.title,
        views: Number(p.views || 0),
        priceEtb: Number(p.price_etb || 0),
      })),
      trafficSources: trafficSources.map((t) => ({
        source: t.source,
        visitors: t.visitors,
        pctOfTotal: t.pctOfTotal,
      })),
      cityDistribution: ethiopiaCities.map((c) => ({
        city: c.city,
        visitors: c.visitors,
        pctOfTotal: c.pctOfTotal,
      })),
      enquiryActivity: {
        inquiriesCount: Number(inquiriesRangeCount || 0),
        rfqsCount: Number(rfqsRangeCount || 0),
        buyerAlertsCount: Number(buyerAlertsInRange || 0),
        sellerLeadsCount: Number(sellerLeadEvents || 0),
      },
    },
    privacyAndRetention: {
      retentionDays,
      ga4Configured: Boolean(gaMeasurementId),
      activeMeasurementId: gaMeasurementId,
      lastPurgeSupported: true,
      totalStoredEvents,
    },
    notifications: pendingBadge,
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export function buildMoneyRadarCsv(summary: MoneyRadarSummary): string {
  const lines: string[] = [];
  const pushRow = (cells: unknown[]) => lines.push(cells.map(escapeCsvCell).join(','));

  pushRow(['FINDIT ETHIO MONEY RADAR REPORT']);
  pushRow(['Date Range', `${summary.fromDate} to ${summary.toDate}`, 'Generated At', summary.generatedAt]);
  pushRow([]);

  pushRow(['SECTION', 'METRIC', 'VALUE', 'NOTES']);
  pushRow(['Live Visitors', 'Unique Visitors (Today)', summary.liveVisitors.uniqueVisitorsToday, '']);
  pushRow(['Live Visitors', 'Total Sessions (Today)', summary.liveVisitors.totalSessionsToday, '']);
  pushRow(['Live Visitors', 'Total Page Views (Today)', summary.liveVisitors.totalPageViewsToday, '']);
  pushRow(['Live Visitors', `Active Now (${summary.activityWindowMinutes}m window)`, summary.liveVisitors.activeNow, '']);
  pushRow(['Live Visitors', 'Unique Visitors (Selected Range)', summary.liveVisitors.uniqueVisitorsInRange, '']);
  pushRow(['Live Visitors', 'New vs Returning', `${summary.liveVisitors.newVisitors} / ${summary.liveVisitors.returningVisitors}`, '']);
  pushRow(['Live Visitors', 'Avg Engagement (sec)', summary.liveVisitors.avgEngagementSec, '']);
  pushRow(['Live Visitors', 'Engagement Rate (%)', summary.liveVisitors.engagementRatePct, `Bounce ${summary.liveVisitors.bounceRatePct}%`]);
  pushRow([]);

  pushRow(['Verified Revenue (ETB)', 'Confirmed Transaction Revenue (GMV)', summary.revenueIntelligence.confirmedTransactionRevenueEtb, 'Verified paid/COD orders only']);
  pushRow(['Verified Revenue (ETB)', 'FINDIT ETHIO Commissions', summary.revenueIntelligence.finditCommissionsEtb, '']);
  pushRow(['Verified Revenue (ETB)', 'Featured Listing Revenue', summary.revenueIntelligence.featuredListingRevenueEtb, '']);
  pushRow(['Verified Revenue (ETB)', 'Advertising Revenue', summary.revenueIntelligence.advertisingRevenueEtb, '']);
  pushRow(['Verified Revenue (ETB)', 'Seller Subscription Revenue', summary.revenueIntelligence.sellerSubscriptionRevenueEtb, '']);
  pushRow(['Verified Revenue (ETB)', 'Confirmed Sales Count', summary.revenueIntelligence.confirmedSalesCount, '']);
  pushRow(['Verified Revenue (ETB)', 'Average Order Value (ETB)', summary.revenueIntelligence.averageOrderValueEtb, '']);
  pushRow(['Non-Revenue Pipeline', 'Pending Enquiries', summary.revenueIntelligence.pendingEnquiriesCount, 'Not counted as revenue']);
  pushRow([]);

  pushRow(['TOP SEARCH PHRASES', 'SCRIPT', 'SEARCHES', 'ACTIVE MATCHING LISTINGS', 'SEARCH-TO-CLICK %']);
  for (const s of summary.searchIntelligence.topPhrases) {
    pushRow([s.phrase, s.scriptType, s.searches, s.activeMatchingListings, s.searchToClickPct]);
  }
  pushRow([]);

  pushRow(['TRAFFIC SOURCE', 'VISITORS', 'SHARE %', 'CONFIRMED ORDERS', 'CONVERSION RATE %']);
  for (const t of summary.trafficSources) {
    pushRow([t.source, t.visitors, t.pctOfTotal, t.conversions, t.conversionRatePct]);
  }
  pushRow([]);

  pushRow(['CITY / HUB', 'COUNTRY', 'VISITORS', 'SESSIONS', 'SHARE %']);
  for (const c of summary.geography.ethiopiaCities) {
    pushRow([c.city, c.country, c.visitors, c.sessions, c.pctOfTotal]);
  }
  pushRow([]);

  pushRow(['CONVERSION FUNNEL STEP', 'COUNT', '% OF VISITORS', 'STEP DROP-OFF %']);
  for (const f of summary.behavior.funnel) {
    pushRow([f.step, f.count, f.pctOfVisitors, f.dropOffFromPrevPct]);
  }
  pushRow([]);

  pushRow(['OPPORTUNITY RADAR SIGNAL', 'SAMPLE SIZE', 'RECOMMENDATION']);
  for (const o of summary.opportunityRadar.signals) {
    pushRow([o.title, o.sampleSize, o.recommendation]);
  }

  return lines.join('\r\n');
}
