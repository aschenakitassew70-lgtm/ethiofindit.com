import {
  Award,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Play,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ADMIN_PHONE_LOCAL,
  ADMIN_TELEGRAM,
  ADMIN_WHATSAPP,
  formatMoney,
  getSafeImageUrl,
  TELEBIRR_PAYMENT_PHONE,
} from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

export interface SmartBargainTarget {
  product: Product;
  initialQuantity?: number;
}

interface SmartBargainModalProps {
  open: boolean;
  onClose: () => void;
  target: SmartBargainTarget | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  onAddToCart?: (p: Product, qty: number) => void;
  onNotify?: (msg: string) => void;
}

interface NegotiationResult {
  ok: boolean;
  dealToken: string;
  status: 'accepted' | 'counter_offer' | 'wholesale_unlocked';
  product: {
    id: number;
    title: string;
    titleAm: string;
    sku: string;
    originalPriceEtb: number;
    city: string;
  };
  negotiation: {
    quantity: number;
    proposedPriceEtb: number;
    finalUnitPriceEtb: number;
    finalTotalEtb: number;
    totalSavingsEtb: number;
    discountPct: number;
    buyerProfile: string;
    deliveryCity: string;
    responseEn: string;
    responseAm: string;
  };
  terroirPassport: Record<string, string>;
  whatsappUrl: string;
  directDeskPhone: string;
  telebirrMerchantPhone: string;
  cbeAccount: string;
  timestamp: string;
}

export function SmartBargainModal({
  open,
  onClose,
  target,
  currency,
  rates,
  language,
  onAddToCart,
  onNotify,
}: SmartBargainModalProps) {
  const isAm = language === 'am';
  const product = target?.product;

  const [qty, setQty] = useState(1);
  const [discountSlider, setDiscountSlider] = useState(10);
  const [buyerProfile, setBuyerProfile] = useState<'cash_ready' | 'bulk_order' | 'loyal_client' | 'cooperative'>('cash_ready');
  const [deliveryCity, setDeliveryCity] = useState('Addis Ababa');
  const [negotiating, setNegotiating] = useState(false);
  const [result, setResult] = useState<NegotiationResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [showPassportView, setShowPassportView] = useState(false);

  useEffect(() => {
    if (target && target.product) {
      setQty(Math.max(1, target.initialQuantity || 1));
      setDiscountSlider(10);
      setResult(null);
      setShowPassportView(false);
      setDeliveryCity(target.product.city || 'Addis Ababa');
    }
  }, [target]);

  // Audio tone synthesis for realistic merchant voice chime
  const playMerchantTone = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
      setIsPlayingAudio(true);
      setTimeout(() => setIsPlayingAudio(false), 2400);
    } catch {
      // Audio not supported, silently ignore
    }
  }, []);

  if (!open || !product) return null;

  const basePriceEtb = Number(product.price_etb) || 1000;
  const proposedUnitPriceEtb = Math.max(10, Math.round(basePriceEtb * (1 - discountSlider / 100)));
  const proposedTotalEtb = proposedUnitPriceEtb * qty;

  const handleStartNegotiation = async () => {
    setNegotiating(true);
    try {
      const res = await fetch('/api/smart-bargain/negotiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          proposedPriceEtb: proposedUnitPriceEtb,
          quantity: qty,
          buyerProfile,
          deliveryCity,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as NegotiationResult;
        setResult(data);
        playMerchantTone();
        if (onNotify) {
          onNotify(
            data.status === 'accepted'
              ? 'Deal Accepted! Locked by Merchant.'
              : data.status === 'wholesale_unlocked'
              ? 'Wholesale Tier Unlocked!'
              : 'Counter-Offer Ready!'
          );
        }
      } else {
        if (onNotify) onNotify('Bargain analysis encountered an issue.');
      }
    } catch {
      if (onNotify) onNotify('Connection error during negotiation.');
    } finally {
      setNegotiating(false);
    }
  };

  const copyText = (txt: string, key: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedKey(key);
    if (onNotify) onNotify('Copied to clipboard.');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const displayTitle = isAm && product.title_am ? product.title_am : product.title;
  const imgUrl = getSafeImageUrl(product.image_url);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-[#08120D] text-[#FAF8F3] border border-[#1E3A2B] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-[#1A3326] flex items-center justify-between bg-gradient-to-r from-[#0D2418] to-[#08120D] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#C59B38]/20 border border-[#C59B38]/40 flex items-center justify-center text-[#E2BC5B]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <span>{isAm ? 'ስማርት ድርድር እና የጥራት ማረጋገጫ' : 'Smart Bargain & Escrow Deal Matrix'}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#00F0A8]/20 text-[#00F0A8] border border-[#00F0A8]/30">
                  AI Protocol
                </span>
              </h3>
              <p className="text-xs text-[#8FA89B]">
                {isAm
                  ? 'የተረጋገጠ የኢትዮጵያ ንግድ ስነ-ምግባር እና ፈጣን ስምምነት'
                  : 'Authentic Ethiopian merchant bargaining etiquette & escrow protection'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg text-[#8FA89B] hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs flex-1">
          {/* Product Mini Banner */}
          <div className="flex items-center gap-3 p-3 bg-[#0C1B13] border border-[#182C22] rounded-xl">
            <img
              src={imgUrl}
              alt={product.title}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-lg object-cover bg-black shrink-0 border border-white/10"
            />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-[#C59B38] uppercase">
                  {product.sku || `FE-${product.id}`}
                </span>
                <span className="text-[10px] font-mono text-[#8FA89B]">
                  {product.city || 'Addis Ababa'}
                </span>
              </div>
              <h4 className="text-sm font-bold text-white truncate">{displayTitle}</h4>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[#8FA89B]">Listed Price:</span>
                <span className="font-mono font-bold text-white">
                  {formatMoney(basePriceEtb, currency, rates)} ({basePriceEtb.toLocaleString()} ETB)
                </span>
                {Boolean(product.wholesale_price_etb) && (
                  <span className="text-[10px] font-mono text-[#00F0A8] bg-[#00F0A8]/10 px-1.5 py-0.2 rounded">
                    Wholesale Available
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Negotiation Step (Before or After Result) */}
          {!result ? (
            <div className="space-y-4">
              {/* Step 1: Offer Slider */}
              <div className="p-4 bg-[#0A1610] border border-[#1A3326] rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-white flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-[#C59B38]" />
                    <span>{isAm ? 'የሚፈልጉት የቅናሽ መጠን' : 'Your Proposed Discount Target'}</span>
                  </label>
                  <span className="font-mono font-bold text-base text-[#00F0A8]">
                    -{discountSlider}% ({formatMoney(proposedUnitPriceEtb, currency, rates)})
                  </span>
                </div>

                <input
                  type="range"
                  min="0"
                  max="30"
                  step="1"
                  value={discountSlider}
                  onChange={(e) => setDiscountSlider(Number(e.target.value))}
                  className="w-full accent-[#C59B38] cursor-pointer"
                />

                <div className="flex justify-between text-[10px] font-mono text-[#5A7567]">
                  <span>0% (Retail)</span>
                  <span>10% (Fair Offer)</span>
                  <span>20% (Substantial)</span>
                  <span>30% (Wholesale Limit)</span>
                </div>
              </div>

              {/* Step 2: Quantity & Buyer Profile */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-[#0A1610] border border-[#1A3326] rounded-xl space-y-2">
                  <label className="font-semibold text-white block">
                    {isAm ? 'የትዕዛዝ ብዛት' : 'Quantity / Volume'}
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded bg-[#12241A] border border-[#1E3A2B] text-white hover:bg-[#1A3828] font-bold text-sm"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={qty}
                      onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                      className="w-16 py-1.5 text-center bg-[#060D0A] border border-[#1A3326] rounded text-white font-mono font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setQty((q) => q + 1)}
                      className="w-8 h-8 rounded bg-[#12241A] border border-[#1E3A2B] text-white hover:bg-[#1A3828] font-bold text-sm"
                    >
                      +
                    </button>
                    <span className="text-[11px] font-mono text-[#8FA89B]">units</span>
                  </div>
                  {qty >= 5 && (
                    <div className="text-[10px] font-mono text-[#00F0A8]">
                      ✓ High volume unlocks priority merchant wholesale margin.
                    </div>
                  )}
                </div>

                <div className="p-3.5 bg-[#0A1610] border border-[#1A3326] rounded-xl space-y-2">
                  <label className="font-semibold text-white block">
                    {isAm ? 'የደንበኛ አቀራረብ' : 'Buyer Negotiation Profile'}
                  </label>
                  <select
                    value={buyerProfile}
                    onChange={(e) => setBuyerProfile(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 bg-[#060D0A] border border-[#1A3326] rounded text-xs text-white focus:outline-hidden focus:border-[#C59B38]"
                  >
                    <option value="cash_ready">
                      {isAm ? 'ጥሬ ገንዘብ በእጄ አለ (ፈጣን ቴሌብር)' : 'Courteous Cash Ready (Instant Telebirr)'}
                    </option>
                    <option value="bulk_order">
                      {isAm ? 'የጅምላ ትዕዛዝ (ተደጋጋሚ ግብይት)' : 'Commercial Bulk Order'}
                    </option>
                    <option value="loyal_client">
                      {isAm ? 'ታማኝ ደንበኛ (የቀድሞ ገዢ)' : 'Returning Loyal Client'}
                    </option>
                    <option value="cooperative">
                      {isAm ? 'የህብረት ስራ ማህበር / የገጠር ልማት' : 'Regional Cooperative / Union'}
                    </option>
                  </select>
                </div>
              </div>

              {/* Step 3: Destination Hub */}
              <div className="p-3.5 bg-[#0A1610] border border-[#1A3326] rounded-xl space-y-1.5">
                <label className="font-semibold text-white flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C59B38]" />
                  <span>{isAm ? 'የማድረሻ ከተማ / ኮሪደር' : 'Delivery Destination / Fulfillment Hub'}</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {['Addis Ababa', 'Arba Minch', 'Hawassa', 'Mojo Dry Port'].map((city) => (
                    <button
                      key={city}
                      type="button"
                      onClick={() => setDeliveryCity(city)}
                      className={`py-1.5 px-2 text-xs rounded-lg border text-center transition-colors font-medium ${
                        deliveryCity === city
                          ? 'bg-[#C59B38] text-[#060D0A] border-[#C59B38] font-bold'
                          : 'bg-[#0E1A14] text-[#A8BDB2] border-[#1A3326] hover:bg-[#15251D]'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>

              {/* Action Trigger */}
              <button
                type="button"
                onClick={handleStartNegotiation}
                disabled={negotiating}
                className="w-full py-3.5 px-4 rounded-xl text-sm font-bold bg-[#C59B38] text-[#060D0A] hover:bg-[#D4AA46] transition-all flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                {negotiating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isAm ? 'የነጋዴውን ስምምነት በማስላት ላይ...' : 'Consulting Merchant Trade Desk...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {isAm
                        ? `በ ${proposedUnitPriceEtb.toLocaleString()} ብር ድርድሩን አስጀምር`
                        : `Submit Proposal (${formatMoney(proposedUnitPriceEtb, currency, rates)}/unit)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            /* Result View: Agreed Terms, Voice Note, Passport, and WhatsApp Close */
            <div className="space-y-4 animate-in fade-in duration-300">
              {/* Outcome Badge & Locked Price */}
              <div
                className={`p-4 rounded-xl border space-y-2 ${
                  result.status === 'accepted'
                    ? 'bg-[#0A2016] border-[#00F0A8]'
                    : result.status === 'wholesale_unlocked'
                    ? 'bg-[#091E28] border-[#38BDF8]'
                    : 'bg-[#1C180A] border-[#C59B38]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-[#E2BC5B]">
                    {result.status === 'accepted'
                      ? '✓ DEAL ACCEPTED BY MERCHANT'
                      : result.status === 'wholesale_unlocked'
                      ? '★ WHOLESALE TIER UNLOCKED'
                      : '🤝 COUNTER-OFFER APPROVED'}
                  </span>
                  <span className="text-[11px] font-mono text-white bg-black/40 px-2 py-0.5 rounded border border-white/10">
                    Token: {result.dealToken}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[11px] text-[#8FA89B] block">Final Unit Price:</span>
                    <span className="text-xl sm:text-2xl font-bold font-mono text-white">
                      {formatMoney(result.negotiation.finalUnitPriceEtb, currency, rates)}
                    </span>
                    <span className="text-[11px] text-[#8FA89B] block">
                      ({result.negotiation.finalUnitPriceEtb.toLocaleString()} ETB)
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-[11px] text-[#8FA89B] block">Total Savings Locked:</span>
                    <span className="text-xl sm:text-2xl font-bold font-mono text-[#00F0A8]">
                      {result.negotiation.totalSavingsEtb > 0
                        ? `-${result.negotiation.totalSavingsEtb.toLocaleString()} ETB`
                        : 'Wholesale Standard'}
                    </span>
                    <span className="text-[11px] font-mono text-[#00F0A8] block">
                      {result.negotiation.discountPct}% off retail
                    </span>
                  </div>
                </div>
              </div>

              {/* Merchant Persona Voice Note Simulator */}
              <div className="p-3.5 bg-[#0C1B14] border border-[#1A3326] rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#00F0A8] flex items-center gap-1.5 font-bold">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{isAm ? 'የነጋዴው የድምፅ መልእክት' : 'Merchant Desk Voice Response'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={playMerchantTone}
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C59B38] hover:text-white"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{isPlayingAudio ? 'Playing...' : 'Play Voice Cue'}</span>
                  </button>
                </div>
                <p className="text-white text-xs italic leading-relaxed">
                  &ldquo;{isAm ? result.negotiation.responseAm : result.negotiation.responseEn}&rdquo;
                </p>
                <div className="flex items-center gap-1 pt-1">
                  {Array.from({ length: 28 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-3 w-1 rounded-full transition-all ${
                        isPlayingAudio && i % 3 === 0
                          ? 'bg-[#00F0A8] h-4'
                          : 'bg-[#1E3A2B]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Terroir & Quality Passport Accordion */}
              <div className="border border-[#1A3326] rounded-xl overflow-hidden bg-[#0A1610]">
                <button
                  type="button"
                  onClick={() => setShowPassportView((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#0E1E16] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-[#C59B38]" />
                    <span className="font-bold text-white">
                      {isAm ? 'የጥራት እና የትውልድ ፓስፖርት' : 'Terroir & Authenticity Digital Passport'}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#C59B38]">
                    {showPassportView ? 'Hide' : 'Inspect Certificate'}
                  </span>
                </button>

                {showPassportView && (
                  <div className="p-4 pt-0 border-t border-[#182C22] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[#D8E5DF] bg-[#070F0B]">
                    {Object.entries(result.terroirPassport).map(([k, v]) => (
                      <div key={k} className="p-2 bg-[#0C1B14] rounded border border-[#162E21]">
                        <span className="text-[10px] font-mono text-[#8FA89B] uppercase block">
                          {k.replace(/([A-Z])/g, ' $1')}
                        </span>
                        <span className="font-medium text-white">{v}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Escrow Payment Safeguard Card */}
              <div className="p-3.5 bg-[#0A1610] border border-[#1A3326] rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#C59B38] font-mono">
                  <span className="flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="w-4 h-4 text-[#00F0A8]" />
                    <span>FINDIT Escrow Settlement Guarantee</span>
                  </span>
                  <span>0% Risk</span>
                </div>
                <p className="text-[#8FA89B] leading-relaxed">
                  Payment is safely held until you physically inspect your goods upon delivery in {result.negotiation.deliveryCity}.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
                  <div className="p-2 bg-[#060D0A] rounded border border-[#182C22] flex items-center justify-between">
                    <div>
                      <span className="text-[#8FA89B] block text-[10px]">Telebirr Merchant:</span>
                      <span className="text-white font-bold">{TELEBIRR_PAYMENT_PHONE}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(TELEBIRR_PAYMENT_PHONE, 'telebirr')}
                      className="text-[#C59B38] hover:text-white"
                    >
                      {copiedKey === 'telebirr' ? <Check className="w-3.5 h-3.5 text-[#00F0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="p-2 bg-[#060D0A] rounded border border-[#182C22] flex items-center justify-between">
                    <div className="truncate">
                      <span className="text-[#8FA89B] block text-[10px]">CBE Account:</span>
                      <span className="text-white font-bold truncate">1000194852001</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText('1000194852001', 'cbe')}
                      className="text-[#C59B38] hover:text-white"
                    >
                      {copiedKey === 'cbe' ? <Check className="w-3.5 h-3.5 text-[#00F0A8]" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Direct Deal Closing Actions */}
              <div className="space-y-2 pt-1">
                <a
                  href={result.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-xl text-xs font-bold bg-[#25D366] text-black hover:bg-[#20BA5A] transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>
                    {isAm
                      ? 'ስምምነቱን በዋትስአፕ ይዝጉ (WhatsApp Close)'
                      : `Lock Negotiated Deal on WhatsApp (${result.negotiation.finalUnitPriceEtb.toLocaleString()} ETB)`}
                  </span>
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://t.me/${ADMIN_TELEGRAM}?text=${encodeURIComponent(
                      `Selam FINDIT Deal Desk! I completed the Smart Bargain negotiation for "${product.title}" (Token: ${result.dealToken}). Negotiated Price: ${result.negotiation.finalUnitPriceEtb} ETB.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-lg text-xs font-semibold bg-[#229ED9] text-white hover:bg-[#1E8CC0] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Telegram Desk</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      if (onAddToCart) onAddToCart(product, qty);
                      if (onNotify) onNotify(`Added ${qty} items to cart at negotiated price!`);
                      onClose();
                    }}
                    className="py-2.5 px-3 rounded-lg text-xs font-semibold bg-[#12241A] text-white hover:bg-[#1B3625] border border-[#1E3A2B] flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#C59B38]" />
                    <span>Add to Cart</span>
                  </button>
                </div>

                <div className="flex justify-between items-center pt-2 text-[11px] text-[#8FA89B]">
                  <button
                    type="button"
                    onClick={() => setResult(null)}
                    className="hover:text-white underline"
                  >
                    ← Re-negotiate / Change parameters
                  </button>
                  <a
                    href={`tel:${ADMIN_PHONE_LOCAL}`}
                    className="flex items-center gap-1 text-[#C59B38] hover:text-white"
                  >
                    <Phone className="w-3 h-3" />
                    <span>Call Hotline: {ADMIN_PHONE_LOCAL}</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
