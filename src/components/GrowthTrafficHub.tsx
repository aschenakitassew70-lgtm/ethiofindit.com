import {
  BarChart3,
  Building2,
  Check,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Gift,
  Globe,
  MessageSquare,
  MousePointer,
  Phone,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, SUPPORT_PHONE, formatPriceOrCall } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface GrowthTrafficHubProps {
  user: MarketplaceUser | null;
  authToken?: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNavigateTab: (tab: any) => void;
  onOpenProductDetail: (product: Product) => void;
  onNotify: (msg: string) => void;
}

interface GrowthMetrics {
  websiteVisitors: number;
  uniqueVisitorsToday: number;
  totalEvents: number;
  productImpressions: number;
  productClicks: number;
  searchImpressions: number;
  cartAdditions: number;
  sellerRegistrations: number;
  buyerRegistrations: number;
  totalUsers: number;
  activeListings?: number;
  productInquiries: number;
  favoritesAndShares: number;
  viralClicks: number;
  completedTransactions: number;
  totalRevenueEtb: number;
  conversionRatePct?: number;
  cohortRetentionPct?: number;
}

interface CampaignItem {
  id: number;
  campaign_code: string;
  campaign_type: string;
  target_audience: string;
  target_city: string;
  headline_en: string;
  headline_am: string;
  promo_code: string;
  whatsapp_text: string;
  telegram_text: string;
  sms_text: string;
  estimated_reach: number;
  projected_revenue_etb: number;
  shares_count: number;
  clicks_count: number;
  created_at: string;
}

interface SellerLead {
  id: number;
  lead_id: string;
  business_name: string;
  category_slug: string;
  city: string;
  country: string;
  public_contact: string;
  source_url: string;
  invitation_draft_en: string;
  invitation_draft_am: string;
  approval_status: string;
}

interface EditorialGuide {
  id: number;
  content_id: string;
  content_type: string;
  title: string;
  title_am: string;
  slug: string;
  target_city: string;
  target_category: string;
  body_en: string;
  body_am: string;
  seo_keywords: string;
  approval_status: string;
}

interface PromoCodeItem {
  code: string;
  discount_type: string;
  discount_value: number;
  min_order_etb: number;
  uses_count: number;
}

export function GrowthTrafficHub({
  user,
  authToken = null,
  language,
  currency,
  rates,
  onNavigateTab,
  onOpenProductDetail,
  onNotify,
}: GrowthTrafficHubProps) {
  const isAm = language === 'am';
  const isAdmin = Boolean(authToken && user?.role === 'admin');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState<GrowthMetrics | null>(null);
  const [trafficSources, setTrafficSources] = useState<Array<{ channel: string; sharePct: number; visitors: number }>>([]);
  const [topSearchQueries, setTopSearchQueries] = useState<Array<{ query: string; count: number }>>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [sellerLeads, setSellerLeads] = useState<SellerLead[]>([]);
  const [editorialGuides, setEditorialGuides] = useState<EditorialGuide[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeItem[]>([]);
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [underperformingProducts, setUnderperformingProducts] = useState<any[]>([]);

  // Generator State
  const [selectedAudience, setSelectedAudience] = useState<'buyer_flash_sale' | 'seller_recruitment' | 'wuling_ev' | 'luxury_export' | 'promoter_commission'>('buyer_flash_sale');
  const [selectedCity, setSelectedCity] = useState('Addis Ababa');
  const [customPromo, setCustomPromo] = useState('VIP500');
  const [customReferral, setCustomReferral] = useState('FE-VIP');
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [generatedInvite, setGeneratedInvite] = useState<any | null>(null);

  // Voucher Generator State
  const [newVoucherCode, setNewVoucherCode] = useState('VIP500');
  const [newVoucherValue, setNewVoucherValue] = useState('500');
  const [creatingVoucher, setCreatingVoucher] = useState(false);

  // Copy Feedback
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function loadData() {
    try {
      setRefreshing(true);
      const authHeaders: Record<string, string> = authToken ? { Authorization: `Bearer ${authToken}` } : {};
      const [metRes, campRes, leadsRes, guidesRes] = await Promise.all([
        fetch('/api/growth/metrics', { headers: authHeaders }),
        fetch('/api/traffic/campaigns'),
        isAdmin ? fetch('/api/growth/seller-leads', { headers: authHeaders }) : Promise.resolve(null),
        fetch('/api/growth/editorial-guides'),
      ]);

      if (metRes.ok) {
        const data = await metRes.json();
        setMetrics(data.metrics || null);
        setTrafficSources(data.trafficSources || []);
        setTopSearchQueries(data.topSearchQueries || []);
        setTopProducts(data.topProducts || []);
        setUnderperformingProducts(data.underperformingProducts || []);
      }

      if (campRes.ok) {
        const cData = await campRes.json();
        setCampaigns(cData.campaigns || []);
        setPromoCodes(cData.promoCodes || []);
      }

      if (leadsRes && leadsRes.ok) {
        const lData = await leadsRes.json();
        setSellerLeads(lData.leads || []);
      } else if (!isAdmin) {
        setSellerLeads([]);
      }

      if (guidesRes.ok) {
        const gData = await guidesRes.json();
        setEditorialGuides(gData.guides || []);
      }
    } catch (err) {
      console.error('Failed to load growth data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [authToken, isAdmin]);

  async function handleGenerateInvite() {
    if (!isAdmin) {
      onNotify(isAm ? 'ዘመቻ ለመፍጠር በአስተዳዳሪ ይግቡ።' : 'Admin sign-in required to publish new viral invite packages.');
      return;
    }
    setGeneratingInvite(true);
    try {
      const res = await fetch('/api/traffic/generate-invite', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          campaignType: selectedAudience,
          targetAudience: selectedAudience,
          targetCity: selectedCity,
          promoCode: customPromo,
          referralCode: customReferral,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setGeneratedInvite(data);
        onNotify(isAm ? 'አዲስ ዘመቻ በተሳካ ሁኔታ ተዘጋጀ!' : 'Viral invite package ready for 1-tap distribution!');
        loadData();
      } else {
        onNotify(data.error || 'Failed to generate invite');
      }
    } catch {
      onNotify('Network error generating invite');
    } finally {
      setGeneratingInvite(false);
    }
  }

  async function handleApproveLead(leadId: number) {
    if (!isAdmin) {
      onNotify('Admin sign-in required to approve or dispatch seller leads.');
      return;
    }
    try {
      const res = await fetch(`/api/growth/seller-leads/${leadId}/approve-dispatch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (res.ok) {
        onNotify(isAm ? 'ነጋዴው ጸድቋል! የዋትስአፕ/ቴሌግራም መልዕክት ዝግጁ ነው።' : 'Merchant approved! Opening outreach channel.');
        if (data.whatsappDispatchUrl) {
          window.open(data.whatsappDispatchUrl, '_blank', 'noopener,noreferrer');
        }
        loadData();
      } else {
        onNotify(data.error || 'Lead approval failed');
      }
    } catch {
      onNotify('Network error approving lead');
    }
  }

  async function handleCreateVoucher() {
    if (!isAdmin) {
      onNotify('Admin sign-in required to activate promotional vouchers.');
      return;
    }
    setCreatingVoucher(true);
    try {
      const res = await fetch('/api/growth/create-voucher', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          code: newVoucherCode,
          discountType: 'fixed',
          discountValue: Number(newVoucherValue) || 500,
          minOrderEtb: 2000,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        onNotify(isAm ? `የ ${newVoucherCode} ቫውቸር በተሳካ ሁኔታ ተፈጠረ!` : `Voucher code ${newVoucherCode} activated!`);
        copyToClipboard(data.shareUrl, 'newVoucher');
        loadData();
      } else {
        onNotify(data.error || 'Failed to create voucher');
      }
    } catch {
      onNotify('Failed to create voucher');
    } finally {
      setCreatingVoucher(false);
    }
  }

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify(isAm ? 'ወደ ቅንጥብ ሰሌዳ ተገልብጧል!' : 'Copied to clipboard!');
    setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2500);
  }

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://findit-ethio.ai.studio';

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0C120F] text-[#161A18] dark:text-[#EFECE4] pb-24 transition-colors">
      {/* Top Banner / Hero */}
      <section className="bg-[#0F291E] text-[#FAF8F3] border-b border-[#C59B38]/30 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,#C59B38_0%,transparent_60%)] opacity-20 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/40 text-[#FAF8F3] text-xs font-mono font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#00F0A8] animate-pulse" />
                <span>{isAm ? 'የቀጥታ ዳታቤዝ እድገት ሞተር' : 'AUTONOMOUS GROWTH & TRAFFIC ENGINE'}</span>
                <span className="text-[#C59B38]">·</span>
                <span>GLOBAL SEO V4</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight text-[#FAF8F3]">
                {isAm ? 'የFINDIT ETHIO የትራፊክ እና የገበያ ማስፋፊያ ማዕከል' : 'Growth Intelligence & Viral Distribution Center'}
              </h1>
              <p className="text-sm sm:text-base text-[#D5D0C3] max-w-2xl leading-relaxed">
                {isAm
                  ? 'እውነተኛ የዳታቤዝ ጎብኚዎች፣ የቴሌግራም/ዋትስአፕ የሽያጭ ዘመቻዎች፣ ደረጃ የጠበቀ የጉግል ኤስኢኦ (Sitemap.xml) እና የነጋዴዎች ምልመላ አስተባባሪ።'
                  : 'Database-backed traffic metrics, 1-tap viral WhatsApp & Telegram acquisition, dynamic XML sitemap indexing, and verified merchant pipelines across Ethiopia.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={loadData}
                disabled={refreshing}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold text-[#FAF8F3] transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? (isAm ? 'እየታደሰ ነው...' : 'Refreshing...') : isAm ? 'መረጃ አድስ' : 'Refresh Telemetry'}</span>
              </button>

              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold transition-colors shadow-sm"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Inspect /sitemap.xml</span>
                <ExternalLink className="w-3 h-3 opacity-75" />
              </a>
            </div>
          </div>

          {/* Quick Metrics Ticker */}
          {metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-8 border-t border-white/10 mt-8">
              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'ጎብኚዎች' : 'Verified Visitors'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] mt-1 tabular-nums">
                  {metrics.websiteVisitors.toLocaleString()}
                </p>
                <span className="text-[10px] text-[#00F0A8] font-mono">+{metrics.uniqueVisitorsToday} today</span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'የዕቃ እይታዎች' : 'Catalog Views'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] mt-1 tabular-nums">
                  {metrics.productImpressions.toLocaleString()}
                </p>
                <span className="text-[10px] text-[#E2BC5B] font-mono">{metrics.productClicks} clicks</span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'የቀጥታ ጥያቄዎች' : 'Direct Inquiries'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] mt-1 tabular-nums">
                  {metrics.productInquiries.toLocaleString()}
                </p>
                <span className="text-[10px] text-[#00F0A8] font-mono">Wholesale &amp; Retail</span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'የተመዘገቡ ነጋዴዎች' : 'Sellers / Merchants'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] mt-1 tabular-nums">
                  {metrics.sellerRegistrations.toLocaleString()}
                </p>
                <span className="text-[10px] text-[#E2BC5B] font-mono">{metrics.totalUsers} total users</span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'የቫይራል ሼሮች' : 'Viral Shares'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] mt-1 tabular-nums">
                  {metrics.favoritesAndShares.toLocaleString()}
                </p>
                <span className="text-[10px] text-[#00F0A8] font-mono">{metrics.viralClicks} clicks logged</span>
              </div>

              <div className="bg-white/5 border border-white/10 rounded-lg p-3">
                <span className="text-[11px] text-[#A4B2A9] uppercase font-mono">{isAm ? 'ጠቅላላ ገቢ' : 'Settled Volume'}</span>
                <p className="text-xl sm:text-2xl font-bold font-mono text-[#00F0A8] mt-1 tabular-nums">
                  {!isAdmin
                    ? 'Admin Only'
                    : metrics.totalRevenueEtb >= 1000
                      ? `${(metrics.totalRevenueEtb / 1000).toFixed(1)}k ETB`
                      : `${Math.round(metrics.totalRevenueEtb).toLocaleString()} ETB`}
                </p>
                <span className="text-[10px] text-[#D5D0C3] font-mono">
                  {metrics.completedTransactions} orders · {metrics.conversionRatePct ?? 0}% conv
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Main Command Dashboard */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {/* Section 1: 1-Tap AI Multi-Channel Viral Campaign Generator */}
        <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl shadow-xs p-5 sm:p-7">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#EAE4D6] dark:border-[#1E2C24]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9E7823] dark:text-[#E2BC5B] uppercase tracking-wider">
                <Share2 className="w-4 h-4" />
                <span>{isAm ? '1-ክሊክ የማህበራዊ ሚዲያ እና የዋትስአፕ ዘመቻ' : '1-Tap Multi-Channel Viral Distribution'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#0F291E] dark:text-[#FAF8F3] mt-1">
                {isAm ? 'ለኢትዮጵያ ሸማቾችና ነጋዴዎች ዝግጁ የተደረገ የግብዣ መልዕክት' : 'Generate & Broadcast Tailored Traffic Invites'}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#636C65] dark:text-[#9AA79E]">
                {isAm ? 'የቀጥታ ስልክ መስመር፡' : 'Lead Desk Hotline:'}
              </span>
              <a
                href={`tel:${ADMIN_PHONE_LOCAL}`}
                className="font-mono font-bold text-xs text-[#0F291E] dark:text-[#FAF8F3] px-2.5 py-1 rounded bg-[#EFEAE0] dark:bg-[#1C2822] hover:bg-[#E4DDCE]"
              >
                0716904480
              </a>
            </div>
          </div>

          {/* Form Controls */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#4D5550] dark:text-[#A9B4AD]">
                {isAm ? 'የዒላማ ተመልካች' : 'Target Audience'}
              </label>
              <select
                value={selectedAudience}
                onChange={(e) => setSelectedAudience(e.target.value as any)}
                className="w-full text-xs font-medium px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#0F291E] dark:text-[#FAF8F3]"
              >
                <option value="buyer_flash_sale">🛍️ Ethiopian Shoppers (500 ETB Flash Sale)</option>
                <option value="seller_recruitment">🏪 Merchants &amp; Wholesalers (0 ETB Fee)</option>
                <option value="wuling_ev">🚗 2026 Wuling EV (6.65M ETB Handover)</option>
                <option value="luxury_export">☕ Highland Terroir (Coffee &amp; Honey Lots)</option>
                <option value="promoter_commission">💸 Promoters &amp; Affiliates (2-10% Comm)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#4D5550] dark:text-[#A9B4AD]">
                {isAm ? 'ዒላማ ከተማ / ኮሪደር' : 'Target Corridor / City'}
              </label>
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full text-xs font-medium px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#0F291E] dark:text-[#FAF8F3]"
              >
                <option value="Addis Ababa">Addis Ababa (አዲስ አበባ)</option>
                <option value="Arba Minch">Arba Minch (አርባምንጭ)</option>
                <option value="Hawassa">Hawassa (ሀዋሳ)</option>
                <option value="Bahir Dar">Bahir Dar (ባህር ዳር)</option>
                <option value="Adama">Adama (አዳማ)</option>
                <option value="All Ethiopia">All Ethiopia (መላው ኢትዮጵያ)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#4D5550] dark:text-[#A9B4AD]">
                {isAm ? 'የቅናሽ ኩፖን ኮድ' : 'Promo Voucher Code'}
              </label>
              <input
                type="text"
                value={customPromo}
                onChange={(e) => setCustomPromo(e.target.value.toUpperCase())}
                placeholder="VIP500"
                className="w-full text-xs font-mono font-bold px-3 py-2.5 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-[#0F291E] dark:text-[#FAF8F3]"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={handleGenerateInvite}
                disabled={generatingInvite}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F291E] hover:bg-[#173D2D] dark:bg-[#C59B38] dark:hover:bg-[#D4AA46] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold rounded-lg transition-colors shadow-xs"
              >
                {generatingInvite ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{isAm ? 'እየተዘጋጀ ነው...' : 'Synthesizing...'}</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-3.5 h-3.5" />
                    <span>{isAm ? 'ዘመቻውን አዘጋጅ' : 'Generate Viral Pack'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Active Generated Invite Preview */}
          {generatedInvite && (
            <div className="mt-6 p-4 sm:p-5 bg-[#FAF8F3] dark:bg-[#0E1511] border border-[#C59B38]/30 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                    CAMPAIGN READY · {generatedInvite.campaignCode}
                  </span>
                  <h3 className="font-bold text-sm sm:text-base text-[#0F291E] dark:text-[#FAF8F3]">
                    {isAm ? generatedInvite.headlineAm : generatedInvite.headlineEn}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={generatedInvite.whatsappShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#25D366] hover:bg-[#20BA5A] text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Share WhatsApp</span>
                  </a>

                  <a
                    href={generatedInvite.telegramShareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0088cc] hover:bg-[#0077b5] text-white text-xs font-bold rounded-lg transition-colors shadow-xs"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Telegram</span>
                  </a>
                </div>
              </div>

              {/* Message Copy Box */}
              <div className="bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg p-3 text-xs font-mono text-[#333C37] dark:text-[#CAD5CE] whitespace-pre-wrap max-h-48 overflow-y-auto">
                {generatedInvite.whatsappText}
              </div>

              {/* Actionable Steps & Tracking Links */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs">
                <div className="flex items-center gap-2 truncate">
                  <span className="text-[#636C65] dark:text-[#9AA79E]">Tracked URL:</span>
                  <code className="px-2 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono text-[11px] truncate">
                    {generatedInvite.trackedUrl}
                  </code>
                </div>

                <button
                  type="button"
                  onClick={() => copyToClipboard(generatedInvite.whatsappText, 'inviteMsg')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#DDD5C4] dark:border-[#24342C] hover:bg-[#EFEAE0] dark:hover:bg-[#1A2520] font-semibold text-xs"
                >
                  {copiedKey === 'inviteMsg' ? <Check className="w-3.5 h-3.5 text-[#00F0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'inviteMsg' ? 'Copied Text' : 'Copy Message'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Existing Campaign History */}
          <div className="mt-8 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#636C65] dark:text-[#9AA79E]">
              {isAm ? 'ቀድመው የተዘጋጁ የቫይራል ዘመቻዎች' : 'Active Viral Campaigns'}
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {campaigns.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="p-3.5 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B]">
                        {c.promo_code}
                      </span>
                      <span className="text-[10px] font-mono text-[#636C65] dark:text-[#9AA79E]">
                        {c.target_city}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      {isAm ? c.headline_am : c.headline_en}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#636C65] dark:text-[#9AA79E] font-mono pt-1">
                      <span>Reach: ~{c.estimated_reach.toLocaleString()}</span>
                      <span>·</span>
                      <span className="text-[#00F0A8]">{c.shares_count} shares</span>
                      <span>·</span>
                      <span>{c.clicks_count} clicks</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#DDD5C4]/60 dark:border-[#24342C]">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(c.whatsapp_text)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 bg-[#25D366] hover:bg-[#20BA5A] text-white text-[11px] font-bold rounded"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(`${appOrigin}/?coupon=${c.promo_code}`)}&text=${encodeURIComponent(c.headline_en + '\n\n' + c.whatsapp_text)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 bg-[#0088cc] hover:bg-[#0077b5] text-white text-[11px] font-bold rounded"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>Telegram</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(c.whatsapp_text, `camp-${c.id}`)}
                      className="p-1.5 border border-[#DDD5C4] dark:border-[#24342C] rounded hover:bg-white dark:hover:bg-[#1C2822]"
                      title="Copy Message Text"
                    >
                      {copiedKey === `camp-${c.id}` ? <Check className="w-3.5 h-3.5 text-[#00F0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Section 2: Traffic Sources & Retention Funnel Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Traffic Sources */}
          <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                <span>{isAm ? 'የትራፊክ ምንጮች' : 'Traffic Referral Sources'}</span>
              </h3>
              <span className="text-[11px] font-mono text-[#636C65] dark:text-[#9AA79E]">Database Logged</span>
            </div>

            <div className="space-y-3">
              {trafficSources.length === 0 ? (
                <p className="text-xs text-[#636C65] dark:text-[#9AA79E]">
                  No referral traffic events logged yet. Share a tracked link or browse the marketplace to populate live referral channels.
                </p>
              ) : (
                trafficSources.map((s, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#0F291E] dark:text-[#FAF8F3]">{s.channel}</span>
                      <span className="font-mono text-[#636C65] dark:text-[#9AA79E] tabular-nums">
                        {s.sharePct}% ({s.visitors} visitors)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-[#EFEAE0] dark:bg-[#1B2720] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0F291E] dark:bg-[#C59B38] rounded-full transition-all duration-500"
                        style={{ width: `${s.sharePct}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>

            {topSearchQueries.length > 0 && (
              <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#1E2C24] space-y-1.5">
                <span className="text-[11px] font-semibold text-[#636C65] dark:text-[#9AA79E] block">
                  Top Live Buyer Search Queries:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {topSearchQueries.slice(0, 6).map((sq) => (
                    <span
                      key={sq.query}
                      className="px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1B2720] text-[11px] font-mono text-[#0F291E] dark:text-[#FAF8F3]"
                    >
                      {sq.query} ({sq.count})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="p-3 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg text-xs space-y-1">
              <span className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm ? 'የተጠቃሚዎች የመመለስ መጠን (Retention):' : 'Multi-Day Return Rate:'}
              </span>
              <p className="font-mono text-sm font-bold text-[#00F0A8]">
                {metrics?.cohortRetentionPct ?? 0}% Returning Sessions
              </p>
              <p className="text-[11px] text-[#636C65] dark:text-[#9AA79E]">
                Calculated live from returning visitor sessions across distinct calendar days in SQLite.
              </p>
            </div>
          </div>

          {/* Underperforming Products Needing Promotion */}
          <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Target className="w-4 h-4 text-[#C59B38]" />
                <span>{isAm ? 'ትኩረት የሚሹ እቃዎች' : 'Underperforming Items'}</span>
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400">
                Low Impressions
              </span>
            </div>

            <div className="divide-y divide-[#EFEAE0] dark:divide-[#1E2C24]">
              {underperformingProducts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate text-[#0F291E] dark:text-[#FAF8F3]">
                      {isAm && p.title_am ? p.title_am : p.title}
                    </p>
                    <p className="text-[11px] text-[#636C65] dark:text-[#9AA79E] font-mono">
                      {p.city} · {p.views_count} views
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAudience('buyer_flash_sale');
                      setCustomPromo('VIP500');
                      handleGenerateInvite();
                    }}
                    className="shrink-0 px-2.5 py-1 text-[11px] font-semibold rounded bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] hover:opacity-90"
                  >
                    Boost Deal
                  </button>
                </div>
              ))}
            </div>

            <div className="pt-2 text-[11px] text-[#636C65] dark:text-[#9AA79E]">
              Autonomous suggestion: Bundle these products with 500 ETB discount vouchers on WhatsApp status.
            </div>
          </div>

          {/* Instant 500 ETB Voucher Generator */}
          <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#00F0A8]" />
                <span>{isAm ? 'የ 500 ብር ቫውቸር ፍጠር' : 'Viral Voucher Generator'}</span>
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#00F0A8]/10 text-[#00F0A8]">
                Real Telebirr COD
              </span>
            </div>

            <p className="text-xs text-[#636C65] dark:text-[#9AA79E]">
              Create custom discount codes that deduct instantly from shopping carts and generate custom referral share links.
            </p>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-[#4D5550] dark:text-[#A9B4AD]">Voucher Code</label>
                <input
                  type="text"
                  value={newVoucherCode}
                  onChange={(e) => setNewVoucherCode(e.target.value.toUpperCase())}
                  placeholder="VIP500"
                  className="w-full text-xs font-mono font-bold px-3 py-2 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg mt-1"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#4D5550] dark:text-[#A9B4AD]">Discount Value (ETB)</label>
                <input
                  type="number"
                  value={newVoucherValue}
                  onChange={(e) => setNewVoucherValue(e.target.value)}
                  placeholder="500"
                  className="w-full text-xs font-mono px-3 py-2 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg mt-1"
                />
              </div>

              <button
                type="button"
                onClick={handleCreateVoucher}
                disabled={creatingVoucher}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold rounded-lg transition-colors shadow-xs"
              >
                {creatingVoucher ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Tag className="w-3.5 h-3.5" />}
                <span>Activate Voucher Code</span>
              </button>
            </div>

            {/* Seeded Active Promo Codes */}
            <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#1E2C24]">
              <span className="text-[11px] font-semibold text-[#636C65] dark:text-[#9AA79E]">Live Active Codes:</span>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {promoCodes.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => copyToClipboard(`${appOrigin}/?coupon=${p.code}`, `voucher-${p.code}`)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#EFEAE0] dark:bg-[#1A2520] text-[11px] font-mono font-semibold text-[#0F291E] dark:text-[#FAF8F3] hover:bg-[#E3DDD0]"
                  >
                    <span>{p.code}</span>
                    <span className="text-[10px] text-[#9E7823] dark:text-[#E2BC5B]">({p.discount_value} ETB)</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Seller Acquisition Pipeline (Merkato, Bole, Arba Minch, Hawassa) */}
        <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4D6] dark:border-[#1E2C24]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00F0A8] uppercase tracking-wider">
                <Building2 className="w-4 h-4" />
                <span>{isAm ? 'የነጋዴዎች እና አቅራቢዎች ምልመላ' : 'Autonomous Seller Acquisition Engine'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#0F291E] dark:text-[#FAF8F3] mt-1">
                {isAm ? 'በመርካቶ፣ ቦሌ እና አርባምንጭ የሚገኙ ነጋዴዎችን ማፈላለግ' : 'Verified Merchant Pipeline with 1-Tap Onboarding'}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[#636C65] dark:text-[#9AA79E]">
                {sellerLeads.length} leads in queue
              </span>
            </div>
          </div>

          {!isAdmin ? (
            <div className="p-6 rounded-xl bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  Admin Authentication Required
                </p>
                <p className="text-xs text-[#5C665F] dark:text-[#A9B4AD]">
                  Public merchant contacts and human-approved invitation drafts are restricted to signed-in administrators.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('admin')}
                className="px-4 py-2 text-xs font-bold bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] rounded-lg whitespace-nowrap"
              >
                Open Admin Sign-In
              </button>
            </div>
          ) : sellerLeads.length === 0 ? (
            <p className="text-xs text-[#636C65] dark:text-[#9AA79E]">
              No seller recruitment leads queued yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {sellerLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="p-4 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">{lead.business_name}</h4>
                        <p className="text-xs text-[#636C65] dark:text-[#9AA79E]">
                          {lead.city}, {lead.country} · {lead.category_slug}
                        </p>
                      </div>
                      <span
                        className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                          lead.approval_status === 'approved'
                            ? 'bg-[#00F0A8]/15 text-[#00F0A8]'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {lead.approval_status}
                      </span>
                    </div>

                    <p className="text-xs text-[#333C37] dark:text-[#CAD5CE] line-clamp-2 italic bg-white dark:bg-[#101713] p-2.5 rounded border border-[#EAE4D6] dark:border-[#202E27]">
                      &ldquo;{isAm ? lead.invitation_draft_am : lead.invitation_draft_en}&rdquo;
                    </p>

                    <div className="text-[11px] font-mono text-[#636C65] dark:text-[#9AA79E]">
                      Contact: {lead.public_contact || 'Merkato Commercial Desk'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#DDD5C4]/60 dark:border-[#24342C]">
                    <button
                      type="button"
                      onClick={() => handleApproveLead(lead.id)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold rounded-lg hover:opacity-95"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{lead.approval_status === 'approved' ? 'Send WhatsApp Pitch' : 'Approve & Dispatch'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => copyToClipboard(lead.invitation_draft_am || lead.invitation_draft_en, `lead-${lead.id}`)}
                      className="p-2 border border-[#DDD5C4] dark:border-[#24342C] rounded-lg hover:bg-white dark:hover:bg-[#1C2822]"
                      title="Copy Invitation Draft"
                    >
                      {copiedKey === `lead-${lead.id}` ? <Check className="w-3.5 h-3.5 text-[#00F0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 4: AI Content & Editorial SEO Guides */}
        <div className="bg-white dark:bg-[#121A15] border border-[#DDD5C4] dark:border-[#202E27] rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#EAE4D6] dark:border-[#1E2C24]">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C59B38] uppercase tracking-wider">
                <FileText className="w-4 h-4" />
                <span>{isAm ? 'የይዘት እና ኤስኢኦ መመሪያዎች' : 'AI Content & Discovery Engine'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#0F291E] dark:text-[#FAF8F3] mt-1">
                {isAm ? 'ለጉግል ፍለጋ ደረጃ የተዘጋጁ የቡና፣ የማር እና የመኪና መመሪያዎች' : 'Editorial Buying Guides with Bilingual Indexing'}
              </h2>
            </div>

            <div className="text-xs font-mono text-[#636C65] dark:text-[#9AA79E]">
              Auto-indexed in /sitemap.xml
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {editorialGuides.map((guide) => (
              <div
                key={guide.id}
                className="p-4 bg-[#FAF8F3] dark:bg-[#15201B] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B]">
                    {guide.target_city}
                  </span>
                  <span className="text-[10px] font-mono text-[#00F0A8]">
                    {guide.approval_status}
                  </span>
                </div>

                <h4 className="font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                  {isAm && guide.title_am ? guide.title_am : guide.title}
                </h4>

                <p className="text-xs text-[#525D55] dark:text-[#A4B2A9] line-clamp-3">
                  {isAm && guide.body_am ? guide.body_am : guide.body_en}
                </p>

                <div className="pt-2 flex items-center justify-between gap-2 text-[11px] font-mono text-[#636C65] dark:text-[#9AA79E] border-t border-[#DDD5C4]/60 dark:border-[#24342C]">
                  <span>Slug: /{guide.slug}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(`${appOrigin}/?guide=${guide.slug}`, `guide-${guide.id}`)}
                    className="inline-flex items-center gap-1 hover:text-[#0F291E] dark:hover:text-white"
                  >
                    {copiedKey === `guide-${guide.id}` ? <Check className="w-3 h-3 text-[#00F0A8]" /> : <Copy className="w-3 h-3" />}
                    <span>Copy Canonical Link</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Section 5: Technical SEO Health & Search Console Compliance */}
        <div className="bg-[#0F291E] text-[#FAF8F3] rounded-xl p-5 sm:p-7 border border-[#C59B38]/30 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#00F0A8] uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>GLOBAL SEARCH ENGINE COMPLIANCE &amp; VERIFICATION</span>
              </div>
              <h3 className="text-xl font-display font-bold mt-1 text-[#FAF8F3]">
                Technical SEO Infrastructure Live
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00F0A8] animate-pulse" />
              <span className="text-xs font-mono text-[#D5D0C3]">100% Crawl Ready</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">Dynamic Sitemap XML</span>
                <span className="text-[10px] font-mono text-[#00F0A8] font-bold">HEALTHY</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Live at <code className="text-[#C59B38]">/sitemap.xml</code> with dynamic priority, changefreq, and Google Image sitemap tags for all catalog products.
              </p>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-[#00F0A8] hover:underline inline-flex items-center gap-1 mt-1 font-mono"
              >
                <span>View /sitemap.xml</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">Robots.txt Directive</span>
                <span className="text-[10px] font-mono text-[#00F0A8] font-bold">ACTIVE</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Publicly declaring sitemap location, allowing Googlebot and Bingbot while protecting private admin and checkout endpoints.
              </p>
              <a
                href="/robots.txt"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-[#00F0A8] hover:underline inline-flex items-center gap-1 mt-1 font-mono"
              >
                <span>View /robots.txt</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">Schema.org JSON-LD</span>
                <span className="text-[10px] font-mono text-[#00F0A8] font-bold">ENRICHED</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Product schemas dynamically injected into HTML with price, currency (ETB), availability, and brand for Google rich snippet display.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">OpenGraph Social Cards</span>
                <span className="text-[10px] font-mono text-[#00F0A8] font-bold">ACTIVE</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Optimized high-resolution cards with product images and prices render automatically when links are shared into Telegram, WhatsApp, or Twitter.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">Canonical URLs</span>
                <span className="text-[10px] font-mono text-[#00F0A8] font-bold">VERIFIED</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Self-referencing canonical tags generated per product and hub to avoid duplicate content penalties across query parameters.
              </p>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-lg p-3.5 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#FAF8F3]">Search Console Tags</span>
                <span className="text-[10px] font-mono text-[#E2BC5B] font-bold">READY</span>
              </div>
              <p className="text-[11px] text-[#A4B2A9]">
                Configured to inject Google Search Console and Bing Webmaster verification codes via platform settings or environment variables.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
