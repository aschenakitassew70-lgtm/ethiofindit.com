import { ArrowRight, ChevronLeft, ChevronRight, Newspaper, Pause, Play } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { LanguageCode } from '../types/marketplace';

interface AutoNewsStory {
  id: string;
  tagEn: string;
  tagAm: string;
  headlineEn: string;
  headlineAm: string;
  summaryEn: string;
  summaryAm: string;
  ctaEn: string;
  ctaAm: string;
  image: string;
  imageAlt: string;
  target: 'market-items' | 'arbaminch-hub' | 'wholesale' | 'ai-sourcing';
}

const AUTO_NEWS_STORIES: AutoNewsStory[] = [
  {
    id: 'fiji-ethiopia-drop',
    tagEn: 'MARKET DISPATCH · HIGHLAND ORIGINS',
    tagAm: 'የገበያ ዜና · የደጋማ ምርቶች',
    headlineEn: 'Fiji Ethiopia Highland Water & 4 Market Available Items Ready for Dispatch',
    headlineAm: 'ፊጂ ኢትዮጵያ የተፈጥሮ ማዕድን ውኃ እና 4 ተመራጭ የገበያ ምርቶች ለአቅርቦት ዝግጁ ናቸው',
    summaryEn:
      'Shop Arba Minch artesian mineral water, Nechisar wildflower forest honey, Grade-1 Yirgacheffe coffee, and Mercato heritage spices with same-day Addis courier and wholesale lots.',
    summaryAm:
      'የአርባምንጭ ማዕድን ውኃ፣ ንፁህ የደን ማር፣ የይርጋጨፌ ቡና እና ባህላዊ የቅመማ ቅመም ስብስቦችን በፍጥነት ይዘዙ።',
    ctaEn: 'Shop Market Items',
    ctaAm: 'ምርቶቹን ይመልከቱ',
    image: '/src/assets/images/auto_news_highland_exports_graphic_1796055339002.jpg',
    imageAlt: 'Ethiopian highland artisan coffee, forest honey, and market exports editorial showcase',
    target: 'market-items',
  },
  {
    id: 'addis-arbaminch-corridor',
    tagEn: 'REGIONAL CORRIDOR · ARBA MINCH ↔ ADDIS ABABA',
    tagAm: 'የንግድ መስመር · አርባምንጭ ↔ አዲስ አበባ',
    headlineEn: 'Direct Southern Highlands to Bole & Mercato Express Fulfillment Corridor',
    headlineAm: 'ከአርባምንጭ እስከ አዲስ አበባ ቦሌ እና መርካቶ ፈጣን የንግድ እና የአቅርቦት መስመር',
    summaryEn:
      'Explore live regional inventory, agricultural harvests, lake-basin hospitality supplies, and verified local merchants connected by dedicated dispatch tracking.',
    summaryAm:
      'በአርባምንጭ እና በአዲስ አበባ የሚገኙ የታመኑ ሻጮችን እና የአካባቢ ምርቶችን በቀጥታ ያግኙ።',
    ctaEn: 'Open City Hub',
    ctaAm: 'የከተማ ማዕከል ይክፈቱ',
    image: '/src/assets/images/auto_news_ethiopia_trade_graphic_1796055336896.jpg',
    imageAlt: 'Addis Ababa and East African digital trade network visual',
    target: 'arbaminch-hub',
  },
  {
    id: 'wholesale-export-lanes',
    tagEn: 'B2B & EXPORT · VERIFIED SUPPLIERS',
    tagAm: 'B2B እና ኤክስፖርት · የጅምላ አቅራቢዎች',
    headlineEn: 'Wholesale Bulk Pricing & Request-for-Quote Desks Open for Global Buyers',
    headlineAm: 'ለአገር ውስጥ እና ለውጭ ገዢዎች የጅምላ ዋጋ እና RFQ ጥያቄዎች ተከፍተዋል',
    summaryEn:
      'Compare MOQ tiers across beverages, honey, roasted coffee, electronics, and solar equipment with settlement protection and multi-currency ETB, USD, and EUR pricing.',
    summaryAm:
      'በብር፣ በዶላር እና በዩሮ ግልጽ የጅምላ ዋጋዎችን እና የMOQ መጠኖችን በቀጥታ ያወዳድሩ።',
    ctaEn: 'Browse Wholesale',
    ctaAm: 'የጅምላ ገበያ ይክፈቱ',
    image: '/src/assets/images/auto_news_highland_exports_graphic_1796055339002.jpg',
    imageAlt: 'Ethiopian agricultural commodities ready for wholesale and global export',
    target: 'wholesale',
  },
  {
    id: 'ai-price-research',
    tagEn: 'SELAM AI · TRADE & EXPORT CONCIERGE',
    tagAm: 'ሰላም AI · የንግድ እና ኤክስፖርት አማካሪ',
    headlineEn: 'Instant Export Quotes, Landed Freight & Provenance Sourcing in EN & አማርኛ',
    headlineAm: 'በአማርኛ እና በእንግሊዝኛ ፈጣን የኤክስፖርት ዋጋ፣ የጭነት ስሌት እና የምርት ማፈላለጊያ',
    summaryEn:
      'Open Selam AI Concierge to bundle Yirgacheffe Coffee + Arba Minch Honey, calculate landed USD freight to Dubai, Frankfurt or New York, and submit Binding RFQs.',
    summaryAm:
      'በሰላም AI የይርጋጨፌ ቡና እና የአርባምንጭ ማር ጥቅል ዋጋ፣ የጭነት ስሌት እና የጅምላ RFQ በፍጥነት ያዘጋጁ።',
    ctaEn: 'Ask Sourcing AI',
    ctaAm: 'AI ረዳትን ይጠይቁ',
    image: '/src/assets/images/auto_news_ethiopia_trade_graphic_1796055336896.jpg',
    imageAlt: 'Global digital commerce corridor graphic for Ethiopia and East Africa',
    target: 'ai-sourcing',
  },
];

const ROTATE_INTERVAL_MS = 6000;

interface TopAutoNewsBannerProps {
  language: LanguageCode;
  onJumpToMarketItems: () => void;
  onOpenArbaMinchHub?: () => void;
  onOpenWholesaleTab: () => void;
  onOpenAiAssistant: (query?: string) => void;
}

export function TopAutoNewsBanner({
  language,
  onJumpToMarketItems,
  onOpenArbaMinchHub,
  onOpenWholesaleTab,
  onOpenAiAssistant,
}: TopAutoNewsBannerProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const prefersReducedMotion = useReducedMotion();

  const isAm = language === 'am';
  const current = AUTO_NEWS_STORIES[activeIndex];
  const autoAdvancePaused = isPaused || isHovered || Boolean(prefersReducedMotion);

  useEffect(() => {
    if (autoAdvancePaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % AUTO_NEWS_STORIES.length);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoAdvancePaused]);

  function handleAction(target: AutoNewsStory['target']) {
    if (target === 'market-items') {
      onJumpToMarketItems();
    } else if (target === 'arbaminch-hub') {
      if (onOpenArbaMinchHub) {
        onOpenArbaMinchHub();
      } else {
        onJumpToMarketItems();
      }
    } else if (target === 'wholesale') {
      onOpenWholesaleTab();
    } else {
      onOpenAiAssistant();
    }
  }

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + AUTO_NEWS_STORIES.length) % AUTO_NEWS_STORIES.length);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % AUTO_NEWS_STORIES.length);
  }

  return (
    <section
      aria-label={isAm ? 'ራስ-ሰር የገበያ ዜናዎች' : 'Automatic Market News'}
      className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsHovered(true)}
      onBlurCapture={() => setIsHovered(false)}
    >
      <div className="relative rounded-3xl overflow-hidden bg-[#07150F] border border-[#214534] shadow-lg text-[#FAF8F3]">
        {/* Full-bleed background graphic with measured contrast scrim */}
        <div className="relative min-h-[250px] sm:min-h-[270px] flex flex-col justify-between">
          <div className="absolute inset-0 bg-gradient-to-br from-[#0F291E] via-[#133526] to-[#07140E]">
            {!failedImages[current.image] && (
              <AnimatePresence mode="wait">
                <motion.img
                  key={current.image + current.id}
                  src={current.image}
                  alt={current.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedImages((prev) => ({ ...prev, [current.image]: true }))}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0.35, scale: 1.02 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0.25 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full h-full object-cover object-center"
                />
              </AnimatePresence>
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#06130D]/95 via-[#071911]/82 to-[#071911]/35 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06130D]/90 via-transparent to-[#06130D]/30 pointer-events-none" />
          </div>

          {/* Top Bar: Editorial Masthead + Manual Controls */}
          <div className="relative z-10 flex items-center justify-between gap-3 px-5 sm:px-8 pt-4 sm:pt-5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Newspaper className="w-4 h-4 text-[#E2BC5B] shrink-0" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BC5B] truncate">
                {isAm ? 'FINDIT ETHIO ራስ-ሰር የገበያ ዜና' : 'FINDIT ETHIO AUTOMATIC NEWS'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[11px] text-[#C7D2CC] tabular-nums mr-1.5">
                0{activeIndex + 1} / 0{AUTO_NEWS_STORIES.length}
              </span>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous news story"
                className="w-8 h-8 rounded-lg bg-[#0F291E]/85 hover:bg-[#193F2E] border border-white/15 flex items-center justify-center text-[#FAF8F3] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                aria-label={isPaused ? 'Resume automatic news rotation' : 'Pause automatic news rotation'}
                className="w-8 h-8 rounded-lg bg-[#0F291E]/85 hover:bg-[#193F2E] border border-white/15 flex items-center justify-center text-[#E2BC5B] transition-colors"
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next news story"
                className="w-8 h-8 rounded-lg bg-[#0F291E]/85 hover:bg-[#193F2E] border border-white/15 flex items-center justify-center text-[#FAF8F3] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Story Content */}
          <div className="relative z-10 px-5 sm:px-8 py-5 sm:py-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-2xl space-y-2.5"
              >
                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#D6AE4B]">
                  {isAm ? current.tagAm : current.tagEn}
                </p>
                <h2
                  className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight text-[#FAF8F3] leading-snug"
                  style={{ textWrap: 'balance' }}
                >
                  {isAm ? current.headlineAm : current.headlineEn}
                </h2>
                <p className="text-xs sm:text-sm text-[#D8E1DC] leading-relaxed line-clamp-2 max-w-xl">
                  {isAm ? current.summaryAm : current.summaryEn}
                </p>
                <div className="pt-1.5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleAction(current.target)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span>{isAm ? current.ctaAm : current.ctaEn}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onJumpToMarketItems}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white/10 hover:bg-white/18 text-[#FAF8F3] border border-white/15 rounded-xl transition-colors whitespace-nowrap"
                  >
                    <span>{isAm ? 'በገበያ የሚገኙ 4 ምርቶች' : 'Market Available Items (4)'}</span>
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Story Switcher Tabs + Smooth Progress Track */}
          <div className="relative z-10 border-t border-white/10 bg-[#06130D]/75 backdrop-blur-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-white/10">
              {AUTO_NEWS_STORIES.map((story, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`relative px-4 py-2.5 text-left transition-colors ${
                      active ? 'bg-white/10 text-[#FAF8F3]' : 'text-[#A9B4AD] hover:text-[#FAF8F3] hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className={`font-mono font-bold tabular-nums ${active ? 'text-[#E2BC5B]' : 'text-[#8E9B93]'}`}>
                        0{idx + 1}
                      </span>
                      <span className="truncate font-medium">
                        {isAm ? story.ctaAm : story.ctaEn}
                      </span>
                    </div>
                    {active && !autoAdvancePaused && (
                      <motion.span
                        key={`prog-${current.id}-${activeIndex}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: ROTATE_INTERVAL_MS / 1000, ease: 'linear' }}
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E2BC5B] origin-left"
                      />
                    )}
                    {active && autoAdvancePaused && (
                      <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#E2BC5B]/70" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
