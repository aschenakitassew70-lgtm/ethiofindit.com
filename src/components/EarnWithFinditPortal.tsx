import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Megaphone,
  MessageCircle,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  TrendingUp,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import {
  syncAdvertisingApplicationToCloud,
  syncAdvertisingPackageToCloud,
  syncDailyMarketingTaskToCloud,
  syncEarnReferralLinkToCloud,
  syncOutreachDraftToCloud,
  syncSellerAgreementToCloud,
} from '../services/firestoreEarn';
import type {
  CurrencyCode,
  EarnCatalogProduct,
  LanguageCode,
  MarketplaceUser,
  Product,
} from '../types/marketplace';

interface EarnWithFinditPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  products: Product[];
  onOpenAuth: () => void;
  onSelectProduct: (p: Product) => void;
  onOpenSellerPortal: () => void;
  onNotify: (msg: string) => void;
}

interface GeneratedLinkResult {
  link: {
    id: number;
    code: string;
    product_id: number;
    product_title?: string;
    price_etb?: number;
    city?: string;
    reward_etb: number;
    active_reward_etb?: number;
    promoter_share_etb?: number;
    findit_share_etb?: number;
    clicks_count: number;
    unique_clicks_count: number;
    inquiries_count: number;
    orders_count: number;
    verified_sales_count: number;
    shareUrl?: string;
    whatsapp?: string;
    facebook?: string;
    telegram?: string;
  };
  shareUrl: string;
  whatsapp: string;
  facebook: string;
  telegram: string;
}

export function EarnWalletIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <span className="inline-flex items-center justify-center rounded-md bg-emerald-600 text-white p-1 shadow-xs">
      <Wallet className={className} />
    </span>
  );
}

export function EarnWithFinditPortal({
  user,
  authToken,
  language,
  currency,
  rates,
  products,
  onOpenAuth,
  onSelectProduct,
  onOpenSellerPortal,
  onNotify,
}: EarnWithFinditPortalProps) {
  const isAm = language === 'am';
  const [subTab, setSubTab] = useState<'marketplace' | 'promoter' | 'seller' | 'advertise' | 'admin'>('marketplace');
  const [searchQ, setSearchQ] = useState('');
  const [onlyRewarded, setOnlyRewarded] = useState(false);
  const [catalog, setCatalog] = useState<EarnCatalogProduct[]>([]);
  const [catalogStats, setCatalogStats] = useState({
    activeRewardProducts: 0,
    totalPromoterLinks: 0,
    totalVerifiedSales: 0,
  });
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [generatingId, setGeneratingId] = useState<number | null>(null);
  const [generatedMap, setGeneratedMap] = useState<Record<number, GeneratedLinkResult>>({});

  // Promoter dashboard state
  const [promoterData, setPromoterData] = useState<{
    summary: {
      totalClicks: number;
      totalInquiries: number;
      pendingEtb: number;
      confirmedEtb: number;
      reservedOrPaidPayoutsEtb: number;
      availableToWithdrawEtb: number;
    };
    links: Array<GeneratedLinkResult['link'] & { shareUrl: string; whatsapp: string; facebook: string; telegram: string }>;
    inquiries: Array<{
      id: number;
      inquiry_uid: string;
      code: string;
      product_title: string;
      buyer_name: string;
      buyer_contact_masked: string;
      channel: string;
      fraud_flag: boolean;
      created_at: string;
    }>;
    commissions: Array<{
      id: number;
      commission_uid: string;
      order_number: string;
      product_title: string;
      agreed_reward_etb: number;
      promoter_share_etb: number;
      findit_share_etb: number;
      status: string;
      fraud_flagged: number;
      created_at: string;
    }>;
    payouts: Array<{
      id: number;
      payout_uid: string;
      amount_etb: number;
      method: string;
      account_number: string;
      status: string;
      payout_reference?: string;
      created_at: string;
    }>;
  } | null>(null);
  const [loadingPromoter, setLoadingPromoter] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState<'telebirr' | 'cbe'>('telebirr');
  const [withdrawAccount, setWithdrawAccount] = useState('');
  const [withdrawName, setWithdrawName] = useState('');
  const [withdrawing, setWithdrawing] = useState(false);

  // Seller reward setup, agreement & tracking link state
  const [sellerProductId, setSellerProductId] = useState<number>(0);
  const [sellerRewardEtb, setSellerRewardEtb] = useState('500');
  const [sellerFundedEtb, setSellerFundedEtb] = useState('2500');
  const [sellerFundingRef, setSellerFundingRef] = useState('');
  const [sellerAcceptedTerms, setSellerAcceptedTerms] = useState(false);
  const [savingReward, setSavingReward] = useState(false);
  const [sellerOrders, setSellerOrders] = useState<Array<Record<string, unknown>>>([]);
  const [sellerAgreements, setSellerAgreements] = useState<Array<Record<string, unknown>>>([]);
  const [sellerTrackProductId, setSellerTrackProductId] = useState<number>(0);
  const [sellerTrackLink, setSellerTrackLink] = useState<GeneratedLinkResult | null>(null);
  const [creatingSellerTrack, setCreatingSellerTrack] = useState(false);

  // Business Advertising Packages & Applications state
  const [adPackages, setAdPackages] = useState<Array<Record<string, unknown>>>([]);
  const [adApplications, setAdApplications] = useState<Array<Record<string, unknown>>>([]);
  const [loadingAds, setLoadingAds] = useState(false);
  const [adForm, setAdForm] = useState({
    companyName: '',
    contactName: '',
    contactEmail: '',
    phone: '',
    website: '',
    packageSlug: 'growth',
    country: 'Ethiopia',
    budgetNote: '',
    campaignGoal: '',
  });
  const [submittingAd, setSubmittingAd] = useState(false);
  const [editingPkgSlug, setEditingPkgSlug] = useState<string | null>(null);
  const [pkgDraft, setPkgDraft] = useState<{
    name: string;
    price_etb: string;
    price_usd: string;
    duration_days: string;
    inventory_slots: string;
    placement_scope: string;
    active: boolean;
  } | null>(null);

  // Admin dashboard, daily tasks & outreach queue state
  const [adminDash, setAdminDash] = useState<{
    kpis: Record<string, number>;
    revenueBySource?: Array<{ source: string; total_etb: number; entries: number }>;
    commissions: Array<Record<string, unknown>>;
    payoutRequests: Array<Record<string, unknown>>;
    agreements?: Array<Record<string, unknown>>;
    fraudEvents: Array<Record<string, unknown>>;
  } | null>(null);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [payoutRefMap, setPayoutRefMap] = useState<Record<number, string>>({});
  const [dailyTasks, setDailyTasks] = useState<Array<Record<string, unknown>>>([]);
  const [generatingTasks, setGeneratingTasks] = useState(false);
  const [outreachQueue, setOutreachQueue] = useState<Array<Record<string, unknown>>>([]);
  const [outreachEditMap, setOutreachEditMap] = useState<Record<number, { subject: string; body: string; contact: string }>>({});
  const [newOutreach, setNewOutreach] = useState({
    targetType: 'seller' as 'seller' | 'business_advertiser' | 'promoter',
    targetName: '',
    targetContact: '',
    channel: 'whatsapp' as 'whatsapp' | 'email' | 'telegram',
    customNote: '',
  });
  const [draftingOutreach, setDraftingOutreach] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const qs = new URLSearchParams();
      if (onlyRewarded) qs.set('rewarded', '1');
      if (searchQ.trim()) qs.set('q', searchQ.trim());
      const res = await fetch(`/api/earn-with-findit/catalog?${qs.toString()}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.products)) {
        setCatalog(data.products);
        if (data.stats) setCatalogStats(data.stats);
      }
    } catch {
      // keep empty
    } finally {
      setLoadingCatalog(false);
    }
  }, [onlyRewarded, searchQ]);

  const loadPromoterDashboard = useCallback(async () => {
    if (!authToken) return;
    setLoadingPromoter(true);
    try {
      const res = await fetch('/api/earn-with-findit/my-dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.summary) {
        setPromoterData(data);
      }
    } finally {
      setLoadingPromoter(false);
    }
  }, [authToken]);

  const loadSellerOrders = useCallback(async () => {
    if (!authToken || (user?.role !== 'seller' && user?.role !== 'admin')) return;
    try {
      const [ordersRes, agrRes] = await Promise.all([
        fetch('/api/earn-with-findit/seller/orders', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/earn-with-findit/seller/agreements', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      const ordersData = await ordersRes.json();
      if (ordersRes.ok && Array.isArray(ordersData.commissions)) {
        setSellerOrders(ordersData.commissions);
      }
      const agrData = await agrRes.json();
      if (agrRes.ok && Array.isArray(agrData.agreements)) {
        setSellerAgreements(agrData.agreements);
      }
    } catch {
      // ignore
    }
  }, [authToken, user?.role]);

  const loadAdvertisingData = useCallback(async () => {
    setLoadingAds(true);
    try {
      const res = await fetch('/api/earn-with-findit/advertising/packages');
      const data = await res.json();
      if (res.ok && Array.isArray(data.packages)) {
        setAdPackages(data.packages);
        if (data.packages.length > 0 && !data.packages.some((p: Record<string, unknown>) => p.slug === adForm.packageSlug)) {
          setAdForm((f) => ({ ...f, packageSlug: String(data.packages[0].slug || 'growth') }));
        }
      }
      if (authToken && user?.role === 'admin') {
        const adminAdRes = await fetch('/api/earn-with-findit/admin/advertising', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const adminAdData = await adminAdRes.json();
        if (adminAdRes.ok) {
          if (Array.isArray(adminAdData.packages)) setAdPackages(adminAdData.packages);
          if (Array.isArray(adminAdData.applications)) setAdApplications(adminAdData.applications);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingAds(false);
    }
  }, [authToken, user?.role, adForm.packageSlug]);

  const loadAdminDashboard = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoadingAdmin(true);
    try {
      const [dashRes, tasksRes, outreachRes] = await Promise.all([
        fetch('/api/earn-with-findit/admin/dashboard', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/earn-with-findit/admin/daily-tasks', { headers: { Authorization: `Bearer ${authToken}` } }),
        fetch('/api/earn-with-findit/admin/outreach-queue', { headers: { Authorization: `Bearer ${authToken}` } }),
      ]);
      const data = await dashRes.json();
      if (dashRes.ok && data.kpis) {
        setAdminDash(data);
      }
      const tasksData = await tasksRes.json();
      if (tasksRes.ok && Array.isArray(tasksData.tasks)) {
        setDailyTasks(tasksData.tasks);
      }
      const outreachData = await outreachRes.json();
      if (outreachRes.ok && Array.isArray(outreachData.drafts)) {
        setOutreachQueue(outreachData.drafts);
      }
    } finally {
      setLoadingAdmin(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (subTab === 'promoter') loadPromoterDashboard();
    if (subTab === 'seller') loadSellerOrders();
    if (subTab === 'advertise') loadAdvertisingData();
    if (subTab === 'admin') loadAdminDashboard();
  }, [subTab, loadPromoterDashboard, loadSellerOrders, loadAdvertisingData, loadAdminDashboard]);

  const sellerOwnedProducts = products.filter(
    (p) => user?.role === 'admin' || (p.seller_id && user?.id && Number(p.seller_id) === Number(user.id))
  );

  useEffect(() => {
    if (!sellerProductId && sellerOwnedProducts.length > 0) {
      setSellerProductId(sellerOwnedProducts[0].id);
    }
    if (!sellerTrackProductId && sellerOwnedProducts.length > 0) {
      setSellerTrackProductId(sellerOwnedProducts[0].id);
    }
  }, [sellerOwnedProducts, sellerProductId, sellerTrackProductId]);

  async function handleGenerateLink(item: EarnCatalogProduct) {
    if (!authToken) {
      onNotify(isAm ? 'የማስተዋወቂያ ሊንክ ለመፍጠር መጀመሪያ ይግቡ።' : 'Sign in free to generate your unique referral link.');
      onOpenAuth();
      return;
    }
    setGeneratingId(item.id);
    try {
      const res = await fetch('/api/earn-with-findit/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ productId: item.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not generate referral link.');
        return;
      }
      setGeneratedMap((prev) => ({ ...prev, [item.id]: data }));
      syncEarnReferralLinkToCloud({
        code: data.link.code,
        productId: item.id,
        productTitle: item.title,
        rewardEtb: item.referral_reward_etb,
      });
      onNotify(`Unique referral link ${data.link.code} ready to share!`);
      loadPromoterDashboard();
    } finally {
      setGeneratingId(null);
    }
  }

  async function handleCopyUrl(url: string, label = 'Referral link') {
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`${label} copied to clipboard!`);
    } catch {
      onNotify('Copy failed — long-press or highlight the URL.');
    }
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setWithdrawing(true);
    try {
      const res = await fetch('/api/earn-with-findit/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          amountEtb: Number(withdrawAmount),
          method: withdrawMethod,
          accountNumber: withdrawAccount.trim(),
          accountName: withdrawName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Withdrawal request failed.');
        return;
      }
      onNotify(`Withdrawal ${data.payout.payout_uid} submitted for Admin Telebirr/CBE processing.`);
      setWithdrawAmount('');
      loadPromoterDashboard();
    } finally {
      setWithdrawing(false);
    }
  }

  async function handleSetSellerReward(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !sellerProductId) return;
    if (!sellerAcceptedTerms) {
      onNotify('Please accept the Seller 80/20 Commission Agreement before activating.');
      return;
    }
    setSavingReward(true);
    try {
      const res = await fetch('/api/earn-with-findit/seller/set-reward', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          productId: sellerProductId,
          rewardEtb: Number(sellerRewardEtb),
          fundedEtb: Number(sellerFundedEtb),
          fundingRef: sellerFundingRef.trim(),
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Unable to set referral reward.');
        return;
      }
      if (data.agreement) {
        const chosenProd = sellerOwnedProducts.find((p) => p.id === sellerProductId);
        syncSellerAgreementToCloud({
          agreementUid: String(data.agreement.agreement_uid),
          sellerName: String(data.agreement.seller_name || user?.name || 'Verified Seller'),
          productId: sellerProductId,
          productTitle: chosenProd?.title || `Product #${sellerProductId}`,
          agreedRewardEtb: Number(sellerRewardEtb),
          fundingPoolEtb: Number(sellerFundedEtb),
          fundingReference: sellerFundingRef.trim(),
          adminVerified: Boolean(data.agreement.admin_verified),
          status: 'active',
        });
      }
      onNotify(
        `Commission Agreement signed & reward active! Promoters earn ${data.promoter_share_etb.toLocaleString()} ETB (80%) per verified sale.`
      );
      setSellerFundingRef('');
      loadCatalog();
      loadSellerOrders();
    } finally {
      setSavingReward(false);
    }
  }

  async function handleGenerateSellerTrackingLink() {
    if (!authToken || !sellerTrackProductId) return;
    setCreatingSellerTrack(true);
    try {
      const res = await fetch('/api/earn-with-findit/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ productId: sellerTrackProductId, mode: 'seller' }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Unable to generate seller tracking link.');
        return;
      }
      setSellerTrackLink(data);
      const chosenProd = sellerOwnedProducts.find((p) => p.id === sellerTrackProductId);
      syncEarnReferralLinkToCloud({
        code: data.link.code,
        productId: sellerTrackProductId,
        productTitle: chosenProd?.title || `Product #${sellerTrackProductId}`,
        rewardEtb: 0,
        linkRole: 'seller',
      });
      onNotify(`Seller tracking link ${data.link.code} ready to share!`);
    } finally {
      setCreatingSellerTrack(false);
    }
  }

  async function handleSubmitAdvertisingApplication(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingAd(true);
    try {
      const res = await fetch('/api/earn-with-findit/advertising/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adForm),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Advertising application failed.');
        return;
      }
      syncAdvertisingApplicationToCloud({
        applicationId: `ADV-${data.applicationId || Date.now()}`,
        companyName: adForm.companyName,
        contactName: adForm.contactName,
        contactEmail: adForm.contactEmail,
        phone: adForm.phone,
        packageSlug: adForm.packageSlug,
        country: adForm.country,
        campaignGoal: adForm.campaignGoal,
        budgetNote: adForm.budgetNote,
      });
      onNotify('Business advertising application submitted! Zero automatic charges until Admin invoice confirmation.');
      setAdForm((f) => ({
        ...f,
        companyName: '',
        contactName: '',
        contactEmail: '',
        phone: '',
        website: '',
        budgetNote: '',
        campaignGoal: '',
      }));
      loadAdvertisingData();
    } finally {
      setSubmittingAd(false);
    }
  }

  async function handleSavePackageEdit(slug: string) {
    if (!authToken || !pkgDraft) return;
    const res = await fetch(`/api/earn-with-findit/admin/advertising/packages/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        name: pkgDraft.name,
        price_etb: Number(pkgDraft.price_etb),
        price_usd: Number(pkgDraft.price_usd),
        duration_days: Number(pkgDraft.duration_days),
        inventory_slots: Number(pkgDraft.inventory_slots),
        placement_scope: pkgDraft.placement_scope,
        active: pkgDraft.active,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Unable to update promotional package.');
      return;
    }
    syncAdvertisingPackageToCloud({
      slug,
      name: pkgDraft.name,
      priceEtb: Number(pkgDraft.price_etb),
      priceUsd: Number(pkgDraft.price_usd),
      durationDays: Number(pkgDraft.duration_days),
      inventorySlots: Number(pkgDraft.inventory_slots),
      placementScope: pkgDraft.placement_scope,
      active: pkgDraft.active,
    });
    onNotify(`Promotional package "${pkgDraft.name}" updated!`);
    setEditingPkgSlug(null);
    setPkgDraft(null);
    loadAdvertisingData();
  }

  async function handleVerifyAgreement(id: number, status: 'active' | 'paused') {
    if (!authToken) return;
    const res = await fetch(`/api/earn-with-findit/admin/agreements/${id}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ verify: true, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Agreement update failed.');
      return;
    }
    onNotify(`Seller commission agreement #${id} updated (${status}).`);
    loadAdminDashboard();
  }

  async function handleGenerateDailyTasks() {
    if (!authToken) return;
    setGeneratingTasks(true);
    try {
      const res = await fetch('/api/earn-with-findit/admin/daily-tasks/generate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Unable to generate daily marketing tasks.');
        return;
      }
      setDailyTasks(data.tasks || []);
      for (const t of (data.tasks || []).slice(0, 12)) {
        syncDailyMarketingTaskToCloud({
          taskUid: String(t.task_uid),
          taskDate: String(t.task_date),
          taskType: String(t.task_type) as 'promote_product' | 'seller_outreach' | 'verify_listing' | 'advertising_followup',
          targetType: String(t.target_type) as 'product' | 'seller' | 'sponsor_inquiry',
          targetId: Number(t.target_id || 0),
          title: String(t.title),
          reason: String(t.reason),
          priority: Number(t.priority || 1),
          status: String(t.status) as 'pending' | 'in_progress' | 'completed' | 'skipped',
        });
      }
      onNotify(`Daily marketing list ready (${data.newlyAdded || 0} new tasks added).`);
    } finally {
      setGeneratingTasks(false);
    }
  }

  async function handleUpdateDailyTaskStatus(id: number, status: 'pending' | 'in_progress' | 'completed' | 'skipped') {
    if (!authToken) return;
    const res = await fetch(`/api/earn-with-findit/admin/daily-tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Task status update failed.');
      return;
    }
    setDailyTasks((prev) => prev.map((t) => (Number(t.id) === id ? data.task : t)));
    if (data.task) {
      syncDailyMarketingTaskToCloud({
        taskUid: String(data.task.task_uid),
        taskDate: String(data.task.task_date),
        taskType: String(data.task.task_type) as 'promote_product' | 'seller_outreach' | 'verify_listing' | 'advertising_followup',
        targetType: String(data.task.target_type) as 'product' | 'seller' | 'sponsor_inquiry',
        targetId: Number(data.task.target_id || 0),
        title: String(data.task.title),
        reason: String(data.task.reason),
        priority: Number(data.task.priority || 1),
        status,
      });
    }
  }

  async function handleDraftOutreach(payload: {
    taskId?: number | null;
    targetType: 'seller' | 'business_advertiser' | 'promoter';
    targetId?: number | null;
    targetName: string;
    targetContact?: string;
    channel: 'whatsapp' | 'email' | 'telegram';
    customNote?: string;
  }) {
    if (!authToken) return;
    setDraftingOutreach(true);
    try {
      const res = await fetch('/api/earn-with-findit/admin/outreach-queue/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Unable to prepare outreach draft.');
        return;
      }
      if (data.draft) {
        setOutreachQueue((prev) => [data.draft, ...prev]);
        syncOutreachDraftToCloud({
          draftUid: String(data.draft.draft_uid),
          targetType: payload.targetType,
          targetName: payload.targetName,
          channel: payload.channel,
          subject: String(data.draft.subject),
          messageBody: String(data.draft.message_body),
          status: 'pending_admin_approval',
        });
      }
      onNotify('Outreach draft prepared! Admin review & explicit approval required before sending.');
    } finally {
      setDraftingOutreach(false);
    }
  }

  async function handleApproveOutreach(id: number, decision: 'approve' | 'reject') {
    if (!authToken) return;
    const edited = outreachEditMap[id];
    const res = await fetch(`/api/earn-with-findit/admin/outreach-queue/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({
        decision,
        ...(edited ? { subject: edited.subject, messageBody: edited.body, targetContact: edited.contact } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Outreach approval update failed.');
      return;
    }
    if (data.draft) {
      setOutreachQueue((prev) => prev.map((d) => (Number(d.id) === id ? data.draft : d)));
      syncOutreachDraftToCloud({
        draftUid: String(data.draft.draft_uid),
        targetType: String(data.draft.target_type) as 'seller' | 'business_advertiser' | 'promoter',
        targetName: String(data.draft.target_name),
        channel: String(data.draft.channel) as 'whatsapp' | 'email' | 'telegram',
        subject: String(data.draft.subject),
        messageBody: String(data.draft.message_body),
        status: String(data.draft.status) as 'pending_admin_approval' | 'approved_ready' | 'sent_logged' | 'rejected',
      });
    }
    onNotify(decision === 'approve' ? 'Outreach approved & unlocked to send!' : 'Outreach draft rejected.');
  }

  async function handleMarkOutreachSent(id: number) {
    if (!authToken) return;
    const res = await fetch(`/api/earn-with-findit/admin/outreach-queue/${id}/mark-sent`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Sending blocked — Administrator approval required first.');
      return;
    }
    if (data.draft) {
      setOutreachQueue((prev) => prev.map((d) => (Number(d.id) === id ? data.draft : d)));
      syncOutreachDraftToCloud({
        draftUid: String(data.draft.draft_uid),
        targetType: String(data.draft.target_type) as 'seller' | 'business_advertiser' | 'promoter',
        targetName: String(data.draft.target_name),
        channel: String(data.draft.channel) as 'whatsapp' | 'email' | 'telegram',
        subject: String(data.draft.subject),
        messageBody: String(data.draft.message_body),
        status: 'sent_logged',
      });
    }
    onNotify('Outreach approved & logged! Channel launch link ready.');
  }

  async function handleSellerConfirmSale(id: number) {
    if (!authToken) return;
    const res = await fetch(`/api/earn-with-findit/seller/confirm-sale/${id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Unable to confirm delivery.');
      return;
    }
    onNotify('Delivery confirmed! Queued for Admin 80/20 commission approval.');
    loadSellerOrders();
  }

  async function handleAdminCommissionDecision(id: number, decision: 'approve' | 'reject', overrideFraud = false) {
    if (!authToken) return;
    const res = await fetch(`/api/earn-with-findit/admin/commissions/${id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ decision, overrideFraud }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Commission decision failed.');
      return;
    }
    onNotify(
      decision === 'approve'
        ? `Verified! Promoter +${data.promoterShareEtb} ETB (80%) · FINDIT +${data.finditShareEtb} ETB (20%).`
        : 'Commission rejected.'
    );
    loadAdminDashboard();
    loadCatalog();
  }

  async function handleAdminPayoutDecision(id: number, decision: 'paid' | 'rejected') {
    if (!authToken) return;
    const ref = payoutRefMap[id] || '';
    const res = await fetch(`/api/earn-with-findit/admin/payouts/${id}/decide`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ decision, payoutReference: ref }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Payout update failed.');
      return;
    }
    onNotify(decision === 'paid' ? 'Payout marked Paid & promoter notified.' : 'Payout request rejected.');
    loadAdminDashboard();
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 pb-28">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#06291A] via-[#0B3D26] to-[#081F15] text-[#FAF8F3] p-6 sm:p-8 border border-emerald-500/35 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-mono font-bold">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span>{isAm ? 'ከFINDIT ጋር ያትርፉ · Share & Earn Engine' : 'EARN WITH FINDIT · 80 / 20 Share & Earn Engine'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {isAm
                ? 'የተረጋገጡ እቃዎችን ያጋሩ — በእያንዳንዱ የተረጋገጠ ሽያጭ 80% ኮሚሽን ያግኙ'
                : 'Share Real Products. Earn 80% of Seller Referral Rewards.'}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
              {isAm
                ? 'ያለምንም የቅድሚያ ክፍያ ይጀምሩ። ሻጮች በETB የሽያጭ ሽልማት ይመድባሉ፤ እቃው በትክክል ተደርሶ ሲረጋገጥ 80% ለአስተዋዋቂው እና 20% ለFINDIT ETHIO ገቢ ይሆናል።'
                : 'Zero upfront fee for promoters. Verified sellers fund agreed ETB referral rewards. Once delivery is verified and approved by Admin, 80% goes to the promoter and 20% to FINDIT ETHIO.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-3 text-center">
              <p className="text-[10px] font-mono uppercase text-emerald-200">Active Offers</p>
              <p className="text-xl sm:text-2xl font-mono font-bold text-white mt-0.5">{catalogStats.activeRewardProducts}</p>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-3 text-center">
              <p className="text-[10px] font-mono uppercase text-emerald-200">Promoter Links</p>
              <p className="text-xl sm:text-2xl font-mono font-bold text-white mt-0.5">{catalogStats.totalPromoterLinks}</p>
            </div>
            <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/35 px-3.5 py-3 text-center">
              <p className="text-[10px] font-mono uppercase text-emerald-200">Verified Sales</p>
              <p className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 mt-0.5">{catalogStats.totalVerifiedSales}</p>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-white/15">
          {[
            { id: 'marketplace', label: isAm ? '1. የማስተዋወቂያ ገበያ' : 'Referral Marketplace', icon: Share2 },
            { id: 'promoter', label: isAm ? '2. የእኔ ገቢ ዳሽቦርድ' : 'My Earning Dashboard', icon: Wallet },
            { id: 'seller', label: isAm ? '3. የሻጭ ሽልማት እና ስምምነት' : 'Seller Agreements & Links', icon: Store },
            { id: 'advertise', label: isAm ? '4. የንግድ ማስታወቂያ' : 'Advertise Business', icon: Megaphone },
            ...(user?.role === 'admin'
              ? [{ id: 'admin', label: isAm ? '5. የአድሚን ገቢ እና የእድገት ማዕከል' : 'Admin Revenue & Growth', icon: Banknote }]
              : []),
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all min-h-[42px] cursor-pointer ${
                  subTab === tab.id
                    ? 'bg-emerald-500 text-[#041D11] shadow-lg'
                    : 'bg-white/10 text-emerald-100 hover:bg-white/20'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: REFERRAL MARKETPLACE */}
      {subTab === 'marketplace' && (
        <section className="space-y-5">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B736E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder={isAm ? 'ምርቶችን በስም ወይም በከተማ ይፈልጉ...' : 'Search inventory by product title or Ethiopian city...'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
            <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={onlyRewarded}
                onChange={(e) => setOnlyRewarded(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-600"
              />
              <span>{isAm ? 'ሽልማት የተመደበላቸው ብቻ' : 'Active ETB Reward Only'}</span>
            </label>
          </div>

          {loadingCatalog ? (
            <div className="py-16 text-center text-sm text-[#5A635D] flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Loading marketplace inventory...</span>
            </div>
          ) : catalog.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-10 text-center text-sm text-[#5A635D]">
              No matching products found. Uncheck &ldquo;Active ETB Reward Only&rdquo; or clear search.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {catalog.map((item) => {
                const safeImg = getSafeImageUrl(item.image_url);
                const gen = generatedMap[item.id];
                const fullProduct = products.find((p) => p.id === item.id);
                return (
                  <article
                    key={item.id}
                    className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div>
                      <div
                        onClick={() => fullProduct && onSelectProduct(fullProduct)}
                        className="relative aspect-[16/10] bg-[#EFEAE0] dark:bg-[#19231E] overflow-hidden cursor-pointer"
                      >
                        {safeImg ? (
                          <img src={safeImg} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center">
                            <Wallet className="w-8 h-8 text-emerald-600 mb-1.5" />
                            <span className="text-xs font-medium text-[#5A635D] dark:text-[#A9B4AD]">
                              {item.image_url ? item.title : 'Seller Photos Pending Verification'}
                            </span>
                          </div>
                        )}
                        {item.referral_enabled && item.referral_reward_etb > 0 ? (
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-mono font-bold shadow">
                            Earn +{item.promoter_share_etb.toLocaleString()} ETB (80%)
                          </span>
                        ) : (
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#0F291E]/85 text-[#E2BC5B] text-[10px] font-mono font-semibold">
                            Awaiting Seller Reward Funding
                          </span>
                        )}
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                          <span className="truncate font-semibold">{item.seller_name}</span>
                          {item.seller_verified ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                              <BadgeCheck className="w-3.5 h-3.5" /> Verified
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-300 font-medium shrink-0">Pending Verification</span>
                          )}
                        </div>

                        <h3
                          onClick={() => fullProduct && onSelectProduct(fullProduct)}
                          className="font-display text-base font-bold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2 cursor-pointer hover:underline"
                        >
                          {isAm && item.title_am ? item.title_am : item.title}
                        </h3>

                        <div className="flex items-baseline justify-between pt-1">
                          <span className="font-mono text-lg font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                            {formatMoney(item.price_etb, currency, rates)}
                          </span>
                          <span className="text-xs text-[#6B736E] dark:text-[#98A69D]">{item.city}</span>
                        </div>

                        {item.referral_enabled && item.referral_reward_etb > 0 && (
                          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/50 text-[11px] space-y-0.5">
                            <div className="flex justify-between font-semibold text-emerald-900 dark:text-emerald-200">
                              <span>Agreed Commission:</span>
                              <span className="font-mono">{item.referral_reward_etb.toLocaleString()} ETB</span>
                            </div>
                            <div className="flex justify-between text-emerald-800/85 dark:text-emerald-300/85">
                              <span>Your 80% Share:</span>
                              <span className="font-mono font-bold">{item.promoter_share_etb.toLocaleString()} ETB</span>
                            </div>
                            <div className="flex justify-between text-[#5A635D] dark:text-[#98A69D]">
                              <span>Funded Escrow Pool:</span>
                              <span className="font-mono">{item.referral_funded_etb.toLocaleString()} ETB</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4 space-y-2">
                      {/* Direct WhatsApp, Facebook, Telegram & Copy Share for EVERY Eligible Product */}
                      <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold">
                        <a
                          href={gen?.whatsapp || item.whatsapp_share_url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#1FA855] text-white"
                          title="Share on WhatsApp"
                        >
                          <MessageCircle className="w-3 h-3" /> WA
                        </a>
                        <a
                          href={gen?.facebook || item.facebook_share_url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#1877F2] text-white"
                          title="Share on Facebook"
                        >
                          <ExternalLink className="w-3 h-3" /> FB
                        </a>
                        <a
                          href={gen?.telegram || item.telegram_share_url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-[#229ED9] text-white"
                          title="Share on Telegram"
                        >
                          <Send className="w-3 h-3" /> TG
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(gen?.shareUrl || item.direct_share_url || `${window.location.origin}/product/${item.id}`, 'Product share link')}
                          className="inline-flex items-center justify-center gap-1 py-2 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#E2BC5B]"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>

                      {(gen || item.user_referral_code) ? (
                        <div className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-emerald-500/40 flex items-center justify-between text-[11px] font-mono">
                          <span className="font-bold text-emerald-700 dark:text-emerald-400">
                            Active Code: {gen?.link.code || item.user_referral_code}
                          </span>
                          <span className="text-[#5A635D]">Tracked Links Ready</span>
                        </div>
                      ) : item.referral_enabled && item.referral_reward_etb > 0 ? (
                        <button
                          type="button"
                          disabled={generatingId === item.id}
                          onClick={() => handleGenerateLink(item)}
                          className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {generatingId === item.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                          <span>{isAm ? 'የራሴን ልዩ ሊንክ ፍጠር' : 'Generate Unique 80% Referral Link'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubTab('seller')}
                          className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#FAF8F3] dark:hover:bg-[#19231E]"
                        >
                          Seller: Sign Agreement &amp; Assign ETB Reward
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: PROMOTER MY EARNING DASHBOARD */}
      {subTab === 'promoter' && (
        <section className="space-y-6">
          {!authToken ? (
            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-8 text-center space-y-3">
              <Wallet className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="font-display text-xl font-bold">Sign in to view your Promoter Earning Dashboard</h2>
              <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] max-w-md mx-auto">
                Free registration. Track every click, inquiry, pending referral order, and withdraw confirmed ETB commissions to Telebirr or CBE.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                Sign In / Register Free
              </button>
            </div>
          ) : loadingPromoter ? (
            <div className="py-12 text-center text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Loading your earnings...</span>
            </div>
          ) : promoterData ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: 'Total Clicks', val: promoterData.summary.totalClicks.toLocaleString() },
                  { label: 'Customer Inquiries', val: promoterData.summary.totalInquiries.toLocaleString() },
                  { label: 'Pending (Unverified)', val: `${promoterData.summary.pendingEtb.toLocaleString()} ETB` },
                  { label: 'Confirmed Earned (80%)', val: `${promoterData.summary.confirmedEtb.toLocaleString()} ETB` },
                  {
                    label: 'Withdrawable Balance',
                    val: `${promoterData.summary.availableToWithdrawEtb.toLocaleString()} ETB`,
                    highlight: true,
                  },
                ].map((k) => (
                  <div
                    key={k.label}
                    className={`p-4 rounded-2xl border ${
                      k.highlight
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400/50'
                        : 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C]'
                    }`}
                  >
                    <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">{k.label}</p>
                    <p className="font-mono text-lg font-extrabold mt-1 text-[#0F291E] dark:text-[#FAF8F3]">{k.val}</p>
                  </div>
                ))}
              </div>

              {/* Links Table */}
              <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-lg font-bold">My Referral Links ({promoterData.links.length})</h2>
                {promoterData.links.length === 0 ? (
                  <p className="text-xs text-[#5A635D]">No referral links yet. Open the Referral Marketplace tab to generate a link.</p>
                ) : (
                  <div className="space-y-3">
                    {promoterData.links.map((l) => (
                      <div
                        key={l.id}
                        className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-600 text-white">{l.code}</span>
                            <span className="font-semibold text-sm">{l.product_title}</span>
                          </div>
                          <p className="text-xs text-[#5A635D] dark:text-[#98A69D] font-mono">
                            Clicks: {l.clicks_count} ({l.unique_clicks_count} unique) · Inquiries: {l.inquiries_count} · Orders: {l.orders_count} · Verified Sales: {l.verified_sales_count} · Your 80%: {(l.promoter_share_etb || 0).toLocaleString()} ETB
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-xs font-semibold shrink-0">
                          <a href={l.whatsapp} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#1FA855] text-white">WhatsApp</a>
                          <a href={l.facebook} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#1877F2] text-white">Facebook</a>
                          <a href={l.telegram} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#229ED9] text-white">Telegram</a>
                          <button type="button" onClick={() => handleCopyUrl(l.shareUrl)} className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C]">
                            Copy URL
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Telebirr / CBE Withdrawal Form */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <form
                  onSubmit={handleWithdrawSubmit}
                  className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3"
                >
                  <h3 className="font-display text-base font-bold flex items-center gap-2">
                    <Banknote className="w-4 h-4 text-emerald-600" />
                    <span>Request Telebirr / CBE Withdrawal</span>
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                    Only Admin-approved verified sales are withdrawable (minimum 50 ETB).
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <select
                      value={withdrawMethod}
                      onChange={(e) => setWithdrawMethod(e.target.value as 'telebirr' | 'cbe')}
                      className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                    >
                      <option value="telebirr">Telebirr Wallet</option>
                      <option value="cbe">CBE Bank Account</option>
                    </select>
                    <input
                      type="number"
                      min={50}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(e.target.value)}
                      placeholder="Amount (ETB, min 50)"
                      required
                      className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    value={withdrawAccount}
                    onChange={(e) => setWithdrawAccount(e.target.value)}
                    placeholder={withdrawMethod === 'telebirr' ? 'Telebirr Phone (e.g. 09...)' : 'CBE Account Number (1000...)'}
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                  <input
                    type="text"
                    value={withdrawName}
                    onChange={(e) => setWithdrawName(e.target.value)}
                    placeholder="Registered Account Holder Full Name"
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={withdrawing || promoterData.summary.availableToWithdrawEtb < 50}
                    className="w-full min-h-[42px] rounded-xl bg-emerald-600 text-white text-xs font-bold disabled:opacity-45 cursor-pointer"
                  >
                    {withdrawing ? 'Submitting...' : 'Submit Withdrawal Request'}
                  </button>
                </form>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold">Commission &amp; Payout Ledger</h3>
                  {promoterData.commissions.length === 0 && promoterData.payouts.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No referral sales or payouts recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                      {promoterData.commissions.map((c) => (
                        <div key={c.id} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] flex justify-between items-center">
                          <div>
                            <p className="font-semibold">{c.product_title}</p>
                            <p className="font-mono text-[11px] text-[#5A635D]">Order {c.order_number} · {c.status}</p>
                          </div>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            +{c.promoter_share_etb.toLocaleString()} ETB
                          </span>
                        </div>
                      ))}
                      {promoterData.payouts.map((p) => (
                        <div key={p.id} className="p-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] flex justify-between items-center">
                          <div>
                            <p className="font-semibold uppercase">{p.method} · {p.account_number}</p>
                            <p className="font-mono text-[11px] text-[#5A635D]">{p.payout_uid} · {p.status}{p.payout_reference ? ` · Ref: ${p.payout_reference}` : ''}</p>
                          </div>
                          <span className="font-mono font-bold">{p.amount_etb.toLocaleString()} ETB</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </section>
      )}

      {/* TAB 3: SELLER REWARD SETUP & SALE CONFIRMATION */}
      {subTab === 'seller' && (
        <section className="space-y-6">
          {!user || (user.role !== 'seller' && user.role !== 'admin') ? (
            <div className="rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] p-8 text-center space-y-3">
              <Store className="w-10 h-10 text-emerald-600 mx-auto" />
              <h2 className="font-display text-xl font-bold">Verified Sellers Fund Referral Rewards</h2>
              <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] max-w-md mx-auto">
                Seller registration is free. Complete seller verification to assign and fund ETB referral rewards so promoters share your inventory.
              </p>
              <button
                type="button"
                onClick={user ? onOpenSellerPortal : onOpenAuth}
                className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0B110E] text-xs font-bold cursor-pointer"
              >
                {user ? 'Open Seller Verification Portal' : 'Sign In as Seller'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSetSellerReward}
                className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold">Assign &amp; Fund Product Referral Reward</h2>
                {user.role !== 'admin' && !user.seller_verified && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 text-xs text-amber-900 dark:text-amber-200">
                    Your seller account must be verified before activating referral rewards.
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Select Approved Listing</label>
                  <select
                    value={sellerProductId}
                    onChange={(e) => setSellerProductId(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  >
                    {sellerOwnedProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({Math.round(p.price_etb).toLocaleString()} ETB)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Agreed Reward / Sale (ETB)</label>
                    <input
                      type="number"
                      min={50}
                      value={sellerRewardEtb}
                      onChange={(e) => setSellerRewardEtb(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Funded Escrow Pool (ETB)</label>
                    <input
                      type="number"
                      min={50}
                      value={sellerFundedEtb}
                      onChange={(e) => setSellerFundedEtb(e.target.value)}
                      required
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-[11px] font-mono">
                  Split Preview: Promoter 80% = {Math.round(Number(sellerRewardEtb || 0) * 0.8).toLocaleString()} ETB · FINDIT ETHIO 20% ={' '}
                  {Math.max(0, Math.round(Number(sellerRewardEtb || 0)) - Math.round(Number(sellerRewardEtb || 0) * 0.8)).toLocaleString()} ETB
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Telebirr / CBE Commission Funding Reference</label>
                  <input
                    type="text"
                    value={sellerFundingRef}
                    onChange={(e) => setSellerFundingRef(e.target.value)}
                    placeholder="Enter Telebirr 0900094852 or CBE receipt ref"
                    required
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sellerAcceptedTerms}
                    onChange={(e) => setSellerAcceptedTerms(e.target.checked)}
                    required
                    className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    I accept the <strong>FINDIT ETHIO Seller Commission Agreement (v1.0)</strong>: 80% goes to verified promoters, 20% to FINDIT ETHIO only upon confirmed completed delivery.
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={savingReward || !sellerProductId || !sellerAcceptedTerms}
                  className="w-full min-h-[42px] rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingReward ? 'Activating...' : 'Sign Agreement & Activate Funded Reward'}
                </button>
              </form>

              <div className="space-y-5">
                {/* Seller Product Tracking Link Generator (SLR-XXXXXX) */}
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold">Seller Product Tracking Link (SLR)</h2>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD]">
                    Track clicks and customer inquiries across your own WhatsApp, Facebook, and Telegram campaigns (self-links track attribution only without payout claims).
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={sellerTrackProductId}
                      onChange={(e) => setSellerTrackProductId(Number(e.target.value))}
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    >
                      {sellerOwnedProducts.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={creatingSellerTrack || !sellerTrackProductId}
                      onClick={handleGenerateSellerTrackingLink}
                      className="px-4 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0B110E] text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {creatingSellerTrack ? 'Generating...' : 'Create Seller SLR Link'}
                    </button>
                  </div>
                  {sellerTrackLink && (
                    <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-emerald-500/40 space-y-2 text-xs">
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">{sellerTrackLink.link.code}</span>
                        <button type="button" onClick={() => handleCopyUrl(sellerTrackLink.shareUrl, 'Seller link')} className="underline font-semibold">Copy Link</button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 font-semibold">
                        <a href={sellerTrackLink.whatsapp} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#1FA855] text-white">WhatsApp</a>
                        <a href={sellerTrackLink.facebook} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#1877F2] text-white">Facebook</a>
                        <a href={sellerTrackLink.telegram} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-[#229ED9] text-white">Telegram</a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Signed Seller Commission Agreements */}
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold">Signed Commission Agreements ({sellerAgreements.length})</h2>
                  {sellerAgreements.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No signed commission agreements yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
                      {sellerAgreements.map((agr) => (
                        <div key={String(agr.id)} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex justify-between gap-2">
                          <div>
                            <p className="font-mono font-bold text-[11px]">{String(agr.agreement_uid)} · {String(agr.product_title || 'General')}</p>
                            <p className="text-[#5A635D]">Reward: {Number(agr.agreed_reward_etb).toLocaleString()} ETB (80/20) · Pool: {Number(agr.funding_pool_etb).toLocaleString()} ETB · Ref: {String(agr.funding_reference)}</p>
                          </div>
                          <span className={`font-mono text-[11px] font-bold shrink-0 ${agr.admin_verified ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {agr.admin_verified ? 'VERIFIED' : 'PENDING ADMIN'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold">Referred Orders Awaiting Seller Delivery Confirmation</h2>
                  {sellerOrders.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No referred orders recorded for your listings yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto">
                      {sellerOrders.map((c) => (
                        <div
                          key={String(c.id)}
                          className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold">{String(c.product_title)}</p>
                            <p className="font-mono text-[11px] text-[#5A635D]">
                              {String(c.order_number)} · Promoter: {String(c.promoter_name)} · Reward: {Number(c.agreed_reward_etb).toLocaleString()} ETB
                            </p>
                            <p className="text-[11px] text-emerald-700 dark:text-emerald-400">Status: {String(c.status)}</p>
                          </div>
                          {c.status === 'pending_seller_confirmation' && !c.fraud_flagged && (
                            <button
                              type="button"
                              onClick={() => handleSellerConfirmSale(Number(c.id))}
                              className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold shrink-0 cursor-pointer"
                            >
                              Confirm Delivery
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: BUSINESS ADVERTISING APPLICATION & EDITABLE PACKAGES */}
      {subTab === 'advertise' && (
        <section className="space-y-6">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-emerald-600" />
                  <span>Business Advertising &amp; Sponsorship Packages</span>
                </h2>
                <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] mt-1">
                  Transparent promotional tiers across FINDIT ETHIO. No automatic billing or paid ad activation without Admin invoice approval.
                </p>
              </div>
              {loadingAds && <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {adPackages.map((pkg) => {
                const slug = String(pkg.slug);
                const isEditing = editingPkgSlug === slug && pkgDraft;
                const selected = adForm.packageSlug === slug;
                return (
                  <div
                    key={slug}
                    className={`rounded-2xl p-4 border space-y-3 transition-all ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20'
                        : 'border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1310]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2 text-xs">
                        <input
                          type="text"
                          value={pkgDraft.name}
                          onChange={(e) => setPkgDraft({ ...pkgDraft, name: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-bold"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={pkgDraft.price_etb}
                            onChange={(e) => setPkgDraft({ ...pkgDraft, price_etb: e.target.value })}
                            placeholder="ETB"
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4]"
                          />
                          <input
                            type="number"
                            value={pkgDraft.price_usd}
                            onChange={(e) => setPkgDraft({ ...pkgDraft, price_usd: e.target.value })}
                            placeholder="USD"
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="number"
                            value={pkgDraft.duration_days}
                            onChange={(e) => setPkgDraft({ ...pkgDraft, duration_days: e.target.value })}
                            placeholder="Days"
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4]"
                          />
                          <input
                            type="number"
                            value={pkgDraft.inventory_slots}
                            onChange={(e) => setPkgDraft({ ...pkgDraft, inventory_slots: e.target.value })}
                            placeholder="Slots"
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4]"
                          />
                        </div>
                        <input
                          type="text"
                          value={pkgDraft.placement_scope}
                          onChange={(e) => setPkgDraft({ ...pkgDraft, placement_scope: e.target.value })}
                          placeholder="Placement scope"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4]"
                        />
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleSavePackageEdit(slug)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold">Save</button>
                          <button type="button" onClick={() => { setEditingPkgSlug(null); setPkgDraft(null); }} className="px-3 py-1.5 rounded-lg border border-[#DDD5C4]">Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-bold">{String(pkg.name)}</h3>
                            <p className="font-mono text-[11px] text-[#5A635D]">
                              {Number(pkg.duration_days)} days · {Number(pkg.inventory_slots)} slots
                            </p>
                          </div>
                          {user?.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPkgSlug(slug);
                                setPkgDraft({
                                  name: String(pkg.name || ''),
                                  price_etb: String(pkg.price_etb || 0),
                                  price_usd: String(pkg.price_usd || 0),
                                  duration_days: String(pkg.duration_days || 30),
                                  inventory_slots: String(pkg.inventory_slots || 5),
                                  placement_scope: String(pkg.placement_scope || ''),
                                  active: Boolean(pkg.active ?? true),
                                });
                              }}
                              className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 underline"
                            >
                              Edit Package
                            </button>
                          )}
                        </div>
                        <p className="font-mono text-xl font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                          {Number(pkg.price_etb || 0).toLocaleString()} ETB <span className="text-xs font-normal text-[#5A635D]">(${Number(pkg.price_usd || 0).toLocaleString()})</span>
                        </p>
                        <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD]">{String(pkg.placement_scope || 'Marketplace Showcase')}</p>
                        <button
                          type="button"
                          onClick={() => setAdForm((f) => ({ ...f, packageSlug: slug }))}
                          className={`w-full py-2 rounded-xl text-xs font-bold cursor-pointer ${
                            selected ? 'bg-emerald-600 text-white' : 'border border-[#DDD5C4] dark:border-[#24342C]'
                          }`}
                        >
                          {selected ? 'Selected Package' : 'Select This Package'}
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSubmitAdvertisingApplication} className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-[#E3DDD0] dark:border-[#24342C]">
              <input
                type="text"
                required
                value={adForm.companyName}
                onChange={(e) => setAdForm({ ...adForm, companyName: e.target.value })}
                placeholder="Business / Brand Name *"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <input
                type="text"
                required
                value={adForm.contactName}
                onChange={(e) => setAdForm({ ...adForm, contactName: e.target.value })}
                placeholder="Contact Person Name *"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <input
                type="email"
                required
                value={adForm.contactEmail}
                onChange={(e) => setAdForm({ ...adForm, contactEmail: e.target.value })}
                placeholder="Business Email *"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <input
                type="text"
                value={adForm.phone}
                onChange={(e) => setAdForm({ ...adForm, phone: e.target.value })}
                placeholder="Phone / WhatsApp (+251...)"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <input
                type="text"
                value={adForm.country}
                onChange={(e) => setAdForm({ ...adForm, country: e.target.value })}
                placeholder="Country / City (e.g. Addis Ababa, Ethiopia)"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <input
                type="text"
                value={adForm.budgetNote}
                onChange={(e) => setAdForm({ ...adForm, budgetNote: e.target.value })}
                placeholder="Preferred Start Date or Campaign Budget Note"
                className="px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <textarea
                rows={2}
                value={adForm.campaignGoal}
                onChange={(e) => setAdForm({ ...adForm, campaignGoal: e.target.value })}
                placeholder="Describe products/services you want to promote across FINDIT ETHIO..."
                className="md:col-span-2 px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
              />
              <button
                type="submit"
                disabled={submittingAd}
                className="md:col-span-2 min-h-[42px] rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {submittingAd ? 'Submitting Application...' : 'Submit Business Advertising Application'}
              </button>
            </form>

            {user?.role === 'admin' && adApplications.length > 0 && (
              <div className="pt-4 border-t border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                <h3 className="font-display text-base font-bold">Submitted Advertiser Applications ({adApplications.length})</h3>
                <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                  {adApplications.map((app) => (
                    <div key={String(app.id)} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold">{String(app.company_name)} · <span className="font-mono uppercase text-emerald-700">{String(app.package_slug)}</span></p>
                        <p className="text-[#5A635D]">{String(app.contact_name)} · {String(app.contact_email)} {app.phone ? `· ${String(app.phone)}` : ''}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleDraftOutreach({
                            targetType: 'business_advertiser',
                            targetId: Number(app.id),
                            targetName: String(app.company_name),
                            targetContact: String(app.phone || app.contact_email || ''),
                            channel: app.phone ? 'whatsapp' : 'email',
                            customNote: `Package: ${String(app.package_slug)}`,
                          });
                          setSubTab('admin');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0F291E] text-white font-semibold shrink-0 cursor-pointer"
                      >
                        Prepare Outreach Draft
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 5: ADMIN MONEY & REVENUE GROWTH ENGINE */}
      {subTab === 'admin' && user?.role === 'admin' && (
        <section className="space-y-6">
          {loadingAdmin || !adminDash ? (
            <div className="py-12 text-center text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Loading Admin Revenue Growth Engine...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {[
                  { label: 'Actual Total Revenue', val: `${Math.round(adminDash.kpis.actualTotalRevenueEtb || 0).toLocaleString()} ETB`, emerald: true },
                  { label: 'Pending Commissions', val: `${Math.round(adminDash.kpis.pendingCommissionsEtb || 0).toLocaleString()} ETB` },
                  { label: 'Paid Commissions', val: `${Math.round(adminDash.kpis.paidCommissionsEtb || adminDash.kpis.telebirrCbePaidOutEtb || 0).toLocaleString()} ETB` },
                  { label: 'Promoter 80% Payable', val: `${Math.round(adminDash.kpis.promoterCommissionsPayableEtb || 0).toLocaleString()} ETB` },
                  { label: 'FINDIT 20% Share Earned', val: `${Math.round(adminDash.kpis.finditCommissionEarnedEtb || 0).toLocaleString()} ETB`, emerald: true },
                  { label: 'Total Clicks', val: `${adminDash.kpis.totalReferralClicks || 0} (${adminDash.kpis.uniqueReferralClicks || 0} uniq)` },
                  { label: 'Click → Inquiry Rate', val: `${adminDash.kpis.clickToInquiryRatePct || 0}%` },
                  { label: 'Click → Sale Conv.', val: `${adminDash.kpis.clickToSaleConversionRatePct || 0}%` },
                  { label: 'Inquiry → Sale Conv.', val: `${adminDash.kpis.inquiryToSaleConversionRatePct || 0}%` },
                  { label: 'Fraud / Self-Ref Alerts', val: String(adminDash.kpis.fraudAlertsCount || 0), warn: (adminDash.kpis.fraudAlertsCount || 0) > 0 },
                ].map((m) => (
                  <div
                    key={m.label}
                    className={`p-4 rounded-2xl border ${
                      m.emerald
                        ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-400/50'
                        : m.warn
                          ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-400/50'
                          : 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C]'
                    }`}
                  >
                    <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">{m.label}</p>
                    <p className="font-mono text-base sm:text-lg font-extrabold mt-1">{m.val}</p>
                  </div>
                ))}
              </div>

              {/* Daily Marketing Task List & Outreach Approval Queue */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-emerald-600" />
                      <span>Daily Marketing Task List ({dailyTasks.length})</span>
                    </h2>
                    <button
                      type="button"
                      disabled={generatingTasks}
                      onClick={handleGenerateDailyTasks}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {generatingTasks ? 'Scanning...' : "Generate Today's Tasks"}
                    </button>
                  </div>
                  {dailyTasks.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">Click &ldquo;Generate Today&apos;s Tasks&rdquo; to scan live products needing promotion and sellers needing outreach.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto text-xs">
                      {dailyTasks.map((t) => (
                        <div key={String(t.id)} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">{String(t.task_type)}</span>
                              <p className="font-bold mt-1">{String(t.title)}</p>
                              <p className="text-[#5A635D] dark:text-[#98A69D] mt-0.5">{String(t.reason)}</p>
                            </div>
                            <select
                              value={String(t.status)}
                              onChange={(e) => handleUpdateDailyTaskStatus(Number(t.id), e.target.value as 'pending' | 'in_progress' | 'completed' | 'skipped')}
                              className="px-2 py-1 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[11px] font-semibold"
                            >
                              <option value="pending">Pending</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                              <option value="skipped">Skipped</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              handleDraftOutreach({
                                taskId: Number(t.id),
                                targetType: String(t.target_type) === 'sponsor_inquiry' ? 'business_advertiser' : 'seller',
                                targetId: Number(t.target_id || 0),
                                targetName: String(t.title),
                                channel: 'whatsapp',
                                customNote: String(t.reason),
                              })
                            }
                            className="px-2.5 py-1 rounded-lg border border-emerald-600/50 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] cursor-pointer"
                          >
                            Prepare Outreach Draft
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold">Outreach Message Approval Queue ({outreachQueue.length})</h2>
                  <p className="text-[11px] text-[#5A635D]">
                    Sending is strictly locked until Administrator explicitly approves each prepared outreach message.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <input
                      type="text"
                      value={newOutreach.targetName}
                      onChange={(e) => setNewOutreach({ ...newOutreach, targetName: e.target.value })}
                      placeholder="Seller or Business Name"
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                    />
                    <input
                      type="text"
                      value={newOutreach.targetContact}
                      onChange={(e) => setNewOutreach({ ...newOutreach, targetContact: e.target.value })}
                      placeholder="Phone / Email"
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                    />
                    <select
                      value={newOutreach.targetType}
                      onChange={(e) => setNewOutreach({ ...newOutreach, targetType: e.target.value as 'seller' | 'business_advertiser' | 'promoter' })}
                      className="px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                    >
                      <option value="seller">Seller Verification / Commission</option>
                      <option value="business_advertiser">Business Advertiser</option>
                      <option value="promoter">Promoter Recruitment</option>
                    </select>
                    <button
                      type="button"
                      disabled={draftingOutreach || newOutreach.targetName.trim().length < 2}
                      onClick={() => {
                        handleDraftOutreach(newOutreach);
                        setNewOutreach({ ...newOutreach, targetName: '', targetContact: '', customNote: '' });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#0F291E] text-white font-bold cursor-pointer disabled:opacity-45"
                    >
                      {draftingOutreach ? 'Drafting...' : 'Create Outreach Draft'}
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-64 overflow-y-auto text-xs">
                    {outreachQueue.map((d) => {
                      const id = Number(d.id);
                      const edit = outreachEditMap[id] || {
                        subject: String(d.subject || ''),
                        body: String(d.message_body || ''),
                        contact: String(d.target_contact || ''),
                      };
                      const status = String(d.status);
                      return (
                        <div key={id} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                          <div className="flex justify-between font-mono text-[11px]">
                            <span className="font-bold">{String(d.target_name)} ({String(d.channel)})</span>
                            <span className={status === 'approved_ready' || status === 'sent_logged' ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
                              {status}
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={edit.body}
                            onChange={(e) => setOutreachEditMap((m) => ({ ...m, [id]: { ...edit, body: e.target.value } }))}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[11px]"
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {status === 'pending_admin_approval' && (
                              <>
                                <button type="button" onClick={() => handleApproveOutreach(id, 'approve')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                                  Approve &amp; Unlock Send
                                </button>
                                <button type="button" onClick={() => handleApproveOutreach(id, 'reject')} className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer">
                                  Reject
                                </button>
                              </>
                            )}
                            {status === 'approved_ready' && (
                              <button type="button" onClick={() => handleMarkOutreachSent(id)} className="px-2.5 py-1 rounded-lg bg-[#1FA855] text-white font-bold cursor-pointer">
                                Mark Sent &amp; Log
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Seller Commission Agreements Admin Review */}
              {adminDash.agreements && adminDash.agreements.length > 0 && (
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-lg font-bold">Seller Commission Agreements ({adminDash.agreements.length})</h2>
                  <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                    {adminDash.agreements.map((agr) => (
                      <div key={String(agr.id)} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-bold">{String(agr.agreement_uid)} · {String(agr.seller_name)} · {String(agr.product_title || 'General')}</p>
                          <p className="text-[#5A635D]">Reward: {Number(agr.agreed_reward_etb).toLocaleString()} ETB (80/20) · Pool: {Number(agr.funding_pool_etb).toLocaleString()} ETB · Ref: {String(agr.funding_reference)}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <button type="button" onClick={() => handleVerifyAgreement(Number(agr.id), 'active')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                            {agr.admin_verified ? 'Verified Active' : 'Verify & Activate'}
                          </button>
                          <button type="button" onClick={() => handleVerifyAgreement(Number(agr.id), 'paused')} className="px-2.5 py-1 rounded-lg border border-[#DDD5C4] font-semibold cursor-pointer">
                            Pause
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Commissions Manual Verification */}
              <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Manual Commission Verification (80% Promoter / 20% FINDIT)</span>
                </h2>
                {adminDash.commissions.length === 0 ? (
                  <p className="text-xs text-[#5A635D]">No referred orders pending verification.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E3DDD0] dark:border-[#24342C] text-[#5A635D]">
                          <th className="py-2 pr-3">Order / Code</th>
                          <th className="py-2 pr-3">Product &amp; Promoter</th>
                          <th className="py-2 pr-3">80% / 20% Split</th>
                          <th className="py-2 pr-3">Status</th>
                          <th className="py-2 text-right">Admin Approval</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                        {adminDash.commissions.map((c) => {
                          const finalized = ['approved_earned', 'rejected'].includes(String(c.status));
                          return (
                            <tr key={String(c.id)}>
                              <td className="py-2.5 pr-3 font-mono">
                                <div className="font-bold">{String(c.order_number)}</div>
                                <div className="text-[11px] text-[#5A635D]">{String(c.code)}</div>
                              </td>
                              <td className="py-2.5 pr-3">
                                <div className="font-semibold">{String(c.product_title)}</div>
                                <div className="text-[11px] text-[#5A635D]">Promoter: {String(c.promoter_name)} · Seller Confirmed: {c.seller_confirmed ? 'Yes' : 'No'}</div>
                              </td>
                              <td className="py-2.5 pr-3 font-mono">
                                {Number(c.promoter_share_etb).toLocaleString()} / {Number(c.findit_share_etb).toLocaleString()} ETB
                              </td>
                              <td className="py-2.5 pr-3">
                                <span className="font-mono text-[11px] uppercase">{String(c.status)}</span>
                                {Boolean(c.fraud_flagged) && (
                                  <div className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                                    ⚠ {String(c.fraud_reason)}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                                {!finalized && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleAdminCommissionDecision(Number(c.id), 'approve', Boolean(c.fraud_flagged))}
                                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                                      {c.fraud_flagged ? 'Override & Approve' : 'Approve 80/20'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleAdminCommissionDecision(Number(c.id), 'reject')}
                                      className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                    >
                                      <XCircle className="w-3.5 h-3.5 inline mr-1" /> Reject
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Telebirr / CBE Payout Requests & Fraud Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold">Telebirr / CBE Payout Requests</h3>
                  {adminDash.payoutRequests.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No payout requests submitted yet.</p>
                  ) : (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {adminDash.payoutRequests.map((pr) => (
                        <div key={String(pr.id)} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] text-xs space-y-2">
                          <div className="flex justify-between">
                            <span className="font-bold">{String(pr.promoter_name)} · {Number(pr.amount_etb).toLocaleString()} ETB</span>
                            <span className="font-mono uppercase">{String(pr.status)}</span>
                          </div>
                          <p className="font-mono text-[11px] text-[#5A635D]">
                            {String(pr.method).toUpperCase()}: {String(pr.account_number)} ({String(pr.account_name)})
                          </p>
                          {pr.status === 'pending_admin_approval' && (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={payoutRefMap[Number(pr.id)] || ''}
                                onChange={(e) => setPayoutRefMap((m) => ({ ...m, [Number(pr.id)]: e.target.value }))}
                                placeholder="Telebirr / CBE transfer receipt #"
                                className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleAdminPayoutDecision(Number(pr.id), 'paid')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                              >
                                Mark Paid
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAdminPayoutDecision(Number(pr.id), 'rejected')}
                                className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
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

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span>Referral Fraud Alerts ({adminDash.fraudEvents.length})</span>
                  </h3>
                  {adminDash.fraudEvents.length === 0 ? (
                    <p className="text-xs text-[#5A635D] flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                      <span>Zero suspicious click bursts or self-referral conflicts detected.</span>
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                      {adminDash.fraudEvents.map((fe, idx) => (
                        <div key={`${String(fe.alert_type)}-${String(fe.id)}-${idx}`} className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60">
                          <div className="font-mono text-[11px] font-bold uppercase text-amber-900 dark:text-amber-200">
                            {String(fe.alert_type)} · {String(fe.code || fe.ref_uid || '')}
                          </div>
                          <p className="text-amber-900/90 dark:text-amber-100/90 mt-0.5">{String(fe.reason)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
