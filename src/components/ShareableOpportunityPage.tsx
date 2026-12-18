import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Send,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import { syncFirstMoneyInquiryToFirestore } from '../services/firestoreFirstMoney';
import type { CurrencyCode, LanguageCode } from '../types/marketplace';

interface OpportunityDetail {
  opp_slug: string;
  opp_uid: string;
  partner_uid: string;
  referral_code: string;
  title_en: string;
  title_am: string;
  description_en: string;
  description_am: string;
  category_name: string;
  supplier_name: string;
  supplier_city: string;
  supplier_verified: number;
  price_etb: number;
  delivery_estimate_etb: number;
  availability_status: string;
  commercial_terms: string;
  potential_commission_etb: number;
  status: string;
  visits_count: number;
  inquiries_count: number;
}

interface ShareableOpportunityPageProps {
  slug: string;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onBackToMarketplace: () => void;
  onOpenFirstMoneyPortal: () => void;
  onNotify?: (msg: string) => void;
}

export function ShareableOpportunityPage({
  slug,
  language,
  currency,
  rates,
  onBackToMarketplace,
  onOpenFirstMoneyPortal,
  onNotify,
}: ShareableOpportunityPageProps) {
  const isAm = language === 'am';
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [opp, setOpp] = useState<OpportunityDetail | null>(null);

  const [buyerName, setBuyerName] = useState('');
  const [buyerLocation, setBuyerLocation] = useState('Addis Ababa');
  const [quantity, setQuantity] = useState('1');
  const [budgetEtb, setBudgetEtb] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [consentGranted, setConsentGranted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const refFromUrl =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('ref') || '' : '';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    fetch(`/api/first-money/opportunities/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (!r.ok || !d?.ok || !d.opportunity) {
          setErrorMsg(d?.error || 'This opportunity page is pending verification or unavailable.');
          setOpp(null);
        } else {
          setOpp(d.opportunity);
          if (d.opportunity.price_etb > 0) {
            setBudgetEtb(String(d.opportunity.price_etb));
          }
        }
      })
      .catch(() => {
        if (active) setErrorMsg('Unable to reach server. Please check your connection.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/opportunity/${encodeURIComponent(slug)}${opp?.referral_code || refFromUrl ? `?ref=${encodeURIComponent(refFromUrl || opp?.referral_code || '')}` : ''}`
      : `/opportunity/${slug}`;

  const shareText = opp
    ? `${isAm && opp.title_am ? opp.title_am : opp.title_en} — ${formatMoney(opp.price_etb, currency, rates)} · ${opp.supplier_city} · FINDIT ETHIO: ${publicUrl}`
    : publicUrl;

  function handleCopyLink() {
    navigator.clipboard
      ?.writeText(publicUrl)
      .then(() => {
        setCopiedLink(true);
        onNotify?.(isAm ? 'ሊንኩ ተቀድቷል።' : 'Opportunity link copied.');
        setTimeout(() => setCopiedLink(false), 2000);
      })
      .catch(() => {});
  }

  async function handleSubmitInquiry(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!consentGranted) {
      setSubmitError(
        isAm
          ? 'ከመላክዎ በፊት የግንኙነት ፈቃድ መስጠት አለብዎት።'
          : 'Please confirm consent so our supplier team may send your quotation.'
      );
      return;
    }
    if (buyerName.trim().length < 2 || contactInfo.trim().length < 4) {
      setSubmitError(isAm ? 'ሙሉ ስም እና ስልክ/ኢሜይል ያስገቡ።' : 'Enter your name and phone or email.');
      return;
    }

    setSubmitting(true);
    try {
      const qtyNum = Math.max(1, Math.floor(Number(quantity) || 1));
      const budgetNum = Math.max(0, Number(budgetEtb) || (opp ? opp.price_etb * qtyNum : 0));
      const effectiveRef = refFromUrl || opp?.referral_code || '';

      const res = await fetch(`/api/first-money/opportunities/${encodeURIComponent(slug)}/inquire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName: buyerName.trim(),
          buyerLocation: buyerLocation.trim() || 'Addis Ababa',
          quantity: qtyNum,
          budgetEtb: budgetNum,
          notes: notes.trim(),
          contactInfo: contactInfo.trim(),
          referralCode: effectiveRef,
          consentGranted: true,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setSubmitError(data?.error || 'Failed to submit inquiry.');
        return;
      }

      await syncFirstMoneyInquiryToFirestore({
        inquiry_uid: data.inquiryUid,
        opp_slug: slug,
        buyer_name: buyerName.trim(),
        buyer_location: buyerLocation.trim() || 'Addis Ababa',
        quantity: qtyNum,
        budget_etb: budgetNum,
        notes: notes.trim(),
        contact_info: contactInfo.trim(),
        referral_code: effectiveRef,
        consent_granted: true,
      });

      setSubmitSuccess(data.message || `Inquiry ${data.inquiryUid} received.`);
      setBuyerName('');
      setContactInfo('');
      setNotes('');
      setConsentGranted(false);
    } catch {
      setSubmitError('Network error submitting inquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] text-[#0F291E] dark:text-[#FAF8F3] hover:border-[#C59B38] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenFirstMoneyPortal}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#0F291E] text-[#E2BC5B] hover:bg-[#173D2D] cursor-pointer"
          >
            <span>{isAm ? 'NEXT CUSTOMER HUNTER ክፈት' : 'Open Next Customer Hunter'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {(refFromUrl || opp?.referral_code) && (
          <p className="text-xs font-mono text-[#6B736E] dark:text-[#98A69D]">
            REF {refFromUrl || opp?.referral_code}
          </p>
        )}
      </div>

      {loading && (
        <div className="rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-8 text-sm text-[#6B736E] dark:text-[#98A69D]">
          {isAm ? 'የንግድ ዕድሉን በመጫን ላይ...' : 'Loading verified commercial opportunity...'}
        </div>
      )}

      {!loading && errorMsg && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3">
          <h1 className="text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'ገጹ ዝግጁ አይደለም' : 'Opportunity Page Pending Verification'}
          </h1>
          <p className="text-sm text-[#4D5550] dark:text-[#C8D4CD]">{errorMsg}</p>
          <button
            type="button"
            onClick={onOpenFirstMoneyPortal}
            className="px-4 py-2 text-xs font-bold rounded-lg bg-[#0F291E] text-[#FAF8F3] cursor-pointer"
          >
            {isAm ? 'ወደ FIRST MONEY ENGINE ይሂዱ' : 'Go to First Money Engine'}
          </button>
        </div>
      )}

      {!loading && opp && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Product, Supplier, Terms & Share */}
          <div className="lg:col-span-7 space-y-5 rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 shadow-sm">
            <div className="space-y-2 border-b border-[#E8E2D5] dark:border-[#223028] pb-4">
              <p className="text-xs font-mono uppercase tracking-wider text-[#8B6816] dark:text-[#E2BC5B]">
                {opp.category_name} · {opp.availability_status} · {opp.opp_uid}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F291E] dark:text-[#FAF8F3] leading-tight">
                {isAm && opp.title_am ? opp.title_am : opp.title_en}
              </h1>
              {opp.title_am && opp.title_en !== opp.title_am && (
                <p className="text-sm text-[#5A635D] dark:text-[#98A69D]">
                  {isAm ? opp.title_en : opp.title_am}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                  {isAm ? 'የተጠቀሰ ዋጋ' : `Unit / Lot Price (${currency})`}
                </p>
                <p className="text-2xl font-mono font-extrabold tabular-nums text-[#0F291E] dark:text-[#FAF8F3]">
                  {opp.price_etb > 0
                    ? formatMoney(opp.price_etb, currency, rates)
                    : isAm
                      ? 'በጥያቄ (RFQ)'
                      : 'Request Quote'}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                  {isAm ? 'ግምታዊ ማድረሻ' : 'Est. Local Delivery'}
                </p>
                <p className="text-lg font-mono font-bold tabular-nums text-[#161A18] dark:text-[#E4DED2]">
                  {opp.delivery_estimate_etb > 0
                    ? formatMoney(opp.delivery_estimate_etb, currency, rates)
                    : isAm
                      ? 'በከተማው መሰረት'
                      : 'Confirmed on quote'}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                  {isAm ? 'ጉብኝቶች / ጥያቄዎች' : 'Visits · Inquiries'}
                </p>
                <p className="text-lg font-mono font-bold tabular-nums text-[#161A18] dark:text-[#E4DED2]">
                  {opp.visits_count} · {opp.inquiries_count}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF8F3] dark:bg-[#0D1411] border border-[#E3DDD0] dark:border-[#223028] p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-sm text-[#0F291E] dark:text-[#FAF8F3]">
                  {Boolean(opp.supplier_verified) && (
                    <BadgeCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span>{opp.supplier_name}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs text-[#5A635D] dark:text-[#98A69D]">
                  <MapPin className="w-3.5 h-3.5 text-[#9E7823]" />
                  <span>{opp.supplier_city}</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#4D5550] dark:text-[#C8D4CD]">
                {isAm && opp.description_am ? opp.description_am : opp.description_en}
              </p>
              {opp.commercial_terms && (
                <p className="text-xs font-medium text-[#0F291E] dark:text-[#E2BC5B] pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 inline mr-1.5" />
                  {opp.commercial_terms}
                </p>
              )}
            </div>

            {/* One-Click Share Strip */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B736E] dark:text-[#98A69D]">
                <Share2 className="w-3.5 h-3.5 inline mr-1.5" />
                {isAm ? 'ይህን ገጽ አጋራ (Share Link)' : 'One-Click Share With Real Buyers'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(publicUrl)}&text=${encodeURIComponent(shareText)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-500 text-white"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Telegram</span>
                </a>
                <a
                  href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-700 hover:bg-blue-600 text-white"
                >
                  <span>Facebook</span>
                </a>
              </div>
            </div>
          </div>

          {/* Right: Consent-Gated Buyer Inquiry / Quote Form */}
          <div className="lg:col-span-5 rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#131B17] p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm ? 'ቀጥታ ዋጋ ይጠይቁ / ይዘዙ' : 'Request Supplier Quote & Order'}
              </h2>
              <p className="text-xs text-[#6B736E] dark:text-[#98A69D]">
                {isAm
                  ? 'ጥያቄዎ በቀጥታ ለተረጋገጠው አቅራቢ ይደርሳል። Telebirr / Chapa / COD አማራጮች አሉ።'
                  : 'Direct inquiry routed to the verified supplier. Supports Telebirr, Chapa, Bank Escrow & COD.'}
              </p>
            </div>

            {submitSuccess && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                {submitSuccess}
              </div>
            )}
            {submitError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs font-medium text-red-700 dark:text-red-300">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmitInquiry} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-name">
                  {isAm ? 'ስም / የድርጅት ስም *' : 'Your Name or Company *'}
                </label>
                <input
                  id="fm-buyer-name"
                  type="text"
                  required
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder={isAm ? 'ምሳሌ፡ አበበ ንግድ ድርጅት' : 'e.g. Selam Retail Trading'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-qty">
                    {isAm ? 'ብዛት' : 'Quantity'}
                  </label>
                  <input
                    id="fm-buyer-qty"
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-city">
                    {isAm ? 'የማድረሻ ከተማ' : 'Delivery City'}
                  </label>
                  <input
                    id="fm-buyer-city"
                    type="text"
                    value={buyerLocation}
                    onChange={(e) => setBuyerLocation(e.target.value)}
                    placeholder="Addis Ababa / Hawassa / Arba Minch"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-contact">
                  {isAm ? 'ስልክ (WhatsApp/Telegram) ወይም ኢሜይል *' : 'Phone (WhatsApp/Telegram) or Email *'}
                </label>
                <input
                  id="fm-buyer-contact"
                  type="text"
                  required
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="+251 9... or name@company.com"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-budget">
                  {isAm ? 'ጠቅላላ በጀት (ETB)' : 'Target Total Budget (ETB)'}
                </label>
                <input
                  id="fm-buyer-budget"
                  type="number"
                  min={0}
                  value={budgetEtb}
                  onChange={(e) => setBudgetEtb(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" htmlFor="fm-buyer-notes">
                  {isAm ? 'ተጨማሪ ማብራሪያ (አማራጭ)' : 'Delivery / Specification Notes (Optional)'}
                </label>
                <textarea
                  id="fm-buyer-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={isAm ? 'የማድረሻ ጊዜ ወይም COD ጥያቄ' : 'Delivery window, COD or invoice needs'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DDD5C4] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0B110E]"
                />
              </div>

              <label className="flex items-start gap-2 text-xs text-[#4D5550] dark:text-[#C8D4CD] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                  className="mt-0.5 rounded border-[#DDD5C4]"
                />
                <span>
                  {isAm
                    ? 'FINDIT እና የተረጋገጠው አቅራቢ በዚህ ጥያቄ ላይ የዋጋ ዝርዝር እንዲልኩልኝ ፈቃድ እሰጣለሁ።'
                    : 'I consent for FINDIT and the verified supplier to contact me regarding this quotation.'}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0F291E] hover:bg-[#173D2D] disabled:opacity-60 text-[#FAF8F3] text-xs font-extrabold uppercase tracking-wide cursor-pointer"
              >
                {submitting
                  ? isAm
                    ? 'በመላክ ላይ...'
                    : 'Sending Request...'
                  : isAm
                    ? 'ነጻ የዋጋ ጥያቄ ላክ'
                    : 'Request Verified Quote (Free)'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
