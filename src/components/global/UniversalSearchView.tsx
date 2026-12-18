import { ArrowRight, Globe, MapPin, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../../lib/i18n';
import type { GlobalDivisionConfig, GlobalSearchResultItem } from '../../types/globalPlatform';
import type { CurrencyCode, LanguageCode } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface UniversalSearchViewProps {
  divisions: GlobalDivisionConfig[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  initialQuery?: string;
  onNavigateResult: (tab: ActiveTab, item: GlobalSearchResultItem) => void;
}

const SUGGESTED_QUERIES = [
  'Solar',
  'TypeScript',
  'Pulsar',
  'Telebirr',
  'Saint George',
  'Coffee',
  'Addis Ababa',
  'Architecture',
];

export function UniversalSearchView({
  divisions,
  language,
  currency,
  rates,
  initialQuery = '',
  onNavigateResult,
}: UniversalSearchViewProps) {
  const isAm = language === 'am';
  const [query, setQuery] = useState(initialQuery);
  const [division, setDivision] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [divisionCounts, setDivisionCounts] = useState<Record<string, number>>({});
  const [errorMsg, setErrorMsg] = useState('');

  async function runSearch(searchTerm: string, divSlug: string) {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('q', searchTerm.trim());
      if (divSlug !== 'all') params.set('division', divSlug);
      params.set('lang', language);
      const res = await fetch(`/api/global/search?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Search failed.');
        return;
      }
      setResults(data.results || []);
      setTotal(data.total || 0);
      setDivisionCounts(data.divisionCounts || {});
    } catch {
      setErrorMsg('Network error running global search.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runSearch(query, division);
  }, [division]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch(query, division);
  }

  const enabledDivs = divisions.filter((d) => d.enabled);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
              <Globe className="w-3.5 h-3.5" />
              <span>FINDIT GLOBAL · UNIVERSAL SEARCH ENGINE</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1">
              {isAm ? 'በ10 የFINDIT ክፍሎች ውስጥ ይፈልጉ' : 'Search Across All 10 Divisions'}
            </h1>
          </div>
          <span className="text-xs font-mono text-[#5A635D] dark:text-[#9AA79E] tabular-nums">
            {total} {total === 1 ? 'result' : 'results'} indexed
          </span>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#78827C] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isAm
                  ? 'ምርቶችን፣ ስራዎችን፣ ኮርሶችን፣ መተግበሪያዎችን፣ አገልግሎቶችን ወይም ስፖርትን ይፈልጉ...'
                  : 'Search products, jobs, courses, apps, services, sports, creator assets...'
              }
              className="w-full pl-11 pr-4 py-3 text-sm bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-[#161A18] dark:text-[#FAF8F3] outline-none focus:border-[#C59B38]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-sm font-bold hover:opacity-95 transition-opacity shrink-0"
          >
            {loading ? 'Searching...' : isAm ? 'ፈልግ' : 'Search All'}
          </button>
        </form>

        {/* Suggestions & Division Filters */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#6B736E] dark:text-[#98A69D] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[#C59B38]" />
              <span>Quick queries:</span>
            </span>
            {SUGGESTED_QUERIES.map((sq) => (
              <button
                key={sq}
                type="button"
                onClick={() => {
                  setQuery(sq);
                  runSearch(sq, division);
                }}
                className="px-2.5 py-1 rounded-lg bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] text-[#0F291E] dark:text-[#E2BC5B] hover:border-[#C59B38] transition-colors"
              >
                {sq}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#78827C] shrink-0 mr-1" />
            <button
              type="button"
              onClick={() => setDivision('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                division === 'all'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                  : 'bg-[#EFEAE0] dark:bg-[#19231E] text-[#4D5550] dark:text-[#A3B1A8]'
              }`}
            >
              All Divisions ({total})
            </button>
            {enabledDivs
              .filter((d) => d.slug !== 'intelligence')
              .map((d) => (
                <button
                  key={d.slug}
                  type="button"
                  onClick={() => setDivision(d.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    division === d.slug
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                      : 'bg-[#EFEAE0] dark:bg-[#19231E] text-[#4D5550] dark:text-[#A3B1A8]'
                  }`}
                >
                  {d.name.replace('FINDIT ', '')}
                  {typeof divisionCounts[d.slug] === 'number' ? ` (${divisionCounts[d.slug]})` : ''}
                </button>
              ))}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Results List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] animate-pulse"
            />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
          <p className="font-display text-lg font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
            No matching items across active divisions
          </p>
          <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
            Try a broader keyword (e.g. "Solar", "Addis", "Software", "Coffee") or switch to All Divisions.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38] rounded-2xl p-5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                    {item.division.toUpperCase()} · {item.type}
                  </span>
                  {item.badge && (
                    <span className="px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1D2B24] text-[#0F291E] dark:text-[#DCE5DF]">
                      {item.badge}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {isAm && item.titleAm ? item.titleAm : item.title}
                </h3>
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">{item.subtitle}</p>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EFEAE0] dark:border-[#1E2B24]">
                <div className="flex items-center gap-3 text-xs">
                  {typeof item.priceEtb === 'number' && (
                    <span className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                      {item.priceEtb === 0 ? 'Free / Open' : formatMoney(item.priceEtb, currency, rates)}
                    </span>
                  )}
                  {item.location && (
                    <span className="inline-flex items-center gap-1 text-[#5A635D] dark:text-[#98A69D]">
                      <MapPin className="w-3 h-3" />
                      {item.location}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateResult(item.targetTab as ActiveTab, item)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#0F291E] dark:text-[#E2BC5B] hover:underline"
                >
                  <span>Open</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
