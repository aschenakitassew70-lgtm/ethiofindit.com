import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Filter,
  Globe,
  Layers,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { DiscoveryDepartmentSummary, DiscoveryItem } from '../types/discovery';
import type { CurrencyCode, LanguageCode } from '../types/marketplace';

interface TodaysFindsSectionProps {
  selectedCategory: string;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelectDepartment: (categorySlugsCsv: string, departmentSlug: string) => void;
  onSelectDiscovery: (item: DiscoveryItem) => void;
  onRegisterToSell: (suggestedTitle?: string) => void;
}

const LOCATION_OPTIONS = ['All', 'Addis Ababa', 'Ethiopia', 'International', 'Digital'];

function resolveDepartmentSlugFromCategory(selectedCategory: string): string {
  const clean = (selectedCategory || '').trim().toLowerCase();
  if (!clean || clean === 'all') return 'all';
  if (clean.includes('home-appliances') || clean.includes('furniture') || clean.includes('kitchen') || clean === 'home-living') {
    return 'home-living';
  }
  if (clean.includes('beauty') || clean === 'health-household') return 'health-household';
  if (clean.includes('digital-products')) return 'digital-products';
  if (
    clean.includes('electronics') ||
    clean.includes('smartphones') ||
    clean.includes('computers') ||
    clean.includes('unique-gadgets')
  ) {
    return 'electronics-pc';
  }
  if (clean.includes('coffee') || clean.includes('agriculture') || clean === 'coffee-honey-wine') {
    return 'coffee-honey-wine';
  }
  if (clean.includes('vehicles') || clean.includes('automotive')) return 'vehicles-mobility';
  if (clean.includes('real-estate')) return 'real-estate';
  if (clean.includes('industrial') || clean === 'industrial-solar') return 'industrial-solar';
  if (clean.includes('art-handmade') || clean === 'handmade-crafts') return 'handmade-crafts';
  if (clean.includes('fashion') || clean.includes('shoes')) return 'fashion-textiles';
  if (clean.includes('local-services')) return 'local-services';
  return 'all';
}

function formatReadableTimestamp(isoOrSql: string | null | undefined): string {
  if (!isoOrSql) return 'Pending daily sync';
  const normalized = isoOrSql.includes('T') ? isoOrSql : `${isoOrSql.replace(' ', 'T')}Z`;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return isoOrSql;
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function DiscoveryCardImage({ item }: { item: DiscoveryItem }) {
  const [failed, setFailed] = useState(false);

  if (item.image_url && !failed) {
    return (
      <img
        src={item.image_url}
        alt={item.title}
        loading="lazy"
        onError={() => setFailed(true)}
        className="w-full h-44 object-cover bg-[#F4F1EA] dark:bg-[#0D1410]"
      />
    );
  }

  return (
    <div className="w-full h-44 bg-[#F1EDE3] dark:bg-[#0F1713] flex flex-col items-center justify-center px-4 text-center border-b border-[#E3DDD0] dark:border-[#24342C]">
      <Compass className="w-7 h-7 text-[#9E7823] dark:text-[#E2BC5B] mb-1.5" />
      <span className="text-[11px] font-semibold text-[#0F291E] dark:text-[#FAF8F3] line-clamp-1">
        {item.source_name}
      </span>
      <span className="text-[10px] font-mono text-[#657069] dark:text-[#98A69D]">
        {item.source_domain}
      </span>
    </div>
  );
}

export function TodaysFindsSection({
  selectedCategory,
  language,
  currency,
  rates,
  onSelectDepartment,
  onSelectDiscovery,
  onRegisterToSell,
}: TodaysFindsSectionProps) {
  const isAm = language === 'am';
  const activeDeptSlug = useMemo(
    () => resolveDepartmentSlugFromCategory(selectedCategory),
    [selectedCategory]
  );

  const [departments, setDepartments] = useState<DiscoveryDepartmentSummary[]>([]);
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'verified'>('newest');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [locationFilter, setLocationFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState<'all' | 'physical' | 'digital' | 'service'>('all');
  const [homePreviewSlug, setHomePreviewSlug] = useState<string>('home-living');

  const effectiveDeptSlug = activeDeptSlug === 'all' ? homePreviewSlug : activeDeptSlug;

  const loadDepartments = useCallback(async () => {
    try {
      const res = await fetch('/api/discovery/departments');
      if (res.ok) {
        const data = (await res.json()) as { departments?: DiscoveryDepartmentSummary[] };
        if (Array.isArray(data.departments)) {
          setDepartments(data.departments);
        }
      }
    } catch {
      // ignore transient error
    }
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('department', effectiveDeptSlug);
      params.set('sort', sortBy);
      params.set('limit', '10');
      if (verifiedOnly) params.set('verifiedOnly', '1');
      if (locationFilter !== 'All') params.set('location', locationFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);

      const res = await fetch(`/api/discovery/items?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          items?: DiscoveryItem[];
          lastUpdatedAt?: string | null;
        };
        setItems(Array.isArray(data.items) ? data.items : []);
        setLastUpdatedAt(data.lastUpdatedAt || null);
      } else {
        setItems([]);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [effectiveDeptSlug, sortBy, verifiedOnly, locationFilter, typeFilter]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const currentDeptMeta = useMemo(
    () => departments.find((d) => d.department_slug === effectiveDeptSlug) || null,
    [departments, effectiveDeptSlug]
  );

  const trackAndOpenSource = (item: DiscoveryItem) => {
    fetch(`/api/discovery/items/${item.id}/click`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {});
  };

  return (
    <section
      id="todays-finds-section"
      className="max-w-7xl mx-auto px-4 sm:px-6 my-8"
      aria-label="Today's Finds Updated Daily"
    >
      <div className="bg-[#FAF8F2] dark:bg-[#111915] border border-[#D8CEB8] dark:border-[#27362E] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
        {/* Top Attribution & Daily Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E6DEC9] dark:border-[#223129] pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C59B38]/15 border border-[#C59B38]/40 text-[#8B6816] dark:text-[#E2BC5B] text-[11px] font-bold tracking-wider uppercase whitespace-nowrap">
                <Compass className="w-3.5 h-3.5" />
                <span>{isAm ? 'የዛሬ ግኝቶች — በየቀኑ የሚታደስ' : "TODAY'S FINDS — UPDATED DAILY"}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0F291E] dark:bg-[#1C2D24] text-[#FAF8F3] text-[11px] font-mono font-bold tabular-nums whitespace-nowrap">
                {items.length} / 10 DISCOVERIES
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#4D5550] dark:text-[#98A69D] whitespace-nowrap">
                <RefreshCw className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Updated: {formatReadableTimestamp(lastUpdatedAt)}</span>
              </span>
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tracking-tight">
              {currentDeptMeta
                ? isAm
                  ? `${currentDeptMeta.department_name_am} — የቀጥታ የድር ግኝቶች`
                  : `${currentDeptMeta.department_name} — Live Verified Web Discoveries`
                : 'Live Verified Web Discoveries'}
            </h2>
            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] max-w-3xl">
              {isAm
                ? 'ከኢትዮጵያ እና ከዓለም አቀፍ የታመኑ ምንጮች በየቀኑ የሚገኙ እውነተኛ ምርቶች እና አገልግሎቶች (ከFINDIT ETHIO መደበኛ ክምችት የተለዩ ናቸው)።'
                : 'Live external product & supplier discoveries indexed daily from verified public websites across Ethiopia and international partners. Clearly separated from direct FINDIT ETHIO seller inventory.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onRegisterToSell(currentDeptMeta?.department_name)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold hover:brightness-95 transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>SELL ON FINDIT ETHIO</span>
            </button>
          </div>
        </div>

        {/* 11-Category Quick Switcher (shown on All / Home view so all 11 categories are 1 click away) */}
        {departments.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {departments.map((dept) => {
              const isSelected = dept.department_slug === effectiveDeptSlug;
              return (
                <button
                  key={dept.department_slug}
                  type="button"
                  onClick={() => {
                    if (activeDeptSlug === 'all') {
                      setHomePreviewSlug(dept.department_slug);
                    } else {
                      onSelectDepartment(dept.category_slugs_csv, dept.department_slug);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border-[#0F291E] dark:border-[#C59B38]'
                      : 'bg-white dark:bg-[#16211B] text-[#2B332E] dark:text-[#C5D0C9] border-[#E0D8C5] dark:border-[#24342C] hover:border-[#9E7823]'
                  }`}
                >
                  <span>{isAm ? dept.department_name_am : dept.department_name}</span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded tabular-nums ${
                      isSelected
                        ? 'bg-white/20 dark:bg-black/15'
                        : 'bg-[#F0ECE2] dark:bg-[#24342C] text-[#5A635D] dark:text-[#98A69D]'
                    }`}
                  >
                    {dept.approved_count}/10
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Filters inside Category Discovery Section */}
        <div className="flex flex-wrap items-center gap-2.5 bg-white dark:bg-[#16201B] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D] mr-1">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter Discoveries</span>
          </span>

          <select
            aria-label="Sort discoveries"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="text-xs font-medium bg-[#FAF8F2] dark:bg-[#0F1713] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg px-2.5 py-1.5 text-[#161A18] dark:text-[#FAF8F3]"
          >
            <option value="newest">Sort: Newest Verified</option>
            <option value="price_asc">Sort: Lowest Price</option>
            <option value="price_desc">Sort: Highest Price</option>
            <option value="verified">Sort: Verified Source First</option>
          </select>

          <select
            aria-label="Filter discovery location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="text-xs font-medium bg-[#FAF8F2] dark:bg-[#0F1713] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg px-2.5 py-1.5 text-[#161A18] dark:text-[#FAF8F3]"
          >
            {LOCATION_OPTIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'All' ? 'Location: All Sources' : loc}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 bg-[#FAF8F2] dark:bg-[#0F1713] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg p-0.5">
            {(['all', 'physical', 'digital', 'service'] as const).map((tVal) => (
              <button
                key={tVal}
                type="button"
                onClick={() => setTypeFilter(tVal)}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md capitalize whitespace-nowrap ${
                  typeFilter === tVal
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F]'
                    : 'text-[#4D5550] dark:text-[#A9B4AD]'
                }`}
              >
                {tVal === 'all' ? 'All Types' : tVal}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
              verifiedOnly
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-[#FAF8F2] dark:bg-[#0F1713] text-[#2B332E] dark:text-[#C5D0C9] border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Source Only</span>
          </button>
        </div>

        {/* Honest Sub-10 Notice when < 10 verified items match */}
        {!loading && items.length > 0 && items.length < 10 && (
          <div className="text-xs text-[#6B5720] dark:text-[#E2BC5B] bg-[#F5EEDB] dark:bg-[#1E1A11] border border-[#DEC98F] dark:border-[#3A301A] rounded-lg px-3.5 py-2 flex items-center justify-between gap-2">
            <span>
              Showing {items.length} currently verified public discovery item{items.length === 1 ? '' : 's'} in this view (target: 10/category). The discovery engine continues indexing live sources automatically.
            </span>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-72 rounded-xl bg-white dark:bg-[#16211B] border border-[#E3DDD0] dark:border-[#24342C] animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white dark:bg-[#16211B] border border-dashed border-[#D3CBB8] dark:border-[#2A3B32] rounded-xl p-8 text-center space-y-2">
            <Globe className="w-8 h-8 text-[#9E7823] mx-auto" />
            <p className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">
              No matching verified discoveries in this filter yet
            </p>
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D] max-w-md mx-auto">
              Reset filters or browse all 11 departments above. Live public web discovery never displays invented placeholders.
            </p>
            {(verifiedOnly || locationFilter !== 'All' || typeFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setVerifiedOnly(false);
                  setLocationFilter('All');
                  setTypeFilter('all');
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-[#0F291E] text-white text-xs font-semibold"
              >
                Reset Discovery Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {items.map((item) => {
              const convertedPrice =
                item.price_etb !== null && item.price_etb > 0
                  ? formatMoney(item.price_etb, currency, rates)
                  : 'Price not published by source';
              return (
                <article
                  key={item.id}
                  className="bg-white dark:bg-[#16211B] border border-[#DFD7C4] dark:border-[#24342C] rounded-xl overflow-hidden flex flex-col hover:border-[#9E7823] dark:hover:border-[#C59B38] transition-colors shadow-xs"
                >
                  {/* External Source Header Strip (Strict Separation from FINDIT Direct Inventory) */}
                  <div className="px-3 py-1.5 bg-[#F2EDE1] dark:bg-[#1B2821] border-b border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-[#6E5111] dark:text-[#E2BC5B] truncate">
                      From {item.source_name}
                    </span>
                    {item.source_verified && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Live</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectDiscovery(item)}
                    className="block w-full text-left focus:outline-none"
                  >
                    <DiscoveryCardImage item={item} />
                  </button>

                  <div className="p-3.5 flex-1 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {item.listing_type === 'digital' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold">
                          <Layers className="w-2.5 h-2.5" />
                          <span>Digital Product</span>
                        </span>
                      )}
                      {item.listing_type === 'service' && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold">
                          <Tag className="w-2.5 h-2.5" />
                          <span>Local Service</span>
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[#5A635D] dark:text-[#98A69D] truncate">
                        <MapPin className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">{item.location}</span>
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectDiscovery(item)}
                      className="text-left font-display text-xs sm:text-[13px] font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2 hover:underline leading-snug"
                    >
                      {isAm && item.title_am ? item.title_am : item.title}
                    </button>

                    <div className="mt-auto pt-2 border-t border-[#EEE8DA] dark:border-[#24342C]">
                      <div
                        className={`font-mono text-xs font-bold tabular-nums ${
                          item.price_etb !== null && item.price_etb > 0
                            ? 'text-[#0F291E] dark:text-[#E2BC5B]'
                            : 'text-[#6B736E] dark:text-[#98A69D] font-sans font-medium text-[11px]'
                        }`}
                      >
                        {convertedPrice}
                      </div>
                      <div className="text-[10px] text-[#6B736E] dark:text-[#98A69D] truncate mt-0.5">
                        Source: {item.source_domain}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectDiscovery(item)}
                        className="px-2 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-[11px] font-semibold hover:opacity-90 whitespace-nowrap"
                      >
                        Details
                      </button>
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackAndOpenSource(item)}
                        className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border border-[#D8CEB8] dark:border-[#2A3B32] text-[#161A18] dark:text-[#FAF8F3] text-[11px] font-medium hover:bg-[#F3EFE4] dark:hover:bg-[#1E2B24] whitespace-nowrap"
                      >
                        <span>Source</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
