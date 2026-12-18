import type { Express } from 'express';
import { db } from './db.ts';

export interface EarnReferralParams {
  refCode: string;
  orderId: number;
  orderNumber: string;
  buyerId?: number | null;
  buyerPhone?: string;
  buyerEmail?: string;
  items: Array<{
    productId: number;
    quantity: number;
    unitPriceEtb: number;
    sellerId?: number;
  }>;
}

let earnTablesInitialized = false;

export function initEarnWithFinditTables(): void {
  if (earnTablesInitialized) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS earn_promoters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      promoter_uid TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_referral_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      clicks INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS earn_conversions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversion_uid TEXT NOT NULL UNIQUE,
      promoter_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      order_id INTEGER NOT NULL,
      order_number TEXT NOT NULL,
      sale_amount_etb REAL NOT NULL DEFAULT 0,
      agreed_commission_etb REAL NOT NULL DEFAULT 0,
      promoter_share_etb REAL NOT NULL DEFAULT 0,
      findit_share_etb REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pending_delivery',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  earnTablesInitialized = true;
}

export function attributeOrderToEarnReferral(params: EarnReferralParams): void {
  try {
    initEarnWithFinditTables();
    const cleanCode = (params.refCode || '').trim().toUpperCase();
    if (!cleanCode) return;
    const link = db.prepare('SELECT * FROM earn_referral_links WHERE UPPER(ref_code) = ? AND active = 1 LIMIT 1').get(cleanCode) as Record<string, unknown> | undefined;
    if (!link) return;

    const promoterId = Number(link.promoter_id);
    const productId = Number(link.product_id);
    const matchedItem = params.items.find((i) => i.productId === productId);
    const saleAmount = matchedItem ? matchedItem.quantity * matchedItem.unitPriceEtb : params.items.reduce((s, i) => s + i.quantity * i.unitPriceEtb, 0);

    const product = db.prepare('SELECT seller_id, referral_commission_etb FROM products WHERE id = ?').get(productId) as { seller_id: number; referral_commission_etb: number } | undefined;
    const commissionEtb = product?.referral_commission_etb ? Number(product.referral_commission_etb) : Number((saleAmount * 0.1).toFixed(2));
    const promoterShare = Number((commissionEtb * 0.8).toFixed(2));
    const finditShare = Number((commissionEtb * 0.2).toFixed(2));

    db.prepare(
      `INSERT INTO earn_conversions (conversion_uid, promoter_id, product_id, order_id, order_number, sale_amount_etb, agreed_commission_etb, promoter_share_etb, findit_share_etb, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_delivery')`
    ).run(
      `ECV-${Math.random().toString(36).substring(2, 9).toUpperCase()}`,
      promoterId,
      productId,
      params.orderId,
      params.orderNumber,
      saleAmount,
      commissionEtb,
      promoterShare,
      finditShare
    );
  } catch (err) {
    console.warn('attributeOrderToEarnReferral error:', err);
  }
}

export function registerEarnWithFinditRoutes(app: Express, _opts?: Record<string, unknown>): void {
  initEarnWithFinditTables();
  app.get('/api/earn/overview', (_req, res) => {
    initEarnWithFinditTables();
    const promoters = db.prepare('SELECT * FROM earn_promoters ORDER BY id DESC LIMIT 50').all();
    const links = db.prepare('SELECT * FROM earn_referral_links ORDER BY id DESC LIMIT 50').all();
    const conversions = db.prepare('SELECT * FROM earn_conversions ORDER BY id DESC LIMIT 50').all();
    res.json({ promoters, links, conversions });
  });
}
