import {
  BarChart3,
  Bell,
  CheckCircle2,
  Edit3,
  ImagePlus,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, formatMoney, getSafeImageUrl, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type {
  Category,
  CommissionRecord,
  CurrencyCode,
  EscrowHold,
  LeadBillingAccount,
  LeadCreditPurchase,
  ListingPromotion,
  MarketplaceUser,
  PayoutRequest,
  Product,
  ProductInquiry,
  ReferralCommissionRecord,
  ReferralLinkRecord,
  SellerLeadSummary,
  SellerNotification,
  SellerOrder,
  SellerProfile,
  SellerWallet,
  SubscriptionTier,
  WalletTransaction,
  WholesaleRfq,
} from '../types/marketplace';
import type { PolicyTab } from './PolicyModal';
import { SellerOnboardingPage } from './SellerOnboardingPage';

interface SellerDashboardMetrics {
  totalListings: number;
  activeProducts: number;
  pendingApprovals: number;
  availableInventory: number;
  incomingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  earnedGrossEtb: number;
  earnedNetEtb: number;
  pendingEarningsEtb: number;
  totalCommissionEtb: number;
}

interface SellerPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  smsOtpConfigured: boolean;
  onAuthSuccess: (token: string, user: MarketplaceUser) => void;
  onOpenAuth: () => void;
  onOpenChat: () => void;
  onUserUpdated: (u: MarketplaceUser) => void;
  onCatalogChanged: () => void;
  onOpenPolicy: (tab: PolicyTab) => void;
  onNotify: (msg: string) => void;
}

export function SellerPortal({
  user,
  authToken,
  categories,
  currency,
  rates,
  smsOtpConfigured,
  onAuthSuccess,
  onOpenAuth,
  onOpenChat,
  onUserUpdated,
  onCatalogChanged,
  onOpenPolicy,
  onNotify,
}: SellerPortalProps) {
  const [subTab, setSubTab] = useState<
    'overview' | 'products' | 'promotions' | 'wallet' | 'analytics' | 'orders' | 'inquiries' | 'commissions'
  >('overview');
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [sellerOrders, setSellerOrders] = useState<SellerOrder[]>([]);
  const [commissions, setCommissions] = useState<CommissionRecord[]>([]);
  const [inquiries, setInquiries] = useState<ProductInquiry[]>([]);
  const [notifications, setNotifications] = useState<SellerNotification[]>([]);
  const [myRfqs, setMyRfqs] = useState<WholesaleRfq[]>([]);
  const [wallet, setWallet] = useState<SellerWallet | null>(null);
  const [escrowHolds, setEscrowHolds] = useState<EscrowHold[]>([]);
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [promotions, setPromotions] = useState<ListingPromotion[]>([]);
  const [leads, setLeads] = useState<SellerLeadSummary[]>([]);
  const [leadBilling, setLeadBilling] = useState<LeadBillingAccount | null>(null);
  const [leadPurchases, setLeadPurchases] = useState<LeadCreditPurchase[]>([]);
  const [referralLinks, setReferralLinks] = useState<ReferralLinkRecord[]>([]);
  const [referralCommissions, setReferralCommissions] = useState<ReferralCommissionRecord[]>([]);
  const [paymentRecords, setPaymentRecords] = useState<
    Array<{
      kind: string;
      receipt_number: string;
      reference: string;
      description: string;
      amount_etb: number;
      status: string;
      payment_evidence?: string;
      created_at: string;
    }>
  >([]);
  const [listingQuota, setListingQuota] = useState<{
    tier: string;
    limit: number | null;
    used: number;
    remaining: number;
    canBulkUpload: boolean;
  }>({ tier: 'free', limit: 5, used: 0, remaining: 5, canBulkUpload: false });
  const [analytics, setAnalytics] = useState<{
    totalViews: number;
    totalCallClicks: number;
    totalEmailClicks: number;
    totalChatThreads: number;
    totalOffers: number;
    totalLeads: number;
    conversionRate: number;
  }>({
    totalViews: 0,
    totalCallClicks: 0,
    totalEmailClicks: 0,
    totalChatThreads: 0,
    totalOffers: 0,
    totalLeads: 0,
    conversionRate: 0,
  });
  const [metrics, setMetrics] = useState<SellerDashboardMetrics>({
    totalListings: 0,
    activeProducts: 0,
    pendingApprovals: 0,
    availableInventory: 0,
    incomingOrders: 0,
    completedOrders: 0,
    cancelledOrders: 0,
    earnedGrossEtb: 0,
    earnedNetEtb: 0,
    pendingEarningsEtb: 0,
    totalCommissionEtb: 0,
  });

  // Phone verification code input (if SMS_API_KEY configured)
  const [otpCode, setOtpCode] = useState('');

  // New Product Form
  const [title, setTitle] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'electronics-gadgets');
  const [listingType, setListingType] = useState<'retail' | 'classified'>('retail');
  const [negotiable, setNegotiable] = useState(true);
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>('ETB');
  const [priceAmount, setPriceAmount] = useState('');
  const [wholesalePriceEtb, setWholesalePriceEtb] = useState('');
  const [moq, setMoq] = useState('1');
  const [stock, setStock] = useState('10');
  const [condition, setCondition] = useState<'Brand New' | 'Like New' | 'Refurbished' | 'Used - Good'>('Brand New');
  const [city, setCity] = useState(user?.city || 'Addis Ababa');
  const [originType, setOriginType] = useState<'local' | 'global'>('local');
  const [deliveryOptions, setDeliveryOptions] = useState('Addis Ababa Same-Day Courier & Regional Bus Cargo');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [pendingPhotoUrl, setPendingPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>([
    { label: 'Warranty', value: '12 Months Store Warranty' },
  ]);
  const [specLabel, setSpecLabel] = useState('');
  const [specValue, setSpecValue] = useState('');
  const [tag, setTag] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [isDigital, setIsDigital] = useState(false);
  const [digitalNote, setDigitalNote] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSponsored, setIsSponsored] = useState(false);
  const [promotionRef, setPromotionRef] = useState('');
  const [agreedCommissionPct, setAgreedCommissionPct] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [translatingAm, setTranslatingAm] = useState(false);

  // Bulk Upload (Pro / Business)
  const [bulkText, setBulkText] = useState('');
  const [bulkUploading, setBulkUploading] = useState(false);

  // Wallet Payout & Promotions
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'telebirr' | 'cbe_birr' | 'bank'>('telebirr');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [boostProductId, setBoostProductId] = useState<string>('');
  const [boostType, setBoostType] = useState<'top_category' | 'highlight' | 'verified_badge' | 'paid_business_profile'>('top_category');
  const [boostDays, setBoostDays] = useState('14');
  const [boostRef, setBoostRef] = useState('');
  const [boostEvidence, setBoostEvidence] = useState('');
  const [boostFromWallet, setBoostFromWallet] = useState(false);

  // Pay-Per-Lead & Referral Link states
  const [leadPackCount, setLeadPackCount] = useState<'10' | '25' | '60'>('10');
  const [leadPackRef, setLeadPackRef] = useState('');
  const [leadPackEvidence, setLeadPackEvidence] = useState('');
  const [leadPackWallet, setLeadPackWallet] = useState(false);
  const [refProductId, setRefProductId] = useState<string>('');
  const [refLabel, setRefLabel] = useState('');
  const [refRatePct, setRefRatePct] = useState('3');

  // Edit Product state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTitleAm, setEditTitleAm] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editModel, setEditModel] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editMoq, setEditMoq] = useState('1');
  const [editDelivery, setEditDelivery] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDescAm, setEditDescAm] = useState('');
  const [editCommissionPct, setEditCommissionPct] = useState('');

  // Inquiry & RFQ & Tracking states
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});
  const [rfqQuotes, setRfqQuotes] = useState<Record<number, { price: string; notes: string }>>({});
  const [trackingNotes, setTrackingNotes] = useState<Record<number, string>>({});
  const [billingRef, setBillingRef] = useState('');
  const [billingEvidence, setBillingEvidence] = useState('');

  useEffect(() => {
    if (user?.city) setCity(user.city);
  }, [user?.city]);

  const loadDashboard = useCallback(async () => {
    if (!authToken || !user || (user.role !== 'seller' && user.role !== 'admin')) return;
    const res = await fetch('/api/sellers/dashboard', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const d = await res.json();
      setProfile(d.profile || null);
      setMyProducts(d.products || []);
      if ((d.products || []).length > 0 && !boostProductId) {
        setBoostProductId(String(d.products[0].id));
      }
      setSellerOrders(d.sellerOrders || []);
      setCommissions(d.commissions || []);
      setInquiries(d.inquiries || []);
      setNotifications(d.notifications || []);
      setMyRfqs(d.rfqs || []);
      setWallet(d.wallet || null);
      setEscrowHolds(d.escrowHolds || []);
      setWalletTransactions(d.walletTransactions || []);
      setPayoutRequests(d.payoutRequests || []);
      setPromotions(d.promotions || []);
      setLeads(d.leads || []);
      setLeadBilling(d.leadBilling || null);
      setLeadPurchases(d.leadPurchases || []);
      setReferralLinks(d.referralLinks || []);
      setReferralCommissions(d.referralCommissions || []);
      setPaymentRecords(d.paymentRecords || []);
      if (d.listingQuota) setListingQuota(d.listingQuota);
      if (d.analytics) setAnalytics(d.analytics);
      if (d.metrics) setMetrics(d.metrics);
    }
  }, [authToken, user, boostProductId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
    return (
      <SellerOnboardingPage
        categories={categories}
        smsOtpConfigured={smsOtpConfigured}
        onAuthSuccess={onAuthSuccess}
        onOpenAuth={onOpenAuth}
        onOpenPolicy={onOpenPolicy}
        onNotify={onNotify}
      />
    );
  }

  const isSellerApproved = user.role === 'admin' || profile?.application_status === 'approved';
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  async function handleVerifyPhoneOtp(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/sellers/verify-phone', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ code: otpCode }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Phone verification failed.');
      return;
    }
    if (data.user) onUserUpdated(data.user);
    setOtpCode('');
    onNotify('Phone verified!');
    loadDashboard();
  }

  async function handleMarkNotificationsRead() {
    await fetch('/api/notifications/read', {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    loadDashboard();
  }

  async function handleUploadImageFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      for (const file of files.slice(0, 5)) {
        if (file.size > 2.4 * 1024 * 1024) {
          onNotify(`${file.name} exceeds 2.4MB limit.`);
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('File read error'));
          reader.readAsDataURL(file);
        });
        const res = await fetch('/api/uploads/image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        const d = await res.json();
        if (res.ok && d.url) {
          setImageUrls((prev) => [...prev, d.url]);
        } else {
          onNotify(d.error || `Failed uploading ${file.name}`);
        }
      }
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  }

  function handleAddImageUrl() {
    const clean = getSafeImageUrl(pendingPhotoUrl);
    if (!clean) {
      onNotify('Enter a valid https:// product photo URL.');
      return;
    }
    if (!imageUrls.includes(clean)) {
      setImageUrls((prev) => [...prev, clean]);
    }
    setPendingPhotoUrl('');
  }

  function handleAddSpec() {
    if (!specLabel.trim() || !specValue.trim()) return;
    setSpecs((prev) => [...prev, { label: specLabel.trim(), value: specValue.trim() }]);
    setSpecLabel('');
    setSpecValue('');
  }

  async function handleAiWrite() {
    if (!title.trim()) {
      onNotify('Enter a draft product title first.');
      return;
    }
    setAiGenerating(true);
    try {
      const res = await fetch('/api/ai/seller-assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ title, notes: description }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'AI listing assistant failed.');
        return;
      }
      setTitle(data.improvedTitle);
      setDescription(data.description);
      setCategorySlug(data.suggestedCategorySlug);
      if (!priceAmount) {
        setPriceCurrency('ETB');
        setPriceAmount(String(data.suggestedPriceEtb));
      }
      setTag(data.suggestedTag);
      onNotify('AI listing copy and category applied.');
    } finally {
      setAiGenerating(false);
    }
  }

  async function handleTranslateAmharic() {
    if (!title.trim() && !description.trim()) {
      onNotify('Enter an English title or description first.');
      return;
    }
    setTranslatingAm(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          title,
          description,
          targetLang: 'am',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Amharic translation failed.');
        return;
      }
      if (data.translatedTitle) setTitleAm(data.translatedTitle);
      if (data.translatedDescription) setDescriptionAm(data.translatedDescription);
      onNotify('Amharic title & description translated.');
    } finally {
      setTranslatingAm(false);
    }
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    const numericPrice = Number(priceAmount);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      onNotify('Enter an upfront price greater than 0 (no "Call for Price" listings allowed).');
      return;
    }
    if (user?.role !== 'admin' && (isFeatured || isSponsored) && promotionRef.trim().length < 6) {
      onNotify('Enter a valid Telebirr / CBE Birr payment reference (min 6 chars) for Featured or Sponsored placement.');
      return;
    }
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title,
        title_am: titleAm,
        brand,
        model,
        category_slug: categorySlug,
        price_currency: priceCurrency,
        price_etb: Number(priceAmount),
        wholesale_price_etb: wholesalePriceEtb ? Number(wholesalePriceEtb) : null,
        moq: Number(moq) || 1,
        stock: Number(stock) || 0,
        condition,
        city,
        origin_type: originType,
        delivery_options: deliveryOptions,
        images: imageUrls,
        image_url: imageUrls[0] || '',
        specs,
        tag,
        description,
        description_am: descriptionAm,
        is_digital: isDigital,
        digital_delivery_note: digitalNote,
        is_featured: isFeatured,
        is_sponsored: isSponsored,
        promotion_reference: promotionRef.trim(),
        agreed_commission_rate: agreedCommissionPct.trim() ? Number(agreedCommissionPct) : null,
        listing_type: listingType,
        negotiable,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Failed to upload product.');
      return;
    }
    setTitle('');
    setTitleAm('');
    setBrand('');
    setModel('');
    setDescription('');
    setDescriptionAm('');
    setPriceAmount('');
    setWholesalePriceEtb('');
    setPromotionRef('');
    setAgreedCommissionPct('');
    setIsFeatured(false);
    setIsSponsored(false);
    setImageUrls([]);
    setSpecs([{ label: 'Warranty', value: '12 Months Store Warranty' }]);
    onNotify(
      data.approvalStatus === 'approved'
        ? 'Listing published live on marketplace.'
        : 'Listing submitted to Admin approval queue. It will go live once approved.'
    );
    loadDashboard();
    onCatalogChanged();
  }

  async function handleSaveEditProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!editingProductId) return;
    if (!Number.isFinite(Number(editPrice)) || Number(editPrice) <= 0) {
      onNotify('Upfront price must be greater than 0 ETB.');
      return;
    }
    const res = await fetch(`/api/products/${editingProductId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: editTitle,
        title_am: editTitleAm,
        brand: editBrand,
        model: editModel,
        price_etb: Number(editPrice),
        stock: Number(editStock),
        moq: Number(editMoq) || 1,
        delivery_options: editDelivery,
        description: editDesc,
        description_am: editDescAm,
        agreed_commission_rate: editCommissionPct.trim() ? Number(editCommissionPct) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not update listing.');
      return;
    }
    setEditingProductId(null);
    onNotify('Listing updated.');
    loadDashboard();
    onCatalogChanged();
  }

  async function handleDeleteProduct(id: number) {
    const res = await fetch(`/api/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      onNotify('Listing deleted.');
      loadDashboard();
      onCatalogChanged();
    }
  }

  async function handleRenewProduct(id: number) {
    const res = await fetch(`/api/products/${id}/renew`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      onNotify(d.error || 'Could not renew listing.');
      return;
    }
    onNotify('Listing renewed for 21 fresh days!');
    loadDashboard();
    onCatalogChanged();
  }

  async function handleUpgradeTier(tier: SubscriptionTier) {
    const res = await fetch('/api/seller/upgrade-tier', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        tier,
        paymentReference: billingRef,
        paymentEvidence: billingEvidence,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not submit subscription request.');
      return;
    }
    if (data.pendingVerification) {
      setBillingRef('');
      setBillingEvidence('');
      onNotify(
        `${tier.toUpperCase()} upgrade logged (${data.receiptNumber || 'pending'}). Pending Admin payment verification.`
      );
      loadDashboard();
    } else if (data.user) {
      onUserUpdated(data.user);
      onNotify(`Subscription updated to ${tier.toUpperCase()}.`);
    }
  }

  async function handlePromoteProduct(productId: number, promotionType: 'featured' | 'sponsored' | 'business_service') {
    const res = await fetch('/api/seller/promote-product', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        productId,
        promotionType,
        paymentReference: billingRef,
        paymentEvidence: billingEvidence,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not request promotion.');
      return;
    }
    if (data.pendingVerification) {
      setBillingRef('');
      setBillingEvidence('');
      onNotify(`Promotion request (${promotionType.replace('_', ' ')}) submitted for Admin verification.`);
    } else {
      onNotify(`Promotion (${promotionType.replace('_', ' ')}) activated.`);
    }
    loadDashboard();
    onCatalogChanged();
  }

  async function handleTogglePayPerLeadConsent(enabled: boolean) {
    const res = await fetch('/api/seller/leads/consent', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ enabled }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not update Pay-Per-Lead consent.');
      return;
    }
    setLeadBilling(d.account || null);
    onNotify(
      enabled
        ? 'Pay-Per-Lead consent enabled (75 ETB/qualified lead — zero charge for duplicates/unqualified leads).'
        : 'Pay-Per-Lead automatic billing paused.'
    );
    loadDashboard();
  }

  async function handlePurchaseLeadPack(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/seller/leads/purchase-credits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        creditsCount: Number(leadPackCount),
        paymentReference: leadPackRef,
        paymentEvidence: leadPackEvidence,
        payFromWallet: leadPackWallet,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not purchase qualified lead credits.');
      return;
    }
    setLeadPackRef('');
    setLeadPackEvidence('');
    onNotify(
      d.activated
        ? `Added ${leadPackCount} qualified lead credits (${d.receiptNumber}).`
        : `Lead pack receipt ${d.receiptNumber} logged for Admin verification.`
    );
    loadDashboard();
  }

  async function handleUpdateLeadStatus(leadId: number, lead_status: string) {
    const res = await fetch(`/api/seller/leads/${leadId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ lead_status }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not update lead status.');
      return;
    }
    onNotify(
      lead_status === 'disputed_unqualified'
        ? 'Lead marked unqualified and any billed credit refunded.'
        : `Lead status updated to ${lead_status}.`
    );
    loadDashboard();
  }

  async function handleCreateReferralLink(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/referrals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        productId: refProductId ? Number(refProductId) : null,
        label: refLabel.trim(),
        commissionRate: Number(refRatePct || 3),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Failed to create referral link.');
      return;
    }
    setRefLabel('');
    if (d.shareUrl) {
      navigator.clipboard?.writeText(d.shareUrl).catch(() => {});
    }
    onNotify(`Referral link ${d.link?.code} created & copied!`);
    loadDashboard();
  }

  async function handleSellerOrderUpdate(sellerOrderId: number, fulfillment_status: string) {
    const note = trackingNotes[sellerOrderId];
    const res = await fetch(`/api/seller-orders/${sellerOrderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        fulfillment_status,
        ...(note ? { tracking_note: note } : {}),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not update fulfillment order.');
      return;
    }
    onNotify(`Order status updated to "${fulfillment_status.replace('_', ' ')}".`);
    loadDashboard();
  }

  async function handleReplyInquiry(inquiryId: number) {
    const text = replyTexts[inquiryId]?.trim();
    if (!text) return;
    const res = await fetch(`/api/inquiries/${inquiryId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ seller_reply: text }),
    });
    if (res.ok) {
      setReplyTexts((prev) => ({ ...prev, [inquiryId]: '' }));
      onNotify('Reply sent to customer.');
      loadDashboard();
    }
  }

  async function handleQuoteRfq(rfqId: number, fallbackPrice: number) {
    const custom = rfqQuotes[rfqId];
    const quotedPrice = Number(custom?.price || fallbackPrice || 2000);
    const notes = custom?.notes || 'Formal wholesale quotation issued via Seller Portal.';
    const res = await fetch(`/api/rfqs/${rfqId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        status: 'quoted',
        quoted_price_etb: quotedPrice,
        seller_notes: notes,
      }),
    });
    if (res.ok) {
      onNotify(`Quotation (${quotedPrice} ETB) sent to buyer.`);
      loadDashboard();
    }
  }

  async function handleRequestPayout(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/seller/payouts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        amountEtb: Number(payoutAmount),
        method: payoutMethod,
        accountDetails: payoutAccount,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not request payout.');
      return;
    }
    setPayoutAmount('');
    setPayoutAccount('');
    onNotify('Payout withdrawal submitted to Admin settlement queue.');
    loadDashboard();
  }

  async function handlePurchaseBoost(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/promotions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        productId:
          boostType === 'verified_badge' || boostType === 'paid_business_profile'
            ? undefined
            : Number(boostProductId),
        boostType,
        durationDays: Number(boostDays) || 14,
        paymentReference: boostRef,
        paymentEvidence: boostEvidence,
        payFromWallet: boostFromWallet,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Boost purchase failed.');
      return;
    }
    setBoostRef('');
    setBoostEvidence('');
    onNotify(
      d.activated
        ? `Listing promotion activated (${d.receiptNumber || 'wallet'})!`
        : `Receipt ${d.receiptNumber || ''} submitted for Admin Telebirr/CBE verification.`
    );
    loadDashboard();
    onCatalogChanged();
  }

  async function handleBulkUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkText.trim()) return;
    setBulkUploading(true);
    try {
      let rows: Array<Record<string, unknown>> = [];
      const trimmed = bulkText.trim();
      if (trimmed.startsWith('[')) {
        rows = JSON.parse(trimmed);
      } else {
        const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
        const headers = lines[0].split(',').map((h) => h.trim());
        for (let i = 1; i < lines.length; i += 1) {
          const cols = lines[i].split(',').map((c) => c.trim());
          const obj: Record<string, unknown> = {};
          headers.forEach((h, idx) => {
            obj[h] = cols[idx] ?? '';
          });
          rows.push(obj);
        }
      }
      const res = await fetch('/api/products/bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ rows }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Bulk upload failed.');
        return;
      }
      setBulkText('');
      onNotify(
        `Bulk uploaded ${d.createdCount} listing(s) (${d.approvalStatus}).${
          d.skippedErrors?.length ? ` Skipped ${d.skippedErrors.length} invalid row(s).` : ''
        }`
      );
      loadDashboard();
      onCatalogChanged();
    } catch {
      onNotify('Invalid CSV or JSON format. Check columns: title,category_slug,price_etb,stock,description');
    } finally {
      setBulkUploading(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Storefront Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E4E6DF] pb-5">
        <div className="flex items-start gap-4">
          {profile?.logo_url && getSafeImageUrl(profile.logo_url) && (
            <img
              src={getSafeImageUrl(profile.logo_url)}
              alt={profile.business_name}
              className="w-12 h-12 rounded-xl object-cover border border-[#DCE0D5] bg-white shrink-0"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#121A15]">
                {profile?.business_name || user.name}
              </h1>
              {user.seller_verified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold bg-[#E8F5E9] text-[#275A39] rounded-md">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified Seller
                </span>
              )}
            </div>
            <p className="text-xs text-[#5C665F] mt-1">
              Store Application:{' '}
              <strong className="uppercase">{profile?.application_status || 'pending'}</strong> · Phone:{' '}
              <strong>{profile?.phone_verified ? 'Verified' : 'Pending Review'}</strong> · Plan:{' '}
              <strong className="uppercase">{user.subscription_tier}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
          <div className="bg-white border border-[#E4E6DF] rounded-lg px-3.5 py-2">
            <span className="text-[#616B64]">Available Wallet:</span>{' '}
            <strong className="font-mono text-[#275A39]">
              {formatMoney(wallet?.available_balance_etb ?? metrics.earnedNetEtb, currency, rates)}
            </strong>
          </div>
          <div className="bg-white border border-[#E4E6DF] rounded-lg px-3.5 py-2">
            <span className="text-[#616B64]">Pending Settlement:</span>{' '}
            <strong className="font-mono">
              {formatMoney(wallet?.held_balance_etb ?? metrics.pendingEarningsEtb, currency, rates)}
            </strong>
          </div>
        </div>
      </div>

      {/* Application Status & Phone Verification Banners */}
      {!isSellerApproved && (
        <div className="p-5 bg-[#FFFBEB] border border-[#FCD34D] rounded-xl text-xs text-[#78350F] space-y-2">
          <p className="font-semibold text-sm">
            Seller Application Status: {(profile?.application_status || 'pending').toUpperCase()}
          </p>
          <p>
            Your storefront application is currently under review by FINDIT ETHIO Trust &amp; Safety.
            You cannot publish products until an Administrator approves your seller account.
            {profile?.admin_notes ? ` Admin note: ${profile.admin_notes}` : ''}
          </p>
          <p className="text-[11px]">
            Need expedited seller review? Contact Admin Support on {ADMIN_PHONE_LOCAL} (WhatsApp / Telegram).
          </p>
        </div>
      )}

      {profile && !profile.phone_verified && smsOtpConfigured && (
        <form
          onSubmit={handleVerifyPhoneOtp}
          className="p-4 bg-white border border-[#E4E6DF] rounded-xl flex flex-wrap items-center gap-3 text-xs"
        >
          <span className="font-medium text-[#121A15]">Verify Phone ({user.phone}):</span>
          <input
            required
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value)}
            placeholder="Enter 6-digit SMS code"
            className="px-3 py-1.5 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
          />
          <button
            type="submit"
            className="px-3 py-1.5 bg-[#121A15] text-white rounded-lg font-semibold"
          >
            Verify Code
          </button>
        </form>
      )}

      {/* Sub-Navigation */}
      <div className="flex items-center gap-1 p-1 bg-[#EAECE3] rounded-lg overflow-x-auto">
        {(
          [
            ['overview', 'Overview & Plans'],
            ['products', `Listings (${metrics.totalListings})`],
            ['promotions', `Boost Ads (${promotions.length})`],
            ['wallet', 'Wallet & Settlements'],
            ['analytics', 'Analytics & Leads'],
            ['orders', `Orders (${sellerOrders.length})`],
            ['inquiries', `Inquiries & RFQs (${inquiries.length + myRfqs.length})`],
            ['commissions', 'Commissions'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setSubTab(key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
              subTab === key ? 'bg-white text-[#121A15] shadow-xs font-semibold' : 'text-[#525D55]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 text-xs tabular-nums">
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Total Listings</span>
          <p className="font-mono text-xl font-semibold mt-1">{metrics.totalListings}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Active Live</span>
          <p className="font-mono text-xl font-semibold text-[#275A39] mt-1">{metrics.activeProducts}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Pending Approval</span>
          <p className="font-mono text-xl font-semibold text-[#B45309] mt-1">{metrics.pendingApprovals}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Stock Units</span>
          <p className="font-mono text-xl font-semibold mt-1">{metrics.availableInventory}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Incoming Orders</span>
          <p className="font-mono text-xl font-semibold mt-1">{metrics.incomingOrders}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Completed</span>
          <p className="font-mono text-xl font-semibold text-[#275A39] mt-1">{metrics.completedOrders}</p>
        </div>
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-3.5">
          <span className="text-[#616B64]">Cancelled</span>
          <p className="font-mono text-xl font-semibold text-[#DC2626] mt-1">{metrics.cancelledOrders}</p>
        </div>
      </div>

      {/* TAB: OVERVIEW & NOTIFICATIONS + SUBSCRIPTIONS */}
      {subTab === 'overview' && (
        <div className="space-y-8">
          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold flex items-center gap-2">
                <Bell className="w-4 h-4" />
                <span>Seller Notifications ({unreadNotifications} unread)</span>
              </h2>
              {unreadNotifications > 0 && (
                <button
                  type="button"
                  onClick={handleMarkNotificationsRead}
                  className="text-xs font-medium text-[#121A15] underline"
                >
                  Mark All Read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#616B64]">No notifications yet.</p>
            ) : (
              <div className="divide-y divide-[#ECEEE7] text-xs max-h-64 overflow-y-auto">
                {notifications.map((n) => (
                  <div key={n.id} className="py-2.5 flex items-start justify-between gap-4">
                    <div>
                      <p className={`font-semibold ${n.read ? 'text-[#525D55]' : 'text-[#121A15]'}`}>
                        {n.title}
                      </p>
                      <p className="text-[#616B64]">{n.message}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[#848E87] shrink-0">
                      {n.created_at.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Seller Subscription Plans</h2>
                <p className="text-xs text-[#616B64]">
                  Pay via Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE Birr and enter your reference before requesting a paid tier or featured listing.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={billingRef}
                  onChange={(e) => setBillingRef(e.target.value)}
                  placeholder="Telebirr / CBE Ref *"
                  className="px-3 py-1.5 text-xs bg-white border border-[#DCE0D5] rounded-lg min-w-[200px]"
                />
                <input
                  value={billingEvidence}
                  onChange={(e) => setBillingEvidence(e.target.value)}
                  placeholder="Optional SMS / payment evidence note"
                  className="px-3 py-1.5 text-xs bg-white border border-[#DCE0D5] rounded-lg min-w-[210px]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    id: 'free',
                    name: 'Starter (Free)',
                    price: '0 ETB / mo',
                    desc: 'Free onboarding for independent sellers.',
                    limit: 'Up to 5 active listings · Admin moderation',
                  },
                  {
                    id: 'professional',
                    name: 'Professional (Pro)',
                    price: '1,500 ETB / mo',
                    desc: 'For active shops across Ethiopian cities.',
                    limit: 'Unlimited listings · Bulk CSV/JSON Upload · Analytics & AI Copy',
                  },
                  {
                    id: 'business',
                    name: 'Business & Export',
                    price: '4,500 ETB / mo',
                    desc: 'For wholesalers, factories, and export co-ops.',
                    limit: 'Unlimited listings · Bulk Upload · Priority RFQ & Export routing',
                  },
                ] as const
              ).map((plan) => (
                <div
                  key={plan.id}
                  className={`bg-white border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                    user.subscription_tier === plan.id ? 'border-[#121A15]' : 'border-[#E4E6DF]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-semibold">{plan.name}</h3>
                      {user.subscription_tier === plan.id && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#275A39]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Active
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-lg font-semibold tabular-nums">{plan.price}</p>
                    <p className="text-xs text-[#5C665F]">{plan.desc}</p>
                    <p className="text-[11px] text-[#616B64] pt-1">{plan.limit}</p>
                  </div>
                  <button
                    type="button"
                    disabled={user.subscription_tier === plan.id}
                    onClick={() => handleUpgradeTier(plan.id)}
                    className="w-full py-2 text-xs font-semibold rounded-lg bg-[#121A15] text-white hover:bg-[#223027] disabled:opacity-40"
                  >
                    {user.subscription_tier === plan.id ? 'Current Plan' : `Select ${plan.name}`}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Seller Payment Records & Receipts */}
          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold">
                Seller Payment Records &amp; Receipts ({paymentRecords.length})
              </h2>
              <span className="text-[11px] text-[#616B64]">
                Subscriptions, Featured Boosts, Paid Business Profiles &amp; Qualified Lead Packs
              </span>
            </div>
            {paymentRecords.length === 0 ? (
              <p className="text-[#616B64]">No seller billing records or receipts submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] bg-[#F7F7F4] text-[#5C665F]">
                      <th className="py-2 px-3">Receipt #</th>
                      <th className="py-2 px-3">Item / Plan</th>
                      <th className="py-2 px-3">Payment Ref &amp; Evidence</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7]">
                    {paymentRecords.map((rec, idx) => (
                      <tr key={`${rec.receipt_number}-${idx}`}>
                        <td className="py-2.5 px-3 font-mono font-semibold">{rec.receipt_number}</td>
                        <td className="py-2.5 px-3">{rec.description}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-mono">{rec.reference}</span>
                          {rec.payment_evidence ? (
                            <p className="text-[11px] text-[#616B64]">{rec.payment_evidence}</p>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {formatMoney(rec.amount_etb, currency, rates)}
                        </td>
                        <td className="py-2.5 px-3 uppercase font-semibold">{rec.status.replace('_', ' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: PRODUCTS UPLOAD, QUOTA, BULK UPLOAD & INVENTORY TABLE */}
      {subTab === 'products' && (
        <div className="space-y-8">
          <div className="bg-white border border-[#E4E6DF] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <p className="font-semibold text-[#121A15]">
                Listing Plan Quota ({listingQuota.tier.toUpperCase()}):{' '}
                {listingQuota.limit === null
                  ? `${listingQuota.used} active/pending (Unlimited on Pro/Business)`
                  : `${listingQuota.used} / ${listingQuota.limit} listings used (${listingQuota.remaining} remaining)`}
              </p>
              <p className="text-[11px] text-[#616B64]">
                {listingQuota.canBulkUpload
                  ? 'Bulk CSV/JSON upload is unlocked for your storefront.'
                  : 'Starter accounts are capped at 5 listings. Upgrade to Pro in Overview & Plans for unlimited listings and Bulk Upload.'}
              </p>
            </div>
            {listingQuota.limit !== null && (
              <div className="w-40 h-2 bg-[#EAECE3] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#121A15]"
                  style={{ width: `${Math.min(100, Math.round((listingQuota.used / listingQuota.limit) * 100))}%` }}
                />
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateProduct}
            className="bg-white border border-[#E4E6DF] rounded-xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  <span>Upload New Product or Classified Ad</span>
                </h2>
                <p className="text-xs text-[#616B64]">
                  Supports structured e-commerce retail AND Jiji-style local classifieds with live price negotiation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTranslateAmharic}
                  disabled={translatingAm || !isSellerApproved}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#F3EFE6] border border-[#DDD5C4] text-[#0F291E] rounded-lg hover:bg-[#EAE3D5] disabled:opacity-50"
                >
                  <span>{translatingAm ? 'Translating...' : 'AI Translate EN → አማ'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAiWrite}
                  disabled={aiGenerating || !isSellerApproved}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] rounded-lg hover:brightness-95 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiGenerating ? 'Writing Copy...' : 'AI Auto-Fill Copy & Category'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                required
                disabled={!isSellerApproved}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Product Title (English) *"
                className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <input
                disabled={!isSellerApproved}
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                placeholder="Amharic Title (አማርኛ ርዕስ - optional)"
                className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <select
                disabled={!isSellerApproved}
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name_en} ({Math.round(c.commission_rate * 100)}% fee)
                  </option>
                ))}
              </select>

              <input
                disabled={!isSellerApproved}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Brand Name"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <input
                disabled={!isSellerApproved}
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Model / Edition"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <select
                disabled={!isSellerApproved}
                value={condition}
                onChange={(e) => setCondition(e.target.value as typeof condition)}
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              >
                <option value="Brand New">Brand New</option>
                <option value="Like New">Like New</option>
                <option value="Refurbished">Refurbished</option>
                <option value="Used - Good">Used - Good</option>
              </select>

              <div className="flex gap-2">
                <select
                  disabled={!isSellerApproved}
                  value={priceCurrency}
                  onChange={(e) => setPriceCurrency(e.target.value as CurrencyCode)}
                  className="px-2.5 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                >
                  <option value="ETB">ETB</option>
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                </select>
                <input
                  required
                  disabled={!isSellerApproved}
                  type="number"
                  min={1}
                  step="any"
                  value={priceAmount}
                  onChange={(e) => setPriceAmount(e.target.value)}
                  placeholder={`Price (${priceCurrency}) *`}
                  className="flex-1 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
              </div>

              <input
                disabled={!isSellerApproved}
                type="number"
                min={1}
                value={wholesalePriceEtb}
                onChange={(e) => setWholesalePriceEtb(e.target.value)}
                placeholder="Wholesale Unit Price ETB (optional)"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  disabled={!isSellerApproved}
                  type="number"
                  min={1}
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                  placeholder="MOQ"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
                <input
                  disabled={!isSellerApproved}
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  placeholder="Stock Qty"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
              </div>

              <input
                disabled={!isSellerApproved}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Location City"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <select
                disabled={!isSellerApproved}
                value={originType}
                onChange={(e) => setOriginType(e.target.value as 'local' | 'global')}
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              >
                <option value="local">Ethiopian Made / Local</option>
                <option value="global">Global Import</option>
              </select>
              <input
                disabled={!isSellerApproved}
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="Highlight Tag (e.g. Verified Stock)"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />

              <input
                disabled={!isSellerApproved}
                value={deliveryOptions}
                onChange={(e) => setDeliveryOptions(e.target.value)}
                placeholder="Delivery Options (e.g. Bole Pickup, Addis Courier, DHL Export)"
                className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <input
                disabled={!isSellerApproved}
                type="number"
                min={1}
                max={35}
                step="0.5"
                value={agreedCommissionPct}
                onChange={(e) => setAgreedCommissionPct(e.target.value)}
                placeholder="Agreed Sales Commission % (optional, 1-35%)"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
              />

              <textarea
                required
                disabled={!isSellerApproved}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Full product description, packaging details, and condition notes *"
                className="sm:col-span-3 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <textarea
                disabled={!isSellerApproved}
                rows={2}
                value={descriptionAm}
                onChange={(e) => setDescriptionAm(e.target.value)}
                placeholder="Amharic product description (የአማርኛ መግለጫ - optional)"
                className="sm:col-span-3 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
            </div>

            {/* Multi-Image Upload & Gallery Manager */}
            <div className="p-4 bg-[#F7F7F4] border border-[#E4E6DF] rounded-xl space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#121A15]">
                  Product Photos ({imageUrls.length} added — unique per product)
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#121A15] text-white rounded-lg cursor-pointer hover:bg-[#223027]">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload Product Photos'}</span>
                  <input
                    type="file"
                    multiple
                    disabled={!isSellerApproved || uploadingPhoto}
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadImageFiles}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  disabled={!isSellerApproved}
                  type="url"
                  value={pendingPhotoUrl}
                  onChange={(e) => setPendingPhotoUrl(e.target.value)}
                  placeholder="Or paste unique product photo URL (https://...)"
                  className="flex-1 px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg"
                />
                <button
                  type="button"
                  disabled={!isSellerApproved}
                  onClick={handleAddImageUrl}
                  className="px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg font-medium hover:bg-[#EAECE3]"
                >
                  Add Photo URL
                </button>
              </div>
              {imageUrls.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {imageUrls.map((url, idx) => (
                    <div key={url} className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#DCE0D5] bg-white">
                      <img src={url} alt={`Product photo ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
                        className="absolute top-1 right-1 bg-black/75 text-white rounded-full p-0.5"
                        aria-label="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Product Specifications Builder */}
            <div className="p-4 bg-[#F7F7F4] border border-[#E4E6DF] rounded-xl space-y-2.5 text-xs">
              <span className="font-semibold text-[#121A15] block">Product Specifications</span>
              <div className="flex flex-wrap gap-2">
                {specs.map((s, idx) => (
                  <span
                    key={`${s.label}-${idx}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#DCE0D5] rounded-md"
                  >
                    <strong>{s.label}:</strong> {s.value}
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[#DC2626]"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={specLabel}
                  onChange={(e) => setSpecLabel(e.target.value)}
                  placeholder="Spec Name (e.g. Weight / Voltage)"
                  className="px-3 py-1.5 bg-white border border-[#DCE0D5] rounded-lg"
                />
                <input
                  value={specValue}
                  onChange={(e) => setSpecValue(e.target.value)}
                  placeholder="Value (e.g. 1.2kg / 220V)"
                  className="flex-1 px-3 py-1.5 bg-white border border-[#DCE0D5] rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleAddSpec}
                  className="px-3 py-1.5 bg-white border border-[#DCE0D5] rounded-lg font-medium"
                >
                  Add Spec
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#525D55]">Listing Model:</span>
                <select
                  value={listingType}
                  onChange={(e) => setListingType(e.target.value as 'retail' | 'classified')}
                  className="px-2.5 py-1.5 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                >
                  <option value="retail">Structured E-Commerce (Verified Cart)</option>
                  <option value="classified">Local Classified (Jiji-Style + Make Offer)</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={negotiable} onChange={(e) => setNegotiable(e.target.checked)} />
                <span>Price Negotiable (Enable Make an Offer)</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={isDigital} onChange={(e) => setIsDigital(e.target.checked)} />
                <span>Digital Downloadable Product</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                <span>Featured Placement</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={isSponsored} onChange={(e) => setIsSponsored(e.target.checked)} />
                <span>Sponsored Placement</span>
              </label>
            </div>

            {user?.role !== 'admin' && (isFeatured || isSponsored) && (
              <div className="p-3 bg-[#FFFBEB] border border-[#FCD34D] rounded-lg space-y-1.5 text-xs">
                <p className="font-medium text-[#78350F]">
                  Paid placement verification required — pay via Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE and enter your reference ID.
                </p>
                <input
                  required
                  value={promotionRef}
                  onChange={(e) => setPromotionRef(e.target.value)}
                  placeholder="Telebirr / CBE Birr Payment Reference ID *"
                  className="w-full px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg font-mono"
                />
              </div>
            )}

            {isDigital && (
              <input
                value={digitalNote}
                onChange={(e) => setDigitalNote(e.target.value)}
                placeholder="Digital delivery download instructions"
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
            )}

            <button
              type="submit"
              disabled={!isSellerApproved || (listingQuota.limit !== null && listingQuota.remaining <= 0)}
              className="px-5 py-2.5 text-xs font-semibold bg-[#121A15] text-white rounded-lg hover:bg-[#223027] disabled:opacity-40"
            >
              Submit Listing for Approval
            </button>
          </form>

          {/* Pro / Business Bulk CSV / JSON Upload */}
          <form onSubmit={handleBulkUpload} className="bg-white border border-[#E4E6DF] rounded-xl p-6 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#121A15]" />
                <h3 className="font-display text-base font-semibold">Bulk Product Upload (Pro &amp; Business Tier)</h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBulkText(
                    'title,category_slug,price_etb,stock,description,listing_type\nAddis Bluetooth Speaker Mini,electronics-gadgets,3200,15,Portable speaker with 12h battery,retail'
                  )
                }
                className="underline text-[#121A15] font-medium"
              >
                Load Sample CSV
              </button>
            </div>
            <p className="text-[#616B64]">
              Paste CSV (with header row: <code className="font-mono">title,category_slug,price_etb,stock,description</code>) or a JSON array of up to 50 items.
            </p>
            <textarea
              rows={4}
              disabled={!listingQuota.canBulkUpload || !isSellerApproved}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={
                listingQuota.canBulkUpload
                  ? 'Paste CSV or JSON rows here...'
                  : 'Upgrade to Professional or Business plan to unlock bulk CSV/JSON catalog uploads.'
              }
              className="w-full px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono text-[11px]"
            />
            <button
              type="submit"
              disabled={!listingQuota.canBulkUpload || !isSellerApproved || bulkUploading}
              className="px-4 py-2 bg-[#121A15] text-white rounded-lg font-semibold disabled:opacity-40"
            >
              {bulkUploading ? 'Importing Batch...' : 'Run Bulk Import'}
            </button>
          </form>

          {editingProductId !== null && (
            <form onSubmit={handleSaveEditProduct} className="bg-white border border-[#121A15] rounded-xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-semibold">Edit Listing #{editingProductId}</h3>
                <button type="button" onClick={() => setEditingProductId(null)} className="text-[#616B64]">
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Title"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <input
                  value={editTitleAm}
                  onChange={(e) => setEditTitleAm(e.target.value)}
                  placeholder="Amharic Title (አማርኛ - optional)"
                  className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <input
                  value={editBrand}
                  onChange={(e) => setEditBrand(e.target.value)}
                  placeholder="Brand"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <input
                  value={editModel}
                  onChange={(e) => setEditModel(e.target.value)}
                  placeholder="Model"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <input
                  required
                  type="number"
                  min={1}
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  placeholder="Price ETB"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
                <input
                  required
                  type="number"
                  min={0}
                  value={editStock}
                  onChange={(e) => setEditStock(e.target.value)}
                  placeholder="Stock"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
                <input
                  required
                  type="number"
                  min={1}
                  value={editMoq}
                  onChange={(e) => setEditMoq(e.target.value)}
                  placeholder="MOQ"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
                <input
                  value={editDelivery}
                  onChange={(e) => setEditDelivery(e.target.value)}
                  placeholder="Delivery Options"
                  className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  max={35}
                  step="0.5"
                  value={editCommissionPct}
                  onChange={(e) => setEditCommissionPct(e.target.value)}
                  placeholder="Agreed Commission % (optional)"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                />
                <textarea
                  required
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  placeholder="English Description"
                  className="sm:col-span-3 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <textarea
                  rows={2}
                  value={editDescAm}
                  onChange={(e) => setEditDescAm(e.target.value)}
                  placeholder="Amharic Description (አማርኛ መግለጫ - optional)"
                  className="sm:col-span-3 px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
              </div>
              <button type="submit" className="px-4 py-2 bg-[#121A15] text-white rounded-lg font-semibold">
                Save Changes
              </button>
            </form>
          )}

          {/* Inventory Table */}
          <div className="bg-white border border-[#E4E6DF] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF]">
              <h2 className="font-display text-base font-semibold">Your Private Product Inventory</h2>
            </div>
            {myProducts.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64]">You have not uploaded any products yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] bg-[#F7F7F4] text-[#5C665F]">
                      <th className="py-2.5 px-4 font-medium">Product</th>
                      <th className="py-2.5 px-4 font-medium">Moderation</th>
                      <th className="py-2.5 px-4 font-medium">Freshness (21d)</th>
                      <th className="py-2.5 px-4 font-medium text-right">Price</th>
                      <th className="py-2.5 px-4 font-medium text-right">Stock</th>
                      <th className="py-2.5 px-4 font-medium text-right">Views / Sales</th>
                      <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7]">
                    {myProducts.map((p) => {
                      const expiresMs = p.expires_at ? new Date(p.expires_at.replace(' ', 'T') + (p.expires_at.includes('T') || p.expires_at.endsWith('Z') ? '' : 'Z')).getTime() : null;
                      const daysLeft = expiresMs && Number.isFinite(expiresMs) ? Math.ceil((expiresMs - Date.now()) / 86400000) : 21;
                      const isExpired = daysLeft <= 0;
                      return (
                      <tr key={p.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#121A15]">{p.title}</p>
                          <p className="text-[11px] text-[#616B64]">
                            {p.brand} {p.model ? `· ${p.model}` : ''}
                          </p>
                        </td>
                        <td className="py-3 px-4 uppercase font-medium">{p.approval_status}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                              isExpired
                                ? 'bg-[#FEE2E2] text-[#991B1B]'
                                : daysLeft <= 4
                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                  : 'bg-[#E8F5E9] text-[#1B5E20]'
                            }`}
                          >
                            {isExpired ? 'Expired (Hidden)' : `${daysLeft}d left`}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(p.price_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">{p.stock}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {p.views} / {p.sales_count}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleRenewProduct(p.id)}
                            title="Renew listing for 21 fresh days"
                            className="inline-flex items-center gap-1 px-2 py-1 bg-[#E8F5E9] text-[#1B5E20] rounded font-semibold hover:bg-[#D1FAE5]"
                          >
                            <RefreshCw className="w-3 h-3" /> Renew 21d
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProductId(p.id);
                              setEditTitle(p.title);
                              setEditTitleAm(p.title_am || '');
                              setEditBrand(p.brand);
                              setEditModel(p.model || '');
                              setEditPrice(String(p.price_etb));
                              setEditStock(String(p.stock));
                              setEditMoq(String(p.moq));
                              setEditDelivery(p.delivery_options || '');
                              setEditDesc(p.description);
                              setEditDescAm(p.description_am || '');
                              setEditCommissionPct(
                                p.agreed_commission_rate ? String(Math.round(p.agreed_commission_rate * 1000) / 10) : ''
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 bg-[#EFF1EA] text-[#121A15] rounded font-medium"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                          {!p.is_featured && (
                            <button
                              type="button"
                              onClick={() => handlePromoteProduct(p.id, 'featured')}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-[#D8FF3E] text-[#121A15] rounded font-semibold"
                            >
                              <Megaphone className="w-3 h-3" /> Feature
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="p-1 text-[#DC2626] hover:bg-[#FFF5F5] rounded inline-flex align-middle"
                            aria-label="Delete listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MONETIZED LISTING BOOSTS (JIJI-STYLE PROMOTIONS) */}
      {subTab === 'promotions' && (
        <div className="space-y-6">
          <form onSubmit={handlePurchaseBoost} className="bg-white border border-[#E4E6DF] rounded-xl p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <Rocket className="w-5 h-5 text-[#121A15]" />
              <div>
                <h2 className="font-display text-lg font-semibold">Promote Listings &amp; Unlock Verified Badge</h2>
                <p className="text-[#616B64]">
                  Pay directly from your Available Seller Wallet for instant activation, or enter a Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE reference.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[#525D55] mb-1">Boost / Profile Package</label>
                <select
                  value={boostType}
                  onChange={(e) => setBoostType(e.target.value as typeof boostType)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                >
                  <option value="top_category">Top of Category / Sponsored (1,200 ETB)</option>
                  <option value="highlight">Highlight Featured Card (600 ETB)</option>
                  <option value="verified_badge">Verified Seller Badge (1,500 ETB)</option>
                  <option value="paid_business_profile">Paid Verified Business Profile (1,800 ETB)</option>
                </select>
              </div>
              {boostType !== 'verified_badge' && boostType !== 'paid_business_profile' && (
                <div>
                  <label className="block text-[#525D55] mb-1">Target Listing</label>
                  <select
                    value={boostProductId}
                    onChange={(e) => setBoostProductId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                  >
                    {myProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[#525D55] mb-1">Duration</label>
                <select
                  value={boostDays}
                  onChange={(e) => setBoostDays(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                >
                  <option value="7">7 Days</option>
                  <option value="14">14 Days</option>
                  <option value="30">30 Days</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 font-medium text-[#121A15]">
                <input
                  type="checkbox"
                  checked={boostFromWallet}
                  onChange={(e) => setBoostFromWallet(e.target.checked)}
                />
                <span>
                  Pay instantly from Available Wallet Balance ({formatMoney(wallet?.available_balance_etb || 0, currency, rates)})
                </span>
              </label>
              {!boostFromWallet && (
                <>
                  <input
                    required
                    value={boostRef}
                    onChange={(e) => setBoostRef(e.target.value)}
                    placeholder={`Telebirr (${TELEBIRR_PAYMENT_PHONE}) / CBE Ref *`}
                    className="flex-1 min-w-[200px] px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                  />
                  <input
                    value={boostEvidence}
                    onChange={(e) => setBoostEvidence(e.target.value)}
                    placeholder="Payment evidence (SMS/receipt note)"
                    className="flex-1 min-w-[200px] px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                  />
                </>
              )}
              <button type="submit" className="px-5 py-2 bg-[#121A15] text-white rounded-lg font-semibold">
                {boostFromWallet ? 'Activate Boost from Wallet' : 'Submit Payment & Receipt'}
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3 text-xs">
            <h3 className="font-display text-base font-semibold">Active &amp; Requested Promotions &amp; Profiles ({promotions.length})</h3>
            {promotions.length === 0 ? (
              <p className="text-[#616B64]">No promotions purchased yet.</p>
            ) : (
              <div className="divide-y divide-[#ECEEE7]">
                {promotions.map((pr) => (
                  <div key={pr.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#121A15] uppercase">
                        {pr.boost_type.replace(/_/g, ' ')} {pr.product_title ? `· ${pr.product_title}` : ''}
                      </p>
                      <p className="text-[#616B64]">
                        {pr.receipt_number ? `Receipt: ${pr.receipt_number} · ` : ''}Ref: {pr.payment_reference} · {pr.duration_days} days · {formatMoney(pr.amount_etb, currency, rates)}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 bg-[#EFF1EA] rounded uppercase font-semibold">{pr.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: SELLER WALLET, ESCROW HOLDS & PAYOUTS */}
      {subTab === 'wallet' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs tabular-nums">
            <div className="bg-[#121A15] text-white rounded-xl p-4">
              <span className="text-[#AEB8B1]">Available Wallet Balance</span>
              <p className="font-mono text-xl font-semibold text-[#D8FF3E] mt-1">
                {formatMoney(wallet?.available_balance_etb || 0, currency, rates)}
              </p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Pending Delivery Settlement</span>
              <p className="font-mono text-xl font-semibold mt-1">
                {formatMoney(wallet?.held_balance_etb || 0, currency, rates)}
              </p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Lifetime Net Earned</span>
              <p className="font-mono text-xl font-semibold text-[#275A39] mt-1">
                {formatMoney(wallet?.total_earned_etb || 0, currency, rates)}
              </p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Total Withdrawn</span>
              <p className="font-mono text-xl font-semibold mt-1">
                {formatMoney(wallet?.total_withdrawn_etb || 0, currency, rates)}
              </p>
            </div>
          </div>

          <form onSubmit={handleRequestPayout} className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3 text-xs">
            <h3 className="font-display text-base font-semibold flex items-center gap-2">
              <Wallet className="w-4 h-4" />
              <span>Request Wallet Payout (Telebirr / CBE Birr)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                type="number"
                min={100}
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                placeholder="Amount ETB (min 100)"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
              />
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value as typeof payoutMethod)}
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              >
                <option value="telebirr">Telebirr</option>
                <option value="cbe_birr">CBE Birr</option>
                <option value="bank">Bank Transfer</option>
              </select>
              <input
                required
                value={payoutAccount}
                onChange={(e) => setPayoutAccount(e.target.value)}
                placeholder="Phone or Account # *"
                className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
              />
              <button type="submit" className="px-4 py-2 bg-[#121A15] text-white rounded-lg font-semibold">
                Request Withdrawal
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold">Delivery Settlement Holds ({escrowHolds.length})</h3>
              {escrowHolds.length === 0 ? (
                <p className="text-[#616B64]">No settlement holds yet. Verified paid orders appear here until delivery confirmation.</p>
              ) : (
                escrowHolds.map((eh) => (
                  <div key={eh.id} className="p-3 bg-[#F7F7F4] rounded-lg border border-[#ECEEE7] flex justify-between gap-3">
                    <div>
                      <p className="font-mono font-semibold">{eh.seller_order_number || eh.order_number}</p>
                      <p className="text-[#616B64]">
                        Gross {formatMoney(eh.gross_etb, currency, rates)} · Fee -{formatMoney(eh.commission_etb, currency, rates)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono font-semibold text-[#275A39]">{formatMoney(eh.net_etb, currency, rates)}</p>
                      <span className="uppercase text-[10px] font-semibold">{eh.status}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold">
                Payouts &amp; Wallet Ledger ({payoutRequests.length} payouts · {walletTransactions.length} tx)
              </h3>
              {payoutRequests.map((pr) => (
                <div key={`pr-${pr.id}`} className="p-2.5 bg-[#FAFFE6] rounded-lg border border-[#C6D96B] flex justify-between">
                  <span>
                    Payout #{pr.id} ({pr.method} · {pr.account_details})
                  </span>
                  <span className="font-mono font-semibold uppercase">
                    {formatMoney(pr.amount_etb, currency, rates)} · {pr.status}
                  </span>
                </div>
              ))}
              {walletTransactions.slice(0, 8).map((tx) => (
                <div key={`tx-${tx.id}`} className="py-1.5 border-b last:border-b-0 border-[#ECEEE7] flex justify-between gap-3">
                  <span className="text-[#424B45] truncate">{tx.description}</span>
                  <span className={`font-mono font-semibold shrink-0 ${tx.amount_etb < 0 ? 'text-[#DC2626]' : 'text-[#275A39]'}`}>
                    {tx.amount_etb >= 0 ? '+' : ''}
                    {formatMoney(tx.amount_etb, currency, rates)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB: SELLER ANALYTICS & LEAD TRACKING */}
      {subTab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                <span>Storefront Analytics &amp; Lead Conversion</span>
              </h2>
              <p className="text-xs text-[#616B64]">
                Track product views, click-to-call leads, email inquiries, live chats, and price offers.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenChat}
              className="px-4 py-2 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] border border-[#121A15] rounded-lg"
            >
              Open Live Buyer Chat &amp; Offers ({analytics.totalChatThreads})
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs tabular-nums">
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Total Views</span>
              <p className="font-mono text-xl font-semibold mt-1">{analytics.totalViews}</p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Call Clicks</span>
              <p className="font-mono text-xl font-semibold mt-1">{analytics.totalCallClicks}</p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Email Clicks</span>
              <p className="font-mono text-xl font-semibold mt-1">{analytics.totalEmailClicks}</p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Live Chats</span>
              <p className="font-mono text-xl font-semibold mt-1">{analytics.totalChatThreads}</p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Price Offers</span>
              <p className="font-mono text-xl font-semibold mt-1">{analytics.totalOffers}</p>
            </div>
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-4">
              <span className="text-[#616B64]">Conversion Rate</span>
              <p className="font-mono text-xl font-semibold text-[#275A39] mt-1">{analytics.conversionRate}%</p>
            </div>
          </div>

          {/* Pay-Per-Lead Consent, Pricing, Credit Packs & Anti-Fraud */}
          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-[#121A15]">
                  Pay-Per-Lead System (Transparent Pricing &amp; Consent)
                </h3>
                <p className="text-[#525D55]">
                  Standard rate: <strong>{leadBilling?.price_per_lead_etb ?? 75} ETB / qualified lead</strong> (or pre-paid packs).{' '}
                  <strong>Anti-fraud guarantee:</strong> duplicate 24h inquiries and fake/unqualified contacts are automatically flagged &amp; never billed.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleTogglePayPerLeadConsent(!leadBilling?.pay_per_lead_enabled)}
                className={`px-4 py-2 rounded-lg font-semibold ${
                  leadBilling?.pay_per_lead_enabled
                    ? 'bg-[#275A39] text-white'
                    : 'bg-[#F7F7F4] border border-[#DCE0D5] text-[#121A15]'
                }`}
              >
                {leadBilling?.pay_per_lead_enabled ? 'Pay-Per-Lead Consent: OPTED IN' : 'Opt In to Pay-Per-Lead'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="p-3 rounded-lg bg-[#F7F7F4] border border-[#ECEEE7]">
                <span className="text-[#616B64]">Qualified Lead Credits</span>
                <p className="font-mono text-lg font-bold text-[#275A39] mt-0.5">
                  {leadBilling?.lead_credits_balance ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F7F4] border border-[#ECEEE7]">
                <span className="text-[#616B64]">Billed Qualified Leads</span>
                <p className="font-mono text-lg font-bold mt-0.5">{leadBilling?.total_qualified_leads_billed ?? 0}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F7F4] border border-[#ECEEE7]">
                <span className="text-[#616B64]">Consent Status</span>
                <p className="font-mono text-xs font-bold mt-1.5 uppercase">
                  {leadBilling?.consent_accepted_at ? `Verified (${leadBilling.consent_accepted_at.slice(0, 10)})` : 'Not opted in'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#F7F7F4] border border-[#ECEEE7]">
                <span className="text-[#616B64]">Total Lead Spend</span>
                <p className="font-mono text-lg font-bold mt-0.5">
                  {formatMoney(leadBilling?.total_spent_etb ?? 0, currency, rates)}
                </p>
              </div>
            </div>

            <form onSubmit={handlePurchaseLeadPack} className="p-3.5 rounded-xl bg-[#FAF8F3] border border-[#E3DDD0] space-y-2.5">
              <p className="font-semibold text-[#121A15]">Buy Qualified Lead Credit Pack (Telebirr {TELEBIRR_PAYMENT_PHONE} / CBE / Wallet)</p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={leadPackCount}
                  onChange={(e) => setLeadPackCount(e.target.value as '10' | '25' | '60')}
                  className="px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg"
                >
                  <option value="10">10 Qualified Leads (650 ETB)</option>
                  <option value="25">25 Qualified Leads (1,500 ETB)</option>
                  <option value="60">60 Qualified Leads (3,200 ETB)</option>
                </select>
                {!leadPackWallet && (
                  <>
                    <input
                      required
                      value={leadPackRef}
                      onChange={(e) => setLeadPackRef(e.target.value)}
                      placeholder="Telebirr / CBE Ref *"
                      className="px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg"
                    />
                    <input
                      value={leadPackEvidence}
                      onChange={(e) => setLeadPackEvidence(e.target.value)}
                      placeholder="Payment evidence note (optional)"
                      className="px-3 py-2 bg-white border border-[#DCE0D5] rounded-lg"
                    />
                  </>
                )}
                <button type="submit" className="px-4 py-2 bg-[#121A15] text-white rounded-lg font-semibold">
                  {leadPackWallet ? 'Buy from Wallet' : 'Submit Lead Pack Payment'}
                </button>
              </div>
              <label className="inline-flex items-center gap-2 text-[11px] text-[#525D55]">
                <input type="checkbox" checked={leadPackWallet} onChange={(e) => setLeadPackWallet(e.target.checked)} />
                <span>Pay directly from Available Wallet ({formatMoney(wallet?.available_balance_etb || 0, currency, rates)})</span>
              </label>
            </form>

            {leadPurchases.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-semibold text-[#525D55]">Lead Pack Purchase History</p>
                {leadPurchases.map((lp) => (
                  <div key={lp.id} className="flex flex-wrap justify-between gap-2 p-2 rounded bg-[#F7F7F4] border border-[#ECEEE7]">
                    <span>
                      <strong className="font-mono">{lp.receipt_number || lp.purchase_uid}</strong> · {lp.credits_count} credits · Ref: {lp.payment_reference}
                    </span>
                    <span className="font-mono uppercase font-semibold">
                      {formatMoney(lp.amount_etb, currency, rates)} · {lp.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3 text-xs">
            <h3 className="font-display text-base font-semibold">
              Tracked Buyer Leads, Quality &amp; Conversion Status ({leads.length})
            </h3>
            {leads.length === 0 ? (
              <p className="text-[#616B64]">No tracked call, email, WhatsApp, or chat leads yet.</p>
            ) : (
              <div className="divide-y divide-[#ECEEE7]">
                {leads.map((ld) => (
                  <div key={ld.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-[#121A15]">
                        {ld.product_title}{' '}
                        {ld.lead_uid ? <span className="font-mono text-[11px] text-[#5C665F]">({ld.lead_uid})</span> : null}
                      </p>
                      <p className="text-[#616B64]">
                        {ld.contact_info || 'Visitor session'} ·{' '}
                        <span
                          className={`font-semibold uppercase ${
                            ld.quality_status === 'qualified' ? 'text-[#275A39]' : 'text-[#B45309]'
                          }`}
                        >
                          {ld.quality_status || 'qualified'}
                        </span>
                        {ld.is_billable ? ` · Billed ${ld.billed_etb || 75} ETB` : ' · 0 ETB charged'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-[#EFF1EA] rounded uppercase font-semibold">{ld.channel}</span>
                      <select
                        value={ld.lead_status || 'new'}
                        onChange={(e) => handleUpdateLeadStatus(ld.id, e.target.value)}
                        aria-label="Update lead status"
                        className="px-2 py-1 bg-[#F7F7F4] border border-[#DCE0D5] rounded text-[11px] font-medium"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="converted">Converted (Sale)</option>
                        <option value="disputed_unqualified">Dispute / Refund Unqualified</option>
                      </select>
                      <span className="text-[10px] font-mono text-[#848E87]">{ld.created_at.slice(0, 16)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: SPLIT SELLER ORDERS */}
      {subTab === 'orders' && (
        <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold">
            Incoming Seller Fulfillment Orders ({sellerOrders.length})
          </h2>
          {sellerOrders.length === 0 ? (
            <p className="text-xs text-[#616B64]">No customer orders assigned to your store yet.</p>
          ) : (
            <div className="space-y-4">
              {sellerOrders.map((so) => (
                <div key={so.id} className="p-4 bg-[#F7F7F4] border border-[#E4E6DF] rounded-xl text-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold text-sm text-[#121A15]">
                        {so.seller_order_number}
                      </span>
                      <span className="text-[#616B64] ml-2">
                        (Master: {so.order_number})
                      </span>
                    </div>
                    <span className="px-2.5 py-0.5 bg-white border border-[#DCE0D5] rounded font-semibold uppercase">
                      {so.fulfillment_status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="text-[#424B45]">
                    Buyer: <strong>{so.buyer_name}</strong> ({so.buyer_phone}) · {so.delivery_city}, {so.delivery_address} · Payment:{' '}
                    <strong>{(so.payment_status || 'pending').replace('_', ' ')}</strong>
                  </p>

                  <div className="bg-white border border-[#ECEEE7] rounded-lg p-3 space-y-1">
                    {so.items.map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span>
                          {it.product_title} × {it.quantity}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(it.unit_price_etb * it.quantity, currency, rates)}
                        </span>
                      </div>
                    ))}
                    <div className="border-t border-[#ECEEE7] pt-1.5 mt-1.5 flex flex-wrap justify-between gap-2 font-mono tabular-nums text-[11px] text-[#525D55]">
                      <span>Subtotal: {formatMoney(so.subtotal_etb, currency, rates)}</span>
                      <span>Commission ({Math.round(so.commission_rate * 100)}%): -{formatMoney(so.commission_etb, currency, rates)}</span>
                      <strong className="text-[#121A15]">Net Seller Payout: {formatMoney(so.net_seller_etb, currency, rates)}</strong>
                    </div>
                  </div>

                  {!['delivered', 'cancelled', 'refunded'].includes(so.fulfillment_status) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        value={trackingNotes[so.id] ?? so.tracking_note ?? ''}
                        onChange={(e) =>
                          setTrackingNotes((prev) => ({ ...prev, [so.id]: e.target.value }))
                        }
                        placeholder="Delivery courier / tracking note..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-[#DCE0D5] rounded-md"
                      />
                      {so.fulfillment_status === 'pending_acceptance' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSellerOrderUpdate(so.id, 'accepted')}
                            className="px-3 py-1.5 bg-[#275A39] text-white rounded-md font-semibold"
                          >
                            Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSellerOrderUpdate(so.id, 'cancelled')}
                            className="px-3 py-1.5 bg-[#DC2626] text-white rounded-md font-semibold"
                          >
                            Reject / Cancel
                          </button>
                        </>
                      )}
                      {so.fulfillment_status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => handleSellerOrderUpdate(so.id, 'processing')}
                          className="px-3 py-1.5 bg-[#121A15] text-white rounded-md font-semibold"
                        >
                          Mark Processing
                        </button>
                      )}
                      {['accepted', 'processing'].includes(so.fulfillment_status) && (
                        <button
                          type="button"
                          onClick={() => handleSellerOrderUpdate(so.id, 'shipped')}
                          className="px-3 py-1.5 bg-[#121A15] text-white rounded-md font-semibold"
                        >
                          Mark Shipped
                        </button>
                      )}
                      {['processing', 'shipped'].includes(so.fulfillment_status) && (
                        <button
                          type="button"
                          onClick={() => handleSellerOrderUpdate(so.id, 'delivered')}
                          className="px-3 py-1.5 bg-[#275A39] text-white rounded-md font-semibold"
                        >
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: CUSTOMER INQUIRIES & WHOLESALE RFQs */}
      {subTab === 'inquiries' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              <span>Customer Product Inquiries ({inquiries.length})</span>
            </h2>
            {inquiries.length === 0 ? (
              <p className="text-xs text-[#616B64]">No customer messages yet.</p>
            ) : (
              inquiries.map((inq) => (
                <div key={inq.id} className="p-3.5 bg-[#F7F7F4] border border-[#E4E6DF] rounded-lg text-xs space-y-2">
                  <div className="flex justify-between font-semibold">
                    <span>{inq.product_title}</span>
                    <span className="uppercase">{inq.status}</span>
                  </div>
                  <p className="text-[#525D55]">
                    <strong>{inq.buyer_name}</strong> ({inq.buyer_contact}): &ldquo;{inq.message}&rdquo;
                  </p>
                  {inq.seller_reply ? (
                    <p className="text-[#275A39] bg-white p-2 rounded border border-[#DCE0D5]">
                      Your reply: {inq.seller_reply}
                    </p>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        value={replyTexts[inq.id] || ''}
                        onChange={(e) => setReplyTexts((prev) => ({ ...prev, [inq.id]: e.target.value }))}
                        placeholder="Write reply..."
                        className="flex-1 px-2.5 py-1.5 bg-white border border-[#DCE0D5] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => handleReplyInquiry(inq.id)}
                        className="px-3 py-1.5 bg-[#121A15] text-white rounded font-semibold"
                      >
                        Reply
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold">Wholesale RFQs ({myRfqs.length})</h2>
            {myRfqs.length === 0 ? (
              <p className="text-xs text-[#616B64]">No wholesale quotation requests yet.</p>
            ) : (
              myRfqs.map((rfq) => (
                <div key={rfq.id} className="p-3.5 bg-[#F7F7F4] border border-[#E4E6DF] rounded-lg text-xs space-y-2">
                  <div className="flex justify-between font-semibold">
                    <span>{rfq.company_name}</span>
                    <span className="uppercase">{rfq.status}</span>
                  </div>
                  <p className="text-[#525D55]">
                    {rfq.product_title} · Qty: {rfq.quantity} · Target: {rfq.target_price_etb} ETB ({rfq.destination_country})
                  </p>
                  {rfq.status === 'open' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        type="number"
                        min={1}
                        value={rfqQuotes[rfq.id]?.price ?? String(rfq.target_price_etb || '')}
                        onChange={(e) =>
                          setRfqQuotes((prev) => ({
                            ...prev,
                            [rfq.id]: { price: e.target.value, notes: prev[rfq.id]?.notes || '' },
                          }))
                        }
                        placeholder="Unit Price ETB"
                        className="w-28 px-2 py-1 bg-white border border-[#DCE0D5] rounded font-mono"
                      />
                      <input
                        value={rfqQuotes[rfq.id]?.notes ?? ''}
                        onChange={(e) =>
                          setRfqQuotes((prev) => ({
                            ...prev,
                            [rfq.id]: {
                              price: prev[rfq.id]?.price ?? String(rfq.target_price_etb || ''),
                              notes: e.target.value,
                            },
                          }))
                        }
                        placeholder="Lead time / shipping terms"
                        className="flex-1 px-2 py-1 bg-white border border-[#DCE0D5] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuoteRfq(rfq.id, rfq.target_price_etb || 2000)}
                        className="px-3 py-1 bg-[#121A15] text-white rounded font-medium"
                      >
                        Send Quote
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB: TRANSPARENT COMMISSION STATEMENTS & REFERRAL LINKS */}
      {subTab === 'commissions' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E6DF] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E4E6DF] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold">Platform Sales Commission Statements</h2>
                <p className="text-xs text-[#616B64]">
                  Commissions settle from Pending to Earned only after order delivery AND payment verification. Cancelled/refunded orders are voided cleanly.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums">
                Settled Commission Fees: {formatMoney(metrics.totalCommissionEtb, currency, rates)}
              </span>
            </div>
            {commissions.length === 0 ? (
              <p className="p-6 text-xs text-[#616B64]">No commission statements recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E6DF] bg-[#F7F7F4] text-[#5C665F]">
                      <th className="py-2.5 px-4 font-medium">Seller Order</th>
                      <th className="py-2.5 px-4 font-medium text-right">Gross Sales</th>
                      <th className="py-2.5 px-4 font-medium text-right">Rate</th>
                      <th className="py-2.5 px-4 font-medium text-right">Platform Fee</th>
                      <th className="py-2.5 px-4 font-medium text-right">Net Payout</th>
                      <th className="py-2.5 px-4 font-medium">Settlement Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEEE7]">
                    {commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 px-4 font-mono font-semibold">{c.seller_order_number}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {formatMoney(c.gross_amount_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          {Math.round(c.commission_rate * 100)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#616B64]">
                          -{formatMoney(c.commission_amount_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#275A39]">
                          {formatMoney(c.net_payout_etb, currency, rates)}
                        </td>
                        <td className="py-3 px-4 uppercase font-medium">{c.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Unique Referral Links & Owed/Paid Referral Commissions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold">Referral Links Generator (?ref=...)</h3>
                <p className="text-[#616B64]">
                  Generate trackable referral links for your products. Orders attributed to a link earn commission only after verified payment AND completed delivery.
                </p>
              </div>
              <form onSubmit={handleCreateReferralLink} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={refProductId}
                  onChange={(e) => setRefProductId(e.target.value)}
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                >
                  <option value="">Entire Storefront</option>
                  {myProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <input
                  value={refLabel}
                  onChange={(e) => setRefLabel(e.target.value)}
                  placeholder="Campaign label (e.g. Telegram Promo)"
                  className="px-3 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    max={15}
                    step="0.5"
                    value={refRatePct}
                    onChange={(e) => setRefRatePct(e.target.value)}
                    placeholder="%"
                    className="w-16 px-2 py-2 bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg font-mono"
                  />
                  <button type="submit" className="flex-1 px-3 py-2 bg-[#121A15] text-white rounded-lg font-semibold">
                    Create Link
                  </button>
                </div>
              </form>

              {referralLinks.length === 0 ? (
                <p className="text-[#616B64]">No referral links created yet.</p>
              ) : (
                <div className="divide-y divide-[#ECEEE7]">
                  {referralLinks.map((rl) => {
                    const url = `${window.location.origin}/${rl.product_id ? `product/${rl.product_id}` : ''}?ref=${encodeURIComponent(rl.code)}`;
                    return (
                      <div key={rl.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#121A15]">
                            {rl.label} <span className="font-mono text-[11px] text-[#275A39]">({rl.code})</span>
                          </p>
                          <p className="text-[11px] text-[#616B64] font-mono">
                            {rl.clicks} clicks · {rl.orders_count} orders · {formatMoney(rl.delivered_sales_etb, currency, rates)} delivered ·{' '}
                            {Math.round(rl.commission_rate * 100)}% fee
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(url).catch(() => {});
                            onNotify(`Copied ${rl.code} link!`);
                          }}
                          className="px-2.5 py-1 bg-[#EFF1EA] border border-[#DCE0D5] rounded font-semibold"
                        >
                          Copy ?ref= Link
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-white border border-[#E4E6DF] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold">
                  Referral Commissions (Owed vs Paid)
                </h3>
                <span className="font-mono text-[11px] font-semibold">
                  Owed:{' '}
                  {formatMoney(
                    referralCommissions
                      .filter((r) => r.status === 'owed')
                      .reduce((s, r) => s + Number(r.commission_etb || 0), 0),
                    currency,
                    rates
                  )}{' '}
                  · Paid:{' '}
                  {formatMoney(
                    referralCommissions
                      .filter((r) => r.status === 'paid')
                      .reduce((s, r) => s + Number(r.commission_etb || 0), 0),
                    currency,
                    rates
                  )}
                </span>
              </div>
              {referralCommissions.length === 0 ? (
                <p className="text-[#616B64]">No referral commissions tracked yet.</p>
              ) : (
                <div className="divide-y divide-[#ECEEE7]">
                  {referralCommissions.map((rc) => (
                    <div key={rc.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-mono font-semibold">{rc.order_number}</p>
                        <p className="text-[11px] text-[#616B64]">
                          Ref: {rc.referral_code} · Order Total {formatMoney(rc.order_total_etb, currency, rates)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-semibold text-[#275A39]">
                          {formatMoney(rc.commission_etb, currency, rates)}
                        </p>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#EFF1EA]">
                          {rc.status.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
