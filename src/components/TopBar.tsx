import { Bot, Menu, Moon, Plus, Search, ShieldCheck, ShoppingBag, Sliders, Sparkles, Sun, TrendingUp, User as UserIcon } from 'lucide-react';
import { COPY } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';
import { EarnWalletIcon } from './EarnWithFinditPortal';
import { MoneyRadarNavButton } from './MoneyRadarIcon';
import { FinditAiLaunchIcon } from '../../findit-ai-opportunity-engine/src/FinditAiIcon';
import { Findit2070LaunchButton } from './Findit2070Icon';
import { MoneyBridge2070LaunchButton } from './MoneyBridge2070Icon';

export type ActiveTab =
  | 'marketplace'
  | 'categories'
  | 'motors'
  | 'cars'
  | 'real-estate'
  | 'electronics'
  | 'solar'
  | 'findit-ai'
  | 'wholesale'
  | 'sell'
  | 'admin'
  | 'money-radar'
  | 'launch'
  | 'arbaminch-addis'
  | 'findit-2100'
  | 'traffic'
  | 'trust'
  | 'global-hub'
  | 'global-search'
  | 'account'
  | 'jobs'
  | 'social'
  | 'learn'
  | 'play'
  | 'sports'
  | 'digital-store'
  | 'creator'
  | 'services'
  | 'intelligence'
  | 'growth-command'
  | 'ai-command'
  | 'sponsor'
  | 'earn-with-findit'
  | 'request-anything'
  | 'money-bridge'
  | 'first-money'
  | 'deal-connector'
  | 'global-brokers';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  language: LanguageCode;
  onToggleLanguage: () => void;
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  cartCount: number;
  onOpenCart: () => void;
  user: MarketplaceUser | null;
  moneyRadarBadge?: number;
  onOpenAuth: () => void;
  onOpenChat: () => void;
  onOpenPostListing: () => void;
  onOpenSmartBargain?: () => void;
  onOpenSideMenu: () => void;
  onOpenSafetyTips?: () => void;
  onOpenAiOpportunity?: () => void;
  onOpenLiveEarning?: () => void;
  onOpenFindit2070?: () => void;
  onOpenCustomize?: () => void;
  hiddenIconIds?: string[];
  uiMode?: 'compact' | 'expanded';
}

export function BrandMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="9" fill="#0F291E" />
      <rect x="0.75" y="0.75" width="34.5" height="34.5" rx="8.25" stroke="#C59B38" strokeOpacity="0.45" strokeWidth="1.5" />
      <path d="M18 6.5L29.5 18L18 29.5L6.5 18L18 6.5Z" stroke="#C59B38" strokeWidth="1.6" />
      <path
        d="M18 11.2L24.8 18L18 24.8L11.2 18L18 11.2Z"
        fill="#FAF8F3"
        fillOpacity="0.14"
        stroke="#FAF8F3"
        strokeWidth="1.2"
      />
      <circle cx="18" cy="18" r="2.6" fill="#C59B38" />
    </svg>
  );
}

export function TopBar({
  activeTab,
  onTabChange,
  language,
  onToggleLanguage,
  currency,
  onChangeCurrency,
  theme,
  onToggleTheme,
  cartCount,
  onOpenCart,
  user,
  moneyRadarBadge = 0,
  onOpenAuth,
  onOpenPostListing,
  onOpenSideMenu,
  onOpenSafetyTips,
  onOpenAiOpportunity,
  onOpenLiveEarning,
  onOpenFindit2070,
  onOpenCustomize,
  hiddenIconIds = [],
  uiMode = 'expanded',
}: TopBarProps) {
  const t = COPY[language];
  const isAm = language === 'am';

  const primaryNav: Array<{ id: ActiveTab; label: string }> = [
    { id: 'marketplace', label: isAm ? 'ገበያ' : 'Marketplace' },
    { id: 'global-hub', label: isAm ? 'ዓለም አቀፍ ክፍሎች' : 'Global Hub' },
    { id: 'jobs', label: isAm ? 'ስራዎች' : 'Jobs' },
    { id: 'motors', label: isAm ? 'ሞተርና መኪና' : 'Motors' },
    { id: 'wholesale', label: t.navWholesale },
  ];

  const isHidden = (iconId: string) => uiMode === 'compact' || hiddenIconIds.includes(iconId);

  return (
    <>
      {/* Slim Utility Ribbon (Language, Currency, Theme, Intelligence & Safety Tools) */}
      <div className="bg-[#0A1D15] dark:bg-[#070E0B] text-[#E4DED2] text-[11px] border-b border-[#C59B38]/20">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 min-h-[38px] py-1 flex items-center justify-between gap-2 sm:gap-3">
          <p className="hidden xl:block truncate font-medium tracking-wide text-[#D4CEC2] shrink-0 max-w-[340px]">
            {isAm
              ? 'አዲስ አበባ · አርባምንጭ · ሀዋሳ · ባህር ዳር — የተረጋገጠ ንግድ እና ዓለም አቀፍ ላኪ'
              : 'Addis Ababa · Arba Minch · Hawassa · Bahir Dar — Verified Ethiopian & Global Trade'}
          </p>

          <div className="flex items-center justify-start sm:justify-end flex-1 min-w-0 gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
            {onOpenSafetyTips && (
              <button
                type="button"
                onClick={onOpenSafetyTips}
                className="hidden md:inline-flex items-center gap-1 text-[#C8D4CD] hover:text-[#E2BC5B] transition-colors whitespace-nowrap shrink-0 px-1.5 py-0.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#5BD9A7]" />
                <span>{isAm ? 'የደህንነት መመሪያ' : 'Safety Guide'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLanguage}
              aria-label="Toggle Language EN / አማ"
              className="font-mono font-semibold px-2 py-0.5 border border-white/15 rounded text-[#FAF8F3] hover:border-[#C59B38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {language === 'en' ? 'EN / አማ' : 'አማ / EN'}
            </button>

            <div className="hidden sm:flex items-center border border-white/15 rounded overflow-hidden shrink-0">
              {(['ETB', 'USD', 'EUR'] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeCurrency(c)}
                  className={`px-1.5 py-0.5 font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currency === c
                      ? 'bg-[#C59B38] text-[#0B110E]'
                      : 'text-[#C8D4CD] hover:text-white'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="p-1 rounded text-[#E4DED2] hover:text-[#E2BC5B] transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#E2BC5B]" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <MoneyBridge2070LaunchButton
              active={activeTab === 'money-bridge'}
              compact
              language={language}
              onClick={() => onTabChange('money-bridge')}
            />

            {!isHidden('first-money') && (
              <button
                type="button"
                onClick={() => onTabChange('first-money')}
                aria-label="Open NEXT CUSTOMER HUNTER and FIRST MONEY ENGINE"
                title={
                  isAm
                    ? 'FIRST MONEY ENGINE — ፍላጎት ያግኙ። አቅራቢ ያግኙ። ሽያጭ ይዝጉ።'
                    : 'FIRST MONEY ENGINE / NEXT CUSTOMER HUNTER — Find a Need. Find a Supplier. Close a Deal.'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'first-money'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-[#102E21] text-[#E2BC5B] border-[#C59B38]/60 hover:border-[#E2BC5B] hover:bg-[#173F2E]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{isAm ? 'ቀጣይ ደንበኛ' : 'HUNTER'}</span>
                <span className="hidden sm:inline">{isAm ? 'ቀጣይ ደንበኛ 2070' : 'NEXT CUSTOMER HUNTER'}</span>
              </button>
            )}

            {!isHidden('deal-connector') && (
              <button
                type="button"
                onClick={() => onTabChange('deal-connector')}
                aria-label="Open AI DEAL CONNECTOR 2070"
                title={
                  isAm
                    ? 'AI DEAL CONNECTOR — ገዢዎችን ያግኙ። ሻጮችን ያገናኙ። ኮሚሽን ያግኙ።'
                    : 'AI DEAL CONNECTOR — FIND BUYERS. CONNECT SELLERS. EARN COMMISSIONS.'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'deal-connector'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-[#102E21] text-[#FAF8F3] border-[#C59B38]/60 hover:border-[#E2BC5B] hover:bg-[#173F2E]'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#E2BC5B]" />
                <span className="sm:hidden">{isAm ? 'ዲል አገናኝ' : 'DEAL AI'}</span>
                <span className="hidden sm:inline">{isAm ? 'AI ዲል አገናኝ' : 'AI DEAL CONNECTOR'}</span>
              </button>
            )}

            {!isHidden('global-brokers') && (
              <button
                type="button"
                onClick={() => onTabChange('global-brokers')}
                aria-label="Open GLOBAL AI BROKERS Three-Broker Network 2070"
                title={
                  isAm
                    ? 'GLOBAL AI BROKERS — 3 ዓለም አቀፍ AI ደላላ ወኪሎች'
                    : 'GLOBAL AI BROKERS — Global Scout, Customer Hunter & Global Deal Broker'
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'global-brokers'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-[#0C1D16] text-[#E2BC5B] border-[#C59B38]/70 hover:border-[#E2BC5B] hover:bg-[#173F2E]'
                }`}
              >
                <Bot className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">{isAm ? 'ደላላ AI' : 'BROKERS'}</span>
                <span className="hidden sm:inline">{isAm ? 'ዓለም አቀፍ AI ደላሎች' : 'GLOBAL AI BROKERS'}</span>
              </button>
            )}

            {!isHidden('ai-autopilot') && (
              <button
                type="button"
                onClick={() => onTabChange('ai-command')}
                aria-label="Open FINDIT AI AUTOPILOT"
                title="FINDIT AI AUTOPILOT — Autonomous AI Commerce & Revenue Operating System"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'ai-command'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B] shadow-md shadow-[#C59B38]/20'
                    : 'bg-[#0C1D16] text-[#FAF8F3] border-[#C59B38]/65 hover:border-[#E2BC5B] hover:bg-[#12281D]'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <Bot className="w-3.5 h-3.5 shrink-0 text-[#E2BC5B]" />
                <span className="sm:hidden">{isAm ? 'AI አውቶፓይለት' : 'AI Autopilot'}</span>
                <span className="hidden sm:inline">{isAm ? 'FINDIT AI አውቶፓይለት' : 'FINDIT AI AUTOPILOT'}</span>
              </button>
            )}

            {!isHidden('request-anything') && (
              <button
                type="button"
                onClick={() => onTabChange('request-anything')}
                aria-label="Can't find what you need? Let AI find it"
                title="FINDIT Request Anything — AI Buyer Demand Engine"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'request-anything'
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-white/10 text-[#FAF8F3] border-white/20 hover:border-[#C59B38]'
                }`}
              >
                <Sparkles className="w-3 h-3 text-[#E2BC5B] shrink-0" />
                <span className="hidden md:inline">{isAm ? 'AI ይፈልግልዎት' : 'Let AI Find It'}</span>
                <span className="md:hidden">{isAm ? 'AI ፈልግ' : 'AI Finder'}</span>
              </button>
            )}

            {!isHidden('money-radar') && (
              <MoneyRadarNavButton
                active={activeTab === 'money-radar'}
                badgeCount={user?.role === 'admin' ? moneyRadarBadge : 0}
                compact
                onClick={() => onTabChange('money-radar')}
              />
            )}

            {onOpenAiOpportunity && !isHidden('findit-ai-engine') && (
              <FinditAiLaunchIcon
                state="ready"
                stateLabel={isAm ? 'አይ አዳዲስ' : 'FINDIT AI'}
                onClick={onOpenAiOpportunity}
                compact
              />
            )}

            {onOpenLiveEarning && !isHidden('live-earning') && (
              <button
                type="button"
                onClick={onOpenLiveEarning}
                aria-label="Open LIVE EARNING ENGINE"
                title="LIVE EARNING ENGINE — Real Revenue, Demand Scout, Matcher & Ledger"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] shadow-lg border border-emerald-400/50 transition-transform hover:scale-[1.02] cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                </span>
                <span>{isAm ? 'ቀጥታ ገቢ' : 'LIVE EARNING ENGINE'}</span>
              </button>
            )}

            {onOpenFindit2070 && !isHidden('findit-2070') && (
              <Findit2070LaunchButton
                onClick={onOpenFindit2070}
                isAm={isAm}
                compact
              />
            )}

            {onOpenCustomize && (
              <button
                type="button"
                onClick={onOpenCustomize}
                aria-label="Customize My FINDIT"
                title={isAm ? 'FINDITን አስተካክል' : 'Customize My FINDIT'}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-white/20 text-[#E4DED2] hover:text-[#E2BC5B] hover:border-[#C59B38] text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sliders className="w-3 h-3 shrink-0" />
                <span className="hidden lg:inline">{isAm ? 'አስተካክል' : 'Customize'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 3-Zone Architectural Header */}
      <div className="sticky top-0 z-40 bg-[#FAF8F3]/95 dark:bg-[#0B110E]/95 backdrop-blur-md border-b border-[#E3DDD0] dark:border-[#1E2C25]">
        <header className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Menu Trigger + Clean Single-Line Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenSideMenu}
              aria-label={isAm ? 'ምናሌ ክፈት' : 'Open Browse Menu'}
              className="inline-flex items-center justify-center gap-1.5 min-w-[40px] min-h-[40px] px-2.5 text-[#0F291E] dark:text-[#FAF8F3] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1C2822] transition-colors shrink-0 whitespace-nowrap"
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline text-xs font-semibold">
                {isAm ? 'ሁሉም' : 'Browse'}
              </span>
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onTabChange('marketplace');
              }}
              className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
              aria-label="Ethio Find It Home"
            >
              <BrandMark className="w-8 h-8 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
                Ethio <span className="text-[#9E7823] dark:text-[#E2BC5B]">Find It</span>
              </span>
            </a>
          </div>

          {/* Zone 2: Clean Single-Line Editorial Navigation Links (tablet & desktop) */}
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-3.5 xl:gap-5 text-[13px] font-medium text-[#4D5550] dark:text-[#A9B4AD]">
            {primaryNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'border-[#C59B38] text-[#0F291E] dark:text-[#FAF8F3] font-semibold'
                    : 'border-transparent hover:text-[#0F291E] dark:hover:text-[#FAF8F3]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Permanent EARN WITH FINDIT, Search, Account, Cart + Primary CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('earn-with-findit')}
              aria-label="EARN WITH FINDIT"
              title="EARN WITH FINDIT — Share & Earn 80/20 Referral Engine"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] font-extrabold rounded-lg transition-all whitespace-nowrap shrink-0 border shadow-xs cursor-pointer ${
                activeTab === 'earn-with-findit'
                  ? 'bg-emerald-500 text-white border-emerald-300 ring-2 ring-emerald-400/50'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400/40'
              }`}
            >
              <EarnWalletIcon className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">EARN WITH FINDIT</span>
              <span className="sm:hidden">EARN</span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('global-search')}
              title="Search All 10 Divisions (Ctrl+K)"
              aria-label="Global Super Search"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 border ${
                activeTab === 'global-search'
                  ? 'bg-[#C59B38] text-[#0B110E] border-[#C59B38]'
                  : 'bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border-[#DDD5C4] dark:border-[#24342C] hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822]'
              }`}
            >
              <Search className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
              <span className="hidden xl:inline">{isAm ? 'ፈልግ' : 'Search'}</span>
            </button>

            <button
              type="button"
              onClick={user ? () => onTabChange('account') : onOpenAuth}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#161A18] dark:text-[#F4EFE6] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg hover:bg-[#F3EFE6] dark:hover:bg-[#1C2822] transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span className="max-w-[96px] truncate">
                {user ? user.name.split(' ')[0] : isAm ? 'ግባ' : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-mono font-semibold text-[#0F291E] dark:text-[#FAF8F3] bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#9E7823] dark:text-[#E2BC5B]" />
              <span>{cartCount}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] hover:bg-[#173D2D] dark:hover:bg-[#D4AA46] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>{isAm ? 'ማስታወቂያ ለጥፍ' : 'Post Free Ad'}</span>
            </button>
          </div>
        </header>
      </div>
    </>
  );
}
