import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Layers,
  Search,
   ShieldCheck,
  Sparkles,
  TrendingUp,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

interface SeoPerformanceDashboardProps {
  user?: MarketplaceUser | null;
  authToken: string | null;
  onNotify: (msg: string) => void;
}

interface SeoOverviewData {
  indexedProductsCount: number;
  indexedDiscoveriesCount: number;
  indexedGuidesCount: number;
  categoriesCount: number;
  gscConnected: boolean;
  gaConnected: boolean;
  sitemaps: string[];
  topSearchQueries: Array<{ query: string; count: number }>;
  zeroResultQueries: Array<{ query: string; count: number }>;
  categoryTraffic: Array<{ category_slug: string; count: number }>;
  missingDescriptionsCount: number;
  brokenLinksCount: number;
}

export function SeoPerformanceDashboard({ authToken, onNotify }: SeoPerformanceDashboardProps) {
  const [data, setData] = useState<SeoOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [gscTokenInput, setGscTokenInput] = useState('');
  const [gaMeasurementInput, setGaMeasurementInput] = useState('');

  const loadSeoOverview = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/seo/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as SeoOverviewData;
        setData(json);
      }
    } catch {
      onNotify('Failed to load SEO performance overview.');
    } finally {
      setLoading(false);
    }
  }, [authToken, onNotify]);

  useEffect(() => {
    loadSeoOverview();
  }, [loadSeoOverview]);

  const handleSaveSeoConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    try {
      const res = await fetch('/api/admin/seo/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          gscVerificationToken: gscTokenInput.trim(),
          gaMeasurementId: gaMeasurementInput.trim(),
        }),
      });
      const json = await res.json();
      if (res.ok) {
        onNotify('Google SEO & Analytics configuration updated successfully.');
        loadSeoOverview();
      } else {
        onNotify(json.error || 'Failed to update SEO config.');
      }
    } catch {
      onNotify('Network error updating SEO config.');
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl p-8 text-center text-xs text-[#5C665F]">
        Loading Google SEO Domination & Intelligence Dashboard...
      </div>
    );
  }

  const baseUrl = window.location.origin;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#0F291E] to-[#1C3A2C] text-[#FAF8F3] rounded-2xl p-6 shadow-lg border border-[#C59B38]/30 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C59B38]/20 border border-[#C59B38]/40 text-[#E2BC5B] text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Google SEO Domination &amp; Ethiopian Search Intelligence</span>
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              FINDIT ETHIO SEO Control Center
            </h2>
            <p className="text-xs text-[#C5D0C9] max-w-3xl">
              Engineered for top rankings across Ethiopia for marketplace searches, smartphones, vehicles, real estate, wholesale, agricultural goods, and construction supplies with valid Schema.org markup and multilingual hreflang architecture.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold hover:brightness-95 transition-all"
            >
              <span>View XML Sitemap</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Core SEO Health Metrics */}
        {data && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
            {[
              { label: 'Indexed Products', val: data.indexedProductsCount, cls: 'text-[#E2BC5B]' },
              { label: 'Verified Discoveries', val: data.indexedDiscoveriesCount, cls: 'text-emerald-400' },
              { label: 'Editorial Guides', val: data.indexedGuidesCount, cls: 'text-sky-300' },
              { label: 'Categories', val: data.categoriesCount, cls: 'text-white' },
              { label: 'Missing Descriptions', val: data.missingDescriptionsCount, cls: data.missingDescriptionsCount > 0 ? 'text-amber-400' : 'text-emerald-400' },
              { label: 'Crawl Errors', val: data.brokenLinksCount, cls: data.brokenLinksCount > 0 ? 'text-rose-400' : 'text-emerald-400' },
            ].map((m) => (
              <div key={m.label} className="bg-white/5 border border-white/10 rounded-xl p-3">
                <div className="text-[10px] text-[#A3B1A8]">{m.label}</div>
                <div className={`font-mono text-xl font-bold tabular-nums mt-0.5 ${m.cls}`}>{m.val}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Google Search Console & GA4 Setup Checklist */}
      <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#121A15] dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Google Search Console &amp; Analytics Verification Checklist</span>
        </h3>

        <form onSubmit={handleSaveSeoConfig} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#121A15] dark:text-white block">
              Google Site Verification HTML Tag Value (GSC)
            </label>
            <input
              type="text"
              placeholder="e.g. google-site-verification=abc123xyz..."
              value={gscTokenInput}
              onChange={(e) => setGscTokenInput(e.target.value)}
              className="w-full text-xs bg-[#FAF8F2] dark:bg-[#0D1410] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl px-3 py-2.5 text-[#121A15] dark:text-white font-mono"
            />
            <p className="text-[11px] text-[#5C665F]">
              Enter your Google Search Console HTML verification token to authorize domain indexing diagnostics.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#121A15] dark:text-white block">
              Google Analytics 4 Measurement ID (GA4)
            </label>
            <input
              type="text"
              placeholder="e.g. G-XXXXXXXXXX"
              value={gaMeasurementInput}
              onChange={(e) => setGaMeasurementInput(e.target.value)}
              className="w-full text-xs bg-[#FAF8F2] dark:bg-[#0D1410] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl px-3 py-2.5 text-[#121A15] dark:text-white font-mono"
            />
            <p className="text-[11px] text-[#5C665F]">
              Enables real organic visitor traffic tracking and conversion measurement across Ethiopia.
            </p>
          </div>

          <div className="md:col-span-2 pt-2 flex items-center justify-between">
            <div className="text-xs text-[#5C665F]">
              Status: <span className="font-semibold text-emerald-600">Dynamic sitemaps, robots.txt, and JSON-LD schema are fully active on {baseUrl}</span>
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold hover:opacity-90"
            >
              Save SEO Integration Settings
            </button>
          </div>
        </form>
      </div>

      {/* Search Intelligence & Zero-Result Analytics */}
      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-[#C59B38]" />
              <span>Top Buyer Search Terms (Internal Search Intelligence)</span>
            </h3>
            {data.topSearchQueries.length === 0 ? (
              <p className="text-xs text-[#5C665F]">No search queries logged yet.</p>
            ) : (
              <div className="space-y-2">
                {data.topSearchQueries.map((s) => (
                  <div
                    key={s.query}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#F0ECE2] dark:border-[#24322A]"
                  >
                    <span className="font-mono font-medium text-[#121A15] dark:text-white truncate">&ldquo;{s.query}&rdquo;</span>
                    <span className="font-mono font-bold tabular-nums text-[#C59B38] shrink-0">
                      {s.count} searches
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>Zero-Result Search Opportunities (Content &amp; Product Gaps)</span>
            </h3>
            {data.zeroResultQueries.length === 0 ? (
              <p className="text-xs text-[#5C665F]">No zero-result searches recorded. Catalog coverage is strong!</p>
            ) : (
              <div className="space-y-2">
                {data.zeroResultQueries.map((s) => (
                  <div
                    key={s.query}
                    className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-[#F0ECE2] dark:border-[#24322A]"
                  >
                    <span className="font-mono font-medium text-amber-700 dark:text-amber-300 truncate">&ldquo;{s.query}&rdquo;</span>
                    <span className="font-mono text-xs text-[#5C665F] shrink-0">
                      {s.count} miss{s.count === 1 ? '' : 'es'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
