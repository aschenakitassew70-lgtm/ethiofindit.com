import { Bell, Copy, Download, Megaphone, Send, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, SUPPORT_EMAIL, formatMoney, formatPriceOrCall, getSafeImageUrl, openDirectChat } from '../lib/i18n';
import { AiControlCenter } from './AiControlCenter';
import { LiveDiscoveryControl } from './LiveDiscoveryControl';
import { SeoPerformanceDashboard } from './SeoPerformanceDashboard';
import { GlobalAdminPanel } from './global/GlobalAdminPanel';
import { AdminOkxPrivateDesk } from './AdminOkxPrivateDesk';
import { ContinuousWorkforceControl } from './ContinuousWorkforceControl';
import { AutonomousOperationsPortal } from './AutonomousOperationsPortal';
import type {
  AuditLogEntry,
  Category,
  CommissionRecord,
  CurrencyCode,
  DisputeReport,
  EscrowHold,
  GatewayStatus,
  ListingPromotion,
  MarketplaceUser,
  Order,
  PayoutRequest,
  Product,
  PromoCode,
  RevenueEntry,
  SellerProfile,
  SubscriptionRequest,
  TransactionalMessage,
  WholesaleRfq,
} from '../types/marketplace';

interface AdminConsoleProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  gatewayStatus: GatewayStatus;
  categories: Category[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onAuthSuccess: (token: string, user: MarketplaceUser) => void;
  onStatusRefresh: () => void;
  onCatalogChanged: () => void;
  onGlobalDivisionsChanged?: () => void;
  onOpenGrowthCommand?: () => void;
  onOpenEarnDashboard?: () => void;
  onOpenPhoenixDashboard?: () => void;
  onNotify: (msg: string) => void;
}

interface SellerPerformanceRow {
  seller_id: number;
  name: string;
  business_name: string | null;
  seller_verified: number;
  listings_count: number;
  orders_count: number;
  earned_gmv_etb: number;
  earned_commission_etb: number;
}

const REVENUE_LABELS: Record<string, string> = {
  seller_commission: 'Retail Seller Commissions',
  featured_listing: 'Featured Listing Placements',
  seller_subscription: 'Seller Subscriptions',
  sponsored_ad: 'Sponsored Product Ads',
  wholesale_commission: 'Wholesale Trade Commissions',
  affiliate_referral: 'Affiliate Commerce Referrals',
  digital_product_fee: 'Digital Product Fees',
  business_service: 'Business Marketing Services',
};

export function AdminConsole({
  user,
  authToken,
  gatewayStatus,
  categories,
  currency,
  rates,
  onAuthSuccess,
  onStatusRefresh,
  onCatalogChanged,
  onGlobalDivisionsChanged,
  onOpenGrowthCommand,
  onOpenEarnDashboard,
  onOpenPhoenixDashboard,
  onNotify,
}: AdminConsoleProps) {
  const [subTab, setSubTab] = useState<
    'revenue' | 'sellers' | 'products' | 'commissions' | 'orders' | 'escrow' | 'audit' | 'system' | 'ai' | 'discovery' | 'seo' | 'global' | 'okx' | 'workforce' | 'autonomous_ops'
  >('revenue');
  const [claimName, setClaimName] = useState('');
  const [claimEmail, setClaimEmail] = useState('');
  const [claimPassword, setClaimPassword] = useState('');
  const [passcode, setPasscode] = useState('');

  const [users, setUsers] = useState<MarketplaceUser[]>([]);
  const [sellerApplications, setSellerApplications] = useState<SellerProfile[]>([]);
  const [sellerPerformance, setSellerPerformance] = useState<SellerPerformanceRow[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [revenueBySource, setRevenueBySource] = useState<
    Array<{ source: string; total_etb: number; entries: number }>
  >([]);
  const [recentRevenue, setRecentRevenue] = useState<RevenueEntry[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [disputes, setDisputes] = useState<DisputeReport[]>([]);
  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [rfqs, setRfqs] = useState<WholesaleRfq[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [abandonedCarts, setAbandonedCarts] = useState<
    Array<{ id: number; contact: string; total_etb: number; created_at: string }>
  >([]);
  const [escrowHolds, setEscrowHolds] = useState<EscrowHold[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [promotions, setPromotions] = useState<ListingPromotion[]>([]);
  const [subscriptionRequests, setSubscriptionRequests] = useState<SubscriptionRequest[]>([]);
  const [transactionalMessages, setTransactionalMessages] = useState<TransactionalMessage[]>([]);
  const [productFilter, setProductFilter] = useState<'all' | 'pending'>('all');
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<{
    price_etb: string;
    stock: string;
    condition: string;
    seller_name: string;
    seller_phone: string;
    city: string;
  }>({
    price_etb: '',
    stock: '',
    condition: '',
    seller_name: '',
    seller_phone: '',
    city: '',
  });

  // Promo & Category Creation
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoType, setNewPromoType] = useState<'percent' | 'shipping'>('percent');
  const [newPromoValue, setNewPromoValue] = useState('15');
  const [newCatName, setNewCatName] = useState('');
  const [newCatAm, setNewCatAm] = useState('');
  const [newCatGroup, setNewCatGroup] = useState('Retail & Consumer Goods');
  const [newCatRate, setNewCatRate] = useState('0.08');

  const [aiInsights, setAiInsights] = useState<{ summary: string; actionItems: string[] } | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);

  const [usdRateInput, setUsdRateInput] = useState(String(rates.USD || 125));
  const [eurRateInput, setEurRateInput] = useState(String(rates.EUR || 135));
  const [featuredFeeInput, setFeaturedFeeInput] = useState('950');
  const [sponsoredFeeInput, setSponsoredFeeInput] = useState('1800');
  const [tierSelection, setTierSelection] = useState<Record<number, string>>({});
  const [seoAudit, setSeoAudit] = useState<{
    baseUrl: string;
    indexableProducts: number;
    excludedExpiredProducts: number;
    indexableCategories: number;
    indexableGuides: number;
    missingDescriptionCount: number;
    missingImageCount: number;
    missingAmharicCount: number;
    sitemapUrl: string;
    robotsUrl: string;
    googleSearchConsoleConfigured: boolean;
    bingWebmasterConfigured: boolean;
    ga4Configured: boolean;
    issues: string[];
    scorePct: number;
  } | null>(null);

  // Buyer Alerts & AI Social Traffic Generator
  const [buyerAlerts, setBuyerAlerts] = useState<
    Array<{
      id: number;
      product_id: number | null;
      product_sku: string;
      product_title?: string;
      category_slug: string;
      contact: string;
      max_budget_etb: number | null;
      notes: string;
      status: 'new' | 'contacted' | 'closed';
      created_at: string;
    }>
  >([]);
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoGenerating, setPromoGenerating] = useState(false);
  const [promoTargetProduct, setPromoTargetProduct] = useState<Product | null>(null);
  const [promoPosts, setPromoPosts] = useState<{
    telegramPost: string;
    facebookPost: string;
    whatsappStatus: string;
    listingUrl: string;
    provider: string;
  } | null>(null);

  async function loadAdminData() {
    if (!authToken || user?.role !== 'admin') return;
    const headers = { Authorization: `Bearer ${authToken}` };
    const [ovRes, prodRes, ordRes, alertsRes, seoRes] = await Promise.all([
      fetch('/api/admin/overview', { headers }),
      fetch('/api/products?includePending=1', { headers }),
      fetch('/api/orders', { headers }),
      fetch('/api/admin/buyer-alerts', { headers }),
      fetch('/api/admin/seo-audit', { headers }),
    ]);
    if (ovRes.ok) {
      const ov = await ovRes.json();
      setUsers(ov.users || []);
      setSellerApplications(ov.sellerApplications || []);
      setSellerPerformance(ov.sellerPerformance || []);
      setRevenueBySource(ov.revenueBySource || []);
      setRecentRevenue(ov.recentRevenue || []);
      setCommissions(ov.commissions || []);
      setDisputes(ov.disputes || []);
      setPromos(ov.promos || []);
      setRfqs(ov.rfqs || []);
      setAuditLogs(ov.auditLogs || []);
      setAbandonedCarts(ov.abandonedCarts || []);
      setEscrowHolds(ov.escrowHolds || []);
      setPayoutRequests(ov.payoutRequests || []);
      setPromotions(ov.promotions || []);
      setSubscriptionRequests(ov.subscriptionRequests || []);
      setTransactionalMessages(ov.transactionalMessages || []);
      if (Array.isArray(ov.settings)) {
        const findSetting = (k: string) =>
          (ov.settings as Array<{ key: string; value: string }>).find((s) => s.key === k)?.value;
        if (findSetting('usd_rate_etb')) setUsdRateInput(String(findSetting('usd_rate_etb')));
        if (findSetting('eur_rate_etb')) setEurRateInput(String(findSetting('eur_rate_etb')));
        if (findSetting('featured_listing_fee_etb'))
          setFeaturedFeeInput(String(findSetting('featured_listing_fee_etb')));
        if (findSetting('sponsored_ad_fee_etb'))
          setSponsoredFeeInput(String(findSetting('sponsored_ad_fee_etb')));
      }
    }
    if (prodRes.ok) {
      const pr = await prodRes.json();
      setAllProducts(pr.products || []);
    }
    if (ordRes.ok) {
      const or = await ordRes.json();
      setAllOrders(or.orders || []);
    }
    if (alertsRes.ok) {
      const al = await alertsRes.json();
      setBuyerAlerts(al.alerts || []);
    }
    if (seoRes.ok) {
      const sa = await seoRes.json();
      if (sa.audit) setSeoAudit(sa.audit);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, [authToken, user?.role]);

  async function handleAdminClaimOrPasscode(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/auth/admin-claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: claimName,
        email: claimEmail,
        password: claimPassword,
        passcode,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Admin authentication failed.');
      return;
    }
    onAuthSuccess(data.token, data.user);
    onStatusRefresh();
    onNotify('Admin Console unlocked.');
  }

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: claimEmail, password: claimPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Admin sign-in failed.');
      return;
    }
    onAuthSuccess(data.token, data.user);
    onNotify('Signed in to Admin Console.');
  }

  async function handleAiInsights() {
    setLoadingInsights(true);
    try {
      const res = await fetch('/api/ai/insights', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'AI insights failed.');
        return;
      }
      setAiInsights(data);
    } finally {
      setLoadingInsights(false);
    }
  }

  async function handleGeneratePromoPosts(product: Product) {
    if (!authToken) return;
    setPromoTargetProduct(product);
    setPromoModalOpen(true);
    setPromoGenerating(true);
    setPromoPosts(null);
    try {
      const res = await fetch('/api/admin/ai-traffic/generate-posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not generate promo posts.');
        setPromoModalOpen(false);
        return;
      }
      setPromoPosts({
        telegramPost: data.telegramPost || '',
        facebookPost: data.facebookPost || '',
        whatsappStatus: data.whatsappStatus || '',
        listingUrl: data.listingUrl || '',
        provider: data.provider || 'local_fallback',
      });
    } finally {
      setPromoGenerating(false);
    }
  }

  async function handleCopyPromoText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label} copied to clipboard.`);
    } catch {
      onNotify('Copy failed — select and copy manually.');
    }
  }

  async function handleUpdateBuyerAlertStatus(alertId: number, status: 'new' | 'contacted' | 'closed') {
    if (!authToken) return;
    const res = await fetch(`/api/admin/buyer-alerts/${alertId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setBuyerAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status } : a)));
      onNotify(`Alert #${alertId} marked ${status}.`);
    }
  }

  async function handleModeration(productId: number, patch: Record<string, unknown>) {
    const res = await fetch(`/api/products/${productId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      onNotify('Listing updated.');
      loadAdminData();
      onCatalogChanged();
    }
  }

  async function handleSellerApplicationUpdate(
    userId: number,
    patch: {
      application_status?: string;
      seller_verified?: boolean;
      phone_verified?: boolean;
      admin_notes?: string;
    }
  ) {
    const res = await fetch(`/api/admin/sellers/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      onNotify('Seller application updated.');
      loadAdminData();
      onCatalogChanged();
    }
  }

  async function handleUserUpdate(userId: number, patch: Record<string, unknown>) {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      onNotify('User account updated.');
      loadAdminData();
      onCatalogChanged();
    }
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name_en: newCatName,
        name_am: newCatAm || newCatName,
        group_name: newCatGroup,
        commission_rate: Number(newCatRate) || 0.08,
      }),
    });
    if (res.ok) {
      setNewCatName('');
      setNewCatAm('');
      onNotify('Category added.');
      onCatalogChanged();
      loadAdminData();
    }
  }

  async function handleCommissionChange(slug: string, rate: number) {
    const res = await fetch(`/api/admin/categories/${slug}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ commission_rate: rate }),
    });
    if (res.ok) {
      onNotify('Category commission rate updated.');
      onCatalogChanged();
      loadAdminData();
    }
  }

  async function handleResolveDispute(id: number, status: string) {
    const res = await fetch(`/api/admin/disputes/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status, resolution_notes: `Marked ${status} by Marketplace Admin.` }),
    });
    if (res.ok) {
      onNotify('Dispute status updated.');
      loadAdminData();
    }
  }

  async function handleOrderUpdate(orderId: number, patch: { payment_status?: string; order_status?: string }) {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      onNotify('Order updated & commissions reconciled.');
      loadAdminData();
    }
  }

  async function handleRejectOrderPayment(orderId: number) {
    const res = await fetch(`/api/admin/orders/${orderId}/reject-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ reason: 'Submitted payment reference could not be verified on Telebirr / CBE desk.' }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not reject payment.');
      return;
    }
    onNotify('Unverified payment rejected, order cancelled, and stock restored.');
    loadAdminData();
    onCatalogChanged();
  }

  async function handleRefundOrder(orderId: number) {
    const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ reason: 'Admin refund approved — inventory restored and commission reversed.' }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not refund order.');
      return;
    }
    onNotify('Order refunded cleanly and stock restored.');
    loadAdminData();
    onCatalogChanged();
  }

  async function handleDeleteProduct(productId: number) {
    const res = await fetch(`/api/products/${productId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      onNotify('Listing deleted.');
      loadAdminData();
      onCatalogChanged();
    }
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/promos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        code: newPromoCode,
        discount_type: newPromoType,
        discount_value: Number(newPromoValue),
        min_order_etb: 500,
      }),
    });
    if (res.ok) {
      setNewPromoCode('');
      onNotify('Promo code saved.');
      loadAdminData();
    }
  }

  async function handleDownloadBackup() {
    const res = await fetch('/api/admin/backup', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (!res.ok) {
      onNotify('Backup download failed.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `findit-ethio-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Marketplace JSON backup downloaded.');
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        usd_rate_etb: Number(usdRateInput),
        eur_rate_etb: Number(eurRateInput),
        featured_listing_fee_etb: Number(featuredFeeInput),
        sponsored_ad_fee_etb: Number(sponsoredFeeInput),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not save settings.');
      return;
    }
    onStatusRefresh();
    onNotify('Exchange rates and listing fees updated.');
    loadAdminData();
  }

  async function handleVerifySellerTier(userId: number, tier: string) {
    const res = await fetch(`/api/admin/sellers/${userId}/billing`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ tier }),
    });
    if (res.ok) {
      onNotify(`Seller tier updated to ${tier.toUpperCase()}.`);
      loadAdminData();
    }
  }

  async function handleAdminVerifyPromotion(id: number, status: 'active' | 'rejected') {
    const res = await fetch(`/api/admin/promotions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not update promotion.');
      return;
    }
    onNotify(`Promotion #${id} marked ${status}.`);
    loadAdminData();
    onCatalogChanged();
  }

  async function handleAdminProcessPayout(id: number, status: 'paid' | 'rejected') {
    const res = await fetch(`/api/admin/payouts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not process payout request.');
      return;
    }
    onNotify(`Payout request #${id} marked ${status}.`);
    loadAdminData();
  }

  async function handleAdminReviewSubscription(requestId: number, status: 'approved' | 'rejected') {
    const res = await fetch(`/api/admin/subscription-requests/${requestId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not review subscription request.');
      return;
    }
    onNotify(`Subscription request #${requestId} ${status}.`);
    loadAdminData();
  }

  async function handleAdminConfirmDeliveryEscrow(orderId: number, markPaid: boolean) {
    const res = await fetch(`/api/orders/${orderId}/confirm-delivery`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ markPaid }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Settlement release failed.');
      return;
    }
    onNotify('Delivery confirmed & net settlement released into seller wallet(s).');
    loadAdminData();
  }

  if (!user || user.role !== 'admin') {
    return (
      <section className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white dark:bg-[#141D18] text-[#121A15] dark:text-[#F1F5F2] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#121A15] dark:text-white">
              <ShieldCheck className="w-5 h-5 dark:text-[#D8FF3E]" />
              <h1 className="font-display text-xl font-semibold">Marketplace Admin Access</h1>
            </div>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
              {gatewayStatus.adminPasscodeEnvConfigured
                ? 'Enter the server ADMIN_PASSCODE configured in Settings > Secrets.'
                : !gatewayStatus.adminClaimed
                  ? 'First-run Admin Setup: Claim your operator credentials once to lock and manage the marketplace.'
                  : 'Sign in with your claimed Administrator email and password.'}
            </p>
          </div>

          {gatewayStatus.adminPasscodeEnvConfigured ? (
            <form onSubmit={handleAdminClaimOrPasscode} className="space-y-3">
              <input
                required
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="ADMIN_PASSCODE"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <button type="submit" className="w-full py-2.5 text-sm font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg">
                Unlock Admin Console
              </button>
            </form>
          ) : !gatewayStatus.adminClaimed ? (
            <form onSubmit={handleAdminClaimOrPasscode} className="space-y-3">
              <input
                required
                value={claimName}
                onChange={(e) => setClaimName(e.target.value)}
                placeholder="Operator Full Name"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <input
                required
                type="email"
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="Admin Email Address"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <input
                required
                type="password"
                minLength={8}
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Choose Admin Password (min 8 chars)"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <button type="submit" className="w-full py-2.5 text-sm font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg">
                Claim &amp; Initialize Admin Account
              </button>
            </form>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-3">
              <input
                required
                type="email"
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="Admin Email"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <input
                required
                type="password"
                value={claimPassword}
                onChange={(e) => setClaimPassword(e.target.value)}
                placeholder="Admin Password"
                className="w-full px-3 py-2.5 text-sm bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <button type="submit" className="w-full py-2.5 text-sm font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg">
                Sign In to Admin Console
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  const totalRevenueEtb = revenueBySource.reduce((acc, r) => acc + (Number(r.total_etb) || 0), 0);
  const pendingSellerAppsCount = sellerApplications.filter((s) => s.application_status === 'pending').length;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E6DF] dark:border-[#24322A] pb-5">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#121A15] dark:text-white">
            Marketplace Command Center
          </h1>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
            Seller Approvals, Listing Moderation, Split-Order Reconciliation, Refunds, Reports &amp; Audit Logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenEarnDashboard && (
            <button
              type="button"
              onClick={onOpenEarnDashboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-500"
            >
              <span>EARN &amp; Revenue Growth Engine</span>
            </button>
          )}
          {onOpenPhoenixDashboard && (
            <button
              type="button"
              onClick={onOpenPhoenixDashboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#C59B38] text-[#0B110E] rounded-lg hover:brightness-105"
            >
              <span>Project Phoenix (Requests)</span>
            </button>
          )}
          {onOpenGrowthCommand && (
            <button
              type="button"
              onClick={onOpenGrowthCommand}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F291E] text-[#E2BC5B] border border-[#C59B38]/40 rounded-lg hover:brightness-110"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>AI Growth &amp; Revenue Command</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleAiInsights}
            disabled={loadingInsights}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] rounded-lg hover:brightness-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loadingInsights ? 'Analyzing...' : 'AI Demand Insights'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-[#141D18] text-[#121A15] dark:text-white border border-[#DCE0D5] dark:border-[#24322A] rounded-lg hover:bg-[#EFF1EA] dark:hover:bg-[#1E2A23]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON Backup</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#EAECE3] dark:bg-[#141D18] border border-transparent dark:border-[#24322A] rounded-xl overflow-x-auto">
        {(
          [
            ['revenue', 'Revenue & Performance'],
            [
              'sellers',
              `Sellers (${sellerApplications.length}${
                pendingSellerAppsCount + subscriptionRequests.filter((s) => s.status === 'pending').length > 0
                  ? ` · ${pendingSellerAppsCount + subscriptionRequests.filter((s) => s.status === 'pending').length} pending`
                  : ''
              })`,
            ],
            ['products', `Products (${allProducts.length})`],
            ['commissions', 'Categories & Commissions'],
            ['orders', `Orders & Disputes (${allOrders.length})`],
            [
              'escrow',
              `Settlements, Payouts & Boosts (${
                payoutRequests.filter((p) => p.status === 'pending').length +
                promotions.filter((pr) => pr.status === 'pending_verification').length
              } pending)`,
            ],
            ['audit', `Audit & Outbox (${auditLogs.length})`],
            ['system', 'Gateways'],
            ['ai', 'AI Control Center'],
            ['discovery', 'Live Discovery'],
            ['seo', 'Google SEO & Intelligence'],
            ['global', 'FINDIT GLOBAL (10 Divisions)'],
            ['okx', 'OKX Private Desk (Demo Only)'],
            ['workforce', 'CONTINUOUS AI WORKFORCE'],
            ['autonomous_ops', 'FINDIT AUTONOMOUS OPERATIONS'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key as any)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 ${
              subTab === key
                ? 'bg-white dark:bg-[#24322A] text-[#121A15] dark:text-white shadow-xs font-semibold'
                : 'text-[#525D55] dark:text-[#A3B1A8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'autonomous_ops' && (
        <AutonomousOperationsPortal
          authToken={authToken}
          onNotify={onNotify}
          onCatalogChanged={onCatalogChanged}
        />
      )}

      {subTab === 'workforce' && (
        <ContinuousWorkforceControl
          authToken={authToken}
          onNotify={onNotify}
          onCatalogChanged={onCatalogChanged}
        />
      )}

      {subTab === 'okx' && (
        <AdminOkxPrivateDesk authToken={authToken} onNotify={onNotify} />
      )}

      {subTab === 'global' && (
        <GlobalAdminPanel
          authToken={authToken}
          onDivisionsChanged={onGlobalDivisionsChanged}
          onNotify={onNotify}
        />
      )}

      {subTab === 'seo' && (
        <SeoPerformanceDashboard authToken={authToken} onNotify={onNotify} />
      )}

      {subTab === 'discovery' && (
        <LiveDiscoveryControl authToken={authToken} onNotify={onNotify} />
      )}

      {subTab === 'ai' && (
        <AiControlCenter
          user={user}
          authToken={authToken}
          gatewayStatus={gatewayStatus}
          currency={currency}
          rates={rates}
          onNotify={onNotify}
        />
      )}

      {aiInsights && (
        <div className="bg-white dark:bg-[#141D18] border border-[#121A15] dark:border-[#D8FF3E]/50 rounded-xl p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">AI Demand &amp; Growth Summary</h2>
          <p className="text-xs text-[#424B45] dark:text-[#C5D0C9]">{aiInsights.summary}</p>
          <ul className="list-disc list-inside text-xs text-[#121A15] dark:text-[#F1F5F2] space-y-1">
            {aiInsights.actionItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {/* REVENUE & SELLER PERFORMANCE REPORT */}
      {subTab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#121A15] text-white rounded-xl p-5 space-y-1 border border-[#24322A]">
              <span className="text-xs text-[#AEB8B1]">Verified Marketplace Revenue</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#D8FF3E]">
                {formatMoney(totalRevenueEtb, currency, rates)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#616B64] dark:text-[#98A69D]">Master Orders</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-[#F1F5F2]">{allOrders.length}</p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#616B64] dark:text-[#98A69D]">Seller Applications</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-[#F1F5F2]">{sellerApplications.length}</p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-1">
              <span className="text-xs text-[#616B64] dark:text-[#98A69D]">Open Disputes / Fraud Reports</span>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[#121A15] dark:text-[#F1F5F2]">
                {disputes.filter((d) => d.status === 'open').length}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Revenue Breakdown by Stream (Verified Only)</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                    <th className="py-2.5 px-4 font-medium">Revenue Stream</th>
                    <th className="py-2.5 px-4 font-medium text-right">Ledger Entries</th>
                    <th className="py-2.5 px-4 font-medium text-right">Verified Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                  {Object.entries(REVENUE_LABELS).map(([key, label]) => {
                    const row = revenueBySource.find((r) => r.source === key);
                    return (
                      <tr key={key}>
                        <td className="py-3 px-4 font-medium text-[#121A15] dark:text-[#F1F5F2]">{label}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{row?.entries || 0}</td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                          {formatMoney(row?.total_etb || 0, currency, rates)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Seller Performance Report</h2>
            </div>
            {sellerPerformance.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64] dark:text-[#98A69D]">No registered seller stores yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                      <th className="py-2.5 px-4 font-medium">Store / Seller</th>
                      <th className="py-2.5 px-4 font-medium text-right">Listings</th>
                      <th className="py-2.5 px-4 font-medium text-right">Orders</th>
                      <th className="py-2.5 px-4 font-medium text-right">Earned GMV</th>
                      <th className="py-2.5 px-4 font-medium text-right">Settled Commission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                    {sellerPerformance.map((sp) => (
                      <tr key={sp.seller_id}>
                        <td className="py-3 px-4 font-medium text-[#121A15] dark:text-[#F1F5F2]">
                          {sp.business_name || sp.name}
                          {Boolean(sp.seller_verified) && (
                            <span className="ml-2 text-[11px] text-[#275A39] dark:text-[#6EE7B7] font-semibold">Verified</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{sp.listings_count}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{sp.orders_count}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(sp.earned_gmv_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#275A39] dark:text-[#6EE7B7]">
                          {formatMoney(sp.earned_commission_etb, currency, rates)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {recentRevenue.length > 0 && (
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">Recent Verified Ledger Entries</h3>
              <div className="space-y-2 text-xs">
                {recentRevenue.slice(0, 15).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-4 py-1.5 border-b last:border-b-0 border-[#ECEEE7] dark:border-[#223028]"
                  >
                    <span className="text-[#424B45] dark:text-[#C5D0C9] truncate">
                      {entry.reference_id} · {entry.description}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums shrink-0 ${
                        entry.amount_etb < 0 ? 'text-[#DC2626] dark:text-red-400' : 'text-[#275A39] dark:text-[#6EE7B7]'
                      }`}
                    >
                      {entry.amount_etb >= 0 ? '+' : ''}
                      {formatMoney(entry.amount_etb, currency, rates)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SELLERS APPROVAL, VERIFICATION & ACCOUNT CONTROLS */}
      {subTab === 'sellers' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
              Seller Onboarding Applications &amp; Verification ({sellerApplications.length})
            </h2>
            {sellerApplications.length === 0 ? (
              <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No seller onboarding applications submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {sellerApplications.map((appItem) => (
                  <div
                    key={appItem.id}
                    className="p-4 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {appItem.logo_url && getSafeImageUrl(appItem.logo_url) && (
                          <img
                            src={getSafeImageUrl(appItem.logo_url)}
                            alt={appItem.business_name}
                            className="w-10 h-10 rounded-lg object-cover border border-[#DCE0D5] dark:border-[#2A3A31] bg-white"
                          />
                        )}
                        <div>
                          <p className="font-semibold text-sm text-[#121A15] dark:text-[#F1F5F2]">{appItem.business_name}</p>
                          <p className="text-[#5C665F] dark:text-[#98A69D]">
                            Owner: {appItem.owner_name} ({appItem.owner_email} · {appItem.owner_phone}) · {appItem.city},{' '}
                            {appItem.address}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 uppercase font-semibold">
                        <span className="px-2 py-0.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded dark:text-[#F1F5F2]">
                          App: {appItem.application_status}
                        </span>
                        {appItem.seller_verified && (
                          <span className="px-2 py-0.5 bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7] rounded">
                            Verified Badge
                          </span>
                        )}
                      </div>
                    </div>

                    {appItem.seller_description && (
                      <p className="text-[#424B45] dark:text-[#C5D0C9]">{appItem.seller_description}</p>
                    )}

                    {appItem.verification_docs && appItem.verification_docs.length > 0 && (
                      <div className="text-[11px] text-[#525D55] dark:text-[#A4B2A9]">
                        <strong>Submitted Documents:</strong> {appItem.verification_docs.join(' · ')}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      {appItem.application_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSellerApplicationUpdate(appItem.user_id, {
                              application_status: 'approved',
                              phone_verified: true,
                            })
                          }
                          className="px-3 py-1.5 bg-[#275A39] text-white rounded-md font-semibold"
                        >
                          Approve Seller Store
                        </button>
                      )}
                      {appItem.application_status === 'pending' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSellerApplicationUpdate(appItem.user_id, {
                              application_status: 'rejected',
                              admin_notes: 'Verification documents incomplete.',
                            })
                          }
                          className="px-3 py-1.5 bg-[#DC2626] text-white rounded-md font-semibold"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerApplicationUpdate(appItem.user_id, {
                            seller_verified: !appItem.seller_verified,
                          })
                        }
                        className="px-3 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-md font-medium dark:text-[#F1F5F2]"
                      >
                        {appItem.seller_verified ? 'Revoke Verified Badge' : 'Grant Verified Badge'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSellerApplicationUpdate(appItem.user_id, {
                            application_status:
                              appItem.application_status === 'suspended' ? 'approved' : 'suspended',
                          })
                        }
                        className="px-3 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-md font-medium dark:text-[#F1F5F2]"
                      >
                        {appItem.application_status === 'suspended' ? 'Restore Store' : 'Suspend Store'}
                      </button>
                      <div className="inline-flex items-center gap-1.5 ml-auto">
                        <select
                          value={tierSelection[appItem.user_id] || 'professional'}
                          onChange={(e) =>
                            setTierSelection((prev) => ({ ...prev, [appItem.user_id]: e.target.value }))
                          }
                          className="px-2 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-md text-xs dark:text-[#F1F5F2]"
                        >
                          <option value="free">Starter (Free)</option>
                          <option value="professional">Pro (1,500 ETB)</option>
                          <option value="business">Business (4,500 ETB)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            handleVerifySellerTier(
                              appItem.user_id,
                              tierSelection[appItem.user_id] || 'professional'
                            )
                          }
                          className="px-2.5 py-1.5 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-md font-medium"
                        >
                          Verify Tier
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
              Seller Subscription Upgrade Requests ({subscriptionRequests.length})
            </h2>
            {subscriptionRequests.length === 0 ? (
              <p className="text-xs text-[#616B64] dark:text-[#98A69D]">
                No seller plan upgrade payment references submitted yet.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {subscriptionRequests.map((sr) => (
                  <div
                    key={sr.id}
                    className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                        #{sr.id} · {sr.seller_name || `User #${sr.user_id}`} →{' '}
                        <span className="uppercase">{sr.requested_tier}</span> (
                        {formatMoney(sr.amount_etb, currency, rates)})
                      </p>
                      <p className="text-[#5C665F] dark:text-[#98A69D]">
                        Ref: <span className="font-mono">{sr.payment_reference}</span> · {sr.seller_phone || sr.seller_email} ·{' '}
                        <strong className="uppercase">{sr.status}</strong>
                      </p>
                    </div>
                    {sr.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleAdminReviewSubscription(sr.id, 'approved')}
                          className="px-3 py-1.5 bg-[#275A39] text-white rounded-md font-semibold"
                        >
                          Approve &amp; Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdminReviewSubscription(sr.id, 'rejected')}
                          className="px-3 py-1.5 bg-[#DC2626] text-white rounded-md font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">All User Accounts ({users.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                    <th className="py-2.5 px-4 font-medium">Name / Email</th>
                    <th className="py-2.5 px-4 font-medium">Role</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#121A15] dark:text-[#F1F5F2]">{u.name}</p>
                        <p className="text-[11px] text-[#616B64] dark:text-[#98A69D]">
                          {u.email} · {u.phone}
                        </p>
                      </td>
                      <td className="py-3 px-4 uppercase">{u.role}</td>
                      <td className="py-3 px-4">
                        {u.suspended ? 'Suspended' : u.seller_verified ? 'Verified' : u.verification_status}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleUserUpdate(u.id, { suspended: !u.suspended })}
                            className="px-2.5 py-1 bg-[#EFF1EA] dark:bg-[#1D2A23] dark:text-[#F1F5F2] rounded"
                          >
                            {u.suspended ? 'Restore' : 'Suspend'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS MODERATION */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setProductFilter('all')}
              className={`px-3 py-1.5 rounded-lg border ${
                productFilter === 'all'
                  ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E] font-semibold'
                  : 'bg-white dark:bg-[#141D18] border-[#DCE0D5] dark:border-[#2A3A31] dark:text-[#C5D0C9]'
              }`}
            >
              All Products ({allProducts.length})
            </button>
            <button
              type="button"
              onClick={() => setProductFilter('pending')}
              className={`px-3 py-1.5 rounded-lg border ${
                productFilter === 'pending'
                  ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E] font-semibold'
                  : 'bg-white dark:bg-[#141D18] border-[#DCE0D5] dark:border-[#2A3A31] dark:text-[#C5D0C9]'
              }`}
            >
              Pending Review ({allProducts.filter((p) => p.approval_status === 'pending').length})
            </button>
          </div>
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                    <th className="py-2.5 px-4 font-medium">Product</th>
                    <th className="py-2.5 px-4 font-medium">Seller</th>
                    <th className="py-2.5 px-4 font-medium text-right">Price</th>
                    <th className="py-2.5 px-4 font-medium">Approval</th>
                    <th className="py-2.5 px-4 font-medium text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                  {allProducts
                    .filter((p) => (productFilter === 'pending' ? p.approval_status === 'pending' : true))
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-medium text-[#121A15] dark:text-[#F1F5F2]">
                          <div>{p.title}</div>
                          <div className="text-[11px] font-mono text-[#5C665F] dark:text-[#98A69D]">{p.sku}</div>
                          {editingProductId === p.id && (
                            <div className="mt-2 p-2.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#C59B38]/40 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                              <input
                                type="number"
                                value={editDraft.price_etb}
                                onChange={(e) => setEditDraft((d) => ({ ...d, price_etb: e.target.value }))}
                                placeholder="Price (ETB)"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18] font-mono"
                              />
                              <input
                                type="number"
                                value={editDraft.stock}
                                onChange={(e) => setEditDraft((d) => ({ ...d, stock: e.target.value }))}
                                placeholder="Stock"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18] font-mono"
                              />
                              <input
                                value={editDraft.city}
                                onChange={(e) => setEditDraft((d) => ({ ...d, city: e.target.value }))}
                                placeholder="City"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18]"
                              />
                              <input
                                value={editDraft.seller_name}
                                onChange={(e) => setEditDraft((d) => ({ ...d, seller_name: e.target.value }))}
                                placeholder="Seller Name"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18]"
                              />
                              <input
                                value={editDraft.seller_phone}
                                onChange={(e) => setEditDraft((d) => ({ ...d, seller_phone: e.target.value }))}
                                placeholder="Verified Seller Phone"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18] font-mono"
                              />
                              <input
                                value={editDraft.condition}
                                onChange={(e) => setEditDraft((d) => ({ ...d, condition: e.target.value }))}
                                placeholder="Condition"
                                className="px-2 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#141D18]"
                              />
                              <div className="col-span-2 sm:col-span-3 flex gap-2 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setEditingProductId(null)}
                                  className="px-2.5 py-1 rounded bg-[#EAECE3] dark:bg-[#24322A] font-semibold"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleModeration(p.id, {
                                      price_etb: Number(editDraft.price_etb),
                                      stock: Number(editDraft.stock),
                                      condition: editDraft.condition,
                                      seller_name: editDraft.seller_name,
                                      seller_phone: editDraft.seller_phone,
                                      city: editDraft.city,
                                    });
                                    setEditingProductId(null);
                                  }}
                                  className="px-3 py-1 rounded bg-[#0F291E] text-[#FAF8F3] font-bold"
                                >
                                  Save Changes
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#525D55] dark:text-[#A4B2A9]">
                          <div>{p.seller_name}</div>
                          <div className="flex flex-wrap gap-1 mt-1 text-[10px]">
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                p.seller_verified
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              }`}
                            >
                              {p.seller_verified ? 'Seller Verified' : 'Seller Pending'}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-semibold ${
                                p.claims_verified === false
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}
                            >
                              {p.claims_verified === false ? 'Claims Pending' : 'Claims Verified'}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatPriceOrCall(p.price_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 uppercase">{p.approval_status}</td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(editingProductId === p.id ? null : p.id);
                              setEditDraft({
                                price_etb: String(p.price_etb ?? 0),
                                stock: String(p.stock ?? 0),
                                condition: p.condition || '',
                                seller_name: p.seller_name || '',
                                seller_phone: p.seller_phone || '',
                                city: p.city || '',
                              });
                            }}
                            className="px-2 py-1 bg-[#EFF1EA] dark:bg-[#1D2A23] text-[#121A15] dark:text-[#F1F5F2] rounded font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModeration(p.id, { seller_verified: !p.seller_verified })}
                            className={`px-2 py-1 rounded font-semibold ${
                              p.seller_verified
                                ? 'bg-emerald-600 text-white'
                                : 'bg-amber-200 text-amber-950'
                            }`}
                          >
                            {p.seller_verified ? 'Seller ✓' : 'Verify Seller'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModeration(p.id, { claims_verified: p.claims_verified === false })}
                            className={`px-2 py-1 rounded font-semibold ${
                              p.claims_verified !== false
                                ? 'bg-emerald-700 text-white'
                                : 'bg-amber-300 text-amber-950'
                            }`}
                          >
                            {p.claims_verified !== false ? 'Claims ✓' : 'Verify Claims'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleGeneratePromoPosts(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded font-semibold"
                          >
                            <Megaphone className="w-3 h-3" />
                            <span>Generate Promo Posts</span>
                          </button>
                          {p.approval_status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleModeration(p.id, { approval_status: 'approved' })}
                              className="px-2 py-1 bg-[#275A39] text-white rounded"
                            >
                              Approve
                            </button>
                          )}
                          {p.approval_status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleModeration(p.id, { approval_status: 'rejected' })}
                              className="px-2 py-1 bg-[#DC2626] text-white rounded"
                            >
                              Reject
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleModeration(p.id, { is_featured: !p.is_featured })}
                            className={`px-2 py-1 rounded font-medium ${
                              p.is_featured
                                ? 'bg-amber-400 text-[#121A15] font-bold'
                                : 'bg-[#EFF1EA] dark:bg-[#1D2A23] text-[#121A15] dark:text-[#F1F5F2]'
                            }`}
                          >
                            {p.is_featured ? '★ Featured' : 'Feature'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModeration(p.id, { is_sponsored: !p.is_sponsored })}
                            className="px-2 py-1 bg-[#EFF1EA] dark:bg-[#1D2A23] text-[#121A15] dark:text-[#F1F5F2] rounded"
                          >
                            {p.is_sponsored ? 'Unsponsor' : 'Sponsor'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1 text-[#DC2626] dark:text-red-400 hover:bg-[#FFF5F5] dark:hover:bg-red-950/40 rounded inline-flex align-middle"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORIES, COMMISSIONS & PROMOS */}
      {subTab === 'commissions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
                <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Category Management &amp; Commission Rates</h2>
              </div>
              <form onSubmit={handleCreateCategory} className="p-4 border-b border-[#ECEEE7] dark:border-[#223028] bg-[#F7F7F4] dark:bg-[#19241E] grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New Category (EN)"
                  className="px-2.5 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded dark:text-[#F1F5F2]"
                />
                <input
                  value={newCatAm}
                  onChange={(e) => setNewCatAm(e.target.value)}
                  placeholder="Amharic Name (optional)"
                  className="px-2.5 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded dark:text-[#F1F5F2]"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="0.5"
                  value={newCatRate}
                  onChange={(e) => setNewCatRate(e.target.value)}
                  placeholder="Rate (e.g. 0.08)"
                  className="px-2.5 py-1.5 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded font-mono dark:text-[#F1F5F2]"
                />
                <button type="submit" className="px-3 py-1.5 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded font-semibold">
                  Add Category
                </button>
              </form>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#ECEEE7] dark:divide-[#223028] text-xs">
                {categories.map((c) => (
                  <div key={c.slug} className="px-4 py-2.5 flex items-center justify-between gap-4">
                    <span className="font-medium text-[#121A15] dark:text-[#F1F5F2]">{c.name_en}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums">{Math.round(c.commission_rate * 100)}%</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCommissionChange(c.slug, Number((c.commission_rate + 0.01).toFixed(2)))
                        }
                        className="px-2 py-0.5 bg-[#EFF1EA] dark:bg-[#1D2A23] dark:text-[#F1F5F2] rounded"
                      >
                        +1%
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCommissionChange(c.slug, Math.max(0.01, Number((c.commission_rate - 0.01).toFixed(2))))
                        }
                        className="px-2 py-0.5 bg-[#EFF1EA] dark:bg-[#1D2A23] dark:text-[#F1F5F2] rounded"
                      >
                        -1%
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Promotional Discount Codes</h2>
              <form onSubmit={handleCreatePromo} className="space-y-2.5 text-xs">
                <input
                  required
                  value={newPromoCode}
                  onChange={(e) => setNewPromoCode(e.target.value)}
                  placeholder="Code (e.g. ETHIO20)"
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg uppercase dark:text-[#F1F5F2]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newPromoType}
                    onChange={(e) => setNewPromoType(e.target.value as 'percent' | 'shipping')}
                    className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
                  >
                    <option value="percent">% Discount</option>
                    <option value="shipping">Free Shipping</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={newPromoValue}
                    onChange={(e) => setNewPromoValue(e.target.value)}
                    className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
                  />
                </div>
                <button type="submit" className="w-full py-2 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg font-semibold">
                  Create Promo Code
                </button>
              </form>

              <div className="space-y-2 text-xs pt-2 border-t border-[#ECEEE7] dark:border-[#223028]">
                {promos.map((pr) => (
                  <div key={pr.code} className="flex justify-between">
                    <span className="font-mono font-semibold">{pr.code}</span>
                    <span className="text-[#525D55] dark:text-[#A4B2A9] tabular-nums">
                      {pr.discount_type === 'percent' ? `${pr.discount_value}% off` : 'Free shipping'} ·{' '}
                      {pr.uses_count} uses
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Commission Settlement Ledger */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Commission Reconciliation Ledger</h2>
            </div>
            {commissions.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64] dark:text-[#98A69D]">No seller-order commissions generated yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                      <th className="py-2.5 px-4 font-medium">Seller Order</th>
                      <th className="py-2.5 px-4 font-medium">Seller</th>
                      <th className="py-2.5 px-4 font-medium text-right">Gross</th>
                      <th className="py-2.5 px-4 font-medium text-right">Commission</th>
                      <th className="py-2.5 px-4 font-medium text-right">Net Payout</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                    {commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono">{c.seller_order_number}</td>
                        <td className="py-3 px-4">{c.seller_name || 'Direct'}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(c.gross_amount_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(c.commission_amount_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(c.net_payout_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 uppercase font-semibold">{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ORDERS, REFUNDS & DISPUTES */}
      {subTab === 'orders' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                Orders, Payment Verification &amp; Refunds
              </h2>
              {allOrders.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No orders placed yet.</p>
              ) : (
                allOrders.map((ord) => (
                  <div key={ord.id} className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span className="font-mono">{ord.order_number}</span>
                      <span className="font-mono">{formatMoney(ord.total_etb, currency, rates)}</span>
                    </div>
                    <p className="text-[#525D55] dark:text-[#A4B2A9]">
                      {ord.buyer_name} ({ord.buyer_phone}) · {ord.payment_method}
                      {ord.payment_reference ? ` (Ref: ${ord.payment_reference})` : ''} · Payment:{' '}
                      <strong className="dark:text-[#F1F5F2]">{ord.payment_status}</strong> · Settlement Hold:{' '}
                      <strong className="uppercase dark:text-[#F1F5F2]">{ord.escrow_status || 'pending'}</strong>
                    </p>
                    {ord.seller_orders && ord.seller_orders.length > 0 && (
                      <div className="bg-white dark:bg-[#141D18] border border-[#ECEEE7] dark:border-[#223028] rounded p-2 space-y-1 text-[11px]">
                        {ord.seller_orders.map((so) => (
                          <div key={so.id} className="flex justify-between">
                            <span>
                              {so.seller_order_number} ({so.seller_name})
                            </span>
                            <span className="uppercase font-medium">{so.fulfillment_status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.order_status}
                        onChange={(e) => handleOrderUpdate(ord.id, { order_status: e.target.value })}
                        className="px-2 py-1 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded text-xs dark:text-[#F1F5F2]"
                      >
                        <option value="placed">Placed</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      {ord.payment_status !== 'paid' && ord.payment_status !== 'refunded' && ord.order_status !== 'cancelled' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOrderUpdate(ord.id, { payment_status: 'paid' })}
                            className="px-2.5 py-1 bg-[#275A39] text-white rounded font-medium"
                          >
                            Verify Payment (Hold Payout)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectOrderPayment(ord.id)}
                            className="px-2.5 py-1 bg-amber-700 text-white rounded font-medium"
                          >
                            Reject Payment
                          </button>
                        </>
                      )}
                      {ord.order_status !== 'cancelled' && ord.payment_status !== 'refunded' && ord.escrow_status !== 'released' && (
                        <button
                          type="button"
                          onClick={() => handleAdminConfirmDeliveryEscrow(ord.id, ord.payment_status !== 'paid')}
                          className="px-2.5 py-1 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded font-medium"
                        >
                          Confirm Delivery &amp; Release Payout
                        </button>
                      )}
                      {ord.payment_status === 'paid' && ord.order_status !== 'refunded' && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(ord.id)}
                          className="px-2.5 py-1 bg-[#DC2626] text-white rounded font-medium"
                        >
                          Refund Paid Order
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Disputes, Product &amp; Fraud Reports</h2>
              {disputes.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No open disputes or fraud reports.</p>
              ) : (
                disputes.map((d) => (
                  <div key={d.id} className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-2">
                    <div className="flex justify-between font-semibold">
                      <span>
                        {d.type} #{d.target_id}
                      </span>
                      <span className="uppercase">{d.status}</span>
                    </div>
                    <p className="text-[#424B45] dark:text-[#C5D0C9]">{d.reason}</p>
                    {d.details && <p className="text-[11px] text-[#616B64] dark:text-[#98A69D]">{d.details}</p>}
                    {d.status === 'open' && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(d.id, 'resolved')}
                          className="px-2.5 py-1 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResolveDispute(d.id, 'dismissed')}
                          className="px-2.5 py-1 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#2A3A31] rounded dark:text-[#F1F5F2]"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Wholesale RFQs ({rfqs.length})</h2>
              {rfqs.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No wholesale RFQs submitted yet.</p>
              ) : (
                rfqs.map((r) => (
                  <div key={r.id} className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span>{r.company_name}</span>
                      <span>{r.status}</span>
                    </div>
                    <p className="text-[#525D55] dark:text-[#A4B2A9]">
                      {r.product_title} · Qty {r.quantity} · {r.destination_country} · {r.contact_phone}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Saved / Abandoned Carts ({abandonedCarts.length})</h2>
              {abandonedCarts.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No saved carts waiting for recovery.</p>
              ) : (
                abandonedCarts.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold">{c.contact}</p>
                      <p className="text-[#525D55] dark:text-[#A4B2A9] font-mono tabular-nums">
                        {formatMoney(c.total_etb, currency, rates)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openDirectChat(
                          'wa',
                          `Selam! You saved items worth ${Math.round(c.total_etb)} ETB on FINDIT ETHIO. Use promo code SELAM10 for 10% off to complete your order!`,
                          c.contact
                        )
                      }
                      className="px-2.5 py-1 bg-[#1FA855] text-white rounded font-medium"
                    >
                      WhatsApp Follow-Up
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Buyer Alerts ("Notify Me" Leads) */}
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                  Buyer Alerts (&quot;Notify Me&quot; Leads · {buyerAlerts.length})
                </h2>
              </div>
              <span className="text-[11px] font-mono text-[#5C665F] dark:text-[#A3B1A8]">
                {buyerAlerts.filter((a) => a.status === 'new').length} new
              </span>
            </div>
            {buyerAlerts.length === 0 ? (
              <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No buyer alert requests captured yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {buyerAlerts.map((al) => (
                  <div
                    key={al.id}
                    className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#121A15] dark:text-[#F1F5F2]">{al.contact}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          al.status === 'new'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                            : al.status === 'contacted'
                              ? 'bg-[#E8F5E9] text-[#275A39] dark:bg-emerald-950/60 dark:text-[#6EE7B7]'
                              : 'bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                        }`}
                      >
                        {al.status}
                      </span>
                    </div>
                    <p className="text-[#525D55] dark:text-[#A4B2A9]">
                      Interest: <strong className="dark:text-white">{al.product_title || al.product_sku || al.category_slug}</strong>
                      {al.max_budget_etb ? ` · Max Budget: ${Math.round(al.max_budget_etb).toLocaleString('en-US')} ETB` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openDirectChat(
                            al.contact.startsWith('@') ? 'tg' : 'wa',
                            `Selam! You requested a FINDIT ETHIO alert for ${al.product_title || al.category_slug}. We have matching stock available — reply here or call 0900094852.`,
                            al.contact
                          )
                        }
                        className="px-2.5 py-1 bg-[#1FA855] text-white rounded font-medium"
                      >
                        Notify Buyer
                      </button>
                      {al.status !== 'contacted' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBuyerAlertStatus(al.id, 'contacted')}
                          className="px-2.5 py-1 bg-[#EFF1EA] dark:bg-[#24322A] rounded font-medium"
                        >
                          Mark Contacted
                        </button>
                      )}
                      {al.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => handleUpdateBuyerAlertStatus(al.id, 'closed')}
                          className="px-2.5 py-1 border border-[#DCE0D5] dark:border-[#2A3A31] rounded"
                        >
                          Close
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ESCROW HOLDS, SELLER PAYOUTS & LISTING BOOSTS */}
      {subTab === 'escrow' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                Jiji-Style Listing Boosts Queue ({promotions.length})
              </h2>
              {promotions.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No listing boost orders submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {promotions.map((pr) => (
                    <div
                      key={pr.id}
                      className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                          #{pr.id} · {pr.boost_type.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className="font-mono font-semibold">
                          {formatMoney(pr.amount_etb, currency, rates)}
                        </span>
                      </div>
                      <p className="text-[#525D55] dark:text-[#A4B2A9]">
                        Seller: {pr.seller_name || `#${pr.seller_id}`} ·{' '}
                        {pr.product_title ? `Product: ${pr.product_title}` : 'Storewide Badge'} ·{' '}
                        {pr.duration_days}d · Ref: <span className="font-mono">{pr.payment_reference}</span> ·{' '}
                        <strong className="uppercase dark:text-[#F1F5F2]">{pr.status}</strong>
                      </p>
                      {pr.status === 'pending_verification' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdminVerifyPromotion(pr.id, 'active')}
                            className="px-2.5 py-1 bg-[#275A39] text-white rounded font-medium"
                          >
                            Approve &amp; Activate Boost
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminVerifyPromotion(pr.id, 'rejected')}
                            className="px-2.5 py-1 bg-[#DC2626] text-white rounded font-medium"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                Seller Wallet Payout Requests ({payoutRequests.length})
              </h2>
              {payoutRequests.length === 0 ? (
                <p className="text-xs text-[#616B64] dark:text-[#98A69D]">No seller withdrawal requests submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {payoutRequests.map((pay) => (
                    <div
                      key={pay.id}
                      className="p-3 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-lg text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                          Payout #{pay.id} · {pay.seller_name || `Seller #${pay.seller_id}`}
                        </span>
                        <span className="font-mono font-semibold">
                          {formatMoney(pay.amount_etb, currency, rates)}
                        </span>
                      </div>
                      <p className="text-[#525D55] dark:text-[#A4B2A9]">
                        Method: <span className="uppercase">{pay.method}</span> ({pay.account_details}) · Status:{' '}
                        <strong className="uppercase dark:text-[#F1F5F2]">{pay.status}</strong>
                      </p>
                      {pay.status === 'pending' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleAdminProcessPayout(pay.id, 'paid')}
                            className="px-2.5 py-1 bg-[#275A39] text-white rounded font-medium"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminProcessPayout(pay.id, 'rejected')}
                            className="px-2.5 py-1 bg-[#DC2626] text-white rounded font-medium"
                          >
                            Reject &amp; Refund Wallet
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                Delivery Settlement Holds &amp; Split-Payment Ledger ({escrowHolds.length})
              </h2>
            </div>
            {escrowHolds.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64] dark:text-[#98A69D]">No settlement holds created yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                      <th className="py-2.5 px-4 font-medium">Order / Split</th>
                      <th className="py-2.5 px-4 font-medium">Seller</th>
                      <th className="py-2.5 px-4 font-medium text-right">Gross</th>
                      <th className="py-2.5 px-4 font-medium text-right">Commission</th>
                      <th className="py-2.5 px-4 font-medium text-right">Net Seller</th>
                      <th className="py-2.5 px-4 font-medium">Hold Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                    {escrowHolds.map((eh) => (
                      <tr key={eh.id}>
                        <td className="py-2.5 px-4 font-mono">
                          {eh.order_number} / {eh.seller_order_number}
                        </td>
                        <td className="py-2.5 px-4">{eh.seller_name || 'Platform Direct'}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {formatMoney(eh.gross_etb, currency, rates)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                          {formatMoney(eh.commission_etb, currency, rates)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                          {formatMoney(eh.net_etb, currency, rates)}
                        </td>
                        <td className="py-2.5 px-4 uppercase font-semibold">{eh.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* AUDIT LOGS & TRANSACTIONAL OUTBOX */}
      {subTab === 'audit' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Administrator Audit Logs</h2>
            </div>
            {auditLogs.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64] dark:text-[#98A69D]">No administrative actions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] bg-[#F7F7F4] dark:bg-[#19241E] text-[#5C665F] dark:text-[#98A69D]">
                      <th className="py-2.5 px-4 font-medium">Timestamp</th>
                      <th className="py-2.5 px-4 font-medium">Admin</th>
                      <th className="py-2.5 px-4 font-medium">Action</th>
                      <th className="py-2.5 px-4 font-medium">Target</th>
                      <th className="py-2.5 px-4 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-[#616B64] dark:text-[#98A69D] whitespace-nowrap">
                          {log.created_at}
                        </td>
                        <td className="py-2.5 px-4 font-medium">{log.admin_name}</td>
                        <td className="py-2.5 px-4 font-mono text-[#121A15] dark:text-[#F1F5F2]">{log.action}</td>
                        <td className="py-2.5 px-4 font-mono">
                          {log.target_type} #{log.target_id}
                        </td>
                        <td className="py-2.5 px-4 text-[#424B45] dark:text-[#C5D0C9]">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A] flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                Transactional Email &amp; SMS Outbox ({transactionalMessages.length})
              </h2>
              <span className="text-[11px] text-[#5C665F] dark:text-[#98A69D]">
                Official Support Footer: {ADMIN_PHONE_LOCAL} · {SUPPORT_EMAIL}
              </span>
            </div>
            {transactionalMessages.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64] dark:text-[#98A69D]">No transactional messages queued yet.</p>
            ) : (
              <div className="divide-y divide-[#ECEEE7] dark:divide-[#223028] text-xs">
                {transactionalMessages.map((msg) => (
                  <div key={msg.id} className="p-4 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                        [{msg.channel.toUpperCase()}] {msg.subject}
                      </span>
                      <span className="font-mono text-[11px] text-[#616B64] dark:text-[#98A69D]">
                        {msg.recipient} · {msg.status} · {msg.created_at}
                      </span>
                    </div>
                    <p className="text-[#424B45] dark:text-[#C5D0C9] whitespace-pre-line">{msg.body}</p>
                    <p className="text-[11px] text-[#616B64] dark:text-[#98A69D]">
                      Template: {msg.template_key} · Support: {msg.support_phone} · {msg.support_email}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* EXTERNAL GATEWAYS & PLATFORM SETTINGS */}
      {subTab === 'system' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-6 space-y-4 text-xs">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">External API, SMS &amp; Payment Gateway Status</h2>
            <p className="text-[#5C665F] dark:text-[#98A69D]">
              Credentials are read exclusively on the server via environment variables. Unconfigured automated gateways fall back transparently to verified manual desk processing ({ADMIN_PHONE_LOCAL} · {SUPPORT_EMAIL}).
            </p>
            <div className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">Gemini AI (Shopping Assistant &amp; Seller Copywriter)</span>
                <span className={gatewayStatus.geminiConfigured ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#D97706] dark:text-amber-400'}>
                  {gatewayStatus.geminiConfigured ? 'Configured (Active)' : 'Set GEMINI_API_KEY in Settings > Secrets'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">SMS OTP Seller Verification (SMS_API_KEY)</span>
                <span className={gatewayStatus.smsOtpConfigured ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#525D55] dark:text-[#A4B2A9]'}>
                  {gatewayStatus.smsOtpConfigured
                    ? 'Configured (Active)'
                    : 'Admin Manual Review Active (Set SMS_API_KEY for automated SMS codes)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">Chapa Ethiopia Gateway (Telebirr, CBE Birr, Local Cards)</span>
                <span className={gatewayStatus.chapaAutomated ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#525D55] dark:text-[#A4B2A9]'}>
                  {gatewayStatus.chapaAutomated
                    ? 'Configured (Active)'
                    : 'Inactive (Add CHAPA_SECRET_KEY in Settings > Secrets)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">Telebirr Automated Merchant API</span>
                <span className={gatewayStatus.telebirrAutomated ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#525D55] dark:text-[#A4B2A9]'}>
                  {gatewayStatus.telebirrAutomated
                    ? 'Configured (Active)'
                    : 'Manual Verification Active (Add TELEBIRR_APP_ID & TELEBIRR_APP_KEY)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">International Card Gateway &amp; Webhook (Stripe)</span>
                <span className={gatewayStatus.stripeAutomated ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#525D55] dark:text-[#A4B2A9]'}>
                  {gatewayStatus.stripeAutomated
                    ? gatewayStatus.stripeWebhookConfigured
                      ? 'Active (Checkout + Webhook Verified)'
                      : 'Checkout Active (Add STRIPE_WEBHOOK_SECRET for webhooks)'
                    : 'Inactive (Add STRIPE_SECRET_KEY in Settings > Secrets to enable cards)'}
                </span>
              </div>
              <div className="py-3 flex items-center justify-between">
                <span className="font-medium">Outbound Email Dispatch (Resend)</span>
                <span className={gatewayStatus.emailConfigured ? 'text-[#275A39] dark:text-[#6EE7B7] font-semibold' : 'text-[#525D55] dark:text-[#A4B2A9]'}>
                  {gatewayStatus.emailConfigured
                    ? 'Configured (Live Email Delivery Active)'
                    : 'Queued Mode (Add RESEND_API_KEY in Settings > Secrets)'}
                </span>
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-6 space-y-4 text-xs">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">Currency Exchange Rates &amp; Listing Fees (ETB)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[#525D55] dark:text-[#A4B2A9] mb-1">1 USD in ETB</label>
                <input
                  required
                  type="number"
                  step="any"
                  min={1}
                  value={usdRateInput}
                  onChange={(e) => setUsdRateInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
                />
              </div>
              <div>
                <label className="block text-[#525D55] dark:text-[#A4B2A9] mb-1">1 EUR in ETB</label>
                <input
                  required
                  type="number"
                  step="any"
                  min={1}
                  value={eurRateInput}
                  onChange={(e) => setEurRateInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
                />
              </div>
              <div>
                <label className="block text-[#525D55] dark:text-[#A4B2A9] mb-1">Featured Fee (ETB)</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={featuredFeeInput}
                  onChange={(e) => setFeaturedFeeInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
                />
              </div>
              <div>
                <label className="block text-[#525D55] dark:text-[#A4B2A9] mb-1">Sponsored Fee (ETB)</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={sponsoredFeeInput}
                  onChange={(e) => setSponsoredFeeInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg font-semibold">
              Save Rates &amp; Fees
            </button>
          </form>

          {seoAudit && (
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-6 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
                    Technical SEO &amp; Crawlability Audit
                  </h2>
                  <p className="text-[#5C665F] dark:text-[#98A69D]">
                    Real database indexability diagnostics for Googlebot, Bingbot, and Telegram/WhatsApp OpenGraph cards.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-mono font-bold">
                  SEO Score: {seoAudit.scorePct}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A]">
                  <span className="text-[#5C665F] dark:text-[#98A69D] block">Indexable Listings</span>
                  <strong className="font-mono text-base text-[#121A15] dark:text-white">{seoAudit.indexableProducts}</strong>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A]">
                  <span className="text-[#5C665F] dark:text-[#98A69D] block">Expired Excluded</span>
                  <strong className="font-mono text-base text-[#121A15] dark:text-white">{seoAudit.excludedExpiredProducts}</strong>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A]">
                  <span className="text-[#5C665F] dark:text-[#98A69D] block">Category Hubs</span>
                  <strong className="font-mono text-base text-[#121A15] dark:text-white">{seoAudit.indexableCategories}</strong>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A]">
                  <span className="text-[#5C665F] dark:text-[#98A69D] block">Buying Guides</span>
                  <strong className="font-mono text-base text-[#121A15] dark:text-white">{seoAudit.indexableGuides}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] flex justify-between">
                  <span>Google Search Console</span>
                  <strong className={seoAudit.googleSearchConsoleConfigured ? 'text-emerald-600' : 'text-amber-600'}>
                    {seoAudit.googleSearchConsoleConfigured ? 'Verified' : 'Set GOOGLE_SITE_VERIFICATION'}
                  </strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] flex justify-between">
                  <span>Bing Webmaster</span>
                  <strong className={seoAudit.bingWebmasterConfigured ? 'text-emerald-600' : 'text-amber-600'}>
                    {seoAudit.bingWebmasterConfigured ? 'Verified' : 'Set BING_SITE_VERIFICATION'}
                  </strong>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F7F7F4] dark:bg-[#19241E] flex justify-between">
                  <span>GA4 Measurement</span>
                  <strong className={seoAudit.ga4Configured ? 'text-emerald-600' : 'text-amber-600'}>
                    {seoAudit.ga4Configured ? 'Active' : 'Set GA_MEASUREMENT_ID'}
                  </strong>
                </div>
              </div>

              {seoAudit.issues.length > 0 && (
                <ul className="list-disc list-inside text-amber-700 dark:text-amber-300 space-y-1">
                  {seoAudit.issues.map((issue, idx) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="font-mono underline text-[#0F291E] dark:text-[#E2BC5B]">
                  Open /sitemap.xml
                </a>
                <a href="/robots.txt" target="_blank" rel="noreferrer" className="font-mono underline text-[#0F291E] dark:text-[#E2BC5B]">
                  Open /robots.txt
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI Social Traffic Generator Modal */}
      {promoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E4E6DF] dark:border-[#24322A] pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#0F291E] dark:text-[#D8FF3E]" />
                  <h2 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
                    AI Social Traffic Generator
                  </h2>
                </div>
                <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-0.5">
                  {promoTargetProduct?.title} ({promoTargetProduct?.sku})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPromoModalOpen(false)}
                className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {promoGenerating ? (
              <div className="py-12 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8]">
                Generating bilingual Telegram, Facebook SEO, and WhatsApp Status promo posts...
              </div>
            ) : promoPosts ? (
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] rounded-lg border border-[#E4E6DF] dark:border-[#24322A]">
                  <span className="font-mono truncate">URL: {promoPosts.listingUrl}</span>
                  <span className="px-2 py-0.5 rounded bg-[#E8F5E9] dark:bg-emerald-950/60 text-[#275A39] dark:text-[#6EE7B7] font-semibold uppercase text-[10px]">
                    {promoPosts.provider === 'ai' ? 'Gemini AI Generated' : 'Bilingual Local Engine'}
                  </span>
                </div>

                {/* Telegram Post */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[#121A15] dark:text-white">
                      1. Bilingual Telegram Channel Post (Amharic + English)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyPromoText('Telegram post', promoPosts.telegramPost)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EFF1EA] dark:bg-[#1E2A23] rounded font-semibold"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            `https://t.me/share/url?url=${encodeURIComponent(promoPosts.listingUrl)}&text=${encodeURIComponent(promoPosts.telegramPost)}`,
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#229ED9] text-white rounded font-semibold"
                      >
                        <Send className="w-3 h-3" /> Share to Telegram
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={7}
                    value={promoPosts.telegramPost}
                    onChange={(e) => setPromoPosts({ ...promoPosts, telegramPost: e.target.value })}
                    className="w-full p-3 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl text-[#121A15] dark:text-white leading-relaxed"
                  />
                </div>

                {/* Facebook Post */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[#121A15] dark:text-white">
                      2. Facebook Page &amp; Marketplace Post (Local SEO Keywords)
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyPromoText('Facebook post', promoPosts.facebookPost)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EFF1EA] dark:bg-[#1E2A23] rounded font-semibold"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(promoPosts.listingUrl)}&quote=${encodeURIComponent(promoPosts.facebookPost)}`,
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1877F2] text-white rounded font-semibold"
                      >
                        Share to Facebook
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={6}
                    value={promoPosts.facebookPost}
                    onChange={(e) => setPromoPosts({ ...promoPosts, facebookPost: e.target.value })}
                    className="w-full p-3 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl text-[#121A15] dark:text-white leading-relaxed"
                  />
                </div>

                {/* WhatsApp Status */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-[#121A15] dark:text-white">
                      3. WhatsApp Status Caption
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyPromoText('WhatsApp Status', promoPosts.whatsappStatus)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EFF1EA] dark:bg-[#1E2A23] rounded font-semibold"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          window.open(
                            `https://wa.me/?text=${encodeURIComponent(promoPosts.whatsappStatus)}`,
                            '_blank',
                            'noopener,noreferrer'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1FA855] text-white rounded font-semibold"
                      >
                        Share to WhatsApp
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={promoPosts.whatsappStatus}
                    onChange={(e) => setPromoPosts({ ...promoPosts, whatsappStatus: e.target.value })}
                    className="w-full p-3 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl text-[#121A15] dark:text-white"
                  />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
