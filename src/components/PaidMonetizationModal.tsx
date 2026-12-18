import {
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, ADMIN_WHATSAPP, formatMoney, openDirectChat, SUPPORT_PHONE, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

export type MonetizationTierKey = 'free' | 'spotlight' | 'paid_business_profile' | 'pro_seller';

interface MonetizationTier {
  key: MonetizationTierKey;
  name: string;
  nameAm: string;
  priceEtb: number;
  duration: string;
  features: string[];
  popular?: boolean;
}

const MONETIZATION_TIERS: MonetizationTier[] = [
  {
    key: 'free',
    name: 'Standard Listing',
    nameAm: 'መደበኛ ነፃ ዝርዝር',
    priceEtb: 0,
    duration: 'Permanent',
    features: [
      'Zero upfront fee',
      '4%–6% success fee upon closed sale',
      'Standard search & category indexing',
      'Direct WhatsApp inquiry button',
    ],
  },
  {
    key: 'spotlight',
    name: 'Homepage Spotlight Boost',
    nameAm: 'የመነሻ ገጽ ስፖትላይት ማስተዋወቂያ',
    priceEtb: 1500,
    duration: '7 Days Active',
    popular: true,
    features: [
      'Top Homepage Hero carousel positioning',
      'Gold "Spotlight Featured" glowing badge',
      '5x higher view & inquiry velocity',
      'Priority inclusion in Daily Business Wire',
    ],
  },
  {
    key: 'paid_business_profile',
    name: 'Paid Verified Business Profile',
    nameAm: 'የተረጋገጠ የንግድ ገጽ (Business Profile)',
    priceEtb: 1800,
    duration: '30 Days Verified',
    features: [
      'Official Verified Business Profile & trust badge',
      'Direct WhatsApp, phone & B2B inquiry routing',
      'Higher search trust across Ethiopia & diaspora',
      'Full payment receipt & verification record',
    ],
  },
  {
    key: 'pro_seller',
    name: 'Verified Pro Seller + Selam AI',
    nameAm: 'የተረጋገጠ ፕሮ ሻጭ + ሰላም AI',
    priceEtb: 3000,
    duration: 'Monthly Subscription',
    features: [
      'Official Verified Pro Seller badge',
      'Selam AI automatic quote & RFQ answering',
      'Unlimited product & vehicle postings',
      'Priority customer trust & escrow clearance',
    ],
  },
];

interface PaidMonetizationModalProps {
  open: boolean;
  onClose: () => void;
  user?: MarketplaceUser | null;
  authToken?: string | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  initialTier?: MonetizationTierKey;
  listingTitle?: string;
  onSuccess?: () => void;
  onNotify?: (msg: string) => void;
}

export function PaidMonetizationModal({
  open,
  onClose,
  user,
  authToken,
  currency,
  rates,
  language,
  initialTier = 'spotlight',
  listingTitle,
  onSuccess,
  onNotify,
}: PaidMonetizationModalProps) {
  const isAm = language === 'am';
  const [selectedTierKey, setSelectedTierKey] = useState<MonetizationTierKey>(initialTier);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [paymentRef, setPaymentRef] = useState(() => `FE-BST-${Math.floor(1000 + Math.random() * 9000)}`);
  const [paymentEvidence, setPaymentEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [receiptInfo, setReceiptInfo] = useState<{
    receiptRef: string;
    tierName: string;
    amountEtb: number;
    status: string;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setPaymentRef(`FE-BST-${Math.floor(1000 + Math.random() * 9000)}`);
      setPaymentEvidence('');
      setReceiptInfo(null);
    }
  }, [open]);

  const selectedTier =
    MONETIZATION_TIERS.find((t) => t.key === selectedTierKey) || MONETIZATION_TIERS[1];

  if (!open) return null;

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify?.(`Copied ${key}: ${text}`);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2000);
  }

  const receiptMessage =
    `Selam FINDIT Monetization & Activation Desk!\n` +
    `I have completed payment for listing upgrade:\n` +
    `• Plan: ${selectedTier.name} (${selectedTier.priceEtb.toLocaleString('en-US')} ETB)\n` +
    `• Listing: ${listingTitle || 'My Active Storefront'}\n` +
    `• Partner Name / Phone: ${user?.name || 'Registered Partner'} (${user?.phone || '0716904480'})\n` +
    `• Payment Ref: ${paymentRef}\n` +
    (paymentEvidence ? `• Evidence: ${paymentEvidence}\n` : '') +
    `• Channel: Telebirr (${TELEBIRR_PAYMENT_PHONE}) / CBE (1000194852001)\n\n` +
    `Submitting payment receipt for admin verification.`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paid-monetization-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] rounded-3xl border border-[#C59B38]/50 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-[#0F291E] dark:bg-[#0A1610] text-[#FAF8F3] p-5 sm:p-6 border-b border-[#C59B38]/30 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#C59B38]/20 text-[#E2BC5B] text-[11px] font-mono font-bold">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Self-Service Listing Upgrades</span>
            </div>
            <h2 id="paid-monetization-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FAF8F3]">
              {isAm ? 'የማስታወቂያ ደረጃ ማሳደጊያ (Boost Listing)' : 'Boost Listing & Pro Seller Upgrades'}
            </h2>
            <p className="text-xs text-[#C7D2CC]">
              {isAm
                ? 'ምርትዎን በሺዎች የሚቆጠሩ ገዢዎች ፊት ያቅርቡ — በቴሌብር ወይም በንግድ ባንክ ወዲያውኑ ያግብሩ'
                : 'Select your tier, pay via Telebirr or CBE, and send receipt on WhatsApp for instant activation.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-[#FAF8F3] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Tier Cards Selector */}
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
              Choose Your Plan
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {MONETIZATION_TIERS.map((tier) => {
                const isSelected = tier.key === selectedTierKey;
                return (
                  <button
                    key={tier.key}
                    type="button"
                    onClick={() => setSelectedTierKey(tier.key)}
                    className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-all relative ${
                      isSelected
                        ? 'border-[#0F291E] dark:border-[#E2BC5B] bg-[#FAF8F3] dark:bg-[#1A2820] ring-2 ring-[#0F291E]/15 dark:ring-[#E2BC5B]/25'
                        : 'border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/40'
                    }`}
                  >
                    {tier.popular && (
                      <span className="absolute -top-2 right-2 bg-[#C59B38] text-[#0C120F] text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-full">
                        POPULAR
                      </span>
                    )}
                    <div className="space-y-0.5">
                      <p className="font-display font-bold text-xs text-[#0F291E] dark:text-[#FAF8F3]">
                        {isAm ? tier.nameAm : tier.name}
                      </p>
                      <p className="text-[10px] text-[#5A635D] dark:text-[#A9B4AD]">
                        {tier.duration}
                      </p>
                    </div>
                    <div>
                      <span className="font-mono text-base font-bold text-[#0F291E] dark:text-[#E2BC5B] block">
                        {tier.priceEtb === 0 ? 'Free' : `${tier.priceEtb.toLocaleString('en-US')} ETB`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Tier Feature List */}
          <div className="p-3.5 rounded-2xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
            <span className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] block">
              Included in {selectedTier.name}:
            </span>
            <ul className="space-y-1.5 text-xs text-[#4D5550] dark:text-[#C7D2CC]">
              {selectedTier.features.map((feat, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Payment Instructions if paid tier */}
          {selectedTier.priceEtb > 0 ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#101814] border border-[#C59B38]/50 space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                      Telebirr / CBE Transaction Reference *
                    </span>
                    <input
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="Enter Telebirr / CBE ref"
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#18241E] border border-[#DDD5C4] dark:border-[#24342C] font-mono text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(paymentRef, 'Reference')}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold flex items-center gap-1 shrink-0"
                  >
                    {copiedKey === 'Reference' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy</span>
                  </button>
                </div>
                <input
                  value={paymentEvidence}
                  onChange={(e) => setPaymentEvidence(e.target.value)}
                  placeholder="Optional payment evidence (SMS text, sender name, or receipt note)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#18241E] border border-[#DDD5C4] dark:border-[#24342C] text-xs text-[#0F291E] dark:text-[#FAF8F3]"
                />
              </div>

              {/* Telebirr & CBE Payment Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-[#101814] border border-[#E3DDD0] dark:border-[#24342C] space-y-1">
                  <span className="font-bold text-[#1FA855] block">Telebirr ({selectedTier.priceEtb.toLocaleString('en-US')} ETB)</span>
                  <div className="flex items-center justify-between font-mono">
                    <span>{TELEBIRR_PAYMENT_PHONE}</span>
                    <button
                      type="button"
                      onClick={() => copyText(TELEBIRR_PAYMENT_PHONE, 'Telebirr Phone')}
                      className="text-[#0F291E] dark:text-[#E2BC5B] font-bold"
                    >
                      Copy
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-[#101814] border border-[#E3DDD0] dark:border-[#24342C] space-y-1">
                  <span className="font-bold text-[#8B263E] block">CBE Account</span>
                  <div className="flex items-center justify-between font-mono">
                    <span>1000194852001</span>
                    <button
                      type="button"
                      onClick={() => copyText('1000194852001', 'CBE Account')}
                      className="text-[#0F291E] dark:text-[#E2BC5B] font-bold"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              </div>

              {/* Submit Receipt + WhatsApp Dispatch */}
              <button
                type="button"
                disabled={submitting || paymentRef.trim().length < 4}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    const res = await fetch('/api/monetization/submit-receipt', {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                      },
                      body: JSON.stringify({
                        tierKey: selectedTier.key,
                        paymentRef: paymentRef.trim(),
                        paymentEvidence: paymentEvidence.trim(),
                        partnerName: user?.name || 'Registered Partner',
                        partnerPhone: user?.phone || '0716904480',
                        listingTitle: listingTitle || 'Active Storefront',
                      }),
                    });
                    const d = await res.json();
                    if (!res.ok) {
                      onNotify?.(d.error || 'Could not log payment receipt.');
                      return;
                    }
                    setReceiptInfo({
                      receiptRef: d.receiptRef || paymentRef.trim(),
                      tierName: d.tierName || selectedTier.name,
                      amountEtb: Number(d.amountEtb || selectedTier.priceEtb),
                      status: d.status || 'pending_verification',
                    });
                    onSuccess?.();
                    openDirectChat('wa', receiptMessage, ADMIN_WHATSAPP);
                  } finally {
                    setSubmitting(false);
                  }
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#1FA855] hover:bg-[#1C964C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{submitting ? 'Logging Receipt...' : 'Submit Payment Receipt & Send WhatsApp (0716904480)'}</span>
              </button>

              {receiptInfo && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs space-y-1">
                  <div className="flex items-center gap-2 font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Official Receipt Logged — Pending Admin Verification</span>
                  </div>
                  <p className="font-mono text-[11px]">
                    Receipt #: <strong>{receiptInfo.receiptRef}</strong> · Plan: {receiptInfo.tierName} · Amount:{' '}
                    <strong>{receiptInfo.amountEtb.toLocaleString('en-US')} ETB</strong>
                  </p>
                  <p className="text-[11px] opacity-90">
                    Activation occurs automatically after Admin confirms your Telebirr/CBE transaction reference.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  onSuccess?.();
                  onClose();
                  onNotify?.('Standard Free Listing active! 4%–6% success fee applies only after sale.');
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:opacity-95"
              >
                <span>Activate Free Listing (Pay Upon Sale)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
