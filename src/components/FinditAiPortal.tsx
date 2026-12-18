import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  PackagePlus,
  RefreshCw,
  Search,
  Sparkles,
  Store,
  Upload,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import type {
  Category,
  CurrencyCode,
  GroundingSource,
  MarketplaceUser,
  ProductOrigin,
  ProductSpec,
  SourcedOffer,
  SourcingConnectorStatus,
  SourcingImportRecord,
  UrlImportDraft,
} from '../types/marketplace';

interface FinditAiPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onOpenSellTab: () => void;
  onCatalogChanged: () => void;
  onNotify: (msg: string) => void;
}

const PRESET_PROMPTS = [
  'Find 20 unique gadgets under $30.',
  'Find portable projectors available in China.',
  'Compare smartwatches from different suppliers.',
  'Find Ethiopian electronics wholesalers.',
  'Find products with good resale potential.',
  'Find affordable home appliances.',
  'Find products suitable for Ethiopian customers.',
];

interface ExternalSearchLink {
  id: string;
  name: string;
  searchUrl: string;
  liveApiConfigured: boolean;
  affiliateDisclosure: string;
}

export function FinditAiPortal({
  user,
  authToken,
  categories,
  currency,
  rates,
  onOpenAuth,
  onOpenSellTab,
  onCatalogChanged,
  onNotify,
}: FinditAiPortalProps) {
  const [sectionMode, setSectionMode] = useState<'discover' | 'import'>('discover');

  // Modular connectors
  const [connectors, setConnectors] = useState<SourcingConnectorStatus[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([
    'alibaba',
    'aliexpress',
    'amazon',
    'ebay',
    'jiji_ethiopia',
    'findit_wholesale',
  ]);

  // Conversational discovery state
  const [query, setQuery] = useState('');
  const [useCache, setUseCache] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [summary, setSummary] = useState('');
  const [offers, setOffers] = useState<SourcedOffer[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);
  const [externalSearchLinks, setExternalSearchLinks] = useState<ExternalSearchLink[]>([]);
  const [resultCached, setResultCached] = useState(false);
  const [lastCheckedAt, setLastCheckedAt] = useState('');

  // URL Import & One-Click Listing state
  const [importUrl, setImportUrl] = useState('');
  const [importingUrl, setImportingUrl] = useState(false);
  const [importError, setImportError] = useState('');
  const [draft, setDraft] = useState<UrlImportDraft | null>(null);

  // Editable publish fields
  const [editTitle, setEditTitle] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editModel, setEditModel] = useState('');
  const [editCategory, setEditCategory] = useState('electronics-gadgets');
  const [editSubcategory, setEditSubcategory] = useState('Imported Finds');
  const [editPriceCurrency, setEditPriceCurrency] = useState<CurrencyCode>('ETB');
  const [editPriceAmount, setEditPriceAmount] = useState('');
  const [editWholesaleEtb, setEditWholesaleEtb] = useState('');
  const [editMoq, setEditMoq] = useState('1');
  const [editStock, setEditStock] = useState('10');
  const [editOrigin, setEditOrigin] = useState<ProductOrigin>('global');
  const [editDelivery, setEditDelivery] = useState('Addis Ababa Courier & Regional Bus Cargo (3-14 Days)');
  const [editDescription, setEditDescription] = useState('');
  const [editSpecs, setEditSpecs] = useState<ProductSpec[]>([]);
  const [editImages, setEditImages] = useState<string[]>([]);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishResultMsg, setPublishResultMsg] = useState('');

  // Import history
  const [history, setHistory] = useState<SourcingImportRecord[]>([]);

  const isApprovedSellerOrAdmin =
    user?.role === 'admin' ||
    (user?.role === 'seller' && user?.seller_profile?.application_status === 'approved');

  const fetchConnectors = useCallback(async () => {
    try {
      const res = await fetch('/api/sourcing/connectors');
      if (res.ok) {
        const d = await res.json();
        setConnectors(d.connectors || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchHistory = useCallback(async () => {
    if (!authToken || (user?.role !== 'seller' && user?.role !== 'admin')) {
      setHistory([]);
      return;
    }
    try {
      const res = await fetch('/api/sourcing/history', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        setHistory(d.imports || []);
      }
    } catch {
      // ignore
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    fetchConnectors();
  }, [fetchConnectors]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  function toggleSource(id: string) {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function runDiscovery(promptText: string, forceLive = false) {
    const clean = promptText.trim();
    if (!clean) return;
    setQuery(clean);
    setSearching(true);
    setSearchError('');
    try {
      const res = await fetch('/api/sourcing/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: clean,
          sources: selectedSources,
          useCache: forceLive ? false : useCache,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Sourcing discovery failed.');
      }
      setSummary(data.summary || '');
      setOffers(data.offers || []);
      setGroundingSources(data.groundingSources || []);
      setExternalSearchLinks(data.externalSearchLinks || []);
      setResultCached(Boolean(data.cached));
      setLastCheckedAt(data.lastCheckedAt || new Date().toISOString());
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Discovery request failed.');
    } finally {
      setSearching(false);
    }
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    runDiscovery(query, false);
  }

  function hydrateDraftForm(d: UrlImportDraft) {
    setDraft(d);
    setEditTitle(d.title || '');
    setEditBrand(d.brand || '');
    setEditModel(d.model || '');
    setEditCategory(d.categorySlug || categories[0]?.slug || 'electronics-gadgets');
    setEditSubcategory(d.subcategory || 'Imported Finds');
    setEditPriceCurrency('ETB');
    setEditPriceAmount(d.suggestedRetailEtb > 0 ? String(d.suggestedRetailEtb) : '');
    setEditWholesaleEtb(d.suggestedWholesaleEtb > 0 ? String(d.suggestedWholesaleEtb) : '');
    setEditMoq(String(d.suggestedMoq || 1));
    setEditStock('10');
    setEditOrigin(d.sourceConnectorId === 'jiji_ethiopia' ? 'local' : 'global');
    setEditDelivery(d.deliveryOptions || 'Addis Ababa Courier & Regional Bus Cargo (3-14 Days)');
    setEditDescription(d.description || '');
    setEditSpecs(d.specs || []);
    setEditImages(d.images || []);
    setPublishResultMsg('');
  }

  async function handleAnalyzeUrl(targetUrl?: string) {
    const urlToAnalyze = (targetUrl ?? importUrl).trim();
    if (!urlToAnalyze) return;
    if (!authToken || (user?.role !== 'seller' && user?.role !== 'admin')) {
      setImportError('Please sign in with a Seller or Admin account to extract and import URLs.');
      return;
    }

    setSectionMode('import');
    setImportUrl(urlToAnalyze);
    setImportingUrl(true);
    setImportError('');
    setPublishResultMsg('');

    try {
      const res = await fetch('/api/sourcing/import-url', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ url: urlToAnalyze }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not extract listing details from URL.');
      }
      hydrateDraftForm(data.draft);
      fetchHistory();
      onNotify('Source URL analyzed. Review pricing and specifications before publishing.');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'URL import failed.');
    } finally {
      setImportingUrl(false);
    }
  }

  async function handleUploadImageFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !authToken) return;
    setUploadingImage(true);
    setImportError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch('/api/uploads/image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed.');
      const uploadedUrl = data.url || data.imageUrl;
      if (!uploadedUrl) throw new Error('Image upload returned no URL.');
      setEditImages((prev) => Array.from(new Set([...prev, uploadedUrl])).slice(0, 6));
      onNotify('Product photo uploaded.');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  }

  async function handlePublishImported(e: FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setPublishing(true);
    setImportError('');
    setPublishResultMsg('');

    try {
      const res = await fetch('/api/sourcing/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          importId: draft?.importId ?? null,
          title: editTitle.trim(),
          brand: editBrand.trim(),
          model: editModel.trim(),
          category_slug: editCategory,
          subcategory: editSubcategory.trim(),
          price_etb: Number(editPriceAmount),
          price_currency: editPriceCurrency,
          wholesale_price_etb: editWholesaleEtb ? Number(editWholesaleEtb) : null,
          moq: Number(editMoq) || 1,
          stock: Number(editStock) || 10,
          origin_type: editOrigin,
          delivery_options: editDelivery.trim(),
          description: editDescription.trim(),
          specs: editSpecs.filter((s) => s.label.trim() && s.value.trim()),
          images: editImages,
          source_url: draft?.sourceUrl || importUrl.trim(),
          source_site: draft?.sourceSite || 'External Source',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to publish listing.');
      }

      const statusMsg =
        data.approvalStatus === 'approved'
          ? `Published live to FINDIT ETHIO: "${data.product.title}".`
          : `Submitted "${data.product.title}" to the Admin Approval Queue.`;
      setPublishResultMsg(statusMsg);
      onNotify(statusMsg);
      fetchHistory();
      onCatalogChanged();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  }

  // Live Ethiopian Resale Profit Margin Calculation
  const marginAnalysis = useMemo(() => {
    const rawSell = Number(editPriceAmount) || 0;
    const sellEtb =
      editPriceCurrency === 'USD'
        ? rawSell * rates.USD
        : editPriceCurrency === 'EUR'
          ? rawSell * rates.EUR
          : rawSell;

    const sourceCostEtb =
      draft?.sourcePrice != null
        ? draft.sourceCurrency === 'USD'
          ? draft.sourcePrice * rates.USD
          : draft.sourceCurrency === 'EUR'
            ? draft.sourcePrice * rates.EUR
            : draft.sourcePrice
        : 0;

    const shippingEst = draft?.shippingEstimateEtb || 0;
    const cat = categories.find((c) => c.slug === editCategory);
    const commRate = cat?.commission_rate ?? 0.08;
    const commissionEtb = Math.round(sellEtb * commRate);
    const landedEtb = Math.round(sourceCostEtb + shippingEst);
    const netProfitEtb = Math.round(sellEtb - commissionEtb - landedEtb);
    const marginPct = sellEtb > 0 ? Math.round((netProfitEtb / sellEtb) * 100) : 0;

    return {
      sellEtb,
      landedEtb,
      commRate,
      commissionEtb,
      netProfitEtb,
      marginPct,
      hasSourceCost: draft?.sourcePrice != null,
    };
  }, [editPriceAmount, editPriceCurrency, rates, draft, categories, editCategory]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#121A15] text-white rounded-2xl p-6 sm:p-8 border border-[#24322A]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D8FF3E]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Phase 5 · Verified Supplier Discovery &amp; Importer</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              FINDIT AI — SMART PRODUCT SOURCING
            </h1>
            <p className="text-sm text-[#C4CFC8] leading-relaxed">
              Discover real products across global and Ethiopian suppliers, inspect verified pricing and
              resale margins, extract listing metadata from supported URLs, and publish into your
              FINDIT ETHIO storefront.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSectionMode('discover')}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                sectionMode === 'discover'
                  ? 'bg-[#D8FF3E] text-[#121A15]'
                  : 'bg-[#1D2922] text-white border border-white/15 hover:bg-[#26362C]'
              }`}
            >
              1. AI Product Discovery
            </button>
            <button
              type="button"
              onClick={() => setSectionMode('import')}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors ${
                sectionMode === 'import'
                  ? 'bg-[#D8FF3E] text-[#121A15]'
                  : 'bg-[#1D2922] text-white border border-white/15 hover:bg-[#26362C]'
              }`}
            >
              2. Import Product by URL
            </button>
          </div>
        </div>

        {/* Modular Connector Status Matrix */}
        {connectors.length > 0 && (
          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {connectors.map((c) => (
              <div
                key={c.id}
                className="bg-[#18231C] border border-white/10 rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{c.name}</p>
                  <p className="text-[11px] text-[#9FB0A5] truncate">{c.modeLabel}</p>
                </div>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                    c.mode === 'live_api'
                      ? 'bg-[#D8FF3E] text-[#121A15] font-semibold'
                      : c.mode === 'web_grounded'
                        ? 'bg-emerald-900/70 text-emerald-200 border border-emerald-700/60'
                        : 'bg-white/10 text-[#C4CFC8]'
                  }`}
                >
                  {c.mode === 'live_api'
                    ? 'LIVE API'
                    : c.mode === 'web_grounded'
                      ? 'GROUNDED'
                      : 'URL IMPORT'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 1: CONVERSATIONAL AI DISCOVERY & MULTI-WEBSITE COMPARISON */}
      {sectionMode === 'discover' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E6DF] rounded-2xl p-5 sm:p-6 space-y-5">
            <form onSubmit={handleSearchSubmit} className="space-y-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#525D55]">
                Ask FINDIT AI to source, compare, or evaluate products
              </label>
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6B766E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Compare smartwatches from different suppliers or find gadgets under $30..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-[#F7F7F4] border border-[#DCE0D5] rounded-xl focus:outline-none focus:border-[#121A15]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching || !query.trim()}
                  className="px-5 py-3 bg-[#121A15] text-white text-sm font-semibold rounded-xl hover:bg-[#223027] disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
                >
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#D8FF3E]" />}
                  <span>{searching ? 'Searching Sources...' : 'Discover Products'}</span>
                </button>
              </div>

              {/* Starter Prompts */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-[#6B766E]">Quick sourcing prompts:</p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_PROMPTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => runDiscovery(preset, false)}
                      className="text-xs px-3 py-1.5 rounded-lg bg-[#F7F7F4] border border-[#DCE0D5] text-[#121A15] hover:bg-[#EFF1EA] transition-colors text-left"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Source Filters & Cache Control */}
              <div className="pt-3 border-t border-[#ECEEE8] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#525D55] mr-1">Target Sources:</span>
                  {[
                    { id: 'alibaba', label: 'Alibaba' },
                    { id: 'aliexpress', label: 'AliExpress' },
                    { id: 'amazon', label: 'Amazon' },
                    { id: 'ebay', label: 'eBay' },
                    { id: 'jiji_ethiopia', label: 'Jiji Ethiopia' },
                    { id: 'findit_wholesale', label: 'FINDIT Wholesale' },
                  ].map((src) => {
                    const active = selectedSources.includes(src.id);
                    return (
                      <button
                        key={src.id}
                        type="button"
                        onClick={() => toggleSource(src.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                          active
                            ? 'bg-[#121A15] text-white border-[#121A15]'
                            : 'bg-white text-[#525D55] border-[#DCE0D5] hover:border-[#121A15]'
                        }`}
                      >
                        {src.label}
                      </button>
                    );
                  })}
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#525D55] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCache}
                    onChange={(e) => setUseCache(e.target.checked)}
                    className="rounded border-[#DCE0D5]"
                  />
                  <span>Use recent cached results when available</span>
                </label>
              </div>
            </form>

            {searchError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
            )}
          </div>

          {/* Discovery Results */}
          {(summary || offers.length > 0) && (
            <div className="space-y-6">
              {/* Summary + Live/Cached Metadata */}
              <div className="bg-white border border-[#E4E6DF] rounded-2xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`text-[11px] font-mono font-semibold px-2.5 py-1 rounded-md ${
                        resultCached
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-[#D8FF3E] text-[#121A15]'
                      }`}
                    >
                      {resultCached ? 'CACHED SNAPSHOT' : 'LIVE DISCOVERY'}
                    </span>
                    {lastCheckedAt && (
                      <span className="text-xs text-[#525D55] inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        Checked {new Date(lastCheckedAt).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {resultCached && (
                    <button
                      type="button"
                      onClick={() => runDiscovery(query, true)}
                      disabled={searching}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#121A15] text-[#121A15] hover:bg-[#EFF1EA]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Live Data</span>
                    </button>
                  )}
                </div>

                {summary && (
                  <p className="text-sm text-[#121A15] leading-relaxed whitespace-pre-line">{summary}</p>
                )}

                {/* Direct External Platform Search Links for sources without private API keys */}
                {externalSearchLinks.length > 0 && (
                  <div className="pt-3 border-t border-[#ECEEE8] space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#525D55]">
                      Open live search on supplier websites &amp; copy any product URL to import:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {externalSearchLinks.map((link) => (
                        <a
                          key={link.id}
                          href={link.searchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-[#F7F7F4] border border-[#DCE0D5] text-[#121A15] hover:border-[#121A15]"
                        >
                          <span>Search {link.name}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Offers Comparison Grid */}
              {offers.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {offers.map((offer) => {
                    const safeImg = getSafeImageUrl(offer.imageUrl);
                    const isLocalMarketplace = offer.sourceConnectorId === 'findit_wholesale';
                    return (
                      <article
                        key={offer.id}
                        className="bg-white border border-[#E4E6DF] rounded-2xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <div className="aspect-[16/10] bg-[#EFF1EA] relative flex items-center justify-center overflow-hidden border-b border-[#E4E6DF]">
                            {safeImg ? (
                              <img
                                src={safeImg}
                                alt={offer.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center gap-1 text-[#6B766E] text-xs px-4 text-center">
                                <Globe className="w-6 h-6" />
                                <span>Open source page or upload verified product image</span>
                              </div>
                            )}
                            <span className="absolute top-2.5 left-2.5 bg-[#121A15]/90 text-white text-[11px] font-medium px-2 py-0.5 rounded">
                              {offer.sourceSite}
                            </span>
                            <span
                              className={`absolute top-2.5 right-2.5 text-[10px] font-mono font-semibold px-2 py-0.5 rounded ${
                                offer.dataMode === 'cached'
                                  ? 'bg-amber-100 text-amber-900'
                                  : offer.dataMode === 'live_api' || offer.dataMode === 'catalog'
                                    ? 'bg-[#D8FF3E] text-[#121A15]'
                                    : 'bg-white/95 text-[#121A15]'
                              }`}
                            >
                              {offer.dataMode === 'cached'
                                ? 'CACHED'
                                : offer.dataMode === 'live_api'
                                  ? 'LIVE API'
                                  : offer.dataMode === 'catalog'
                                    ? 'LOCAL CATALOG'
                                    : 'WEB GROUNDED'}
                            </span>
                          </div>

                          <div className="p-4 space-y-3">
                            <div>
                              <h3 className="text-sm font-semibold text-[#121A15] line-clamp-2 leading-snug">
                                {offer.title}
                              </h3>
                              <p className="text-xs text-[#525D55] mt-1 truncate">
                                Supplier: {offer.supplierName}
                              </p>
                            </div>

                            <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-[#F0F2EC]">
                              <div>
                                {offer.price !== null ? (
                                  <>
                                    <p className="text-base font-bold text-[#121A15] tabular-nums">
                                      {offer.price.toLocaleString('en-US', {
                                        maximumFractionDigits: 2,
                                      })}{' '}
                                      {offer.currency}
                                    </p>
                                    {offer.estimatedEtb !== null && offer.currency !== 'ETB' && (
                                      <p className="text-[11px] text-[#525D55] tabular-nums">
                                        ≈ {offer.estimatedEtb.toLocaleString('en-US')} ETB
                                      </p>
                                    )}
                                  </>
                                ) : (
                                  <p className="text-xs font-medium text-amber-800">
                                    Verify live price on source URL
                                  </p>
                                )}
                              </div>
                              <span className="text-[11px] text-[#525D55] text-right">
                                {offer.availability}
                              </span>
                            </div>

                            {offer.specifications.length > 0 && (
                              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] bg-[#F7F7F4] rounded-lg p-2.5">
                                {offer.specifications.slice(0, 4).map((sp, i) => (
                                  <div key={i} className="truncate">
                                    <dt className="text-[#6B766E] inline">{sp.label}: </dt>
                                    <dd className="text-[#121A15] font-medium inline">{sp.value}</dd>
                                  </div>
                                ))}
                              </dl>
                            )}

                            <div className="space-y-1 text-[11px] text-[#525D55]">
                              <p>Shipping: {offer.shippingInfo}</p>
                              <p>Checked: {new Date(offer.lastCheckedAt).toLocaleDateString()}</p>
                              {offer.resaleNote && (
                                <p className="text-[#121A15] font-medium">{offer.resaleNote}</p>
                              )}
                              <p className="text-[10px] text-[#6B766E]">{offer.affiliateDisclosure}</p>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 pt-0 flex items-center gap-2">
                          <a
                            href={offer.sourceUrl}
                            target={isLocalMarketplace ? undefined : '_blank'}
                            rel={isLocalMarketplace ? undefined : 'noopener noreferrer'}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#DCE0D5] text-[#121A15] hover:bg-[#F7F7F4]"
                          >
                            <span>View Source</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                          {!isLocalMarketplace && (
                            <button
                              type="button"
                              onClick={() => handleAnalyzeUrl(offer.sourceUrl)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#121A15] text-white hover:bg-[#24322A]"
                            >
                              <PackagePlus className="w-3.5 h-3.5 text-[#D8FF3E]" />
                              <span>Import URL</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Grounded Web Citations */}
              {groundingSources.length > 0 && (
                <div className="bg-white border border-[#E4E6DF] rounded-2xl p-5 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525D55]">
                    Grounded Web Sources ({groundingSources.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {groundingSources.map((gs) => (
                      <div
                        key={gs.uri}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F7F7F4] border border-[#E4E6DF] text-xs"
                      >
                        <a
                          href={gs.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate font-medium text-[#121A15] hover:underline"
                        >
                          {gs.title}
                        </a>
                        <button
                          type="button"
                          onClick={() => handleAnalyzeUrl(gs.uri)}
                          className="shrink-0 text-[11px] font-semibold px-2 py-1 rounded bg-white border border-[#DCE0D5] hover:border-[#121A15]"
                        >
                          Import
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: IMPORT PRODUCT FROM ANY SUPPORTED WEBSITE */}
      {sectionMode === 'import' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E4E6DF] rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#121A15]">
                IMPORT PRODUCT FROM ANY SUPPORTED WEBSITE
              </h2>
              <p className="text-xs text-[#525D55] mt-1">
                Paste a product URL from Alibaba, AliExpress, Amazon, eBay, Jiji Ethiopia, or any
                public supplier page. FINDIT AI retrieves permitted metadata, calculates Ethiopian
                resale margins, and prepares a listing for Admin moderation.
              </p>
            </div>

            {(!user || (user.role !== 'seller' && user.role !== 'admin')) && (
              <div className="p-4 rounded-xl bg-[#F7F7F4] border border-[#DCE0D5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-[#121A15]">
                    Seller or Admin account required to import and publish listings
                  </p>
                  <p className="text-xs text-[#525D55]">
                    Register as an independent seller or sign in to save imported product drafts.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#121A15] text-white"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSellTab}
                    className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#D8FF3E] text-[#121A15]"
                  >
                    Seller Onboarding
                  </button>
                </div>
              </div>
            )}

            {user?.role === 'seller' && !isApprovedSellerOrAdmin && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between gap-3">
                <span>
                  Your seller profile is currently <strong>{user.seller_profile?.application_status || 'incomplete'}</strong>. You can extract URL drafts now, and publishing unlocks once Admin approves your seller account.
                </span>
                <button
                  type="button"
                  onClick={onOpenSellTab}
                  className="px-3 py-1.5 rounded-lg bg-amber-900 text-white font-semibold shrink-0"
                >
                  View Status
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAnalyzeUrl();
              }}
              className="flex flex-col sm:flex-row gap-3"
            >
              <div className="relative flex-1">
                <Link2 className="w-4 h-4 text-[#6B766E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  required
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://www.ebay.com/itm/... or https://jiji.com.et/..."
                  className="w-full pl-10 pr-4 py-3 text-sm bg-[#F7F7F4] border border-[#DCE0D5] rounded-xl focus:outline-none focus:border-[#121A15]"
                />
              </div>
              <button
                type="submit"
                disabled={importingUrl || !importUrl.trim()}
                className="px-5 py-3 bg-[#121A15] text-white text-sm font-semibold rounded-xl hover:bg-[#24322A] disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
              >
                {importingUrl ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#D8FF3E]" />
                )}
                <span>{importingUrl ? 'Extracting Metadata...' : 'Analyze & Prepare Draft'}</span>
              </button>
            </form>

            {importError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {publishResultMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{publishResultMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={onOpenSellTab}
                  className="px-3 py-1 rounded bg-emerald-900 text-white font-semibold shrink-0"
                >
                  Open Seller Dashboard
                </button>
              </div>
            )}
          </div>

          {/* Editable Draft Review & One-Click Publish Form */}
          {draft && (
            <form
              onSubmit={handlePublishImported}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              <div className="lg:col-span-8 bg-white border border-[#E4E6DF] rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#ECEEE8]">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#121A15]">
                      Review &amp; Customize Listing ({draft.sourceSite})
                    </h3>
                    <p className="text-xs text-[#525D55]">{draft.extractionNotes}</p>
                  </div>
                  <a
                    href={draft.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#121A15] underline"
                  >
                    <span>Source Link</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {draft.missingFields.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <strong>Verify before publishing:</strong> The source page did not expose{' '}
                    <span className="font-mono">{draft.missingFields.join(', ')}</span> cleanly. Confirm
                    these fields below so buyers see accurate details.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Product Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">Brand</label>
                    <input
                      type="text"
                      value={editBrand}
                      onChange={(e) => setEditBrand(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">Model / SKU</label>
                    <input
                      type="text"
                      value={editModel}
                      onChange={(e) => setEditModel(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">Category *</label>
                    <select
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg bg-white"
                    >
                      {categories.map((cat) => (
                        <option key={cat.slug} value={cat.slug}>
                          {cat.name_en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">Origin</label>
                    <select
                      value={editOrigin}
                      onChange={(e) => setEditOrigin(e.target.value as ProductOrigin)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg bg-white"
                    >
                      <option value="global">Global Import / Sourced</option>
                      <option value="local">Local Ethiopian Inventory</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Selling Price ({editPriceCurrency}) *
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={editPriceCurrency}
                        onChange={(e) => setEditPriceCurrency(e.target.value as CurrencyCode)}
                        className="px-2.5 py-2 text-sm border border-[#DCE0D5] rounded-lg bg-white font-mono"
                      >
                        <option value="ETB">ETB</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                      </select>
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        value={editPriceAmount}
                        onChange={(e) => setEditPriceAmount(e.target.value)}
                        className="flex-1 px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg tabular-nums"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Wholesale Price (ETB, Optional)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editWholesaleEtb}
                      onChange={(e) => setEditWholesaleEtb(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Available Stock *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editStock}
                      onChange={(e) => setEditStock(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Minimum Order Qty (MOQ)
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editMoq}
                      onChange={(e) => setEditMoq(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Delivery Options
                    </label>
                    <input
                      type="text"
                      value={editDelivery}
                      onChange={(e) => setEditDelivery(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#121A15] mb-1">
                      Product Description *
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#DCE0D5] rounded-lg"
                    />
                  </div>
                </div>

                {/* Product Photos */}
                <div className="space-y-2.5 pt-2 border-t border-[#ECEEE8]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#121A15]">
                      Verified Product Images ({editImages.length}/6)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#F7F7F4] border border-[#DCE0D5] cursor-pointer hover:bg-[#EFF1EA]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUploadImageFile}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>

                  {editImages.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                      {editImages.map((img) => (
                        <div
                          key={img}
                          className="relative aspect-square rounded-lg overflow-hidden border border-[#DCE0D5] bg-[#F7F7F4]"
                        >
                          <img
                            src={getSafeImageUrl(img)}
                            alt="Product preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setEditImages((prev) => prev.filter((x) => x !== img))}
                            className="absolute top-1 right-1 bg-[#121A15]/85 text-white text-[10px] px-1.5 py-0.5 rounded"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="Add another verified https:// image URL..."
                      className="flex-1 px-3 py-1.5 text-xs border border-[#DCE0D5] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const safe = getSafeImageUrl(newImageUrl);
                        if (safe) {
                          setEditImages((prev) => Array.from(new Set([...prev, safe])).slice(0, 6));
                          setNewImageUrl('');
                        }
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#121A15] text-[#121A15]"
                    >
                      Add Image
                    </button>
                  </div>
                </div>

                {/* Specifications Editor */}
                <div className="space-y-2 pt-2 border-t border-[#ECEEE8]">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#121A15]">Specifications</label>
                    <button
                      type="button"
                      onClick={() => setEditSpecs((prev) => [...prev, { label: '', value: '' }])}
                      className="text-xs font-semibold text-[#121A15] underline"
                    >
                      + Add Spec
                    </button>
                  </div>
                  {editSpecs.map((spec, idx) => (
                    <div key={idx} className="flex gap-2">
                      <input
                        type="text"
                        value={spec.label}
                        placeholder="Label (e.g. Voltage)"
                        onChange={(e) =>
                          setEditSpecs((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                          )
                        }
                        className="w-1/3 px-2.5 py-1.5 text-xs border border-[#DCE0D5] rounded-lg"
                      />
                      <input
                        type="text"
                        value={spec.value}
                        placeholder="Value (e.g. 220V-240V)"
                        onChange={(e) =>
                          setEditSpecs((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                          )
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs border border-[#DCE0D5] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => setEditSpecs((prev) => prev.filter((_, i) => i !== idx))}
                        className="px-2 text-xs text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Column: Margin Calculator & One-Click Submit */}
              <div className="lg:col-span-4 space-y-4">
                <div className="bg-[#121A15] text-white rounded-2xl p-5 space-y-4">
                  <h3 className="font-display text-base font-bold">Ethiopian Resale Margin Preview</h3>
                  <dl className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#AEB8B1]">Source Price</dt>
                      <dd className="font-mono tabular-nums">
                        {draft.sourcePrice !== null
                          ? `${draft.sourcePrice} ${draft.sourceCurrency}`
                          : 'Not detected (enter retail)'}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#AEB8B1]">Est. Shipping &amp; Clearing</dt>
                      <dd className="font-mono tabular-nums">
                        {formatMoney(draft.shippingEstimateEtb, currency, rates)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#AEB8B1]">
                        Marketplace Commission ({Math.round(marginAnalysis.commRate * 100)}%)
                      </dt>
                      <dd className="font-mono tabular-nums">
                        {formatMoney(marginAnalysis.commissionEtb, currency, rates)}
                      </dd>
                    </div>
                    <div className="pt-2 border-t border-white/15 flex justify-between text-sm font-semibold">
                      <dt>Target Retail Price</dt>
                      <dd className="font-mono tabular-nums text-[#D8FF3E]">
                        {formatMoney(marginAnalysis.sellEtb, currency, rates)}
                      </dd>
                    </div>
                    {marginAnalysis.hasSourceCost && (
                      <div className="flex justify-between text-xs pt-1">
                        <dt className="text-[#AEB8B1]">Est. Net Profit / Unit</dt>
                        <dd
                          className={`font-mono tabular-nums font-semibold ${
                            marginAnalysis.netProfitEtb >= 0 ? 'text-emerald-300' : 'text-red-300'
                          }`}
                        >
                          {formatMoney(marginAnalysis.netProfitEtb, currency, rates)} (
                          {marginAnalysis.marginPct}%)
                        </dd>
                      </div>
                    )}
                  </dl>
                  <p className="text-[11px] text-[#AEB8B1] leading-relaxed">
                    {draft.resalePotentialNote}
                  </p>
                  <p className="text-[10px] text-[#8E9C92] border-t border-white/10 pt-2">
                    {draft.affiliateDisclosure}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={publishing || !isApprovedSellerOrAdmin}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#D8FF3E] text-[#121A15] font-semibold text-sm hover:brightness-95 disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {publishing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Store className="w-4 h-4" />
                  )}
                  <span>
                    {publishing
                      ? 'Submitting Listing...'
                      : user?.role === 'admin'
                        ? 'Publish Directly to FINDIT ETHIO'
                        : 'Submit to Admin Approval Queue'}
                  </span>
                </button>
              </div>
            </form>
          )}

          {/* Seller Import History */}
          {history.length > 0 && (
            <div className="bg-white border border-[#E4E6DF] rounded-2xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#121A15]">
                Your Recent URL Imports &amp; Submissions
              </h3>
              <div className="divide-y divide-[#ECEEE8] text-xs">
                {history.slice(0, 10).map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#121A15] truncate">
                        {item.product_title || item.source_url}
                      </p>
                      <p className="text-[11px] text-[#525D55]">
                        {item.source_site} · {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-[#F7F7F4] border border-[#DCE0D5]">
                        {item.product_approval_status
                          ? `Listing: ${item.product_approval_status.toUpperCase()}`
                          : item.status.toUpperCase()}
                      </span>
                      {item.status === 'draft' && (
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              hydrateDraftForm(JSON.parse(item.draft_json));
                            } catch {
                              handleAnalyzeUrl(item.source_url);
                            }
                          }}
                          className="text-[11px] font-semibold text-[#121A15] underline"
                        >
                          Resume Draft
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
