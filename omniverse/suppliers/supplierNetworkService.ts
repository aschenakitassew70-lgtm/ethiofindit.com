import crypto from 'node:crypto';
import {
  computeCanonicalHash,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
} from '../db/omniverseDb.ts';
import { isSafeExternalHttpUrl } from '../security/omniverseSecurity.ts';

export interface SupplierInput {
  companyName: string;
  country: string;
  city?: string;
  specialization: string;
  publicEmail?: string;
  publicPhone?: string;
  websiteUrl?: string;
  contactSource: string;
}

export function addOrUpdateSupplier(
  input: SupplierInput,
  actor = 'supplier_research_agent'
): { inserted: boolean; supplierUid: string; id: number } {
  initOmniverseDatabase();
  const companyName = input.companyName.trim().slice(0, 140);
  if (companyName.length < 2) throw new Error('Supplier company name is required.');
  if (input.websiteUrl && !isSafeExternalHttpUrl(input.websiteUrl)) {
    throw new Error('Supplier website URL must be a valid external http/https URL.');
  }

  const canonicalHash = computeCanonicalHash(companyName, input.country);
  const existing = omniverseDb
    .prepare('SELECT id, supplier_uid FROM omniverse_suppliers WHERE canonical_hash = ?')
    .get(canonicalHash) as { id: number; supplier_uid: string } | undefined;

  if (existing) {
    omniverseDb
      .prepare(
        `UPDATE omniverse_suppliers
         SET specialization = COALESCE(NULLIF(?, ''), specialization),
             public_email = COALESCE(NULLIF(?, ''), public_email),
             public_phone = COALESCE(NULLIF(?, ''), public_phone),
             website_url = COALESCE(NULLIF(?, ''), website_url),
             updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(
        input.specialization,
        input.publicEmail || '',
        input.publicPhone || '',
        input.websiteUrl || '',
        existing.id
      );
    return { inserted: false, supplierUid: existing.supplier_uid, id: existing.id };
  }

  const supplierUid = `OMN-SUP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const res = omniverseDb
    .prepare(
      `INSERT INTO omniverse_suppliers (
        supplier_uid, canonical_hash, company_name, country, city, specialization,
        public_email, public_phone, website_url, contact_source, verification_status, partnership_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'public_record_logged', 'discovered')`
    )
    .run(
      supplierUid,
      canonicalHash,
      companyName,
      (input.country || 'Ethiopia').slice(0, 80),
      (input.city || '').slice(0, 80),
      input.specialization.slice(0, 180),
      (input.publicEmail || '').trim().toLowerCase().slice(0, 160),
      (input.publicPhone || '').trim().slice(0, 50),
      (input.websiteUrl || '').trim().slice(0, 300),
      input.contactSource.slice(0, 180)
    );

  logOmniverseAudit({
    actor,
    actorRole: 'agent',
    action: 'register_public_supplier',
    entityType: 'omniverse_suppliers',
    entityId: supplierUid,
    details: { companyName, country: input.country },
  });

  return { inserted: true, supplierUid, id: Number(res.lastInsertRowid) };
}

export function listSuppliers(search = '', limit = 50) {
  initOmniverseDatabase();
  const q = search.trim();
  if (q) {
    const like = `%${q}%`;
    return omniverseDb
      .prepare(
        `SELECT * FROM omniverse_suppliers
         WHERE company_name LIKE ? OR country LIKE ? OR specialization LIKE ?
         ORDER BY id DESC LIMIT ?`
      )
      .all(like, like, like, limit);
  }
  return omniverseDb.prepare('SELECT * FROM omniverse_suppliers ORDER BY id DESC LIMIT ?').all(limit);
}
