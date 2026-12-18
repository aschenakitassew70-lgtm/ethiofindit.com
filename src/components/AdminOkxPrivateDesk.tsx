import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Lock,
  RefreshCw,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

interface OkxStatus {
  exchange: string;
  integrationStatus: string;
  ownerAccountLinkedPrivately: boolean;
  ownerRefFingerprint: string;
  phases: {
    phase1ReadOnlyMarket: string;
    phase1ReadOnlyAccount: string;
    phase2DemoFutures: string;
  };
  safetyGuardrails: {
    liveTradingEnabled: boolean;
    withdrawalsEnabled: boolean;
    financialTransfersEnabled: boolean;
    requiresExplicitOwnerAuthorization: boolean;
    maxDemoLeverage: number;
  };
  recentLogs: Array<{
    id: number;
    action: string;
    mode: string;
    details: string;
    created_at: string;
  }>;
}

interface OkxMarketItem {
  instId: string;
  last: number | null;
  bidPx: number | null;
  askPx: number | null;
  high24h: number | null;
  low24h: number | null;
  fundingRate: number | null;
  reachable: boolean;
  error: string | null;
}

interface OkxDemoOrder {
  id: number;
  order_ref: string;
  inst_id: string;
  side: 'buy' | 'sell';
  pos_side: string;
  ord_type: string;
  size_contracts: number;
  leverage: number;
  entry_price_usdt: number | null;
  close_price_usdt: number | null;
  demo_pnl_usdt: number;
  execution_mode: string;
  okx_demo_ord_id: string;
  status: 'open' | 'closed' | 'cancelled' | 'failed';
  created_at: string;
  closed_at: string | null;
}

export function AdminOkxPrivateDesk({
  authToken,
  onNotify,
}: {
  authToken: string | null;
  onNotify: (msg: string) => void;
}) {
  const [status, setStatus] = useState<OkxStatus | null>(null);
  const [tickers, setTickers] = useState<OkxMarketItem[]>([]);
  const [readonlyAccount, setReadonlyAccount] = useState<{
    integrationStatus: string;
    readOnlySynced: boolean;
    message?: string;
    error?: string | null;
    totalEqUsd?: number | null;
    balances?: Array<{ ccy: string; eq: number; availBal: number; frozenBal: number }>;
  } | null>(null);
  const [demoOverview, setDemoOverview] = useState<{
    allowedContracts: string[];
    stats: { totalOrders: number; openPositions: number; realizedDemoPnlUsdt: number };
    orders: OkxDemoOrder[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  // Demo Futures Form
  const [instId, setInstId] = useState('BTC-USDT-SWAP');
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [ordType, setOrdType] = useState<'market' | 'limit'>('market');
  const [sizeContracts, setSizeContracts] = useState('1');
  const [leverage, setLeverage] = useState('2');
  const [limitPriceUsdt, setLimitPriceUsdt] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [sRes, mRes, aRes, dRes] = await Promise.all([
        fetch('/api/admin/okx/status', { headers }),
        fetch('/api/admin/okx/market-tickers', { headers }),
        fetch('/api/admin/okx/account-readonly', { headers }),
        fetch('/api/admin/okx/demo-futures/overview', { headers }),
      ]);
      if (sRes.ok) setStatus(await sRes.json());
      if (mRes.ok) {
        const md = await mRes.json();
        setTickers(Array.isArray(md.items) ? md.items : []);
      }
      if (aRes.ok) setReadonlyAccount(await aRes.json());
      if (dRes.ok) setDemoOverview(await dRes.json());
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handlePlaceDemoOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setSubmittingOrder(true);
    try {
      const res = await fetch('/api/admin/okx/demo-futures/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          instId,
          side,
          posSide: 'net',
          ordType,
          sizeContracts: Number(sizeContracts),
          leverage: Number(leverage),
          limitPriceUsdt: ordType === 'limit' ? Number(limitPriceUsdt) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Demo order rejected.');
        return;
      }
      onNotify(`Demo Futures order logged (${data.executionMode}). Zero real funds used.`);
      await loadAll();
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleCloseDemoOrder(id: number) {
    if (!authToken) return;
    const res = await fetch(`/api/admin/okx/demo-futures/close/${id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Failed to close demo position.');
      return;
    }
    onNotify(`Demo position closed. Demo PnL: ${data.order?.demo_pnl_usdt ?? 0} USDT`);
    await loadAll();
  }

  return (
    <div className="space-y-6">
      {/* Private Guardrail Banner */}
      <div className="rounded-2xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/40 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
            <Lock className="w-3.5 h-3.5" />
            <span>Private Owner Treasury &amp; Futures Integration (Admin-Only)</span>
          </div>
          <h2 className="font-display text-xl font-bold">
            OKX Phase 1 (Read-Only) &amp; Phase 2 (Demo Futures Only)
          </h2>
          <p className="text-xs text-[#D4DED8]">
            Status:{' '}
            <strong className="text-[#E2BC5B]">
              {status?.integrationStatus || 'Checking server config...'}
            </strong>{' '}
            · Owner Reference:{' '}
            <span className="font-mono">
              {status?.ownerAccountLinkedPrivately
                ? `Privately linked (${status.ownerRefFingerprint})`
                : 'Configured in server env pending secret injection'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="px-2.5 py-1 rounded-lg bg-red-950/70 border border-red-400/40 text-red-200 font-bold">
            Live Trading: DISABLED
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-red-950/70 border border-red-400/40 text-red-200 font-bold">
            Withdrawals &amp; Transfers: BLOCKED
          </span>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C59B38] text-[#0B110E] font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Phase 1: Read-Only Live Market & Authenticated Account */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
              <span>Phase 1A: OKX Read-Only Futures Market Feed</span>
            </h3>
            <span className="text-[10px] font-mono text-[#616B64]">v5 SWAP Public Ticker</span>
          </div>
          <div className="space-y-2 text-xs">
            {tickers.length === 0 ? (
              <p className="text-[#616B64]">Loading OKX perpetual swap market feed...</p>
            ) : (
              tickers.map((t) => (
                <div
                  key={t.instId}
                  className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#ECEEE7] dark:border-[#24322A] flex items-center justify-between"
                >
                  <div>
                    <p className="font-mono font-bold text-[#121A15] dark:text-white">{t.instId}</p>
                    <p className="text-[11px] text-[#616B64] dark:text-[#98A69D]">
                      {t.reachable
                        ? `24h H/L: ${t.high24h?.toLocaleString()} / ${t.low24h?.toLocaleString()}`
                        : t.error || 'Feed unreachable'}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                      {t.last ? `$${t.last.toLocaleString()}` : '—'}
                    </p>
                    <p className="text-[10px] text-[#616B64]">
                      Funding: {t.fundingRate !== null ? `${(t.fundingRate * 100).toFixed(4)}%` : '—'}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Phase 1B: Owner Read-Only Account Sync</span>
            </h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1E2A23]">
              GET Read-Only
            </span>
          </div>

          {!readonlyAccount?.readOnlySynced ? (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{readonlyAccount?.integrationStatus || 'Pending secure authentication'}</span>
              </div>
              <p className="leading-relaxed">
                {readonlyAccount?.message ||
                  readonlyAccount?.error ||
                  'Provide Read-Only or Demo OKX API keys in server environment variables (OKX_OWNER_UID, OKX_API_KEY, OKX_API_SECRET, OKX_PASSPHRASE) to read real balances without withdrawal permissions.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between">
                <span>Total Read-Only Account Equity (USD)</span>
                <strong className="font-mono text-base text-emerald-800 dark:text-emerald-300">
                  ${(readonlyAccount.totalEqUsd ?? 0).toLocaleString()}
                </strong>
              </div>
              {(readonlyAccount.balances || []).map((b) => (
                <div key={b.ccy} className="flex justify-between px-2 py-1 border-b border-[#ECEEE7] dark:border-[#24322A]">
                  <span className="font-mono font-bold">{b.ccy}</span>
                  <span className="font-mono">
                    Eq: {b.eq} · Avail: {b.availBal}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Phase 2: Demo Futures Trading Desk */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <div>
            <h3 className="font-display text-base font-bold">
              Phase 2: OKX Demo Futures Trading Desk (Simulated x-simulated-trading: 1 Only)
            </h3>
            <p className="text-xs text-[#616B64] dark:text-[#98A69D]">
              Paper/demo swaps capped at 5x leverage. Strictly isolated from live funds, withdrawals, and transfers.
            </p>
          </div>
          {demoOverview && (
            <div className="flex items-center gap-3 text-xs font-mono">
              <span>Open Demo: <strong>{demoOverview.stats.openPositions}</strong></span>
              <span>
                Realized Demo PnL:{' '}
                <strong className={demoOverview.stats.realizedDemoPnlUsdt >= 0 ? 'text-emerald-600' : 'text-red-500'}>
                  {demoOverview.stats.realizedDemoPnlUsdt >= 0 ? '+' : ''}
                  {demoOverview.stats.realizedDemoPnlUsdt} USDT
                </strong>
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handlePlaceDemoOrder} className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs items-end">
          <div>
            <label className="block text-[#5C665F] dark:text-[#98A69D] mb-1">Perpetual SWAP</label>
            <select
              value={instId}
              onChange={(e) => setInstId(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
            >
              {(demoOverview?.allowedContracts || ['BTC-USDT-SWAP', 'ETH-USDT-SWAP', 'SOL-USDT-SWAP']).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#5C665F] dark:text-[#98A69D] mb-1">Direction</label>
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setSide('buy')}
                className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 ${
                  side === 'buy' ? 'bg-emerald-600 text-white' : 'bg-[#EFEAE0] dark:bg-[#1E2A23]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" /> Long
              </button>
              <button
                type="button"
                onClick={() => setSide('sell')}
                className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 ${
                  side === 'sell' ? 'bg-red-600 text-white' : 'bg-[#EFEAE0] dark:bg-[#1E2A23]'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" /> Short
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[#5C665F] dark:text-[#98A69D] mb-1">Order Type</label>
            <select
              value={ordType}
              onChange={(e) => setOrdType(e.target.value as 'market' | 'limit')}
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
            >
              <option value="market">Market (Demo)</option>
              <option value="limit">Limit (Demo)</option>
            </select>
          </div>
          <div>
            <label className="block text-[#5C665F] dark:text-[#98A69D] mb-1">Contracts (max 100)</label>
            <input
              type="number"
              step="0.1"
              min="0.01"
              max="100"
              value={sizeContracts}
              onChange={(e) => setSizeContracts(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-[#5C665F] dark:text-[#98A69D] mb-1">Leverage (1x-5x)</label>
            <input
              type="number"
              min="1"
              max="5"
              value={leverage}
              onChange={(e) => setLeverage(e.target.value)}
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
            />
          </div>
          <div>
            {ordType === 'limit' ? (
              <input
                type="number"
                step="0.01"
                required
                value={limitPriceUsdt}
                onChange={(e) => setLimitPriceUsdt(e.target.value)}
                placeholder="Limit Price USDT"
                className="w-full px-3 py-2 mb-1.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono"
              />
            ) : null}
            <button
              type="submit"
              disabled={submittingOrder}
              className="w-full py-2 px-3 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold hover:opacity-95 disabled:opacity-50"
            >
              {submittingOrder ? 'Executing Demo...' : 'Place Demo Futures'}
            </button>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] text-[#5C665F]">
                <th className="py-2 pr-3">Ref</th>
                <th className="py-2 pr-3">Contract</th>
                <th className="py-2 pr-3">Side / Lev</th>
                <th className="py-2 pr-3">Size</th>
                <th className="py-2 pr-3">Entry Price</th>
                <th className="py-2 pr-3">Mode</th>
                <th className="py-2 pr-3">Status / Demo PnL</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
              {(demoOverview?.orders || []).length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-4 text-center text-[#616B64]">
                    No demo futures orders recorded yet.
                  </td>
                </tr>
              ) : (
                (demoOverview?.orders || []).map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold">{o.order_ref}</td>
                    <td className="py-2.5 pr-3 font-mono">{o.inst_id}</td>
                    <td className="py-2.5 pr-3 uppercase font-bold">
                      <span className={o.side === 'buy' ? 'text-emerald-600' : 'text-red-500'}>
                        {o.side}
                      </span>{' '}
                      · {o.leverage}x
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{o.size_contracts}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      {o.entry_price_usdt ? `$${o.entry_price_usdt.toLocaleString()}` : 'Market'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px]">{o.execution_mode}</td>
                    <td className="py-2.5 pr-3 font-mono">
                      {o.status === 'open' ? (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">OPEN (DEMO)</span>
                      ) : (
                        <span className={o.demo_pnl_usdt >= 0 ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold'}>
                          CLOSED ({o.demo_pnl_usdt >= 0 ? '+' : ''}{o.demo_pnl_usdt} USDT)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {o.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => void handleCloseDemoOrder(o.id)}
                          className="px-2.5 py-1 rounded bg-[#0F291E] text-white font-semibold"
                        >
                          Close Demo
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
