import {
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe,
  Layers,
  MapPin,
  Phone,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { DiscoveryItem } from '../types/discovery';
import type { CurrencyCode, LanguageCode } from '../types/marketplace';

interface DiscoveryDetailModalProps {
  item: DiscoveryItem | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onClose: () => void;
  onSelectDiscovery: (item: DiscoveryItem) => void;
  onSearchItem: (query: string) => void;
  onSellOnFindit: (suggestedItem: DiscoveryItem) => void;
  onNotify: (msg: string) => void;
}

export function DiscoveryDetailModal({
  item,
  language,
  currency,
  rates,
  onClose,
  onSelectDiscovery,
  onSearchItem,
  onSellOnFindit,
  onNotify,
}: DiscoveryDetailModalProps) {
  const [similar, setSimilar] = useState<DiscoveryItem[]>([]);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (!item) {
      setSimilar([]);
      return;
    }
    fetch(`/api/discovery/items/${encodeURIComponent(item.slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { similar?: DiscoveryItem[] } | null) => {
        if (d?.similar) setSimilar(d.similar);
      })
      .catch(() => {});
  }, [item]);

  if (!item) return null;

  const isAm = language === 'am';
  const hasPrice = item.price_etb !== null && item.price_etb > 0;
  const priceDisplay = hasPrice
    ? formatMoney(item.price_etb as number, currency, rates)
    : 'Price not published by source';

  const trackOutboundClick = () => {
    fetch(`/api/discovery/items/${item.id}/click`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).catch(() => {});
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/discovery/${encodeURIComponent(item.slug)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: item.title,
          text: `${item.title} (${priceDisplay}) — Found on FINDIT ETHIO`,
          url: shareUrl,
        });
        return;
      } catch {
        // fallback copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      onNotify('Discovery link copied to clipboard!');
    } catch {
      onNotify(shareUrl);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#131B17] border border-[#DFD7C4] dark:border-[#26362E] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Top Attribution Bar */}
        <div className="px-5 py-3.5 bg-[#0F291E] dark:bg-[#0B140F] text-[#FAF8F3] flex items-center justify-between gap-3 border-b border-[#C59B38]/30 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-[#E2BC5B] shrink-0" />
            <span className="text-xs font-bold tracking-wide text-[#E2BC5B] uppercase truncate">
              Today&apos;s Finds · {item.department_name}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close discovery details"
            className="p-1.5 rounded-lg hover:bg-white/10 text-[#FAF8F3]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Strict External Source Disclaimer */}
          <div className="bg-[#FAF5E6] dark:bg-[#1D1910] border border-[#DEC98F] dark:border-[#3D331B] rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-[#5B4712] dark:text-[#E9D08B]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">External Public Discovery:</span> This listing was discovered from{' '}
              <span className="font-semibold underline">{item.source_name}</span> ({item.source_domain}). It is not owned or fulfilled by FINDIT ETHIO directly — verify availability and payment terms directly on the original seller website.
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-5">
              {item.image_url && !imgFailed ? (
                <img
                  src={item.image_url}
                  alt={item.title}
                  onError={() => setImgFailed(true)}
                  className="w-full h-64 sm:h-72 object-cover rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#F4F1EA]"
                />
              ) : (
                <div className="w-full h-64 sm:h-72 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#F4F1EA] dark:bg-[#0D1410] flex flex-col items-center justify-center p-6 text-center">
                  <Globe className="w-10 h-10 text-[#9E7823] dark:text-[#E2BC5B] mb-2" />
                  <p className="text-sm font-semibold text-[#0F291E] dark:text-[#FAF8F3]">{item.source_name}</p>
                  <p className="text-xs font-mono text-[#657069] dark:text-[#98A69D] mt-1">{item.source_domain}</p>
                </div>
              )}
            </div>

            <div className="md:col-span-7 flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {item.source_verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified Source (HTTP {item.http_status})</span>
                  </span>
                )}
                {item.listing_type === 'digital' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold">
                    <Layers className="w-3 h-3" />
                    <span>Digital Product</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-[#5A635D] dark:text-[#98A69D]">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{item.location}</span>
                </span>
              </div>

              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#161A18] dark:text-[#FAF8F3] leading-snug">
                {isAm && item.title_am ? item.title_am : item.title}
              </h2>

              <div className="flex flex-wrap items-baseline gap-3 py-2 border-y border-[#ECE6DA] dark:border-[#24342C]">
                <span className="font-mono text-2xl font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                  {priceDisplay}
                </span>
                {hasPrice && item.price_currency !== currency && (
                  <span className="text-xs text-[#657069] dark:text-[#98A69D] font-mono">
                    Source: {item.price_amount?.toLocaleString('en-US')} {item.price_currency}
                  </span>
                )}
              </div>

              <p className="text-sm text-[#39423D] dark:text-[#C5D0C9] leading-relaxed">
                {item.description}
              </p>

              {/* Verified Details & Specs */}
              <div className="grid grid-cols-2 gap-2 text-xs bg-[#FAF8F2] dark:bg-[#0E1511] border border-[#E6DFCE] dark:border-[#24342C] rounded-xl p-3">
                <div>
                  <span className="text-[#657069] dark:text-[#98A69D] block">Seller / Publisher</span>
                  <span className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">
                    {item.seller_name || item.source_name}
                  </span>
                </div>
                <div>
                  <span className="text-[#657069] dark:text-[#98A69D] block">Freshness</span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {item.freshness_label}
                  </span>
                </div>
                {item.specs.slice(0, 4).map((s, idx) => (
                  <div key={idx}>
                    <span className="text-[#657069] dark:text-[#98A69D] block">{s.label}</span>
                    <span className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">{s.value}</span>
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={trackOutboundClick}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold hover:opacity-90 whitespace-nowrap"
                >
                  <span>Open original seller listing</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {item.seller_contact && (
                  <a
                    href={`tel:${item.seller_contact.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Contact seller ({item.seller_contact})</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => onSearchItem(item.title)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D8CEB8] dark:border-[#2B3B32] text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#F3EFE4] dark:hover:bg-[#1E2B24] whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search this item</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D8CEB8] dark:border-[#2B3B32] text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] hover:bg-[#F3EFE4] dark:hover:bg-[#1E2B24] whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share item</span>
                </button>
              </div>
            </div>
          </div>

          {/* Merchant Conversion Banner */}
          <div className="bg-[#0F291E] dark:bg-[#162820] text-[#FAF8F3] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#C59B38]/40">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#E2BC5B]">
                <Store className="w-3.5 h-3.5" />
                <span>Supplier &amp; Merchant Opportunity</span>
              </div>
              <p className="text-sm font-semibold">
                Stock or deliver products like &ldquo;{item.title.slice(0, 60)}&rdquo; in Ethiopia?
              </p>
              <p className="text-xs text-[#C7D2CC]">
                Publish direct ETB inventory with Telebirr, Chapa, or Cash on Delivery buyer orders.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSellOnFindit(item)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold hover:brightness-95 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>SELL THIS ON FINDIT ETHIO — REGISTER FREE</span>
            </button>
          </div>

          {/* Similar Discoveries */}
          {similar.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                Similar Today&apos;s Finds in {item.department_name}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {similar.map((sim) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => onSelectDiscovery(sim)}
                    className="text-left p-3 rounded-xl border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F2] dark:bg-[#0E1511] hover:border-[#C59B38] transition-colors space-y-1"
                  >
                    <div className="text-[10px] font-bold text-[#8B6816] dark:text-[#E2BC5B] truncate">
                      {sim.source_name}
                    </div>
                    <div className="text-xs font-semibold text-[#161A18] dark:text-[#FAF8F3] line-clamp-2">
                      {sim.title}
                    </div>
                    <div className="font-mono text-[11px] font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                      {sim.price_etb !== null && sim.price_etb > 0
                        ? formatMoney(sim.price_etb, currency, rates)
                        : 'Price not published'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
