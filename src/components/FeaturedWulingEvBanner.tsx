import {
  BadgeCheck,
  BatteryCharging,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Eye,
  Gauge,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ADMIN_WHATSAPP,
  formatMoney,
  openDirectChat,
  SUPPORT_PHONE,
} from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface FeaturedWulingEvBannerProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onLockDeal: (product: Product, intent?: 'order' | 'rfq' | 'inspection' | 'deposit') => void;
  onOpenPromoterHub?: () => void;
}

export function FeaturedWulingEvBanner({
  products,
  language,
  currency,
  rates,
  onLockDeal,
  onOpenPromoterHub,
}: FeaturedWulingEvBannerProps) {
  const isAm = language === 'am';

  // Find the Wuling EV in live products or use authoritative spec
  const wulingProduct = products.find(
    (p) =>
      p.sku === 'FE-VEH-009' ||
      p.title.toLowerCase().includes('wuling') ||
      p.slug.includes('wuling')
  );

  const fallbackProduct: Product = {
    id: 9901,
    slug: 'fe-veh-009-2026-wuling-ev-smart-crossover',
    title: '2026 Wuling EV Electric Crossover (Zero KM · Addis Ready)',
    title_am: '2026 ዉሊንግ ኢቪ (Wuling EV) ሙሉ በሙሉ ኤሌክትሪክ መኪና — ዜሮ ኪሎሜትር',
    brand: 'Wuling',
    model: '2026 EV Smart Crossover (410km Range)',
    sku: 'FE-VEH-009',
    category_slug: 'vehicles',
    category_name: 'Vehicles',
    subcategory: 'Electric Vehicles',
    price_etb: 6650000,
    old_price_etb: 6950000,
    wholesale_price_etb: null,
    moq: 1,
    stock: 3,
    condition: 'Brand New',
    city: 'Bole, Addis Ababa',
    country: 'Ethiopia',
    origin_type: 'local',
    image_url: '/src/assets/images/prod_electric_suv_1795614472412.jpg',
    emoji: '⚡',
    tag: 'Zero KM EV · 2% Comm',
    description:
      'Featured Deal ready for immediate handover in Addis Ababa! 2026 Wuling EV 100% Electric Crossover, Zero KM brand new, 410 km range, 30-min fast charging, 360-degree camera, 7kW home charger included, full duty-free customs clearance.',
    description_am:
      'በአዲስ አበባ ዝግጁ የሆነ 2026 ዉሊንግ ኢቪ (Wuling EV) 100% ሙሉ በሙሉ ኤሌክትሪክ መኪና። ዜሮ ኪሎሜትር፣ 410 ኪ.ሜ በአንድ ቻርጅ፣ ፈጣን ቻርጀር፣ 360 ካሜራ።',
    delivery_options: 'Bole Showroom Inspection, Immediate Title Transfer & Libre Handover',
    is_featured: true,
    is_sponsored: true,
    is_digital: false,
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: 'approved',
    seller_id: null,
    seller_name: 'FINDIT Auto Verified Showroom',
    seller_verified: true,
    seller_phone: '0716904480',
    listing_type: 'classified',
    negotiable: true,
    views: 420,
    sales_count: 0,
    avg_rating: 5.0,
    review_count: 9,
    created_at: new Date().toISOString(),
  };

  const product = wulingProduct || fallbackProduct;
  const priceEtb = product.price_etb || 6650000;
  const priceFormatted = formatMoney(priceEtb, currency, rates);
  const promoterCommissionEtb = Math.round(priceEtb * 0.02); // 133,000 ETB

  const inspectionMessage =
    `Selam FINDIT Auto Desk!\n` +
    `I am interested in the FEATURED DEAL:\n` +
    `• Vehicle: 2026 Wuling EV Smart Crossover (Zero KM)\n` +
    `• Price: 6,650,000 ETB (${priceFormatted})\n` +
    `• Showroom: Bole, Addis Ababa\n\n` +
    `I would like to book a physical inspection / lock this vehicle price. Please confirm showroom timing.`;

  return (
    <section
      aria-label="Featured Deal: 2026 Wuling EV"
      className="mt-6 scroll-mt-24"
    >
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B2117] via-[#0F2D20] to-[#07150F] text-[#FAF8F3] border-2 border-[#C59B38] shadow-2xl">
        {/* Ambient Top Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#C59B38]/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 sm:p-8 lg:p-10 items-center">
          {/* Left Text & Spec Matrix */}
          <div className="lg:col-span-7 space-y-4">
            {/* Top Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#C59B38] text-[#0C120F] text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAm ? 'ተመራጭ ቅናሽ · አዲስ አበባ' : 'Featured Deal · Addis Ready'}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#E2BC5B] text-xs font-semibold flex items-center gap-1 border border-white/10">
                <BadgeCheck className="w-3.5 h-3.5" />
                <span>{isAm ? 'ዜሮ ኪሎሜትር (Zero KM)' : 'Zero KM · Verified Dealer'}</span>
              </span>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold flex items-center gap-1 border border-emerald-500/30">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Feresegna Escrow</span>
              </span>
            </div>

            {/* Headline */}
            <div>
              <h2
                className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#FAF8F3] leading-[1.15]"
                style={{ textWrap: 'balance' }}
              >
                {isAm
                  ? '2026 ዉሊንግ ኢቪ (Wuling EV) ሙሉ በሙሉ ኤሌክትሪክ መኪና'
                  : '2026 Wuling EV Smart Crossover'}
              </h2>
              <p className="text-xs sm:text-sm text-[#D1DDD6] mt-2 max-w-xl leading-relaxed">
                {isAm
                  ? 'በቦሌ ሾውሩም ለቀጥታ ምርመራ እና ለሊብሬ ዝውውር የተዘጋጀ። 410 ኪ.ሜ በአንድ ቻርጅ፣ ፈጣን ቻርጀር፣ የቤት 7kW ቻርጀር፣ 360 ካሜራ። ቀረጥ የተከፈለበት።'
                  : 'Ready for immediate handover in Bole, Addis Ababa. 410 km range per charge, 30-min DC fast charge, 360° surround camera, and duty-free customs clearance ready for direct name transfer.'}
              </p>
            </div>

            {/* Price Banner */}
            <div className="flex flex-wrap items-baseline gap-3 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xs">
              <div className="space-y-0.5">
                <span className="text-[11px] font-mono text-[#D6AE4B] uppercase tracking-wider block">
                  {isAm ? 'የተረጋገጠ የሽያጭ ዋጋ' : 'Verified Direct Price'}
                </span>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl sm:text-3xl font-bold text-[#FAF8F3] tabular-nums">
                    {priceFormatted}
                  </span>
                  {currency !== 'ETB' && (
                    <span className="text-xs font-mono text-[#E2BC5B] tabular-nums">
                      (6,650,000 ETB)
                    </span>
                  )}
                  <span className="text-xs font-mono text-[#98A69D] line-through tabular-nums">
                    6,950,000 ETB
                  </span>
                </div>
              </div>
              <span className="ml-auto text-xs font-mono px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-semibold">
                Save 300,000 ETB
              </span>
            </div>

            {/* Key EV Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[#E2BC5B]">
                  <Gauge className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono uppercase">Range</span>
                </div>
                <p className="font-bold text-[#FAF8F3]">410 km</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[#E2BC5B]">
                  <BatteryCharging className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono uppercase">Fast Charge</span>
                </div>
                <p className="font-bold text-[#FAF8F3]">30 min (30-80%)</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[#E2BC5B]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono uppercase">Year</span>
                </div>
                <p className="font-bold text-[#FAF8F3]">2026 Brand New</p>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-0.5">
                <div className="flex items-center gap-1.5 text-[#E2BC5B]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-mono uppercase">Showroom</span>
                </div>
                <p className="font-bold text-[#FAF8F3]">Bole, Addis</p>
              </div>
            </div>

            {/* Action Buttons: Instant WhatsApp, Call, Lock Deposit, Promoter */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openDirectChat('wa', inspectionMessage, ADMIN_WHATSAPP)}
                className="flex-1 min-w-[200px] py-3 px-4 rounded-xl bg-[#1FA855] hover:bg-[#1C964C] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{isAm ? 'ምርመራ በዋትስአፕ ይያዙ' : 'Book Inspection on WhatsApp'}</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-70 ml-1" />
              </button>

              <button
                type="button"
                onClick={() => onLockDeal(product, 'deposit')}
                className="py-3 px-4 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg transition-all whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{isAm ? 'በኤስክሮ ዋጋ ይቆልፉ' : 'Lock Price & Escrow'}</span>
              </button>

              <a
                href={`tel:${SUPPORT_PHONE}`}
                className="py-3 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF8F3] font-semibold text-xs flex items-center justify-center gap-1.5 border border-white/15 transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-[#E2BC5B]" />
                <span className="font-mono">{SUPPORT_PHONE}</span>
              </a>
            </div>

            {/* Promoter Referral Payout Callout */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs border-t border-white/10 text-[#C7D2CC]">
              <span className="inline-flex items-center gap-1.5 text-[#E2BC5B]">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isAm
                    ? `ይህንን መኪና አስተዋውቀው 2% (${promoterCommissionEtb.toLocaleString('en-US')} ብር) ኮሚሽን ያግኙ!`
                    : `Promoters: Earn 2% (${promoterCommissionEtb.toLocaleString('en-US')} ETB) commission on closed buyer referrals!`}
                </span>
              </span>
              {onOpenPromoterHub && (
                <button
                  type="button"
                  onClick={onOpenPromoterHub}
                  className="font-bold text-[#E2BC5B] hover:underline whitespace-nowrap"
                >
                  {isAm ? 'የአስተዋዋቂ ሊንክ ይውሰዱ →' : 'Get Promoter Link →'}
                </button>
              )}
            </div>
          </div>

          {/* Right Hero Vehicle Image */}
          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden aspect-[4/3] bg-[#07130F] border border-[#C59B38]/40 shadow-xl group">
              <img
                src="/src/assets/images/prod_electric_suv_1795614472412.jpg"
                alt="2026 Wuling EV Electric Crossover in Addis Ababa Showroom"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#06140E]/80 via-transparent to-transparent pointer-events-none" />

              <div className="absolute top-3 left-3 bg-[#0F291E]/90 backdrop-blur-xs text-[#E2BC5B] font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg border border-[#C59B38]/50">
                100% ELECTRIC · 2026
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-[#FAF8F3] pointer-events-none">
                <span className="font-medium">Direct Libre Transfer</span>
                <span className="font-mono text-[#E2BC5B] text-[11px]">Bole Showroom</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
