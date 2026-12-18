import { Download, Palette, Plus, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '../../lib/i18n';
import type { CreatorAssetItem } from '../../types/globalPlatform';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditCreatorPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

const STUDIO_THEMES = [
  { id: 'ethio-gold', name: 'Abyssinia Emerald & Gold', bg: '#0F291E', accent: '#C59B38', text: '#FAF8F3' },
  { id: 'obsidian', name: 'Midnight Tech Obsidian', bg: '#0C120F', accent: '#00F0A8', text: '#FFFFFF' },
  { id: 'terracotta', name: 'Addis Heritage Warmth', bg: '#2C1E14', accent: '#E5B94C', text: '#FAF8F3' },
];

export function FinditCreatorPortal({
  authToken,
  language,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: FinditCreatorPortalProps) {
  const isAm = language === 'am';
  const [assets, setAssets] = useState<CreatorAssetItem[]>([]);
  const [headline, setHeadline] = useState('FINDIT ETHIO CREATOR');
  const [subline, setSubline] = useState('Addis Ababa · Verified Brand & Tech');
  const [badgeText, setBadgeText] = useState('2026 EDITION');
  const [themeId, setThemeId] = useState('ethio-gold');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [assetType, setAssetType] = useState<'logo_brand' | 'photo' | 'audio' | 'stock_video' | 'template' | 'brand_collab'>('template');
  const [assetTitle, setAssetTitle] = useState('');
  const [assetPrice, setAssetPrice] = useState('0');
  const [assetDesc, setAssetDesc] = useState('');
  const [showPublish, setShowPublish] = useState(false);

  const activeTheme = STUDIO_THEMES.find((t) => t.id === themeId) || STUDIO_THEMES[0];

  async function loadAssets() {
    const res = await fetch('/api/global/creator/assets');
    if (res.ok) {
      const d = await res.json();
      setAssets(d.assets || []);
    }
  }

  useEffect(() => {
    loadAssets();
  }, []);

  function downloadSvg() {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `findit-creator-graphic-${Date.now()}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded crisp SVG vector graphic!');
  }

  function downloadPng() {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, 1280, 720);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `findit-thumbnail-${Date.now()}.png`;
        a.click();
        onNotify('Exported 1280x720 HD PNG thumbnail!');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  async function handlePublishAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/creator/assets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        asset_type: assetType,
        title: assetTitle,
        price_etb: Number(assetPrice) || 0,
        description: assetDesc,
        preview_palette: `${activeTheme.bg}:${activeTheme.accent}`,
      }),
    });
    if (res.ok) {
      onNotify('Creator asset published to FINDIT CREATOR!');
      setShowPublish(false);
      setAssetTitle('');
      setAssetDesc('');
      loadAssets();
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Palette className="w-4 h-4" />
            <span>DIVISION H · FINDIT CREATOR STUDIO &amp; MEDIA MARKETPLACE</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የፈጣሪዎች ዲዛይን ስቱዲዮ እና የሚዲያ ገበያ' : 'Thumbnail & Logo Studio, Stock Media & Brand Collabs'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Design crisp 1280x720 thumbnails &amp; brand graphics directly in your browser with instant SVG/PNG export, or browse licensed Ethiopian creative packs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPublish((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showPublish ? 'Close Form' : 'Publish Asset / Collab'}</span>
        </button>
      </div>

      {showPublish && (
        <form
          onSubmit={handlePublishAsset}
          className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-6 space-y-3"
        >
          <h2 className="font-display text-lg font-bold">Publish Creator Asset or Brand Collaboration Brief</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value as any)}
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              <option value="logo_brand">Logo &amp; Brand Pack</option>
              <option value="photo">Photography Pack</option>
              <option value="audio">Audio &amp; Music Pack</option>
              <option value="stock_video">Stock Video Clips</option>
              <option value="template">Design Template</option>
              <option value="brand_collab">Brand Collaboration Brief</option>
            </select>
            <input
              required
              value={assetTitle}
              onChange={(e) => setAssetTitle(e.target.value)}
              placeholder="Asset / Collab Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              type="number"
              min={0}
              value={assetPrice}
              onChange={(e) => setAssetPrice(e.target.value)}
              placeholder="Price ETB (0 = Free / Open)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <textarea
            required
            rows={2}
            value={assetDesc}
            onChange={(e) => setAssetDesc(e.target.value)}
            placeholder="Describe formats, license rights, or collaboration terms..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
          >
            Publish Asset
          </button>
        </form>
      )}

      {/* Live Browser Thumbnail & Logo Studio */}
      <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5 space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C59B38]" />
            <span>Live Browser Graphic &amp; Thumbnail Studio</span>
          </h2>
          <div>
            <label className="block text-xs font-semibold mb-1">Main Headline</label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Subtitle</label>
            <input
              value={subline}
              onChange={(e) => setSubline(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold mb-1">Tagline</label>
              <input
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Brand Palette</label>
              <select
                value={themeId}
                onChange={(e) => setThemeId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                {STUDIO_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={downloadPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export HD PNG (1280×720)</span>
            </button>
            <button
              type="button"
              onClick={downloadSvg}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Vector SVG</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl overflow-hidden border border-[#DDD5C4] dark:border-[#24342C] shadow-md">
            <svg
              ref={svgRef}
              viewBox="0 0 1280 720"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-auto block"
            >
              <rect width="1280" height="720" fill={activeTheme.bg} />
              <circle cx="1120" cy="140" r="240" fill={activeTheme.accent} fillOpacity="0.14" />
              <circle cx="140" cy="640" r="200" fill={activeTheme.accent} fillOpacity="0.1" />
              <rect
                x="64"
                y="64"
                width="1152"
                height="592"
                rx="32"
                fill="none"
                stroke={activeTheme.accent}
                strokeOpacity="0.4"
                strokeWidth="3"
              />
              <text
                x="110"
                y="175"
                fill={activeTheme.accent}
                fontSize="28"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {badgeText.toUpperCase()}
              </text>
              <text
                x="110"
                y="340"
                fill={activeTheme.text}
                fontSize="68"
                fontFamily="sans-serif"
                fontWeight="bold"
              >
                {headline.slice(0, 26)}
              </text>
              <text
                x="110"
                y="420"
                fill={activeTheme.text}
                fillOpacity="0.82"
                fontSize="34"
                fontFamily="sans-serif"
              >
                {subline.slice(0, 52)}
              </text>
              <rect x="110" y="510" width="280" height="8" rx="4" fill={activeTheme.accent} />
            </svg>
          </div>
        </div>
      </div>

      {/* Asset Marketplace Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {assets.map((a) => {
          const [bgColor, accentColor] = (a.preview_palette || '#0F291E:#C59B38').split(':');
          return (
            <div
              key={a.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div
                className="h-28 p-4 flex flex-col justify-between text-white"
                style={{ backgroundColor: bgColor || '#0F291E' }}
              >
                <span
                  className="text-[10px] font-mono uppercase font-bold"
                  style={{ color: accentColor || '#C59B38' }}
                >
                  {a.asset_type.replace('_', ' ')}
                </span>
                <p className="font-display text-sm font-bold line-clamp-2">{isAm && a.title_am ? a.title_am : a.title}</p>
              </div>
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#5A635D]">{a.creator_name}</p>
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] line-clamp-3">{a.description}</p>
                </div>
                <div className="pt-2 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                    {a.price_etb === 0 ? 'OPEN / BRIEF' : formatMoney(a.price_etb, currency, rates)}
                  </span>
                  <span className="text-[11px] text-[#5A635D]">{a.license_summary}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
