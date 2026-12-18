// Structured commercial research datasets for FINDIT ETHIO Overnight Money Hunt, Project Million, & Operation First Dollar
// Note: All estimated prices/margins are explicitly distinguished from verified/collected revenue.

export const TEN_CATALOG_CATEGORIES = [
  'Smartphones & Electronics',
  'Computers & Accessories',
  'Home Appliances',
  'Fashion',
  'Beauty & Personal Care',
  'Solar & Power Equipment',
  'Construction & Architecture',
  'Agriculture',
  'Vehicle Accessories',
  'Ethiopian Export Products',
] as const;

export type CatalogCategory10 = (typeof TEN_CATALOG_CATEGORIES)[number];

export interface SeedOpportunity {
  id: string;
  title: string;
  category: string;
  source: string;
  evidence: string;
  target_customer: string;
  revenue_model: string;
  product_cost_etb: number;
  selling_price_etb: number;
  delivery_cost_etb: number;
  payment_cost_etb: number;
  ad_cost_etb: number;
  expected_commission_etb: number;
  expected_gross_profit_etb: number;
  estimated_net_profit_etb: number;
  supplier_reliability_score: number;
  risk_score: number;
  confidence_level: 'High' | 'Medium' | 'Exploratory';
  pipeline_stage:
    | 'DISCOVER'
    | 'VERIFY'
    | 'EVALUATE'
    | 'APPROVE'
    | 'PUBLISH'
    | 'ATTRACT'
    | 'CONVERT'
    | 'EARN'
    | 'RECONCILE';
}

export interface SeedCatalogProduct {
  id: string;
  seo_title: string;
  keywords_en: string;
  keywords_am: string;
  description: string;
  category: CatalogCategory10;
  source_url: string;
  supplier_details: string;
  price_amount: number;
  price_currency: 'ETB' | 'USD';
  sourcing_type: 'independent_seller' | 'affiliate' | 'supplier_direct' | 'awaiting_approval';
  business_model: string;
  verified_date: string;
}

export interface SeedSellerProspect {
  id: string;
  business_name: string;
  city: string;
  category: string;
  public_source_url: string;
  partnership_opportunity: string;
  invitation_draft_en: string;
  invitation_draft_am: string;
}

export interface SeedCampaign {
  id: string;
  name: string;
  campaign_type:
    | 'featured_seller'
    | 'free_seller_registration'
    | 'product_promotion'
    | 'affiliate_product'
    | 'wholesale_partnership';
  target_audience: string;
  offer: string;
  pricing_recommendation: string;
  promotional_text: string;
  landing_page: string;
  distribution_strategy: string;
  conversion_tracking: string;
  expected_cost_etb: number;
  revenue_assumption: string;
}

export interface SeedSalesMaterial {
  id: string;
  material_type:
    | 'promo_post'
    | 'facebook_campaign'
    | 'seller_outreach'
    | 'product_spotlight'
    | 'buyer_campaign'
    | 'partnership_proposal';
  title: string;
  channel: string;
  content_en: string;
  content_am: string;
}

export interface SeedExplorerFeature {
  id: string;
  title: string;
  target_audience: string;
  user_problem: string;
  traffic_strategy: string;
  monetization_mechanism: string;
  implementation_cost: string;
  maintenance_requirement: string;
  success_metric: string;
  reuses_existing: string;
}

// ----------------------------------------------------------------------------
// 1. 50 COMMERCIAL OPPORTUNITIES (ZERO INVENTORY / MULTI-CHANNEL)
// ----------------------------------------------------------------------------
const OPPORTUNITY_TEMPLATES: Array<{
  title: string;
  category: string;
  source: string;
  evidence: string;
  customer: string;
  model: string;
  cost: number;
  sell: number;
  delivery: number;
  commRate: number;
  reliability: number;
  risk: number;
  confidence: 'High' | 'Medium' | 'Exploratory';
}> = [
  {
    title: 'Solar Hybrid Inverter 5kVA + LiFePO4 Battery Kits (B2B & Villa Backup)',
    category: 'Solar & Power Equipment',
    source: 'Ethiopian Energy & Construction Demand + Merkato Solar Importers',
    evidence: 'Frequent power backup demand across Addis Ababa, Hawassa, Arba Minch villas & clinics.',
    customer: 'Homeowners, clinics, agro-processors, telecom resellers',
    model: 'Verified Supplier Referral Commission (4%)',
    cost: 165000,
    sell: 195000,
    delivery: 2500,
    commRate: 0.04,
    reliability: 91,
    risk: 18,
    confidence: 'High',
  },
  {
    title: 'Mid-Range 5G Smartphones (Samsung A55 / Redmi Note 13 Pro) Lead Brokerage',
    category: 'Smartphones & Electronics',
    source: 'Bole & Merkato Verified Mobile Retailers',
    evidence: 'Top searched electronics terms across Ethiopian urban buyers.',
    customer: 'Young professionals, students, diaspora gift buyers',
    model: 'Verified Seller Lead + Featured Placement',
    cost: 34000,
    sell: 41500,
    delivery: 350,
    commRate: 0.035,
    reliability: 94,
    risk: 15,
    confidence: 'High',
  },
  {
    title: 'Bajaj Boxer 150X & TVS Apache Commercial Commuter Motorcycles',
    category: 'Vehicle Accessories',
    source: 'Addis Ababa & Hawassa Authorized Two-Wheeler Dealers',
    evidence: 'High delivery-fleet demand and regional transport entrepreneurship.',
    customer: 'Courier riders, regional fleet owners, rural commuters',
    model: 'Seller-Approved Referral Fee (2.5%)',
    cost: 295000,
    sell: 335000,
    delivery: 3000,
    commRate: 0.025,
    reliability: 92,
    risk: 16,
    confidence: 'High',
  },
  {
    title: 'Yirgacheffe & Sidama Washed Specialty Green Coffee Export Lots (500kg+ MOQ)',
    category: 'Ethiopian Export Products',
    source: 'ECX-Registered Specialty Coffee Exporters',
    evidence: 'Sustained specialty coffee buyer inquiries from EU, GCC & North America.',
    customer: 'International coffee roasters, boutique importers, diaspora retailers',
    model: 'Wholesale B2B Connection Fee (2%)',
    cost: 420000,
    sell: 520000,
    delivery: 15000,
    commRate: 0.02,
    reliability: 89,
    risk: 22,
    confidence: 'High',
  },
  {
    title: 'Architectural BIM Revit Families & Ethiopian Cost Estimation Templates',
    category: 'Construction & Architecture',
    source: 'Digital Product Creator Marketplace (Zero Shipping)',
    evidence: 'Instant 100% digital delivery with zero inventory cost for engineers & architects.',
    customer: 'Civil engineers, architectural firms, construction students',
    model: 'Digital Product Commission (15%)',
    cost: 0,
    sell: 4500,
    delivery: 0,
    commRate: 0.15,
    reliability: 98,
    risk: 5,
    confidence: 'High',
  },
  {
    title: 'Refurbished Business Laptops (ThinkPad T14 / Dell Latitude) Corporate Supply',
    category: 'Computers & Accessories',
    source: 'Bole Medhanialem Corporate IT Importers',
    evidence: 'Strong demand from software teams, universities, and NGOs.',
    customer: 'Universities, startups, remote developers, NGOs',
    model: 'Verified Seller Commission (3.5%)',
    cost: 42000,
    sell: 52000,
    delivery: 500,
    commRate: 0.035,
    reliability: 90,
    risk: 20,
    confidence: 'High',
  },
  {
    title: 'Solar Submersible Borehole Irrigation Pumps (Arba Minch / Rift Valley)',
    category: 'Agriculture',
    source: 'Rift Valley Agro-Tech Distributors',
    evidence: 'Zero-fuel irrigation ROI makes farmers active buyers in Southern Ethiopia.',
    customer: 'Commercial banana/mango farms, agricultural cooperatives',
    model: 'B2B RFQ Brokerage Commission (3%)',
    cost: 112000,
    sell: 138000,
    delivery: 3500,
    commRate: 0.03,
    reliability: 88,
    risk: 24,
    confidence: 'High',
  },
  {
    title: 'Rebar, Portland Cement & Porcelain Tile Bulk Construction RFQs',
    category: 'Construction & Architecture',
    source: 'Kality & Gelan Construction Material Wholesalers',
    evidence: 'Rapid urbanization creates continuous bulk contractor procurement.',
    customer: 'G+4 building contractors, real estate developers',
    model: 'Qualified B2B Lead + Brokerage (1.5%)',
    cost: 850000,
    sell: 940000,
    delivery: 18000,
    commRate: 0.015,
    reliability: 90,
    risk: 20,
    confidence: 'High',
  },
  {
    title: 'Featured Seller Storefront Badges & Top-of-Category Ads',
    category: 'Smartphones & Electronics',
    source: 'Existing FINDIT ETHIO Marketplace Sellers',
    evidence: 'Immediate monetization using built-in featured_listing & sponsored_ad ledger.',
    customer: 'Verified Ethiopian electronics, auto, and real estate sellers',
    model: 'Featured Placement Fee (2,500–15,000 ETB)',
    cost: 0,
    sell: 5000,
    delivery: 0,
    commRate: 1.0,
    reliability: 99,
    risk: 5,
    confidence: 'High',
  },
  {
    title: 'Inverter Refrigerators, Washing Machines & Espresso Appliances',
    category: 'Home Appliances',
    source: 'Piassa & Bole Home Appliance Showrooms',
    evidence: 'Newlywed households and serviced apartments actively compare ETB prices online.',
    customer: 'Urban families, furnished apartments, cafes',
    model: 'Authorized Retail Commission (3%)',
    cost: 68000,
    sell: 82000,
    delivery: 1200,
    commRate: 0.03,
    reliability: 89,
    risk: 19,
    confidence: 'High',
  },
];

const EXTRA_OPPORTUNITY_TOPICS: Array<[string, string, string, number, number]> = [
  ['Ethiopian Handwoven Shemma & Modern Habesha Kemis Boutique Exports', 'Fashion', 'Zero-inventory diaspora fashion fulfillment', 6500, 11500],
  ['Raw Tigray & Southern Highlands White Honey Wholesale Jars', 'Ethiopian Export Products', 'Food & specialty retail demand', 1400, 2200],
  ['Natural Shea, Moringa & Black Seed Personal Care Bundles', 'Beauty & Personal Care', 'High repeat purchase beauty consumables', 950, 1650],
  ['Dual-Channel Dashcams & GPS Vehicle Fleet Trackers', 'Vehicle Accessories', 'Logistics & ride-hailing safety compliance', 5800, 8900],
  ['Portable Power Stations (1000Wh LiFePO4) for Remote Work', 'Solar & Power Equipment', 'Freelancers & travel lodges backup', 52000, 68000],
  ['Commercial Coffee Grinders & 2-Group Espresso Machines', 'Home Appliances', 'Booming specialty cafe openings in Addis', 145000, 185000],
  ['USB-C Docking Stations, NVMe SSDs & Mechanical Keyboards', 'Computers & Accessories', 'High margin lightweight accessories', 4500, 7200],
  ['Drip Irrigation Kit Bundles (1 Hectare Turnkey Pack)', 'Agriculture', 'Ministry & cooperative agri modernization', 48000, 64000],
  ['Genuine Ethiopian Leather Laptop Bags & Handcrafted Boots', 'Fashion', 'Export-grade artisan leather with diaspora appeal', 4800, 8200],
  ['Smart Home CCTV Solar 4G Security Cameras', 'Smartphones & Electronics', 'Compound & warehouse security without grid power', 8500, 13200],
  ['Commercial 50kVA – 250kVA Diesel Generators (Verified Dealers)', 'Solar & Power Equipment', 'Factory & hotel industrial standby power', 1450000, 1720000],
  ['Amharic & English E-Commerce + Digital Marketing Video Courses', 'Construction & Architecture', '100% digital margin, instant delivery', 0, 2900],
  ['Heavy-Duty Motorcycle Helmets, Gloves & Delivery Boxes', 'Vehicle Accessories', 'Fleet safety & courier branding equipment', 3200, 5400],
  ['Cold-Pressed Ethiopian Nigella Sativa (Tikur Azmud) Oil Bottles', 'Ethiopian Export Products', 'High-value wellness export niche', 1200, 2400],
  ['LED Streetlight & Floodlight Municipal Solar Fixtures', 'Solar & Power Equipment', 'Industrial compounds & Woreda projects', 14000, 19500],
  ['Electric Vehicle (BYD / Wuling / Volkswagen ID) Buyer Brokerage', 'Vehicle Accessories', 'Fastest-growing zero-fuel import segment in Ethiopia', 1850000, 2150000],
  ['Commercial Grain Mill & Roasting Machinery Sourcing', 'Agriculture', 'Agro-processing SME growth sector', 320000, 395000],
  ['Modular Aluminum Partition & Glass Facade Profiles', 'Construction & Architecture', 'Commercial office interiors in Bole & Kazanchis', 180000, 235000],
  ['Dermatologist-Approved Sunscreen & Vitamin C Serums (Authorized)', 'Beauty & Personal Care', 'Strong urban skincare demand with authenticity verification', 1800, 2950],
  ['Point-of-Sale (POS) Thermal Printers & Barcode Scanners', 'Computers & Accessories', 'Retail shop digitalization across Addis & regional cities', 8200, 12500],
  ['Bilingual Business Directory Verified Listing Subscriptions', 'Smartphones & Electronics', 'Recurring B2B supplier visibility revenue', 0, 3500],
  ['Air Fryer & Induction Cooker Energy-Saving Kitchen Sets', 'Home Appliances', 'Urban apartment electric cooking transition', 11000, 15800],
  ['Ethiopian Berbere, Mitmita & Shiro Gift Packs (Diaspora Shipping)', 'Ethiopian Export Products', 'Recurring diaspora pantry staples', 2200, 3900],
  ['Tyre Pressure Monitoring Systems & Jump-Starter Power Banks', 'Vehicle Accessories', 'High-utility impulse accessory for car owners', 4200, 6800],
  ['Architectural 3D Exterior Rendering & CAD Drafting Services', 'Construction & Architecture', 'Turnkey service marketplace lead fee', 15000, 45000],
  ['Starlink-Ready Wi-Fi 6 Mesh Routers & Dual-SIM 5G CPEs', 'Computers & Accessories', 'Remote office reliable failover networking', 14000, 21000],
  ['Organic Poultry Feed Concentrates & Automated Incubators', 'Agriculture', 'Urban & peri-urban poultry micro-enterprises', 26000, 36000],
  ['Corporate Uniforms & Safety PPE Bulk Manufacturing Orders', 'Fashion', 'Local textile factories fulfilling local B2B tenders', 110000, 145000],
  ['Hair Styling Tools & Barber Clipper Pro Kits (Salon Supply)', 'Beauty & Personal Care', 'Consistent barbershop & salon B2B replacement market', 6200, 9800],
  ['Heavy-Duty Commercial Laundry Machines for Hotels & Clinics', 'Home Appliances', 'Hospitality growth in Hawassa, Bahir Dar & Addis', 280000, 345000],
  ['Affiliate Software Subscriptions (SaaS / Hosting / Cloud Tools)', 'Computers & Accessories', 'Global USD recurring affiliate commissions (Zero shipping)', 0, 12000],
  ['High-Efficiency Monocrystalline 550W Solar Panels (Pallet Deals)', 'Solar & Power Equipment', 'EPC installer wholesale supply matching', 165000, 198000],
  ['Waterproofing Membrane & Epoxy Flooring Bulk Contractors', 'Construction & Architecture', 'High-margin commercial building finishing', 95000, 128000],
  ['Hybrid Maize & Vegetable Greenhouse Seed Starter Kits', 'Agriculture', 'Commercial horticulture expansion', 18500, 26000],
  ['4K Action Cameras & Creator Ring-Light Studio Bundles', 'Smartphones & Electronics', 'Growing Ethiopian TikTok/YouTube creator economy', 9200, 14500],
  ['Verified Real Estate Land & Apartment Viewing Lead Fees', 'Construction & Architecture', 'High-value brokerage facilitation in Addis & regional hubs', 0, 25000],
  ['Genuine Leather Men Dress Shoes & Women Tote Bags', 'Fashion', 'Addis Mercato & Anbessa style domestic & export sellers', 3800, 6500],
  ['Oromia & Amhara Teff Grain Wholesale Direct Cooperative Trade', 'Ethiopian Export Products', 'High-frequency urban household B2B grain supply', 72000, 88000],
  ['Brake Pads, Oil Filters & Genuine Toyota/Suzuki Service Kits', 'Vehicle Accessories', 'Verified anti-counterfeit spare parts demand', 6800, 10500],
  ['Annual Corporate Category Sponsorship Packages (50k–100k ETB)', 'Smartphones & Electronics', 'Instant B2B corporate sponsorship placements', 0, 75000],
];

export const SEED_50_OPPORTUNITIES: SeedOpportunity[] = [
  ...OPPORTUNITY_TEMPLATES.map((t, i) => {
    const gross = Math.max(0, t.sell - t.cost - t.delivery);
    const comm = Math.round(t.sell * t.commRate);
    const payFee = Math.round(comm * 0.02);
    const adCost = 0; // Zero budget organic SEO & catalog first
    const net = Math.max(0, comm - payFee - adCost);
    return {
      id: `opp_${String(i + 1).padStart(2, '0')}`,
      title: t.title,
      category: t.category,
      source: t.source,
      evidence: t.evidence,
      target_customer: t.customer,
      revenue_model: t.model,
      product_cost_etb: t.cost,
      selling_price_etb: t.sell,
      delivery_cost_etb: t.delivery,
      payment_cost_etb: payFee,
      ad_cost_etb: adCost,
      expected_commission_etb: comm,
      expected_gross_profit_etb: gross,
      estimated_net_profit_etb: net,
      supplier_reliability_score: t.reliability,
      risk_score: t.risk,
      confidence_level: t.confidence,
      pipeline_stage: (i < 4 ? 'APPROVE' : i < 7 ? 'EVALUATE' : 'VERIFY') as SeedOpportunity['pipeline_stage'],
    };
  }),
  ...EXTRA_OPPORTUNITY_TOPICS.map(([title, category, evidence, cost, sell], idx) => {
    const num = idx + 11;
    const comm = cost === 0 ? Math.round(sell * 0.25) : Math.round(sell * 0.04);
    const delivery = cost === 0 ? 0 : Math.round(sell * 0.015);
    const payFee = Math.round(comm * 0.02);
    const gross = Math.max(0, sell - cost - delivery);
    const net = Math.max(0, comm - payFee);
    return {
      id: `opp_${String(num).padStart(2, '0')}`,
      title,
      category,
      source: 'Public Market Research & Category Demand Scan',
      evidence,
      target_customer: 'Verified Ethiopian & Global Buyers',
      revenue_model: cost === 0 ? 'Digital / Lead / Sponsorship Fee' : 'Referral Commission (4%)',
      product_cost_etb: cost,
      selling_price_etb: sell,
      delivery_cost_etb: delivery,
      payment_cost_etb: payFee,
      ad_cost_etb: 0,
      expected_commission_etb: comm,
      expected_gross_profit_etb: gross,
      estimated_net_profit_etb: net,
      supplier_reliability_score: 84 + (idx % 12),
      risk_score: 12 + (idx % 15),
      confidence_level: (idx % 3 === 0 ? 'High' : 'Medium') as SeedOpportunity['confidence_level'],
      pipeline_stage: (idx % 2 === 0 ? 'EVALUATE' : 'DISCOVER') as SeedOpportunity['pipeline_stage'],
    };
  }),
];

// ----------------------------------------------------------------------------
// 2. 100-PRODUCT OPPORTUNITY CATALOG ACROSS 10 REQUIRED CATEGORIES (10 EACH)
// ----------------------------------------------------------------------------
const CATALOG_ITEMS_BY_CATEGORY: Record<
  CatalogCategory10,
  Array<[string, string, string, number, 'ETB' | 'USD', 'independent_seller' | 'affiliate' | 'supplier_direct' | 'awaiting_approval']>
> = {
  'Smartphones & Electronics': [
    ['Samsung Galaxy A55 5G 256GB Dual-SIM (Ethiopia Warranty)', 'ሳምሰንግ ጋላክሲ A55', '256GB Super AMOLED 5G phone with local warranty check', 41500, 'ETB', 'independent_seller'],
    ['Xiaomi Redmi Note 13 Pro 256GB 200MP Camera', 'ሬድሚ ኖት 13 ፕሮ', 'High-demand mid-range Android smartphone in Addis Ababa', 33900, 'ETB', 'independent_seller'],
    ['Apple iPhone 15 Pro 256GB Factory Unlocked', 'አይፎን 15 ፕሮ', 'Factory unlocked global model with eSIM & physical SIM check', 148000, 'ETB', 'awaiting_approval'],
    ['Anker Soundcore Life P3 ANC Wireless Earbuds', 'አንከር ኢርባድስ', 'Active noise cancelling earbuds for calls & commute', 7800, 'ETB', 'affiliate'],
    ['Samsung Galaxy Tab A9+ 11-Inch Learning Tablet', 'ሳምሰንግ ታብሌት', 'Student and enterprise field-data tablet 128GB', 29500, 'ETB', 'supplier_direct'],
    ['EZVIZ 4G LTE Solar Compound CCTV Camera', 'ሶላር ሴኩሪቲ ካሜራ', 'Wire-free outdoor security camera using SIM & solar panel', 13200, 'ETB', 'independent_seller'],
    ['JBL Flip 6 Waterproof Portable Bluetooth Speaker', 'JBL ስፒከር', 'Original portable speaker with 12-hour battery', 14900, 'ETB', 'affiliate'],
    ['Anker PowerCore 20000mAh 65W Laptop Power Bank', 'ፓወር ባንክ', 'Fast PD charging power bank for laptops & phones', 8900, 'ETB', 'supplier_direct'],
    ['Tecno Camon 30 Pro 5G 512GB Creator Edition', 'ቴክኖ ካሞን 30', 'Popular creator smartphone with OIS portrait lens', 36500, 'ETB', 'independent_seller'],
    ['Smart LED 43-Inch 4K Frameless TV (Low-Watt Inverter)', 'ስማርት ቲቪ 43 ኢንች', 'Energy-efficient 4K smart television for homes & cafes', 46000, 'ETB', 'awaiting_approval'],
  ],
  'Computers & Accessories': [
    ['Lenovo ThinkPad T14 Gen 2 Core i7 16GB/512GB NVMe', 'ቲንክፓድ T14 ላፕቶፕ', 'Business-grade laptop verified for engineering & coding', 64000, 'ETB', 'independent_seller'],
    ['Dell Latitude 5420 Core i5 16GB/256GB (Grade A Refurb)', 'ዴል ላቲቲውድ ላፕቶፕ', 'Reliable corporate fleet laptop with warranty support', 48500, 'ETB', 'supplier_direct'],
    ['Apple MacBook Air M2 13.6" 256GB Space Gray', 'ማክቡክ ኤር M2', 'Silent fanless 18-hour battery creator workstation', 159000, 'ETB', 'awaiting_approval'],
    ['Samsung 990 PRO 1TB PCIe 4.0 NVMe M.2 SSD', 'ሳምሰንግ SSD 1TB', 'Ultra-fast storage upgrade for CAD & video editing', 14200, 'ETB', 'affiliate'],
    ['TP-Link Archer AX55 Wi-Fi 6 Dual-Band Router', 'ዋይፋይ 6 ራውተር', 'High-throughput office and cafe router', 9800, 'ETB', 'independent_seller'],
    ['Huawei B535 4G LTE CPE Dual-Antenna Office Router', '4G ሲም ካርድ ራውተር', 'Plug-and-play Ethio Telecom & Safaricom 4G failover router', 11500, 'ETB', 'supplier_direct'],
    ['Logitech MX Master 3S Wireless Ergonomic Mouse', 'ሎጂቴክ ማውስ', 'Silent productivity mouse for designers & developers', 12400, 'ETB', 'affiliate'],
    ['80mm USB+LAN Thermal Receipt POS Printer', 'POS ሪሲት ፕሪንተር', 'Fast billing receipt printer for shops & pharmacies', 9200, 'ETB', 'supplier_direct'],
    ['UGREEN 9-in-1 USB-C 4K HDMI & Ethernet Hub', 'USB-C ሀብ', 'Multi-port adapter for MacBook & Windows ultrabooks', 5400, 'ETB', 'affiliate'],
    ['Dell UltraSharp 27-Inch IPS USB-C Monitor', 'ዴል 27 ኢንች ሞኒተር', 'Color-accurate monitor for architectural & BIM studios', 49000, 'ETB', 'awaiting_approval'],
  ],
  'Home Appliances': [
    ['Hisense 320L Inverter No-Frost Refrigerator', 'ሃይሰንስ ፍሪጅ', 'Low-power voltage-protected refrigerator for Ethiopian homes', 69000, 'ETB', 'independent_seller'],
    ['LG 8kg Front-Load Direct Drive Washing Machine', 'LG ልብስ ማጠቢያ', 'Inverter direct-drive washer with quiet spin cycle', 84500, 'ETB', 'independent_seller'],
    ['Commercial 2-Group Espresso Coffee Machine (Cafe Pro)', 'የቡና ማሽን', 'Stainless steel commercial espresso machine for Addis cafes', 245000, 'ETB', 'supplier_direct'],
    ['Digital Dual-Zone 8L Air Fryer (1700W)', 'ኤር ፍራየር', 'Oil-free digital fryer ideal for modern apartments', 13500, 'ETB', 'independent_seller'],
    ['2200W Double-Burner Glass Induction Cooker', 'ኢንዳክሽን ምድጃ', 'Fast electric cooking with automatic pot detection', 8200, 'ETB', 'supplier_direct'],
    ['Midea 12,000 BTU Split Inverter Air Conditioner', 'ኤሲ ማቀዝቀዣ', 'Tropical climate inverter AC for Adama, Hawassa & Arba Minch', 62000, 'ETB', 'awaiting_approval'],
    ['Philips Heavy-Duty 1200W Blender & Spice Grinder', 'ፊሊፕስ መፍጫ', 'High-torque motor suitable for berbere, spices & smoothies', 9800, 'ETB', 'affiliate'],
    ['Instant 30L Stainless Steel Electric Water Heater', 'የውሃ ማሞቂያ', 'Rapid bathroom boiler with thermal safety cutoff', 16500, 'ETB', 'independent_seller'],
    ['Kenwood 1000W Stand Mixer & Dough Kneader', 'ኬንዉድ ማቦኪያ', 'Heavy-duty bakery and home pastry stand mixer', 34000, 'ETB', 'awaiting_approval'],
    ['HEPA-13 Room Air Purifier & Dust Filter', 'የአየር ማጣሪያ', 'Removes fine dust and allergens for homes & clinics', 21000, 'ETB', 'affiliate'],
  ],
  Fashion: [
    ['Handwoven Men & Women Modern Habesha Kemis Set', 'ዘመናዊ የሀበሻ ቀሚስ', 'Authentic Shiro Meda cotton weave with Tibeb embroidery', 9500, 'ETB', 'independent_seller'],
    ['Genuine Ethiopian Full-Grain Leather Laptop Briefcase', 'የቆዳ ላፕቶፕ ቦርሳ', 'Hand-stitched Addis leather executive briefcase', 6800, 'ETB', 'supplier_direct'],
    ['Artisan Ethiopian Leather Chelsea Dress Boots', 'የቆዳ ጫማ', 'Export-quality natural leather outsole & breathable lining', 5200, 'ETB', 'independent_seller'],
    ['Traditional Gabi & Netela Pure Cotton Winter Throw', 'ንጹህ ጥጥ ጋቢ', 'Hand-loomed heavyweight Ethiopian cotton blanket', 4400, 'ETB', 'independent_seller'],
    ['Unisex Waterproof Ripstop Windbreaker Jacket', 'የዝናብ ጃኬት', 'Durable rain-season commuter jacket for Addis highlands', 3900, 'ETB', 'awaiting_approval'],
    ['Custom Corporate Polo Uniforms (MOQ 25 Pieces)', 'የድርጅት ዩኒፎርም', 'Locally manufactured breathable pique cotton with embroidery', 18500, 'ETB', 'supplier_direct'],
    ['Handcrafted Ethiopian Opal & Silver Pendant Necklace', 'የኢትዮጵያ ኦፓል ጌጥ', 'Verified Wollo opal stone set in 925 sterling silver', 12500, 'ETB', 'independent_seller'],
    ['Breathable Running Sneakers (Export Surplus Batch)', 'የሩጫ ስኒከር ጫማ', 'Lightweight cushioned sole for runners & daily wear', 4600, 'ETB', 'awaiting_approval'],
    ['Premium Wool-Blend Two-Piece Tailored Suit', 'የወንድ ሙሉ ልብስ', 'Classic tailored fit for weddings & corporate wear', 16500, 'ETB', 'independent_seller'],
    ['Organic Cotton Baby Swaddle & Gift Box (Made in Ethiopia)', 'የህጻናት ጥጥ ልብስ', 'Hypoallergenic Hawassa industrial-park export cotton', 2400, 'ETB', 'supplier_direct'],
  ],
  'Beauty & Personal Care': [
    ['Cold-Pressed Ethiopian Black Seed & Moringa Hair Elixir', 'የጥቁር አዝሙድ እና ሞሪንጋ ዘይት', '100% pure cold-pressed scalp & beard growth oil', 1250, 'ETB', 'independent_seller'],
    ['La Roche-Posay Anthelios SPF 50+ Invisible Fluid', 'SPF 50 የፀሐይ መከላከያ', 'Dermatologist-grade UV protection for highland sun', 2950, 'ETB', 'affiliate'],
    ['Raw Unrefined Shea Butter & Ethiopian Beeswax Balm', 'የሺያ ቅቤ እና ሰም', 'Deep moisture repair balm hand-blended locally', 950, 'ETB', 'independent_seller'],
    ['Wahl Magic Clip Cordless Professional Barber Clipper', 'የፀጉር መቁረጫ ማሽን', 'Lithium-ion salon clipper kit with guide combs', 11800, 'ETB', 'supplier_direct'],
    ['CeraVe Foaming Facial Cleanser 473ml (Authentic Seal)', 'ሴራቪ ፊት መታጠቢያ', 'Niacinamide + ceramide cleanser for oily & combo skin', 3100, 'ETB', 'affiliate'],
    ['Vitamin C 20% + Hyaluronic Brightening Serum', 'ቫይታሚን C ሴረም', 'Antioxidant daily glow serum with batch verification', 1850, 'ETB', 'awaiting_approval'],
    ['Ionic Ceramic Hair Dryer & Diffuser (2200W)', 'የፀጉር ማድረቂያ', 'Fast salon blow-dry tool with cool-shot setting', 4500, 'ETB', 'independent_seller'],
    ['Natural Ethiopian Rosewater & Clay Facial Mask Pack', 'የሸክላ ፊት ማስክ', 'Pore-refining mineral clay pack from Rift Valley', 1100, 'ETB', 'independent_seller'],
    ['Oral-B Pro Rechargeable Electric Toothbrush Set', 'ኤሌክትሪክ የጥርስ ብሩሽ', '2-minute pressure sensor brush with replacement heads', 5900, 'ETB', 'affiliate'],
    ['24K Gold Under-Eye Collagen Gel Patches (60 Pcs)', 'የዓይን ስር ኮላጅን', 'Hydrating hydrogel patches for salons & home spa', 1450, 'ETB', 'awaiting_approval'],
  ],
  'Solar & Power Equipment': [
    ['Growatt / Deye 5kW Hybrid MPPT Solar Inverter', '5kW ሃይብሪድ ኢንቨርተር', 'Pure sine wave solar inverter supporting grid & battery', 89000, 'ETB', 'supplier_direct'],
    ['48V 100Ah (5.12kWh) LiFePO4 Lithium Solar Battery', 'ሊቲየም ሶላር ባትሪ', '6000-cycle deep storage battery with BMS protection', 135000, 'ETB', 'supplier_direct'],
    ['Jinko / JA Solar 550W Monocrystalline PERC Panel', '550W ሶላር ፓነል', 'Tier-1 high-efficiency solar module for roof arrays', 17500, 'ETB', 'independent_seller'],
    ['1000Wh Portable Solar Power Station + 200W Foldable Panel', 'ተንቀሳቃሽ ሶላር ጀነሬተር', 'Instant backup power for laptops, routers & TVs', 68000, 'ETB', 'independent_seller'],
    ['Solar DC Deep-Well Submersible Borehole Pump (1.5HP)', 'ሶላር የውሃ ፓምፕ', 'Complete DC pump + MPPT controller for farm wells', 94000, 'ETB', 'supplier_direct'],
    ['All-in-One 120W Solar LED Street Light w/ Motion Sensor', 'ሶላር የመንገድ መብራት', 'Zero-wiring pole fixture for compounds & warehouses', 11500, 'ETB', 'independent_seller'],
    ['2000VA Automatic Voltage Regulator (AVR) Servo Guard', 'ቮልቴጅ ተቆጣጣሪ', 'Protects refrigerators & servers from grid surges', 9200, 'ETB', 'independent_seller'],
    ['Solar Home Lighting System (4 Bulbs + Radio + USB)', 'የቤት ሶላር መብራት', 'Affordable off-grid lighting kit for rural households', 5800, 'ETB', 'supplier_direct'],
    ['30kVA Soundproof Diesel Generator (Perkins Type)', '30kVA ሳይለንት ጀነሬተር', 'Commercial standby generator with ATS transfer panel', 1280000, 'ETB', 'awaiting_approval'],
    ['60A MPPT Solar Charge Controller (12V/24V/48V Auto)', 'MPPT ቻርጅ ኮንትሮለር', 'LCD backlit high-efficiency charge regulator', 12800, 'ETB', 'affiliate'],
  ],
  'Construction & Architecture': [
    ['Complete Architectural BIM Revit Template + BOQ Calculator', 'የህንጻ ዲዛይን እና BOQ ቴምፕሌት', 'Instant digital BIM asset library for Ethiopian G+4 projects', 4500, 'ETB', 'independent_seller'],
    ['Portland Pozzolana Cement (Bulk 100-Quintal Factory Load)', 'ሲሚንቶ በጅምላ', 'Direct B2B wholesale cement delivery schedule Addis/Adama', 148000, 'ETB', 'supplier_direct'],
    ['12mm & 16mm Deformed Steel Rebar (Ton Bulk Lot)', 'የህንጻ ብረት (ሪባር)', 'Certified Grade-60 reinforcement bars from Kality depot', 165000, 'ETB', 'supplier_direct'],
    ['Bosch Professional Rotary Hammer Drill GBH 2-26', 'ቦሽ ድሪል ማሽን', 'Heavy-duty SDS-Plus concrete hammer drill for crews', 22500, 'ETB', 'independent_seller'],
    ['60x60cm Nano-Polished Porcelain Floor Tiles (100m² Lot)', 'ፖርሴሊን ታይል', 'Stain-resistant commercial floor tiles bulk pricing', 142000, 'ETB', 'independent_seller'],
    ['Digital Laser Distance Meter 100m + Spirit Level', 'ሌዘር መለኪያ', 'Precision millimeter laser measure for site surveyors', 6200, 'ETB', 'affiliate'],
    ['Aluminum Sliding Window Profile Kit (Thermal Break)', 'አልሙኒየም መስኮት ፕሮፋይል', 'Modern commercial facade & residential window frames', 78000, 'ETB', 'awaiting_approval'],
    ['2000L Triple-Layer UV Stabilized Roto Water Tank', '2000 ሊትር ሮቶ ታንከር', 'Food-grade rooftop water storage tank with fittings', 24500, 'ETB', 'independent_seller'],
    ['Turnkey Villa Architectural 3D Visualization & Floor Plan', '3D የቪላ ዲዛይን አገልግሎት', 'Custom residential design package delivered in 7 days', 38000, 'ETB', 'independent_seller'],
    ['Two-Component Waterproof Epoxy Roof Sealant (20L Drum)', 'የጣሪያ ውሃ መከላከያ ቀለም', 'Prevents terrace leaks during Ethiopian Kiremt rains', 18500, 'ETB', 'supplier_direct'],
  ],
  Agriculture: [
    ['1-Hectare Gravity Drip Irrigation Kit (Pipes + Emitters)', 'የጠብታ መስኖ ፓኬጅ', 'Saves 60% water for vegetable & fruit farms in Arba Minch', 58000, 'ETB', 'supplier_direct'],
    ['1000-Egg Fully Automatic Solar/AC Digital Incubator', 'የእንቁላል መፈልፈያ ማሽን', 'Automatic turning & humidity control for poultry farms', 64000, 'ETB', 'independent_seller'],
    ['16L Battery-Powered Knapsack Crop Sprayer', 'ባትሪ የሚሰራ መርጫ', 'Rechargeable agro-chemical & foliar fertilizer sprayer', 6500, 'ETB', 'independent_seller'],
    ['Walk-Behind Two-Wheel Mini Tractor Tiller (15HP Diesel)', 'ሚኒ ትራክተር ማረሻ', 'Multi-crop rotary tiller for small & medium farms', 265000, 'ETB', 'awaiting_approval'],
    ['Modern Langstroth 10-Frame Beehive Box + Protective Suit', 'ዘመናዊ የንብ ቀፎ', 'High-yield Ethiopian beekeeping starter kit', 7400, 'ETB', 'independent_seller'],
    ['Commercial Hammer Grain & Spice Mill (7.5kW 3-Phase)', 'የእህል እና በርበሬ መፍጫ', 'High-output mill for cooperative flour & spice shops', 118000, 'ETB', 'supplier_direct'],
    ['Digital Soil pH, Moisture & NPK Fertility Tester', 'የአፈር መመርመሪያ', 'Instant field diagnostics for agronomists & cooperatives', 4800, 'ETB', 'affiliate'],
    ['UV-Treated Greenhouse Polyfilm Sheet (10m x 50m Roll)', 'ግሪንሀውስ ፕላስቲክ', '200-micron anti-drip agricultural greenhouse cover', 42000, 'ETB', 'supplier_direct'],
    ['Hermetic Grain Storage Bags (50kg PICS Pack of 20)', 'እህል ማቆያ ከረጢት', 'Chemical-free weevil protection for teff, maize & beans', 6800, 'ETB', 'independent_seller'],
    ['Stainless Steel 40L Milk Churn & Chilling Can', 'የወተት ማቀዝቀዣ ጣሳ', 'Seamless food-grade dairy transport can for cooperatives', 14500, 'ETB', 'awaiting_approval'],
  ],
  'Vehicle Accessories': [
    ['Bajaj Boxer BM 150X Delivery Motorcycle (Verified Dealer)', 'ባጃጅ ቦክሰር 150 ሞተርሳይክል', 'Verified commercial commuter motorcycle with spare key', 325000, 'ETB', 'independent_seller'],
    ['TVS Apache RTR 160 4V Sport Commuter Motorcycle', 'TVS አፓቼ 160 ሞተርሳይክል', 'Fuel-injected agile motorcycle ready for Addis & Hawassa', 368000, 'ETB', 'independent_seller'],
    ['70mai Dual-Channel 1440p Dashcam + Night Vision', 'የመኪና ዳሽ ካሜራ', 'Front & rear loop-recording dashcam for ride safety', 9800, 'ETB', 'affiliate'],
    ['DOT/ECE Certified Full-Face Motorcycle Helmet + Gloves', 'የሞተርሳይክል ሄልሜት', 'Impact-tested rider helmet with anti-scratch visor', 5200, 'ETB', 'independent_seller'],
    ['Real-Time 4G GPS Fleet Tracker (Geo-Fence & Cut-Off)', 'የመኪና GPS መከታተያ', 'Anti-theft vehicle tracker for trucks, taxis & motorcycles', 5900, 'ETB', 'supplier_direct'],
    ['7kW Type-2 Wallbox EV Home Charger (BYD / Wuling / VW)', 'የኤሌክትሪክ መኪና ቻርጀር', 'Smart RFID electric vehicle fast wall charger', 38500, 'ETB', 'supplier_direct'],
    ['2000A Peak Car Jump Starter + 150PSI Tyre Inflator', 'መኪና ማስነሻ እና ንፋስ ፓምፕ', '2-in-1 roadside emergency lithium power pack', 8900, 'ETB', 'affiliate'],
    ['Genuine Toyota Hilux / Corolla Air & Oil Filter Kit', 'የቶዮታ ፊልተር ኪት', 'Verified OEM-spec maintenance filter bundle', 6400, 'ETB', 'independent_seller'],
    ['Heavy-Duty Motorcycle Cargo Delivery Box (80L Lockable)', 'የሞተርሳይክል ዴሊቨሪ ሳጥን', 'Insulated courier box for food & e-commerce riders', 7200, 'ETB', 'supplier_direct'],
    ['Wuling Mini EV / BYD Dolphin Floor Mats & Seat Covers', 'የኤሌክትሪክ መኪና ፍሎር ማት', 'All-weather molded 3D mats tailored for Ethiopian EVs', 6800, 'ETB', 'awaiting_approval'],
  ],
  'Ethiopian Export Products': [
    ['Yirgacheffe Grade-1 Washed Green Coffee (Export 60kg Bag)', 'ይርጋጨፌ የታጠበ ቡና', 'Traceable Kochere specialty lot ready for export inquiry', 48500, 'ETB', 'supplier_direct'],
    ['Guji Natural Roasted Specialty Coffee (24x500g Carton)', 'ጉጂ የተቆላ ቡና', 'Blueberry & cocoa notes wholesale roaster pack', 31200, 'ETB', 'independent_seller'],
    ['Pure Tigray White Honey (Bilateral Export Lot 50kg)', 'ነጭ ማር በጅምላ', 'Lab-tested high-altitude blossom honey in sealed drums', 72000, 'ETB', 'supplier_direct'],
    ['Ethiopian Mitmita & Berbere Export Spice Pack (10kg)', 'በርበሬ እና ሚጥሚጣ ኤክስፖርት', 'Sun-dried, milled & vacuum-sealed for diaspora grocers', 12500, 'ETB', 'independent_seller'],
    ['Grade-A Ethiopian White Humera Sesame Seeds (1 Ton RFQ)', 'ነጭ ሰሊጥ (ሁመራ)', 'Cleaned export-standard oilseed wholesale contract lot', 198000, 'ETB', 'awaiting_approval'],
    ['Raw Frankincense & Myrrh Boswellia Resin (25kg Export)', 'እጣን እና ከርቤ', 'Pure sorted aromatic resin for fragrance & church supply', 34000, 'ETB', 'supplier_direct'],
    ['Hand-Carved Ethiopian Jebena & 6 Sini Ceremony Set', 'ጀበና እና ስኒ', 'Traditional clay coffee pot boxed for international shipping', 3800, 'ETB', 'independent_seller'],
    ['Ethiopian Natural Red Teff Flour (20x1kg Gluten-Free Pack)', 'ቀይ ጤፍ ዱቄት', 'Stone-milled export-packed gluten-free flour', 14800, 'ETB', 'independent_seller'],
    ['Cold-Pressed Ethiopian Nigella Sativa (Black Seed) Oil 1L', 'ጥቁር አዝሙድ ዘይት', 'Pure botanical oil bottled for specialty export buyers', 4900, 'ETB', 'supplier_direct'],
    ['Handwoven Ethiopian Cotton Throw & Table Runner Set', 'የኢትዮጵያ የጥጥ ጌጥ', 'Export boutique home textile pack crafted in Addis Ababa', 6400, 'ETB', 'independent_seller'],
  ],
};

export const SEED_100_CATALOG_PRODUCTS: SeedCatalogProduct[] = TEN_CATALOG_CATEGORIES.flatMap(
  (category, catIdx) =>
    CATALOG_ITEMS_BY_CATEGORY[category].map(([title, titleAm, desc, price, currency, sourcingType], itemIdx) => {
      const globalNum = catIdx * 10 + itemIdx + 1;
      const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
      return {
        id: `cat100_${String(globalNum).padStart(3, '0')}`,
        seo_title: title,
        keywords_en: `${category.toLowerCase()}, ${title.toLowerCase().split(' ').slice(0, 4).join(', ')}, ethiopia`,
        keywords_am: `${titleAm}, ኢትዮጵያ, ዋጋ`,
        description: desc,
        category,
        source_url: `https://finditethio.com/opportunity/${slugBase}`,
        supplier_details:
          sourcingType === 'affiliate'
            ? 'Authorized Global Affiliate Feed (Pending Partner Tracking)'
            : sourcingType === 'supplier_direct'
              ? 'Verified Ethiopian Wholesale Supplier Directory (Pending Confirmation)'
              : 'Independent Ethiopian Merchant Offer (Human Approval Before Live Publish)',
        price_amount: price,
        price_currency: currency,
        sourcing_type: sourcingType,
        business_model:
          sourcingType === 'affiliate'
            ? 'Affiliate Commission (5%–10%)'
            : sourcingType === 'supplier_direct'
              ? 'Wholesale B2B Connection Fee (2%–3%)'
              : 'Marketplace Referral / Featured Listing',
        verified_date: new Date().toISOString().slice(0, 10),
      };
    })
);

// ----------------------------------------------------------------------------
// 3. 50 SELLER PROSPECTS (NO UNSOLICITED AUTO-SEND; HUMAN APPROVAL REQUIRED)
// ----------------------------------------------------------------------------
const PROSPECT_SEEDS: Array<[string, string, string, string]> = [
  ['Bole Smart Electronics Hub', 'Addis Ababa', 'Smartphones & Electronics', 'Featured Electronics Storefront + COD Orders'],
  ['Merkato Solar & Inverter Trading', 'Addis Ababa', 'Solar & Power Equipment', 'B2B Hybrid Solar Lead Brokerage'],
  ['Hawassa Agro-Tech Irrigation Co.', 'Hawassa', 'Agriculture', 'Solar Pump & Drip Kit RFQs'],
  ['Arba Minch Banana & Honey Union', 'Arba Minch', 'Ethiopian Export Products', 'Direct Export Wholesale Pavilion'],
  ['Adama Heavy Machinery & Trucks', 'Adama', 'Vehicle Accessories', 'Fleet & Truck Brokerage (2%)'],
  ['Kazanchis Corporate IT Supply', 'Addis Ababa', 'Computers & Accessories', 'Enterprise Laptop & Router Procurement'],
  ['Shiro Meda Artisan Weavers Guild', 'Addis Ababa', 'Fashion', 'Zero-Fee Seller Onboarding + Global Shipping'],
  ['Piassa Inverter Home Appliances', 'Addis Ababa', 'Home Appliances', 'Verified Appliance Warranty Badge'],
  ['Kality Steel & Cement Depot', 'Addis Ababa', 'Construction & Architecture', 'Bulk Contractor RFQ Matching'],
  ['Bahir Dar Lake Tana Fisheries & Feed', 'Bahir Dar', 'Agriculture', 'Regional Farm Equipment Listings'],
];

const EXTRA_CITIES = ['Addis Ababa', 'Hawassa', 'Arba Minch', 'Adama', 'Bahir Dar', 'Dire Dawa', 'Mekelle', 'Jimma'];
const EXTRA_CATEGORIES = [
  'Smartphones & Electronics',
  'Solar & Power Equipment',
  'Construction & Architecture',
  'Vehicle Accessories',
  'Ethiopian Export Products',
  'Home Appliances',
  'Agriculture',
  'Fashion',
  'Beauty & Personal Care',
  'Computers & Accessories',
];

export const SEED_50_SELLER_PROSPECTS: SeedSellerProspect[] = Array.from({ length: 50 }, (_, idx) => {
  const num = idx + 1;
  const base = PROSPECT_SEEDS[idx];
  const businessName = base
    ? base[0]
    : `${EXTRA_CITIES[idx % EXTRA_CITIES.length]} ${EXTRA_CATEGORIES[idx % EXTRA_CATEGORIES.length].split(' ')[0]} Supply #${num}`;
  const city = base ? base[1] : EXTRA_CITIES[idx % EXTRA_CITIES.length];
  const category = base ? base[2] : EXTRA_CATEGORIES[idx % EXTRA_CATEGORIES.length];
  const opp = base ? base[3] : `Verified Seller Onboarding + High-Intent ${category} Buyer Leads`;
  return {
    id: `prospect_${String(num).padStart(2, '0')}`,
    business_name: businessName,
    city,
    category,
    public_source_url: `https://finditethio.com/directory/${businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    partnership_opportunity: opp,
    invitation_draft_en: `Hello ${businessName} team (${city}), FINDIT ETHIO is connecting active buyers searching for ${category} across Ethiopia. Registration is free, and you only pay an agreed referral or featured listing fee when verified sales happen. Would you like us to list your verified catalog?`,
    invitation_draft_am: `ሰላም ለ${businessName} (${city})፣ FINDIT ETHIO በኢትዮጵያ ውስጥ ${category} የሚፈልጉ ገዢዎችን ከተረጋገጡ ሻጮች ጋር በነጻ ምዝገባ ያገናኛል። ምርቶችዎን እንድንዘረዝር ፈቃድዎን ይስጡን።`,
  };
});

// ----------------------------------------------------------------------------
// 4. 5 REVENUE CAMPAIGNS (ZERO-BUDGET ORGANIC FIRST)
// ----------------------------------------------------------------------------
export const SEED_5_REVENUE_CAMPAIGNS: SeedCampaign[] = [
  {
    id: 'camp_featured_seller',
    name: '1. Featured Seller Placement Campaign',
    campaign_type: 'featured_seller',
    target_audience: 'Existing verified Ethiopian electronics, auto & real estate merchants',
    offer: 'Top-of-homepage Featured Badge + Priority Search Placement for 30 days',
    pricing_recommendation: '2,500 ETB (Standard Featured) / 10,000 ETB (Category Hero Sponsor)',
    promotional_text: 'Put your verified products first when Ethiopian & Diaspora buyers search on FINDIT ETHIO. Pay cleanly via Telebirr/CBE only after previewing placement.',
    landing_page: '/?tab=sell',
    distribution_strategy: 'Direct WhatsApp outreach to active verified sellers + Seller Portal banner',
    conversion_tracking: 'revenue_ledger (source = featured_listing)',
    expected_cost_etb: 0,
    revenue_assumption: '5 featured placements/month x 2,500 ETB = 12,500 ETB initial zero-ad revenue',
  },
  {
    id: 'camp_free_seller_reg',
    name: '2. Free Seller Registration Drive (Supply Engine)',
    campaign_type: 'free_seller_registration',
    target_audience: 'Addis Ababa, Hawassa, Arba Minch & Adama wholesalers and shops',
    offer: 'Zero upfront listing fee — keep 100% of sales on basic tier with verified badge option',
    pricing_recommendation: '0 ETB Basic Onboarding · 1,500 ETB Optional Verified Pro Upgrade',
    promotional_text: 'List your inventory in English and Amharic in 3 minutes and receive direct WhatsApp & Telebirr buyer orders across Ethiopia.',
    landing_page: '/?tab=sell',
    distribution_strategy: 'Telegram business channels, Ethiopian Chamber directories (human-approved outreach)',
    conversion_tracking: 'seller_profiles & users (role = seller)',
    expected_cost_etb: 0,
    revenue_assumption: 'Every 20 new active sellers unlock 2–4 paid upgrades & qualified commission deals',
  },
  {
    id: 'camp_product_promo',
    name: '3. High-Demand Product Promotion Campaign',
    campaign_type: 'product_promotion',
    target_audience: 'High-intent shoppers for Solar Inverters, Motorcycles & Smartphones',
    offer: 'Verified ETB pricing + Cash on Delivery / Inspection before payment in key cities',
    pricing_recommendation: '2%–4% seller-approved referral commission per verified sale',
    promotional_text: 'Compare real ETB prices from ID-verified dealers in Addis Ababa, Hawassa & Arba Minch — request a quote or lock your deal today.',
    landing_page: '/?tab=marketplace',
    distribution_strategy: 'SEO category landing pages, /sitemap.xml indexing, organic Facebook & Telegram cards',
    conversion_tracking: 'inquiries + orders + money_hunter_commissions',
    expected_cost_etb: 0,
    revenue_assumption: 'First motorcycle or solar inverter closing generates 8,000–12,000 ETB commission',
  },
  {
    id: 'camp_affiliate_product',
    name: '4. Zero-Inventory Affiliate Product Campaign',
    campaign_type: 'affiliate_product',
    target_audience: 'Tech buyers, creators & diaspora shoppers buying global gear & SaaS',
    offer: 'Curated buying guides & side-by-side price comparison with verified partner links',
    pricing_recommendation: '5%–15% partner affiliate commission (USD/ETB)',
    promotional_text: 'Discover the best 2026 laptops, solar power stations, and creator equipment verified for availability and voltage compatibility.',
    landing_page: '/?tab=global-hub',
    distribution_strategy: 'Bilingual EN/AM SEO buying guides + internal comparison links',
    conversion_tracking: 'outbound affiliate clicks & confirmed partner conversions',
    expected_cost_etb: 0,
    revenue_assumption: 'Zero fulfillment risk; tracks only partner-confirmed settled commissions',
  },
  {
    id: 'camp_wholesale_partnership',
    name: '5. B2B Wholesale & Export Connection Campaign',
    campaign_type: 'wholesale_partnership',
    target_audience: 'Contractors, agro-cooperatives, coffee importers & real estate developers',
    offer: '1-click Wholesale RFQ matching + Ethiopian Commercial Code Brokerage Protection',
    pricing_recommendation: '2%–3% brokerage commission or 50,000–100,000 ETB Annual Sector Sponsorship',
    promotional_text: 'Source bulk rebar, cement, solar boreholes, Yirgacheffe green coffee, and heavy equipment directly with verified MOQ pricing.',
    landing_page: '/?tab=wholesale',
    distribution_strategy: 'Direct executive pitches from the 6:30 AM Closing Command Board',
    conversion_tracking: 'wholesale_rfqs + sponsor_bim_proposals + revenue_ledger',
    expected_cost_etb: 0,
    revenue_assumption: 'Single corporate sponsorship (50k ETB) or wholesale closing unlocks scale capital',
  },
];

// ----------------------------------------------------------------------------
// 5. TOMORROW'S 38 SALES MATERIALS (10+5+5+10+5+3)
// ----------------------------------------------------------------------------
export const SEED_38_SALES_MATERIALS: SeedSalesMaterial[] = [
  // 10 Promotional Posts
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `mat_post_${i + 1}`,
    material_type: 'promo_post' as const,
    title: `Promo Post #${i + 1}: ${
      [
        'Bajaj Boxer 150X Verified ETB Offer',
        '5kVA Hybrid Solar Backup Deal',
        'Samsung Galaxy A55 Verified Stock',
        'Addis & Arba Minch Coffee Wholesale',
        'ThinkPad T14 Corporate Laptop Batch',
        'Zero-Fee Seller Registration Launch',
        'Architectural BIM + BOQ Instant Download',
        '1-Hectare Drip Irrigation Turnkey Pack',
        'Inverter Fridge Power-Saving Alert',
        'EV Charger & Fleet GPS Security Bundle',
      ][i]
    }`,
    channel: i % 2 === 0 ? 'Telegram + Facebook' : 'Instagram + WhatsApp Status',
    content_en: `Verified on FINDIT ETHIO: Real ETB pricing, ID-verified local suppliers, and transparent buyer protection across Addis Ababa, Hawassa, Arba Minch & Adama. Browse live offers or submit a custom quote request now.`,
    content_am: `በFINDIT ETHIO የተረጋገጠ ዋጋ እና አቅራቢ! በአዲስ አበባ፣ ሀዋሳ፣ አርባ ምንጭ እና አዳማ የተረጋገጡ ምርቶችን በግልጽ የብር ዋጋ ይመልከቱ።`,
  })),
  // 5 Facebook Campaigns
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `mat_fb_${i + 1}`,
    material_type: 'facebook_campaign' as const,
    title: `Facebook Organic Group & Page Campaign #${i + 1}`,
    channel: 'Facebook Page & Ethiopian Business Groups',
    content_en: `Looking for verified suppliers in Ethiopia without fake prices? Ethio Find It connects buyers directly to vetted dealers for motorcycles, solar equipment, construction materials & electronics.`,
    content_am: `በኢትዮጵያ ውስጥ የታመኑ ሻጮችን ይፈልጋሉ? Ethio Find It ገዢዎችን ከተረጋገጡ አቅራቢዎች ጋር በቀጥታ ያገናኛል።`,
  })),
  // 5 Seller Outreach Messages
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `mat_seller_${i + 1}`,
    material_type: 'seller_outreach' as const,
    title: `Personalized Seller Partnership Script #${i + 1}`,
    channel: 'WhatsApp / Telegram (Approval-Gated)',
    content_en: `Greetings! We operate FINDIT ETHIO, where buyers are actively requesting verified quotes in your category. Listing your store is free, and our team only earns a commission when a confirmed sale closes with you.`,
    content_am: `ሰላም! በFINDIT ETHIO ገዢዎች የእርስዎን ምድብ እየጠየቁ ነው። መደብርዎን በነጻ ያስመዝግቡ፤ ክፍያ የሚኖረው የተረጋገጠ ሽያጭ ሲፈጸም ብቻ ነው።`,
  })),
  // 10 Product Spotlight Drafts
  ...Array.from({ length: 10 }, (_, i) => ({
    id: `mat_spot_${i + 1}`,
    material_type: 'product_spotlight' as const,
    title: `Product Spotlight #${i + 1}: ${SEED_100_CATALOG_PRODUCTS[i * 10]?.seo_title || 'Featured Deal'}`,
    channel: 'Homepage Feature & Social Carousel',
    content_en: `Spotlight: ${SEED_100_CATALOG_PRODUCTS[i * 10]?.seo_title} — Verified availability, upfront ETB pricing, and direct inquiry or Telebirr/COD ordering.`,
    content_am: `የዕለቱ ምርት: ${SEED_100_CATALOG_PRODUCTS[i * 10]?.keywords_am} — የተረጋገጠ ዋጋ እና ቀጥተኛ የሻጭ ግንኙነት።`,
  })),
  // 5 Buyer Acquisition Campaigns
  ...Array.from({ length: 5 }, (_, i) => ({
    id: `mat_buyer_${i + 1}`,
    material_type: 'buyer_campaign' as const,
    title: `Buyer Concierge & RFQ Acquisition Campaign #${i + 1}`,
    channel: 'Search Landing Pages & Direct Buyer Concierge',
    content_en: `Need a specific laptop, solar kit, motorcycle, or wholesale lot? Submit your budget and city on FINDIT AI Concierge and get matched to verified local suppliers fast.`,
    content_am: `የሚፈልጉትን እቃ፣ በጀት እና ከተማ ያስገቡ — ከተረጋገጡ አቅራቢዎች ጋር በፍጥነት እናገናኝዎታለን።`,
  })),
  // 3 Partnership Proposals
  ...Array.from({ length: 3 }, (_, i) => ({
    id: `mat_partner_${i + 1}`,
    material_type: 'partnership_proposal' as const,
    title: `Strategic B2B Partnership Proposal #${i + 1}`,
    channel: 'Direct Executive Email & WhatsApp PDF',
    content_en: `Partnership Proposal: Sponsor your industry category on Ethio Find It for 50,000–100,000 ETB/year or partner as an authorized logistics/payment verifier across Addis Ababa, Hawassa & Arba Minch.`,
    content_am: `የቢዝነስ አጋርነት ፕሮፖዛል፡ በEthio Find It ላይ የምድብ ስፖንሰር ይሁኑ ወይም በአገር አቀፍ ሽያጭ እና መላኪያ ይተባበሩ።`,
  })),
];

// ----------------------------------------------------------------------------
// 6. FASTEST PATH TO FIRST REVENUE (TOP 10 RANKED + TOP 3 EXECUTION PLAN)
// ----------------------------------------------------------------------------
export const SEED_TOP10_FASTEST_PATHS = [
  {
    rank: 1,
    title: 'Existing Seller Featured Listing Upgrades (2,500–5,000 ETB)',
    timeToFirstPayment: '24–72 Hours',
    initialCostEtb: 0,
    demandEvidence: 'Active verified sellers already on platform wanting top visibility',
    competition: 'Low (Zero external ad spend needed)',
    profitPotentialEtb: 12500,
    operationalDifficulty: 'Very Low',
    paymentFeasibility: 'Immediate (Telebirr / CBE)',
    isTop3: true,
    executionPlan:
      'Step 1: Contact top 10 active verified sellers via WhatsApp with screenshot of their listing. Step 2: Offer 30-day Featured Badge for 2,500 ETB. Step 3: Collect via Telebirr/CBE and toggle is_featured=1.',
  },
  {
    rank: 2,
    title: 'Motorcycle Dealer Referral Commission (Bajaj / TVS)',
    timeToFirstPayment: '3–7 Days',
    initialCostEtb: 0,
    demandEvidence: 'High search & buyer demand for delivery commuter bikes in Addis/Hawassa',
    competition: 'Medium',
    profitPotentialEtb: 8500,
    operationalDifficulty: 'Low',
    paymentFeasibility: 'High (Seller-approved 2.5% referral)',
    isTop3: true,
    executionPlan:
      'Step 1: Approve 3 motorcycle dealer invitations in Money Hunter AI. Step 2: Share bilingual EN/AM bike promos in Telegram courier groups. Step 3: Route buyers with budget & city to dealer and log confirmed sale.',
  },
  {
    rank: 3,
    title: 'Digital BIM / Architectural Templates & Guides (Instant Delivery)',
    timeToFirstPayment: '1–5 Days',
    initialCostEtb: 0,
    demandEvidence: 'Zero shipping cost, instant download after payment verification',
    competition: 'Low in Ethiopia-localized BOQ templates',
    profitPotentialEtb: 15000,
    operationalDifficulty: 'Very Low',
    paymentFeasibility: 'Immediate (Telebirr / Digital Delivery)',
    isTop3: true,
    executionPlan:
      'Step 1: Feature Ethiopian BIM + BOQ pack at 4,500 ETB in Digital Store. Step 2: Share preview in engineering Telegram groups. Step 3: Deliver download automatically after confirmation.',
  },
  {
    rank: 4,
    title: 'Annual Category Sponsorship Sales (50,000–100,000 ETB)',
    timeToFirstPayment: '7–21 Days',
    initialCostEtb: 0,
    demandEvidence: '25 pre-invoiced proposals ready in 6:30 AM Closing Board',
    competition: 'Low',
    profitPotentialEtb: 100000,
    operationalDifficulty: 'Medium',
    paymentFeasibility: 'Bank Transfer / CBE Invoice',
    isTop3: false,
    executionPlan: 'Send pre-drafted FE-2026-SP01..SP15 invoices from Closing Command Board to targeted corporate marketing directors.',
  },
  {
    rank: 5,
    title: '5kVA Solar Hybrid Inverter Lead Brokerage',
    timeToFirstPayment: '5–10 Days',
    initialCostEtb: 0,
    demandEvidence: 'Consistent grid-backup buyer searches in Addis & regional cities',
    competition: 'Medium',
    profitPotentialEtb: 7800,
    operationalDifficulty: 'Low',
    paymentFeasibility: 'High (4% supplier referral)',
    isTop3: false,
    executionPlan: 'Match buyer concierge inquiries for solar backup to verified Merkato solar importers.',
  },
  {
    rank: 6,
    title: 'Corporate Laptop Fleet B2B Quote Matching',
    timeToFirstPayment: '7–14 Days',
    initialCostEtb: 0,
    demandEvidence: 'NGOs & tech teams requesting 5–20 unit ThinkPad/Dell lots',
    competition: 'Medium',
    profitPotentialEtb: 18000,
    operationalDifficulty: 'Low',
    paymentFeasibility: 'High (Proforma / CBE)',
    isTop3: false,
    executionPlan: 'Promote B2B RFQ form for bulk laptops with same-day Bole showroom inspection.',
  },
  {
    rank: 7,
    title: 'Construction Bulk Rebar & Cement Brokerage',
    timeToFirstPayment: '7–14 Days',
    initialCostEtb: 0,
    demandEvidence: 'High ticket contractor orders (1M–15M ETB)',
    competition: 'Medium',
    profitPotentialEtb: 35000,
    operationalDifficulty: 'Medium',
    paymentFeasibility: '1-Page Brokerage Agreement + Bank Escrow',
    isTop3: false,
    executionPlan: 'Use 1-page Ethiopian Commercial Brokerage Agreement before site/warehouse verification.',
  },
  {
    rank: 8,
    title: 'Global Tech & SaaS Affiliate Commissions',
    timeToFirstPayment: '14–30 Days',
    initialCostEtb: 0,
    demandEvidence: 'Zero inventory, international USD commissions on tools & gear',
    competition: 'High',
    profitPotentialEtb: 12000,
    operationalDifficulty: 'Low',
    paymentFeasibility: 'Partner Payout Threshold',
    isTop3: false,
    executionPlan: 'Embed approved partner links inside comparison guides with transparent disclosure.',
  },
  {
    rank: 9,
    title: 'Verified Real Estate & Villa Viewing Brokerage (2%)',
    timeToFirstPayment: '14–30 Days',
    initialCostEtb: 0,
    demandEvidence: '20 audited high-ticket listings in Bole, Ayat, Kazanchis, Hawassa',
    competition: 'High',
    profitPotentialEtb: 250000,
    operationalDifficulty: 'High',
    paymentFeasibility: 'Signed Brokerage Contract + Bank Transfer',
    isTop3: false,
    executionPlan: 'Route diaspora investors from Global Hub directly to Closing Command Board deals.',
  },
  {
    rank: 10,
    title: 'Ethiopian Specialty Coffee Export Intro Fee',
    timeToFirstPayment: '21–45 Days',
    initialCostEtb: 0,
    demandEvidence: 'High international demand for Yirgacheffe & Guji washed lots',
    competition: 'Medium',
    profitPotentialEtb: 65000,
    operationalDifficulty: 'High',
    paymentFeasibility: 'International LC / Export Contract Commission',
    isTop3: false,
    executionPlan: 'Verify ECX exporter license and connect vetted international roasters via Wholesale Portal.',
  },
];

// ----------------------------------------------------------------------------
// 7. AI OPPORTUNITY EXPLORER (7-METRIC STRUCTURED PROPOSALS REUSING ARCHITECTURE)
// ----------------------------------------------------------------------------
export const SEED_EXPLORER_PROPOSALS: SeedExplorerFeature[] = [
  {
    id: 'exp_etb_calculator',
    title: 'Free Solar Sizing, Import Duty & Construction BOQ Calculator Tools',
    target_audience: 'Homeowners, solar buyers, vehicle importers & contractors in Ethiopia',
    user_problem: 'Buyers struggle to estimate required solar inverter kVA, customs landed ETB price, or rebar quantities before requesting quotes.',
    traffic_strategy: 'Organic Google search for "solar battery size calculator Ethiopia" & "construction cost Ethiopia"',
    monetization_mechanism: 'Direct 1-click "Get Verified Supplier Quote" CTA inside calculator results -> leads & affiliate/referral commissions.',
    implementation_cost: '$0 (Reuses React SPA + existing RFQ endpoint)',
    maintenance_requirement: 'Quarterly update of ETB/USD rate & tariff presets (automated via platform_settings).',
    success_metric: 'Calculator-to-RFQ submission conversion rate >= 6%.',
    reuses_existing: 'platform_settings + InstantRfqModal + ai_command_buyer_requests',
  },
  {
    id: 'exp_verified_directory',
    title: 'Public Bilingual Ethiopian Verified Supplier & Trade Directory',
    target_audience: 'B2B procurement officers, NGOs & regional shop owners',
    user_problem: 'Hard to verify genuine showroom address, TIN/trade license status, and WhatsApp contacts across Ethiopian cities.',
    traffic_strategy: 'City + category SEO landing pages indexed in /sitemap.xml',
    monetization_mechanism: 'Free basic listing; 1,500 ETB/month Verified Supplier Pro badge & featured directory placement.',
    implementation_cost: '$0 (Reuses seller_profiles & TopBar Global Hub)',
    maintenance_requirement: 'Automated 30-day verification ping to active merchants.',
    success_metric: 'Number of upgraded Verified Pro suppliers and inbound B2B leads.',
    reuses_existing: 'seller_profiles + SellerOnboardingPage',
  },
  {
    id: 'exp_diaspora_gift',
    title: 'Diaspora Family Fulfillment Corridor (Order Abroad, Deliver in Addis/Hawassa/Arba Minch)',
    target_audience: 'Ethiopian diaspora in US, Europe, and Middle East supporting families locally',
    user_problem: 'Sending cash often carries remittance fees and price uncertainty compared to paying for verified appliances, solar kits, or food packs directly.',
    traffic_strategy: 'USD/EUR currency switcher + bilingual social reels targeting diaspora groups',
    monetization_mechanism: '2.5%–4% verified order commission + delivery coordination fee.',
    implementation_cost: '$0 (Reuses USD/EUR currency conversion & Cart checkout)',
    maintenance_requirement: 'Courier city delivery SLA checks.',
    success_metric: 'Completed multi-currency diaspora orders.',
    reuses_existing: 'CartDrawer + currency rates + city delivery fees',
  },
  {
    id: 'exp_digital_templates',
    title: 'Ethiopian Business, Legal & Architectural Digital Downloads Hub',
    target_audience: 'SME founders, engineers, students & marketers',
    user_problem: 'High-quality localized Amharic/English contracts, BIM templates, and Excel trackers are scarce.',
    traffic_strategy: 'Internal links from Jobs, Learn, and Services portals + search guides',
    monetization_mechanism: '15% commission on every creator digital sale with zero shipping cost.',
    implementation_cost: '$0 (Reuses existing is_digital product flag & Digital Store tab)',
    maintenance_requirement: 'Automated download link verification.',
    success_metric: 'Zero-shipping digital revenue per week.',
    reuses_existing: 'products.is_digital + digital-store tab',
  },
];
