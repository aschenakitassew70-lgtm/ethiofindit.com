import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Car,
  Clock,
  Coffee,
  Home,
  MessageCircle,
  Search,
  ShieldCheck,
  Shirt,
  Smartphone,
  Sofa,
  Tag,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Category, LanguageCode, Product } from '../types/marketplace';

interface HeroProps {
  language: LanguageCode;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cityFilter: string;
  onCityFilterChange: (city: string) => void;
  onSelectCategory: (slug: string) => void;
  onExecuteSearch: () => void;
  onExploreGlobalHub?: () => void;
  totalProductsCount: number;
}

export const ETHIOPIAN_REGIONS = [
  { id: 'All', label: 'All Ethiopia', labelAm: 'መላው ኢትዮጵያ' },
  { id: 'Addis Ababa', label: 'Addis Ababa', labelAm: 'አዲስ አበባ' },
  { id: 'Adama', label: 'Adama', labelAm: 'አዳማ' },
  { id: 'Bahir Dar', label: 'Bahir Dar', labelAm: 'ባህር ዳር' },
  { id: 'Hawassa', label: 'Hawassa', labelAm: 'ሀዋሳ' },
  { id: 'Mekelle', label: 'Mekelle', labelAm: 'መቀሌ' },
  { id: 'Dire Dawa', label: 'Dire Dawa', labelAm: 'ድሬዳዋ' },
  { id: 'Arba Minch', label: 'Arba Minch', labelAm: 'አርባምንጭ' },
  { id: 'Jimma', label: 'Jimma', labelAm: 'ጅማ' },
];

export function HighTrustHeroSection({
  language,
  searchQuery,
  onSearchChange,
  cityFilter,
  onCityFilterChange,
  onSelectCategory,
  onExecuteSearch,
  onExploreGlobalHub,
  totalProductsCount,
}: HeroProps) {
  const isAm = language === 'am';
  const [heroImgError, setHeroImgError] = useState(false);

  const POPULAR_SEARCH_TAGS = [
    { label: isAm ? 'ስማርት ስልኮች' : 'Verified Phones', query: 'iPhone', cat: 'smartphones-accessories' },
    { label: isAm ? 'መኪኖች' : 'Electric & City Cars', query: 'EV', cat: 'vehicles' },
    { label: isAm ? 'የአዲስ አበባ ቤቶች' : 'Addis Real Estate', query: 'Addis', cat: 'real-estate' },
    { label: isAm ? 'ነጭ ማር እና ቡና' : 'Coffee & White Honey', query: 'Honey', cat: 'coffee-spices' },
    { label: isAm ? 'ሁሉም ቅናሾች' : 'Featured Deals', query: '', cat: 'All' },
  ];

  return (
    <section className="rounded-3xl overflow-hidden bg-white dark:bg-[#121A16] border border-[#E3DDD0] dark:border-[#22322A] shadow-xs">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Column: Editorial Headline, Value Proposition, and Search Bar */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8">
          <div className="space-y-5">
            <p className="text-xs font-medium text-[#8B6A1E] dark:text-[#E2BC5B] tracking-wide flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B] shrink-0" />
              <span>
                {isAm
                  ? '100% እውነተኛ ዋጋዎች · የተረጋገጡ ነጋዴዎች · 10 ዓለም አቀፍ ክፍሎች'
                  : 'Upfront ETB Pricing · Verified Ethiopian Sellers · 10 Global Divisions'}
              </span>
            </p>

            <h1
              className="font-display font-semibold tracking-tight text-[#0F291E] dark:text-[#FAF8F3] leading-[1.08]"
              style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.45rem)', textWrap: 'balance' }}
            >
              {isAm
                ? 'በኢትዮጵያ የሚፈልጉትን ሁሉ በአንድ ታማኝ መድረክ ያግኙ።'
                : 'Find Anything in Ethiopia—Verified Prices, Zero Guesswork.'}
            </h1>

            <p className="text-[15px] sm:text-base text-[#4D5550] dark:text-[#B5C0B9] max-w-xl leading-relaxed">
              {isAm
                ? 'በአዲስ አበባ እና በመላው ኢትዮጵያ ኤሌክትሮኒክስ፣ ተሽከርካሪዎች፣ ቤቶች፣ ልዩ ቡና እና ስራዎችን በግልጽ ዋጋ ይፈልጉ።'
                : 'Shop active listings across electronics, vehicles, homes, artisan coffee, jobs, courses, and local services across Addis Ababa and every Ethiopian hub.'}
            </p>

            {/* Primary Search Control */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onExecuteSearch();
              }}
              className="flex flex-col sm:flex-row items-stretch bg-[#FAF8F3] dark:bg-[#0B110E] p-1.5 rounded-xl border border-[#D8D0C0] dark:border-[#283930] focus-within:border-[#0F291E] dark:focus-within:border-[#C59B38] transition-colors gap-1.5"
            >
              <div className="flex-1 flex items-center min-w-0 px-3">
                <Search className="w-4 h-4 text-[#636D66] dark:text-[#9AA69F] shrink-0 mr-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={
                    isAm
                      ? 'እቃ፣ ብራንድ ወይም ከተማ ይፈልጉ (iPhone, EV, ሶፋ)...'
                      : 'Search items, brands, or cities (iPhone 15, EV, Yirgacheffe)...'
                  }
                  className="w-full text-sm font-medium text-[#161A18] dark:text-[#FAF8F3] bg-transparent outline-none placeholder:text-[#848E87] min-h-[42px]"
                />
              </div>

              <div className="sm:border-l border-[#E3DDD0] dark:border-[#24342C] px-2 flex items-center shrink-0">
                <select
                  value={cityFilter || 'All'}
                  onChange={(e) => onCityFilterChange(e.target.value)}
                  aria-label="Filter by Ethiopian city"
                  className="w-full sm:w-auto text-xs font-medium bg-transparent text-[#161A18] dark:text-[#FAF8F3] outline-none cursor-pointer min-h-[42px]"
                >
                  {ETHIOPIAN_REGIONS.map((r) => (
                    <option key={r.id} value={r.id} className="text-[#161A18] bg-white dark:bg-[#131B17] dark:text-[#FAF8F3]">
                      {isAm ? r.labelAm : r.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F291E] dark:bg-[#C59B38] hover:bg-[#173D2D] dark:hover:bg-[#D4AA46] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold rounded-lg transition-colors shrink-0 cursor-pointer whitespace-nowrap min-h-[42px]"
              >
                <span>{isAm ? 'ፈልግ' : 'Search Listings'}</span>
              </button>
            </form>

            {/* Quick Interactive Filter Shortcuts (Clean Typographic Buttons) */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs">
              <span className="text-[#6B746D] dark:text-[#98A49D] font-medium">
                {isAm ? 'ታዋቂ ፍለጋዎች፡' : 'Trending:'}
              </span>
              {POPULAR_SEARCH_TAGS.map((tag) => (
                <button
                  key={tag.label}
                  type="button"
                  onClick={() => {
                    onSearchChange(tag.query);
                    onSelectCategory(tag.cat);
                    onExecuteSearch();
                  }}
                  className="text-[#0F291E] dark:text-[#E2BC5B] hover:underline underline-offset-4 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {tag.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#ECE6DA] dark:border-[#202E27] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onExecuteSearch}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold rounded-lg hover:opacity-95 transition-opacity whitespace-nowrap min-h-[42px] cursor-pointer"
              >
                <span>{isAm ? 'ገበያውን ያስሱ' : 'Explore Marketplace'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              {onExploreGlobalHub && (
                <button
                  type="button"
                  onClick={onExploreGlobalHub}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#283930] rounded-lg hover:border-[#C59B38] transition-colors whitespace-nowrap min-h-[42px] cursor-pointer"
                >
                  <span>{isAm ? '10 ዓለም አቀፍ ክፍሎች' : '10 Global Divisions'}</span>
                </button>
              )}
            </div>

            <p className="text-xs font-mono text-[#5A645D] dark:text-[#9AA69F] tabular-nums">
              {totalProductsCount > 0 ? `${totalProductsCount}+ verified active items` : 'Live Addis & Regional Inventory'}
            </p>
          </div>
        </div>

        {/* Right Column: Full-Height Editorial Showroom Photography */}
        <div className="lg:col-span-6 relative min-h-[300px] sm:min-h-[380px] lg:min-h-full bg-[#0F291E] overflow-hidden">
          {!heroImgError ? (
            <img
              src="/src/assets/images/flagship_hero_addis_luxury_1797349661779.jpg"
              alt="Sunlit contemporary Addis Ababa gallery displaying brass coffee service, handwoven cotton textiles, and modern flagship electronics"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-10 bg-gradient-to-br from-[#0F291E] to-[#1D4634] text-[#FAF8F3]">
              <span className="font-display text-2xl font-semibold">Ethio Find It · Addis Ababa</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#081911]/85 via-black/20 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-[#FAF8F3] flex items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#E2BC5B]">
                Addis Ababa · Global Export Corridor
              </p>
              <p className="font-display text-lg sm:text-xl font-medium leading-snug max-w-sm">
                {isAm
                  ? 'የኢትዮጵያ የእጅ ጥበብ፣ ቴክኖሎጂ እና የንግድ ማዕከል'
                  : 'Heirloom Craft, Flagship Tech & Verified Commerce'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('coffee-spices');
                onExecuteSearch();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/25 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Shop Curated</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function WhyTrustEthioFindItBar({ language }: { language: LanguageCode }) {
  const isAm = language === 'am';

  const TRUST_PILLARS = [
    {
      icon: Tag,
      title: isAm ? '100% እውነተኛ ዋጋ' : 'Upfront ETB Pricing',
      desc: isAm
        ? 'እያንዳንዱ እቃ ግልጽ የብር ዋጋ አለው — መገመት የለም።'
        : 'Transparent Birr & USD conversions on every listing.',
    },
    {
      icon: BadgeCheck,
      title: isAm ? 'የተረጋገጡ ነጋዴዎች' : 'ID-Verified Merchants',
      desc: isAm
        ? 'የተረጋገጡ ግለሰቦች እና የተመዘገቡ ሱቆች ብቻ።'
        : 'Buy with confidence from verified local shops and exporters.',
    },
    {
      icon: Clock,
      title: isAm ? 'ትኩስ ማስታወቂያዎች' : '21-Day Auto-Fresh Ads',
      desc: isAm
        ? 'ያለቀባቸው ማስታወቂያዎች በራሳቸው ስለሚወገዱ ጊዜ አያባክኑም።'
        : 'Listings expire every 21 days so inventory stays active.',
    },
    {
      icon: MessageCircle,
      title: isAm ? 'ቀጥተኛ እና ደህንነቱ የተጠበቀ ግንኙነት' : 'Escrow & Direct Chat',
      desc: isAm
        ? 'በቴሌግራም ወይም በስልክ በቀጥታ ተገናኝተው ይገበያዩ።'
        : 'Direct seller chat plus escrow-backed B2B settlement.',
    },
  ];

  return (
    <section aria-label="Platform Trust Guarantees" className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="bg-white dark:bg-[#121A16] border border-[#E3DDD0] dark:border-[#22322A] rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#ECE6DA] dark:divide-[#202E27]">
        {TRUST_PILLARS.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div key={idx} className="p-5 flex items-start gap-3.5">
              <Icon className="w-5 h-5 text-[#9E7823] dark:text-[#E2BC5B] shrink-0 mt-0.5 stroke-[1.8]" />
              <div className="space-y-1">
                <h2 className="font-display font-semibold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                  {card.title}
                </h2>
                <p className="text-xs text-[#5A645D] dark:text-[#A9B4AD] leading-relaxed">
                  {card.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

interface CategoryGridProps {
  language: LanguageCode;
  categories: Category[];
  products: Product[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  onScrollToCatalog: () => void;
}

export function VisualOneTapCategoryGrid({
  language,
  products,
  selectedCategory,
  onSelectCategory,
  onScrollToCatalog,
}: CategoryGridProps) {
  const isAm = language === 'am';
  const [failedCats, setFailedCats] = useState<Record<string, boolean>>({});

  const CORE_PILLARS = useMemo(() => {
    return [
      {
        id: 'electronics',
        title: isAm ? 'ስልኮችና ኤሌክትሮኒክስ' : 'Phones & Studio Tech',
        sub: isAm ? 'ስማርት ስልኮች፣ ላፕቶፖች፣ ቲቪዎች' : 'Flagship Phones, Laptops, Audio',
        icon: Smartphone,
        imageUrl: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
        slugs: ['smartphones-accessories', 'electronics-gadgets', 'computers-technology', 'unique-gadgets'],
      },
      {
        id: 'vehicles',
        title: isAm ? 'ተሽከርካሪዎችና EV' : 'Vehicles, EV & Parts',
        sub: isAm ? 'መኪኖች፣ ባጃጅ፣ ሞተር ሳይክሎች' : 'Electric SUVs, Bajaj, Motorcycles',
        icon: Car,
        imageUrl: '/src/assets/images/flagship_mobility_ev_1797349662859.jpg',
        slugs: ['vehicles', 'automotive-motorcycle'],
      },
      {
        id: 'terroir',
        title: isAm ? 'ቡና፣ ማር እና ቅመማ ቅመም' : 'Coffee, Honey & Origin',
        sub: isAm ? 'ይርጋጨፌ፣ ነጭ ማር፣ ወይን' : 'Yirgacheffe Roast, White Honey, Wine',
        icon: Coffee,
        imageUrl: '/src/assets/images/flagship_artisan_atelier_1797349663346.jpg',
        slugs: ['coffee-spices', 'agriculture-farming'],
      },
      {
        id: 'real-estate',
        title: isAm ? 'ቤቶች እና መሬት' : 'Real Estate & Living',
        sub: isAm ? 'ኪራይ፣ ሽያጭ፣ አፓርታማዎች' : 'Apartments, Villas, Commercial',
        icon: Home,
        imageUrl: '/src/assets/images/prod_modern_apartment_1795614472254.jpg',
        slugs: ['real-estate'],
      },
      {
        id: 'furniture',
        title: isAm ? 'የቤት ዕቃዎችና ፈርኒቸር' : 'Interior & Furniture',
        sub: isAm ? 'ሶፋዎች፣ አልጋዎች፣ የኩሽና እቃዎች' : 'Walnut Tables, Sofas, Decor',
        icon: Sofa,
        imageUrl: '/src/assets/images/pinterest_interior_sofa_1796929646231.jpg',
        slugs: ['furniture-interior', 'home-appliances', 'kitchen-household'],
      },
      {
        id: 'fashion',
        title: isAm ? 'ፋሽንና ጥበብ' : 'Fashion, Craft & Services',
        sub: isAm ? 'ልብሶች፣ ጫማዎች፣ አገልግሎቶች' : 'Handwoven Tibeb, Leather, Local Pros',
        icon: Shirt,
        imageUrl: '/src/assets/images/pinterest_fashion_habesha_1796929645578.jpg',
        slugs: ['fashion-clothing', 'shoes-accessories', 'beauty-personal-care', 'art-handmade', 'local-services'],
      },
    ];
  }, [isAm]);

  const countsByPillar = useMemo(() => {
    const res: Record<string, number> = {};
    for (const pillar of CORE_PILLARS) {
      const matchCount = products.filter((p) => {
        const catSlug = (p.category_slug || '').toLowerCase();
        return pillar.slugs.some((s) => catSlug.includes(s) || s.includes(catSlug));
      }).length;
      res[pillar.id] = matchCount;
    }
    return res;
  }, [CORE_PILLARS, products]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[#E3DDD0] dark:border-[#202E27] pb-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8B6A1E] dark:text-[#E2BC5B]">
            {isAm ? 'ዋና የገበያ ክፍሎች' : 'Curated Departments'}
          </p>
          <h2 className="font-display font-semibold text-2xl sm:text-3xl tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'በምድብ ይፈልጉ' : 'Explore by Department'}
          </h2>
        </div>
        <p className="text-xs text-[#5A645D] dark:text-[#A9B4AD]">
          {isAm ? 'በአንድ ንክኪ የተረጋገጡ እቃዎችን ይመልከቱ' : 'One tap to filter verified retail & wholesale listings'}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {CORE_PILLARS.map((col) => {
          const Icon = col.icon;
          const count = countsByPillar[col.id] || 0;
          const isSelected = col.slugs.some((s) => selectedCategory.includes(s));
          const imgFailed = Boolean(failedCats[col.id]);

          return (
            <button
              key={col.id}
              type="button"
              onClick={() => {
                onSelectCategory(col.slugs.join(','));
                onScrollToCatalog();
              }}
              className={`relative aspect-[4/3] sm:aspect-[16/10] rounded-2xl overflow-hidden text-left transition-all duration-300 group cursor-pointer bg-[#0F291E] ${
                isSelected
                  ? 'ring-2 ring-[#C59B38] shadow-md'
                  : 'border border-[#E3DDD0] dark:border-[#24342C] hover:-translate-y-0.5 hover:shadow-lg'
              }`}
            >
              {!imgFailed && (
                <img
                  src={col.imageUrl}
                  alt={col.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setFailedCats((prev) => ({ ...prev, [col.id]: true }))}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#06140E]/90 via-[#0A2218]/40 to-black/10 pointer-events-none" />

              <div className="relative z-10 h-full p-4 sm:p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 text-white/90">
                  <Icon className="w-5 h-5 text-[#E2BC5B] shrink-0" />
                  {count > 0 && (
                    <span className="text-[11px] font-mono text-[#E8E2D4] tabular-nums">
                      {count} active
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-display font-semibold text-base sm:text-lg text-white leading-snug">
                    {col.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-[#D5E0D9] line-clamp-1 mt-0.5">
                    {col.sub}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function HowItWorksGuide({ language }: { language: LanguageCode }) {
  const isAm = language === 'am';

  const STEPS = [
    {
      num: '01',
      title: isAm ? 'ፈልግ ወይም በነፃ ለጥፍ' : 'Search or List in 60 Seconds',
      desc: isAm
        ? 'በከተማና በዋጋ ማጣሪያ እቃዎችን ያግኙ፣ ወይም የራስዎን ምርት በነፃ ይለጥፉ።'
        : 'Filter active ETB & USD listings by city and condition, or publish verified retail and wholesale inventory.',
    },
    {
      num: '02',
      title: isAm ? 'በቀጥታ ተነጋገሩ' : 'Connect & Negotiate Directly',
      desc: isAm
        ? 'ለሻጩ በቴሌግራም ወይም በስልክ በቀጥታ በመደወል ጥያቄዎን ይጠይቁ።'
        : 'Message verified sellers directly via live chat, Telegram, or Smart Bargain without middleman markup.',
    },
    {
      num: '03',
      title: isAm ? 'አይተህ በሰላም ክፈል' : 'Inspect & Settle Safely',
      desc: isAm
        ? 'እቃውን በአካል አይተው ካረጋገጡ በኋላ ክፍያዎን በደህንነት ይፈጽሙ።'
        : 'Meet in verified public hubs for Cash on Delivery or lock B2B shipments through protected escrow.',
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6">
      <div className="bg-white dark:bg-[#121A16] border border-[#E3DDD0] dark:border-[#22322A] rounded-3xl p-6 sm:p-10 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#ECE6DA] dark:border-[#202E27] pb-5">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8B6A1E] dark:text-[#E2BC5B]">
              {isAm ? 'ቀላል ባለ 3-ደረጃ ሂደት' : 'Transparent Trade Workflow'}
            </p>
            <h2 className="font-display font-semibold text-2xl sm:text-3xl text-[#0F291E] dark:text-[#FAF8F3] mt-1">
              {isAm ? 'Ethio Find It እንዴት ይሰራል?' : 'How Ethio Find It Works'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#5A645D] dark:text-[#A9B4AD] max-w-md">
            {isAm ? 'ለገዢዎችና ለሻጮች እኩል የተመቸ ፈጣንና አስተማማኝ ግብይት።' : 'Designed for everyday shoppers, fleet buyers, and Ethiopian exporters.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
          {STEPS.map((s) => (
            <div key={s.num} className="space-y-2.5">
              <p className="font-mono text-xs font-semibold text-[#9E7823] dark:text-[#E2BC5B] tabular-nums">
                {s.num}.
              </p>
              <h3 className="font-display font-semibold text-lg text-[#0F291E] dark:text-[#FAF8F3]">
                {s.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#5A645D] dark:text-[#A9B4AD] leading-relaxed">
                {s.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
