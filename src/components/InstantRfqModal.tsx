import { CheckCircle2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface InstantRfqModalProps {
  open: boolean;
  product: Product | null;
  initialQuantity?: number;
  initialUnitPriceEtb?: number;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  onClose: () => void;
  onOpenSelamAi: (prompt: string) => void;
  onNotify: (msg: string) => void;
}

export function InstantRfqModal({
  open,
  product,
  initialQuantity,
  initialUnitPriceEtb,
  language,
  currency,
  rates,
  user,
  authToken,
  onClose,
  onOpenSelamAi,
  onNotify,
}: InstantRfqModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [quantity, setQuantity] = useState(12);
  const [targetUnitPriceEtb, setTargetUnitPriceEtb] = useState(0);
  const [destinationCountry, setDestinationCountry] = useState('United Arab Emirates (Dubai)');
  const [notes, setNotes] = useState('Feresegna Escrow terms: release deposit upon lab grading & Bill of Lading verification.');
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !product) return;
    setSubmittedRef(null);
    setError('');
    setQuantity(Math.max(product.moq || 12, initialQuantity || 12));
    setTargetUnitPriceEtb(
      Math.round(
        initialUnitPriceEtb ||
          product.wholesale_price_etb ||
          product.price_etb * 0.85
      )
    );
    if (user) {
      setCompanyName((prev) => prev || user.name);
      setContactPhone((prev) => prev || user.phone || '');
      setContactEmail((prev) => prev || user.email || '');
    }
  }, [open, product, initialQuantity, initialUnitPriceEtb, user]);

  if (!open || !product) return null;

  const isAm = language === 'am';
  const totalEtb = Math.max(1, quantity) * Math.max(1, targetUnitPriceEtb);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (!companyName.trim() || !contactPhone.trim()) {
      setError(
        isAm
          ? 'እባክዎ የድርጅት/ገዢ ስም እና ስልክ/WhatsApp ቁጥር ያስገቡ።'
          : 'Please enter your company/buyer name and phone or WhatsApp number.'
      );
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/rfqs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          productId: product.id > 0 ? product.id : 101,
          companyName: companyName.trim(),
          contactPhone: contactPhone.trim(),
          contactEmail: contactEmail.trim(),
          quantity,
          targetPriceEtb: targetUnitPriceEtb,
          destinationCountry,
          notes: `[SKU ${product.sku}] ${notes.trim()}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to submit RFQ.');
        return;
      }
      const refId = `RFQ-${data.rfq?.id || Date.now().toString().slice(-4)}`;
      setSubmittedRef(refId);
      onNotify(`Binding Wholesale RFQ (${refId}) submitted under Feresegna Escrow.`);
    } catch {
      setError('Network error submitting RFQ. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Instant Wholesale RFQ"
        className="w-full max-w-lg bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 bg-[#0F291E] text-[#FAF8F3] flex items-center justify-between gap-3 border-b border-[#214534]">
          <div className="min-w-0">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#E2BC5B]">
              {isAm ? 'ፈጣን የጅምላ ዋጋ ጥያቄ (Instant RFQ)' : 'Instant B2B Wholesale RFQ'}
            </p>
            <h2 className="font-display text-base font-bold truncate">
              {isAm && product.title_am ? product.title_am : product.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Instant RFQ"
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {submittedRef ? (
            <div className="p-5 rounded-2xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] space-y-3 text-center">
              <div className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm ? 'RFQ በተሳካ ሁኔታ ተልኳል' : `Binding RFQ Submitted (${submittedRef})`}
              </h3>
              <p className="text-xs text-[#4D5550] dark:text-[#C7D2CC] leading-relaxed">
                {isAm
                  ? `ለ ${quantity} ፍሬዎች (${formatMoney(totalEtb, currency, rates)}) የተረጋገጠ RFQ ወደ ${product.seller_name} ተልኳል።`
                  : `Your request for ${quantity} units (${formatMoney(totalEtb, currency, rates)}) has been logged for ${product.seller_name} under Feresegna Escrow terms.`}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl"
              >
                {isAm ? 'ዝጋ' : 'Done'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between gap-3">
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-[#0F291E] dark:text-[#E2BC5B] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Feresegna Escrow Protected</span>
                  </p>
                  <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                    Seller: {product.seller_name} · {product.city}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                    {formatMoney(totalEtb, currency, rates)}
                  </p>
                  <p className="text-[11px] text-[#5A635D] dark:text-[#A9B4AD]">
                    {formatMoney(targetUnitPriceEtb, currency, rates)} / unit
                  </p>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Company or Buyer Name *
                  </label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="e.g. Rift Valley Hospitality / Nile Imports LLC"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+251 / +971 / +49..."
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Business Email
                  </label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="procurement@company.com"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Volume Quantity (Units)
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl font-mono tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Destination Port / City
                  </label>
                  <select
                    value={destinationCountry}
                    onChange={(e) => setDestinationCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none"
                  >
                    <option>Addis Ababa, Ethiopia</option>
                    <option>United Arab Emirates (Dubai)</option>
                    <option>Germany (Frankfurt)</option>
                    <option>United States (New York)</option>
                    <option>Djibouti / East Africa</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-[#4D5550] dark:text-[#A9B4AD] mb-1">
                    Escrow &amp; Packaging Terms
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2 bg-white dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-2.5 px-4 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-semibold rounded-xl text-xs hover:opacity-95 disabled:opacity-50 transition-opacity"
                >
                  {submitting ? 'Submitting RFQ...' : 'Submit Binding RFQ'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSelamAi(
                      `Draft a verified Wholesale RFQ with Feresegna Escrow terms for ${quantity} units of ${product.title}`
                    );
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#E2BC5B] font-semibold rounded-xl text-xs hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Customize in Selam AI</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
