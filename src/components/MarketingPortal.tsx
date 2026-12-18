import {
  BarChart3,
  Copy,
  ExternalLink,
  Megaphone,
  Send,
  Share2,
  Sparkles,
  Tag,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatMoney, openDirectChat } from '../lib/i18n';
import type { CurrencyCode, MarketplaceUser, Product } from '../types/marketplace';

interface MarketingPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

interface Campaign {
  id: number;
  user_id: number;
  title: string;
  platform: string;
  caption_en: string;
  caption_am: string;
  product_id: number | null;
  clicks: number;
  conversions: number;
  created_at: string;
}

export function MarketingPortal({
  user,
  authToken,
  products,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: MarketingPortalProps) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(products[0] || null);
  const [customPlatform, setCustomPlatform] = useState('Telegram');
  const [generating, setGenerating] = useState(false);

  // Stats
  const [totalClicks, setTotalClicks] = useState(0);
  const [totalConversions, setTotalConversions] = useState(0);

  const fetchCampaigns = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch('/api/marketing/campaigns', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        setCampaigns(d.campaigns || []);
        setTotalClicks(d.totalClicks || 0);
        setTotalConversions(d.totalConversions || 0);
      }
    } catch {
      // ignore
    }
  }, [authToken]);

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const activeProduct = selectedProduct || products[0];
  const shareUrl = activeProduct
    ? `${window.location.origin}/?product=${activeProduct.id}`
    : window.location.origin;

  const priceFormatted = activeProduct ? formatMoney(activeProduct.price_etb, currency, rates) : '0 ETB';

  const defaultCaptionEn = activeProduct
    ? `🔥 Check out "${activeProduct.title}" on FINDIT ETHIO! Only ${priceFormatted}. Fast delivery in Addis Ababa & Ethiopia. Order now: ${shareUrl}`
    : `🔥 Discover amazing products and wholesale offers on FINDIT ETHIO! ${shareUrl}`;

  const defaultCaptionAm = activeProduct
    ? `🔥 በ FINDIT ETHIO ላይ "${activeProduct.title}" በእጅዎ ይግዙ! ዋጋው ${priceFormatted} ብቻ። ፈጣን የማድረስ አገልግሎት አለ። ይዘዙ: ${shareUrl}`
    : `🔥 ልዩ ምርቶችን እና የጅምላ ቅናሾችን በ FINDIT ETHIO ያግኙ! ${shareUrl}`;

  const [captionEn, setCaptionEn] = useState(defaultCaptionEn);
  const [captionAm, setCaptionAm] = useState(defaultCaptionAm);

  useEffect(() => {
    if (activeProduct) {
      const pStr = formatMoney(activeProduct.price_etb, currency, rates);
      const url = `${window.location.origin}/?product=${activeProduct.id}`;
      setCaptionEn(`🔥 Check out "${activeProduct.title}" on FINDIT ETHIO! Only ${pStr}. Fast delivery in Addis Ababa & Ethiopia. Order now: ${url}`);
      setCaptionAm(`🔥 በ FINDIT ETHIO ላይ "${activeProduct.title}" በእጅዎ ይግዙ! ዋጋው ${pStr} ብቻ። ፈጣን የማድረስ አገልግሎት አለ። ይዘዙ: ${url}`);
    }
  }, [activeProduct, currency, rates]);

  async function handleSaveCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title: activeProduct?.title || 'FINDIT ETHIO Showcase',
          platform: customPlatform,
          caption_en: captionEn,
          caption_am: captionAm,
          product_id: activeProduct?.id ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Campaign creation failed.');
      onNotify('Marketing campaign created and saved to Firestore!');
      fetchCampaigns();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save campaign.');
    } finally {
      setGenerating(false);
    }
  }

  function handleShare(platform: string) {
    const text = encodeURIComponent(`${captionEn}\n\n${captionAm}`);
    if (platform === 'whatsapp') {
      window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
    } else if (platform === 'telegram') {
      window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${text}`, '_blank');
    } else if (platform === 'facebook') {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`, '_blank');
    } else {
      navigator.clipboard.writeText(`${captionEn}\n\n${captionAm}`);
      onNotify('Promotional captions copied to clipboard for TikTok / social posting!');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#121A15] text-white rounded-3xl p-6 sm:p-8 border border-[#24322A] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D8FF3E]">
            <Megaphone className="w-4 h-4" />
            <span>FINDIT Growth Engine · Viral Social &amp; Ads</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            AUTOMATED MARKETING &amp; GROWTH STUDIO
          </h1>
          <p className="text-sm text-[#C4CFC8] leading-relaxed">
            Create high-converting social ads, bilingual Amharic and English promotional captions, referral links, and track campaign performance in real-time.
          </p>
        </div>

        {!authToken ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-3 bg-[#D8FF3E] text-[#121A15] rounded-xl text-xs font-bold hover:brightness-95 shrink-0"
          >
            Sign In to Launch Campaigns
          </button>
        ) : (
          <div className="bg-[#1E2A23] border border-[#2F4237] px-4 py-3 rounded-2xl text-xs space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Users className="w-4 h-4 text-[#D8FF3E]" />
              <span>Referral Code: <strong className="font-mono text-[#D8FF3E]">{user?.referral_code || 'FE-REF'}</strong></span>
            </p>
            <p className="text-[#A3B1A8]">Share your link to earn sales commissions</p>
          </div>
        )}
      </div>

      {/* Admin / User Marketing Analytics Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Total Ad Clicks</p>
          <p className="text-2xl font-display font-bold text-[#121A15] dark:text-white tabular-nums">
            {totalClicks}
          </p>
        </div>
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Sales Conversions</p>
          <p className="text-2xl font-display font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {totalConversions}
          </p>
        </div>
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Active Campaigns</p>
          <p className="text-2xl font-display font-bold text-[#121A15] dark:text-white tabular-nums">
            {campaigns.length}
          </p>
        </div>
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-1">
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Referral Bonus Rate</p>
          <p className="text-2xl font-display font-bold text-[#D8FF3E] dark:text-[#D8FF3E] tabular-nums">
            5% Net
          </p>
        </div>
      </div>

      {/* Campaign Generator Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Product Selector & Caption Generator */}
        <div className="lg:col-span-7 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
              Create Shareable Product Ad &amp; Captions
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
              Select any live product from FINDIT ETHIO to instantly generate professional marketing copy for Facebook, Telegram, WhatsApp, and TikTok.
            </p>
          </div>

          <form onSubmit={handleSaveCampaign} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Select Product to Advertise
              </label>
              <select
                value={activeProduct?.id || ''}
                onChange={(e) => {
                  const p = products.find((x) => x.id === Number(e.target.value));
                  if (p) setSelectedProduct(p);
                }}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({formatMoney(p.price_etb, currency, rates)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Target Platform
              </label>
              <select
                value={customPlatform}
                onChange={(e) => setCustomPlatform(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              >
                <option value="Telegram">Telegram Channel / Group</option>
                <option value="WhatsApp">WhatsApp Status / Broadcast</option>
                <option value="Facebook">Facebook Marketplace / Feed</option>
                <option value="TikTok">TikTok Video Caption</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                English Promotional Caption
              </label>
              <textarea
                rows={3}
                value={captionEn}
                onChange={(e) => setCaptionEn(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Amharic Promotional Caption (አማርኛ)
              </label>
              <textarea
                rows={3}
                value={captionAm}
                onChange={(e) => setCaptionAm(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleShare('whatsapp')}
                className="flex-1 py-2.5 px-4 bg-[#1FA855] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-95"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() => handleShare('telegram')}
                className="flex-1 py-2.5 px-4 bg-[#229ED9] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-95"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Share Telegram</span>
              </button>
              <button
                type="button"
                onClick={() => handleShare('facebook')}
                className="flex-1 py-2.5 px-4 bg-[#1877F2] text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-95"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Facebook</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full py-3 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Sparkles className="w-4 h-4 text-[#D8FF3E] dark:text-[#121A15]" />
              <span>{generating ? 'Saving Campaign...' : 'Save Campaign to Firestore'}</span>
            </button>
          </form>
        </div>

        {/* Right: Ad Card Preview */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white">
              Social Ad Visual Preview
            </h3>

            {activeProduct && (
              <div className="border border-[#E4E6DF] dark:border-[#24322A] rounded-xl overflow-hidden bg-[#F7F7F4] dark:bg-[#0D1310] shadow-sm">
                <div className="aspect-[16/10] bg-[#EAECE3] dark:bg-[#1A2620] relative flex items-center justify-center overflow-hidden">
                  {activeProduct.image_url ? (
                    <img
                      src={activeProduct.image_url}
                      alt={activeProduct.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-3xl">{activeProduct.emoji || '📦'}</span>
                  )}
                  <span className="absolute top-2.5 left-2.5 bg-[#121A15] text-[#D8FF3E] text-[10px] font-mono px-2 py-0.5 rounded font-bold">
                    FINDIT ETHIO
                  </span>
                </div>
                <div className="p-4 space-y-2">
                  <p className="font-semibold text-xs text-[#121A15] dark:text-white truncate">
                    {activeProduct.title}
                  </p>
                  <p className="text-sm font-bold font-mono text-emerald-700 dark:text-emerald-400">
                    {formatMoney(activeProduct.price_etb, currency, rates)}
                  </p>
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] line-clamp-2">
                    {activeProduct.description}
                  </p>
                  <div className="pt-2 flex items-center justify-between text-[10px] font-mono text-[#5C665F] dark:text-[#A3B1A8]">
                    <span>{activeProduct.city}, Ethiopia</span>
                    <span className="text-[#121A15] dark:text-[#D8FF3E] font-bold">Direct Link Attached</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#121A15] dark:text-white flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#D8FF3E]" />
              <span>Active Discount Promos</span>
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-[#121A15] dark:text-white">SELAM10</p>
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">10% off any order over 1,000 ETB</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText('SELAM10');
                    onNotify('Promo code SELAM10 copied!');
                  }}
                  className="p-1.5 rounded-lg bg-white dark:bg-[#1A2620] border border-[#DCE0D5] dark:border-[#24322A]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between">
                <div>
                  <p className="font-mono font-bold text-[#121A15] dark:text-white">ADDISFREE</p>
                  <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">Free Addis Ababa delivery on orders over 1,500 ETB</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText('ADDISFREE');
                    onNotify('Promo code ADDISFREE copied!');
                  }}
                  className="p-1.5 rounded-lg bg-white dark:bg-[#1A2620] border border-[#DCE0D5] dark:border-[#24322A]"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
