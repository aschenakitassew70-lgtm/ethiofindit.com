import { Check, Copy, Eye, EyeOff, Layers, Palette, RotateCcw, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { ItemsDesignAssetPack, LanguageCode, Product } from '../types/marketplace';

interface ItemsDesignAgentCornerProps {
  product: Product;
  language?: LanguageCode;
  activeAssets: ItemsDesignAssetPack | null;
  previewEnabled: boolean;
  onTogglePreview: (enabled: boolean) => void;
  onAssetsGenerated: (assets: ItemsDesignAssetPack | null) => void;
  onNotify: (msg: string) => void;
}

export function svgToSafeDataUri(svgMarkup: string): string {
  if (!svgMarkup || !svgMarkup.trim().startsWith('<svg')) return '';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup.trim())}`;
}

export function ItemsDesignAgentCorner({
  product,
  language = 'en',
  activeAssets,
  previewEnabled,
  onTogglePreview,
  onAssetsGenerated,
  onNotify,
}: ItemsDesignAgentCornerProps) {
  const [open, setOpen] = useState(false);
  const [directive, setDirective] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'mask' | 'badge' | 'icons' | 'texture'>('mask');
  const isAm = language === 'am';

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/items-design-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productTitle: product.title,
          productTitleAm: product.title_am,
          categoryName: product.category_name || product.category_slug,
          originType: product.origin_type,
          city: product.city,
          brand: product.brand,
          tag: product.tag,
          priceEtb: product.price_etb,
          moq: product.moq,
          wholesalePriceEtb: product.wholesale_price_etb,
          styleDirective: directive.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not generate visual assets.');
        return;
      }
      if (data.assets) {
        onAssetsGenerated(data.assets as ItemsDesignAssetPack);
        onTogglePreview(true);
        onNotify(isAm ? 'የSVG እና CSS ምስል ሀብቶች ተፈጥረዋል!' : 'Custom SVG & CSS visual assets generated.');
      }
    } catch {
      setError('Network error reaching the Graphic Design AI Agent.');
    } finally {
      setLoading(false);
    }
  }

  async function copyText(key: string, text: string, label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify(`Copied ${label}`);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? '' : curr)), 2000);
    } catch {
      onNotify(`Unable to copy ${label}`);
    }
  }

  return (
    <div className="absolute top-[70px] right-4 sm:right-6 z-20 flex flex-col items-end pointer-events-none">
      {/* Right-Side Top-Corner Independent Studio Launcher */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        {activeAssets && (
          <button
            type="button"
            onClick={() => onTogglePreview(!previewEnabled)}
            title={previewEnabled ? 'Hide generated SVG/CSS overlay' : 'Preview generated SVG/CSS overlay'}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border shadow-sm backdrop-blur-md transition-colors ${
              previewEnabled
                ? 'bg-[#C59B38] text-[#0C120F] border-[#0F291E]/30'
                : 'bg-[#FAF8F3]/95 dark:bg-[#131B17]/95 text-[#0F291E] dark:text-[#E2BC5B] border-[#DDD5C4] dark:border-[#24342C]'
            }`}
          >
            {previewEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{previewEnabled ? 'Assets On' : 'Assets Off'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Open Items Page UI/UX Graphic Design AI Agent"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] border border-[#C59B38]/45 shadow-lg hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors"
        >
          <Palette className="w-3.5 h-3.5 text-[#E2BC5B] dark:text-[#0C120F] shrink-0" />
          <span>{isAm ? 'UI/UX ዲዛይን AI' : 'Graphic Design AI'}</span>
        </button>
      </div>

      {/* Independent Floating Studio Panel (never mutates core grid layout) */}
      {open && (
        <div
          role="region"
          aria-label="Items Page Graphic Design AI Studio"
          className="pointer-events-auto mt-2 w-[310px] sm:w-[360px] max-h-[70vh] overflow-y-auto bg-[#FAF8F3] dark:bg-[#101814] text-[#161A18] dark:text-[#FAF8F3] border border-[#C59B38]/45 dark:border-[#2A3E34] rounded-2xl shadow-2xl p-4 space-y-3.5 text-xs"
        >
          <div className="flex items-start justify-between gap-2 border-b border-[#E3DDD0] dark:border-[#24342C] pb-2.5">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                Items Page · Independent Visual Studio
              </p>
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm ? 'SVG እና CSS ምስል ዲዛይን AI' : 'UI/UX SVG & CSS Asset Agent'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Graphic Design AI Studio"
              className="p-1 rounded-lg hover:bg-[#EFEAE0] dark:hover:bg-[#1C2822]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[11px] text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">
            Scoped strictly to custom SVG &amp; CSS visual assets for this item: organic image masks, floating callout badges, cohesive feature icons, and subtle brand textures.
          </p>

          <form onSubmit={handleGenerate} className="space-y-2">
            <input
              type="text"
              value={directive}
              onChange={(e) => setDirective(e.target.value)}
              placeholder="Optional mood (e.g. Ethiopian tibeb contour, clean gold seal)"
              className="w-full px-3 py-2 text-xs bg-white dark:bg-[#17221C] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:opacity-95 disabled:opacity-50 transition-opacity"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{loading ? 'Synthesizing SVG/CSS...' : activeAssets ? 'Regenerate Assets' : 'Generate SVG & CSS'}</span>
              </button>
              {activeAssets && (
                <button
                  type="button"
                  onClick={() => {
                    onAssetsGenerated(null);
                    onTogglePreview(false);
                  }}
                  title="Clear generated overlay assets"
                  className="p-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] bg-white dark:bg-[#17221C] text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[11px] text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {activeAssets && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#0F291E] dark:text-[#E2BC5B] truncate">
                  {activeAssets.aestheticName}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {[activeAssets.palette.primary, activeAssets.palette.accent, activeAssets.palette.surface].map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              {/* 4 Strict Asset Scope Tabs */}
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#EFEAE0] dark:bg-[#17221C] rounded-xl text-[10px] font-semibold">
                {(
                  [
                    ['mask', 'Mask'],
                    ['badge', 'Badge'],
                    ['icons', 'Icons'],
                    ['texture', 'Texture'],
                  ] as const
                ).map(([tabKey, tabLabel]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    className={`py-1.5 rounded-lg transition-colors ${
                      activeTab === tabKey
                        ? 'bg-white dark:bg-[#0F291E] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs'
                        : 'text-[#5A635D] dark:text-[#98A69D]'
                    }`}
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>

              {activeTab === 'mask' && (
                <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-[#17221C] border border-[#E3DDD0] dark:border-[#24342C]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#C59B38]" />
                      <span>{activeAssets.organicImageMask.label}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'mask-css',
                          `clip-path: ${activeAssets.organicImageMask.clipPathCss};\n${activeAssets.organicImageMask.containerCss}`,
                          'Mask CSS'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                    >
                      {copiedKey === 'mask-css' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>Copy CSS</span>
                    </button>
                  </div>
                  {activeAssets.organicImageMask.maskSvg && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <img
                        src={svgToSafeDataUri(activeAssets.organicImageMask.maskSvg)}
                        alt={activeAssets.organicImageMask.label}
                        className="w-20 h-14 object-contain rounded-lg bg-[#FAF8F3] dark:bg-[#0F291E] p-1 border border-[#E3DDD0] dark:border-[#24342C]"
                      />
                      <button
                        type="button"
                        onClick={() => copyText('mask-svg', activeAssets.organicImageMask.maskSvg, 'Mask SVG')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F3EFE6] dark:bg-[#0F291E] text-[10px] font-semibold"
                      >
                        {copiedKey === 'mask-svg' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>Copy SVG</span>
                      </button>
                    </div>
                  )}
                  <pre className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1410] text-[10px] font-mono overflow-x-auto text-[#36413A] dark:text-[#C7D2CC]">
                    {`clip-path: ${activeAssets.organicImageMask.clipPathCss};`}
                  </pre>
                </div>
              )}

              {activeTab === 'badge' && (
                <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-[#17221C] border border-[#E3DDD0] dark:border-[#24342C]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{activeAssets.floatingCalloutBadge.title}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copyText('badge-svg', activeAssets.floatingCalloutBadge.svgMarkup, 'Badge SVG')}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                      >
                        {copiedKey === 'badge-svg' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('badge-css', activeAssets.floatingCalloutBadge.positioningCss, 'Badge CSS')}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                      >
                        {copiedKey === 'badge-css' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>CSS</span>
                      </button>
                    </div>
                  </div>
                  {activeAssets.floatingCalloutBadge.svgMarkup && (
                    <div className="p-2.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1410] flex items-center justify-center border border-[#E3DDD0] dark:border-[#24342C]">
                      <img
                        src={svgToSafeDataUri(activeAssets.floatingCalloutBadge.svgMarkup)}
                        alt={activeAssets.floatingCalloutBadge.title}
                        className="max-h-12 w-auto object-contain"
                      />
                    </div>
                  )}
                  <p className="text-[10px] text-[#5A635D] dark:text-[#A9B4AD]">
                    {activeAssets.floatingCalloutBadge.subtitle}
                  </p>
                </div>
              )}

              {activeTab === 'icons' && (
                <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-[#17221C] border border-[#E3DDD0] dark:border-[#24342C]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Cohesive Feature Icons ({activeAssets.featureIcons.length})</span>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          'icons-all',
                          activeAssets.featureIcons.map((i) => `<!-- ${i.label} -->\n${i.svgMarkup}`).join('\n\n'),
                          'Feature Icons SVG'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                    >
                      {copiedKey === 'icons-all' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>Copy All SVG</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {activeAssets.featureIcons.map((ic) => (
                      <button
                        key={ic.id}
                        type="button"
                        onClick={() => copyText(`icon-${ic.id}`, ic.svgMarkup, `${ic.label} SVG`)}
                        className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1410] border border-[#E3DDD0] dark:border-[#24342C] flex flex-col items-center gap-1.5 hover:border-[#C59B38] transition-colors"
                      >
                        <img
                          src={svgToSafeDataUri(ic.svgMarkup)}
                          alt={ic.label}
                          className="w-7 h-7 object-contain"
                        />
                        <span className="text-[10px] font-medium text-center line-clamp-1">{ic.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'texture' && (
                <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-[#17221C] border border-[#E3DDD0] dark:border-[#24342C]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{activeAssets.backgroundTexture.name}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copyText('tex-svg', activeAssets.backgroundTexture.svgPatternMarkup, 'Texture SVG')
                        }
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                      >
                        {copiedKey === 'tex-svg' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>SVG</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('tex-css', activeAssets.backgroundTexture.cssSnippet, 'Texture CSS')}
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]"
                      >
                        {copiedKey === 'tex-css' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>CSS</span>
                      </button>
                    </div>
                  </div>
                  {activeAssets.backgroundTexture.svgPatternMarkup && (
                    <div
                      className="h-14 rounded-lg border border-[#E3DDD0] dark:border-[#24342C] bg-[#FAF8F3] dark:bg-[#0D1410]"
                      style={{
                        backgroundImage: `url("${svgToSafeDataUri(activeAssets.backgroundTexture.svgPatternMarkup)}")`,
                        backgroundRepeat: 'repeat',
                        backgroundSize: '48px 48px',
                      }}
                    />
                  )}
                  <pre className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1410] text-[10px] font-mono overflow-x-auto text-[#36413A] dark:text-[#C7D2CC]">
                    {activeAssets.backgroundTexture.cssSnippet}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
