import { ExternalLink, PackageCheck, Plus, ShieldCheck, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../../lib/i18n';
import type { DigitalStoreItem } from '../../types/globalPlatform';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditDigitalStorePortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

const DIGITAL_CATS = [
  { id: 'all', label: 'All Software & Tools' },
  { id: 'android', label: 'Android Apps (Official)' },
  { id: 'windows', label: 'Windows Software' },
  { id: 'mac', label: 'Mac Software' },
  { id: 'opensource', label: 'Open Source' },
  { id: 'productivity', label: 'Productivity' },
  { id: 'ai-tools', label: 'AI Tools' },
  { id: 'templates', label: 'Website Templates' },
  { id: 'wordpress', label: 'WordPress' },
  { id: 'fonts-graphics', label: 'Fonts & Graphics' },
  { id: 'dev-tools', label: 'Developer Tools' },
];

export function FinditDigitalStorePortal({
  authToken,
  language,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: FinditDigitalStorePortalProps) {
  const isAm = language === 'am';
  const [cat, setCat] = useState('all');
  const [items, setItems] = useState<DigitalStoreItem[]>([]);
  const [showSubmit, setShowSubmit] = useState(false);

  const [title, setTitle] = useState('');
  const [devName, setDevName] = useState('');
  const [category, setCategory] = useState('productivity');
  const [officialUrl, setOfficialUrl] = useState('');
  const [licenseType, setLicenseType] = useState('Official Free / Open Source');
  const [priceEtb, setPriceEtb] = useState('0');
  const [summary, setSummary] = useState('');

  async function loadStore() {
    const params = cat !== 'all' ? `?category=${encodeURIComponent(cat)}` : '';
    const res = await fetch(`/api/global/digital-store${params}`);
    if (res.ok) {
      const d = await res.json();
      setItems(d.items || []);
    }
  }

  useEffect(() => {
    loadStore();
  }, [cat]);

  async function handleRate(itemId: number, rating: number) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch(`/api/global/digital-store/${itemId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ rating, comment: `Rated ${rating}/5` }),
    });
    if (res.ok) {
      onNotify(`Rated ${rating}/5 stars.`);
      loadStore();
    }
  }

  async function handleSubmitTool(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/digital-store', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title,
        developer_name: devName,
        category,
        official_url: officialUrl,
        license_type: licenseType,
        price_etb: Number(priceEtb) || 0,
        summary,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not submit software listing.');
      return;
    }
    onNotify('Software listing added to verified directory.');
    setShowSubmit(false);
    setTitle('');
    setOfficialUrl('');
    setSummary('');
    loadStore();
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <PackageCheck className="w-4 h-4" />
            <span>DIVISION G · FINDIT DIGITAL STORE &amp; VERIFIED SOFTWARE DIRECTORY</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የተረጋገጡ መተግበሪያዎች፣ ሶፍትዌሮች እና ዲጂታል መሳሪያዎች' : 'Apps, Desktop Software, AI Tools & Web Templates'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Curated official developer links and original digital downloads only — we never host pirated binaries or unauthorized APKs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowSubmit((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showSubmit ? 'Close Submission' : 'Submit Official App / Tool'}</span>
        </button>
      </div>

      {showSubmit && (
        <form
          onSubmit={handleSubmitTool}
          className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-bold">Submit Verified Software / Template Directory Entry</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Software or Template Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={devName}
              onChange={(e) => setDevName(e.target.value)}
              placeholder="Developer / Publisher Name"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              {DIGITAL_CATS.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://official-developer-url..."
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={licenseType}
              onChange={(e) => setLicenseType(e.target.value)}
              placeholder="License (e.g. MIT, GPL, Commercial)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              type="number"
              min={0}
              value={priceEtb}
              onChange={(e) => setPriceEtb(e.target.value)}
              placeholder="Price ETB (0 = Free)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <textarea
            required
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe core features, OS compatibility, and official source verification..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
          >
            Publish to Directory
          </button>
        </form>
      )}

      {/* 10 Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {DIGITAL_CATS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              cat === c.id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Store Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <div
            key={item.id}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#C59B38] transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                  {item.category}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {item.version_label}
                </span>
              </div>
              <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm && item.title_am ? item.title_am : item.title}
              </h3>
              <p className="text-xs text-[#5A635D]">
                {item.developer_name} · {item.license_type}
              </p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">{item.summary}</p>
            </div>

            <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#1E2B24] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  {item.price_etb === 0 ? 'FREE / OFFICIAL' : formatMoney(item.price_etb, currency, rates)}
                </span>
                <div className="flex items-center gap-1 font-mono text-[11px]">
                  <Star className="w-3.5 h-3.5 fill-[#C59B38] text-[#C59B38]" />
                  <span className="font-bold">{item.avg_rating}</span>
                  <span className="text-[#78827C]">({item.reviews_count})</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[4, 5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRate(item.id, r)}
                      className="px-2 py-1 text-[10px] font-mono rounded bg-[#FAF8F3] dark:bg-[#1A251F] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38]"
                    >
                      Rate {r}★
                    </button>
                  ))}
                </div>
                <a
                  href={item.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                >
                  <span>Official Page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
