import { ArrowUpRight, TrendingUp } from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';

interface SpotSignal {
  id: string;
  lot: string;
  titleEn: string;
  titleAm: string;
  signalEn: string;
  signalAm: string;
  delta: string;
  sparkline: string;
  aiPrompt: string;
}

const SPOT_ALLOCATION_SIGNALS: SpotSignal[] = [
  {
    id: 'gedeo-g1',
    lot: 'Lot #ET-804',
    titleEn: 'Gedeo Grade 1 Washed',
    titleAm: 'ጌዴኦ ደረጃ 1 ቡና',
    signalEn: '+18% EU Buyer Demand · 4 Lots Left',
    signalAm: '+18% የአውሮፓ ፍላጎት · 4 ሎቶች ቀርተዋል',
    delta: '+18.4%',
    sparkline: '0,22 14,19 28,20 42,14 56,11 70,7 84,3',
    aiPrompt: 'Show live global spot demand for Ethiopian Honey & Specialty Coffee',
  },
  {
    id: 'arbaminch-honey',
    lot: 'Lot #AM-212',
    titleEn: 'Arba Minch White Honey',
    titleAm: 'የአርባምንጭ ነጭ ማር',
    signalEn: 'High Export Demand · Verified Lab Tested',
    signalAm: 'ከፍተኛ የኤክስፖርት ፍላጎት · በላብራቶሪ የተረጋገጠ',
    delta: '+24.0%',
    sparkline: '0,24 14,20 28,17 42,15 56,10 70,6 84,2',
    aiPrompt: 'Bundle Yirgacheffe Coffee + White Honey to save 15% on air/sea freight',
  },
  {
    id: 'rift-valley-wine',
    lot: 'Lot #RV-109',
    titleEn: 'Rift Valley Estate Reserve',
    titleAm: 'ሪፍት ቫሊ ሪዘርቭ ወይን',
    signalEn: 'Limited 2026 Allocation · Mojo Port Ready',
    signalAm: 'ውስን የ2026 ምደባ · ለሞጆ ወደብ ዝግጁ',
    delta: '12 Cases Left',
    sparkline: '0,21 14,18 28,15 42,16 56,11 70,8 84,4',
    aiPrompt: 'Draft a verified Wholesale RFQ with Feresegna Escrow terms',
  },
];

interface SpotDemandStripProps {
  language: LanguageCode;
  onOpenAiAssistant: (query: string) => void;
}

export function SpotDemandStrip({ language, onOpenAiAssistant }: SpotDemandStripProps) {
  const isAm = language === 'am';

  return (
    <section
      aria-label={isAm ? 'ዓለም አቀፍ የገበያ ፍላጎት እና የምርት ምደባዎች' : 'Global Spot Demand and Harvest Allocations'}
      className="mt-5 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 sm:p-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EFEAE0] dark:border-[#24342C]">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
          </span>
          <TrendingUp className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B] shrink-0" />
          <h2 className="font-display text-sm sm:text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'ዓለም አቀፍ የቀጥታ ፍላጎት እና የምርት ምደባዎች' : 'Global Spot Demand & Harvest Allocations'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() =>
            onOpenAiAssistant('Show live global spot demand for Ethiopian Honey & Specialty Coffee')
          }
          className="text-xs font-semibold text-[#9E7823] dark:text-[#E2BC5B] hover:underline inline-flex items-center gap-1 self-start sm:self-auto whitespace-nowrap"
        >
          <span>{isAm ? 'የሰላም AI የገበያ ትንተና ይክፈቱ' : 'Open Live Demand Desk'}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="pt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
        {SPOT_ALLOCATION_SIGNALS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpenAiAssistant(item.aiPrompt)}
            className="text-left p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E] dark:hover:border-[#C59B38] hover:shadow-sm transition-all flex items-center justify-between gap-3 group"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-mono">
                <span className="font-semibold text-[#9E7823] dark:text-[#E2BC5B]">{item.lot}</span>
                <span className="text-[#0F291E] dark:text-emerald-300 font-bold">{item.delta}</span>
              </div>
              <p className="font-display text-sm font-semibold text-[#161A18] dark:text-[#FAF8F3] truncate">
                {isAm ? item.titleAm : item.titleEn}
              </p>
              <p className="text-xs font-medium text-[#0F291E] dark:text-emerald-300">
                {isAm ? item.signalAm : item.signalEn}
              </p>
            </div>

            <div className="flex flex-col items-end justify-between shrink-0 gap-1.5">
              <svg
                viewBox="0 0 84 26"
                className="w-20 h-7 overflow-visible"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="#C59B38"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={item.sparkline}
                />
                <circle cx="84" cy={item.sparkline.split(' ').pop()?.split(',')[1] || '4'} r="2.8" fill="#0F291E" stroke="#C59B38" strokeWidth="1.5" />
              </svg>
              <span className="text-[11px] font-mono text-[#5A635D] dark:text-[#A9B4AD] group-hover:text-[#0F291E] dark:group-hover:text-[#E2BC5B] transition-colors">
                {isAm ? 'ዋጋ ጠይቅ →' : 'Quote →'}
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
