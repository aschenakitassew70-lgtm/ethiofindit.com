import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Package,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  ADMIN_PHONE_LOCAL,
  ADMIN_TELEGRAM,
  ADMIN_WHATSAPP,
  formatMoney,
  getSafeImageUrl,
  openDirectChat,
  SUPPORT_PHONE,
  TELEBIRR_PAYMENT_PHONE,
} from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

export interface LockDealTarget {
  product: Product;
  quantity?: number;
  unitPriceEtb?: number;
  intent?: 'order' | 'rfq' | 'inspection' | 'deposit';
}

interface LockDealModalProps {
  open: boolean;
  onClose: () => void;
  target: LockDealTarget | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onAddToCart?: (p: Product, qty: number) => void;
  onNotify?: (msg: string) => void;
}

export function LockDealModal({
  open,
  onClose,
  target,
  currency,
  rates,
  language,
  onAddToCart,
  onNotify,
}: LockDealModalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<'instant' | 'escrow'>('instant');
  const [qty, setQty] = useState(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [receiptUploaded, setReceiptUploaded] = useState(false);

  const product = target?.product;

  useEffect(() => {
    if (target) {
      setQty(Math.max(1, target.quantity || (target.product.moq && target.product.moq > 1 ? target.product.moq : 1)));
      setReceiptUploaded(false);
      setActiveTab(target.intent === 'deposit' ? 'escrow' : 'instant');
    }
  }, [target]);

  // Unique reference code generated once per modal opening
  const refCode = useMemo(() => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const prefix = product?.category_slug === 'vehicles' ? 'FE-VEH' : 'FE-DEAL';
    return `${prefix}-${rand}`;
  }, [product?.id]);

  if (!open || !product) return null;

  const unitPrice = target?.unitPriceEtb && target.unitPriceEtb > 0 ? target.unitPriceEtb : product.price_etb;
  const totalPriceEtb = unitPrice > 0 ? unitPrice * qty : 0;
  const isVehicle = product.category_slug === 'vehicles' || (product.price_etb && product.price_etb > 1000000);

  // Recommended reservation deposit
  const recommendedDepositEtb = isVehicle
    ? 50000
    : totalPriceEtb > 100000
      ? 10000
      : totalPriceEtb > 10000
        ? Math.max(2000, Math.round(totalPriceEtb * 0.1))
        : 1000;

  const displayTitle = isAm && product.title_am ? product.title_am : product.title;

  const whatsappMessage =
    `Selam FINDIT Deal Desk (${ADMIN_PHONE_LOCAL})!\n` +
    `I want to LOCK THIS DEAL immediately:\n` +
    `• Item: ${product.title}\n` +
    `• SKU: ${product.sku || `FE-${product.id}`}\n` +
    `• Qty: ${qty} unit${qty > 1 ? 's' : ''}\n` +
    `• Price: ${formatMoney(totalPriceEtb, currency, rates)} (${Math.round(totalPriceEtb).toLocaleString('en-US')} ETB)\n` +
    `• City / Hub: ${product.city}, Ethiopia\n` +
    `• Ref Code: ${refCode}\n` +
    `• Buyer Intent: ${target?.intent === 'inspection' ? 'Book Direct Inspection' : target?.intent === 'rfq' ? 'Instant Binding RFQ' : 'Immediate Purchase Order'}\n\n` +
    `Please confirm stock status and fastest delivery/handover schedule.`;

  const depositReceiptMessage =
    `Selam FINDIT Escrow Desk!\n` +
    `I have sent the reservation deposit for:\n` +
    `• Item: ${product.title} (${product.sku})\n` +
    `• Reference Code: ${refCode}\n` +
    `• Deposit Amount: ${recommendedDepositEtb.toLocaleString('en-US')} ETB\n` +
    `• Payment Channel: Telebirr (${TELEBIRR_PAYMENT_PHONE}) / CBE (1000194852001)\n\n` +
    `Here is my payment receipt screenshot for instant lock & handover confirmation.`;

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify?.(`Copied ${key}: ${text}`);
    setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 2000);
  }

  function handleAddCart() {
    if (onAddToCart && product) {
      onAddToCart(product, qty);
      onNotify?.(`Added ${qty} × "${product.title}" to cart.`);
    }
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-deal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto"
    >
      <div className="relative w-full max-w-xl bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] rounded-3xl border border-[#C59B38]/50 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header Banner */}
        <div className="bg-[#0F291E] dark:bg-[#0A1610] text-[#FAF8F3] p-5 sm:p-6 border-b border-[#C59B38]/30 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#C59B38]/20 text-[#E2BC5B] text-[11px] font-mono font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{isAm ? 'ፈጣን የንግድ ስምምነት ማረጋገጫ' : 'Direct Deal Desk · Instant Human Close'}</span>
            </div>
            <h2 id="lock-deal-title" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FAF8F3]">
              {isAm ? 'ይህን ስምምነት አሁን ያረጋግጡ (Lock Deal)' : 'Lock This Deal Now'}
            </h2>
            <p className="text-xs text-[#C7D2CC]">
              {isAm
                ? 'በቀጥታ በዋትስአፕ፣ በቴሌግራም ወይም በስልክ ተወያይተው ቅድሚያ ይያዙ'
                : 'Direct connection to Addis Ababa deal desk with Feresegna Escrow hold'}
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

        {/* Product Snapshot Card */}
        <div className="p-4 sm:p-5 border-b border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#19241E]">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] shrink-0">
              {getSafeImageUrl(product.image_url) ? (
                <img
                  src={getSafeImageUrl(product.image_url)}
                  alt={product.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#9E7823]">
                  <Package className="w-8 h-8" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 text-[11px] font-mono text-[#5A635D] dark:text-[#A9B4AD]">
                <span className="font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                  {product.sku || `FE-${product.id}`}
                </span>
                <span>·</span>
                <span>{product.city}</span>
              </div>
              <h3 className="font-display text-sm sm:text-base font-bold text-[#0F291E] dark:text-[#FAF8F3] leading-snug line-clamp-2">
                {displayTitle}
              </h3>
              <div className="flex flex-wrap items-baseline gap-2 pt-0.5">
                <span className="font-mono text-base sm:text-lg font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                  {totalPriceEtb > 0 ? formatMoney(totalPriceEtb, currency, rates) : 'Call for Price'}
                </span>
                {currency !== 'ETB' && totalPriceEtb > 0 && (
                  <span className="text-xs font-mono text-[#5A635D] dark:text-[#A9B4AD] tabular-nums">
                    ({Math.round(totalPriceEtb).toLocaleString('en-US')} ETB)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quantity Controls */}
          {unitPrice > 0 && (
            <div className="mt-3.5 pt-3 border-t border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between text-xs">
              <span className="font-medium text-[#5A635D] dark:text-[#A9B4AD]">
                {isAm ? 'የብዛት መጠን፦' : 'Order Quantity:'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono font-bold flex items-center justify-center hover:bg-[#EFEAE0]"
                >
                  -
                </button>
                <span className="font-mono font-bold text-sm min-w-[32px] text-center tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  className="w-7 h-7 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono font-bold flex items-center justify-center hover:bg-[#EFEAE0]"
                >
                  +
                </button>
                <span className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD] ml-1">
                  units
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Tab Controls: Fast Human Deals vs Escrow Deposit */}
        <div className="flex border-b border-[#E3DDD0] dark:border-[#24342C] bg-[#F4EFE6] dark:bg-[#101814]">
          <button
            type="button"
            onClick={() => setActiveTab('instant')}
            className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 transition-colors border-b-2 ${
              activeTab === 'instant'
                ? 'border-[#0F291E] dark:border-[#E2BC5B] text-[#0F291E] dark:text-[#E2BC5B] bg-white dark:bg-[#131B17]'
                : 'border-transparent text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E]'
            }`}
          >
            <MessageCircle className="w-4 h-4 text-[#1FA855]" />
            <span>{isAm ? '1. ፈጣን ትዕዛዝ በዋትስአፕ / ስልክ' : '1. Instant Close (WhatsApp / Call)'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('escrow')}
            className={`flex-1 py-3 px-4 text-xs font-semibold flex items-center justify-center gap-2 transition-colors border-b-2 ${
              activeTab === 'escrow'
                ? 'border-[#0F291E] dark:border-[#E2BC5B] text-[#0F291E] dark:text-[#E2BC5B] bg-white dark:bg-[#131B17]'
                : 'border-transparent text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E]'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
            <span>{isAm ? '2. በፈረሰኛ ኤስክሮ ማስያዣ ይክፈሉ' : '2. Reserve & Pay Deposit'}</span>
          </button>
        </div>

        {/* Tab 1: Instant Close via WhatsApp, Telegram, and Call */}
        {activeTab === 'instant' && (
          <div className="p-5 sm:p-6 space-y-4">
            <p className="text-xs text-[#4D5550] dark:text-[#C7D2CC] leading-relaxed">
              {isAm
                ? 'ይህንን ምርት በአፋጣኝ ለመያዝ ወይም ለመደራደር ከስር ያሉትን የቀጥታ ግንኙነት መንገዶች ይጠቀሙ። የተወካይ ስማችን እና የምርት መለያው በራስ-ሰር ይላካል።'
                : 'Fast-track your deal with our verified Addis Ababa commerce desk. Send your pre-filled inquiry directly to WhatsApp, Telegram, or call immediately.'}
            </p>

            {/* Direct 1-Tap Action Grid */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => openDirectChat('wa', whatsappMessage, ADMIN_WHATSAPP)}
                className="w-full py-3 px-4 rounded-xl bg-[#1FA855] hover:bg-[#1C964C] text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>{isAm ? 'በዋትስአፕ ትዕዛዝ ይላኩ (WhatsApp)' : 'Send Order on WhatsApp (251716904480)'}</span>
                <ExternalLink className="w-4 h-4 opacity-70 ml-auto" />
              </button>

              <button
                type="button"
                onClick={() => openDirectChat('tg', whatsappMessage, ADMIN_TELEGRAM)}
                className="w-full py-3 px-4 rounded-xl bg-[#229ED9] hover:bg-[#1E8EC4] text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all"
              >
                <Send className="w-5 h-5 shrink-0" />
                <span>{isAm ? 'በቴሌግራም መልእክት ይላኩ (Telegram)' : 'Message on Telegram Desk'}</span>
                <ExternalLink className="w-4 h-4 opacity-70 ml-auto" />
              </button>

              <a
                href={`tel:${SUPPORT_PHONE}`}
                className="w-full py-3 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-bold text-sm flex items-center justify-center gap-2.5 shadow-md hover:opacity-95 transition-all"
              >
                <Phone className="w-5 h-5 shrink-0 text-[#E2BC5B] dark:text-[#0C120F]" />
                <span>{isAm ? `ቀጥታ ይደውሉ፡ ${SUPPORT_PHONE}` : `Call Deal Desk: ${SUPPORT_PHONE}`}</span>
                <span className="text-xs font-mono opacity-80 ml-auto">Immediate Pickup</span>
              </a>
            </div>

            {/* Secondary Option: Add to Cart */}
            <div className="pt-2 flex items-center justify-between text-xs text-[#5A635D] dark:text-[#A9B4AD]">
              <span>{isAm ? 'ወደ ግዢ ቅርጫት ማስገባት ይፈልጋሉ?' : 'Prefer standard checkout?'}</span>
              <button
                type="button"
                onClick={handleAddCart}
                className="font-semibold text-[#0F291E] dark:text-[#E2BC5B] hover:underline inline-flex items-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{isAm ? 'ወደ ቅርጫት ጨምር' : 'Add to Cart & Keep Shopping'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Tab 2: Reserve & Pay Deposit via Telebirr / CBE with Reference Code */}
        {activeTab === 'escrow' && (
          <div className="p-5 sm:p-6 space-y-4">
            <div className="p-3.5 rounded-2xl bg-[#EAF5EF] dark:bg-[#14281E] border border-emerald-300 dark:border-emerald-800/60 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 dark:text-emerald-100 space-y-1">
                <p className="font-bold">
                  {isAm ? 'የፈረሰኛ ኤስክሮ (Feresegna Escrow) ጥበቃ' : 'Feresegna Escrow Deposit Protection'}
                </p>
                <p className="text-[11px] leading-relaxed text-emerald-900/80 dark:text-emerald-200/80">
                  {isAm
                    ? 'ያስያዙት ክፍያ ዕቃው እስኪረከቡ ወይም ምርመራ እስኪያልፍ ድረስ በደህንነት ይቆያል።'
                    : 'Your deposit locks this inventory and is held in escrow until physical handover or inspection clearance.'}
                </p>
              </div>
            </div>

            {/* Generated Payment Reference Code */}
            <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#19231E] border border-[#C59B38]/50 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                  {isAm ? 'የክፍያ መለያ ኮድ (Reference Code)' : 'Payment Reference Code'}
                </span>
                <p className="font-mono text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {refCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(refCode, 'Reference Code')}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold flex items-center gap-1 hover:bg-[#EFEAE0]"
              >
                {copiedKey === 'Reference Code' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'Reference Code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Telebirr Details */}
            <div className="space-y-2">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#1FA855]" />
                    <span>Option A: Telebirr Direct Payment</span>
                  </span>
                  <span className="font-mono text-[#9E7823] dark:text-[#E2BC5B]">
                    Deposit: {recommendedDepositEtb.toLocaleString('en-US')} ETB
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs bg-[#FAF8F3] dark:bg-[#0C120F] p-2.5 rounded-lg font-mono">
                  <span>Merchant / Phone: <strong>{TELEBIRR_PAYMENT_PHONE}</strong></span>
                  <button
                    type="button"
                    onClick={() => copyText(TELEBIRR_PAYMENT_PHONE, 'Telebirr Phone')}
                    className="text-[#0F291E] dark:text-[#E2BC5B] hover:underline font-semibold"
                  >
                    {copiedKey === 'Telebirr Phone' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                  Open Telebirr App → Send Money / Merchant → Enter <strong>{TELEBIRR_PAYMENT_PHONE}</strong> → Note: <strong>{refCode}</strong>
                </p>
              </div>

              {/* CBE Bank Transfer Details */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#8B263E]" />
                    <span>Option B: Commercial Bank of Ethiopia (CBE)</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs bg-[#FAF8F3] dark:bg-[#0C120F] p-2.5 rounded-lg font-mono">
                  <div>
                    <span className="block text-[11px] text-[#5A635D]">FINDIT ETHIO Commerce</span>
                    <strong>1000194852001</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText('1000194852001', 'CBE Account')}
                    className="text-[#0F291E] dark:text-[#E2BC5B] hover:underline font-semibold"
                  >
                    {copiedKey === 'CBE Account' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>

            {/* Send Receipt on WhatsApp Button */}
            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setReceiptUploaded(true);
                  openDirectChat('wa', depositReceiptMessage, ADMIN_WHATSAPP);
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#1FA855] hover:bg-[#1C964C] text-white font-bold text-sm flex items-center justify-center gap-2.5 shadow-md hover:shadow-lg transition-all"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{isAm ? 'ደረሰኝ በዋትስአፕ ይላኩ (Send Receipt on WhatsApp)' : 'Send Receipt Screenshot on WhatsApp'}</span>
              </button>

              {receiptUploaded && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Receipt inquiry dispatched! Our deal desk will verify and lock your reservation within 15 minutes.</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer Note */}
        <div className="p-3 bg-[#FAF8F3] dark:bg-[#0C120F] border-t border-[#E3DDD0] dark:border-[#24342C] text-center text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
          Official FINDIT ETHIO Commerce Desk · Bole Addis Ababa · Phone / WhatsApp: {SUPPORT_PHONE}
        </div>
      </div>
    </div>
  );
}
