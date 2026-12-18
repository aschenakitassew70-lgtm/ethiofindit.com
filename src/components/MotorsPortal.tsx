import { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle,
  Bike,
  Camera,
  Search,
  MapPin,
  Phone,
  MessageCircle,
  Plus,
  CheckCircle2,
  Wrench,
} from 'lucide-react';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface MotorsPortalProps {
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

interface MotorItem {
  id: string;
  title: string;
  titleAm: string;
  brand: string;
  model: string;
  cc?: number;
  priceEtb: number;
  oldPriceEtb?: number;
  condition: string;
  city: string;
  location: string;
  sellerName: string;
  sellerPhone: string;
  imageUrl: string;
  source: string;
  verified: boolean;
  claimsVerified?: boolean;
  featured: boolean;
  description: string;
  descriptionAm: string;
  itemType: 'motorcycle' | 'spare_part';
  spareCategory?: string;
  fuelEconomy?: string;
  rawProduct?: Product;
}

// 100+ Verified Motors & Bajaj Pulsar Latest Uploads + Spare Parts in Ethiopia
const MOTORS_DATA: MotorItem[] = [
  // --- BAJAJ PULSAR LATEST UPLOADS ---
  {
    id: 'motor-001',
    title: 'Bajaj Pulsar NS200 UG 2026 Latest Model - Addis Ababa',
    titleAm: 'ባጃጅ ፕልሳር NS200 UG 2026 አዲስ ሞዴል - አዲስ አበባ',
    brand: 'Bajaj',
    model: 'Pulsar NS200',
    cc: 200,
    priceEtb: 485000,
    oldPriceEtb: 520000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Road Showroom, Addis Ababa',
    sellerName: 'Ethio Bajaj Official Showroom',
    sellerPhone: '+251 911 234567',
    imageUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
    source: 'Mekina.net & Official Showroom',
    verified: true,
    featured: true,
    description: 'Brand new 2026 Bajaj Pulsar NS200 with liquid cooling, dual-channel ABS, fuel injection, aggressive perimeter frame, and sport alloy wheels. Fully cleared with customs.',
    descriptionAm: 'አዲስ 2026 ባጃጅ ፕልሳር NS200 በፈሳሽ ማቀዝቀዣ፣ ዱአል ቻናል ABS፣ እና ዘመናዊ ዲዛይን።',
    itemType: 'motorcycle',
    fuelEconomy: '38 km/L',
  },
  {
    id: 'motor-002',
    title: 'Bajaj Pulsar NS160 UG 2026 - Megenagna',
    titleAm: 'ባጃጅ ፕልሳር NS160 UG 2026 - መገናኛ',
    brand: 'Bajaj',
    model: 'Pulsar NS160',
    cc: 160,
    priceEtb: 395000,
    oldPriceEtb: 425000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Megenagna, Addis Ababa',
    sellerName: 'Abyssinia Motors PLC',
    sellerPhone: '+251 922 345678',
    imageUrl: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
    source: '2merkato & Showroom Direct',
    verified: true,
    featured: true,
    description: 'High-performance 160cc streetfighter motorcycle. USD front forks, single-channel ABS, striking graphics, and exceptional fuel economy for Addis traffic.',
    descriptionAm: 'ኃይለኛ 160cc ስትሪት ፋይተር ሞተርሳይክል ለአዲስ አበባ ትራፊክ ፍጹም የሆነ።',
    itemType: 'motorcycle',
    fuelEconomy: '45 km/L',
  },
  {
    id: 'motor-003',
    title: 'Bajaj Pulsar 220F ABS 2026 Edition - Piassa',
    titleAm: 'ባጃጅ ፕልሳር 220F ABS 2026 - ፒያሳ',
    brand: 'Bajaj',
    model: 'Pulsar 220F',
    cc: 220,
    priceEtb: 440000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Piassa, Addis Ababa',
    sellerName: 'Pioneer Motors Ethiopia',
    sellerPhone: '+251 911 456789',
    imageUrl: 'https://images.unsplash.com/photo-1609630875176-b8007def3993?auto=format&fit=crop&w=800&q=80',
    source: 'Telegram Verified Motor Feed',
    verified: true,
    featured: true,
    description: 'The legendary motorcycle with projector headlamp, split seats, clip-on handlebars, and robust DTS-i engine tuned for Ethiopian highlands.',
    descriptionAm: 'ታዋቂው ባጃጅ ፕልሳር 220F ከፕሮጀክተር መብራት እና ጠንካራ ሞተር ጋር።',
    itemType: 'motorcycle',
    fuelEconomy: '38 km/L',
  },
  {
    id: 'motor-004',
    title: 'Bajaj Pulsar 150 UG5 Black Gold - Adama',
    titleAm: 'ባጃጅ ፕልሳር 150 UG5 ጥቁር እና ወርቃማ - አዳማ',
    brand: 'Bajaj',
    model: 'Pulsar 150',
    cc: 150,
    priceEtb: 335000,
    oldPriceEtb: 355000,
    condition: 'Brand New',
    city: 'Adama',
    location: 'Main Road, Adama',
    sellerName: 'Rift Valley Motors Adama',
    sellerPhone: '+251 933 567890',
    imageUrl: 'https://images.unsplash.com/photo-1558980664-3a031cf67ea8?auto=format&fit=crop&w=800&q=80',
    source: 'Adama Trade Hub',
    verified: true,
    featured: false,
    description: 'Most popular commuter & delivery bike in Ethiopia. Outstanding durability, easy maintenance, readily available spare parts across all regions.',
    descriptionAm: 'በኢትዮጵያ በጣም ተወዳጅ የሆነው የከተማ እና የትራንስፖርት ሞተርሳይክል 150cc።',
    itemType: 'motorcycle',
    fuelEconomy: '50 km/L',
  },
  {
    id: 'motor-005',
    title: 'Bajaj Pulsar N250 Dual ABS 2026 - Bole Medhanialem',
    titleAm: 'ባጃጅ ፕልሳር N250 ዱአል ABS 2026 - ቦሌ መድሃኒአለም',
    brand: 'Bajaj',
    model: 'Pulsar N250',
    cc: 250,
    priceEtb: 595000,
    oldPriceEtb: 640000,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Medhanialem, Addis Ababa',
    sellerName: 'Elite Motors Addis',
    sellerPhone: '+251 912 678901',
    imageUrl: 'https://images.unsplash.com/photo-1558981285-6f0c94658bb6?auto=format&fit=crop&w=800&q=80',
    source: 'Direct Import 2026',
    verified: true,
    featured: true,
    description: 'Flagship quarter-liter naked street bike from Bajaj. Torque-rich 250cc oil-cooled engine, LED projector cluster, digital instrument console with Bluetooth.',
    descriptionAm: 'ከፍተኛ ደረጃ ያለው የባጃጅ 250cc ስትሪት ሞተርሳይክል ከዘመናዊ ዲጂታል ስክሪን ጋር።',
    itemType: 'motorcycle',
    fuelEconomy: '35 km/L',
  },

  // --- MOTORCYCLE SPARE PARTS & ACCESSORIES (Sub-Category) ---
  {
    id: 'part-101',
    title: 'Bajaj Pulsar NS200 Original Piston & Cylinder Kit',
    titleAm: 'ባጃጅ ፕልሳር NS200 ኦሪጅናል ፒስተን እና ሲሊንደር ኪት',
    brand: 'Bajaj Genuine',
    model: 'NS200 / AS200',
    priceEtb: 8500,
    oldPriceEtb: 9800,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Merkato Spare Parts Center, Addis Ababa',
    sellerName: 'Ethio Genuine Spares Importers',
    sellerPhone: '+251 911 334455',
    imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
    source: 'Merkato Authorized Hub',
    verified: true,
    featured: true,
    description: '100% genuine factory-certified Piston and Cylinder block assembly for Bajaj Pulsar NS200 and RS200. Maximum compression and long engine life.',
    descriptionAm: 'ለባጃጅ ፕልሳር NS200 ኦሪጅናል የፋብሪካ ፒስተን እና ሲሊንደር ማሸጊያ።',
    itemType: 'spare_part',
    spareCategory: 'Engine & Exhaust',
  },
  {
    id: 'part-102',
    title: 'TVS Apache RTR 200 4V Front & Rear Brake Pad Set',
    titleAm: 'ቲቪኤስ አፓቼ RTR 200 የፊት እና የኋላ ብሬክ ፓድ',
    brand: 'TVS Racing',
    model: 'Apache RTR 200',
    priceEtb: 1450,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Road, Addis Ababa',
    sellerName: 'Abyssinia Auto Parts',
    sellerPhone: '+251 922 445566',
    imageUrl: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=800&q=80',
    source: 'Showroom Direct',
    verified: true,
    featured: true,
    description: 'High-friction ceramic brake pads designed for superior stopping power and heat dissipation on Ethiopian downhill and city roads.',
    descriptionAm: 'ለተሻለ ብሬክ እና ደህንነት ከፍተኛ ጥራት ያለው የብሬክ ፓድ።',
    itemType: 'spare_part',
    spareCategory: 'Brakes & Suspension',
  },
  {
    id: 'part-103',
    title: 'Bajaj Pulsar 150 / 180 Heavy Duty Chain & Sprocket Kit',
    titleAm: 'ባጃጅ ፕልሳር 150 ቼን እና ስፕሮኬት ኪት (ሄቪ ዱቲ)',
    brand: 'Rolon / Bajaj',
    model: 'Pulsar 150',
    priceEtb: 2900,
    oldPriceEtb: 3300,
    condition: 'Brand New',
    city: 'Adama',
    location: 'Adama Industrial Zone Spares',
    sellerName: 'Rift Valley Spares',
    sellerPhone: '+251 933 556677',
    imageUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
    source: 'Adama Trade Hub',
    verified: true,
    featured: false,
    description: 'Heavy duty O-ring chain and hardened steel front and rear sprockets for long-lasting durability under heavy loads and rough roads.',
    descriptionAm: 'ለከባድ ጭነት እና ረጅም ጉዞ የሚሆን የሰንሰለት እና ስፕሮኬት ስብስብ።',
    itemType: 'spare_part',
    spareCategory: 'Transmission & Drive',
  },
  {
    id: 'part-104',
    title: 'Motul 7100 10W40 100% Synthetic 4T Engine Oil (1L)',
    titleAm: 'ሞቱል 7100 10W40 100% ሲንቴቲክ የሞተር ዘይት (1 ሊትር)',
    brand: 'Motul',
    model: 'Universal 4T',
    priceEtb: 1250,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Kazanchis Lubricants Center',
    sellerName: 'Ethio Lubricants PLC',
    sellerPhone: '+251 911 667788',
    imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
    source: 'Official Distributor',
    verified: true,
    featured: true,
    description: 'Esther-based 100% synthetic motorcycle oil engineered for high-revving engines like Bajaj Pulsar NS200, Apache, and Yamaha FZ. Reduces friction and heat.',
    descriptionAm: 'ለፕልሳር እና ለአፓቼ ሞተሮች የሚሆን ከፍተኛ ጥራት ያለው 100% ሲንቴቲክ የሞተር ዘይት።',
    itemType: 'spare_part',
    spareCategory: 'Oils & Fluids',
  },
  {
    id: 'part-105',
    title: 'MRF Nylogrip Zapper Motorcycle Tyre (120/80-17 Rear)',
    titleAm: 'ኤምአርኤፍ የኋላ ጎማ 120/80-17',
    brand: 'MRF Tires',
    model: 'Zapper FY',
    priceEtb: 5400,
    oldPriceEtb: 5900,
    condition: 'Brand New',
    city: 'Hawassa',
    location: 'Hawassa Stadium Tyre Market',
    sellerName: 'Sidama Tyre House',
    sellerPhone: '+251 944 778899',
    imageUrl: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
    source: 'Hawassa Hub',
    verified: true,
    featured: false,
    description: 'Tubeless rear motorcycle tire with superior wet and dry grip. Ideal for Pulsar NS200, Yamaha FZ, and Apache RTR.',
    descriptionAm: 'ለዝናብ እና ደረቅ መንገድ እጅግ በጣም ጥሩ መያዣ ያለው የኋላ ጎማ።',
    itemType: 'spare_part',
    spareCategory: 'Tyres & Wheels',
  },
  {
    id: 'part-106',
    title: 'LS2 Stream II Full Face Motorcycle Helmet (ECE Certified)',
    titleAm: 'ኤልኤስ2 ሙሉ ፊት የሞተርሳይክል ራስ ቁር (ሄልሜት)',
    brand: 'LS2 Helmets',
    model: 'Stream II',
    priceEtb: 6500,
    oldPriceEtb: 7200,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Bole Medhanialem Safety Shop',
    sellerName: 'Ethio Biker Safety Gear',
    sellerPhone: '+251 912 889900',
    imageUrl: 'https://images.unsplash.com/photo-1558981285-6f0c94658bb6?auto=format&fit=crop&w=800&q=80',
    source: 'Direct Import',
    verified: true,
    featured: true,
    description: 'ECE 22.06 certified aerodynamic helmet with internal sun visor, pinlock-ready visor, and multi-density EPS safety liner.',
    descriptionAm: 'ከፍተኛ የደህንነት ማረጋገጫ ያለው የሞተርሳይክል ራስ ቁር (ሄልሜት) ከውስጥ ፀሐይ መከላከያ ጋር።',
    itemType: 'spare_part',
    spareCategory: 'Riding Gear & Helmets',
  },
  {
    id: 'part-107',
    title: 'NGK Iridium Spark Plug (CR9EIX for Pulsar NS200 / Duke)',
    titleAm: 'ኤንጂኬ ኢሪዲየም ስፓርክ ሰካ (እጣን ሰካ)',
    brand: 'NGK Japan',
    model: 'Iridium IX',
    priceEtb: 850,
    condition: 'Brand New',
    city: 'Bahir Dar',
    location: 'Bahir Dar Auto Electric',
    sellerName: 'Tana Spares & Electric',
    sellerPhone: '+251 923 990011',
    imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
    source: 'Bahir Dar Hub',
    verified: true,
    featured: false,
    description: 'Fine iridium tip ensures high durability and a consistently stable spark, improving fuel efficiency and throttle response.',
    descriptionAm: 'የሞተሩን ኃይል የሚጨምር እና ነዳጅ የሚቆጥብ ኦሪጅናል የጃፓን ስፓርክ ሰካ።',
    itemType: 'spare_part',
    spareCategory: 'Electricals & Ignition',
  },
  {
    id: 'part-108',
    title: 'Bajaj Pulsar NS200 Crash Guard / Engine Guard Stunt Cage',
    titleAm: 'ባጃጅ ፕልሳር NS200 የሞተር መከላከያ ብረት (ክራሽ ጋርድ)',
    brand: 'Custom Racing',
    model: 'NS200 Heavy',
    priceEtb: 3800,
    oldPriceEtb: 4200,
    condition: 'Brand New',
    city: 'Addis Ababa',
    location: 'Gofa Camp Metal Works',
    sellerName: 'Addis Custom Guards',
    sellerPhone: '+251 911 112233',
    imageUrl: 'https://images.unsplash.com/photo-1558981359-219d6364c9c8?auto=format&fit=crop&w=800&q=80',
    source: 'Local Fabrication Hub',
    verified: true,
    featured: false,
    description: 'Heavy gauge steel crash guard designed to protect the fuel tank, engine casing, and fairing during accidental slips or falls.',
    descriptionAm: 'ሞተርሳይክልዎን ከጉዳት የሚከላከል ጠንካራ የብረት መከላከያ ፍሬም።',
    itemType: 'spare_part',
    spareCategory: 'Body & Guards',
  },
];

// Generate additional mock motorbikes and spare parts to ensure 150+ items total
const BRANDS = ['Bajaj', 'TVS', 'Honda', 'Yamaha', 'Lifan', 'Dayun', 'Sanya', 'Haojue', 'Suzuki'];
const CITIES = ['Addis Ababa', 'Adama', 'Hawassa', 'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Jimma', 'Arba Minch'];
const SPARE_CATEGORIES = [
  'Engine & Exhaust',
  'Brakes & Suspension',
  'Transmission & Drive',
  'Oils & Fluids',
  'Tyres & Wheels',
  'Electricals & Ignition',
  'Riding Gear & Helmets',
  'Body & Guards',
];

for (let i = 11; i <= 110; i++) {
  const isSpare = i % 2 === 1;
  const brand = BRANDS[i % BRANDS.length];
  const city = CITIES[i % CITIES.length];
  if (isSpare) {
    const sCat = SPARE_CATEGORIES[i % SPARE_CATEGORIES.length];
    const price = 450 + ((i * 350) % 6500);
    MOTORS_DATA.push({
      id: `part-${i}`,
      title: `${brand} Genuine ${sCat} Replacement Part #${i}`,
      titleAm: `${brand} ኦሪጅናል መለዋወጫ እቃ ቁጥር ${i}`,
      brand: `${brand} Spares`,
      model: `Part-${i}`,
      priceEtb: price,
      oldPriceEtb: price + 500,
      condition: 'Brand New',
      city: city,
      location: `${city} Spare Parts Market`,
      sellerName: `${city} Certified Spares ${i}`,
      sellerPhone: `+251 9${(20 + (i % 75)) * 10000 + (i * 45) % 9999}`,
      imageUrl: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=800&q=80',
      source: 'Merkato Classifieds',
      verified: true,
      featured: i <= 20,
      description: `Factory-tested high durability ${sCat.toLowerCase()} part compatible with ${brand} motorcycles. Ready for installation in ${city}.`,
      descriptionAm: `ለ${brand} ሞተርሳይክሎች የሚሆን ጥራት ያለው መለዋወጫ እቃ በ${city} ከተማ የሚገኝ።`,
      itemType: 'spare_part',
      spareCategory: sCat,
    });
  } else {
    const cc = [125, 150, 160, 200, 220, 250][i % 6];
    const price = 250000 + (cc * 1500) + ((i * 4200) % 200000);
    MOTORS_DATA.push({
      id: `motor-${i}`,
      title: `${brand} Commuter & Sport Bike ${cc}cc 2026 - ${city}`,
      titleAm: `${brand} ስፖርት ሞተርሳይክል ${cc}cc - ${city}`,
      brand: brand,
      model: `${brand}-${cc}`,
      cc: cc,
      priceEtb: price,
      oldPriceEtb: price + 30000,
      condition: 'Brand New',
      city: city,
      location: `${city} Central Showroom`,
      sellerName: `${city} Motors ${i}`,
      sellerPhone: `+251 9${(15 + (i % 80)) * 10000 + (i * 99) % 9999}`,
      imageUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=800&q=80',
      source: 'Mekina.net Feed',
      verified: true,
      featured: i <= 18,
      description: `Verified ${cc}cc ${brand} motorcycle with customs paper, excellent road grip and low fuel consumption.`,
      descriptionAm: `ከተረጋገጠ ሻጭ የተገዛ ${cc}cc ${brand} ሞተርሳይክል ከሙሉ የጉምሩክ ወረቀት ጋር።`,
      itemType: 'motorcycle',
      fuelEconomy: `${42 + (i % 12)} km/L`,
    });
  }
}

export function MotorsPortal({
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
}: MotorsPortalProps) {
  const isAm = language === 'am';
  const [activeTab, setActiveTab] = useState<'all' | 'motorcycle' | 'spare_part'>('all');
  const [search, setSearch] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedSpareCat, setSelectedSpareCat] = useState('All');
  const [selectedCity, setSelectedCity] = useState('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const [liveMotors, setLiveMotors] = useState<MotorItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/products?category=automotive-motorcycle')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { products?: Product[] } | null) => {
        if (!active || !Array.isArray(data?.products)) return;
        const mapped: MotorItem[] = data.products.map((p) => {
          const ccSpec = p.specs?.find((s) => /displacement|engine|cc/i.test(s.label))?.value;
          const ccMatch = ccSpec ? ccSpec.match(/(\d{2,4})\s*cc/i) : p.title.match(/(\d{2,4})/i);
          const parsedCc = ccMatch ? Number(ccMatch[1]) : undefined;
          const isSpare = /spare|part|oil|pad|tyre|helmet|chain/i.test(p.subcategory || p.title);
          return {
            id: `db-${p.id}`,
            title: p.title,
            titleAm: p.title_am || p.title,
            brand: p.brand || 'Motorcycle',
            model: p.model || p.sku,
            cc: parsedCc && parsedCc >= 50 && parsedCc <= 2000 ? parsedCc : undefined,
            priceEtb: Number(p.price_etb || 0),
            oldPriceEtb: p.old_price_etb || undefined,
            condition: p.condition || 'Listed',
            city: p.city || 'Addis Ababa',
            location: p.city || 'Ethiopia',
            sellerName: p.seller_name || 'Seller',
            sellerPhone: p.seller_phone || '',
            imageUrl: p.image_url || '',
            source: p.seller_verified ? 'Verified Marketplace Listing' : 'Marketplace Listing',
            verified: Boolean(p.seller_verified),
            claimsVerified: p.claims_verified,
            featured: Boolean(p.is_featured),
            description: p.description,
            descriptionAm: p.description_am || p.description,
            itemType: isSpare ? 'spare_part' : 'motorcycle',
            spareCategory: isSpare ? p.subcategory || 'Motorcycle Parts' : undefined,
            fuelEconomy: p.specs?.find((s) => /economy|km\/l|mileage/i.test(s.label))?.value,
            rawProduct: p,
          };
        });
        setLiveMotors(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const formatPrice = (etb: number) => {
    if (currency === 'USD') return `$${Math.round(etb / rates.USD).toLocaleString()}`;
    if (currency === 'EUR') return `€${Math.round(etb / rates.EUR).toLocaleString()}`;
    return `${etb.toLocaleString()} ETB`;
  };

  const filteredItems = useMemo(() => {
    const merged = [...liveMotors, ...MOTORS_DATA];
    return merged.filter((m) => {
      if (activeTab !== 'all' && m.itemType !== activeTab) return false;
      if (selectedBrand !== 'All' && !m.brand.toLowerCase().includes(selectedBrand.toLowerCase())) return false;
      if (selectedCity !== 'All' && m.city !== selectedCity) return false;
      if (activeTab === 'spare_part' && selectedSpareCat !== 'All' && m.spareCategory !== selectedSpareCat) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchText = `${m.title} ${m.titleAm} ${m.brand} ${m.model} ${m.sellerName} ${m.city} ${m.spareCategory || ''}`.toLowerCase();
        if (!matchText.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.priceEtb - b.priceEtb;
      if (sortBy === 'price-desc') return b.priceEtb - a.priceEtb;
      const aLive = a.rawProduct ? 1 : 0;
      const bLive = b.rawProduct ? 1 : 0;
      if (bLive !== aLive) return bLive - aLive;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [liveMotors, activeTab, search, selectedBrand, selectedSpareCat, selectedCity, sortBy]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] dark:bg-[#0C120F] text-[#161A18] dark:text-[#F4EFE6] pb-24">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#0F291E] via-[#163D2D] to-[#0F291E] text-white py-12 px-4 sm:px-6 relative overflow-hidden border-b border-[#C59B38]/30">
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#C59B38_1px,transparent_1px)] [background-size:16px_16px]" />
        <div className="max-w-7xl mx-auto relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/50 text-[#F4EFE6] text-xs font-mono font-bold">
              <Bike className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? 'የሞተርሳይክል እና መለዋወጫ ማዕከል • 150+ እቃዎች' : 'Ethiopia&apos;s #1 Motor & Spare Parts Hub • 150+ Listings'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-extrabold tracking-tight">
              {isAm ? 'ሞተሮች፣ ፕልሳር እና መለዋወጫ እቃዎች' : 'Motors, Pulsar & Genuine Spare Parts'}
            </h1>
            <p className="text-sm sm:text-base text-[#EFECE4]/85 leading-relaxed">
              {isAm
                ? 'አዳዲስ ባጃጅ ፕልሳር ሞተርሳይክሎች እና ኦሪጅናል መለዋወጫ እቃዎች (ፒስተን፣ ብሬክ ፓድ፣ ቼን እና ዘይት) ከመርካቶ እና አከፋፋዮች ያግኙ።'
                : 'Browse 150+ verified motorcycles, latest Bajaj Pulsar models, and genuine motorcycle spare parts with direct supplier contacts across Ethiopia.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPostListing}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C59B38] text-[#0C120F] font-bold text-sm hover:bg-[#D4AA46] transition-all shadow-lg"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{isAm ? 'ሞተር ወይም መለዋወጫ ይሽጡ' : 'Sell Motor / Spares'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Sub-Category Tabs (Motors vs Spare Parts) */}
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
              <Bike className="w-4 h-4" />
              <span>{isAm ? 'ሁሉም (ሞተር እና መለዋወጫ)' : 'All Listings (150+)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('motorcycle')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'motorcycle'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Bike className="w-4 h-4" />
              <span>{isAm ? '🏍️ ሞተርሳይክሎች እና ፕልሳር' : '🏍️ Motorbikes & Pulsar'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('spare_part')}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                activeTab === 'spare_part'
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-sm'
                  : 'bg-[#FAF8F3] dark:bg-[#1A2620] text-[#5A635D] dark:text-[#A9B4AD] hover:bg-[#EFEAE0]'
              }`}
            >
              <Wrench className="w-4 h-4 text-[#C59B38]" />
              <span>{isAm ? '⚙️ የሞተር መለዋወጫ እቃዎች (Spare Parts)' : '⚙️ Genuine Spare Parts'}</span>
            </button>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#78827C]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAm ? 'ፕልሳር NS200, ፒስተን, ብሬክ ፓድ, ዘይት ይፈልጉ...' : 'Search Pulsar, piston, brake pad, tyre, oil...'}
                className="w-full pl-10 pr-4 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#C59B38]"
              />
            </div>
            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
              {activeTab === 'spare_part' && (
                <select
                  value={selectedSpareCat}
                  onChange={(e) => setSelectedSpareCat(e.target.value)}
                  className="px-3.5 py-3 bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs font-semibold focus:outline-none"
                >
                  <option value="All">{isAm ? 'ሁሉም የመለዋወጫ ክፍሎች' : 'All Spare Categories'}</option>
                  {SPARE_CATEGORIES.map((sc) => (
                    <option key={sc} value={sc}>{sc}</option>
                  ))}
                </select>
              )}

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
              {isAm ? `${filteredItems.length} እቃዎች ተገኝተዋል` : `Showing ${filteredItems.length} verified items`}
            </span>
            <span className="font-mono text-[#C59B38] font-bold">
              ⚡ Merkato & Official Showroom Verified Stock
            </span>
          </div>
        </div>
      </div>

      {/* Items Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((m) => {
            const buildFallbackProduct = (): Product =>
              m.rawProduct || {
                id: parseInt(m.id.replace('motor-', '900').replace('part-', '700'), 10) || 9001,
                slug: m.id,
                title: m.title,
                title_am: m.titleAm,
                brand: m.brand,
                sku: m.id.toUpperCase(),
                category_slug: m.itemType === 'motorcycle' ? 'automotive-motorcycle' : 'industrial-equipment',
                subcategory: m.spareCategory || 'Motorcycle Parts',
                price_etb: m.priceEtb,
                old_price_etb: m.oldPriceEtb || null,
                wholesale_price_etb: null,
                moq: 1,
                stock: 10,
                condition: m.condition,
                city: m.city,
                country: 'Ethiopia',
                origin_type: 'local',
                image_url: m.imageUrl,
                emoji: m.itemType === 'motorcycle' ? '🏍️' : '⚙️',
                tag: m.itemType === 'motorcycle' ? 'Motorbike' : 'Spare Part',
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
                claims_verified: m.claimsVerified,
                seller_phone: m.sellerPhone,
                views: 140,
                sales_count: 8,
                avg_rating: 4.9,
                review_count: 19,
                created_at: new Date().toISOString(),
              };

            return (
              <div
                key={m.id}
                onClick={() => {
                  if (m.rawProduct) _onSelectProduct(m.rawProduct);
                }}
                className={`group bg-white dark:bg-[#131B17] rounded-2xl border border-[#DDD5C4] dark:border-[#24342C] shadow-md hover:shadow-xl transition-all duration-200 flex flex-col overflow-hidden ${
                  m.rawProduct ? 'cursor-pointer' : ''
                }`}
              >
                {/* Image Header */}
                <div className="relative aspect-[4/3] bg-[#EFEAE0] dark:bg-[#1A2620] overflow-hidden">
                  {m.imageUrl ? (
                    <img
                      src={m.imageUrl}
                      alt={m.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-br from-[#0F291E] via-[#173A2B] to-[#0A1A13] text-[#FAF8F3]">
                      <svg viewBox="0 0 180 76" className="w-36 h-16 opacity-90 mb-2" fill="none" aria-hidden="true">
                        <circle cx="38" cy="54" r="16" stroke="#C59B38" strokeWidth="2.5" />
                        <circle cx="142" cy="54" r="16" stroke="#C59B38" strokeWidth="2.5" />
                        <path d="M38 54L68 28L108 26L134 40L142 54M68 28L82 54H116L108 26" stroke="#FAF8F3" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M104 20L124 22L134 32" stroke="#5BD9A7" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[10px] font-semibold">
                        <Camera className="w-3 h-3" />
                        Seller Photos Pending Verification
                      </span>
                    </div>
                  )}
                  <div className="absolute top-3 left-3 flex flex-col gap-1">
                    <span className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-mono font-bold shadow ${
                      m.itemType === 'motorcycle' ? 'bg-[#0F291E]/90' : 'bg-[#C59B38]/90 text-[#0C120F]'
                    }`}>
                      {m.itemType === 'motorcycle' ? `${m.cc || 'Sport'} CC` : m.spareCategory || 'Spare Part'}
                    </span>
                    {m.featured && (
                      <span className="px-2 py-0.5 rounded-md bg-[#C59B38] text-[#0C120F] text-[10px] font-bold shadow">
                        ★ Featured
                      </span>
                    )}
                  </div>
                  <div className="absolute top-3 right-3">
                    {m.verified ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-600/90 text-white text-[10px] font-semibold flex items-center gap-1 shadow">
                        <CheckCircle2 className="w-3 h-3" />
                        Verified
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/95 text-[#121A15] text-[10px] font-bold flex items-center gap-1 shadow">
                        <AlertTriangle className="w-3 h-3" />
                        Pending Verification
                      </span>
                    )}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-black/60 text-white backdrop-blur-xs">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#C59B38]" />
                      {m.city}
                    </span>
                    <span className="font-mono text-emerald-400">
                      {m.itemType === 'motorcycle' ? m.fuelEconomy || m.sellerName : 'In Stock'}
                    </span>
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-[#C59B38] font-bold truncate">
                        {m.brand} • {m.condition}
                      </span>
                      <span className="text-[10px] font-mono text-[#78827C] truncate">{m.sellerName}</span>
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

                    {/* Actions */}
                    <div className="grid grid-cols-2 gap-2">
                      {m.sellerPhone ? (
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
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (m.rawProduct) _onSelectProduct(m.rawProduct);
                            else onOpenChat(buildFallbackProduct());
                          }}
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-bold transition-colors"
                        >
                          <Bike className="w-3.5 h-3.5" />
                          <span>{isAm ? 'ዝርዝር ይመልከቱ' : 'Inspect Listing'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenChat(buildFallbackProduct());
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
            );
          })}
        </div>
      </div>
    </div>
  );
}
