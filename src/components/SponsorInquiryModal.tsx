import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Globe,
  Megaphone,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { CurrencyCode, LanguageCode } from '../types/marketplace';

interface MediaKitPackage {
  slug: string;
  name: string;
  tier_order: number;
  price_etb: number;
  price_usd: number;
  duration_days: number;
  inventory_slots: number;
  slots_used: number;
  placement_scope: string;
  features: string[];
  active: number;
}

interface MediaKitResponse {
  generatedAt: string;
  verifiedAudienceSnapshot: {
    uniqueVisitorsDaily: number;
    uniqueVisitorsWeekly: number;
    uniqueVisitorsMonthly: number;
    pageViewsMonthly: number;
    activeListings: number;
    topCities: Array<{ city: string; visitors: number }>;
    topSearchedKeywords: Array<{ query: string; searches: number }>;
    note: string;
  };
  packages: MediaKitPackage[];
}

interface SponsorInquiryModalProps {
  open: boolean;
  inline?: boolean;
  onClose: () => void;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onNotify: (msg: string) => void;
}

export function SponsorInquiryModal({
  open,
  inline = false,
  onClose,
  language,
  currency,
  rates,
  onNotify,
}: SponsorInquiryModalProps) {
  const isAm = language === 'am';
  const [mediaKit, setMediaKit] = useState<MediaKitResponse | null>(null);
  const [loadingKit, setLoadingKit] = useState(false);

  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [packageSlug, setPackageSlug] = useState('growth');
  const [country, setCountry] = useState('Ethiopia');
  const [budgetNote, setBudgetNote] = useState('');
  const [campaignGoal, setCampaignGoal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open && !inline) return;
    let active = true;
    setLoadingKit(true);
    fetch('/api/sponsors/media-kit')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { mediaKit?: MediaKitResponse } | null) => {
        if (!active || !d?.mediaKit) return;
        setMediaKit(d.mediaKit);
        const firstActive = d.mediaKit.packages.find((p) => p.active);
        if (firstActive && !packageSlug) {
          setPackageSlug(firstActive.slug);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingKit(false);
      });
    return () => {
      active = false;
    };
  }, [open, inline]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    if (companyName.trim().length < 2 || contactName.trim().length < 2) {
      setErrorMsg(isAm ? 'እባክዎ የድርጅት እና የተወካይ ስም ያስገቡ።' : 'Please enter your company and contact name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setErrorMsg(isAm ? 'እባክዎ ትክክለኛ የስራ ኢሜይል ያስገቡ።' : 'Please enter a valid business email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/sponsors/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          phone: phone.trim(),
          website: website.trim(),
          packageSlug,
          country: country.trim() || 'Ethiopia',
          budgetNote: budgetNote.trim(),
          campaignGoal: campaignGoal.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not submit inquiry.');
        return;
      }
      setSubmittedId(Number(data.inquiryId || 1));
      onNotify(
        isAm
          ? 'የስፖንሰርሺፕ ጥያቄዎ በተሳካ ሁኔታ ተመዝግቧል!'
          : 'Sponsorship inquiry recorded! Our partnerships desk will send your tailored proposal.'
      );
    } catch {
      setErrorMsg('Network error submitting sponsorship inquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open && !inline) return null;

  const snap = mediaKit?.verifiedAudienceSnapshot;
  const activePackages = (mediaKit?.packages || []).filter((p) => p.active);

  const body = (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-6 sm:p-8 border border-[#C59B38]/30 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-[#E2BC5B] uppercase tracking-wider">
              <Megaphone className="w-4 h-4" />
              <span>{isAm ? 'የማስታወቂያ እና ስፖንሰርሺፕ ፓርትነርሺፕ' : 'FINDIT ETHIO · Official Media Kit & Sponsorships'}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {isAm
                ? 'ንግድዎን ለኢትዮጵያ እና ለዓለም አቀፍ ገዢዎች ያስተዋውቁ'
                : 'Advertise & Sponsor Across Ethiopia’s Bilingual Marketplace'}
            </h1>
            <p className="text-xs sm:text-sm text-[#C8D4CD] leading-relaxed">
              {isAm
                ? 'በቀጥታ ከተረጋገጠ የገዢ ትራፊክ ጋር የሚሰሩ የምድብ፣ የዋና ገጽ እና የኤክስፖርት ስፖንሰርሺፕ ጥቅሎች።'
                : 'Reach active retail shoppers, B2B wholesale buyers, EV/automotive shoppers, and Ethiopian diaspora buyers with transparent, telemetry-backed placements.'}
            </p>
          </div>
          {inline ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-[#FAF8F3] border border-white/15"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isAm ? 'ወደ ገበያ ተመለስ' : 'Back to Marketplace'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sponsor modal"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-[#FAF8F3]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Live Telemetry Snapshot — 100% Real Recorded Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#B6C4BC]">Daily Visitors</p>
            <p className="font-mono text-xl font-bold text-[#E2BC5B] tabular-nums mt-0.5">
              {loadingKit ? '—' : (snap?.uniqueVisitorsDaily ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#B6C4BC]">Monthly Visitors</p>
            <p className="font-mono text-xl font-bold text-[#FAF8F3] tabular-nums mt-0.5">
              {loadingKit ? '—' : (snap?.uniqueVisitorsMonthly ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#B6C4BC]">Monthly Page Views</p>
            <p className="font-mono text-xl font-bold text-[#FAF8F3] tabular-nums mt-0.5">
              {loadingKit ? '—' : (snap?.pageViewsMonthly ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-xl p-3">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#B6C4BC]">Verified Listings</p>
            <p className="font-mono text-xl font-bold text-[#5BD9A7] tabular-nums mt-0.5">
              {loadingKit ? '—' : (snap?.activeListings ?? 0).toLocaleString()}
            </p>
          </div>
        </div>
        {snap?.note && (
          <p className="text-[11px] text-[#A4B4AB] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#5BD9A7] shrink-0" />
            <span>{snap.note}</span>
          </p>
        )}
      </div>

      {/* Live Rate Card Packages */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'የስፖንሰርሺፕ ጥቅሎች እና ዋጋ' : 'Sponsorship Tiers & Rate Card'}
          </h2>
          {snap && snap.topCities.length > 0 && (
            <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
              Top Cities: {snap.topCities.map((c) => c.city).join(' · ')}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {activePackages.map((pkg) => {
            const selected = packageSlug === pkg.slug;
            const slotsLeft = Math.max(0, pkg.inventory_slots - pkg.slots_used);
            return (
              <div
                key={pkg.slug}
                onClick={() => setPackageSlug(pkg.slug)}
                className={`cursor-pointer rounded-2xl p-5 border transition-all flex flex-col justify-between ${
                  selected
                    ? 'bg-[#0F291E] text-[#FAF8F3] border-[#C59B38] shadow-md'
                    : 'bg-white dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#C59B38]">
                      {pkg.name}
                    </span>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                        selected
                          ? 'bg-[#C59B38] text-[#0B110E] font-bold'
                          : 'bg-[#F3EFE6] dark:bg-[#1C2822] text-[#4D5550] dark:text-[#A9B4AD]'
                      }`}
                    >
                      {slotsLeft} slots open
                    </span>
                  </div>

                  <div>
                    <p className="font-mono text-2xl font-bold tabular-nums">
                      {formatMoney(pkg.price_etb, currency, rates)}
                    </p>
                    <p className={`text-[11px] font-mono ${selected ? 'text-[#C8D4CD]' : 'text-[#5A635D] dark:text-[#98A69D]'}`}>
                      ~${pkg.price_usd.toLocaleString()} USD · {pkg.duration_days} days
                    </p>
                  </div>

                  <p className={`text-xs font-medium ${selected ? 'text-[#E2BC5B]' : 'text-[#0F291E] dark:text-[#E2BC5B]'}`}>
                    {pkg.placement_scope}
                  </p>

                  <ul className="space-y-1.5 text-xs pt-1">
                    {pkg.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#5BD9A7] shrink-0 mt-0.5" />
                        <span className={selected ? 'text-[#E4DED2]' : 'text-[#4D5550] dark:text-[#B8C4BC]'}>
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setPackageSlug(pkg.slug)}
                  className={`mt-4 w-full py-2 rounded-xl text-xs font-bold transition-colors ${
                    selected
                      ? 'bg-[#C59B38] text-[#0B110E]'
                      : 'bg-[#F3EFE6] dark:bg-[#1C2822] text-[#0F291E] dark:text-[#FAF8F3] hover:bg-[#E7E0D0]'
                  }`}
                >
                  {selected ? 'Selected Package' : 'Select Tier'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Inbound Sponsor Inquiry Form */}
      <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 sm:p-7">
        {submittedId ? (
          <div className="text-center py-6 space-y-3 max-w-lg mx-auto">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <h3 className="font-display text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm ? 'የስፖንሰርሺፕ ጥያቄዎ ደርሷል' : `Sponsorship Inquiry #${submittedId} Received`}
            </h3>
            <p className="text-xs sm:text-sm text-[#5A635D] dark:text-[#A3B1A8]">
              {isAm
                ? 'የንግድ አጋርነት ቡድናችን የጥቅል ፕሮፖዛል እና የቴሌብር/ባንክ ደረሰኝ በቅርቡ ይልክልዎታል።'
                : 'Our Partnerships Desk will verify inventory availability and send a formal proposal & invoice. Paid placement activates only after settlement confirmation.'}
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSubmittedId(null);
                  setCompanyName('');
                  setContactName('');
                  setContactEmail('');
                  setCampaignGoal('');
                }}
                className="px-4 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
              >
                Submit Another Inquiry
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
              >
                Return to Marketplace
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#223028] pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#C59B38]" />
                  <span>{isAm ? 'የስፖንሰርሺፕ ፕሮፖዛል ይጠይቁ' : 'Request Custom Sponsorship Proposal & Invoice'}</span>
                </h3>
                <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
                  No payment is charged until you review and sign the proposal.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1 rounded bg-[#F3EFE6] dark:bg-[#1C2822] text-[#0F291E] dark:text-[#E2BC5B]">
                <TrendingUp className="w-3.5 h-3.5" />
                Selected: {packageSlug.toUpperCase()}
              </span>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Company / Brand Name *
                </label>
                <input
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Abyssinia Solar Co."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Contact Person *
                </label>
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name & role"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Business Email *
                </label>
                <input
                  required
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="marketing@company.com"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Phone / WhatsApp
                </label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+251 9..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Official Website
                </label>
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Country / Market
                </label>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 text-[#78827C] absolute left-3 top-2.5" />
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    placeholder="Ethiopia"
                    className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Package Interest
                </label>
                <select
                  value={packageSlug}
                  onChange={(e) => setPackageSlug(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  {activePackages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name} — {formatMoney(p.price_etb, currency, rates)} ({p.duration_days}d)
                    </option>
                  ))}
                  {activePackages.length === 0 && <option value="growth">GROWTH SPONSOR</option>}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                  Target Budget / Preferred Dates
                </label>
                <input
                  value={budgetNote}
                  onChange={(e) => setBudgetNote(e.target.value)}
                  placeholder="e.g. Q2 launch, 30-day homepage + Telegram push"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold mb-1 text-[#4D5550] dark:text-[#B8C4BC]">
                Campaign Goals & Target Categories
              </label>
              <textarea
                rows={3}
                value={campaignGoal}
                onChange={(e) => setCampaignGoal(e.target.value)}
                placeholder="Tell us which categories, cities (Addis Ababa, Hawassa, Diaspora), or buyer segments you want to reach..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#C59B38]" />
                <span>Includes live campaign click &amp; impression tracking.</span>
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold hover:opacity-95 disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submitting ? 'Submitting...' : 'Submit Sponsorship Inquiry'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  if (inline) {
    return <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">{body}</section>;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs overflow-y-auto p-3 sm:p-6 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Sponsor and Media Kit"
    >
      <div className="w-full max-w-6xl bg-[#FAF8F3] dark:bg-[#0C120F] rounded-3xl p-4 sm:p-7 border border-[#E3DDD0] dark:border-[#24342C] shadow-2xl my-4">
        {body}
      </div>
    </div>
  );
}
