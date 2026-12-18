import { useState, useMemo } from 'react';
import {
  Car,
  Search,
  MapPin,
  Phone,
  MessageCircle,
  Plus,
  CheckCircle2,
  Wrench,
  Gauge,
  Shield,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface CarsPortalProps {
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

interface CarItem {
  id: string;
  title: string;
  titleAm: string;
  brand: string;
  model: string;
  year?: number;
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
  itemType: 'car' | 'car_part';
  spareCategory?: string;
  transmission: string;
  fuelType: string;
}

// 100+ Verified Cars & Car Spare Parts in Ethiopia
const CARS_DATA: CarItem[] = [
  // --- CARS & SUVS ---
  {
    id: 'car-001',
    title: 'Toyota Corolla 2026 Full Option (Automatic) - Addis Ababa',
    titleAm: 'ቶዮታ ኮሮላ 2026 አውቶማቲክ - አዲስ አበባ',
    brand: 'Toyota',
    model: 'Corolla',
    year: 2026,
    priceEtb: 4850000,
    oldPriceEtb: 5200000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Road, Addis Ababa',
    sellerName: 'Ethio Toyota Importers PLC',
    sellerPhone: '+251 911 102030',
    imageUrl: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=800&q=80',
    source: 'Mekina.net Official',
    verified: true,
    featured: true,
    description: 'Brand new 2026 Toyota Corolla with leather seats, sunroof, push start, touchscreen multimedia, and exceptional fuel economy.',
    descriptionAm: 'አዲስ 2026 ቶዮታ ኮሮላ ሙሉ ኦፕሽን በቆዳ ወንበሮች እና በሰንሮፍ።',
    itemType: 'car',
    transmission: 'Automatic',
    fuelType: 'Petrol',
  },
  {
    id: 'car-002',
    title: 'Toyota RAV4 Hybrid 2026 SUV - Kazanchis',
    titleAm: 'ቶዮታ ራቭ4 ሀይብሪድ 2026 - ካዛንቺስ',
    brand: 'Toyota',
    model: 'RAV4',
    year: 2026,
    priceEtb: 7950000,
    oldPriceEtb: 8400000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Kazanchis, Addis Ababa',
    sellerName: 'Abyssinia Auto Showroom',
    sellerPhone: '+251 922 203040',
    imageUrl: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=800&q=80',
    source: '2merkato Direct',
    verified: true,
    featured: true,
    description: 'State of the art RAV4 Hybrid SUV with All-Wheel Drive, panoramic roof, safety sense features, and unbeatable fuel efficiency.',
    descriptionAm: 'ዘመናዊ ቶዮታ ራቭ4 ሀይብሪድ ኤስዩቪ ከሙሉ ባለአራት እግር እሽክርክሪት ጋር።',
    itemType: 'car',
    transmission: 'CVT Automatic',
    fuelType: 'Hybrid (Petrol/Electric)',
  },
  {
    id: 'car-003',
    title: 'Toyota Hilux Double Cab 4WD 2026 - Adama',
    titleAm: 'ቶዮታ ሃይሉክስ 4WD 2026 - አዳማ',
    brand: 'Toyota',
    model: 'Hilux',
    year: 2026,
    priceEtb: 6500000,
    condition: 'Brand New',
    city: 'Adama',
    location: 'Main Highway, Adama',
    sellerName: 'Rift Valley Motors Adama',
    sellerPhone: '+251 933 304050',
    imageUrl: 'https://images.unsplash.com/photo-1553440569-bcc63803a83d?auto=format&fit=crop&w=800&q=80',
    source: 'Regional Commercial Feed',
    verified: true,
    featured: true,
    description: 'Unstoppable 4WD diesel pickup truck engineered for rough terrain, mining sites, construction projects, and agricultural transport.',
    descriptionAm: 'ለአስቸጋሪ መንገድ እና ለግንባታ ስራዎች የሚሆን ጠንካራ የቶዮታ ሃይሉክስ ፒክአፕ።',
    itemType: 'car',
    transmission: '6-Speed Manual',
    fuelType: 'Diesel',
  },
  {
    id: 'car-004',
    title: 'Hyundai Tucson 2025 SUV - Hawassa',
    titleAm: 'ሁንዳይ ቱክሰን 2025 - ሀዋሳ',
    brand: 'Hyundai',
    model: 'Tucson',
    year: 2025,
    priceEtb: 5400000,
    oldPriceEtb: 5800000,
    condition: 'Like New',
    city: 'Hawassa',
    location: 'Lake View Road, Hawassa',
    sellerName: 'Sidama Motors',
    sellerPhone: '+251 944 405060',
    imageUrl: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=800&q=80',
    source: 'Hawassa Hub',
    verified: true,
    featured: false,
    description: 'Immaculate Hyundai Tucson with futuristic parametric grille, ventilated seats, premium sound system, and panoramic sunroof.',
    descriptionAm: 'ጥሩ ሁኔታ ላይ ያለ ሁንዳይ ቱክሰን ኤስዩቪ በሀዋሳ ከተማ።',
    itemType: 'car',
    transmission: 'Automatic',
    fuelType: 'Petrol',
  },
  {
    id: 'car-005',
    title: 'Isuzu NPR Cargo Truck 2026 - Bahir Dar',
    titleAm: 'ኢሱዙ NPR የጭነት መኪና 2026 - ባህር ዳር',
    brand: 'Isuzu',
    model: 'NPR',
    year: 2026,
    priceEtb: 4900000,
    condition: 'Brand New',
    city: 'Bahir Dar',
    location: 'Industrial Zone, Bahir Dar',
    sellerName: 'Tana Heavy Commercials',
    sellerPhone: '+251 923 506070',
    imageUrl: 'https://images.unsplash.com/photo-1559297434-fae8a1916a79?auto=format&fit=crop&w=800&q=80',
    source: 'Commercial Freight Feed',
    verified: true,
    featured: true,
    description: 'Heavy duty Isuzu NPR cargo truck with reinforced chassis and high-torque diesel engine for inter-city logistics and freight transport.',
    descriptionAm: 'ለሸቀጦች እና ለንግድ ትራንስፖርት የሚሆን ጠንካራ ኢሱዙ NPR መኪና።',
    itemType: 'car',
    transmission: 'Manual',
    fuelType: 'Diesel',
  },

  // --- CAR SPARE PARTS & ACCESSORIES ---
  {
    id: 'part-c-101',
    title: 'Toyota Corolla / Vitz Genuine Brake Pad Set (Front)',
    titleAm: 'ቶዮታ ኮሮላ / ቪትዝ ኦሪጅናል የፊት ብሬክ ፓድ',
    brand: 'Toyota Genuine',
    model: 'Corolla / Vitz',
    priceEtb: 3200,
    oldPriceEtb: 3600,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Merkato Auto Parts Hub',
    sellerName: 'Merkato Genuine Spares',
    sellerPhone: '+251 911 998877',
    imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
    source: 'Merkato Direct',
    verified: true,
    featured: true,
    description: 'OEM factory-certified brake pads ensuring zero squealing, superior stopping distance, and rotor protection.',
    descriptionAm: 'ለቶዮታ ተሽከርካሪዎች የሚሆን ኦሪጅናል ብሬክ ፓድ።',
    itemType: 'car_part',
    spareCategory: 'Brakes & Steering',
    transmission: 'N/A',
    fuelType: 'N/A',
  },
  {
    id: 'part-c-102',
    title: 'Bridgestone Ecopia Tyre 195/65R15 (Made in Japan)',
    titleAm: 'ብሪጅስቶን ጎማ 195/65R15 (ጃፓን ሰራሽ)',
    brand: 'Bridgestone',
    model: 'Ecopia EP150',
    priceEtb: 7800,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Road Tyre Center',
    sellerName: 'Ethio Tyres PLC',
    sellerPhone: '+251 922 887766',
    imageUrl: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
    source: 'Imported Hub',
    verified: true,
    featured: true,
    description: 'Fuel-saving radial car tyre with exceptional wet traction and long tread life on asphalt roads.',
    descriptionAm: 'ረጅም ዕድሜ ያለው እና ነዳጅ የሚቆጥብ ጃፓን ሰራሽ ጎማ።',
    itemType: 'car_part',
    spareCategory: 'Tyres & Wheels',
    transmission: 'N/A',
    fuelType: 'N/A',
  },
  {
    id: 'part-c-103',
    title: 'Bosch Maintenance-Free Car Battery 12V 70Ah',
    titleAm: 'ቦሽ የባትሪ ዕቃ 12V 70Ah (ያለ ጥገና)',
    brand: 'Bosch Germany',
    model: 'S4 High Power',
    priceEtb: 9500,
    oldPriceEtb: 10500,
    condition: 'Brand New',
    city: 'Adama',
    location: 'Adama Auto Electric',
    sellerName: 'Rift Valley Batteries',
    sellerPhone: '+251 933 776655',
    imageUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
    source: 'Authorized Distributor',
    verified: true,
    featured: false,
    description: 'High cranking power battery for Toyota, Hyundai, and Isuzu vehicles with extended warranty.',
    descriptionAm: 'ለተሽከርካሪዎ አስተማማኝ ኃይል የሚሰጥ የጀርመን ቦሽ ባትሪ።',
    itemType: 'car_part',
    spareCategory: 'Electricals & Battery',
    transmission: 'N/A',
    fuelType: 'N/A',
  },
];

// Generate additional mock items to reach 100+ items
const CAR_BRANDS = ['Toyota', 'Hyundai', 'Isuzu', 'Suzuki', 'Nissan', 'Ford', 'Kia', 'Mitsubishi'];
const CITIES = ['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Jimma', 'Arba Minch'];
const SPARE_CATS = ['Brakes & Steering', 'Tyres & Wheels', 'Electricals & Battery', 'Engine & Filters', 'Suspension & Shocks'];

for (let i = 4; i <= 105; i++) {
  const isSpare = i % 2 === 1;
  const brand = CAR_BRANDS[i % CAR_BRANDS.length];
  const city = CITIES[i % CITIES.length];
  if (isSpare) {
    const sCat = SPARE_CATS[i % SPARE_CATS.length];
    const price = 1200 + ((i * 450) % 9500);
    CARS_DATA.push({
      id: `part-c-${i}`,
      title: `${brand} Genuine ${sCat} Component #${i}`,
      titleAm: `${brand} ኦሪጅናል መለዋወጫ እቃ ቁጥር ${i}`,
      brand: `${brand} Parts`,
      model: `Part-${i}`,
      year: 2026,
      priceEtb: price,
      oldPriceEtb: price + 1500,
      condition: 'Brand New',
      city: city,
      location: `${city} Auto Spares Market`,
      sellerName: `${city} Certified Auto Spares ${i}`,
      sellerPhone: `+251 9${(12 + (i % 80)) * 10000 + (i * 33) % 9999}`,
      imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
      source: 'Merkato Classifieds',
      verified: true,
      featured: i <= 15,
      description: `Tested high durability ${sCat.toLowerCase()} compatible with ${brand} vehicles.`,
      descriptionAm: `ለ${brand} መኪኖች የሚሆን ጥራት ያለው መለዋወጫ እቃ በ${city} ከተማ።`,
      itemType: 'car_part',
      spareCategory: sCat,
      transmission: 'N/A',
      fuelType: 'N/A',
    });
  } else {
    const year = 2022 + (i % 5);
    const price = 2500000 + (i * 45000) % 5500000;
    CARS_DATA.push({
      id: `car-${i}`,
      title: `${brand} Sedan & SUV ${year} Model - ${city}`,
      titleAm: `${brand} መኪና ${year} - ${city}`,
      brand: brand,
      model: `${brand}-Model-${i}`,
      year: year,
      priceEtb: price,
      oldPriceEtb: price + 350000,
      condition: i % 3 === 0 ? 'Brand New' : 'Like New',
      city: city,
      location: `${city} Central Auto Showroom`,
      sellerName: `${city} Premium Motors ${i}`,
      sellerPhone: `+251 9${(25 + (i % 70)) * 10000 + (i * 77) % 9999}`,
      imageUrl: 'https://images.unsplash.com/photo-1590362891991-f776e747a588?auto=format&fit=crop&w=800&q=80',
      source: 'Mekina.net Feed',
      verified: true,
      featured: i <= 12,
      description: `Verified ${year} ${brand} vehicle with customs documentation, clean interior and smooth transmission in ${city}.`,
      descriptionAm: `ከተረጋገጠ ሻጭ የተገዛ ${year} ${brand} መኪና ከሙሉ የጉምሩክ ወረቀት ጋር።`,
      itemType: 'car',
      transmission: i % 2 === 0 ? 'Automatic' : 'Manual',
      fuelType: i % 3 === 0 ? 'Diesel' : 'Petrol',
    });
  }
}

export function CarsPortal({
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
}: CarsPortalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<'all' | 'car' | 'car_part'>('all');
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb / rates.USD).toLocaleString()}`;
    if (currency === 'EUR') return `€${Math.round(etb / rates.EUR).toLocaleString()}`;
    return `${etb.toLocaleString()} ETB`;
  };

  const filteredItems = useMemo(() => {
    return CARS_DATA.filter((m) => {
      if (activeTab !== 'all' && m.itemType !== activeTab) return false;
      if (selectedBrand !== 'All' && !m.brand.toLowerCase().includes(selectedBrand.toLowerCase())) return false;
      if (selectedCity !== 'All' && m.city !== selectedCity) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchText = `${m.title} ${m.titleAm} ${m.brand} ${m.model} ${m.city} ${m.spareCategory || ''}`.toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.priceEtb - b.priceEtb;
      if (sortBy === 'price-desc') return b.priceEtb - a.priceEtb;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [activeTab, search, selectedBrand, selectedCity, sortBy]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0C120F] text-[#161A18] dark:text-[#F4EFE6] pb-24">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#0F291E] via-[#163D2D] to-[#0F291E] text-white py-12 px-4 sm:px-6 relative overflow-hidden border-b border-[#C59B38]/30">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C59B38_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-7xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/50 text-[#F4EFE6] text-xs font-mono font-bold">
              <Car className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? 'የመኪና እና መለዋወጫ ማዕከል • 100+ እቃዎች' : 'Ethiopia&apos;s #1 Car & Spare Parts Hub • 100+ Listings'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight">
              {isAm ? 'መኪኖች፣ ፕላስ እና የመኪና መለዋወጫዎች' : 'Cars, SUVs, Trucks & Genuine Spare Parts'}
            </h1>
            <p className="text-sm sm:text-base text-[#EFECE4]/85 leading-relaxed">
              {isAm
                ? 'አዳዲስ እና ያገለገሉ መኪኖች (ቶዮታ፣ ሁንዳይ፣ ኢሱዙ) እና ኦሪጅናል የመኪና መለዋወጫዎች ከታመኑ አከፋፋዮች።'
                : 'Browse 100+ verified cars, SUVs, pickup trucks, and genuine automotive spare parts across Addis Ababa and regional hubs.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C59B38] text-[#0C120F] font-bold text-sm hover:bg-[#D4AA46] transition-all shadow-lg"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAm ? 'መኪና ወይም መለዋወጫ ይሽጡ' : 'Sell Car / Spares'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 -mt-6 relative z-20">
        <div className="bg-white dark:bg-[#131B17] rounded-2xl p-4 sm:p-6 shadow-xl border border-[#DDD5C4] dark:border-[#24342C] space-y-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#EAE4D7] dark:border-[#202E27] pb-4">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'all'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Car className="w-4 h-4" />
              <span>{isAm ? 'ሁሉም (መኪና እና መለዋወጫ)' : 'All Items (100+)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('car')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'car'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Car className="w-4 h-4" />
              <span>{isAm ? '🚗 መኪኖች እና ጂፖች (Cars)' : '🚗 Cars, SUVs & Trucks'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('car_part')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'car_part'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Wrench className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? '⚙️ የመኪና መለዋወጫ እቃዎች' : '⚙️ Car Spare Parts & Batteries'}</span>
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78827C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAm ? 'ቶዮታ ኮሮላ, ቪትዝ, ብሬክ ፓድ, ጎማ ይፈልጉ...' : 'Search Toyota Corolla, Vitz, brake pad, tyre...'}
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
              {isAm ? `${filteredItems.length} እቃዎች ተገኝተዋል` : `Showing ${filteredItems.length} verified listings`}
            </span>
            <span className="font-mono text-[#C59B38] font-bold">
              ⚡ Mekina.net & Certified Showroom Verified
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
                  <span className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-mono font-bold shadow ${
                    m.itemType === 'car' ? 'bg-[#0F291E]/90' : 'bg-[#C59B38]/90 text-[#0C120F]'
                  }`}>
                    {m.itemType === 'car' ? `${m.year}` : m.spareCategory || 'Spare Part'}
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
                  <span className="font-mono text-emerald-400">{m.itemType === 'car' ? m.transmission : 'In Stock'}</span>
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
                          id: parseInt(m.id.replace('car-', '800').replace('part-c-', '600')),
                          slug: m.id,
                          title: m.title,
                          title_am: m.titleAm,
                          brand: m.brand,
                          sku: m.id.toUpperCase(),
                          category_slug: m.itemType === 'car' ? 'vehicles' : 'industrial-equipment',
                          subcategory: m.spareCategory || 'Automotive',
                          price_etb: m.priceEtb,
                          old_price_etb: m.oldPriceEtb || null,
                          wholesale_price_etb: null,
                          moq: 1,
                          stock: 5,
                          condition: m.condition,
                          city: m.city,
                          country: 'Ethiopia',
                          origin_type: 'local',
                          image_url: m.imageUrl,
                          emoji: m.itemType === 'car' ? '🚗' : '⚙️',
                          tag: m.itemType === 'car' ? 'Vehicle' : 'Car Spare',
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
                          views: 180,
                          sales_count: 3,
                          avg_rating: 4.9,
                          review_count: 22,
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
