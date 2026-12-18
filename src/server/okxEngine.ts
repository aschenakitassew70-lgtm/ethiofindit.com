import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import { db } from './db.ts';

// ---------------------------------------------------------------------------
// OKX PRIVATE OWNER INTEGRATION (READ-ONLY + DEMO FUTURES ONLY)
// - Owner account reference stays strictly server-side (never exposed publicly
//   or sent in client bundles).
// - Live trading, withdrawals, and financial transfers are hard-blocked.
// ---------------------------------------------------------------------------

const OKX_BASE_URL = 'https://www.okx.com';
const ALLOWED_SWAP_CONTRACTS = new Set([
  'BTC-USDT-SWAP',
  'ETH-USDT-SWAP',
  'SOL-USDT-SWAP',
  'XRP-USDT-SWAP',
  'DOGE-USDT-SWAP',
]);

export function initOkxSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS okx_demo_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT UNIQUE NOT NULL,
      inst_id TEXT NOT NULL,
      side TEXT NOT NULL CHECK(side IN ('buy', 'sell')),
      pos_side TEXT NOT NULL DEFAULT 'net' CHECK(pos_side IN ('long', 'short', 'net')),
      ord_type TEXT NOT NULL DEFAULT 'market' CHECK(ord_type IN ('market', 'limit')),
      size_contracts REAL NOT NULL,
      leverage REAL NOT NULL DEFAULT 2,
      entry_price_usdt REAL,
      limit_price_usdt REAL,
      stop_loss_usdt REAL,
      take_profit_usdt REAL,
      close_price_usdt REAL,
      demo_pnl_usdt REAL NOT NULL DEFAULT 0,
      execution_mode TEXT NOT NULL DEFAULT 'local_paper_pending_okx_demo_auth',
      okx_demo_ord_id TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed', 'cancelled', 'failed')),
      created_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      closed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS okx_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'read_only',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function getOkxServerConfig() {
  const ownerUid = (process.env.OKX_OWNER_UID || '').trim();
  const apiKey = (process.env.OKX_API_KEY || '').trim();
  const apiSecret = (process.env.OKX_API_SECRET || '').trim();
  const passphrase = (process.env.OKX_PASSPHRASE || '').trim();
  const envMode = (process.env.OKX_ENV || 'demo').trim().toLowerCase();
  const hasSignedCreds = Boolean(apiKey && apiSecret && passphrase);

  return {
    ownerUidConfigured: Boolean(ownerUid),
    ownerUidHashPrefix: ownerUid
      ? crypto.createHash('sha256').update(ownerUid).digest('hex').slice(0, 10)
      : '',
    hasSignedCreds,
    envMode: envMode === 'live_readonly' ? 'live_readonly' : 'demo',
    liveTradingEnabled: false,
    withdrawalsEnabled: false,
    transfersEnabled: false,
    apiKey,
    apiSecret,
    passphrase,
  };
}

function signOkxRequest(
  timestampIso: string,
  method: 'GET' | 'POST',
  requestPath: string,
  bodyStr: string,
  secret: string
): string {
  const preHash = `${timestampIso}${method}${requestPath}${bodyStr}`;
  return crypto.createHmac('sha256', secret).update(preHash).digest('base64');
}

async function callOkxPublicGet(requestPath: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(`${OKX_BASE_URL}${requestPath}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const data = (await resp.json()) as { code?: string; msg?: string; data?: unknown[] };
    if (!resp.ok || (data.code && data.code !== '0')) {
      return { ok: false, error: data.msg || `OKX HTTP ${resp.status}`, data: [] as unknown[] };
    }
    return { ok: true, data: Array.isArray(data.data) ? data.data : [] };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach OKX public API',
      data: [] as unknown[],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callOkxSigned(
  method: 'GET' | 'POST',
  requestPath: string,
  options: { simulatedDemo?: boolean; body?: Record<string, unknown> } = {}
) {
  const cfg = getOkxServerConfig();
  if (!cfg.hasSignedCreds) {
    return {
      ok: false,
      pendingAuth: true,
      error: 'Pending secure authentication: OKX_API_KEY, OKX_API_SECRET, and OKX_PASSPHRASE are not set in server secrets.',
      data: [] as unknown[],
    };
  }

  // Hard guardrail: any POST trade call MUST be simulated demo futures ONLY
  if (method === 'POST' && !options.simulatedDemo) {
    return {
      ok: false,
      pendingAuth: false,
      error: 'Blocked: Live non-simulated execution is disabled pending explicit owner authorization.',
      data: [] as unknown[],
    };
  }

  const bodyStr = method === 'POST' && options.body ? JSON.stringify(options.body) : '';
  const timestamp = new Date().toISOString();
  const sign = signOkxRequest(timestamp, method, requestPath, bodyStr, cfg.apiSecret);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'OK-ACCESS-KEY': cfg.apiKey,
    'OK-ACCESS-SIGN': sign,
    'OK-ACCESS-TIMESTAMP': timestamp,
    'OK-ACCESS-PASSPHRASE': cfg.passphrase,
  };
  if (options.simulatedDemo || cfg.envMode === 'demo') {
    headers['x-simulated-trading'] = '1';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const resp = await fetch(`${OKX_BASE_URL}${requestPath}`, {
      method,
      headers,
      body: method === 'POST' ? bodyStr : undefined,
      signal: controller.signal,
    });
    const data = (await resp.json()) as { code?: string; msg?: string; data?: unknown[] };
    if (!resp.ok || (data.code && data.code !== '0')) {
      return {
        ok: false,
        pendingAuth: false,
        error: data.msg || `OKX API code ${data.code || resp.status}`,
        data: Array.isArray(data.data) ? data.data : [],
      };
    }
    return { ok: true, pendingAuth: false, data: Array.isArray(data.data) ? data.data : [] };
  } catch (err) {
    return {
      ok: false,
      pendingAuth: false,
      error: err instanceof Error ? err.message : 'OKX network error',
      data: [] as unknown[],
    };
  } finally {
    clearTimeout(timer);
  }
}

function logOkxAudit(adminUserId: number | null, action: string, mode: string, details: string) {
  try {
    db.prepare(
      'INSERT INTO okx_audit_logs (admin_user_id, action, mode, details) VALUES (?, ?, ?, ?)'
    ).run(adminUserId, action, mode, details.slice(0, 600));
  } catch {
    // ignore logging failure
  }
}

export interface OkxRequestWithUser extends Request {
  user?: { id: number; name?: string; role?: string } | null;
}

export function registerOkxPrivateRoutes(
  app: Express,
  deps: {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    requireAuth: (req: any, res: Response, next: NextFunction) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    requireAdmin: (req: any, res: Response, next: NextFunction) => void;
  }
) {
  initOkxSchema();
  const { requireAuth, requireAdmin } = deps;

  // Admin-only status (never reveals raw UID or API credentials)
  app.get('/api/admin/okx/status', requireAuth, requireAdmin, (_req, res) => {
    const cfg = getOkxServerConfig();
    const recentLogs = db
      .prepare('SELECT id, action, mode, details, created_at FROM okx_audit_logs ORDER BY id DESC LIMIT 20')
      .all();

    res.json({
      exchange: 'OKX',
      integrationStatus: cfg.hasSignedCreds
        ? 'authenticated_readonly_and_demo'
        : 'Pending secure authentication',
      ownerAccountLinkedPrivately: cfg.ownerUidConfigured,
      ownerRefFingerprint: cfg.ownerUidHashPrefix ? `sha256:${cfg.ownerUidHashPrefix}...` : 'unset_in_env',
      phases: {
        phase1ReadOnlyMarket: 'active',
        phase1ReadOnlyAccount: cfg.hasSignedCreds ? 'active' : 'pending_api_secrets',
        phase2DemoFutures: cfg.hasSignedCreds ? 'okx_simulated_active' : 'local_paper_simulation_ready',
      },
      safetyGuardrails: {
        liveTradingEnabled: false,
        withdrawalsEnabled: false,
        financialTransfersEnabled: false,
        requiresExplicitOwnerAuthorization: true,
        maxDemoLeverage: 5,
      },
      recentLogs,
    });
  });

  // Phase 1A: Public Read-Only OKX Futures & Spot Market Feed (Admin-gated view)
  app.get('/api/admin/okx/market-tickers', requireAuth, requireAdmin, async (_req, res) => {
    const contracts = ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'SOL-USDT-SWAP', 'XRP-USDT-SWAP'];
    const [tickersRes, fundingRes] = await Promise.all([
      Promise.all(contracts.map((instId) => callOkxPublicGet(`/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`))),
      Promise.all(contracts.map((instId) => callOkxPublicGet(`/api/v5/public/funding-rate?instId=${encodeURIComponent(instId)}`))),
    ]);

    const items = contracts.map((instId, idx) => {
      const tRow = (tickersRes[idx].data[0] || {}) as Record<string, string>;
      const fRow = (fundingRes[idx].data[0] || {}) as Record<string, string>;
      return {
        instId,
        last: tRow.last ? Number(tRow.last) : null,
        bidPx: tRow.bidPx ? Number(tRow.bidPx) : null,
        askPx: tRow.askPx ? Number(tRow.askPx) : null,
        high24h: tRow.high24h ? Number(tRow.high24h) : null,
        low24h: tRow.low24h ? Number(tRow.low24h) : null,
        volCcy24h: tRow.volCcy24h ? Number(tRow.volCcy24h) : null,
        fundingRate: fRow.fundingRate ? Number(fRow.fundingRate) : null,
        nextFundingRate: fRow.nextFundingRate ? Number(fRow.nextFundingRate) : null,
        reachable: tickersRes[idx].ok,
        error: tickersRes[idx].ok ? null : tickersRes[idx].error,
      };
    });

    res.json({
      source: 'OKX Public Market v5 (Read-Only)',
      fetchedAt: new Date().toISOString(),
      items,
    });
  });

  // Phase 1B: Private Authenticated Read-Only Account & Positions
  app.get('/api/admin/okx/account-readonly', requireAuth, requireAdmin, async (req: OkxRequestWithUser, res) => {
    const [configRes, balanceRes, positionsRes] = await Promise.all([
      callOkxSigned('GET', '/api/v5/account/config', { simulatedDemo: getOkxServerConfig().envMode === 'demo' }),
      callOkxSigned('GET', '/api/v5/account/balance', { simulatedDemo: getOkxServerConfig().envMode === 'demo' }),
      callOkxSigned('GET', '/api/v5/account/positions', { simulatedDemo: getOkxServerConfig().envMode === 'demo' }),
    ]);

    logOkxAudit(
      req.user?.id || null,
      'read_only_account_sync',
      'read_only',
      configRes.pendingAuth ? 'Pending OKX read-only secrets' : configRes.ok ? 'Account balance & positions read' : String(configRes.error || 'Failed')
    );

    if (configRes.pendingAuth) {
      res.json({
        integrationStatus: 'Pending secure authentication',
        readOnlySynced: false,
        message: 'Set OKX_OWNER_UID, OKX_API_KEY, OKX_API_SECRET, and OKX_PASSPHRASE in server Secrets with Read-Only / Demo permission.',
        balances: [],
        positions: [],
        accountMode: null,
      });
      return;
    }

    const balRoot = (balanceRes.data[0] || {}) as { totalEq?: string; details?: Array<Record<string, string>> };
    const cfgRoot = (configRes.data[0] || {}) as { acctLv?: string; posMode?: string; roleType?: string };
    // Never return raw uid field from OKX account config
    res.json({
      integrationStatus: configRes.ok ? 'authenticated_readonly' : 'error',
      readOnlySynced: Boolean(configRes.ok && balanceRes.ok),
      error: configRes.ok ? null : configRes.error || balanceRes.error,
      totalEqUsd: balRoot.totalEq ? Number(balRoot.totalEq) : null,
      accountLevel: cfgRoot.acctLv || null,
      positionMode: cfgRoot.posMode || null,
      balances: Array.isArray(balRoot.details)
        ? balRoot.details.map((d) => ({
            ccy: d.ccy,
            eq: Number(d.eq || 0),
            availBal: Number(d.availBal || 0),
            frozenBal: Number(d.frozenBal || 0),
          }))
        : [],
      positions: positionsRes.ok ? positionsRes.data : [],
    });
  });

  // Phase 2: Demo Futures Trading Desk (Simulated ONLY — never live execution)
  app.get('/api/admin/okx/demo-futures/overview', requireAuth, requireAdmin, (_req, res) => {
    const orders = db
      .prepare('SELECT * FROM okx_demo_orders ORDER BY id DESC LIMIT 100')
      .all();
    const stats = db
      .prepare(
        `SELECT COUNT(*) AS totalOrders,
                SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS openPositions,
                COALESCE(SUM(CASE WHEN status = 'closed' THEN demo_pnl_usdt ELSE 0 END), 0) AS realizedDemoPnlUsdt
         FROM okx_demo_orders`
      )
      .get() as { totalOrders: number; openPositions: number; realizedDemoPnlUsdt: number };

    res.json({
      mode: 'DEMO_FUTURES_ONLY',
      liveTradingEnabled: false,
      allowedContracts: Array.from(ALLOWED_SWAP_CONTRACTS),
      stats,
      orders,
    });
  });

  app.post('/api/admin/okx/demo-futures/order', requireAuth, requireAdmin, async (req: OkxRequestWithUser, res) => {
    const body = req.body as {
      instId?: string;
      side?: 'buy' | 'sell';
      posSide?: 'long' | 'short' | 'net';
      ordType?: 'market' | 'limit';
      sizeContracts?: number;
      leverage?: number;
      limitPriceUsdt?: number | null;
      stopLossUsdt?: number | null;
      takeProfitUsdt?: number | null;
    };

    const instId = (body.instId || 'BTC-USDT-SWAP').trim().toUpperCase();
    if (!ALLOWED_SWAP_CONTRACTS.has(instId)) {
      res.status(400).json({ error: 'Only allowlisted perpetual SWAP futures contracts are permitted in Demo Futures.' });
      return;
    }
    const side = body.side === 'sell' ? 'sell' : 'buy';
    const posSide = body.posSide === 'long' || body.posSide === 'short' ? body.posSide : 'net';
    const ordType = body.ordType === 'limit' ? 'limit' : 'market';
    const sizeContracts = Number(body.sizeContracts || 0);
    const leverage = Math.min(5, Math.max(1, Number(body.leverage || 2)));

    if (!Number.isFinite(sizeContracts) || sizeContracts <= 0 || sizeContracts > 100) {
      res.status(400).json({ error: 'Demo contract size must be between 0.01 and 100 contracts.' });
      return;
    }
    const limitPriceUsdt = body.limitPriceUsdt ? Number(body.limitPriceUsdt) : null;
    if (ordType === 'limit' && (!limitPriceUsdt || limitPriceUsdt <= 0)) {
      res.status(400).json({ error: 'Valid positive limitPriceUsdt is required for limit demo orders.' });
      return;
    }

    // Fetch current real public mark/last price from OKX for accurate demo entry valuation
    const pubTick = await callOkxPublicGet(`/api/v5/market/ticker?instId=${encodeURIComponent(instId)}`);
    const tickObj = (pubTick.data[0] || {}) as Record<string, string>;
    const marketLast = tickObj.last ? Number(tickObj.last) : null;
    const entryPriceUsdt = limitPriceUsdt || marketLast;

    const cfg = getOkxServerConfig();
    let executionMode = 'local_paper_pending_okx_demo_auth';
    let okxDemoOrdId = '';
    let remoteError: string | null = null;

    if (cfg.hasSignedCreds && cfg.envMode === 'demo') {
      // STRICT: Always set simulatedDemo: true so x-simulated-trading: '1' is sent
      const remoteRes = await callOkxSigned('POST', '/api/v5/trade/order', {
        simulatedDemo: true,
        body: {
          instId,
          tdMode: 'isolated',
          side,
          posSide,
          ordType,
          sz: String(sizeContracts),
          ...(ordType === 'limit' && limitPriceUsdt ? { px: String(limitPriceUsdt) } : {}),
        },
      });
      if (remoteRes.ok && remoteRes.data[0]) {
        const ordObj = remoteRes.data[0] as { ordId?: string };
        okxDemoOrdId = ordObj.ordId || '';
        executionMode = 'okx_simulated_trading_header_x1';
      } else {
        remoteError = remoteRes.error || 'OKX Demo API returned an error';
      }
    }

    const orderRef = `OKX-DEMO-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const info = db
      .prepare(
        `INSERT INTO okx_demo_orders (
          order_ref, inst_id, side, pos_side, ord_type, size_contracts, leverage,
          entry_price_usdt, limit_price_usdt, stop_loss_usdt, take_profit_usdt,
          execution_mode, okx_demo_ord_id, status, created_by_admin_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
      )
      .run(
        orderRef,
        instId,
        side,
        posSide,
        ordType,
        sizeContracts,
        leverage,
        entryPriceUsdt,
        limitPriceUsdt,
        body.stopLossUsdt ? Number(body.stopLossUsdt) : null,
        body.takeProfitUsdt ? Number(body.takeProfitUsdt) : null,
        executionMode,
        okxDemoOrdId,
        req.user?.id || null
      );

    logOkxAudit(
      req.user?.id || null,
      'demo_futures_order',
      executionMode,
      `${orderRef}: ${side.toUpperCase()} ${sizeContracts} ${instId} @ ${leverage}x (${entryPriceUsdt ?? 'market pending'})`
    );

    const created = db.prepare('SELECT * FROM okx_demo_orders WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ order: created, executionMode, remoteNotice: remoteError });
  });

  app.post('/api/admin/okx/demo-futures/close/:id', requireAuth, requireAdmin, async (req: OkxRequestWithUser, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM okx_demo_orders WHERE id = ?').get(id) as
      | {
          id: number;
          order_ref: string;
          inst_id: string;
          side: 'buy' | 'sell';
          size_contracts: number;
          leverage: number;
          entry_price_usdt: number | null;
          status: string;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Demo futures order not found.' });
      return;
    }
    if (existing.status !== 'open') {
      res.status(400).json({ error: 'Demo position is already closed.' });
      return;
    }

    const pubTick = await callOkxPublicGet(`/api/v5/market/ticker?instId=${encodeURIComponent(existing.inst_id)}`);
    const tickObj = (pubTick.data[0] || {}) as Record<string, string>;
    const exitPrice =
      Number((req.body as { overrideExitPrice?: number })?.overrideExitPrice || 0) ||
      (tickObj.last ? Number(tickObj.last) : existing.entry_price_usdt || 0);

    let demoPnlUsdt = 0;
    if (existing.entry_price_usdt && existing.entry_price_usdt > 0 && exitPrice > 0) {
      const pctMove = (exitPrice - existing.entry_price_usdt) / existing.entry_price_usdt;
      const dir = existing.side === 'buy' ? 1 : -1;
      demoPnlUsdt = Number((pctMove * dir * existing.size_contracts * existing.entry_price_usdt * 0.01 * existing.leverage).toFixed(4));
    }

    db.prepare(
      `UPDATE okx_demo_orders
       SET status = 'closed', close_price_usdt = ?, demo_pnl_usdt = ?, closed_at = datetime('now')
       WHERE id = ?`
    ).run(exitPrice, demoPnlUsdt, id);

    logOkxAudit(
      req.user?.id || null,
      'demo_futures_close',
      'DEMO_FUTURES_ONLY',
      `Closed ${existing.order_ref} at ${exitPrice} USDT · Demo PnL: ${demoPnlUsdt} USDT`
    );

    const updated = db.prepare('SELECT * FROM okx_demo_orders WHERE id = ?').get(id);
    res.json({ order: updated });
  });

  // Hard Guardrails blocking Live Trading, Withdrawals & Transfers
  app.all(['/api/admin/okx/live/*', '/api/admin/okx/withdraw', '/api/admin/okx/transfer'], requireAuth, requireAdmin, (req: OkxRequestWithUser, res) => {
    logOkxAudit(
      req.user?.id || null,
      'blocked_unauthorized_financial_action',
      'SECURITY_GUARDRAIL',
      `Blocked ${req.method} ${req.path} — live trading, withdrawals, and financial transfers require explicit owner authorization.`
    );
    res.status(403).json({
      blocked: true,
      error: 'Live trading, withdrawals, and financial transfers are strictly disabled without explicit owner authorization.',
    });
  });
}
