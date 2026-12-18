import {
  Anchor,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FlaskConical,
  MapPin,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LanguageCode, Product } from '../types/marketplace';
import { WorldTradeGlobe } from './WorldTradeGlobe';

export type PassportLotId = 'ET-804' | 'AM-212' | 'RV-109';

interface CorridorHub {
  id: string;
  name: string;
  nameAm: string;
  role: string;
  elevation: string;
  clearance: string;
  transitWindow: string;
  x: number;
  y: number;
}

const CORRIDOR_HUBS: CorridorHub[] = [
  {
    id: 'arbaminch',
    name: 'Arba Minch',
    nameAm: 'አርባምንጭ',
    role: 'Highland Apiary & 40 Springs Origin',
    elevation: '1,285m – 1,850m ASL',
    clearance: 'Regional Quality Seal & Cold-Pack Consolidation',
    transitWindow: '10h express dispatch to Addis Hub',
    x: 165,
    y: 238,
  },
  {
    id: 'yirgacheffe',
    name: 'Yirgacheffe',
    nameAm: 'ይርጋጨፌ',
    role: 'Gedeo Grade 1 Washing Stations',
    elevation: '1,950m – 2,200m ASL',
    clearance: 'Traceable Lot Grading & Parchment Bagging',
    transitWindow: '6h bonded truck transit to Addis / Mojo',
    x: 245,
    y: 222,
  },
  {
    id: 'addis',
    name: 'Addis Ababa',
    nameAm: 'አዲስ አበባ',
    role: 'ECX Lab, Roasting & Bole Air Cargo',
    elevation: '2,355m ASL',
    clearance: 'ECTA Export Certificate, Phytosanitary & Bole Air',
    transitWindow: '48–72h air freight to Dubai / Frankfurt / NY',
    x: 265,
    y: 142,
  },
  {
    id: 'mojo',
    name: 'Mojo Dry Port',
    nameAm: 'ሞጆ ደረቅ ወደብ',
    role: 'Inland Customs & Container Rail',
    elevation: '1,770m ASL',
    clearance: 'Electronic Customs Seal & Bill of Lading Prep',
    transitWindow: '24h rail dispatch to Red Sea Port',
    x: 332,
    y: 162,
  },
  {
    id: 'djibouti',
    name: 'Djibouti Port',
    nameAm: 'ጅቡቲ ወደብ',
    role: 'Red Sea Deepwater Vessel Loading',
    elevation: 'Sea Level Gateway',
    clearance: 'International Vessel B/L & Feresegna Escrow Release',
    transitWindow: 'Dubai 6d · Frankfurt 14d · New York 18d',
    x: 472,
    y: 94,
  },
];

interface PassportLot {
  id: PassportLotId;
  code: string;
  sku: string;
  title: string;
  titleAm: string;
  exporter: string;
  license: string;
  image: string;
  hubId: string;
  steps: [
    {
      label: string;
      labelAm: string;
      primary: string;
      detail: string;
    },
    {
      label: string;
      labelAm: string;
      primary: string;
      detail: string;
    },
    {
      label: string;
      labelAm: string;
      primary: string;
      detail: string;
    },
    {
      label: string;
      labelAm: string;
      primary: string;
      detail: string;
    },
  ];
}

const PASSPORT_LOTS: PassportLot[] = [
  {
    id: 'ET-804',
    code: 'Lot #ET-804',
    sku: 'FE-MKT-003',
    title: 'Yirgacheffe Grade 1 Coffee',
    titleAm: 'ይርጋጨፌ ደረጃ 1 ቡና',
    exporter: 'FINDIT Highland Roasters',
    license: 'ECTA Export Lic #ET-EXP-804',
    image: '/src/assets/images/market_yirgacheffe_coffee_1796055121453.jpg',
    hubId: 'yirgacheffe',
    steps: [
      {
        label: '1. Farm / Cooperative Harvest & Altitude',
        labelAm: '1. የእርሻ ምርት ቀን እና ከፍታ',
        primary: 'Gedeb Cooperative · Nov 2025 · 2,050m ASL',
        detail: 'Single-estate heirloom cherries washed in mountain spring water and raised-bed sun dried for 14 days.',
      },
      {
        label: '2. Lab & Quality Grading',
        labelAm: '2. የላብራቶሪ እና ጥራት ምርመራ',
        primary: 'Moisture 10.8% · SCA Cupping 88.5 pts',
        detail: 'Zero primary defects. Bright jasmine, bergamot, and white peach acidity verified prior to bagging.',
      },
      {
        label: '3. Export Hub Clearance',
        labelAm: '3. የኤክስፖርት ማዕከል ማጽጃ',
        primary: 'Addis Ababa ECX & ECTA Sealed',
        detail: 'Certificate of Origin, Phytosanitary Seal, and GrainPro airtight valve export packaging cleared.',
      },
      {
        label: '4. Port & Global Shipping ETA',
        labelAm: '4. ወደብ እና ዓለም አቀፍ የመድረሻ ጊዜ',
        primary: 'Mojo → Djibouti Port · 6–18 Days Global',
        detail: '48–72h Bole Air Express available, or consolidated reefer/dry container via Djibouti to DXB, FRA & JFK.',
      },
    ],
  },
  {
    id: 'AM-212',
    code: 'Lot #AM-212',
    sku: 'FE-MKT-002',
    title: 'Arba Minch Highland White Honey',
    titleAm: 'የአርባምንጭ ነጭ የተፈጥሮ ማር',
    exporter: 'Nechisar Apiary Collective',
    license: 'Export Lic #ET-EXP-212',
    image: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
    hubId: 'arbaminch',
    steps: [
      {
        label: '1. Farm / Cooperative Harvest & Altitude',
        labelAm: '1. የእርሻ ምርት ቀን እና ከፍታ',
        primary: 'Nechisar Foothills · Jan 2026 · 1,850m ASL',
        detail: 'Cold-extracted from highland forest blossom nectar by 42 smallholder apiaries bordering Nechisar.',
      },
      {
        label: '2. Lab & Quality Grading',
        labelAm: '2. የላብራቶሪ እና ጥራት ምርመራ',
        primary: 'Purity 99.4% · Moisture 17.2% · Raw Unheated',
        detail: 'Tested residue-free with zero sucrose adulteration; retains natural diastase enzymes and floral pollen.',
      },
      {
        label: '3. Export Hub Clearance',
        labelAm: '3. የኤክስፖርት ማዕከል ማጽጃ',
        primary: 'Arba Minch Origin → Addis Ababa Clearance',
        detail: 'Tamper-evident glass jars packed in shock-insulated export cartons with veterinary & health certificates.',
      },
      {
        label: '4. Port & Global Shipping ETA',
        labelAm: '4. ወደብ እና ዓለም አቀፍ የመድረሻ ጊዜ',
        primary: 'Bole Air / Djibouti Port · 4–14 Days Global',
        detail: 'Priority temperature-managed dispatch to Dubai (4d air / 6d sea) and European specialty buyers.',
      },
    ],
  },
  {
    id: 'RV-109',
    code: 'Lot #RV-109',
    sku: 'FE-MKT-005',
    title: 'Rift Valley Reserve Red Wine',
    titleAm: 'የሪፍት ቫሊ ሪዘርቭ ቀይ ወይን',
    exporter: 'Rift Valley Estate Cellars',
    license: 'Export Lic #ET-EXP-109',
    image: '/src/assets/images/market_rift_valley_wine_1796057889393.jpg',
    hubId: 'mojo',
    steps: [
      {
        label: '1. Farm / Cooperative Harvest & Altitude',
        labelAm: '1. የእርሻ ምርት ቀን እና ከፍታ',
        primary: 'Ziway Volcanic Estate · 2026 Release · 1,640m ASL',
        detail: 'Hand-picked high-altitude Syrah & Cabernet vines thriving in mineral Rift Valley sunshine.',
      },
      {
        label: '2. Lab & Quality Grading',
        labelAm: '2. የላብራቶሪ እና ጥራት ምርመራ',
        primary: '13.8% ABV · 14 Mo French Oak · pH 3.55',
        detail: 'Cellar-certified sulfite balance, deep ruby clarity, and batch-numbered cork authentication.',
      },
      {
        label: '3. Export Hub Clearance',
        labelAm: '3. የኤክስፖርት ማዕከል ማጽጃ',
        primary: 'Addis Bonded Cellar → Mojo Dry Port',
        detail: 'Export excise stamps, EUR.1 / COMESA origin papers, and temperature-buffered 12-bottle cases sealed.',
      },
      {
        label: '4. Port & Global Shipping ETA',
        labelAm: '4. ወደብ እና ዓለም አቀፍ የመድረሻ ጊዜ',
        primary: 'Djibouti Insulated Container · 6–18 Days',
        detail: 'Direct hospitality allocation in Addis Ababa plus bonded maritime export to Dubai, Frankfurt & New York.',
      },
    ],
  },
];

interface ProvenanceCorridorSectionProps {
  language: LanguageCode;
  products: Product[];
  selectedLotId?: PassportLotId;
  onSelectLotId?: (id: PassportLotId) => void;
  onSelectProduct: (p: Product) => void;
  onOpenAiAssistant: (query?: string) => void;
}

export function ProvenanceCorridorSection({
  language,
  products,
  selectedLotId,
  onSelectLotId,
  onSelectProduct,
  onOpenAiAssistant,
}: ProvenanceCorridorSectionProps) {
  const [internalLotId, setInternalLotId] = useState<PassportLotId>('ET-804');
  const activeLotId = selectedLotId || internalLotId;
  const setActiveLotId = (id: PassportLotId) => {
    setInternalLotId(id);
    onSelectLotId?.(id);
  };

  const activeLot = PASSPORT_LOTS.find((l) => l.id === activeLotId) || PASSPORT_LOTS[0];
  const [activeHubId, setActiveHubId] = useState<string>(activeLot.hubId);

  useEffect(() => {
    setActiveHubId(activeLot.hubId);
  }, [activeLot.hubId]);

  const activeHub = CORRIDOR_HUBS.find((h) => h.id === activeHubId) || CORRIDOR_HUBS[2];
  const isAm = language === 'am';

  const matchingProduct = products.find(
    (p) => p.sku?.toUpperCase() === activeLot.sku
  );

  const stepIcons = [Sprout, FlaskConical, FileCheck2, Anchor];

  return (
    <section
      id="provenance-passport"
      aria-labelledby="provenance-corridor-heading"
      className="mt-8 scroll-mt-24"
    >
      <div className="rounded-3xl bg-[#0F291E] text-[#FAF8F3] border border-[#214534] p-6 sm:p-8 shadow-xl space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#1E4433] pb-5">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BC5B]">
              {isAm ? 'የምርት መነሻ እና ጥራት ፓስፖርት' : 'TERROIR & PROVENANCE PASSPORT'}
            </p>
            <h2
              id="provenance-corridor-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF8F3]"
              style={{ textWrap: 'balance' }}
            >
              {isAm
                ? 'ቀጥታ የኢትዮጵያ የምርት መነሻ እና የኤክስፖርት መስመር'
                : 'Live Ethiopia Provenance & Export Corridor'}
            </h2>
            <p className="text-xs sm:text-sm text-[#D1DDD6] max-w-2xl leading-relaxed">
              {isAm
                ? 'ከአርባምንጭ እና ይርጋጨፌ እስከ አዲስ አበባ፣ ሞጆ ደረቅ ወደብ እና ጅቡቲ ወደብ የሚደርስ የተረጋገጠ የጥራት እና የመላኪያ መስመር።'
                : 'Track verified Ethiopian highland harvests from farm cooperatives in Arba Minch and Yirgacheffe through Addis Ababa, Mojo Dry Port, and Djibouti Port with Feresegna Escrow inspection.'}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#E2BC5B] font-medium shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{isAm ? 'በፈረሰኛ ኤስክሮ የተረጋገጠ መስመር' : 'Feresegna Escrow & ECX Verified Corridor'}</span>
          </div>
        </div>

        {/* Dual Interactive Command: 3D Global Trade World Map + Ethiopia Export Corridor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left: Interactive 3D World Map Showing Global Interconnection */}
          <div className="lg:col-span-6 flex flex-col">
            <WorldTradeGlobe language={language} onOpenAiAssistant={onOpenAiAssistant} />
          </div>

          {/* Right: Ethiopia Export Corridor + Live Hub Inspection */}
          <div className="lg:col-span-6 bg-[#081912] border border-[#1E4433] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-inner">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#FAF8F3] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E2BC5B]" />
                <span>{isAm ? 'የኢትዮጵያ የኤክስፖርት መስመር (5 ማዕከላት)' : 'Ethiopia Export Corridor (Click Any Hub)'}</span>
              </span>
              <span className="font-mono text-[11px] text-[#C7D2CC] tabular-nums">
                Arba Minch → Djibouti · 940 km
              </span>
            </div>

            <div className="relative w-full rounded-xl bg-[#07150F] border border-[#24533E] overflow-hidden min-h-[250px] sm:min-h-[275px] flex items-center justify-center">
              <img
                src="/src/assets/images/findit_ethio_futuristic_landscape_1795805086637.jpg"
                alt="Ethiopia Export Corridor Network"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06140E]/92 via-[#091D15]/68 to-[#06140E]/75 pointer-events-none" />
              <svg
                viewBox="0 0 560 285"
                className="relative z-10 w-full h-auto max-h-[270px] select-none"
                role="img"
                aria-label="Ethiopia export corridor map linking Arba Minch, Yirgacheffe, Addis Ababa, Mojo Dry Port, and Djibouti Port"
              >
                <defs>
                  <linearGradient id="corridorGold" x1="0%" y1="100%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#C59B38" stopOpacity="0.95" />
                    <stop offset="55%" stopColor="#FFE18A" stopOpacity="1" />
                    <stop offset="100%" stopColor="#FAF8F3" stopOpacity="0.95" />
                  </linearGradient>
                  <filter id="hubGlow" x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Glowing Connected Provenance & Export Corridor Routes */}
                <path
                  d="M165 238 L245 222 L265 142 L332 162 L472 94"
                  fill="none"
                  stroke="#E2BC5B"
                  strokeOpacity="0.3"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M165 238 L245 222 L265 142 L332 162 L472 94"
                  fill="none"
                  stroke="url(#corridorGold)"
                  strokeWidth="2.8"
                  strokeDasharray="7 5"
                  strokeLinecap="round"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="24"
                    to="0"
                    dur="1.8s"
                    repeatCount="indefinite"
                  />
                </path>
                <path
                  d="M165 238 Q205 182 265 142"
                  fill="none"
                  stroke="#E2BC5B"
                  strokeOpacity="0.65"
                  strokeWidth="1.6"
                />

                {/* Hub Markers */}
                {CORRIDOR_HUBS.map((hub) => {
                  const selected = hub.id === activeHub.id;
                  const labelOffsetY = hub.id === 'yirgacheffe' ? 21 : hub.id === 'mojo' ? 21 : -15;
                  const labelAnchor = hub.id === 'djibouti' ? 'end' : 'middle';
                  const labelX = hub.id === 'djibouti' ? hub.x - 4 : hub.x;
                  const labelText = isAm ? hub.nameAm : hub.name;
                  return (
                    <g
                      key={hub.id}
                      onClick={() => setActiveHubId(hub.id)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveHubId(hub.id);
                        }
                      }}
                    >
                      {selected && (
                        <circle
                          cx={hub.x}
                          cy={hub.y}
                          r="17"
                          fill="#E2BC5B"
                          fillOpacity="0.22"
                          stroke="#FFE18A"
                          strokeWidth="1.4"
                        >
                          <animate
                            attributeName="r"
                            values="13;19;13"
                            dur="2.2s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      )}
                      <circle
                        cx={hub.x}
                        cy={hub.y}
                        r={selected ? 8 : 6}
                        fill={selected ? '#FFE18A' : '#FAF8F3'}
                        stroke="#091C14"
                        strokeWidth="2.2"
                        filter={selected ? 'url(#hubGlow)' : undefined}
                      />
                      <text
                        x={labelX}
                        y={hub.y + labelOffsetY}
                        textAnchor={labelAnchor}
                        fill="#06130D"
                        stroke="#06130D"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                        fontSize="12"
                        fontWeight="700"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {labelText}
                      </text>
                      <text
                        x={labelX}
                        y={hub.y + labelOffsetY}
                        textAnchor={labelAnchor}
                        fill={selected ? '#FFE18A' : '#FAF8F3'}
                        fontSize="12"
                        fontWeight={selected ? '700' : '600'}
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {labelText}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Interactive Hub Selector Pills */}
            <div className="flex flex-wrap gap-1.5">
              {CORRIDOR_HUBS.map((hub) => {
                const selected = hub.id === activeHub.id;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => setActiveHubId(hub.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#C59B38] text-[#0C120F] border-[#C59B38] font-semibold'
                        : 'bg-[#0C1F17] text-[#D1DDD6] border-[#1E4433] hover:border-[#C59B38]/60 hover:text-white'
                    }`}
                  >
                    {isAm ? hub.nameAm : hub.name}
                  </button>
                );
              })}
            </div>

            {/* Compact Active Hub Telemetry Card */}
            <div className="p-3.5 rounded-xl bg-[#0D251B] border border-[#1E4433] space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-[#FAF8F3]">
                    {isAm ? activeHub.nameAm : activeHub.name} ·{' '}
                    <span className="font-normal text-[#C7D2CC]">{activeHub.role}</span>
                  </p>
                  <p className="text-[11px] text-[#D1DDD6] mt-0.5">{activeHub.clearance}</p>
                </div>
                <span className="font-mono text-[10px] text-[#E2BC5B] shrink-0 tabular-nums">
                  {activeHub.elevation}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1C4030]">
                <span className="text-[#E2BC5B] font-mono text-[11px]">{activeHub.transitWindow}</span>
                <button
                  type="button"
                  onClick={() =>
                    onOpenAiAssistant(
                      'Calculate landed cost in USD to Dubai, Frankfurt, or New York'
                    )
                  }
                  className="text-[11px] font-semibold text-[#FAF8F3] hover:text-[#E2BC5B] inline-flex items-center gap-1 transition-colors"
                >
                  <span>{isAm ? 'የጭነት ስሌት' : 'Landed Cost'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Interconnected Trade Pipeline Visual Connector */}
        <div className="rounded-2xl bg-[#0A2017] border border-[#1E4433] px-4 py-3.5 overflow-x-auto">
          <div className="min-w-[640px] flex items-center justify-between gap-2 text-xs">
            {[
              { code: '01', name: 'Arba Minch & Yirgacheffe', sub: 'Harvest & Apiary Origin' },
              { code: '02', name: 'ECX & Lab Grading', sub: 'Moisture & SCA Verified' },
              { code: '03', name: 'Addis & Mojo Dry Port', sub: 'Customs & Export Seal' },
              { code: '04', name: 'Djibouti & Bole Air', sub: 'Global Vessel & Cargo' },
              { code: '05', name: 'Feresegna Escrow', sub: 'Bill of Lading Settlement' },
            ].map((node, idx, arr) => (
              <div key={node.code} className="flex items-center gap-2 flex-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[#C59B38] text-[#0C120F] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                    {node.code}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-[#FAF8F3] truncate">{node.name}</p>
                    <p className="text-[10px] text-[#A8B8AF] truncate">{node.sub}</p>
                  </div>
                </div>
                {idx < arr.length - 1 && (
                  <div className="flex-1 flex items-center justify-center px-1 min-w-[24px]">
                    <div className="h-[2px] w-full bg-gradient-to-r from-[#C59B38] to-[#2B644B] relative">
                      <span className="absolute right-0 -top-[3px] w-2 h-2 rounded-full bg-[#FFE18A]" />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Interactive 4-Step Origin & Quality Passport Timeline Card */}
        <div className="bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#EFEAE0] dark:bg-[#19231E] border border-[#C59B38]/40 shrink-0 hidden sm:block">
                <img
                  src={activeLot.image}
                  alt={activeLot.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#9E7823] dark:text-[#E2BC5B] font-semibold">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>{isAm ? 'የምርት መነሻ እና ጥራት ፓስፖርት' : 'Origin & Quality Passport'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-[#0F291E] dark:text-[#FAF8F3]">{activeLot.license}</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {activeLot.code} — {isAm ? activeLot.titleAm : activeLot.title}
                </h3>
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
                  {isAm ? 'የተረጋገጠ አቅራቢ፦' : 'Verified Exporter:'} {activeLot.exporter}
                </p>
              </div>
            </div>

            {/* Interactive Lot Switcher */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl">
              {PASSPORT_LOTS.map((lot) => {
                const selected = lot.id === activeLot.id;
                return (
                  <button
                    key={lot.id}
                    type="button"
                    onClick={() => setActiveLotId(lot.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-semibold shadow-xs'
                        : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                    }`}
                  >
                    {lot.code}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4-Step Inspection Timeline */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeLot.steps.map((step, idx) => {
              const Icon = stepIcons[idx] || CheckCircle2;
              return (
                <div
                  key={`${activeLot.id}-step-${idx}`}
                  className="p-4 rounded-xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col justify-between gap-2.5"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-8 h-8 rounded-lg bg-[#0F291E] dark:bg-[#24382D] text-[#E2BC5B] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verified</span>
                      </span>
                    </div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
                      {isAm ? step.labelAm : step.label}
                    </p>
                    <p className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] leading-snug">
                      {step.primary}
                    </p>
                  </div>
                  <p className="text-xs text-[#4D5550] dark:text-[#C7D2CC] leading-relaxed">
                    {step.detail}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Bottom Passport Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#E3DDD0] dark:border-[#24342C]">
            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] inline-flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B] shrink-0" />
              <span>
                {isAm
                  ? 'ፈረሰኛ ኤስክሮ፦ ክፍያው የጥራት ሰርተፊኬት እና Bill of Lading እስኪረጋገጥ በአስተማማኝ ይቆያል።'
                  : 'Feresegna Escrow Protected: Buyer funds release only after inspection & Bill of Lading verification.'}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {matchingProduct && (
                <button
                  type="button"
                  onClick={() => onSelectProduct(matchingProduct)}
                  className="px-3.5 py-2 text-xs font-semibold bg-white dark:bg-[#19231E] text-[#0F291E] dark:text-[#FAF8F3] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap"
                >
                  {isAm ? 'ምርቱን ይመልከቱ' : 'Inspect Listing'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onOpenAiAssistant(
                    `Draft a verified Wholesale RFQ with Feresegna Escrow terms for ${activeLot.code} ${activeLot.title}`
                  )
                }
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                {isAm ? 'የዚህ ሎት RFQ ይጠይቁ' : `Request RFQ for ${activeLot.code}`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
