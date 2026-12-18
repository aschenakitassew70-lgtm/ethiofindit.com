import type { FgcxDatabase } from './db.ts';
import { makeUid } from './db.ts';

export interface DiscoveryResult {
  connectorId: string;
  sourceName: string;
  matchesFound: number;
  freshnessHours: number;
  attribution: string;
  items: Array<Record<string, unknown>>;
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function runPermittedDiscovery(
  db: FgcxDatabase,
  params: { query: string; category?: string }
): Promise<{ connectors: DiscoveryResult[]; auditUid: string }> {
  const cleanQuery = params.query.trim().toLowerCase();
  const terms = cleanQuery
    .split(/\s+/)
    .map((t) => t.replace(/[^a-z0-9\u1200-\u137f]/gi, ''))
    .filter((t) => t.length >= 2)
    .slice(0, 6);

  const permittedSources = db
    .prepare('SELECT * FROM source_permissions WHERE active = 1 ORDER BY id ASC')
    .all() as Array<Record<string, unknown>>;

  const results: DiscoveryResult[] = [];

  for (const src of permittedSources) {
    const sourceId = String(src.source_id);
    const items = db
      .prepare(
        `SELECT sp.id, sp.uid, sp.sku, sp.title, sp.title_am, sp.category, sp.unit_price, sp.currency, sp.moq,
                sp.origin_country, sp.lead_time_days, sp.warranty_months, sp.source_id, sp.attribution_text,
                s.id as supplier_id, s.legal_name as supplier_name, s.verification_level, s.country as supplier_country, s.city as supplier_city
         FROM supplier_products sp
         JOIN suppliers s ON s.id = sp.supplier_id
         WHERE sp.deleted_at IS NULL AND s.deleted_at IS NULL AND sp.source_id = ?`
      )
      .all(sourceId) as Array<Record<string, unknown>>;

    const filtered = items.filter((it) => {
      if (terms.length === 0) return true;
      const hay = `${it.title} ${it.title_am} ${it.category} ${it.supplier_name}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    });

    db.prepare("UPDATE source_permissions SET last_checked_at = datetime('now') WHERE source_id = ?").run(sourceId);

    results.push({
      connectorId: sourceId,
      sourceName: String(src.source_name),
      matchesFound: filtered.length,
      freshnessHours: Number(src.freshness_ttl_hours || 24),
      attribution: String(src.attribution_required || ''),
      items: filtered,
    });
  }

  // Optional external official supplier API connector (strictly SSRF-checked HTTPS, never bypasses auth/CAPTCHA)
  const extUrl = process.env.FGCX_SUPPLIER_API_URL?.trim();
  const extToken = process.env.FGCX_SUPPLIER_API_TOKEN?.trim();
  if (extUrl && extToken && isSafeExternalHttpsUrl(extUrl)) {
    try {
      const urlWithQ = new URL(extUrl);
      urlWithQ.searchParams.set('q', params.query.slice(0, 120));
      const resp = await fetch(urlWithQ.toString(), {
        headers: { Authorization: `Bearer ${extToken}`, Accept: 'application/json' },
        signal: AbortSignal.timeout(4000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { items?: Array<Record<string, unknown>> };
        results.push({
          connectorId: 'official_partner_api',
          sourceName: 'Authorized Partner Supplier API',
          matchesFound: Array.isArray(data.items) ? data.items.length : 0,
          freshnessHours: 1,
          attribution: 'Official Partner Supplier API',
          items: Array.isArray(data.items) ? data.items.slice(0, 20) : [],
        });
      }
    } catch {
      // Fail gracefully without inventing external availability
    }
  }

  const auditUid = makeUid('AUD');
  db.prepare(
    `INSERT INTO audit_events (uid, actor_type, actor_id, action, entity_type, entity_id, details_json)
     VALUES (?, 'system', 'discovery_connector', 'run_permitted_discovery', 'query', ?, ?)`
  ).run(auditUid, cleanQuery.slice(0, 100), JSON.stringify({ connectorCount: results.length }));

  return { connectors: results, auditUid };
}
