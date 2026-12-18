import { ArrowUpRight, Bookmark, Eye, MapPin, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

interface PinItem {
  id: string;
  board: 'living' | 'fashion' | 'terroir' | 'tech';
  titleEn: string;
  titleAm: string;
  subtitleEn: string;
  subtitleAm: string;
  location: string;
  startingEtb: number;
  aspectClass: string;
  imageUrl: string;
  searchKeyword: string;
  categorySlug: string;
}

const EDITORIAL_PINS: PinItem[] = [
  {
    id: 'pin-habesha-couture',
    board: 'fashion',
    titleEn: 'Handwoven Tibeb & Artisanal Leather Edit',
    titleAm: 'በእጅ የተሸመነ ጥበብ እና የቆዳ ቦርሳ',
    subtitleEn: 'Contemporary Ethiopian cotton weave paired with vegetable-tanned tote & hammered brass.',
    subtitleAm: 'ዘመናዊ የኢትዮጵያ የጥጥ ጥበብ ከተፈጥሮ ቆዳ ቦርሳ እና የወርቅ ጌጣጌጥ ጋር።',
    location: 'Bole · Addis Ababa',
    startingEtb: 4800,
    aspectClass: 'aspect-[3/4]',
    imageUrl: '/src/assets/images/pinterest_fashion_habesha_1796929645578.jpg',
    searchKeyword: 'Habesha',
    categorySlug: 'fashion-clothing',
  },
  {
    id: 'pin-bole-living',
    board: 'living',
    titleEn: 'Sunlit Bole Bouclé & Ethiopian Walnut Salon',
    titleAm: 'ዘመናዊ የሳሎን ሶፋ እና የዋልነት ጠረጴዛ',
    subtitleEn: 'Sculpted cream linen sofa styled with hand-loomed cotton throws and travertine ceramics.',
    subtitleAm: 'በተፈጥሮ ብርሃን የተሞላ ሳሎን ከዘመናዊ ሶፋ እና በእጅ ከተሸመነ ጋቢ ጋር።',
    location: 'Kazanchis · Addis Ababa',
    startingEtb: 68500,
    aspectClass: 'aspect-[3/4]',
    imageUrl: '/src/assets/images/pinterest_interior_sofa_1796929646231.jpg',
    searchKeyword: 'Sofa',
    categorySlug: 'furniture-interior',
  },
  {
    id: 'pin-tech-desk',
    board: 'tech',
    titleEn: 'Minimalist Flagship Tech & Creator Desk',
    titleAm: 'ዘመናዊ ስልክ፣ ላፕቶፕ እና የስራ ጠረጴዛ',
    subtitleEn: 'Verified titanium smartphones, brushed aluminum ultrabooks, and studio headphones with warranty.',
    subtitleAm: 'ዋስትና ያላቸው ኦሪጅናል ስማርት ስልኮች፣ ላፕቶፖች እና የጆሮ ማዳመጫዎች።',
    location: 'Bole Medhanialem · Addis Ababa',
    startingEtb: 45000,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/flagship_creator_studio_1797349663524.jpg',
    searchKeyword: 'iPhone',
    categorySlug: 'smartphones-accessories',
  },
  {
    id: 'pin-coffee-honey',
    board: 'terroir',
    titleEn: 'Highland White Honey & Yirgacheffe Reserve',
    titleAm: 'የአርባምንጭ ነጭ ማር እና የይርጋጨፌ ቡና',
    subtitleEn: 'Single-origin Grade 1 roasted beans beside cold-extracted highland blossom white honey.',
    subtitleAm: 'ደረጃ 1 የይርጋጨፌ ቡና ከንጹህ የደጋ ነጭ ማር ጋር በቀጥታ ከአምራቾች።',
    location: 'Yirgacheffe & Arba Minch',
    startingEtb: 1450,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/flagship_artisan_atelier_1797349663346.jpg',
    searchKeyword: 'Honey',
    categorySlug: 'coffee-spices',
  },
  {
    id: 'pin-ev-architecture',
    board: 'tech',
    titleEn: 'Zero-Emission Electric SUV & Villa Lifestyle',
    titleAm: 'የኤሌክትሪክ SUV መኪኖች እና ዘመናዊ ቪላዎች',
    subtitleEn: 'Ready-for-handover electric SUVs and architectural residences across Addis Ababa.',
    subtitleAm: 'በአዲስ አበባ ለርክክብ ዝግጁ የሆኑ ዘመናዊ የኤሌክትሪክ መኪኖች እና መኖሪያ ቤቶች።',
    location: 'CMC & Bole · Addis Ababa',
    startingEtb: 2950000,
    aspectClass: 'aspect-[16/10]',
    imageUrl: '/src/assets/images/flagship_mobility_ev_1797349662859.jpg',
    searchKeyword: 'EV',
    categorySlug: 'vehicles',
  },
  {
    id: 'pin-rift-wine',
    board: 'terroir',
    titleEn: 'Rift Valley Reserve Cellar & Tasting Pour',
    titleAm: 'የስምጥ ሸለቆ ወይን እና ልዩ ምርቶች',
    subtitleEn: 'Estate-bottled Ethiopian red reserve curated for hospitality and international export.',
    subtitleAm: 'በዓለም አቀፍ ደረጃ የተመረተ የስምጥ ሸለቆ ሪዘርቭ ቀይ ወይን።',
    location: 'Ziway · Rift Valley',
    startingEtb: 2200,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/market_rift_valley_wine_1796057889393.jpg',
    searchKeyword: 'Wine',
    categorySlug: 'coffee-spices',
  },
  {
    id: 'pin-craft-ceramics',
    board: 'living',
    titleEn: 'Artisanal Jebena, Basketry & Woven Craft',
    titleAm: 'የኢትዮጵያ የእጅ ጥበብ እና ባህላዊ ዕቃዎች',
    subtitleEn: 'Hand-thrown clay jebena sets, mesob weaves, and heirloom tabletop decor.',
    subtitleAm: 'በጥንቃቄ የተሰሩ ጀበናዎች፣ መሶቦች እና የቤት ማስዋቢያ የእጅ ጥበብ ሥራዎች።',
    location: 'Shiromeda · Addis Ababa',
    startingEtb: 1850,
    aspectClass: 'aspect-[4/3]',
    imageUrl: '/src/assets/images/ethio_craft_editorial_1795690435727.jpg',
    searchKeyword: 'Jebena',
    categorySlug: 'art-handmade',
  },
  {
    id: 'pin-global-pavilion',
    board: 'living',
    titleEn: 'Global Commerce Pavilion & Verified Estates',
    titleAm: 'የተረጋገጡ አፓርታማዎች እና ዓለም አቀፍ ገበያ',
    subtitleEn: 'Turnkey apartments, verified offices, and direct cross-border commercial procurement.',
    subtitleAm: 'ግልጽ የብር ዋጋ ያላቸው የተረጋገጡ ዘመናዊ አፓርታማዎች እና የንግድ አቅርቦቶች።',
    location: 'Old Airport · Addis Ababa',
    startingEtb: 8500000,
    aspectClass: 'aspect-[16/10]',
    imageUrl: '/src/assets/images/flagship_global_superhub_1797349662764.jpg',
    searchKeyword: 'Apartment',
    categorySlug: 'real-estate',
  },
];

interface PinterestEditorialShowcaseProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onExploreLook: (searchKeyword: string, categorySlug: string) => void;
  onNotify?: (msg: string) => void;
}

export function PinterestEditorialShowcase({
  language,
  currency,
  rates,
  products,
  onSelectProduct,
  onExploreLook,
  onNotify,
}: PinterestEditorialShowcaseProps) {
  const isAm = language === 'am';
  const [activeBoard, setActiveBoard] = useState<'all' | 'living' | 'fashion' | 'terroir' | 'tech'>('all');
  const [savedPinIds, setSavedPinIds] = useState<string[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [inspectedPin, setInspectedPin] = useState<PinItem | null>(null);

  const boards = [
    { id: 'all', label: isAm ? 'ሁሉም እይታዎች' : 'All Looks' },
    { id: 'living', label: isAm ? 'ቤት እና ዲዛይን' : 'Modern Living' },
    { id: 'fashion', label: isAm ? 'ፋሽን እና ጥበብ' : 'Ethiopian Fashion' },
    { id: 'terroir', label: isAm ? 'ቡና፣ ማር እና ወይን' : 'Artisan & Terroir' },
    { id: 'tech', label: isAm ? 'ቴክኖሎጂ እና መኪና' : 'Tech & Mobility' },
  ] as const;

  const visiblePins = useMemo(() => {
    if (activeBoard === 'all') return EDITORIAL_PINS;
    return EDITORIAL_PINS.filter((p) => p.board === activeBoard);
  }, [activeBoard]);

  function togglePinSave(pin: PinItem, e: React.MouseEvent) {
    e.stopPropagation();
    setSavedPinIds((prev) => {
      const exists = prev.includes(pin.id);
      const next = exists ? prev.filter((id) => id !== pin.id) : [...prev, pin.id];
      onNotify?.(
        exists
          ? isAm
            ? 'ከተመረጡት እይታዎች ተነስቷል።'
            : 'Removed from your visual board.'
          : isAm
            ? `"${pin.titleAm}" በቦርድዎ ላይ ተቀምጧል።`
            : `Saved "${pin.titleEn}" to your board.`
      );
      return next;
    });
  }

  function handleShopLook(pin: PinItem) {
    const q = pin.searchKeyword.toLowerCase();
    const matched = products.find(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        p.category_slug === pin.categorySlug
    );
    if (matched) {
      setInspectedPin(null);
      onSelectProduct(matched);
      return;
    }
    setInspectedPin(null);
    onExploreLook(pin.searchKeyword, pin.categorySlug);
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#202E27] pb-4">
        <div className="space-y-1">
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#8B6A1E] dark:text-[#E2BC5B]">
            {isAm ? 'የኢትዮጵያ የእይታ ጋለሪ · SHOP THE LOOK' : 'Editorial Lookbook · Shop the Look'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'በምስል የተደገፉ የግብይት መነሻዎች' : 'Curated Ethiopian Living & Trade'}
          </h2>
          <p className="text-xs sm:text-sm text-[#5A645D] dark:text-[#A9B4AD]">
            {isAm
              ? 'በፎቶዎች ላይ በመጫን የተመረጡ የቤት፣ የፋሽን እና የቴክኖሎጂ እቃዎችን በቀጥታ ይሸምቱ።'
              : 'Tap any editorial study to inspect verified merchants, styling notes, and live ETB prices.'}
          </p>
        </div>

        {/* Interactive Board Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-lg overflow-x-auto self-start md:self-auto">
          {boards.map((b) => {
            const active = activeBoard === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBoard(b.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  active
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-semibold'
                    : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Masonry Gallery */}
      <div className="columns-1 sm:columns-2 lg:columns-4 gap-4 space-y-4">
        {visiblePins.map((pin) => {
          const isSaved = savedPinIds.includes(pin.id);
          const imgFailed = Boolean(failedImages[pin.id]);
          const title = isAm ? pin.titleAm : pin.titleEn;

          return (
            <article
              key={pin.id}
              onClick={() => setInspectedPin(pin)}
              className="break-inside-avoid group relative rounded-2xl overflow-hidden bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] hover:shadow-xl transition-all duration-300 cursor-pointer"
            >
              <div className={`relative w-full ${pin.aspectClass} bg-[#EFEAE0] dark:bg-[#19231E] overflow-hidden`}>
                {!imgFailed ? (
                  <img
                    src={pin.imageUrl}
                    alt={title}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedImages((prev) => ({ ...prev, [pin.id]: true }))}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#0F291E] to-[#1A3F30] text-[#FAF8F3]">
                    <span className="font-display text-sm font-semibold">{title}</span>
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/5 opacity-85 group-hover:opacity-95 transition-opacity pointer-events-none" />

                <div className="absolute top-3 right-3 z-10">
                  <button
                    type="button"
                    onClick={(e) => togglePinSave(pin, e)}
                    aria-label={isSaved ? 'Remove pin' : 'Save pin'}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium backdrop-blur-xs transition-colors min-h-[34px] ${
                      isSaved
                        ? 'bg-[#C59B38] text-[#0B110E]'
                        : 'bg-black/55 hover:bg-black/75 text-white border border-white/20'
                    }`}
                  >
                    <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? (isAm ? 'ተቀምጧል' : 'Saved') : isAm ? 'አስቀምጥ' : 'Save'}</span>
                  </button>
                </div>

                <div className="absolute inset-x-0 bottom-0 p-4 text-white space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] text-[#E2BC5B] font-medium">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{pin.location}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums shrink-0">
                      From {formatMoney(pin.startingEtb, currency, rates)}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold leading-snug text-white line-clamp-2">
                    {title}
                  </h3>
                  <div className="pt-0.5 flex items-center justify-between text-[11px] text-white/85">
                    <span className="inline-flex items-center gap-1 font-medium group-hover:text-[#E2BC5B] transition-colors">
                      <Eye className="w-3.5 h-3.5" />
                      <span>{isAm ? 'እቃዎቹን ይመልከቱ' : 'Shop This Look'}</span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-[#E2BC5B] transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Editorial Lookbook Lightbox Modal */}
      {inspectedPin && (
        <div
          onClick={() => setInspectedPin(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12"
          >
            <div className="md:col-span-6 bg-[#0F291E] relative min-h-[260px] md:min-h-[380px]">
              <img
                src={inspectedPin.imageUrl}
                alt={isAm ? inspectedPin.titleAm : inspectedPin.titleEn}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="md:col-span-6 p-6 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-[#9E7823] dark:text-[#E2BC5B]">
                    {inspectedPin.location}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectedPin(null)}
                    aria-label="Close lookbook preview"
                    className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2A23]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-display text-xl font-semibold text-[#0F291E] dark:text-[#FAF8F3] leading-snug">
                  {isAm ? inspectedPin.titleAm : inspectedPin.titleEn}
                </h3>
                <p className="text-xs sm:text-sm text-[#4D5550] dark:text-[#B3BEB7] leading-relaxed">
                  {isAm ? inspectedPin.subtitleAm : inspectedPin.subtitleEn}
                </p>
                <div className="pt-2 border-t border-[#E3DDD0] dark:border-[#24342C] flex items-baseline justify-between">
                  <span className="text-xs text-[#525D55] dark:text-[#A9B4AD]">
                    {isAm ? 'መነሻ የተረጋገጠ ዋጋ' : 'Verified starting price'}
                  </span>
                  <span className="font-mono text-lg font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                    {formatMoney(inspectedPin.startingEtb, currency, rates)}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleShopLook(inspectedPin)}
                  className="w-full py-3 px-4 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-semibold rounded-xl hover:opacity-95 transition-opacity flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <span>{isAm ? 'ተመሳሳይ እቃዎችን ይግዙ' : 'Shop Verified Matching Listings'}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInspectedPin(null);
                    onExploreLook(inspectedPin.searchKeyword, inspectedPin.categorySlug);
                  }}
                  className="w-full py-2.5 px-4 bg-[#FAF8F3] dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#FAF8F3] text-xs font-medium rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#223029] transition-colors min-h-[42px]"
                >
                  {isAm ? 'ሁሉንም በክፍሉ ውስጥ ይመልከቱ' : 'Filter Live Catalog by Category'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
