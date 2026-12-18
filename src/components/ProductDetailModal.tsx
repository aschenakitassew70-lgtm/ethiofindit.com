import {
  AlertTriangle,
  Award,
  BadgeCheck,
  Bell,
  Camera,
  Check,
  ExternalLink,
  Flag,
  Globe,
  Handshake,
  Heart,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  ADMIN_ROUTING_PHONE,
  buildProductOrderMessage,
  formatMoney,
  formatPriceOrCall,
  getSafeImageUrl,
  openDirectChat,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
} from '../lib/i18n';
import { getAnalyticsSessionId, trackFirstPartyAndGa4Event } from '../lib/analytics';
import { saveCloudOrder } from '../services/firestoreMarketplace';
import type {
  CurrencyCode,
  ItemsDesignAssetPack,
  LanguageCode,
  MarketplaceUser,
  Product,
  Review,
} from '../types/marketplace';
import { ItemsDesignAgentCorner, svgToSafeDataUri } from './ItemsDesignAgentCorner';

interface ProductDetailModalProps {
  product: Product | null;
  language?: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  onClose: () => void;
  onAddToCart: (p: Product, qty: number) => void;
  onSelectRelated: (p: Product) => void;
  onOpenChat: (p: Product) => void;
  onSmartBargain?: (p: Product, qty: number) => void;
  isSaved?: boolean;
  onToggleWishlist?: (id: number) => void;
  onOpenEarnWithFindit?: () => void;
  onNotify: (msg: string) => void;
}

export function ProductDetailModal({
  product,
  language = 'en',
  currency,
  rates,
  user,
  authToken,
  onClose,
  onAddToCart,
  onSelectRelated,
  onOpenChat,
  onSmartBargain,
  isSaved = false,
  onToggleWishlist,
  onOpenEarnWithFindit,
  onNotify,
}: ProductDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [bundleData, setBundleData] = useState<{
    bundleItems: Product[];
    bundleOriginalEtb: number;
    bundleDiscountEtb: number;
    bundleTotalEtb: number;
    savingsPercent: number;
  } | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [showInquiry, setShowInquiry] = useState(false);
  const [inqName, setInqName] = useState('');
  const [inqContact, setInqContact] = useState('');
  const [inqMessage, setInqMessage] = useState('');
  const [showIntlOrder, setShowIntlOrder] = useState(false);
  const [intlEmail, setIntlEmail] = useState('');
  const [intlCountry, setIntlCountry] = useState('United States');
  const [intlQty, setIntlQty] = useState(1);
  const [intlNotes, setIntlNotes] = useState('');
  const [intlSubmitting, setIntlSubmitting] = useState(false);
  const [showRfq, setShowRfq] = useState(false);
  const [rfqCompany, setRfqCompany] = useState('');
  const [rfqPhone, setRfqPhone] = useState('');
  const [rfqQty, setRfqQty] = useState(10);
  const [rfqTargetPrice, setRfqTargetPrice] = useState(0);
  const [rfqCountry, setRfqCountry] = useState('Ethiopia');
  const [rfqNotes, setRfqNotes] = useState('');
  const [showReport, setShowReport] = useState(false);
  const [reportType, setReportType] = useState<'product_report' | 'fraud_report'>('product_report');
  const [reportReason, setReportReason] = useState('Misleading listing details');
  const [imgFailed, setImgFailed] = useState(false);
  const [shippingDest, setShippingDest] = useState('Addis Ababa, Ethiopia');
  const [alertContact, setAlertContact] = useState('');
  const [alertBudget, setAlertBudget] = useState('');
  const [alertSubmitting, setAlertSubmitting] = useState(false);
  const [alertSaved, setAlertSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [lastInquiryReceipt, setLastInquiryReceipt] = useState<{ inquiryUid: string; qualityStatus: string } | null>(null);
  const [referralLinkUrl, setReferralLinkUrl] = useState<string | null>(null);
  const [generatingRef, setGeneratingRef] = useState(false);
  const [designAssets, setDesignAssets] = useState<ItemsDesignAssetPack | null>(null);
  const [designPreviewEnabled, setDesignPreviewEnabled] = useState(false);
  const [sellerStats, setSellerStats] = useState<{
    activeListings: number;
    completedOrders: number;
    inquiryCount: number;
    repliedCount: number;
    responseRatePct: number | null;
    memberSince: string | null;
    sellerVerified: boolean;
  } | null>(null);
  const [priceHistory, setPriceHistory] = useState<
    Array<{ old_price_etb: number; new_price_etb: number; created_at: string }>
  >([]);

  useEffect(() => {
    if (user) {
      setInqName((p) => p || user.name);
      setInqContact((p) => p || user.phone || user.email);
      setIntlEmail((p) => p || user.email);
      setAlertContact((p) => p || user.phone || user.email);
    }
  }, [user]);

  useEffect(() => {
    if (!product) return;
    setQty(1);
    setIntlQty(1);
    setShowIntlOrder(false);
    setActivePhotoIndex(0);
    setImgFailed(false);
    setDesignAssets(null);
    setDesignPreviewEnabled(false);
    setRfqQty(Math.max(5, product.moq || 5));
    setRfqTargetPrice(product.wholesale_price_etb || Math.round(product.price_etb * 0.8));

    setBundleData(null);
    setSellerStats(null);
    setPriceHistory([]);
    fetch(`/api/products/${product.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.reviews)) setReviews(data.reviews);
        if (Array.isArray(data.related)) setRelated(data.related);
        if (data.sellerStats) setSellerStats(data.sellerStats);
        if (Array.isArray(data.priceHistory)) setPriceHistory(data.priceHistory);
      })
      .catch(() => {});

    fetch(`/api/recommendations/bundle/${product.id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.bundleItems) && d.bundleItems.length > 0) {
          setBundleData(d);
        }
      })
      .catch(() => {});

    setAlertSaved(false);
    setCopiedLink(false);
    setLastInquiryReceipt(null);
    setReferralLinkUrl(null);

    trackFirstPartyAndGa4Event({
      sessionId: getAnalyticsSessionId(),
      authToken,
      eventType: 'view_item',
      productId: product.id,
      productTitle: product.title,
      categorySlug: product.category_slug,
      city: product.city,
      country: product.country,
      priceEtb: product.price_etb,
      brandTag: product.brand,
      sellerIdTarget: product.seller_id,
    });

    const prevTitle = document.title;
    const setMeta = (selector: string, val: string) => {
      const el = document.querySelector(selector) as HTMLMetaElement | null;
      const prev = el?.getAttribute('content') || '';
      if (el && val) el.setAttribute('content', val);
      return { el, prev };
    };

    const priceLabel =
      Number(product.price_etb) > 0
        ? `${Math.round(product.price_etb).toLocaleString('en-US')} ETB`
        : 'Call for Price / ዋጋ ለማወቅ ይደውሉ';
    const nextTitle = `${product.title}${product.title_am ? ` | ${product.title_am}` : ''} — ${priceLabel} | FINDIT ETHIO`;
    const nextDesc = `${product.title} (${priceLabel}) in ${product.city}. ${product.description}`.slice(0, 240);
    const absImg = getSafeImageUrl(product.image_url);
    const fullImg = absImg
      ? absImg.startsWith('http')
        ? absImg
        : `${window.location.origin}${absImg}`
      : '';

    document.title = nextTitle;
    const metaRestore = [
      setMeta('meta[name="description"]', nextDesc),
      setMeta('meta[property="og:title"]', nextTitle),
      setMeta('meta[property="og:description"]', nextDesc),
      setMeta('meta[property="og:image"]', fullImg),
      setMeta('meta[name="twitter:title"]', nextTitle),
      setMeta('meta[name="twitter:description"]', nextDesc),
    ];

    const ldScript = document.createElement('script');
    ldScript.type = 'application/ld+json';
    ldScript.id = 'findit-product-jsonld';
    const ldPayload: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: product.description,
      sku: product.sku,
      brand: { '@type': 'Brand', name: product.brand || 'FINDIT ETHIO' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'ETB',
        price: product.price_etb,
        availability:
          product.is_digital || product.stock > 0
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
    };
    if (fullImg) ldPayload.image = fullImg;
    ldScript.text = JSON.stringify(ldPayload);
    document.head.appendChild(ldScript);

    return () => {
      document.title = prevTitle;
      for (const m of metaRestore) {
        if (m.el) m.el.setAttribute('content', m.prev);
      }
      const existing = document.getElementById('findit-product-jsonld');
      if (existing) existing.remove();
    };
  }, [product]);

  if (!product) return null;

  const displayTitle = language === 'am' && product.title_am ? product.title_am : product.title;
  const displayDesc =
    language === 'am' && product.description_am ? product.description_am : product.description;

  const isFeatured =
    Boolean(product.is_featured) ||
    product.promotion_tier === 'top_category' ||
    product.promotion_tier === 'highlight';

  const gallery =
    product.images && product.images.length > 0
      ? product.images.map((im) => getSafeImageUrl(im.image_url)).filter(Boolean)
      : getSafeImageUrl(product.image_url)
        ? [getSafeImageUrl(product.image_url)]
        : [];
  const safeImg = gallery[activePhotoIndex] || gallery[0] || '';

  const effectiveUnitPrice =
    product.wholesale_price_etb && product.moq > 1 && qty >= product.moq
      ? product.wholesale_price_etb
      : product.price_etb;

  const shippingEstimateEtb = product.is_digital
    ? 0
    : shippingDest.includes('Addis Ababa')
      ? effectiveUnitPrice * qty >= 8000
        ? 0
        : 150
      : shippingDest.includes('Ethiopia')
        ? 320
        : shippingDest.includes('Kenya')
          ? 2400
          : 4500;

  async function handleInternationalOrderSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setIntlSubmitting(true);
    try {
      const res = await fetch('/api/orders/international-inquiry', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          productId: product.id,
          buyerEmail: intlEmail,
          shippingCountry: intlCountry,
          quantity: intlQty,
          notes: intlNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not submit international delivery request.');
        return;
      }

      // Sync international order to Cloud Firestore
      try {
        await saveCloudOrder({
          order_number: `INTL-${Date.now().toString().slice(-6)}`,
          buyer_name: intlEmail.split('@')[0] || 'International Buyer',
          buyer_phone: 'N/A',
          buyer_email: intlEmail,
          delivery_city: intlCountry,
          delivery_country: intlCountry,
          delivery_address: intlNotes || `International Air Delivery to ${intlCountry}`,
          total_etb: (product.price_etb || 0) * intlQty,
          items: [
            {
              product_id: product.id,
              product_title: product.title,
              quantity: intlQty,
              unit_price_etb: product.price_etb || 0,
            },
          ],
        });
      } catch (cloudErr) {
        console.warn('Cloud order sync notice:', cloudErr);
      }

      setShowIntlOrder(false);
      setIntlNotes('');
      trackFirstPartyAndGa4Event({
        sessionId: getAnalyticsSessionId(),
        authToken,
        eventType: 'generate_lead',
        productId: product.id,
        productTitle: product.title,
        categorySlug: product.category_slug,
        city: product.city,
        country: intlCountry,
        priceEtb: (product.price_etb || 0) * intlQty,
        channel: 'international_inquiry',
      });
      onNotify(`International shipping request sent for ${intlCountry}. Confirmation queued.`);
    } finally {
      setIntlSubmitting(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onNotify('Sign in to post a review.');
      return;
    }
    const res = await fetch(`/api/products/${product!.id}/reviews`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ rating, comment }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not submit review.');
      return;
    }
    setReviews((prev) => [data.review, ...prev]);
    setComment('');
    onNotify('Review published.');
  }

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        productId: product!.id,
        buyerName: inqName,
        buyerContact: inqContact,
        message: inqMessage,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not send inquiry.');
      return;
    }
    setInqMessage('');
    setShowInquiry(false);
    if (data.inquiryUid) {
      setLastInquiryReceipt({
        inquiryUid: data.inquiryUid,
        qualityStatus: data.qualityStatus || 'qualified',
      });
    }
    trackFirstPartyAndGa4Event({
      sessionId: getAnalyticsSessionId(),
      authToken,
      eventType: 'generate_lead',
      productId: product!.id,
      productTitle: product!.title,
      categorySlug: product!.category_slug,
      city: product!.city,
      priceEtb: product!.price_etb,
      sellerIdTarget: product!.seller_id,
      channel: 'inquiry',
    });
    onNotify(
      data.inquiryUid
        ? `Inquiry sent (${data.inquiryUid}) directly to seller dashboard.`
        : 'Inquiry sent directly to seller dashboard.'
    );
  }

  async function handleRfqSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/rfqs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        productId: product!.id,
        companyName: rfqCompany,
        contactPhone: rfqPhone,
        contactEmail: user?.email || '',
        quantity: rfqQty,
        targetPriceEtb: rfqTargetPrice,
        destinationCountry: rfqCountry,
        notes: rfqNotes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'RFQ failed.');
      return;
    }
    setShowRfq(false);
    trackFirstPartyAndGa4Event({
      sessionId: getAnalyticsSessionId(),
      authToken,
      eventType: 'generate_lead',
      productId: product!.id,
      productTitle: product!.title,
      categorySlug: product!.category_slug,
      city: product!.city,
      country: rfqCountry,
      priceEtb: rfqTargetPrice * rfqQty,
      sellerIdTarget: product!.seller_id,
      channel: 'wholesale_rfq',
    });
    onNotify('Wholesale RFQ sent to supplier.');
  }

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/disputes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        type: reportType,
        targetId: product!.id,
        reason: reportReason,
        details: `Reported product #${product!.id} (${product!.title})`,
      }),
    });
    if (res.ok) {
      setShowReport(false);
      onNotify('Report logged for Trust & Safety review.');
    }
  }

  async function handleAffiliateRedirect() {
    const res = await fetch(`/api/products/${product!.id}/affiliate-click`, { method: 'POST' });
    const data = await res.json();
    if (res.ok && data.redirectUrl) {
      window.open(data.redirectUrl, '_blank', 'noopener,noreferrer');
    }
  }

  function trackLead(channel: 'call' | 'email' | 'whatsapp' | 'chat') {
    if (!product) return;
    const sessionId = getAnalyticsSessionId();
    trackFirstPartyAndGa4Event({
      sessionId,
      authToken,
      eventType: channel === 'whatsapp' ? 'whatsapp_click' : 'contact_seller',
      productId: product.id,
      productTitle: product.title,
      categorySlug: product.category_slug,
      city: product.city,
      priceEtb: product.price_etb,
      sellerIdTarget: product.seller_id,
      channel,
    });
    fetch('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        productId: product.id,
        channel,
        contactInfo: user?.phone || user?.email || '',
      }),
    }).catch(() => {});
  }

  function handleAddBundleToCart() {
    if (!product || !bundleData) return;
    onAddToCart(product, 1);
    for (const item of bundleData.bundleItems) {
      onAddToCart(item, 1);
    }
    onNotify(`Added ${1 + bundleData.bundleItems.length} bundle items to cart.`);
    onClose();
  }

  const isCallForPrice = Number(product.price_etb) <= 0;
  const shareUrl = `${window.location.origin}/product/${encodeURIComponent(product.slug || product.sku || String(product.id))}`;

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify(`Copied shareable link: ${shareUrl}`);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      onNotify(shareUrl);
    }
  }

  async function handleGenerateReferralLink() {
    if (!product) return;
    if (!authToken) {
      onNotify('Sign in to generate your personal commission referral link.');
      return;
    }
    setGeneratingRef(true);
    try {
      const res = await fetch('/api/referrals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ productId: product.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not generate referral link.');
        return;
      }
      const nextUrl = data.shareUrl || `${shareUrl}?ref=${data.link?.code}`;
      setReferralLinkUrl(nextUrl);
      try {
        await navigator.clipboard.writeText(nextUrl);
      } catch {
        // ignore clipboard denial
      }
      onNotify(`Referral link ready (${data.link?.code}) & copied to clipboard!`);
    } finally {
      setGeneratingRef(false);
    }
  }

  async function handleBuyerAlertSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product || !alertContact.trim()) return;
    setAlertSubmitting(true);
    try {
      const res = await fetch('/api/buyer-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productSku: product.sku,
          categorySlug: product.category_slug,
          contact: alertContact.trim(),
          maxBudgetEtb: alertBudget.trim() ? Number(alertBudget) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not save alert.');
        return;
      }
      setAlertSaved(true);
      trackFirstPartyAndGa4Event({
        sessionId: getAnalyticsSessionId(),
        authToken,
        eventType: 'generate_lead',
        productId: product.id,
        productTitle: product.title,
        categorySlug: product.category_slug,
        city: product.city,
        priceEtb: product.price_etb,
        channel: 'buyer_alert',
      });
      onNotify('Alert saved! We will notify you when similar items arrive.');
    } finally {
      setAlertSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl text-[#121A15] dark:text-[#F1F5F2]">
        {/* Dedicated Right-Side Top-Corner UI/UX Graphic Design AI Agent (Items Page Exclusive) */}
        <ItemsDesignAgentCorner
          product={product}
          language={language}
          activeAssets={designAssets}
          previewEnabled={designPreviewEnabled}
          onTogglePreview={setDesignPreviewEnabled}
          onAssetsGenerated={setDesignAssets}
          onNotify={onNotify}
        />

        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#141D18]/95 backdrop-blur-md border-b border-[#E4E6DF] dark:border-[#24322A] px-6 py-4 flex items-center justify-between gap-2">
          <div className="text-xs text-[#616B64] dark:text-[#A3B1A8] flex items-center gap-2 truncate">
            <span>{product.category_name || product.category_slug}</span>
            <span aria-hidden="true">/</span>
            <span className="font-mono">{product.sku}</span>
            {isFeatured && (
              <span className="inline-flex items-center gap-1 bg-amber-400 text-[#121A15] text-[10px] font-bold px-2 py-0.5 rounded-full">
                <Award className="w-3 h-3" />
                <span>Featured</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleWishlist && (
              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isSaved
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#E2BC5B] dark:text-[#0C120F] border-[#0F291E]'
                    : 'bg-[#F4EFE6] dark:bg-[#1E2A23] text-[#0F291E] dark:text-[#FAF8F3] border-[#DDD5C4] dark:border-[#24342C]'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                <span className="hidden sm:inline">{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            )}
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${product.title} — ${formatMoney(product.price_etb, currency, rates)} on Ethio Find It\n${shareUrl}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1FA855] text-white hover:brightness-95"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">WhatsApp Share</span>
            </a>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F4EFE6] dark:bg-[#1E2A23] text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] hover:bg-[#EFEAE0]"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#1FA855]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedLink ? 'Link Copied' : 'Share Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="relative p-6 space-y-8">
          {/* Independent Subtle SVG Background Texture Overlay */}
          {designAssets && designPreviewEnabled && designAssets.backgroundTexture.svgPatternMarkup && (
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-65"
              style={{
                backgroundImage: `url("${svgToSafeDataUri(designAssets.backgroundTexture.svgPatternMarkup)}")`,
                backgroundRepeat: 'repeat',
                backgroundSize: '52px 52px',
              }}
            />
          )}

          {/* Quick-View Gallery & Dual-Channel Commerce Controls */}
          <div className="relative grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 space-y-3">
              <div className="relative aspect-[4/3]">
                <div
                  className="w-full h-full rounded-2xl overflow-hidden bg-[#EFF1EA] dark:bg-[#1B2620] border border-[#E4E6DF] dark:border-[#24322A] transition-all duration-300"
                  style={
                    designAssets && designPreviewEnabled && designAssets.organicImageMask.clipPathCss
                      ? { clipPath: designAssets.organicImageMask.clipPathCss }
                      : undefined
                  }
                >
                  {safeImg && !imgFailed ? (
                    <img
                      src={safeImg}
                      alt={product.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F291E] via-[#173D2D] to-[#0A1A13] text-[#FAF8F3] space-y-3">
                      {product.category_slug === 'automotive-motorcycle' || product.category_slug === 'vehicles' ? (
                        <svg viewBox="0 0 220 90" className="w-44 h-20 opacity-95" fill="none" aria-hidden="true">
                          <circle cx="46" cy="64" r="20" stroke="#C59B38" strokeWidth="3" />
                          <circle cx="174" cy="64" r="20" stroke="#C59B38" strokeWidth="3" />
                          <path d="M46 64L84 32L134 28L164 46L174 64M84 32L102 64H144L134 28" stroke="#FAF8F3" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M128 20L154 24L168 38" stroke="#5BD9A7" strokeWidth="2.2" strokeLinecap="round" />
                        </svg>
                      ) : (
                        <Package className="w-10 h-10 text-[#C59B38]" />
                      )}
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-semibold">
                          <Camera className="w-3.5 h-3.5" />
                          Seller Photos Pending Verification
                        </span>
                        <p className="text-xs text-[#D4DED8] line-clamp-1">{product.title}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowInquiry(true);
                          setInqMessage(
                            `Please send verified real photos (front, side, odometer/VIN plate, and close-ups) of ${product.title} (${product.sku}).`
                          );
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-[#C59B38] text-[#0C120F] text-xs font-bold hover:brightness-105"
                      >
                        Request Real Photos from Seller
                      </button>
                    </div>
                  )}
                </div>

                {/* Independent Floating Vector Callout Badge */}
                {designAssets && designPreviewEnabled && designAssets.floatingCalloutBadge.svgMarkup && (
                  <div className="absolute top-3 left-3 z-10 pointer-events-none drop-shadow-md">
                    <img
                      src={svgToSafeDataUri(designAssets.floatingCalloutBadge.svgMarkup)}
                      alt={designAssets.floatingCalloutBadge.title}
                      className="h-11 w-auto object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Independent Cohesive SVG Feature Icons Strip */}
              {designAssets && designPreviewEnabled && designAssets.featureIcons.length > 0 && (
                <div className="grid grid-cols-3 gap-2 pt-0.5">
                  {designAssets.featureIcons.map((ic) => (
                    <div
                      key={ic.id}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#FAF8F3]/95 dark:bg-[#19231E]/95 border border-[#C59B38]/35 text-[11px] font-medium text-[#0F291E] dark:text-[#FAF8F3]"
                    >
                      <img
                        src={svgToSafeDataUri(ic.svgMarkup)}
                        alt={ic.label}
                        className="w-5 h-5 shrink-0 object-contain"
                      />
                      <span className="truncate">{ic.label}</span>
                    </div>
                  ))}
                </div>
              )}

              {gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {gallery.map((gUrl, idx) => (
                    <button
                      key={`${gUrl}-${idx}`}
                      type="button"
                      onClick={() => {
                        setActivePhotoIndex(idx);
                        setImgFailed(false);
                      }}
                      className={`w-16 h-12 rounded-xl overflow-hidden border shrink-0 ${
                        activePhotoIndex === idx
                          ? 'border-[#0F291E] dark:border-[#E2BC5B] ring-1 ring-[#0F291E] dark:ring-[#E2BC5B]'
                          : 'border-[#DDD5C4] dark:border-[#24342C]'
                      }`}
                    >
                      <img src={gUrl} alt={`${product.title} view ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="md:col-span-6 space-y-4">
              <div className="text-xs text-[#5C665F] dark:text-[#A3B1A8] flex flex-wrap items-center gap-2">
                <span>
                  {product.brand}
                  {product.model ? ` · ${product.model}` : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {product.city}, {product.country}
                </span>
                <span aria-hidden="true">·</span>
                <span>{product.condition}</span>
                {product.seller_verified ? (
                  <span className="inline-flex items-center gap-1 text-[#0F291E] dark:text-[#E2BC5B] font-semibold">
                    <BadgeCheck className="w-3.5 h-3.5" />
                    <span>Verified Seller</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 font-semibold">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Pending Seller Verification</span>
                  </span>
                )}
                {product.claims_verified === false && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-semibold">
                    Claims Pending Seller Confirmation
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl font-bold text-[#161A18] dark:text-[#FAF8F3] leading-tight">
                {displayTitle}
              </h2>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#525D55] dark:text-[#A3B1A8]">
                <span>
                  Sold by:{' '}
                  <button
                    type="button"
                    onClick={() => {
                      trackFirstPartyAndGa4Event({
                        sessionId: getAnalyticsSessionId(),
                        authToken,
                        eventType: 'seller_profile_view',
                        productId: product.id,
                        productTitle: product.title,
                        categorySlug: product.category_slug,
                        city: product.city,
                        sellerIdTarget: product.seller_id,
                      });
                      onNotify(
                        sellerStats?.memberSince
                          ? `${product.seller_name} · Verified since ${sellerStats.memberSince.slice(0, 10)}`
                          : `Viewing storefront trust summary for ${product.seller_name}`
                      );
                    }}
                    className="font-semibold text-[#161A18] dark:text-[#FAF8F3] underline decoration-[#C59B38]/60 underline-offset-2 hover:text-[#9E7823] dark:hover:text-[#E2BC5B]"
                  >
                    {product.seller_name}
                  </button>
                </span>
                {sellerStats?.memberSince && (
                  <span className="text-[11px] font-mono text-[#616B64] dark:text-[#98A69D]">
                    Member since {sellerStats.memberSince.slice(0, 4)}
                  </span>
                )}
              </div>

              {sellerStats && (
                <div className="p-3 bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div>
                    <span className="text-[#616B64] dark:text-[#98A69D] block">Seller Listings</span>
                    <strong className="font-mono text-[#121A15] dark:text-white">{sellerStats.activeListings} active</strong>
                  </div>
                  <div>
                    <span className="text-[#616B64] dark:text-[#98A69D] block">Delivered Orders</span>
                    <strong className="font-mono text-[#121A15] dark:text-white">{sellerStats.completedOrders} completed</strong>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-[#616B64] dark:text-[#98A69D] block">Inquiry Response</span>
                    <strong className="font-mono text-[#121A15] dark:text-white">
                      {sellerStats.inquiryCount > 0 && sellerStats.responseRatePct !== null
                        ? `${sellerStats.responseRatePct}% (${sellerStats.repliedCount}/${sellerStats.inquiryCount})`
                        : 'No buyer inquiries yet'}
                    </strong>
                  </div>
                </div>
              )}

              {priceHistory.length > 0 && priceHistory[0].old_price_etb > priceHistory[0].new_price_etb && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  <span>
                    Recent Price Drop: down from {formatMoney(priceHistory[0].old_price_etb, currency, rates)}
                  </span>
                </div>
              )}

              <div className="flex items-baseline gap-3">
                <span className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                  {formatPriceOrCall(effectiveUnitPrice, currency, rates, language)}
                </span>
                {!isCallForPrice && currency !== 'ETB' && (
                  <span className="font-mono text-xs text-[#616B64] dark:text-[#A3B1A8] tabular-nums">
                    ({Math.round(effectiveUnitPrice).toLocaleString('en-US')} ETB)
                  </span>
                )}
                {product.old_price_etb && product.old_price_etb > effectiveUnitPrice && (
                  <span className="font-mono text-sm text-[#848E87] line-through tabular-nums">
                    {formatMoney(product.old_price_etb, currency, rates)}
                  </span>
                )}
              </div>

              {product.wholesale_price_etb && (
                <div className="p-3 bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl text-xs flex items-center justify-between tabular-nums">
                  <span>Wholesale Tier (MOQ {product.moq}+ units)</span>
                  <span className="font-mono font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                    {formatMoney(product.wholesale_price_etb, currency, rates)} / unit
                  </span>
                </div>
              )}

              <p className="text-sm text-[#424B45] dark:text-[#C2CCC5] leading-relaxed">
                {displayDesc}
              </p>

              {product.delivery_options && (
                <div className="flex items-start gap-2 text-xs text-[#525D55] dark:text-[#C2CCC5] bg-[#F4EFE6] dark:bg-[#0C120F] px-3 py-2 rounded-xl border border-[#E3DDD0] dark:border-[#24342C]">
                  <Truck className="w-4 h-4 shrink-0 mt-0.5 text-[#0F291E] dark:text-[#E2BC5B]" />
                  <span>{product.delivery_options}</span>
                </div>
              )}

              {/* Signature Feature: Smart Bargain AI & Escrow Lock */}
              {onSmartBargain && (
                <button
                  type="button"
                  onClick={() => onSmartBargain(product, qty)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold bg-gradient-to-r from-[#0F291E] via-[#1A3828] to-[#0F291E] text-[#00F0A8] border border-[#00F0A8]/45 rounded-xl hover:brightness-110 shadow-md transition-all cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#C59B38]" />
                  <span>
                    {language === 'am'
                      ? 'ስማርት ድርድር በ AI ጀምር (Smart Bargain & Escrow Lock)'
                      : 'Negotiate Deal with Smart Bargain AI (Escrow Protection)'}
                  </span>
                </button>
              )}

              {/* Safety Tip Banner */}
              <div className="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs shadow-xs">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>
                  {language === 'am' ? (
                    <>
                      <strong>የደህንነት መመሪያ፡</strong> ከመክፈልዎ በፊት እቃውን በህዝባዊ ቦታ በአካል ይመልከቱ። ላልተረጋገጡ አካውንቶች ገንዘብ አይላኩ።
                    </>
                  ) : (
                    <>
                      <strong>Safety Tip:</strong> Inspect item in a public place before paying. Never send money to unverified accounts.
                    </>
                  )}
                </span>
              </div>

              {(product.category_slug === 'automotive-motorcycle' || product.category_slug === 'vehicles') && (
                <div className="p-3.5 rounded-xl bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/40 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#E2BC5B]">
                      Motorcycle &amp; Vehicle Concierge Actions
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowInquiry(true);
                        setInqMessage(
                          `I am interested in purchasing the ${product.title} (${product.sku}) listed at ${formatMoney(product.price_etb, currency, rates)}. Please confirm availability, inspection schedule, and customs/registration documentation.`
                        );
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#C59B38] text-[#0C120F] text-xs font-extrabold hover:brightness-105"
                    >
                      REQUEST THIS MOTORCYCLE
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      ['Request Real Photos', `Please send real inspection photos of ${product.title}.`],
                      ['Request Test Ride / Viewing', `I would like to schedule a showroom viewing / test ride for ${product.title} in ${product.city}.`],
                      ['Negotiate Price', `Can we negotiate the price or fleet terms for ${product.title}?`],
                      ['Warranty & Spare Parts Check', `Please confirm written warranty terms and local spare parts availability for ${product.title}.`],
                      ['Registration & Import Check', `Please confirm customs clearance, Libre/title, and plate registration status for ${product.title}.`],
                    ].map(([btnLabel, msgTemplate]) => (
                      <button
                        key={btnLabel}
                        type="button"
                        onClick={() => {
                          setShowInquiry(true);
                          setInqMessage(msgTemplate);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF8F3] border border-white/15 font-medium"
                      >
                        {btnLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Primary Dual Buyer Action Buttons (Telegram + Direct Seller Contact) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <a
                  href="https://t.me/EthioFindItSupport"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackLead('chat');
                    openDirectChat(
                      'tg',
                      buildProductOrderMessage(product, currency, rates),
                      ADMIN_ROUTING_PHONE
                    );
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold bg-[#229ED9] hover:bg-[#1E8DBF] text-white rounded-xl shadow-sm transition-all min-h-[44px]"
                >
                  <Send className="w-4 h-4 shrink-0" />
                  <span>{language === 'am' ? 'በቴሌግራም ያውሩ (@EthioFindItSupport)' : 'FINDIT Telegram Support Desk'}</span>
                </a>

                {product.seller_phone ? (
                  <a
                    href={`tel:${product.seller_phone}`}
                    onClick={() => {
                      trackLead('call');
                      onNotify(`Calling Seller: ${product.seller_phone}`);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] rounded-xl hover:opacity-95 shadow-sm transition-all min-h-[44px]"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>
                      {language === 'am' ? 'ለሻጩ ይደውሉ' : 'Call Seller'} ({product.seller_phone})
                    </span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowInquiry(true);
                      setInqMessage((prev) => prev || `Requesting verified direct contact & availability for ${product.title}.`);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] rounded-xl hover:opacity-95 shadow-sm transition-all min-h-[44px]"
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span>
                      {language === 'am' ? 'ለሻጩ ጥያቄ ይላኩ (ስልክ በማረጋገጥ ላይ)' : 'Seller Phone Pending — Send Inquiry'}
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.seller_phone ? (
                  <button
                    type="button"
                    onClick={() => {
                      trackLead('whatsapp');
                      openDirectChat(
                        'wa',
                        buildProductOrderMessage(product, currency, rates),
                        product.seller_phone
                      );
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#1FA855] text-white rounded-xl hover:brightness-95 shadow-xs transition-all min-h-[42px]"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Seller WhatsApp ({product.seller_phone})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      trackLead('whatsapp');
                      openDirectChat(
                        'wa',
                        buildProductOrderMessage(product, currency, rates),
                        ADMIN_ROUTING_PHONE
                      );
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold bg-[#1FA855] text-white rounded-xl hover:brightness-95 shadow-xs transition-all min-h-[42px]"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>FINDIT Desk WhatsApp ({SUPPORT_PHONE})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIntlQty(qty);
                    setShowIntlOrder((v) => !v);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#FAF8F3] rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#1B2621] transition-colors min-h-[42px]"
                >
                  <Globe className="w-3.5 h-3.5 text-[#00F0A8]" />
                  <span>Intl Delivery / Export Quote</span>
                </button>
              </div>

              {product.seller_phone && product.seller_phone !== ADMIN_ROUTING_PHONE && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] text-xs">
                  <span className="text-[#525D55] dark:text-[#A3B1A8]">FINDIT Escrow Desk:</span>
                  <button
                    type="button"
                    onClick={() => {
                      trackLead('whatsapp');
                      openDirectChat('wa', buildProductOrderMessage(product, currency, rates), ADMIN_ROUTING_PHONE);
                    }}
                    className="text-[11px] font-mono font-semibold text-[#1FA855] hover:underline"
                  >
                    Escrow WA: {ADMIN_ROUTING_PHONE}
                  </button>
                </div>
              )}

              {/* Delivery Estimator + Verified Cart Checkout */}
              <div className="space-y-2 pt-2 border-t border-[#ECEEE7] dark:border-[#24322A]">
                <div className="flex items-center justify-between text-xs text-[#525D55] dark:text-[#A3B1A8]">
                  <label htmlFor="shipDest">Delivery Estimator</label>
                  <select
                    id="shipDest"
                    value={shippingDest}
                    onChange={(e) => setShippingDest(e.target.value)}
                    className="bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white rounded-lg px-2 py-1 text-xs outline-none"
                  >
                    <option>Addis Ababa, Ethiopia</option>
                    <option>Regional City, Ethiopia</option>
                    <option>Nairobi, Kenya (East Africa)</option>
                    <option>Dubai, UAE / Europe / Global</option>
                  </select>
                </div>
                <div className="flex items-center justify-between text-xs text-[#525D55] dark:text-[#A3B1A8] tabular-nums">
                  <span>Estimated Shipping</span>
                  <span className="font-mono font-medium text-[#121A15] dark:text-white">
                    {shippingEstimateEtb === 0
                      ? 'Free / Instant Digital'
                      : formatMoney(shippingEstimateEtb, currency, rates)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-[#525D55] dark:text-[#A3B1A8] tabular-nums">
                  <span>Availability</span>
                  <span className="font-medium text-[#121A15] dark:text-white">
                    {product.is_digital ? 'Instant Download' : `${product.stock} units in stock`}
                  </span>
                </div>
              </div>

              {isCallForPrice ? (
                <div className="p-3 bg-[#FAFFE6] dark:bg-[#192620] border border-[#C59B38]/45 rounded-xl text-xs text-[#161A18] dark:text-[#FAF8F3]">
                  Price upon request. Call <strong className="font-mono">{product.seller_phone || ADMIN_ROUTING_PHONE}</strong> or message Admin Desk <strong className="font-mono">{ADMIN_ROUTING_PHONE}</strong> on WhatsApp / Telegram.
                </div>
              ) : (
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex items-center border border-[#DCE0D5] dark:border-[#24322A] rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310]">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 text-sm font-semibold"
                    >
                      -
                    </button>
                    <span className="px-3 py-2 text-xs font-mono font-semibold tabular-nums">{qty}</span>
                    <button
                      type="button"
                      disabled={!product.is_digital && qty >= product.stock}
                      onClick={() =>
                        setQty((q) =>
                          product.is_digital ? q + 1 : Math.min(Math.max(1, product.stock), q + 1)
                        )
                      }
                      className="px-3 py-2 text-sm font-semibold disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, qty);
                      onClose();
                    }}
                    disabled={!product.is_digital && product.stock <= 0}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#EFF1EA] dark:bg-[#1E2A23] text-[#121A15] dark:text-white border border-[#DCE0D5] dark:border-[#2C3C32] rounded-xl hover:bg-[#E2E6DA] dark:hover:bg-[#24322A] disabled:opacity-40 transition-colors"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Cart (Verified Checkout)</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    trackLead('chat');
                    onClose();
                    onOpenChat(product);
                  }}
                  className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#C59B38] text-[#0C120F] border border-[#9E7823] rounded-xl hover:bg-[#D4AA46]"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  <span>Chat &amp; Make an Offer</span>
                </button>
                <a
                  href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Inquiry about ${product.title} (${product.sku})`)}`}
                  onClick={() => {
                    trackLead('email');
                    onNotify(`Opening email to ${SUPPORT_EMAIL} (lead tracked)`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#EFEAE0] dark:bg-[#1E2A23] text-[#161A18] dark:text-[#FAF8F3] rounded-xl hover:bg-[#E3DDD0] dark:hover:bg-[#24342C]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowInquiry((v) => !v)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#FAF8F3] rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#1E2A23]"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Ask Seller</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowRfq((v) => !v)}
                  className="font-semibold text-[#0F291E] dark:text-[#E2BC5B] underline underline-offset-4"
                >
                  Request Bulk / Export Quote (RFQ)
                </button>
                <button
                  type="button"
                  disabled={generatingRef}
                  onClick={handleGenerateReferralLink}
                  className="inline-flex items-center gap-1 font-semibold text-[#1FA855] hover:underline disabled:opacity-50"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>
                    {generatingRef
                      ? 'Creating Link...'
                      : product.referral_enabled && product.referral_reward_etb
                        ? `Earn ${Math.round(Number(product.referral_reward_etb) * 0.8)} ETB (80/20 Share)`
                        : `Refer & Earn${product.agreed_commission_rate ? ` (${Math.round(product.agreed_commission_rate * 100)}% fee tier)` : ''}`}
                  </span>
                </button>
                {onOpenEarnWithFindit && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenEarnWithFindit();
                    }}
                    className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                  >
                    EARN WITH FINDIT Hub
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openDirectChat('tg', buildProductOrderMessage(product, currency, rates), product.seller_phone)
                  }
                  className="inline-flex items-center gap-1 font-medium text-[#229ED9] hover:underline"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram Order</span>
                </button>
                {product.affiliate_url && (
                  <button
                    type="button"
                    onClick={handleAffiliateRedirect}
                    className="inline-flex items-center gap-1 font-medium text-[#525D55] dark:text-[#A3B1A8] hover:text-[#121A15] dark:hover:text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Partner Storefront</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowReport((v) => !v)}
                  className="inline-flex items-center gap-1 text-[#616B64] dark:text-[#A3B1A8] hover:text-[#DC2626]"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report Listing</span>
                </button>
              </div>

              {referralLinkUrl && (
                <div className="p-2.5 rounded-xl bg-[#F4EFE6] dark:bg-[#0D1310] border border-[#C59B38]/40 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] truncate text-[#0F291E] dark:text-[#E2BC5B]">
                    Trackable Referral Link: {referralLinkUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(referralLinkUrl).catch(() => {});
                      onNotify('Referral link copied!');
                    }}
                    className="px-2.5 py-1 rounded bg-[#0F291E] text-[#FAF8F3] text-[11px] font-semibold"
                  >
                    Copy URL
                  </button>
                </div>
              )}

              {lastInquiryReceipt && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Inquiry sent to seller · Tracking ID: <strong className="font-mono">{lastInquiryReceipt.inquiryUid}</strong>
                  </span>
                  <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded bg-emerald-200/70 dark:bg-emerald-900 font-bold">
                    {lastInquiryReceipt.qualityStatus}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Inline International Delivery Inquiry / Order Form */}
          {showIntlOrder && (
            <form
              onSubmit={handleInternationalOrderSubmit}
              className="p-5 bg-[#FAFFE6] dark:bg-[#1A261E] border border-[#C6D96B] dark:border-[#395440] rounded-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#275A39] dark:text-[#D8FF3E]" />
                    <span>International Delivery &amp; Export Order Request</span>
                  </h3>
                  <p className="text-xs text-[#525D55] dark:text-[#C2CCC5] mt-0.5">
                    Our export desk &amp; seller confirm DHL / Ethiopian Cargo shipping rates and payment link via email.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIntlOrder(false)}
                  className="p-1 text-[#525D55] dark:text-[#A3B1A8]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Buyer Email *
                  </label>
                  <input
                    required
                    type="email"
                    value={intlEmail}
                    onChange={(e) => setIntlEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Shipping Country *
                  </label>
                  <select
                    value={intlCountry}
                    onChange={(e) => setIntlCountry(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  >
                    <option value="United States">United States</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="Germany">Germany</option>
                    <option value="France">France</option>
                    <option value="United Arab Emirates">United Arab Emirates</option>
                    <option value="Saudi Arabia">Saudi Arabia</option>
                    <option value="Canada">Canada</option>
                    <option value="Kenya">Kenya</option>
                    <option value="South Africa">South Africa</option>
                    <option value="Other International">Other International Destination</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Quantity *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={intlQty}
                    onChange={(e) => setIntlQty(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono text-[#121A15] dark:text-white outline-none"
                  />
                </div>
                <input
                  value={intlNotes}
                  onChange={(e) => setIntlNotes(e.target.value)}
                  placeholder="Optional city, postal code, or air/sea freight instructions"
                  className="sm:col-span-3 px-3 py-2 bg-white dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={intlSubmitting}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl disabled:opacity-50"
              >
                {intlSubmitting ? 'Submitting Request...' : 'Submit International Delivery Order Request'}
              </button>
            </form>
          )}

          {/* Product Specifications */}
          {product.specs && product.specs.length > 0 && (
            <div className="border-t border-[#E4E6DF] dark:border-[#24322A] pt-5 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                Product Specifications
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {product.specs.map((sp, idx) => {
                  const isUrl = /^https?:\/\//i.test(sp.value.trim());
                  return (
                    <div
                      key={`${sp.label}-${idx}`}
                      className="flex justify-between gap-4 px-3.5 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#ECEEE7] dark:border-[#24322A] rounded-lg"
                    >
                      <span className="text-[#5C665F] dark:text-[#A3B1A8]">{sp.label}</span>
                      {isUrl ? (
                        <a
                          href={sp.value.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#229ED9] hover:underline truncate"
                        >
                          {sp.value}
                        </a>
                      ) : (
                        <span className="font-medium text-[#121A15] dark:text-white text-right">{sp.value}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Buyer Alert Capture ("Notify Me" for Similar Items) */}
          <div className="border-t border-[#E4E6DF] dark:border-[#24322A] pt-5">
            <div className="p-4 bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-2xl space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                  <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
                    {language === 'am'
                      ? 'ተመሳሳይ ዕቃዎች ሲገቡ ይጠቁሙኝ (Notify Me)'
                      : 'Get Alerts for Similar Items (Notify Me)'}
                  </h3>
                </div>
                <span className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] font-mono">
                  {product.category_name || product.category_slug}
                </span>
              </div>
              {alertSaved ? (
                <p className="text-xs font-medium text-[#1FA855]">
                  Saved! Our team will alert <span className="font-mono">{alertContact}</span> as soon as matching listings go live.
                </p>
              ) : (
                <form onSubmit={handleBuyerAlertSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                  <input
                    required
                    value={alertContact}
                    onChange={(e) => setAlertContact(e.target.value)}
                    placeholder="Phone or Telegram (@username) *"
                    className="sm:col-span-5 px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    value={alertBudget}
                    onChange={(e) => setAlertBudget(e.target.value)}
                    placeholder="Max Budget in ETB (optional)"
                    className="sm:col-span-4 px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono text-[#121A15] dark:text-white outline-none"
                  />
                  <button
                    type="submit"
                    disabled={alertSubmitting}
                    className="sm:col-span-3 px-4 py-2 font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg hover:opacity-95 disabled:opacity-50"
                  >
                    {alertSubmitting ? 'Saving...' : 'Notify Me'}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Direct Seller Inquiry Form */}
          {showInquiry && (
            <form
              onSubmit={handleInquirySubmit}
              className="p-5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl space-y-3"
            >
              <h3 className="font-display text-sm font-semibold">
                Send Question to Seller ({product.seller_name})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  required
                  value={inqName}
                  onChange={(e) => setInqName(e.target.value)}
                  placeholder="Your Name *"
                  className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                />
                <input
                  required
                  value={inqContact}
                  onChange={(e) => setInqContact(e.target.value)}
                  placeholder="Your Phone or Email *"
                  className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                />
                <textarea
                  required
                  rows={2}
                  value={inqMessage}
                  onChange={(e) => setInqMessage(e.target.value)}
                  placeholder="Ask about availability, warranty, colors, or delivery timing..."
                  className="sm:col-span-2 px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
              >
                Send Inquiry
              </button>
            </form>
          )}

          {/* Wholesale RFQ Inline Form */}
          {showRfq && (
            <form
              onSubmit={handleRfqSubmit}
              className="p-5 bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl space-y-4"
            >
              <h3 className="font-display text-base font-semibold">Wholesale &amp; Export Quotation Request</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  value={rfqCompany}
                  onChange={(e) => setRfqCompany(e.target.value)}
                  placeholder="Company or Shop Name"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
                />
                <input
                  required
                  value={rfqPhone}
                  onChange={(e) => setRfqPhone(e.target.value)}
                  placeholder="Phone / WhatsApp (+251...)"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
                />
                <input
                  required
                  value={rfqCountry}
                  onChange={(e) => setRfqCountry(e.target.value)}
                  placeholder="Destination Country"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
                />
                <input
                  required
                  type="number"
                  min={1}
                  value={rfqQty}
                  onChange={(e) => setRfqQty(Number(e.target.value))}
                  placeholder="Quantity"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg font-mono"
                />
                <input
                  required
                  type="number"
                  min={1}
                  value={rfqTargetPrice}
                  onChange={(e) => setRfqTargetPrice(Number(e.target.value))}
                  placeholder="Target Unit Price (ETB)"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg font-mono"
                />
                <input
                  value={rfqNotes}
                  onChange={(e) => setRfqNotes(e.target.value)}
                  placeholder="Packaging / customs notes"
                  className="px-3 py-2 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
              >
                Submit Wholesale RFQ
              </button>
            </form>
          )}

          {/* Product / Fraud Report Form */}
          {showReport && (
            <form
              onSubmit={handleReportSubmit}
              className="p-4 bg-[#FFF5F5] dark:bg-[#2A1515] border border-[#FECACA] dark:border-[#5C2424] rounded-2xl flex flex-wrap items-center gap-3 text-xs"
            >
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as 'product_report' | 'fraud_report')}
                className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#FCA5A5] dark:border-[#5C2424] rounded-lg"
              >
                <option value="product_report">Product Report</option>
                <option value="fraud_report">Fraud / Scam Report</option>
              </select>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="px-3 py-2 bg-white dark:bg-[#141D18] border border-[#FCA5A5] dark:border-[#5C2424] rounded-lg flex-1"
              >
                <option>Misleading listing details</option>
                <option>Counterfeit or prohibited item</option>
                <option>Off-platform payment scam suspicion</option>
                <option>Wrong or stolen product image</option>
              </select>
              <button type="submit" className="px-4 py-2 font-semibold bg-[#DC2626] text-white rounded-lg">
                Submit Report
              </button>
            </form>
          )}

          {/* Genuine Customer Reviews */}
          <div className="border-t border-[#E4E6DF] dark:border-[#24322A] pt-6 space-y-4">
            <h3 className="font-display text-lg font-semibold">Customer Reviews ({reviews.length})</h3>
            {reviews.length === 0 ? (
              <p className="text-xs text-[#616B64] dark:text-[#A3B1A8]">
                No reviews recorded yet for this listing. Verified buyers receive a Verified Purchase tag after order delivery.
              </p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rv) => (
                  <div
                    key={rv.id}
                    className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] rounded-xl border border-[#ECEEE7] dark:border-[#24322A] space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#121A15] dark:text-white">{rv.author_name}</span>
                        {rv.verified_purchase && (
                          <span className="text-[#0F291E] dark:text-[#E2BC5B] font-medium">Verified Purchase</span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono text-[#161A18] dark:text-[#FAF8F3]">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {rv.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-[#424B45] dark:text-[#C2CCC5]">{rv.comment}</p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="flex flex-col sm:flex-row gap-2 pt-2">
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="px-3 py-2 text-xs bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
              >
                <option value={5}>5 Stars</option>
                <option value={4}>4 Stars</option>
                <option value={3}>3 Stars</option>
                <option value={2}>2 Stars</option>
                <option value={1}>1 Star</option>
              </select>
              <input
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder={user ? 'Write your review...' : 'Sign in to leave a review...'}
                className="flex-1 px-3 py-2 text-xs bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
              >
                Post Review
              </button>
            </form>
          </div>

          {/* Frequently Bought Together Upsell Bundle */}
          {bundleData && bundleData.bundleItems.length > 0 && (
            <div className="border-t border-[#E3DDD0] dark:border-[#24342C] pt-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#161A18] dark:text-[#FAF8F3]">
                    Frequently Bought Together (Save {bundleData.savingsPercent}%)
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD]">
                    Smart bundle pairing based on co-purchased marketplace items.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddBundleToCart}
                  className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl"
                >
                  Add {1 + bundleData.bundleItems.length} Items ({formatMoney(bundleData.bundleTotalEtb, currency, rates)})
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-[#F4EFE2] dark:bg-[#192620] border border-[#C59B38]/40 dark:border-[#304A3D] rounded-xl space-y-1">
                  <span className="text-[10px] font-semibold uppercase text-[#8F6C1B] dark:text-[#E2BC5B]">
                    This Item
                  </span>
                  <p className="font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-1">{product.title}</p>
                  <p className="font-mono text-[#525D55] dark:text-[#C2CCC5]">
                    {formatMoney(product.price_etb, currency, rates)}
                  </p>
                </div>
                {bundleData.bundleItems.map((bi) => (
                  <button
                    key={bi.id}
                    type="button"
                    onClick={() => onSelectRelated(bi)}
                    className="text-left p-3 bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl hover:border-[#0F291E] dark:hover:border-[#C59B38] space-y-1"
                  >
                    <span className="text-[10px] font-semibold uppercase text-[#5A635D] dark:text-[#A9B4AD]">
                      Complementary
                    </span>
                    <p className="font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-1">{bi.title}</p>
                    <p className="font-mono text-[#0F291E] dark:text-[#E2BC5B]">
                      {formatMoney(bi.price_etb, currency, rates)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {related.length > 0 && (
            <div className="border-t border-[#E3DDD0] dark:border-[#24342C] pt-6 space-y-3">
              <h3 className="font-display text-base font-semibold">Related Finds</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {related.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated(rel)}
                    className="text-left p-3 bg-[#F4EFE6] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors"
                  >
                    <p className="text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-1">{rel.title}</p>
                    <p className="text-xs font-mono text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                      {formatMoney(rel.price_etb, currency, rates)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
