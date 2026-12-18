import {
  CheckCircle2,
  ChevronRight,
  DollarSign,
  Globe,
  Layers,
  Megaphone,
  Plus,
  Rocket,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatMoney, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type { CurrencyCode, MarketplaceUser, Product } from '../types/marketplace';

interface LaunchCampaignPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
  onCatalogChanged: () => void;
}

interface ChecklistItem {
  id: number;
  day_number: number;
  task_title: string;
  task_description: string;
  completed: number;
}

interface LaunchSeller {
  id: number;
  business_name: string;
  contact_name: string;
  phone: string;
  published_products: number;
  status: string;
}

interface LaunchMetrics {
  sellerCount: number;
  sellerTarget: number;
  listingCount: number;
  listingTarget: number;
  outreachSellersCount?: number;
  confirmedPayments: number;
  totalRevenueEtb: number;
}

export function LaunchCampaignPortal({
  user,
  authToken,
  products,
  currency,
  rates,
  onOpenAuth,
  onNotify,
  onCatalogChanged,
}: LaunchCampaignPortalProps) {
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [sellers, setSellers] = useState<LaunchSeller[]>([]);
  const [metrics, setMetrics] = useState<LaunchMetrics>({
    sellerCount: 0,
    sellerTarget: 10,
    listingCount: 0,
    listingTarget: 30,
    confirmedPayments: 0,
    totalRevenueEtb: 0,
  });
  const [loading, setLoading] = useState(true);

  // New seller form state (Admin)
  const [newBizName, setNewBizName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCount, setNewCount] = useState('3');
  const [addingSeller, setAddingSeller] = useState(false);

  // Featured listing purchase state
  const [selectedProductId, setSelectedProductId] = useState<number>(products[0]?.id || 0);
  const [featuredPaymentRef, setFeaturedPaymentRef] = useState('');
  const [activatingFeatured, setActivatingFeatured] = useState(false);

  const fetchCampaign = useCallback(async () => {
    try {
      const res = await fetch('/api/launch/campaign');
      if (res.ok) {
        const d = await res.json();
        setChecklist(d.checklist || []);
        setSellers(d.sellers || []);
        setMetrics(d.metrics || {
          sellerCount: 0,
          sellerTarget: 10,
          listingCount: 0,
          listingTarget: 30,
          confirmedPayments: 0,
          totalRevenueEtb: 0,
        });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCampaign();
  }, [fetchCampaign]);

  async function handleToggleTask(taskId: number, currentCompleted: number) {
    if (!authToken || user?.role !== 'admin') {
      onNotify('Admin access required to toggle campaign tasks.');
      return;
    }
    try {
      const res = await fetch('/api/launch/checklist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ id: taskId, completed: currentCompleted === 0 }),
      });
      if (res.ok) {
        fetchCampaign();
        onNotify('Campaign checklist updated.');
      }
    } catch {
      onNotify('Failed to update task.');
    }
  }

  async function handleAddSeller(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || user?.role !== 'admin') {
      onNotify('Admin access required to register launch sellers.');
      return;
    }
    setAddingSeller(true);
    try {
      const res = await fetch('/api/launch/sellers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          business_name: newBizName.trim(),
          contact_name: newContact.trim(),
          phone: newPhone.trim(),
          published_products: Number(newCount) || 3,
        }),
      });
      if (!res.ok) throw new Error('Failed to register seller.');
      onNotify('Recruited seller added to launch campaign tracker!');
      setNewBizName('');
      setNewContact('');
      setNewPhone('');
      fetchCampaign();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setAddingSeller(false);
    }
  }

  async function handleActivateFeatured() {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    if (user?.role === 'buyer') {
      onNotify('Featured placements are reserved for approved sellers and administrators.');
      return;
    }
    if (!selectedProductId) {
      onNotify('Select a product to feature.');
      return;
    }
    if (user?.role !== 'admin' && !/^[a-zA-Z0-9_-]{6,64}$/.test(featuredPaymentRef.trim())) {
      onNotify(`Enter a valid Telebirr / CBE reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to submit Featured placement.`);
      return;
    }
    setActivatingFeatured(true);
    try {
      const res = await fetch('/api/launch/featured', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          product_id: selectedProductId,
          payment_reference: featuredPaymentRef.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit featured placement.');
      setFeaturedPaymentRef('');
      onNotify(data.message || 'Featured placement request recorded.');
      onCatalogChanged();
      fetchCampaign();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Activation failed.');
    } finally {
      setActivatingFeatured(false);
    }
  }

  const sellerProgressPct = Math.min(100, Math.round((metrics.sellerCount / metrics.sellerTarget) * 100));
  const listingProgressPct = Math.min(100, Math.round((metrics.listingCount / metrics.listingTarget) * 100));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#121A15] text-white rounded-3xl p-6 sm:p-8 border border-[#24322A] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D8FF3E]">
            <Rocket className="w-4 h-4" />
            <span>FINDIT ETHIO · 7-Day First-Revenue Launch Campaign</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            FIRST-REVENUE LAUNCH COMMAND CENTER
          </h1>
          <p className="text-sm text-[#C4CFC8] leading-relaxed">
            Execute our structured 7-day plan to recruit 10 real sellers, publish 30 approved products, drive traffic via shareable social links, and secure our first verified marketplace payments.
          </p>
        </div>

        <div className="bg-[#1E2A23] border border-[#2F4237] px-5 py-4 rounded-2xl text-xs space-y-1.5 shrink-0">
          <p className="font-bold text-white flex items-center gap-1.5">
            <DollarSign className="w-4 h-4 text-[#D8FF3E]" />
            <span>Verified Revenue: <strong className="font-mono text-[#D8FF3E]">{formatMoney(metrics.totalRevenueEtb, currency, rates)}</strong></span>
          </p>
          <p className="text-[#A3B1A8]">{metrics.confirmedPayments} Confirmed Payment(s)</p>
        </div>
      </div>

      {/* Progress Toward Targets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
              <h2 className="font-display text-sm font-bold text-[#121A15] dark:text-white">
                Seller Recruitment Progress
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#121A15] dark:text-[#D8FF3E]">
              {metrics.sellerCount} / {metrics.sellerTarget} Sellers
            </span>
          </div>
          <div className="w-full bg-[#EAECE3] dark:bg-[#1E2A23] h-3 rounded-full overflow-hidden">
            <div
              className="bg-[#121A15] dark:bg-[#D8FF3E] h-full rounded-full transition-all duration-500"
              style={{ width: `${sellerProgressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            Verified Approved Sellers: <strong>{metrics.sellerCount}</strong> · Outreach Pipeline Leads:{' '}
            <strong>{metrics.outreachSellersCount ?? sellers.length}</strong>
          </p>
        </div>

        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
              <h2 className="font-display text-sm font-bold text-[#121A15] dark:text-white">
                Product Listings Progress
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-[#121A15] dark:text-[#D8FF3E]">
              {metrics.listingCount} / {metrics.listingTarget} Products
            </span>
          </div>
          <div className="w-full bg-[#EAECE3] dark:bg-[#1E2A23] h-3 rounded-full overflow-hidden">
            <div
              className="bg-emerald-600 dark:bg-emerald-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${listingProgressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            Target: At least 3 approved quality listings published per recruited seller with accurate ETB pricing.
          </p>
        </div>
      </div>

      {/* 7-Day Action Checklist */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
            7-Day Launch Action Checklist
          </h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-0.5">
            Daily execution checklist for the core operating team and administrators.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {checklist.map((item) => (
            <div
              key={item.id}
              onClick={() => handleToggleTask(item.id, item.completed)}
              className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 flex flex-col justify-between ${
                item.completed
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-500 dark:border-emerald-600'
                  : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#E4E6DF] dark:border-[#24322A] hover:border-[#121A15]'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]">
                    DAY {item.day_number}
                  </span>
                  {item.completed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <div className="w-4 h-4 rounded-full border border-[#DCE0D5] dark:border-[#24322A]" />
                  )}
                </div>
                <h3 className="font-semibold text-xs text-[#121A15] dark:text-white">
                  {item.task_title}
                </h3>
                <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
                  {item.task_description}
                </p>
              </div>
              <p className="text-[10px] text-right font-mono text-[#5C665F] dark:text-[#A3B1A8] pt-2 border-t border-[#E4E6DF] dark:border-[#24322A]">
                {item.completed ? '✓ Completed' : 'Click to complete'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Featured Listing Service & Seller Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Clearly Priced Featured Listing Service */}
        <div className="lg:col-span-6 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <Star className="w-4 h-4 text-[#D8FF3E]" />
              <span>Featured Listing Service (950 ETB)</span>
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
              Give top sellers 14 days of prominent placement at the top of the marketplace catalog and category views.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Select Product to Feature
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({formatMoney(p.price_etb, currency, rates)})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-[#121A15] dark:text-white">Featured Placement Fee</p>
                <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                  14-Day Homepage &amp; Category Boost · Telebirr {TELEBIRR_PAYMENT_PHONE}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-[#121A15] dark:text-[#D8FF3E]">
                950 ETB
              </span>
            </div>

            {user?.role !== 'admin' && (
              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                  Telebirr / CBE Birr Payment Reference *
                </label>
                <input
                  value={featuredPaymentRef}
                  onChange={(e) => setFeaturedPaymentRef(e.target.value)}
                  placeholder="Enter transaction reference (min 6 chars)"
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono"
                />
              </div>
            )}

            <button
              type="button"
              disabled={activatingFeatured}
              onClick={handleActivateFeatured}
              className="w-full py-3 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              {activatingFeatured
                ? 'Submitting Featured Request...'
                : user?.role === 'admin'
                  ? 'Activate Featured Listing (950 ETB)'
                  : 'Submit Featured Request for Verification (950 ETB)'}
            </button>
          </div>
        </div>

        {/* Simple Instructions for Sellers */}
        <div className="lg:col-span-6 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#D8FF3E]" />
              <span>Simple Promotion Instructions for Sellers</span>
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
              Share these 3 steps with every recruited seller to ensure rapid sales conversion.
            </p>
          </div>

          <div className="space-y-3 text-xs text-[#5C665F] dark:text-[#A3B1A8]">
            <div className="p-3.5 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
              <p className="font-semibold text-[#121A15] dark:text-white flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] text-[10px] font-bold flex items-center justify-center">1</span>
                <span>Publish 3+ Products with Clear ETB Prices</span>
              </p>
              <p className="pl-6">Ensure high-resolution product photos, accurate ETB pricing, and clear descriptions of condition and availability.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
              <p className="font-semibold text-[#121A15] dark:text-white flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] text-[10px] font-bold flex items-center justify-center">2</span>
                <span>Share Direct Links on WhatsApp &amp; Telegram</span>
              </p>
              <p className="pl-6">Use the Marketing &amp; Growth Studio to copy bilingual Amharic/English captions and share product links directly to buyer groups.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-1">
              <p className="font-semibold text-[#121A15] dark:text-white flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] text-[10px] font-bold flex items-center justify-center">3</span>
                <span>Accept Orders &amp; Confirm Delivery Settlement</span>
              </p>
              <p className="pl-6">Respond to customer chat offers promptly, fulfill dispatches via FINDIT Logistics, and receive payouts upon confirmed delivery.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Outreach Sellers Tracker & Admin Management */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
              Outreach Sellers Pipeline ({sellers.length})
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-0.5">
              Outreach prospects tracked separately from verified live Seller Portal accounts ({metrics.sellerCount} approved).
            </p>
          </div>

          {user?.role === 'admin' && (
            <form onSubmit={handleAddSeller} className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                placeholder="Business Name"
                value={newBizName}
                onChange={(e) => setNewBizName(e.target.value)}
                className="px-3 py-1.5 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Contact Name"
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                className="px-3 py-1.5 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="Phone Number"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="px-3 py-1.5 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
              />
              <button
                type="submit"
                disabled={addingSeller}
                className="px-4 py-1.5 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Seller</span>
              </button>
            </form>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] text-[#5C665F] dark:text-[#A3B1A8]">
                <th className="pb-3 font-semibold">Business Name</th>
                <th className="pb-3 font-semibold">Contact Person</th>
                <th className="pb-3 font-semibold">Phone</th>
                <th className="pb-3 font-semibold">Published Listings</th>
                <th className="pb-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2EC] dark:divide-[#1E2A23]">
              {sellers.map((s) => (
                <tr key={s.id} className="hover:bg-[#F7F7F4] dark:hover:bg-[#0D1310]">
                  <td className="py-3 font-semibold text-[#121A15] dark:text-white">{s.business_name}</td>
                  <td className="py-3 text-[#5C665F] dark:text-[#A3B1A8]">{s.contact_name}</td>
                  <td className="py-3 font-mono text-[#5C665F] dark:text-[#A3B1A8]">{s.phone}</td>
                  <td className="py-3 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {s.published_products} / 3 Target
                  </td>
                  <td className="py-3">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                      {s.status.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
