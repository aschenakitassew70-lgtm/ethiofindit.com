import {
  ArrowRight,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  ExternalLink,
  Gift,
  HelpCircle,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  TrendingUp,
  UserCheck,
  Video,
  Wallet,
  Zap,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ADMIN_PHONE_LOCAL, ADMIN_WHATSAPP, formatMoney, openDirectChat, SUPPORT_PHONE } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface PromoterEarningsHubProps {
  user?: MarketplaceUser | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenRegister?: () => void;
  onNotify?: (msg: string) => void;
}

interface ShareCampaign {
  id: string;
  name: string;
  nameAm: string;
  itemPriceEtb: number;
  ratePercent: number;
  expectedCommissionEtb: number;
  salesPitchEn: string;
  salesPitchAm: string;
}

export function PromoterEarningsHub({
  user,
  language,
  currency,
  rates,
  onOpenRegister,
  onNotify,
}: PromoterEarningsHubProps) {
  const isAm = language === 'am';
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [customDealAmount, setCustomDealAmount] = useState<number>(6650000);
  const [customRatePercent, setCustomRatePercent] = useState<number>(2);

  // Tracked code & link
  const promoterId = useMemo(() => {
    if (user?.referral_code) return user.referral_code;
    return 'FE-PRO-2026';
  }, [user]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://findit-ethio.ai.studio';
  const trackedLink = `${origin}/?ref=${promoterId}`;

  const campaigns: ShareCampaign[] = [
    {
      id: 'wuling-ev',
      name: '2026 Wuling EV (6,650,000 ETB)',
      nameAm: '2026 ዉሊንግ ኢቪ (6,650,000 ብር)',
      itemPriceEtb: 6650000,
      ratePercent: 2,
      expectedCommissionEtb: 133000,
      salesPitchEn:
        `🚗 2026 Wuling EV 100% Electric Crossover — Zero KM Brand New!\n` +
        `• Direct Addis Ababa Showroom Handover\n` +
        `• 410 km Range · 30-min Fast Charging\n` +
        `• Duty-Free Customs Cleared & Immediate Libre Transfer\n` +
        `• Direct Price: 6,650,000 ETB\n` +
        `Inspect vehicle & lock deal now on FINDIT ETHIO:\n${trackedLink}&item=FE-VEH-009\n` +
        `Call / WhatsApp: 0716904480`,
      salesPitchAm:
        `🚗 2026 ዉሊንግ ኢቪ (Wuling EV) ሙሉ በሙሉ ኤሌክትሪክ መኪና — ዜሮ ኪሎሜትር!\n` +
        `• በአዲስ አበባ ቦሌ ሾውሩም ለምርመራ ዝግጁ\n` +
        `• 410 ኪ.ሜ በአንድ ቻርጅ · ቀረጥ የተከፈለበት ሊብሬ\n` +
        `• ዋጋ፡ 6,650,000 ብር\n` +
        `በFINDIT ETHIO ይመልከቱ እና ይዘዙ፡\n${trackedLink}&item=FE-VEH-009\n` +
        `ይደውሉ፡ 0716904480`,
    },
    {
      id: 'yirgacheffe-coffee',
      name: 'Yirgacheffe Grade 1 Washed Coffee',
      nameAm: 'የይርጋጨፌ ደረጃ 1 ቡና (Wholesale Lot)',
      itemPriceEtb: 250000,
      ratePercent: 5,
      expectedCommissionEtb: 12500,
      salesPitchEn:
        `☕ Single-Origin Grade 1 Yirgacheffe Washed Coffee (Lot #ET-804)\n` +
        `• SCA Cupping Score 88.5 pts · 10.8% Moisture\n` +
        `• ECTA Export License Verified · Feresegna Escrow Protection\n` +
        `Wholesale & Air Cargo available on FINDIT ETHIO:\n${trackedLink}&item=FE-MKT-003\n` +
        `Call / WhatsApp: 0716904480`,
      salesPitchAm:
        `☕ ደረጃ 1 የይርጋጨፌ ቡና (SCA 88.5) ለጅምላ እና ለኤክስፖርት!\n` +
        `• በፈረሰኛ ኤስክሮ የተጠበቀ አስተማማኝ ግዢ\n` +
        `በFINDIT ETHIO ይመልከቱ፡\n${trackedLink}&item=FE-MKT-003\n` +
        `ይደውሉ፡ 0716904480`,
    },
    {
      id: 'arba-minch-honey',
      name: 'Arba Minch White Forest Honey',
      nameAm: 'የአርባምንጭ ንፁህ ነጭ ማር',
      itemPriceEtb: 150000,
      ratePercent: 5,
      expectedCommissionEtb: 7500,
      salesPitchEn:
        `🍯 100% Pure Arba Minch Highland White Forest Honey (Lot #AM-212)\n` +
        `• 99.4% Purity · Raw Unheated · Nechisar Apiaries\n` +
        `Order export cartons & retail jars on FINDIT ETHIO:\n${trackedLink}&item=FE-MKT-002\n` +
        `Call / WhatsApp: 0716904480`,
      salesPitchAm:
        `🍯 ከአርባምንጭ ነጭ ሳር ደን የተሰበሰበ 100% ንፁህ ነጭ ማር!\n` +
        `በFINDIT ETHIO ይመልከቱ እና ይዘዙ፡\n${trackedLink}&item=FE-MKT-002\n` +
        `ይደውሉ፡ 0716904480`,
    },
    {
      id: 'suzuki-spresso',
      name: '2022 Suzuki S-Presso (3.7M ETB)',
      nameAm: '2022 ሱዙኪ ኤስ-ፕሬሶ (3.7 ሚሊዮን ብር)',
      itemPriceEtb: 3700000,
      ratePercent: 2,
      expectedCommissionEtb: 74000,
      salesPitchEn:
        `🚙 2022 Suzuki S-Presso — Clean, Scratch-Free, 26k km!\n` +
        `• Cash 2.1M + Bank Loan 1.6M (Amigos) · 36k/mo\n` +
        `• Plate 2-AA transferable\n` +
        `Inspect in Addis Ababa on FINDIT ETHIO:\n${trackedLink}&item=FE-VEH-008\n` +
        `Call / WhatsApp: 0716904480`,
      salesPitchAm:
        `🚙 2022 ሱዙኪ ኤስ-ፕሬሶ — እጅግ በጣም ንፁህ፣ 26ሺ ኪ.ሜ!\n` +
        `• ካሽ 2.1 ሚሊዮን + ባንክ 1.6 ሚሊዮን\n` +
        `በFINDIT ETHIO ይመልከቱ፡\n${trackedLink}&item=FE-VEH-008\n` +
        `ይደውሉ፡ 0716904480`,
    },
  ];

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify?.(`Copied ${key} to clipboard!`);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2000);
  }

  function handleShare(campaign: ShareCampaign, channel: 'wa' | 'tg') {
    const text = isAm ? campaign.salesPitchAm : campaign.salesPitchEn;
    openDirectChat(channel, text, ADMIN_WHATSAPP);
  }

  const computedCommission = Math.round((customDealAmount * customRatePercent) / 100);

  const payoutRequestMessage =
    `Selam FINDIT Affiliate & Commission Desk!\n` +
    `I am requesting a payout for my closed referral commission:\n` +
    `• Promoter ID / Code: ${promoterId}\n` +
    `• Promoter Name: ${user?.name || 'Registered Partner'}\n` +
    `• Payout Account (Telebirr / CBE): [Enter your Telebirr phone or CBE account number here]\n\n` +
    `Please verify and process settlement.`;

  return (
    <section
      id="promoter-hub"
      aria-labelledby="promoter-hub-heading"
      className="mt-8 scroll-mt-24"
    >
      <div className="rounded-3xl bg-[#0F291E] text-[#FAF8F3] border-2 border-[#C59B38]/60 p-6 sm:p-8 lg:p-10 shadow-2xl space-y-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#1E4433] pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 text-[#E2BC5B] text-xs font-mono font-bold">
              <Gift className="w-4 h-4 shrink-0" />
              <span>{isAm ? 'የአስተዋዋቂዎች እና የአጋሮች ማዕከል' : 'Promoter & Affiliate Earnings Hub'}</span>
            </div>
            <h2
              id="promoter-hub-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF8F3]"
            >
              {isAm
                ? 'ያለ ካፒታል ያስተዋውቁ እና በእያንዳንዱ ሽያጭ 2%–5% ያግኙ'
                : 'Promote & Earn With Us · Up to 133,000 ETB per Sale'}
            </h2>
            <p className="text-xs sm:text-sm text-[#D1DDD6] max-w-2xl leading-relaxed">
              {isAm
                ? 'ምንም ዕቃ በእጅዎ ሳያስፈልግ የFINDIT ETHIO ተመራጭ መኪናዎችን እና ኤክስፖርቶችን በዋትስአፕ፣ ቴሌግራም ወይም ቲክቶክ ያጋሩ። ገዢ ሲገዛ ኮሚሽንዎ ወዲያውኑ በቴሌብር ይከፈላል!'
                : 'No inventory or capital needed. Share pre-written verified deals across WhatsApp, Telegram, or TikTok. When a closed deal settles, your commission is paid directly via Telebirr or CBE Bank.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openDirectChat('wa', payoutRequestMessage, ADMIN_WHATSAPP)}
              className="px-4 py-2.5 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold flex items-center gap-2 shadow-md transition-all whitespace-nowrap"
            >
              <Wallet className="w-4 h-4" />
              <span>{isAm ? 'ኮሚሽን በቴሌብር / ባንክ ይጠይቁ' : 'Request Payout (Telebirr / CBE)'}</span>
            </button>
          </div>
        </div>

        {/* Tracked Link & Promoter ID Card */}
        <div className="p-5 rounded-2xl bg-[#091D15] border border-[#1E4433] grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-4 space-y-1">
            <span className="text-[11px] font-mono text-[#E2BC5B] uppercase tracking-wider block">
              {isAm ? 'የእርስዎ የአስተዋዋቂ መለያ ኮድ' : 'Your Personal Promoter ID'}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xl font-bold text-[#FAF8F3]">
                {promoterId}
              </span>
              <button
                type="button"
                onClick={() => copyText(promoterId, 'Promoter ID')}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF8F3] transition-colors"
                title="Copy ID"
              >
                {copiedKey === 'Promoter ID' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="md:col-span-8 space-y-1.5">
            <span className="text-[11px] font-mono text-[#D1DDD6] uppercase tracking-wider block">
              {isAm ? 'የእርስዎ ክትትል የሚደረግበት ሊንክ' : 'Your Tracked Referral Link (Paste Anywhere)'}
            </span>
            <div className="flex items-center gap-2 bg-[#06140E] p-2.5 rounded-xl border border-white/10 text-xs font-mono truncate">
              <span className="truncate text-[#FAF8F3] flex-1">{trackedLink}</span>
              <button
                type="button"
                onClick={() => copyText(trackedLink, 'Referral Link')}
                className="px-3 py-1.5 rounded-lg bg-[#C59B38] text-[#0C120F] text-xs font-bold hover:bg-[#D4AA46] transition-colors shrink-0"
              >
                {copiedKey === 'Referral Link' ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>
        </div>

        {/* 1-Tap Ready-to-Post Campaign Cards */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#FAF8F3] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E2BC5B]" />
              <span>{isAm ? '1-ንክኪ ተዘጋጅተው የቀረቡ የሽያጭ ማስታወቂያዎች' : '1-Tap Pre-Loaded Sales Campaigns'}</span>
            </h3>
            <span className="text-xs text-[#C7D2CC]">Copy &amp; Share in 1 Second</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((camp) => (
              <div
                key={camp.id}
                className="p-4 sm:p-5 rounded-2xl bg-[#091D15] border border-[#1E4433] flex flex-col justify-between gap-3.5 hover:border-[#C59B38]/60 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#E2BC5B]">
                      {camp.ratePercent}% Payout
                    </span>
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold tabular-nums">
                      Earn +{camp.expectedCommissionEtb.toLocaleString('en-US')} ETB
                    </span>
                  </div>
                  <h4 className="font-display text-base font-bold text-[#FAF8F3]">
                    {isAm ? camp.nameAm : camp.name}
                  </h4>
                  <p className="text-xs text-[#C7D2CC] font-mono">
                    Listing Price: {camp.itemPriceEtb.toLocaleString('en-US')} ETB
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#06140E] border border-white/5 text-[11px] text-[#A8B8AF] font-mono line-clamp-3 leading-relaxed">
                  {isAm ? camp.salesPitchAm : camp.salesPitchEn}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleShare(camp, 'wa')}
                    className="py-2 px-2 rounded-xl bg-[#1FA855] hover:bg-[#1C964C] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShare(camp, 'tg')}
                    className="py-2 px-2 rounded-xl bg-[#229ED9] hover:bg-[#1E8EC4] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Telegram</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(isAm ? camp.salesPitchAm : camp.salesPitchEn, camp.name)}
                    className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-[#FAF8F3] text-xs font-semibold flex items-center justify-center gap-1.5 border border-white/15 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedKey === camp.name ? 'Copied' : 'TikTok Copy'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Commission Calculator */}
        <div className="p-6 rounded-2xl bg-[#091D15] border border-[#1E4433] space-y-5">
          <div className="flex items-center justify-between border-b border-[#1E4433] pb-3">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#E2BC5B]" />
              <h3 className="font-display text-base font-bold text-[#FAF8F3]">
                {isAm ? 'የቀጥታ ኮሚሽን አስሊ (Live Commission Calculator)' : 'Live Commission & Referral Calculator'}
              </h3>
            </div>
            <span className="text-xs font-mono text-[#D6AE4B]">Guaranteed Payout</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
            <div className="sm:col-span-7 space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1 text-[#D1DDD6]">
                  <span>Deal Size / Transaction Amount:</span>
                  <span className="font-mono text-[#E2BC5B] tabular-nums">
                    {customDealAmount.toLocaleString('en-US')} ETB
                  </span>
                </div>
                <input
                  type="range"
                  min={100000}
                  max={20000000}
                  step={100000}
                  value={customDealAmount}
                  onChange={(e) => setCustomDealAmount(Number(e.target.value))}
                  className="w-full accent-[#C59B38] cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-[#8E9B93] mt-1">
                  <span>100k ETB</span>
                  <span>5M ETB</span>
                  <span>10M ETB</span>
                  <span>20M ETB</span>
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold mb-1.5 text-[#D1DDD6]">
                  Commission Tier:
                </span>
                <div className="flex items-center gap-2">
                  {[
                    { rate: 2, label: '2% Vehicles & Classifieds' },
                    { rate: 5, label: '5% Retail & Export Lots' },
                  ].map((t) => (
                    <button
                      key={t.rate}
                      type="button"
                      onClick={() => setCustomRatePercent(t.rate)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        customRatePercent === t.rate
                          ? 'bg-[#C59B38] text-[#0C120F] border-[#C59B38]'
                          : 'bg-white/5 text-[#D1DDD6] border-white/10 hover:border-white/30'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sm:col-span-5 p-5 rounded-xl bg-[#06140E] border border-[#C59B38]/40 text-center space-y-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-[#D6AE4B]">
                Your Cash Commission Payout
              </span>
              <p className="font-mono text-3xl font-bold text-[#E2BC5B] tabular-nums">
                {computedCommission.toLocaleString('en-US')} ETB
              </p>
              <p className="text-xs text-[#C7D2CC]">
                {currency !== 'ETB' && `(≈ $${(computedCommission / (rates.USD || 125)).toFixed(2)} USD)`}
              </p>
              <button
                type="button"
                onClick={() => openDirectChat('wa', payoutRequestMessage, ADMIN_WHATSAPP)}
                className="w-full mt-2 py-2 px-3 rounded-lg bg-[#1FA855] hover:bg-[#1C964C] text-white text-xs font-bold transition-colors"
              >
                Claim This Payout on WhatsApp
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
