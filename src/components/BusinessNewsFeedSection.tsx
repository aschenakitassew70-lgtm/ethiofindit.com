import {
  ArrowRight,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
  Newspaper,
  Package,
  Pause,
  Play,
  Send,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { formatMoney, getSafeImageUrl, openDirectChat } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

type NewsSector = 'all' | 'retail' | 'wholesale' | 'corridor' | 'digital';

interface BusinessNewsItem {
  id: string;
  sector: Exclude<NewsSector, 'all'>;
  tagEn: string;
  tagAm: string;
  titleEn: string;
  titleAm: string;
  summaryEn: string;
  summaryAm: string;
  metricLabelEn: string;
  metricLabelAm: string;
  metricValue: string;
  aiCatalogPrompt: string;
  aiCatalogPromptAm: string;
  matchedProductIds: number[];
  featuredProductId: number | null;
  updatedAt: string;
}

interface BusinessNewsStats {
  activeListings: number;
  categoryCount: number;
  wholesaleLots: number;
  rfqCount: number;
  orderCount: number;
}

interface BusinessNewsFeedSectionProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, qty?: number) => void;
  onOpenAiAssistant: (initialQuery?: string) => void;
  onOpenWholesaleTab: () => void;
  onOpenArbaMinchHub?: () => void;
  onOriginFilterChange: (f: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved') => void;
}

export function BusinessNewsFeedSection({
  products,
  language,
  currency,
  rates,
  onSelectProduct,
  onAddToCart,
  onOpenAiAssistant,
  onOpenWholesaleTab,
  onOpenArbaMinchHub,
  onOriginFilterChange,
}: BusinessNewsFeedSectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [sector, setSector] = useState<NewsSector>('all');
  const [newsItems, setNewsItems] = useState<BusinessNewsItem[]>([]);
  const [stats, setStats] = useState<BusinessNewsStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});

  // Live auto-rotating business wire index
  const [wireIdx, setWireIdx] = useState(0);
  const [wirePaused, setWirePaused] = useState(false);

  // Embedded interactive AI Chat Catalog workbench state
  const [activeCatalogId, setActiveCatalogId] = useState<string>('track-fiji-pantry');
  const [inlinePrompt, setInlinePrompt] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/business-news?sector=${encodeURIComponent(sector)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('news_fetch_failed'))))
      .then((data: { news?: BusinessNewsItem[]; stats?: BusinessNewsStats }) => {
        if (cancelled) return;
        if (Array.isArray(data.news)) setNewsItems(data.news);
        if (data.stats) setStats(data.stats);
      })
      .catch(() => {
        // Fallback derived directly from loaded products prop
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sector]);

  const productById = useMemo(() => {
    const map = new Map<number, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const catalogTracks = useMemo(() => {
    const fijiAndPantry = products.filter(
      (p) =>
        p.sku?.startsWith('FE-MKT-') ||
        ['coffee-spices', 'agriculture-farming', 'kitchen-household'].includes(p.category_slug)
    );
    const wholesaleLots = products
      .filter((p) => p.wholesale_price_etb && p.wholesale_price_etb > 0 && p.wholesale_price_etb < p.price_etb)
      .sort((a, b) => {
        const discA = (a.price_etb - (a.wholesale_price_etb || a.price_etb)) / Math.max(1, a.price_etb);
        const discB = (b.price_etb - (b.wholesale_price_etb || b.price_etb)) / Math.max(1, b.price_etb);
        return discB - discA;
      });
    const corridorPicks = products.filter((p) =>
      ['Arba Minch', 'Addis Ababa'].includes((p.city || '').trim())
    );
    const techAndSolar = products.filter((p) =>
      [
        'electronics-gadgets',
        'smartphones-accessories',
        'computers-technology',
        'solar-energy',
        'unique-gadgets',
      ].includes(p.category_slug) || Boolean(p.is_digital)
    );

    const minPrice = (list: Product[]) =>
      list.length > 0 ? Math.min(...list.map((i) => i.price_etb)) : null;

    return [
      {
        id: 'track-fiji-pantry',
        icon: Package,
        titleEn: 'Fiji Ethiopia & Pantry',
        titleAm: 'ፊጂ ኢትዮጵያ እና የገበያ ምርቶች',
        subtitleEn: 'Highland artesian water, forest honey, Yirgacheffe & spices',
        subtitleAm: 'ማዕድን ውኃ፣ የደን ማር፣ ይርጋጨፌ ቡና እና ቅመማ ቅመም',
        items: fijiAndPantry.slice(0, 4),
        totalCount: fijiAndPantry.length,
        minPriceEtb: minPrice(fijiAndPantry),
        prompt:
          language === 'am'
            ? 'ፊጂ ኢትዮጵያ ውኃ፣ የአርባምንጭ ማር፣ ይርጋጨፌ ቡና እና ቅመማ ቅመም ከዋጋ ጋር አሳየኝ'
            : 'Show me Fiji Ethiopia mineral water, highland honey, Yirgacheffe coffee, and spices with wholesale MOQ options',
      },
      {
        id: 'track-wholesale-b2b',
        icon: Building2,
        titleEn: 'Wholesale Bulk & MOQ',
        titleAm: 'የጅምላ ንግድ እና MOQ',
        subtitleEn: 'Direct factory & farm-gate MOQ tiers for trade buyers',
        subtitleAm: 'ለሱቆች እና ድርጅቶች የተዘጋጁ የጅምላ ምርቶች',
        items: wholesaleLots.slice(0, 4),
        totalCount: wholesaleLots.length,
        minPriceEtb: minPrice(wholesaleLots),
        prompt:
          language === 'am'
            ? 'ከፍተኛ የጅምላ MOQ ቅናሽ ያላቸውን ምርቶች አሳየኝ'
            : 'Recommend the highest discount wholesale MOQ items ready for business buyers',
      },
      {
        id: 'track-corridor',
        icon: MapPin,
        titleEn: 'Arba Minch & Addis Express',
        titleAm: 'አርባምንጭ እና አዲስ አበባ',
        subtitleEn: 'Same-day Addis courier & Southern corridor cargo',
        subtitleAm: 'በአርባምንጭ እና በአዲስ አበባ ፈጣን አቅርቦት',
        items: corridorPicks.slice(0, 4),
        totalCount: corridorPicks.length,
        minPriceEtb: minPrice(corridorPicks),
        prompt:
          language === 'am'
            ? 'በአርባምንጭ እና አዲስ አበባ በአቅራቢያ ያሉ ምርቶችን አሳየኝ'
            : 'Find top ready-to-ship listings stocked in Arba Minch and Addis Ababa',
      },
      {
        id: 'track-tech-solar',
        icon: Zap,
        titleEn: 'Solar, Tech & Digital',
        titleAm: 'ሶላር፣ ቴክ እና ዲጂታል',
        subtitleEn: 'Off-grid solar gear, smartphones & instant downloads',
        subtitleAm: 'የሶላር መገልገያዎች፣ ስማርትፎኖች እና ዲጂታል ሰነዶች',
        items: techAndSolar.slice(0, 4),
        totalCount: techAndSolar.length,
        minPriceEtb: minPrice(techAndSolar),
        prompt:
          language === 'am'
            ? 'ኤሌክትሮኒክስ፣ የሶላር እቃዎች እና ዲጂታል ምርቶችን አሳየኝ'
            : 'Show me electronics, solar energy gear, and instant digital products',
      },
    ];
  }, [products, language]);

  const activeCatalogTrack =
    catalogTracks.find((t) => t.id === activeCatalogId) || catalogTracks[0];

  const fallbackNews: BusinessNewsItem[] = useMemo(() => {
    const fiji = products.filter((p) => p.sku?.startsWith('FE-MKT-') || p.origin_type === 'local').slice(0, 4);
    const wholesale = products.filter((p) => p.wholesale_price_etb && p.wholesale_price_etb < p.price_etb).slice(0, 4);
    const list: BusinessNewsItem[] = [
      {
        id: 'fallback-highland',
        sector: 'retail',
        tagEn: 'Market Watch · Highland Origin',
        tagAm: 'የገበያ ዜና · የደጋማ ምርቶች',
        titleEn: `Fiji Ethiopia Water & ${fiji.length || 4} Highland Staples Ready for Dispatch`,
        titleAm: `ፊጂ ኢትዮጵያ ውኃ እና ${fiji.length || 4} የገበያ ምርቶች ለትዕዛዝ ዝግጁ ናቸው`,
        summaryEn:
          'Arba Minch artesian mineral water, Nechisar wildflower honey, Yirgacheffe Grade-1 Arabica, and Mercato spices ready for immediate retail or bulk delivery.',
        summaryAm:
          'የአርባምንጭ ውኃ፣ ንፁህ የደን ማር፣ ይርጋጨፌ ቡና እና ቅመማ ቅመሞችን በ AI ካታሎግ በቀጥታ ይምረጡ።',
        metricLabelEn: 'Starting Price',
        metricLabelAm: 'መነሻ ዋጋ',
        metricValue:
          fiji.length > 0 ? `${Math.min(...fiji.map((m) => m.price_etb)).toLocaleString()} ETB` : '890 ETB',
        aiCatalogPrompt: 'Show me Fiji Ethiopia mineral water and highland market items',
        aiCatalogPromptAm: 'ፊጂ ኢትዮጵያ ውኃ እና የደጋማ ምርቶችን አሳየኝ',
        matchedProductIds: fiji.map((p) => p.id),
        featuredProductId: fiji[0]?.id || null,
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fallback-wholesale',
        sector: 'wholesale',
        tagEn: 'B2B Trade Brief · Wholesale MOQ',
        tagAm: 'B2B ንግድ · የጅምላ ትርፍ',
        titleEn: `${wholesale.length} Verified Suppliers Offering Direct Wholesale MOQ Rates`,
        titleAm: `${wholesale.length} የተረጋገጡ አቅራቢዎች የጅምላ MOQ ዋጋ አቅርበዋል`,
        summaryEn: 'Compare retail vs bulk pricing in ETB, USD, or EUR and source directly through AI chat.',
        summaryAm: 'የችርቻሮ እና የጅምላ ዋጋዎችን በብር፣ በዶላር ወይም በዩሮ ያወዳድሩ።',
        metricLabelEn: 'Wholesale Lots',
        metricLabelAm: 'የጅምላ ምርቶች',
        metricValue: `${wholesale.length} Lots`,
        aiCatalogPrompt: 'Recommend wholesale MOQ deals for business buyers',
        aiCatalogPromptAm: 'ለንግድ ገዢዎች የጅምላ MOQ ቅናሾችን ምከረኝ',
        matchedProductIds: wholesale.map((p) => p.id),
        featuredProductId: wholesale[0]?.id || null,
        updatedAt: new Date().toISOString(),
      },
    ];
    return sector === 'all' ? list : list.filter((i) => i.sector === sector);
  }, [products, sector]);

  const activeNews = newsItems.length > 0 ? newsItems : fallbackNews;
  const leadStory = activeNews[0];
  const secondaryStories = activeNews.slice(1);

  useEffect(() => {
    setWireIdx(0);
  }, [sector]);

  useEffect(() => {
    if (wirePaused || prefersReducedMotion || activeNews.length <= 1) return;
    const timer = setInterval(() => {
      setWireIdx((prev) => (prev + 1) % activeNews.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [wirePaused, prefersReducedMotion, activeNews.length]);

  const currentWire = activeNews[wireIdx % Math.max(1, activeNews.length)];

  const sectorTabs: Array<{ id: NewsSector; en: string; am: string }> = [
    { id: 'all', en: 'All Dispatches', am: 'ሁሉም ዜናዎች' },
    { id: 'retail', en: 'Highland & Retail', am: 'የገበያ ምርቶች' },
    { id: 'wholesale', en: 'Wholesale B2B', am: 'የጅምላ ንግድ' },
    { id: 'corridor', en: 'Arba Minch & Addis', am: 'አርባምንጭ እና አዲስ' },
    { id: 'digital', en: 'Tech & Digital', am: 'ቴክ እና ዲጂታል' },
  ];

  function handleInlineQuickAdd(p: Product) {
    onAddToCart(p, 1);
    setAddedIds((prev) => ({ ...prev, [p.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [p.id]: false }));
    }, 1500);
  }

  function handleInlineAsk(e: React.FormEvent) {
    e.preventDefault();
    const q = inlinePrompt.trim() || activeCatalogTrack.prompt;
    onOpenAiAssistant(q);
    setInlinePrompt('');
  }

  return (
    <section
      id="business-news-feed"
      aria-labelledby="business-news-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6"
    >
      <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl overflow-hidden">
        {/* 1. Slim Live Business Trade Wire Bar */}
        {currentWire && (
          <div
            onMouseEnter={() => setWirePaused(true)}
            onMouseLeave={() => setWirePaused(false)}
            className="bg-[#0F291E] text-[#FAF8F3] px-5 sm:px-8 py-2.5 flex items-center justify-between gap-4 border-b border-[#214534]"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <span className="font-mono text-[11px] font-semibold text-[#E2BC5B] whitespace-nowrap shrink-0">
                {language === 'am' ? 'ቀጥታ የንግድ መረጃ' : 'Trade Wire'}
              </span>
              <span aria-hidden="true" className="text-[#4B6B5B]">
                /
              </span>
              <div className="min-w-0 flex-1 overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.button
                    key={currentWire.id}
                    type="button"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    onClick={() =>
                      onOpenAiAssistant(
                        language === 'am' ? currentWire.aiCatalogPromptAm : currentWire.aiCatalogPrompt
                      )
                    }
                    className="text-left text-xs font-medium text-[#FAF8F3] hover:text-[#E2BC5B] transition-colors truncate block w-full"
                  >
                    {language === 'am' ? currentWire.titleAm : currentWire.titleEn}
                  </motion.button>
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="hidden sm:inline font-mono text-[11px] text-[#B8C7BF] tabular-nums mr-2">
                {(wireIdx % activeNews.length) + 1}/{activeNews.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setWireIdx((prev) => (prev - 1 + activeNews.length) % Math.max(1, activeNews.length))
                }
                aria-label="Previous trade dispatch"
                className="p-1.5 rounded-md hover:bg-[#193F2E] text-[#D3DCD6] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWirePaused((p) => !p)}
                aria-label={wirePaused ? 'Play trade wire' : 'Pause trade wire'}
                className="p-1.5 rounded-md hover:bg-[#193F2E] text-[#D3DCD6] transition-colors"
              >
                {wirePaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setWireIdx((prev) => (prev + 1) % Math.max(1, activeNews.length))}
                aria-label="Next trade dispatch"
                className="p-1.5 rounded-md hover:bg-[#193F2E] text-[#D3DCD6] transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="p-6 sm:p-8 lg:p-10 space-y-8">
          {/* 2. Clean Editorial Header + Real Inventory Figures */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#ECE6DA] dark:border-[#24342C] pb-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex items-center gap-2 text-xs font-medium text-[#8C6A1D] dark:text-[#E2BC5B]">
                <Newspaper className="w-3.5 h-3.5" />
                <span>
                  {language === 'am'
                    ? 'የንግድ ዜና መድረክ · ቀጥታ AI ካታሎግ'
                    : 'Business Intelligence · Interactive AI Chat Catalogs'}
                </span>
              </div>
              <h2
                id="business-news-heading"
                className="font-display font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] leading-[1.12]"
                style={{ fontSize: 'clamp(1.65rem, 2.8vw, 2.25rem)', textWrap: 'balance' }}
              >
                {language === 'am'
                  ? 'የገበያ መረጃን ወደ ፈጣን ግዢ እና ጅምላ ስምምነት ይቀይሩ'
                  : 'Market Dispatches Linked Directly to Shoppable AI Catalogs'}
              </h2>
              <p className="text-sm text-[#4D5550] dark:text-[#B3BEB7] leading-relaxed">
                {language === 'am'
                  ? 'እያንዳንዱ የንግድ ዜና ከእውነተኛ የሻጭ ክምችት፣ የጅምላ MOQ ዋጋ እና ከ AI ቻት ካታሎግ ጋር በቀጥታ የተገናኘ ነው።'
                  : 'Track real inventory drops, wholesale MOQ margins, and Arba Minch to Addis Ababa fulfillment corridors—then source or add directly to cart from one workspace.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-6 sm:gap-8 pt-2 lg:pt-0 shrink-0">
              <div>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69E]">
                  {language === 'am' ? 'ንቁ ምርቶች' : 'Active Stock'}
                </p>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-0.5">
                  {stats?.activeListings ?? products.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69E]">
                  {language === 'am' ? 'የጅምላ ዕድሎች' : 'Wholesale Lots'}
                </p>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums mt-0.5">
                  {stats?.wholesaleLots ?? products.filter((p) => p.wholesale_price_etb).length}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69E]">
                  {language === 'am' ? 'RFQ ጥያቄዎች' : 'Trade RFQs'}
                </p>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums mt-0.5">
                  {stats?.rfqCount ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* 3. Sector Filter Segmented Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Business news sectors"
              className="flex items-center gap-1 p-1 bg-[#EFEAE0] dark:bg-[#0D1310] rounded-xl overflow-x-auto max-w-full"
            >
              {sectorTabs.map((tab) => {
                const active = sector === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSector(tab.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C59B38] ${
                      active
                        ? 'bg-white dark:bg-[#1E2B24] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs font-semibold'
                        : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                    }`}
                  >
                    {language === 'am' ? tab.am : tab.en}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onOpenAiAssistant('')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{language === 'am' ? 'AI ቻት ካታሎግ ክፈት' : 'Open Full AI Chat Catalog'}</span>
            </button>
          </div>

          {/* 4. Asymmetric Editorial Newsroom (Lead Feature + Hairline Feed) */}
          {loading && newsItems.length === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
              <div className="lg:col-span-7 h-80 rounded-2xl bg-[#EFEAE0] dark:bg-[#19231E]" />
              <div className="lg:col-span-5 space-y-5">
                <div className="h-24 rounded-xl bg-[#EFEAE0] dark:bg-[#19231E]" />
                <div className="h-24 rounded-xl bg-[#EFEAE0] dark:bg-[#19231E]" />
                <div className="h-24 rounded-xl bg-[#EFEAE0] dark:bg-[#19231E]" />
              </div>
            </div>
          ) : leadStory ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Lead Dispatch Showcase */}
              {(() => {
                const leadProduct = leadStory.featuredProductId
                  ? productById.get(leadStory.featuredProductId)
                  : undefined;
                const safeImg = leadProduct ? getSafeImageUrl(leadProduct.image_url) : '';
                const showImg = Boolean(safeImg && leadProduct && !failedImages[leadProduct.id]);
                const fallbackEditorialImg = '/src/assets/images/auto_news_highland_exports_graphic_1796055339002.jpg';
                const prompt = language === 'am' ? leadStory.aiCatalogPromptAm : leadStory.aiCatalogPrompt;

                return (
                  <article className="lg:col-span-7 rounded-2xl overflow-hidden bg-[#0F291E] text-[#FAF8F3] flex flex-col justify-between relative min-h-[340px]">
                    <div className="relative h-56 sm:h-64 w-full overflow-hidden bg-[#153527]">
                      <img
                        src={showImg && leadProduct ? safeImg : fallbackEditorialImg}
                        alt={leadProduct ? leadProduct.title : leadStory.titleEn}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => {
                          if (leadProduct) {
                            setFailedImages((prev) => ({ ...prev, [leadProduct.id]: true }));
                          }
                        }}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0F291E] via-[#0F291E]/35 to-transparent" />
                      <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#E8EDE9]">
                        <span className="font-mono text-[#E2BC5B]">
                          {language === 'am' ? leadStory.tagAm : leadStory.tagEn}
                        </span>
                        <span className="font-mono tabular-nums text-[#FAF8F3]">
                          {language === 'am' ? leadStory.metricLabelAm : leadStory.metricLabelEn}:{' '}
                          {leadStory.metricValue}
                        </span>
                      </div>
                    </div>

                    <div className="p-6 sm:p-7 pt-4 flex-1 flex flex-col justify-between gap-5">
                      <div className="space-y-2.5">
                        <h3
                          className="font-display text-xl sm:text-2xl font-bold text-[#FAF8F3] leading-snug"
                          style={{ textWrap: 'balance' }}
                        >
                          {language === 'am' ? leadStory.titleAm : leadStory.titleEn}
                        </h3>
                        <p className="text-sm text-[#D3DCD6] leading-relaxed max-w-2xl">
                          {language === 'am' ? leadStory.summaryAm : leadStory.summaryEn}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-[#214534]">
                        <button
                          type="button"
                          onClick={() => onOpenAiAssistant(prompt)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{language === 'am' ? 'በ AI ካታሎግ ይክፈቱ' : 'Source in AI Chat Catalog'}</span>
                        </button>

                        {leadProduct && (
                          <button
                            type="button"
                            onClick={() => onSelectProduct(leadProduct)}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#193F2E] hover:bg-[#23533D] text-[#FAF8F3] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums"
                          >
                            <span>
                              {formatMoney(leadProduct.price_etb, currency, rates)} ·{' '}
                              {language === 'am' ? 'ዝርዝር ይመልከቱ' : 'Inspect Lead Item'}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })()}

              {/* Secondary News Stack separated by clean hairline dividers */}
              <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-[#ECE6DA] dark:divide-[#24342C]">
                {secondaryStories.length > 0 ? (
                  secondaryStories.map((story) => {
                    const linkedProduct = story.featuredProductId
                      ? productById.get(story.featuredProductId)
                      : undefined;
                    const safeImg = linkedProduct ? getSafeImageUrl(linkedProduct.image_url) : '';
                    const showImg = Boolean(safeImg && linkedProduct && !failedImages[linkedProduct.id]);
                    const prompt = language === 'am' ? story.aiCatalogPromptAm : story.aiCatalogPrompt;

                    return (
                      <article
                        key={story.id}
                        className="py-4 first:pt-0 last:pb-0 flex gap-4 items-start justify-between"
                      >
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#EFEAE0] dark:bg-[#19231E] shrink-0">
                          {showImg && linkedProduct ? (
                            <img
                              src={safeImg}
                              alt={linkedProduct.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [linkedProduct.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[#5A635D] dark:text-[#98A69E]">
                              <TrendingUp className="w-5 h-5" />
                            </div>
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A635D] dark:text-[#98A69E]">
                            <span className="text-[#8C6A1D] dark:text-[#E2BC5B] font-medium truncate">
                              {language === 'am' ? story.tagAm : story.tagEn}
                            </span>
                            <span className="font-mono font-semibold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums shrink-0">
                              {story.metricValue}
                            </span>
                          </div>

                          <h3 className="font-display text-sm font-bold text-[#161A18] dark:text-[#FAF8F3] leading-snug">
                            {language === 'am' ? story.titleAm : story.titleEn}
                          </h3>

                          <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] line-clamp-2 leading-relaxed">
                            {language === 'am' ? story.summaryAm : story.summaryEn}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => onOpenAiAssistant(prompt)}
                              className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>{language === 'am' ? 'AI ካታሎግ' : 'Open AI Catalog'}</span>
                            </button>

                            {story.sector === 'wholesale' ? (
                              <button
                                type="button"
                                onClick={onOpenWholesaleTab}
                                className="text-xs font-medium text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white whitespace-nowrap"
                              >
                                {language === 'am' ? 'የጅምላ ገበያ →' : 'Wholesale Desk →'}
                              </button>
                            ) : story.sector === 'corridor' && onOpenArbaMinchHub ? (
                              <button
                                type="button"
                                onClick={onOpenArbaMinchHub}
                                className="text-xs font-medium text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white whitespace-nowrap"
                              >
                                {language === 'am' ? 'የከተማ ማዕከል →' : 'City Hub →'}
                              </button>
                            ) : linkedProduct ? (
                              <button
                                type="button"
                                onClick={() => onSelectProduct(linkedProduct)}
                                className="text-xs font-medium text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white whitespace-nowrap tabular-nums"
                              >
                                {formatMoney(linkedProduct.price_etb, currency, rates)} →
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    );
                  })
                ) : (
                  <div className="py-6 space-y-3">
                    <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
                      {language === 'am'
                        ? 'በዚህ ዘርፍ ውስጥ ያሉ ሁሉንም ዝርዝር ምርቶች በ AI ቻት ካታሎግ በቀጥታ ያግኙ።'
                        : 'Launch an interactive AI sourcing conversation covering every active listing in this trade sector.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onOriginFilterChange(sector === 'wholesale' ? 'wholesale' : 'all');
                        onOpenAiAssistant(leadStory.aiCatalogPrompt);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-semibold"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{language === 'am' ? 'ሁሉንም ካታሎጎች ይመልከቱ' : 'Explore Sector in AI Chat'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {/* 5. Embedded Live AI Chat Catalog Preview Studio */}
          <div className="pt-8 border-t border-[#ECE6DA] dark:border-[#24342C] space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#8C6A1D] dark:text-[#E2BC5B]">
                  {language === 'am' ? 'ቀጥታ የ AI ቻት ካታሎግ ስብስቦች' : 'Interactive AI Chat Catalog Studio'}
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {language === 'am'
                    ? 'በምርጫዎ ካታሎግ ይቀይሩ ወይም ወዲያውኑ AI ይጠይቁ'
                    : 'Switch Live Buyer Tracks or Ask the Sourcing AI Directly'}
                </h3>
              </div>

              <form onSubmit={handleInlineAsk} className="flex w-full lg:w-[440px] gap-2">
                <input
                  value={inlinePrompt}
                  onChange={(e) => setInlinePrompt(e.target.value)}
                  placeholder={
                    language === 'am'
                      ? 'ለምሳሌ፡ የጅምላ ማር ወይም ሶላር ኪት...'
                      : 'Ask AI Catalog (e.g. compare wholesale coffee or solar under 10k)...'
                  }
                  className="flex-1 px-3.5 py-2.5 text-xs bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-[#161A18] dark:text-[#FAF8F3] outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{language === 'am' ? 'ጠይቅ' : 'Ask AI'}</span>
                </button>
              </form>
            </div>

            {/* Catalog Channel Selector Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {catalogTracks.map((track) => {
                const Icon = track.icon;
                const isActive = track.id === activeCatalogTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setActiveCatalogId(track.id)}
                    className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isActive
                        ? 'bg-[#0F291E] text-[#FAF8F3] border-[#0F291E] dark:border-[#C59B38]'
                        : 'bg-[#FAF8F3] dark:bg-[#0D1310] text-[#161A18] dark:text-[#FAF8F3] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E] dark:hover:border-[#C59B38]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        className={`w-4 h-4 ${
                          isActive ? 'text-[#E2BC5B]' : 'text-[#0F291E] dark:text-[#E2BC5B]'
                        }`}
                      />
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'text-[#D3DCD6]' : 'text-[#5A635D] dark:text-[#A9B4AD]'
                        }`}
                      >
                        {track.totalCount} {language === 'am' ? 'ምርቶች' : 'items'}
                      </span>
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold leading-snug">
                        {language === 'am' ? track.titleAm : track.titleEn}
                      </p>
                      <p
                        className={`text-[11px] mt-1 line-clamp-1 ${
                          isActive ? 'text-[#D3DCD6]' : 'text-[#5A635D] dark:text-[#A9B4AD]'
                        }`}
                      >
                        {track.minPriceEtb !== null
                          ? `${language === 'am' ? 'ከ' : 'From'} ${formatMoney(track.minPriceEtb, currency, rates)}`
                          : language === 'am'
                            ? track.subtitleAm
                            : track.subtitleEn}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Shoppable Preview Grid for Active AI Chat Catalog Track */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-[#4D5550] dark:text-[#B3BEB7]">
                  <span className="font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
                    {language === 'am' ? activeCatalogTrack.titleAm : activeCatalogTrack.titleEn}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    {language === 'am' ? activeCatalogTrack.subtitleAm : activeCatalogTrack.subtitleEn}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAiAssistant(activeCatalogTrack.prompt)}
                  className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {language === 'am'
                      ? 'ይህን ካታሎግ በሙሉ AI ውይይት ክፈት'
                      : 'Continue This Catalog in Full AI Chat →'}
                  </span>
                </button>
              </div>

              {activeCatalogTrack.items.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {activeCatalogTrack.items.map((item) => {
                    const safeImg = getSafeImageUrl(item.image_url);
                    const showImg = Boolean(safeImg && !failedImages[item.id]);
                    const displayTitle = language === 'am' && item.title_am ? item.title_am : item.title;
                    const isAdded = Boolean(addedIds[item.id]);

                    return (
                      <article
                        key={`${activeCatalogTrack.id}-${item.id}`}
                        className="group bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => onSelectProduct(item)}
                            className="block w-full aspect-[4/3] bg-[#EFEAE0] dark:bg-[#19231E] overflow-hidden"
                          >
                            {showImg ? (
                              <img
                                src={safeImg}
                                alt={displayTitle}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                onError={() =>
                                  setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                                }
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#5A635D]">
                                <Package className="w-6 h-6" />
                              </div>
                            )}
                          </button>

                          <div className="p-4 space-y-1.5">
                            <p className="text-[11px] uppercase tracking-wider text-[#5A635D] dark:text-[#98A69E] truncate">
                              {item.category_name} · {item.city}
                            </p>
                            <button
                              type="button"
                              onClick={() => onSelectProduct(item)}
                              className="text-left block w-full"
                            >
                              <h4 className="font-display text-sm font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2 group-hover:underline">
                                {displayTitle}
                              </h4>
                            </button>

                            <div className="pt-1 flex items-baseline justify-between gap-2">
                              <span className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                                {formatMoney(item.price_etb, currency, rates)}
                              </span>
                              {item.wholesale_price_etb && (
                                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                                  MOQ {item.moq}: {formatMoney(item.wholesale_price_etb, currency, rates)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 border-t border-[#ECE6DA] dark:border-[#1E2A23] flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleInlineQuickAdd(item)}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                              isAdded
                                ? 'bg-emerald-700 text-white'
                                : 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] hover:opacity-90'
                            }`}
                          >
                            {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                            <span>
                              {isAdded
                                ? language === 'am'
                                  ? 'ገብቷል'
                                  : 'Added'
                                : language === 'am'
                                  ? 'ወደ ጋሪ'
                                  : 'Add to Cart'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const phone = item.seller_phone || '0716904480';
                              openDirectChat(
                                'wa',
                                `Selam ${item.seller_name}! I saw "${item.title}" in the FINDIT ETHIO AI Catalog (${formatMoney(item.price_etb, currency, rates)}).`,
                                phone
                              );
                            }}
                            aria-label={`Chat with ${item.seller_name} on WhatsApp`}
                            className="p-2 rounded-lg bg-[#EFEAE0] dark:bg-[#19231E] text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#1FA855] hover:text-white transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="p-6 rounded-2xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1310] flex items-center justify-between gap-4">
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                    {language === 'am'
                      ? 'በዚህ ምድብ ውስጥ ምርቶችን በ AI ቻት ይፈልጉ።'
                      : 'No direct local items loaded for this track yet—ask the AI Chat Catalog to search across global suppliers.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenAiAssistant(activeCatalogTrack.prompt)}
                    className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-semibold shrink-0"
                  >
                    {language === 'am' ? 'AI ጠይቅ' : 'Ask AI'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
