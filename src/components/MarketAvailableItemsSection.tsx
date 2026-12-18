import { ArrowRight, BadgeCheck, FileText, MapPin, Package, ShieldCheck, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { COPY, formatMoney, getSafeImageUrl } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';
import type { PassportLotId } from './ProvenanceCorridorSection';

interface MarketItemSeedSpec {
  slug: string;
  sku: string;
  title: string;
  title_am: string;
  brand: string;
  model: string;
  category_slug: string;
  category_name: string;
  subcategory: string;
  price_etb: number;
  old_price_etb: number;
  wholesale_price_etb: number;
  moq: number;
  stock: number;
  city: string;
  image_url: string;
  tag: string;
  license: string;
  passportLotId?: PassportLotId;
  packNoteEn: string;
  packNoteAm: string;
  description: string;
  description_am: string;
  delivery_options: string;
  seller_name: string;
  seller_phone: string;
}

const CURATED_MARKET_ITEMS: MarketItemSeedSpec[] = [
  {
    slug: 'fe-mkt-001-fiji-ethiopia-highland-artesian-water',
    sku: 'FE-MKT-001',
    title: 'Fiji Ethiopia — Highland Artesian Mineral Water (12 × 750ml)',
    title_am: 'ፊጂ ኢትዮጵያ — የደጋማ አካባቢ የተፈጥሮ ማዕድን ውኃ (12 × 750ml)',
    brand: 'Ethiopian Highland Springs',
    model: '750ml Crystal Square Case',
    category_slug: 'kitchen-household',
    category_name: 'Kitchen & Household',
    subcategory: 'Artisan Beverages',
    price_etb: 1850,
    old_price_etb: 2200,
    wholesale_price_etb: 1500,
    moq: 12,
    stock: 120,
    city: 'Arba Minch',
    image_url: '/src/assets/images/market_fiji_ethiopia_water_1796055120819.jpg',
    tag: 'In Stock',
    license: 'Export Lic #ET-EXP-401',
    packNoteEn: '12 × 750ml · MOQ 12',
    packNoteAm: '12 × 750ml · ዝቅተኛ 12',
    description:
      'Bottled at the source in the pristine Ethiopian highlands near Arba Minch 40 Springs. Naturally filtered through volcanic mineral rock for crisp alkalinity and pure hydration. Available for Addis Ababa same-day delivery and hotel/corporate wholesale.',
    description_am:
      'ከአርባምንጭ 40 ምንጮች እና ደጋማ አካባቢ በቀጥታ የተቀዳ የተፈጥሮ ማዕድን ውኃ። ለሆቴሎች፣ ለቢሮዎች እና ለቤት አገልግሎት ዝግጁ።',
    delivery_options: 'Addis Ababa Same-Day Courier & Regional Bus Cargo',
    seller_name: 'Arba Minch Springs Direct',
    seller_phone: '0716904480',
  },
  {
    slug: 'fe-mkt-002-arba-minch-wildflower-forest-honey',
    sku: 'FE-MKT-002',
    title: 'Arba Minch Pure White Honey (500g Export Reserve)',
    title_am: 'የአርባምንጭ ንፁህ ነጭ የተፈጥሮ ማር (500 ግራም)',
    brand: 'Nechisar Apiary Collective',
    model: 'Lot #AM-212 · Export Lic #ET-EXP-212',
    category_slug: 'coffee-spices',
    category_name: 'Coffee, Honey & Wine',
    subcategory: 'Highland White Honey',
    price_etb: 950,
    old_price_etb: 1150,
    wholesale_price_etb: 780,
    moq: 12,
    stock: 140,
    city: 'Arba Minch',
    image_url: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
    tag: 'Lab Verified',
    license: 'Export Lic #ET-EXP-212',
    passportLotId: 'AM-212',
    packNoteEn: '500g Jar · Purity 99.4%',
    packNoteAm: '500 ግራም · 99.4% ንፁህ',
    description:
      'Raw, unfiltered highland white honey harvested by smallholders along the Nechisar foothills in Arba Minch. Bottled in sealed glass jars for local households and global specialty export.',
    description_am:
      'ከአርባምንጭ ነጭ ሳር ደን የተሰበሰበ 100% ንፁህ እና ያልተጣራ ነጭ የተፈጥሮ ማር።',
    delivery_options: 'Addis Ababa Courier, Mojo Dry Port & Global Air Export',
    seller_name: 'Nechisar Apiary Collective',
    seller_phone: '0716904480',
  },
  {
    slug: 'fe-mkt-003-yirgacheffe-single-origin-arabica-340g',
    sku: 'FE-MKT-003',
    title: 'Ethiopian Yirgacheffe Single-Origin Arabica Coffee (340g)',
    title_am: 'የኢትዮጵያ ይርጋጨፌ ልዩ ቡና (340 ግራም)',
    brand: 'FINDIT Highland Roasters',
    model: 'Lot #ET-804 · ECTA Lic #ET-EXP-804',
    category_slug: 'coffee-spices',
    category_name: 'Coffee, Honey & Wine',
    subcategory: 'Specialty Coffee',
    price_etb: 1250,
    old_price_etb: 1450,
    wholesale_price_etb: 980,
    moq: 12,
    stock: 210,
    city: 'Addis Ababa',
    image_url: '/src/assets/images/market_yirgacheffe_coffee_1796055121453.jpg',
    tag: 'Grade 1',
    license: 'ECTA Lic #ET-EXP-804',
    passportLotId: 'ET-804',
    packNoteEn: '340g Pouch · SCA 88.5 pts',
    packNoteAm: '340 ግራም · SCA 88.5',
    description:
      'Freshly medium-roasted Grade 1 washed heirloom Arabica beans from Yirgacheffe with bright jasmine, bergamot, and citrus tasting notes. Packed in airtight emerald valve bags.',
    description_am:
      'ከይርጋጨፌ የተመረጠ ደረጃ 1 የታጠበ አረቢካ ቡና በልዩ ጥራት የታሸገ።',
    delivery_options: 'Addis Ababa Same-Day Courier, Mojo Dry Port & Djibouti Sea Freight',
    seller_name: 'FINDIT Highland Roasters',
    seller_phone: '0900094852',
  },
  {
    slug: 'fe-mkt-004-ethiopian-berbere-turmeric-korarima-trio',
    sku: 'FE-MKT-004',
    title: 'Ethiopian Heritage Spice Trio (Berbere, Turmeric & Korarima)',
    title_am: 'የኢትዮጵያ ባህላዊ የቅመማ ቅመም ስብስብ (በርበሬ፣ እርድ እና ኮረሪማ)',
    brand: 'Mercato Spice Artisans',
    model: '3 × 250g Culinary Pack',
    category_slug: 'coffee-spices',
    category_name: 'Coffee, Honey & Wine',
    subcategory: 'Ethiopian Spices',
    price_etb: 1100,
    old_price_etb: 1350,
    wholesale_price_etb: 890,
    moq: 12,
    stock: 95,
    city: 'Addis Ababa',
    image_url: '/src/assets/images/market_ethio_spices_basket_1796055122409.jpg',
    tag: 'Sun Dried',
    license: 'Export Lic #ET-EXP-409',
    packNoteEn: '3-Pack · MOQ 12',
    packNoteAm: '3 ስብስብ · ዝቅተኛ 12',
    description:
      'Authentic sun-dried crimson Berbere chili blend, golden Ethiopian turmeric, and whole green Korarima (black cardamom) pods sourced from Mercato and Southern Ethiopian growers.',
    description_am:
      'በፀሐይ የደረቀ ጥራት ያለው በርበሬ፣ እርድ እና ኮረሪማ በአንድ ስብስብ።',
    delivery_options: 'Addis Ababa Courier & Worldwide Export Parcel',
    seller_name: 'Mercato Spice Artisans',
    seller_phone: '0900094852',
  },
];

function toFallbackProduct(spec: MarketItemSeedSpec, idx: number): Product {
  return {
    id: -(idx + 1),
    slug: spec.slug,
    title: spec.title,
    title_am: spec.title_am,
    brand: spec.brand,
    model: spec.model,
    sku: spec.sku,
    category_slug: spec.category_slug,
    category_name: spec.category_name,
    subcategory: spec.subcategory,
    price_etb: spec.price_etb,
    old_price_etb: spec.old_price_etb,
    wholesale_price_etb: spec.wholesale_price_etb,
    moq: spec.moq,
    stock: spec.stock,
    condition: 'Brand New',
    city: spec.city,
    country: 'Ethiopia',
    origin_type: 'local',
    image_url: spec.image_url,
    delivery_options: spec.delivery_options,
    emoji: '🌿',
    tag: spec.tag,
    description: spec.description,
    description_am: spec.description_am,
    is_featured: true,
    is_sponsored: false,
    is_digital: false,
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: 'approved',
    seller_id: null,
    seller_name: spec.seller_name,
    seller_verified: true,
    seller_phone: spec.seller_phone,
    listing_type: 'retail',
    negotiable: true,
    views: 0,
    sales_count: 0,
    avg_rating: 4.9,
    review_count: 14,
    created_at: new Date().toISOString(),
  };
}

interface MarketAvailableItemsSectionProps {
  products: Product[];
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, qty?: number) => void;
  onInstantRfq?: (product: Product, qty?: number, unitPriceEtb?: number) => void;
  onInspectPassport?: (lotId: PassportLotId) => void;
  onViewAllLocal: () => void;
}

export function MarketAvailableItemsSection({
  products,
  language,
  currency,
  rates,
  onSelectProduct,
  onAddToCart,
  onInstantRfq,
  onInspectPassport,
  onViewAllLocal,
}: MarketAvailableItemsSectionProps) {
  const isAm = language === 'am';

  const resolvedItems = useMemo(() => {
    return CURATED_MARKET_ITEMS.map((spec, idx) => {
      const liveMatch = products.find(
        (p) => p.slug === spec.slug || (p.sku && p.sku.toUpperCase() === spec.sku)
      );
      return {
        spec,
        product: liveMatch || toFallbackProduct(spec, idx),
      };
    });
  }, [products]);

  return (
    <section
      id="market-available-items"
      aria-labelledby="market-available-items-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 scroll-mt-20"
    >
      <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#ECE6DA] dark:border-[#24342C] pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9E7823] dark:text-[#E2BC5B]">
              {isAm ? 'ለፈጣን አቅርቦት ዝግጁ · ኢትዮጵያ' : 'READY FOR DISPATCH · FIJI ETHIOPIA & HIGHLANDS'}
            </p>
            <h2
              id="market-available-items-heading"
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F291E] dark:text-[#FAF8F3]"
              style={{ textWrap: 'balance' }}
            >
              {isAm ? 'በገበያ የሚገኙ ምርቶች (Market Available Items)' : 'Market Available Items'}
            </h2>
            <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD] max-w-2xl leading-relaxed">
              {isAm
                ? 'ፊጂ ኢትዮጵያ የደጋማ ማዕድን ውኃ፣ የአርባምንጭ የደን ማር፣ የይርጋጨፌ ቡና እና ባህላዊ ቅመማ ቅመሞች በቀጥታ ከተረጋገጡ ሻጮች።'
                : 'In-stock Ethiopian highland mineral water inspired by Fiji Ethiopia alongside lab-tested Arba Minch white honey, Grade-1 Yirgacheffe coffee, and heritage spices.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onViewAllLocal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <span>{isAm ? 'ሁሉንም በገበያ ይመልከቱ' : 'View All Ethiopian Stock'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {resolvedItems.map(({ spec, product }) => (
            <MarketItemCard
              key={spec.sku}
              spec={spec}
              product={product}
              language={language}
              currency={currency}
              rates={rates}
              onSelect={() => onSelectProduct(product)}
              onAddToCart={() => onAddToCart(product, 1)}
              onInstantRfq={
                onInstantRfq
                  ? () => onInstantRfq(product, spec.moq, spec.wholesale_price_etb)
                  : undefined
              }
              onInspectPassport={
                onInspectPassport && spec.passportLotId
                  ? () => onInspectPassport(spec.passportLotId!)
                  : undefined
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function MarketItemCard({
  spec,
  product,
  language,
  currency,
  rates,
  onSelect,
  onAddToCart,
  onInstantRfq,
  onInspectPassport,
}: {
  spec: MarketItemSeedSpec;
  product: Product;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelect: () => void;
  onAddToCart: () => void;
  onInstantRfq?: () => void;
  onInspectPassport?: () => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const isAm = language === 'am';
  const safeImg = getSafeImageUrl(product.image_url || spec.image_url);
  const displayTitle = isAm && product.title_am ? product.title_am : product.title;

  return (
    <article className="group bg-[#FAF8F3] dark:bg-[#19231E] border border-[#E3DDD0] dark:border-[#24342C] hover:border-[#0F291E]/50 dark:hover:border-[#C59B38]/60 rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        onClick={onSelect}
        className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1E2B24] overflow-hidden cursor-pointer"
      >
        {safeImg && !imgFailed ? (
          <img
            src={safeImg}
            alt={product.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#F3EFE6] to-[#E7E0D2] dark:from-[#19231E] dark:to-[#111815]">
            <Package className="w-7 h-7 text-[#5A635D] dark:text-[#A9B4AD] mb-2" />
            <span className="text-xs font-medium text-[#4D5550] dark:text-[#C7D2CC] line-clamp-2">
              {displayTitle}
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex flex-col flex-1 gap-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-[#5A635D] dark:text-[#A9B4AD]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 text-[#9E7823] dark:text-[#E2BC5B] shrink-0" />
            <span className="truncate">{product.city} · {product.tag || spec.tag}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[#0F291E] dark:text-[#E2BC5B] font-semibold normal-case shrink-0">
            <BadgeCheck className="w-3.5 h-3.5" />
            <span>{spec.license.replace('Export Lic ', '').replace('ECTA Lic ', '')}</span>
          </span>
        </div>

        <h3
          onClick={onSelect}
          className="font-display text-base font-semibold text-[#161A18] dark:text-[#FAF8F3] leading-snug line-clamp-2 cursor-pointer hover:underline underline-offset-2"
        >
          {displayTitle}
        </h3>

        <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] font-mono tabular-nums truncate">
          {isAm ? spec.packNoteAm : spec.packNoteEn}
        </p>

        <div className="flex items-center gap-1.5 text-[11px] text-emerald-800 dark:text-emerald-300 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Feresegna Escrow Protected</span>
        </div>

        <div className="mt-auto pt-2 flex items-baseline justify-between gap-2 border-t border-[#E9E3D7] dark:border-[#24342C]">
          <span className="font-mono text-[15px] font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
            {formatMoney(product.price_etb, currency, rates)}
          </span>
          {product.old_price_etb && product.old_price_etb > product.price_etb && (
            <span className="font-mono text-[11px] text-[#7E8680] line-through tabular-nums">
              {formatMoney(product.old_price_etb, currency, rates)}
            </span>
          )}
        </div>

        <div className="space-y-1.5 pt-1">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onAddToCart}
              disabled={!product.is_digital && product.stock <= 0}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl hover:bg-[#183D2D] dark:hover:bg-[#D4AA46] disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span>{!product.is_digital && product.stock <= 0 ? 'Out of Stock' : COPY[language].addToCart}</span>
            </button>
            <button
              type="button"
              onClick={onInstantRfq || onSelect}
              className="px-2.5 py-2 text-xs font-semibold bg-white dark:bg-[#131B17] text-[#0F291E] dark:text-[#E2BC5B] border border-[#C59B38]/60 rounded-xl hover:bg-[#EFEAE0] dark:hover:bg-[#24342C] transition-colors whitespace-nowrap"
            >
              {isAm ? 'ፈጣን RFQ' : 'Instant RFQ'}
            </button>
          </div>

          <button
            type="button"
            onClick={onInspectPassport || onSelect}
            className="w-full py-1.5 px-2.5 text-[11px] font-medium text-[#4D5550] dark:text-[#C7D2CC] bg-white/70 dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-lg hover:text-[#0F291E] dark:hover:text-[#E2BC5B] inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <FileText className="w-3 h-3 shrink-0" />
            <span>
              {onInspectPassport
                ? isAm
                  ? 'የምርት መነሻ ፓስፖርት'
                  : 'Origin Passport'
                : COPY[language].viewDetails}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
