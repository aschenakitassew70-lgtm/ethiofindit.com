import {
  Bike,
  Bot,
  Building,
  Car,
  Laptop,
  ChevronLeft,
  ChevronRight,
  Globe,
  Heart,
  Home,
  Languages,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  TrendingUp,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { SUPPORT_PHONE } from '../lib/i18n';
import type { GlobalDivisionConfig } from '../types/globalPlatform';
import type { Category, CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import type { PolicyTab } from './PolicyModal';
import type { ActiveTab } from './TopBar';
import { EarnWalletIcon } from './EarnWithFinditPortal';
import { GoldWalletRadarSvg } from './MoneyRadarIcon';
import { MoneyBridge2070Orb } from './MoneyBridge2070Icon';

interface SideBrowseDrawerProps {
  open: boolean;
  onClose: () => void;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  divisions?: GlobalDivisionConfig[];
  categories: Category[];
  language: LanguageCode;
  onToggleLanguage: () => void;
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: MarketplaceUser | null;
  cartCount: number;
  wishlistCount: number;
  onOpenAuth: () => void;
  onOpenCart: () => void;
  onOpenChat: () => void;
  onOpenPostListing: () => void;
  onOpenAiAssistant: () => void;
  onOpenPolicy: (tab: PolicyTab) => void;
  onSelectDepartment: (categorySlug: string) => void;
  onSelectOrigin: (origin: 'all' | 'local' | 'global' | 'wholesale' | 'digital' | 'saved') => void;
  onSelectCity: (city: string) => void;
  onSelectMarketItems?: () => void;
  onOpenClientOutreach?: () => void;
  onOpenSmartBargain?: () => void;
  onOpenSponsor?: () => void;
  onOpenFindit2070?: () => void;
  onOpenOpportunityFoundry?: () => void;
  onOpenGlobalIntelligence?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenCustomize?: () => void;
  onResetHome: () => void;
}

type DrawerView = 'main' | 'departments' | 'cities';

const TOP_DEPARTMENTS: Array<{ label: string; labelAm: string; slug: string }> = [
  { label: 'Home & Living', labelAm: 'የቤት ዕቃዎች', slug: 'home-appliances,furniture-interior,kitchen-household' },
  { label: 'Health & Household', labelAm: 'ጤና እና የግል እንክብካቤ', slug: 'beauty-personal-care' },
  { label: 'Digital Products', labelAm: 'ዲጂታል ምርቶች', slug: 'digital-products' },
  { label: 'Electronics & PC', labelAm: 'ኤሌክትሮኒክስ እና ኮምፒውተር', slug: 'electronics-gadgets,smartphones-accessories,computers-technology,unique-gadgets' },
  { label: 'Coffee, Honey & Wine', labelAm: 'ቡና፣ ማር እና ወይን', slug: 'coffee-spices,agriculture-farming' },
  { label: 'Vehicles & Mobility', labelAm: 'ተሽከርካሪዎች', slug: 'vehicles,automotive-motorcycle' },
  { label: 'Real Estate', labelAm: 'ሪል እስቴት', slug: 'real-estate' },
  { label: 'Industrial & Solar', labelAm: 'ኢንዱስትሪ እና ሶላር', slug: 'industrial-equipment' },
  { label: 'Handmade Crafts', labelAm: 'የእጅ ጥበብ', slug: 'art-handmade' },
  { label: 'Fashion & Textiles', labelAm: 'ፋሽን እና አልባሳት', slug: 'fashion-clothing,shoes-accessories' },
  { label: 'Local Services', labelAm: 'የአገር ውስጥ አገልግሎቶች', slug: 'local-services' },
];

const ETHIOPIAN_CITIES = [
  'All',
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
];

export function SideBrowseDrawer({
  open,
  onClose,
  activeTab,
  onTabChange,
  divisions = [],
  categories,
  language,
  onToggleLanguage,
  currency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  user,
  cartCount,
  wishlistCount,
  onOpenAuth,
  onOpenCart,
  onOpenChat,
  onOpenPostListing,
  onOpenAiAssistant,
  onOpenPolicy,
  onSelectDepartment,
  onSelectOrigin,
  onSelectCity,
  onSelectMarketItems,
  onOpenClientOutreach,
  onOpenSmartBargain,
  onOpenSponsor,
  onOpenFindit2070,
  onOpenOpportunityFoundry,
  onOpenGlobalIntelligence,
  onOpenLiveEarning,
  onOpenCustomize,
  onResetHome,
}: SideBrowseDrawerProps) {
  const [subView, setSubView] = useState<DrawerView>('main');
  const [deptCounts, setDeptCounts] = useState<Record<string, number>>({});
  const isAm = language === 'am';

  useEffect(() => {
    if (!open) return;
    fetch('/api/discovery/departments')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { departments?: Array<{ category_slugs_csv: string; approved_count: number }> } | null) => {
        if (!Array.isArray(d?.departments)) return;
        const map: Record<string, number> = {};
        for (const dept of d.departments) {
          map[dept.category_slugs_csv] = dept.approved_count;
        }
        setDeptCounts(map);
      })
      .catch(() => {});
  }, [open]);

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => setSubView('main'), 220);
      return () => clearTimeout(timer);
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const act = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Browse FINDIT ETHIO">
          {/* Dark Scrim Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px]"
          />

          {/* Left Slide-Out Drawer (Amazon Browse Pattern) */}
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-[84vw] max-w-[360px] h-full bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Top Dark Header Band matching Amazon Browse Header */}
            <div className="bg-[#0F291E] dark:bg-[#08120D] text-[#FAF8F3] px-5 pt-4 pb-5 shrink-0 border-b border-[#C59B38]/25">
              <div className="flex items-center justify-end mb-2">
                <button
                  type="button"
                  onClick={() => act(onOpenAuth)}
                  className="inline-flex items-center gap-2 min-h-[40px] px-2 -mr-2 text-sm font-medium text-[#FAF8F3] hover:text-[#E2BC5B] transition-colors"
                >
                  <span className="truncate max-w-[180px]">
                    {user ? `${isAm ? 'ሰላም' : 'Hello'}, ${user.name.split(' ')[0]}` : isAm ? 'ይግቡ' : 'Sign in'}
                  </span>
                  <UserIcon className="w-5 h-5 shrink-0" />
                </button>
              </div>
              <div>
                <p className="text-xs font-medium tracking-wide text-[#D6AE4B]">
                  {isAm ? 'ያስሱ' : 'Browse'}
                </p>
                <p className="font-display text-2xl font-bold tracking-tight text-[#FAF8F3] leading-tight">
                  FINDIT ETHIO
                </p>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#E6E1D6] dark:divide-[#223028]">
              {subView !== 'main' ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setSubView('main')}
                    className="w-full px-5 min-h-[48px] flex items-center gap-2.5 text-sm font-bold bg-[#F3EFE6] dark:bg-[#19241E] text-[#0F291E] dark:text-[#E2BC5B] border-b border-[#E3DDD0] dark:border-[#24342C]"
                  >
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span>{isAm ? 'ዋና ማውጫ' : 'Main Menu'}</span>
                  </button>

                  {subView === 'departments' && (
                    <div className="py-2">
                      <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                        {isAm ? 'ሁሉም የንግድ ምድቦች' : `All Departments (${categories.length})`}
                      </div>
                      <button
                        type="button"
                        onClick={() => act(() => onSelectDepartment('All'))}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm font-semibold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span>{isAm ? 'ሁሉም ምድቦች' : 'All Listings'}</span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat.slug}
                          type="button"
                          onClick={() => act(() => onSelectDepartment(cat.slug))}
                          className="w-full px-5 min-h-[44px] py-2 flex items-center justify-between gap-3 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="truncate">
                            {isAm && cat.name_am ? cat.name_am : cat.name_en}
                          </span>
                          <span className="text-xs font-mono tabular-nums text-[#6B736E] dark:text-[#98A69D] shrink-0">
                            {cat.product_count ?? ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {subView === 'cities' && (
                    <div className="py-2">
                      <div className="px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                        {isAm ? 'የኢትዮጵያ ከተሞች እና ዓለም አቀፍ' : 'Ethiopian Cities & Trade Hubs'}
                      </div>
                      {ETHIOPIAN_CITIES.map((city) => (
                        <button
                          key={city}
                          type="button"
                          onClick={() => act(() => onSelectCity(city))}
                          className="w-full px-5 min-h-[46px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="flex items-center gap-2.5">
                            <MapPin className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0" />
                            <span>{city === 'All' ? (isAm ? 'ሁሉም ከተሞች' : 'All Cities & Global') : city}</span>
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#78827C]" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* 1. FINDIT ETHIO & GLOBAL Home Rows */}
                  <div>
                    <button
                      type="button"
                      onClick={() => act(onResetHome)}
                      className={`w-full px-5 min-h-[48px] flex items-center justify-between text-[15px] font-bold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'marketplace' ? 'text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span>{isAm ? 'FINDIT ETHIO መነሻ' : 'FINDIT ETHIO Home'}</span>
                      <Home className="w-5 h-5 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('money-bridge'))}
                      className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-gradient-to-r from-[#0A1F18]/10 to-[#C59B38]/15 hover:from-[#0A1F18]/20 hover:to-[#C59B38]/25 transition-colors text-left ${
                        activeTab === 'money-bridge' ? 'font-bold ring-1 ring-[#C59B38]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <MoneyBridge2070Orb className="w-6 h-6 shrink-0" />
                        <span className="truncate">
                          <span className="block font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                            FINDIT MONEY BRIDGE 2070
                          </span>
                          <span className="block text-[10px] text-[#5E6B64] dark:text-[#A3B3AA] truncate">
                            {isAm ? 'ፍላጎትን ወደ ንግድ ዕድል ይቀይሩ' : 'Turn Every Unfulfilled Demand Into Opportunity'}
                          </span>
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold shrink-0">
                        2070
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('first-money'))}
                      className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#0F291E]/5 hover:bg-[#C59B38]/15 transition-colors text-left ${
                        activeTab === 'first-money' ? 'font-bold ring-1 ring-[#C59B38]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <TrendingUp className="w-5 h-5 text-[#C59B38] shrink-0" />
                        <span className="truncate">
                          <span className="block font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                            FIRST MONEY ENGINE · HUNTER
                          </span>
                          <span className="block text-[10px] text-[#5E6B64] dark:text-[#A3B3AA] truncate">
                            {isAm ? 'ፍላጎት ያግኙ። አቅራቢ ያግኙ። ሽያጭ ይዝጉ።' : 'Find a Need. Find a Supplier. Close a Deal.'}
                          </span>
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-700 text-white font-bold shrink-0">
                        REAL CASH
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('deal-connector'))}
                      className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#0F291E]/5 hover:bg-[#C59B38]/15 transition-colors text-left ${
                        activeTab === 'deal-connector' ? 'font-bold ring-1 ring-[#C59B38]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ShieldCheck className="w-5 h-5 text-[#C59B38] shrink-0" />
                        <span className="truncate">
                          <span className="block font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                            AI DEAL CONNECTOR
                          </span>
                          <span className="block text-[10px] text-[#5E6B64] dark:text-[#A3B3AA] truncate">
                            {isAm ? 'ገዢዎችን ያግኙ · ሻጮችን ያገናኙ · ኮሚሽን ያግኙ' : 'Find Buyers · Connect Sellers · Earn Commissions'}
                          </span>
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold shrink-0">
                        5 AI
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('global-brokers'))}
                      className={`w-full px-5 min-h-[50px] flex items-center justify-between text-sm bg-[#0F291E]/5 hover:bg-[#C59B38]/15 transition-colors text-left ${
                        activeTab === 'global-brokers' ? 'font-bold ring-1 ring-[#C59B38]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Bot className="w-5 h-5 text-[#C59B38] shrink-0" />
                        <span className="truncate">
                          <span className="block font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                            GLOBAL AI BROKERS
                          </span>
                          <span className="block text-[10px] text-[#5E6B64] dark:text-[#A3B3AA] truncate">
                            {isAm ? 'ግሎባል ስካውት · ገዢ ሃንተር · ዲል ብሮከር' : 'Global Scout · Customer Hunter · Deal Broker'}
                          </span>
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold shrink-0">
                        3-BROKER
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('global-hub'))}
                      className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm font-bold hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'global-hub' ? 'text-[#0F291E] dark:text-[#E2BC5B]' : 'text-[#9E7823] dark:text-[#E2BC5B]'
                      }`}
                    >
                      <span>{isAm ? '🌍 FINDIT GLOBAL (10 ክፍሎች)' : '🌍 FINDIT GLOBAL Hub (10 Divisions)'}</span>
                      <Globe className="w-4 h-4 shrink-0" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('global-search'))}
                      className="w-full px-5 min-h-[42px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ሁሉንም ክፍሎች ይፈልጉ' : 'Universal Global Search (Ctrl+K)'}</span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('account'))}
                      className="w-full px-5 min-h-[42px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'የተዋሃደ መለያ እና CV' : 'Unified Account, CV & Saved'}</span>
                      <UserIcon className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('earn-with-findit'))}
                      className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm bg-emerald-50/80 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors text-left ${
                        activeTab === 'earn-with-findit' ? 'font-bold ring-1 ring-emerald-500/40' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <EarnWalletIcon className="w-5 h-5 shrink-0" />
                        <span className="font-extrabold text-emerald-700 dark:text-emerald-400">
                          EARN WITH FINDIT
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">
                        80/20
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('request-anything'))}
                      className={`w-full px-5 min-h-[46px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'request-anything' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#C59B38]" />
                        <span className="font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                          {isAm ? 'ማንኛውንም ይጠይቁ (AI ፈላጊ)' : 'Request Anything (Let AI Find It)'}
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                        Free AI
                      </span>
                    </button>
                  </div>

                  {/* 1B. Active FINDIT GLOBAL Divisions */}
                  {divisions.filter((d) => d.enabled && d.slug !== 'market').length > 0 && (
                    <div className="py-2">
                      <div className="px-5 py-2 text-[14px] font-bold text-[#121A15] dark:text-[#FAF8F3] flex items-center justify-between">
                        <span>{isAm ? 'FINDIT GLOBAL ክፍሎች' : 'FINDIT GLOBAL Divisions'}</span>
                        <span className="text-[10px] font-mono text-[#9E7823] dark:text-[#E2BC5B]">
                          {divisions.filter((d) => d.enabled).length}/10 Active
                        </span>
                      </div>
                      {divisions
                        .filter((d) => d.enabled && d.slug !== 'market')
                        .map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => act(() => onTabChange(d.slug as ActiveTab))}
                            className={`w-full px-5 min-h-[40px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                              activeTab === d.slug ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                            }`}
                          >
                            <span>{isAm ? d.nameAm : d.name}</span>
                            <span className="text-[10px] font-mono text-[#78827C]">{d.id}</span>
                          </button>
                        ))}
                    </div>
                  )}

                  {/* 2. Trending & Live Hubs (One-Touch) */}
                  <div className="py-2">
                    <div className="px-5 py-2.5 text-[15px] font-bold text-[#121A15] dark:text-[#FAF8F3] flex items-center justify-between">
                      <span>{isAm ? 'ታዋቂ እና የAI ገበያዎች' : 'Trending & Hubs'}</span>
                      <TrendingUp className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                    </div>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('motors'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'motors' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#C59B38]">
                        <Bike className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '🏍️ ሞተሮች እና ፕልሳር (100+)' : '🏍️ Motors & Pulsar Hub (100+)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#C59B38] font-bold">
                        100+
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('cars'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'cars' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#C59B38]">
                        <Car className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '🚗 መኪኖች እና መለዋወጫ (100+)' : '🚗 Cars & Spares Hub (100+)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#C59B38] font-bold">
                        100+
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('real-estate'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'real-estate' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#C59B38]">
                        <Building className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '🏢 ሪል እስቴት (100+)' : '🏢 Real Estate Hub (100+)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#C59B38] font-bold">
                        100+
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('electronics'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'electronics' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#C59B38]">
                        <Laptop className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '💻 ኤሌክትሮኒክስ (100+)' : '💻 Electronics & PC (100+)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#C59B38] font-bold">
                        100+
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('solar'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'solar' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#C59B38]">
                        <Zap className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '⚡ ሶላር እና ፓወር (100+)' : '⚡ Solar & Power Hub (100+)'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#C59B38] font-bold">
                        100+
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('findit-2100'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'findit-2100' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                        <Sparkles className="w-4 h-4 text-[#C59B38]" />
                        <span>{isAm ? '2100 AI ስነ-ምህዳር' : 'FINDIT ETHIO 2100'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                        2100 Core
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('traffic'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'traffic' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2 font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                        <TrendingUp className="w-4 h-4 text-[#00F0A8]" />
                        <span>{isAm ? 'እድገት እና የቫይራል ትራፊክ' : 'Growth & Traffic Hub'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00F0A8]/20 text-[#00F0A8] font-bold">
                        SEO &amp; Viral
                      </span>
                    </button>
                    {onOpenSmartBargain && (
                      <button
                        type="button"
                        onClick={() => act(onOpenSmartBargain)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2 font-bold text-[#00F0A8]">
                          <Sparkles className="w-4 h-4 text-[#C59B38]" />
                          <span>{isAm ? 'ስማርት ድርድር እና ኤስክሮው' : 'Smart Bargain & Escrow Matrix'}</span>
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#00F0A8]/20 text-[#00F0A8] font-bold">
                          Live AI
                        </span>
                      </button>
                    )}
                    {onSelectMarketItems && (
                      <button
                        type="button"
                        onClick={() => act(onSelectMarketItems)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span>{isAm ? 'በገበያ የሚገኙ ምርቶች' : 'Market Available Items'}</span>
                        <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">4 Picks</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('arbaminch-addis'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'arbaminch-addis' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span>{isAm ? 'አርባምንጭ እና አዲስ አበባ' : 'Arba Minch & Addis Hub'}</span>
                      <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B]">Selam AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('findit-ai'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'findit-ai' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span>{isAm ? 'FINDIT AI ምርት ማፈላለጊያ' : 'FINDIT AI Sourcing'}</span>
                      <Sparkles className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                    </button>
                    {onOpenClientOutreach && (
                      <button
                        type="button"
                        onClick={() => act(onOpenClientOutreach)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2 font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                          <Zap className="w-4 h-4 fill-current text-[#C59B38]" />
                          <span>{isAm ? 'የደንበኛ ማፈላለጊያ እና አውቶ-ኢሜይል' : 'Client Finder AI & Outreach'}</span>
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-bold">
                          Auto
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('wholesale'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'wholesale' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span>{isAm ? 'የጅምላ እና B2B ንግድ' : 'Wholesale & Bulk B2B'}</span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('launch'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'launch' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span>{isAm ? 'የጅምር ዘመቻ' : 'Launch Campaign'}</span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectOrigin('saved'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2">
                        <Heart className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'የተቀመጡ ምርቶች' : 'Saved Wishlist'}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums text-[#6B736E] dark:text-[#98A69D]">
                        {wishlistCount}
                      </span>
                    </button>
                  </div>

                  {/* 3. Top Departments (Amazon Style) */}
                  <div className="py-2">
                    <div className="px-5 py-2.5 text-[15px] font-bold text-[#121A15] dark:text-[#FAF8F3] flex items-center justify-between">
                      <span>{isAm ? 'ዋና የንግድ ክፍሎች' : 'Top Departments'}</span>
                      <span className="text-[10px] font-semibold text-[#9E7823] dark:text-[#E2BC5B]">
                        Today&apos;s Finds
                      </span>
                    </div>
                    {TOP_DEPARTMENTS.map((dept) => {
                      const foundCount = deptCounts[dept.slug];
                      return (
                        <button
                          key={dept.slug}
                          type="button"
                          onClick={() => act(() => onSelectDepartment(dept.slug))}
                          className="w-full px-5 min-h-[44px] flex items-center justify-between gap-2 text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                        >
                          <span className="truncate">{isAm ? dept.labelAm : dept.label}</span>
                          {typeof foundCount === 'number' && foundCount > 0 && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#C59B38]/15 text-[#8B6816] dark:text-[#E2BC5B] tabular-nums shrink-0">
                              {foundCount}/10
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => setSubView('departments')}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-sm font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ሁሉንም ምድቦች ይመልከቱ' : `See All Departments (${categories.length || 20})`}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>

                  {/* 4. Cities, Origin & Fast Filters */}
                  <div className="py-2">
                    <div className="px-5 py-2.5 text-[15px] font-bold text-[#121A15] dark:text-[#FAF8F3]">
                      {isAm ? 'ከተሞች እና የምርት መነሻ' : 'Cities & Product Origin'}
                    </div>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectCity('Arba Minch'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'አርባምንጭ' : 'Arba Minch'}</span>
                      <MapPin className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectCity('Addis Ababa'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'አዲስ አበባ' : 'Addis Ababa'}</span>
                      <MapPin className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectOrigin('local'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'የኢትዮጵያ ምርቶች' : 'Ethiopian Made'}</span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectOrigin('global'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ዓለም አቀፍ ምርቶች' : 'Global Imports'}</span>
                      <Globe className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onSelectOrigin('digital'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ዲጂታል ምርቶች' : 'Digital Downloads'}</span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubView('cities')}
                      className="w-full px-5 min-h-[46px] flex items-center justify-between text-sm font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ሁሉም ከተሞች' : 'All Cities & Regional Hubs'}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>

                  {/* 5. Programs, Selling, AI & Account */}
                  <div className="py-2">
                    <div className="px-5 py-2.5 text-[15px] font-bold text-[#121A15] dark:text-[#FAF8F3]">
                      {isAm ? 'ፕሮግራሞች እና አገልግሎቶች' : 'Programs & Features'}
                    </div>
                    <button
                      type="button"
                      onClick={() => act(onOpenAiAssistant)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'ሰላም AI የንግድ አማካሪ' : 'Selam AI Concierge'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenPostListing)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Plus className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'ምርት ያስገቡ (Post Ad)' : 'Post Ad / List Product'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('sell'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Store className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'የሻጭ ፖርታል' : 'Seller Portal & Onboarding'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenChat)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <MessageSquare className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'ቀጥታ ውይይት እና ድርድር' : 'Live Chat & Make an Offer'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(onOpenCart)}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShoppingBag className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'የግዢ ቅርጫት' : 'Shopping Cart'}</span>
                      </span>
                      <span className="text-xs font-mono tabular-nums font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        {cartCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('money-radar'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'money-radar' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <GoldWalletRadarSvg className="w-4 h-4 shrink-0" />
                        <span className="font-semibold text-[#9E7823] dark:text-[#E2BC5B]">
                          MONEY RADAR
                        </span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                        BI Admin
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => (onOpenSponsor ? onOpenSponsor() : onTabChange('sponsor')))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <TrendingUp className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'ማስታወቂያ እና ስፖንሰርሺፕ' : 'Advertise & Sponsor'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('ai-command'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'ai-command' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Bot className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'FINDIT AI ማዘዣ ማዕከል' : 'FINDIT AI Command Center'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C59B38]/20 text-[#9E7823] dark:text-[#E2BC5B] font-bold">
                        7 Agents
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('growth-command'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'growth-command' ? 'font-bold text-[#9E7823] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Zap className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B]" />
                        <span>{isAm ? 'የእድገት እና የገቢ ማዕከል' : 'AI Growth & Revenue Command'}</span>
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold">
                        Admin
                      </span>
                    </button>
                    {onOpenFindit2070 && (
                      <button
                        type="button"
                        onClick={() => act(onOpenFindit2070)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Globe className="w-4 h-4 text-[#38BDF8]" />
                          <span className="font-bold">FINDIT 2070 — Global Intelligence</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                    )}
                    {onOpenOpportunityFoundry && (
                      <button
                        type="button"
                        onClick={() => act(onOpenOpportunityFoundry)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4 text-[#C59B38]" />
                          <span>Opportunity Foundry (2070)</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                    )}
                    {onOpenGlobalIntelligence && (
                      <button
                        type="button"
                        onClick={() => act(onOpenGlobalIntelligence)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <TrendingUp className="w-4 h-4 text-emerald-600" />
                          <span>Global Autonomous Commerce (5 Engines)</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                    )}
                    {onOpenLiveEarning && (
                      <button
                        type="button"
                        onClick={() => act(onOpenLiveEarning)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Zap className="w-4 h-4 text-emerald-600" />
                          <span>Live Earning Engine</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                    )}
                    {onOpenCustomize && (
                      <button
                        type="button"
                        onClick={() => act(onOpenCustomize)}
                        className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Menu className="w-4 h-4 text-[#C59B38]" />
                          <span className="font-semibold">{isAm ? 'FINDITን አስተካክል' : 'Customize My FINDIT'}</span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-[#78827C]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('admin'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldCheck className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'አስተዳደር እና AI መቆጣጠሪያ' : 'Admin & AI Control Center'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                  </div>

                  {/* 6. Settings, Currency, Language & Help */}
                  <div className="py-3 space-y-1">
                    <div className="px-5 py-1.5 text-[15px] font-bold text-[#121A15] dark:text-[#FAF8F3]">
                      {isAm ? 'ቅንብሮች እና እገዛ' : 'Help & Settings'}
                    </div>

                    {/* Currency Quick Switch */}
                    <div className="px-5 py-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5A635D] dark:text-[#98A69D]">
                        {isAm ? 'ምንዛሪ' : 'Currency'}
                      </span>
                      <div className="flex items-center gap-1 p-0.5 bg-[#EFEAE0] dark:bg-[#1B2621] rounded-lg border border-[#DDD5C4] dark:border-[#24342C]">
                        {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => onChangeCurrency(c)}
                            className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                              currency === c
                                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                                : 'text-[#4D5550] dark:text-[#A9B4AD]'
                            }`}
                          >
                            {c}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Language & Theme */}
                    <button
                      type="button"
                      onClick={onToggleLanguage}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Languages className="w-4 h-4 text-[#78827C]" />
                        <span>{isAm ? 'ቋንቋ (Language)' : 'Language / ቋንቋ'}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        {isAm ? 'አማርኛ → English' : 'English → አማርኛ'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={onToggleTheme}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        {theme === 'dark' ? (
                          <Sun className="w-4 h-4 text-[#E2BC5B]" />
                        ) : (
                          <Moon className="w-4 h-4 text-[#78827C]" />
                        )}
                        <span>{isAm ? 'ገጽታ' : 'Appearance'}</span>
                      </span>
                      <span className="text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD]">
                        {theme === 'dark' ? 'Dark' : 'Light'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => act(() => onTabChange('trust'))}
                      className={`w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left ${
                        activeTab === 'trust' ? 'font-bold text-[#0F291E] dark:text-[#E2BC5B]' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#00F0A8]" />
                        <span>{isAm ? 'የእምነት እና ደህንነት ማዕከል (ሪፖርት)' : 'Trust & Safety Center / Report'}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#78827C]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onOpenPolicy('safety'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'የገዢ ደህንነት' : 'Buyer Safety & Escrow'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onOpenPolicy('pricing'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'የሻጭ ዋጋ እና ማስታወቂያ' : 'Seller Pricing & Advertising'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onOpenPolicy('returns'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? 'ክፍያ እና ተመላሽ ገንዘብ' : 'Settlement & Refunds'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => act(() => onOpenPolicy('help'))}
                      className="w-full px-5 min-h-[44px] flex items-center justify-between text-sm hover:bg-[#F7F4EC] dark:hover:bg-[#1B2621] transition-colors text-left"
                    >
                      <span>{isAm ? `ድጋፍ (${SUPPORT_PHONE})` : `Customer Service (${SUPPORT_PHONE})`}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </motion.aside>

          {/* Amazon-Style Floating 'X' Close Button Just Outside the Drawer */}
          <motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.16 }}
            type="button"
            onClick={onClose}
            aria-label="Close browse menu"
            className="relative z-10 m-3 w-11 h-11 rounded-full bg-black/55 text-white border border-white/25 flex items-center justify-center hover:bg-black/80 transition-colors shrink-0"
          >
            <X className="w-6 h-6" />
          </motion.button>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Compact left-edge quick trigger so users can pull open the Amazon-style
 * Browse drawer in one touch from anywhere on the page.
 */
export function SideBrowseEdgeTab({ onOpen, label }: { onOpen: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className="fixed left-0 top-[44%] -translate-y-1/2 z-30 flex flex-col items-center justify-center gap-1 w-7 h-16 bg-[#0F291E]/92 dark:bg-[#C59B38]/95 text-[#FAF8F3] dark:text-[#0C120F] rounded-r-xl border border-l-0 border-[#C59B38]/50 shadow-lg hover:w-9 transition-all duration-150"
    >
      <Menu className="w-4 h-4 shrink-0" />
      <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-85" />
    </button>
  );
}
