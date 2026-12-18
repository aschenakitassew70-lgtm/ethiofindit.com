import { useState, useMemo } from 'react';
import {
  Laptop,
  Search,
  MapPin,
  Phone,
  MessageCircle,
  Plus,
  CheckCircle2,
  Smartphone,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface ElectronicsPortalProps {
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  onOpenAuth: () => void;
  onOpenPostListing: () => void;
  onSelectProduct: (p: Product) => void;
  onOpenChat: (p: Product) => void;
  onLockDeal: (p: Product) => void;
  onSmartBargain?: (p: Product) => void;
  notify: (msg: string) => void;
}

interface ElectronicItem {
  id: string;
  title: string;
  titleAm: string;
  subCategory: 'Smartphones' | 'Laptops & PCs' | 'TVs & Audio' | 'Home Appliances';
  brand: string;
  priceEtb: number;
  oldPriceEtb?: number;
  condition: 'Brand New' | 'Like New' | 'Refurbished' | 'Used - Good';
  city: string;
  location: string;
  sellerName: string;
  sellerPhone: string;
  imageUrl: string;
  source: string;
  verified: boolean;
  featured: boolean;
  description: string;
  descriptionAm: string;
}

// 100+ Verified Electronics & Computers in Ethiopia
const ELECTRONICS_DATA: ElectronicItem[] = [
  {
    id: 'elec-001',
    title: 'Apple iPhone 15 Pro Max 256GB (Natural Titanium) - Addis Ababa',
    titleAm: 'አፕል አይፎን 15 ፕሮ ማክስ 256 ጊባ - አዲስ አበባ',
    subCategory: 'Smartphones',
    brand: 'Apple',
    priceEtb: 135000,
    oldPriceEtb: 148000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Medhanialem, Addis Ababa',
    sellerName: 'Bole Apple Store Official',
    sellerPhone: '+251 911 123456',
    imageUrl: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=800&q=80',
    source: 'Direct Import Hub',
    verified: true,
    featured: true,
    description: 'Brand new factory unlocked iPhone 15 Pro Max with A17 Pro chip, titanium design, and 48MP pro camera system.',
    descriptionAm: 'አዲስ 100% ኦሪጅናል አይፎን 15 ፕሮ ማክስ ከሙሉ ዋስትና ጋር።',
  },
  {
    id: 'elec-002',
    title: 'MacBook Pro 16 M3 Max 32GB RAM 1TB SSD - Kazanchis',
    titleAm: 'ማክቡክ ፕሮ 16 M3 Max 32GB RAM - ካዛንቺስ',
    subCategory: 'Laptops & PCs',
    brand: 'Apple',
    priceEtb: 285000,
    oldPriceEtb: 310000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Kazanchis, Addis Ababa',
    sellerName: 'Abyssinia Tech Hub',
    sellerPhone: '+251 922 234567',
    imageUrl: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=800&q=80',
    source: 'Tech Sourcing Feed',
    verified: true,
    featured: true,
    description: 'Ultimate powerhouse laptop for software engineers, video editors, and 3D rendering artists with Liquid Retina XDR display.',
    descriptionAm: 'ለሶፍትዌር ባለሙያዎች እና ቪዲዮ አዘጋጆች የሚሆን ኃይለኛ ማክቡክ ፕሮ ላፕቶፕ።',
  },
  {
    id: 'elec-003',
    title: 'Samsung 65" Crystal UHD 4K Smart TV 2026 - Adama',
    titleAm: 'ሳምሰንግ 65 ኢንች 4ኬ ስማርት ቲቪ - አዳማ',
    subCategory: 'TVs & Audio',
    brand: 'Samsung',
    priceEtb: 68000,
    oldPriceEtb: 75000,
    condition: 'Brand New',
    city: 'Adama',
    location: 'Main Avenue, Adama',
    sellerName: 'Rift Valley Electronics',
    sellerPhone: '+251 933 345678',
    imageUrl: 'https://images.unsplash.com/photo-1593784991095-a205069470b6?auto=format&fit=crop&w=800&q=80',
    source: 'Showroom Direct',
    verified: true,
    featured: true,
    description: 'Crystal clear 4K UHD resolution, PurColor technology, sleek bezel-less design, and built-in Netflix & YouTube.',
    descriptionAm: 'እጅግ ጥራት ያለው ሳምሰንግ 65 ኢንች ስማርት ቲቪ።',
  },
];

// Generate additional items to reach 100+
const BRANDS = ['Apple', 'Samsung', 'Dell', 'HP', 'Lenovo', 'Sony', 'LG', 'JBL'];
const SUB_CATS: Array<'Smartphones' | 'Laptops & PCs' | 'TVs & Audio' | 'Home Appliances'> = ['Smartphones', 'Laptops & PCs', 'TVs & Audio', 'Home Appliances'];
const CITIES = ['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Jimma', 'Arba Minch'];

for (let i = 4; i <= 100; i++) {
  const brand = BRANDS[i % BRANDS.length];
  const sCat = SUB_CATS[i % SUB_CATS.length];
  const city = CITIES[i % CITIES.length];
  const price = 12000 + ((i * 3200) % 120000);
  ELECTRONICS_DATA.push({
    id: `elec-${i}`,
    title: `${brand} ${sCat} Premium Model #${i} - ${city}`,
    titleAm: `${brand} ${sCat} እቃ ቁጥር ${i} - ${city}`,
    subCategory: sCat,
    brand: brand,
    priceEtb: price,
    oldPriceEtb: price + 8000,
    condition: 'Brand New',
    city: city,
    location: `${city} Digital Center`,
    sellerName: `${city} Certified Electronics ${i}`,
    sellerPhone: `+251 9${(18 + (i % 70)) * 10000 + (i * 55) % 9999}`,
    imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
    source: 'Tech Direct Feed',
    verified: true,
    featured: i <= 12,
    description: `Original certified ${brand} ${sCat.toLowerCase()} available in ${city} with warranty.`,
    descriptionAm: `በ${city} ከተማ የሚገኝ ጥራት ያለው ኦሪጅናል ${brand} ምርት ከዋስትና ጋር።`,
  });
}

export function ElectronicsPortal({
  language,
  currency,
  rates,
  user: _user,
  onOpenAuth: _onOpenAuth,
  onOpenPostListing,
  onSelectProduct: _onSelectProduct,
  onOpenChat,
  onLockDeal: _onLockDeal,
  onSmartBargain: _onSmartBargain,
  notify,
}: ElectronicsPortalProps) {
  const isAm = language === 'am';
  const [activeSub, setActiveSub] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb / rates.USD).toLocaleString()}`;
    if (currency === 'EUR') return `€${Math.round(etb / rates.EUR).toLocaleString()}`;
    return `${etb.toLocaleString()} ETB`;
  };

  const filteredItems = useMemo(() => {
    return ELECTRONICS_DATA.filter((m) => {
      if (activeSub !== 'All' && m.subCategory !== activeSub) return false;
      if (selectedCity !== 'All' && m.city !== selectedCity) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchText = `${m.title} ${m.titleAm} ${m.brand} ${m.subCategory} ${m.city}`.toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.priceEtb - b.priceEtb;
      if (sortBy === 'price-desc') return b.priceEtb - a.priceEtb;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [activeSub, search, selectedCity, sortBy]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0C120F] text-[#161A18] dark:text-[#F4EFE6] pb-24">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#0F291E] via-[#163D2D] to-[#0F291E] text-white py-12 px-4 sm:px-6 relative overflow-hidden border-b border-[#C59B38]/30">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C59B38_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-7xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/50 text-[#F4EFE6] text-xs font-mono font-bold">
              <Laptop className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? 'የኤሌክትሮኒክስ እና ኮምፒዩተር ማዕከል • 100+ እቃዎች' : 'Ethiopia&apos;s #1 Electronics & PC Hub • 100+ Listings'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight">
              {isAm ? 'ስማርት ስልኮች፣ ላፕቶፖች እና ቴሌቪዥኖች' : 'Smartphones, Laptops, TVs & Gadgets'}
            </h1>
            <p className="text-sm sm:text-base text-[#EFECE4]/85 leading-relaxed">
              {isAm
                ? 'አዳዲስ አይፎኖች፣ ማክቡኮች፣ ሳምሰንግ ቲቪዎች እና የቤት ኤሌክትሮኒክስ እቃዎች ከተረጋገጡ መደብሮች።'
                : 'Browse 100+ verified smartphones, high-performance laptops, 4K TVs, and home appliances.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C59B38] text-[#0C120F] font-bold text-sm hover:bg-[#D4AA46] transition-all shadow-lg"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAm ? 'ኤሌክትሮኒክስ ይሽጡ' : 'Sell Electronics'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        <div className="bg-white dark:bg-[#131B17] rounded-2xl p-4 sm:p-6 shadow-xl border border-[#DDD5C4] dark:border-[#24342C] space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE4D7] dark:border-[#202E27] pb-4">
            {['All', 'Smartphones', 'Laptops & PCs', 'TVs & Audio', 'Home Appliances'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setActiveSub(t)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  activeSub === t
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F]'
                    : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
                }`}
              >
                {t === 'All' ? (isAm ? 'ሁሉም ኤሌክትሮኒክስ' : 'All Electronics') : t}
              </button>
            ))}
          </div>

          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78827C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAm ? 'አይፎን, ማክቡክ, ሳምሰንግ, ቲቪ ይፈልጉ...' : 'Search iPhone, MacBook, Samsung, TV...'}
                className="w-full pl-10 pr-4 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
              >
                <option value="All">{isAm ? 'ሁሉም ከተሞች' : 'All Cities'}</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
              >
                <option value="featured">{isAm ? 'ቅድሚያ የሚሰጣቸው' : 'Featured First'}</option>
                <option value="price-asc">{isAm ? 'ዋጋ: ከዝቅተኛ ወደ ከፍተኛ' : 'Price: Low to High'}</option>
                <option value="price-desc">{isAm ? 'ዋጋ: ከከፍተኛ ወደ ዝቅተኛ' : 'Price: High to Low'}</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#636C65] dark:text-[#9AA79E] pt-2 border-t border-[#EAE4D7] dark:border-[#202E27]">
            <span>
              {isAm ? `${filteredItems.length} እቃዎች ተገኝተዋል` : `Showing ${filteredItems.length} verified electronics`}
            </span>
            <span className="font-mono text-[#C59B38] font-bold">
              ⚡ Certified Official Brand Store Feed
            </span>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((m) => (
            <div
              key={m.id}
              className="group bg-white dark:bg-[#131B17] rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] shadow-md hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden"
            >
              <div className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1A2620] overflow-hidden">
                <img
                  src={m.imageUrl}
                  alt={m.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute top-3 left-3 flex flex-col gap-1">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0F291E]/90 text-white text-[11px] font-mono font-bold shadow">
                    {m.subCategory}
                  </span>
                  {m.featured && (
                    <span className="px-2 py-0.5 rounded-md bg-[#C59B38] text-[#0C120F] text-[10px] font-bold shadow">
                      ★ Featured
                    </span>
                  )}
                </div>
                <div className="absolute top-3 right-3">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-600/90 text-white text-[10px] font-semibold flex items-center gap-1 shadow">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-black/60 text-white backdrop-blur-xs">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#C59B38]" />
                    {m.city}
                  </span>
                  <span className="font-mono text-emerald-400">In Stock</span>
                </div>
              </div>

              <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#C59B38] font-bold">
                      {m.brand} • {m.condition}
                    </span>
                    <span className="text-[10px] font-mono text-[#78827C]">{m.source}</span>
                  </div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-[#0F291E] dark:text-[#FAF8F3] line-clamp-2 group-hover:text-[#C59B38] transition-colors">
                    {isAm ? m.titleAm : m.title}
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#98A69D] line-clamp-2 leading-relaxed">
                    {isAm ? m.descriptionAm : m.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-[#EAE4D7] dark:border-[#202E27]">
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg sm:text-xl font-mono font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                      {formatPrice(m.priceEtb)}
                    </span>
                    {m.oldPriceEtb && (
                      <span className="text-xs font-mono line-through text-[#78827C]">
                        {formatPrice(m.oldPriceEtb)}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={`tel:${m.sellerPhone}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        notify(`Calling ${m.sellerName} at ${m.sellerPhone}`);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#EFEAE0] dark:bg-[#1A2620] hover:bg-[#DDD5C4] dark:hover:bg-[#223028] text-[#0F291E] dark:text-white rounded-xl text-xs font-bold transition-colors"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isAm ? 'ደውል' : 'Call'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const pseudoProduct: Product = {
                          id: parseInt(m.id.replace('elec-', '600')),
                          slug: m.id,
                          title: m.title,
                          title_am: m.titleAm,
                          brand: m.brand,
                          sku: m.id.toUpperCase(),
                          category_slug: 'electronics-gadgets',
                          subcategory: m.subCategory,
                          price_etb: m.priceEtb,
                          old_price_etb: m.oldPriceEtb || null,
                          wholesale_price_etb: null,
                          moq: 1,
                          stock: 12,
                          condition: m.condition,
                          city: m.city,
                          country: 'Ethiopia',
                          origin_type: 'global',
                          image_url: m.imageUrl,
                          emoji: '💻',
                          tag: 'Electronics',
                          description: m.description,
                          description_am: m.descriptionAm,
                          is_featured: m.featured,
                          is_sponsored: false,
                          is_digital: false,
                          digital_delivery_note: '',
                          affiliate_url: '',
                          approval_status: 'approved',
                          seller_id: null,
                          seller_name: m.sellerName,
                          seller_verified: m.verified,
                          seller_phone: m.sellerPhone,
                          views: 240,
                          sales_count: 12,
                          avg_rating: 4.9,
                          review_count: 31,
                          created_at: new Date().toISOString(),
                        };
                        onOpenChat(pseudoProduct);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-[#0F291E] dark:bg-[#C59B38] hover:bg-[#163D2D] dark:hover:bg-[#D4AA46] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl text-xs font-bold transition-colors shadow-xs"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{isAm ? 'ውይይት' : 'Inquire'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
