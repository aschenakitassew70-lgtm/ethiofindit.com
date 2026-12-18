import crypto from 'node:crypto';
import { db } from './db.ts';

export type KnowledgeType =
  | 'research_finding'
  | 'business_opportunity'
  | 'project_decision'
  | 'task_lesson'
  | 'validated_outcome'
  | 'failure_lesson'
  | 'approved_sop';

export type VerificationStatus = 'unverified_ai_output' | 'human_reviewed' | 'verified_outcome' | 'deprecated';

export type KnowledgeAccessScope = 'public_catalog' | 'seller_scoped' | 'admin_only';

export interface KnowledgeEntryRecord {
  id: number;
  entry_id: string;
  knowledge_type: KnowledgeType;
  title: string;
  content: string;
  verification_status: VerificationStatus;
  access_scope: KnowledgeAccessScope;
  geo_phase: string;
  category_slug: string;
  source_ref: string;
  created_by: string;
  verified_by: number | null;
  created_at: string;
  updated_at: string;
}

function makeKnowledgeId(): string {
  return `know_${Date.now().toString().slice(-6)}_${crypto.randomBytes(3).toString('hex')}`;
}

function formatKnowledgeRow(r: Record<string, unknown>): KnowledgeEntryRecord {
  return {
    id: Number(r.id),
    entry_id: String(r.entry_id),
    knowledge_type: String(r.knowledge_type) as KnowledgeType,
    title: String(r.title),
    content: String(r.content),
    verification_status: String(r.verification_status) as VerificationStatus,
    access_scope: String(r.access_scope) as KnowledgeAccessScope,
    geo_phase: String(r.geo_phase || 'ethiopia'),
    category_slug: String(r.category_slug || ''),
    source_ref: String(r.source_ref || ''),
    created_by: String(r.created_by || 'system'),
    verified_by: r.verified_by ? Number(r.verified_by) : null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export function seedDefaultSops(): void {
  const sops: Array<{
    entryId: string;
    title: string;
    content: string;
    accessScope: KnowledgeAccessScope;
  }> = [
    {
      entryId: 'sop_cat_c_approval_gate',
      title: 'SOP-01: Category C Human Authorization Gate',
      content:
        'All external messaging, public listing/article publishing, payments/payouts, role changes, business agreements, and irreversible DB changes MUST pass through governanceGateway with explicit admin approval before execution.',
      accessScope: 'admin_only',
    },
    {
      entryId: 'sop_ssrf_robots_research',
      title: 'SOP-02: SSRF-Safe & robots.txt-Respectful External Research',
      content:
        'External URL inspections must validate HTTPS/HTTP public hosts against private/loopback IP ranges and honor target robots.txt disallow directives. External data is tagged unverified until human review.',
      accessScope: 'admin_only',
    },
    {
      entryId: 'sop_honest_ethiopia_metrics',
      title: 'SOP-03: Honest Telemetry & Bilingual Ethiopia Standards',
      content:
        'Never fabricate orders, views, revenue, or external connector state. Separate measured SQLite facts from forecast assumptions. Keep ETB default pricing with USD/EUR configured conversion and EN/AM bilingual copy.',
      accessScope: 'seller_scoped',
    },
  ];

  const stmt = db.prepare(
    `INSERT OR IGNORE INTO knowledge_entries (
      entry_id, knowledge_type, title, content, verification_status, access_scope, geo_phase, source_ref, created_by
    ) VALUES (?, 'approved_sop', ?, ?, 'verified_outcome', ?, 'ethiopia', 'system_governance_policy', 'system_admin')`
  );
  for (const sop of sops) {
    stmt.run(sop.entryId, sop.title, sop.content, sop.accessScope);
  }
}

export function recordKnowledgeEntry(params: {
  knowledgeType: KnowledgeType;
  title: string;
  content: string;
  verificationStatus?: VerificationStatus;
  accessScope?: KnowledgeAccessScope;
  geoPhase?: string;
  categorySlug?: string;
  sourceRef?: string;
  createdBy?: string;
}): KnowledgeEntryRecord {
  seedDefaultSops();
  const entryId = makeKnowledgeId();
  // AI-generated entries default strictly to unverified_ai_output unless explicitly seeded SOP by admin
  const verificationStatus: VerificationStatus = params.verificationStatus || 'unverified_ai_output';
  const accessScope: KnowledgeAccessScope = params.accessScope || 'admin_only';

  db.prepare(
    `INSERT INTO knowledge_entries (
      entry_id, knowledge_type, title, content, verification_status, access_scope,
      geo_phase, category_slug, source_ref, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entryId,
    params.knowledgeType,
    params.title.trim().slice(0, 220),
    params.content.trim().slice(0, 4000),
    verificationStatus,
    accessScope,
    (params.geoPhase || 'ethiopia').trim(),
    (params.categorySlug || '').trim(),
    (params.sourceRef || '').trim().slice(0, 240),
    (params.createdBy || 'ai_engine').trim().slice(0, 100)
  );

  const row = db
    .prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?')
    .get(entryId) as Record<string, unknown>;
  return formatKnowledgeRow(row);
}

export function verifyKnowledgeEntry(params: {
  entryId: string;
  verificationStatus: 'human_reviewed' | 'verified_outcome' | 'deprecated';
  verifiedByUserId: number;
}): KnowledgeEntryRecord {
  const existing = db.prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?').get(params.entryId);
  if (!existing) {
    throw new Error(`Knowledge entry "${params.entryId}" not found.`);
  }

  db.prepare(
    `UPDATE knowledge_entries
     SET verification_status = ?, verified_by = ?, updated_at = datetime('now')
     WHERE entry_id = ?`
  ).run(params.verificationStatus, params.verifiedByUserId, params.entryId);

  const updated = db
    .prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?')
    .get(params.entryId) as Record<string, unknown>;
  return formatKnowledgeRow(updated);
}

export function queryScopedKnowledge(params: {
  role: 'buyer' | 'seller' | 'admin' | 'guest';
  verificationFilter?: VerificationStatus | 'all';
  knowledgeType?: KnowledgeType | 'all';
  query?: string;
  limit?: number;
}): KnowledgeEntryRecord[] {
  seedDefaultSops();

  const allowedScopes: KnowledgeAccessScope[] =
    params.role === 'admin'
      ? ['public_catalog', 'seller_scoped', 'admin_only']
      : params.role === 'seller'
        ? ['public_catalog', 'seller_scoped']
        : ['public_catalog'];

  const clauses: string[] = [`access_scope IN (${allowedScopes.map(() => '?').join(', ')})`];
  const args: Array<string | number> = [...allowedScopes];

  // Non-admin callers never receive unverified AI output or deprecated knowledge
  if (params.role !== 'admin') {
    clauses.push("verification_status IN ('human_reviewed', 'verified_outcome')");
  } else if (params.verificationFilter && params.verificationFilter !== 'all') {
    clauses.push('verification_status = ?');
    args.push(params.verificationFilter);
  }

  if (params.knowledgeType && params.knowledgeType !== 'all') {
    clauses.push('knowledge_type = ?');
    args.push(params.knowledgeType);
  }

  if (params.query && params.query.trim()) {
    clauses.push('(LOWER(title) LIKE ? OR LOWER(content) LIKE ?)');
    const q = `%${params.query.trim().toLowerCase()}%`;
    args.push(q, q);
  }

  const limit = Math.max(1, Math.min(100, Number(params.limit || 40)));
  args.push(limit);

  const rows = db
    .prepare(`SELECT * FROM knowledge_entries WHERE ${clauses.join(' AND ')} ORDER BY id DESC LIMIT ?`)
    .all(...args) as Array<Record<string, unknown>>;
  return rows.map(formatKnowledgeRow);
}
