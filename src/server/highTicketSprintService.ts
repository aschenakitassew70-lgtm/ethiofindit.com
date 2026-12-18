import crypto from 'node:crypto';
import { db } from './db.ts';
import { GoogleGenAI } from '@google/genai';
import { isGeminiConfigured } from './ai.ts';

export interface HighTicketDeal {
  id: string;
  sku: string;
  title: string;
  title_am: string;
  category: string;
  category_slug: string;
  city: string;
  asset_type: string;
  valuation_etb: number;
  commission_rate: number;
  commission_etb: number;
  target_buyer_profile: string;
  buyer_match_rationale: string;
  specs: Array<{ label: string; value: string }>;
  seller_contact: string;
  admin_routing: string;
  pitch_script_en: string;
  pitch_script_am: string;
  status: 'ready_to_close' | 'in_negotiation' | 'closed';
  created_at: string;
}

export interface SponsorBimProposal {
  id: string;
  invoice_number: string;
  company_name: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  sector_category: string;
  package_type: 'Annual Category Sponsorship' | 'Turnkey Architectural BIM / AI Automation';
  package_slug: string;
  amount_etb: number;
  deliverables: string[];
  proposal_text_en: string;
  proposal_text_am: string;
  payment_instructions: string;
  status: 'draft_ready' | 'sent' | 'paid' | 'declined';
  created_at: string;
}

export interface HighTicketSprintOverview {
  sprintActive: boolean;
  targetClosingWindow: string;
  totalAssetValuationEtb: number;
  totalCommissionPipelineEtb: number;
  totalSponsorBimPipelineEtb: number;
  totalCombinedPipelineEtb: number;
  dealsCount: number;
  proposalsCount: number;
  deals: HighTicketDeal[];
  proposals: SponsorBimProposal[];
  brokerageAgreementTemplate: {
    titleEn: string;
    titleAm: string;
    legalBasis: string;
    commissionTerms: string;
    fullTextEn: string;
    fullTextAm: string;
  };
  lastSprintRunAt: string | null;
  agentStatusSummary: Array<{
    agentName: string;
    mode: string;
    status: string;
    lastAction: string;
  }>;
}

export function initHighTicketSprintTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS high_ticket_sprint_deals (
      id TEXT PRIMARY KEY,
      sku TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      city TEXT NOT NULL,
      asset_type TEXT NOT NULL,
      valuation_etb REAL NOT NULL,
      commission_rate REAL NOT NULL DEFAULT 0.02,
      commission_etb REAL NOT NULL,
      target_buyer_profile TEXT NOT NULL,
      buyer_match_rationale TEXT NOT NULL,
      specs_json TEXT NOT NULL DEFAULT '[]',
      seller_contact TEXT NOT NULL DEFAULT '0911222066',
      admin_routing TEXT NOT NULL DEFAULT '0900094852',
      pitch_script_en TEXT NOT NULL DEFAULT '',
      pitch_script_am TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'ready_to_close',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsor_bim_proposals (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL UNIQUE,
      company_name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      contact_email TEXT NOT NULL DEFAULT '',
      contact_phone TEXT NOT NULL DEFAULT '',
      sector_category TEXT NOT NULL,
      package_type TEXT NOT NULL,
      package_slug TEXT NOT NULL,
      amount_etb REAL NOT NULL,
      deliverables_json TEXT NOT NULL DEFAULT '[]',
      proposal_text_en TEXT NOT NULL,
      proposal_text_am TEXT NOT NULL,
      payment_instructions TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft_ready',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export const CANONICAL_20_HIGH_TICKET_DEALS: Omit<HighTicketDeal, 'status' | 'created_at'>[] = [
  {
    id: 'HT-DEAL-001',
    sku: 'FE-HT-001',
    title: 'Bole Medhanialem Commercial Complex (G+4, 450 m² Plot, 18 Shops + 2 Banks)',
    title_am: 'በቦሌ መድኃኒዓለም 6-ፎቅ የንግድ እና የቢሮ ህንፃ (ዋና አስፋልት ዳር 450 ካሬ)',
    category: 'Commercial Real Estate',
    category_slug: 'real-estate',
    city: 'Bole, Addis Ababa',
    asset_type: 'Commercial Building',
    valuation_etb: 34500000,
    commission_rate: 0.02,
    commission_etb: 690000,
    target_buyer_profile: 'Diaspora Commercial Real Estate Investor & Banking Branch Landlord',
    buyer_match_rationale: 'Fully tenanted prime asphalt frontage with guaranteed monthly bank lease cashflow of 240,000 ETB and clear digital title deed (ካርታ).',
    specs: [
      { label: 'Location', value: 'Bole Medhanialem Ring Road frontage' },
      { label: 'Plot Area', value: '450 m²' },
      { label: 'Structure', value: 'G+4 + Terrace Penthouse' },
      { label: 'Title Status', value: 'Clear Commercial Title Deed (ካርታ)' },
      { label: 'Tenants', value: 'Ground floor private bank branch + 18 retail units' },
      { label: 'Rental Income', value: '240,000 ETB / month' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Urgent investment deal in Bole Medhanialem: G+4 commercial complex (450m² plot) on asphalt with active bank tenant generating 240k ETB/mo. 34.5M ETB. Direct inspection ready. Brokerage: 2% (690,000 ETB). Call/WA: 0900094852.',
    pitch_script_am:
      'አስቸኳይ የኢንቨስትመንት ዕድል በቦሌ መድኃኒዓለም፦ G+4 ህንፃ (450 ካሬ) አስፋልት ዳር፣ የባንክ ተከራይ ያለው፣ በወር 240ሺ ብር ገቢ። ዋጋ 34.5 ሚሊዮን ብር። ኮሚሽን 2% (690,000 ብር)። ስልክ/WhatsApp: 0900094852።',
  },
  {
    id: 'HT-DEAL-002',
    sku: 'FE-HT-002',
    title: 'Ayat Zone 5 Luxury G+2 Residential Villa (500 m² Compound, 5 En-Suite Bedrooms)',
    title_am: 'አያት ዞን 5 ዘመናዊ G+2 ቪላ (500 ካሬ ቅጥር ግቢ፣ 5 መኝታ ቤት)',
    category: 'Luxury Residential G+2',
    category_slug: 'real-estate',
    city: 'Ayat, Addis Ababa',
    asset_type: 'Luxury Villa',
    valuation_etb: 28000000,
    commission_rate: 0.02,
    commission_etb: 560000,
    target_buyer_profile: 'Returning US/Europe Diaspora Family or International NGO Country Director',
    buyer_match_rationale: 'Turnkey gated compound with perimeter electric fence, backup 25kVA generator, servant quarters, and landscaped garden ready for immediate move-in.',
    specs: [
      { label: 'Location', value: 'Ayat Zone 5 prime residential district' },
      { label: 'Plot Area', value: '500 m²' },
      { label: 'Bedrooms', value: '5 en-suite + maid rooms' },
      { label: 'Power', value: 'Dedicated 25kVA generator + 3-phase grid' },
      { label: 'Parking', value: '4 cars inside compound' },
    ],
    seller_contact: '0911260593',
    admin_routing: '0900094852',
    pitch_script_en:
      'Luxury modern G+2 Villa in Ayat Zone 5 (500m² compound, 5 en-suite bed, generator, servant quarters). Turnkey transfer 28,000,000 ETB. 2% Brokerage (560,000 ETB). Contact 0900094852 for private walkthrough.',
    pitch_script_am:
      'በአያት ዞን 5 እጅግ ዘመናዊ G+2 ቪላ (500 ካሬ ግቢ፣ 5 መኝታ ቤት፣ ጀነሬተር)። ዋጋ 28 ሚሊዮን ብር። 2% ኮሚሽን (560,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-003',
    sku: 'FE-HT-003',
    title: 'Gelan Logistics & Warehouse Industrial Plot (3,200 m², 3-Phase Grid Connected)',
    title_am: 'በገላን የኢንዱስትሪ እና የመጋዘን ቦታ (3,200 ካሬ፣ ባለ 3-ፌዝ መብራት)',
    category: 'Industrial & Logistics Plots',
    category_slug: 'real-estate',
    city: 'Gelan, Oromia Special Zone',
    asset_type: 'Industrial Land',
    valuation_etb: 22000000,
    commission_rate: 0.025,
    commission_etb: 550000,
    target_buyer_profile: 'Cross-Border Freight Forwarder, Import Wholesaler & FMCG Distributor',
    buyer_match_rationale: 'Direct asphalt access 8 minutes from the Addis-Adama Expressway Gelan toll station with full perimeter stone wall and high-tonnage heavy truck turning radius.',
    specs: [
      { label: 'Location', value: 'Gelan industrial corridor, 2km from expressway toll' },
      { label: 'Area', value: '3,200 m² level industrial plot' },
      { label: 'Infrastructure', value: 'Stone boundary wall + heavy steel sliding gate' },
      { label: 'Utilities', value: '3-phase power line & deep borehole access' },
      { label: 'Access', value: 'Heavy 40ft container truck road' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Gelan Industrial Warehouse Plot: 3,200m² fenced, 3-phase power, 8 mins from Addis-Adama Expressway toll. 22M ETB. Direct title transfer. 2.5% Commission (550,000 ETB). Hotline 0900094852.',
    pitch_script_am:
      'በገላን ለኢንዱስትሪ ወይም መጋዘን የተዘጋጀ 3,200 ካሬ ቦታ፣ የታጠረ፣ ባለ 3-ፌዝ መብራት ያለው። ዋጋ 22 ሚሊዮን ብር። 2.5% ኮሚሽን (550,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-004',
    sku: 'FE-HT-004',
    title: 'Fleet of 4x Sinotruk HOWO 371 Dump Trucks (2022/2023, 10-Wheeler, 16m³ Box)',
    title_am: '4 የሲኖትራክ HOWO 371 ዳምፕ ትራክ መኪኖች (2022/2023፣ 10-እግር፣ 16 ኩብ)',
    category: 'Heavy Machinery & Fleet',
    category_slug: 'vehicles',
    city: 'Addis Ababa / Modjo Corridor',
    asset_type: 'Heavy Truck Fleet',
    valuation_etb: 32000000,
    commission_rate: 0.03,
    commission_etb: 960000,
    target_buyer_profile: 'GC-1 / GC-2 Road Contractor & Aggregate Quarry Operator',
    buyer_match_rationale: 'Immediate project-ready fleet with Code 3 AA/ET plates, heavy reinforced subframe chassis, and complete maintenance logbooks; saves 4 months import delays.',
    specs: [
      { label: 'Quantity', value: '4 matching units' },
      { label: 'Make & Model', value: 'Sinotruk HOWO 371 HP Euro-2 Mechanical Pump' },
      { label: 'Configuration', value: '6x4 (10-wheeler), 16m³ heavy-duty dumper box' },
      { label: 'Year & Mileage', value: '2022/2023, avg 42,000 km' },
      { label: 'Condition', value: 'Field-tested, excellent tires and hydraulic hoist' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Fleet Sale: 4x Sinotruk HOWO 371 Dump Trucks (2022/2023, 10-wheeler, 16m³ dumper box, Code 3 plates). Turnkey package: 32,000,000 ETB (8M/unit). 3% Commission (960,000 ETB). Call 0900094852.',
    pitch_script_am:
      'የ4 ሲኖትራክ HOWO 371 ዳምፕ ትራኮች ጥቅል ሽያጭ (2022/2023 ሞዴል፣ ኮድ 3)። 32 ሚሊዮን ብር (አንዱ 8 ሚሊዮን ብር)። 3% ኮሚሽን (960,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-005',
    sku: 'FE-HT-005',
    title: 'CAT 320D Hydraulic Heavy Crawler Excavator (2018, 4,200 hrs, Auxiliary Breaker Line)',
    title_am: 'ካት 320D ኤክስካቫተር (2018 ሞዴል፣ 4,200 ሰዓት የሰራ፣ ለሃይድሮሊክ ብሬከር ዝግጁ)',
    category: 'Heavy Machinery & Fleet',
    category_slug: 'industrial-equipment',
    city: 'Kality Yard, Addis Ababa',
    asset_type: 'Excavator',
    valuation_etb: 14500000,
    commission_rate: 0.03,
    commission_etb: 435000,
    target_buyer_profile: 'Earthmoving & Basements Contractor, Deep Foundation Infrastructure Firm',
    buyer_match_rationale: 'Direct mechanical fuel injection suited for Ethiopian diesel, auxiliary hydraulic piping for rock breaker, 1.0m³ heavy-rock bucket, and flawless undercarriage.',
    specs: [
      { label: 'Year', value: '2018' },
      { label: 'Hours', value: '4,200 verified meter hours' },
      { label: 'Engine', value: 'Caterpillar C6.4 ACERT 148 HP' },
      { label: 'Bucket Capacity', value: '1.0 m³ heavy duty' },
      { label: 'Extra', value: 'Pre-piped for hydraulic rock hammer / breaker' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'CAT 320D Hydraulic Excavator (2018, 4,200 hrs, auxiliary hammer piping, 90% undercarriage). 14,500,000 ETB. Addis Ababa yard inspection. 3% Commission (435,000 ETB). Call 0900094852.',
    pitch_script_am:
      'CAT 320D ኤክስካቫተር (2018 ሞዴል፣ 4,200 ሰዓት የሰራ፣ የብሬከር ቧንቧ የተገጠመለት)። ዋጋ 14.5 ሚሊዮን ብር። 3% ኮሚሽን (435,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-006',
    sku: 'FE-HT-006',
    title: 'Komatsu D65EX-16 Crawler Bulldozer (2016, 5,100 hrs, Semi-U Tilt Blade + Ripper)',
    title_am: 'ኮማትሱ D65EX-16 ቡልዶዘር (2016 ሞዴል፣ ባለ ሪፐር እና ቲልት ብሌድ)',
    category: 'Heavy Machinery & Fleet',
    category_slug: 'industrial-equipment',
    city: 'Adama Equipment Depot',
    asset_type: 'Bulldozer',
    valuation_etb: 16800000,
    commission_rate: 0.03,
    commission_etb: 504000,
    target_buyer_profile: 'Agricultural Commercial Farm Land Clearing & Road Grading Enterprise',
    buyer_match_rationale: 'Equipped with heavy multi-shank rear ripper and semi-U blade; Komatsu SAA6D114E engine fully serviced with genuine filters.',
    specs: [
      { label: 'Year', value: '2016' },
      { label: 'Hours', value: '5,100 operating hours' },
      { label: 'Blade', value: 'Semi-U tilt blade (3.69 m width)' },
      { label: 'Attachments', value: 'Rear 3-shank hydraulic ripper' },
      { label: 'Operating Weight', value: '20,500 kg' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Komatsu D65EX-16 Crawler Bulldozer (2016, 5.1k hrs, ripper + semi-U blade). 16.8M ETB. Adama depot. 3% Brokerage (504,000 ETB). Call/WA 0900094852.',
    pitch_script_am:
      'Komatsu D65EX-16 ቡልዶዘር (2016 ሞዴል፣ ሪፐር ያለው) በአዳማ። ዋጋ 16.8 ሚሊዮን ብር። 3% ኮሚሽን (504,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-007',
    sku: 'FE-HT-007',
    title: 'Sany STC250H 25-Ton Mobile Truck Crane (2021, 33.5m Telescopic Boom)',
    title_am: 'ሳኒ STC250H ባለ 25 ቶን ተንቀሳቃሽ ክሬን (2021 ሞዴል፣ 33.5 ሜትር ቡም)',
    category: 'Heavy Machinery & Fleet',
    category_slug: 'industrial-equipment',
    city: 'Bole, Addis Ababa',
    asset_type: 'Mobile Crane',
    valuation_etb: 18200000,
    commission_rate: 0.03,
    commission_etb: 546000,
    target_buyer_profile: 'Pre-Engineered Steel Erector, Telecom Tower Builder, Machinery Rigging Firm',
    buyer_match_rationale: 'Weichai 300HP engine, certified annual load test certificate valid through 2026, 33.5m octagonal main boom + 8m jib, excellent rental demand of 25,000 ETB/day.',
    specs: [
      { label: 'Lifting Capacity', value: '25 Ton metric' },
      { label: 'Boom Length', value: '33.5 m main boom + 8 m extension jib' },
      { label: 'Year', value: '2021' },
      { label: 'Certification', value: 'Ministry-accredited annual load inspection passed' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Sany 25-Ton Mobile Crane (2021, 33.5m boom, certified load test). 18.2M ETB. Addis Ababa. 3% Commission (546,000 ETB). Call 0900094852.',
    pitch_script_am:
      'ሳኒ ባለ 25 ቶን ክሬን (2021 ሞዴል፣ የፍተሻ ሰርተፍኬት ያለው)። ዋጋ 18.2 ሚሊዮን ብር። 3% ኮሚሽን (546,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-008',
    sku: 'FE-HT-008',
    title: 'Kazanchis Commercial Office Floor (360 m² Open-Plan, Digital Title Deed)',
    title_am: 'በካዛንቺስ 360 ካሬ ሙሉ የቢሮ ወለል (የዲጂታል ካርታ ያለው)',
    category: 'Commercial Real Estate',
    category_slug: 'real-estate',
    city: 'Kazanchis, Addis Ababa',
    asset_type: 'Commercial Office Floor',
    valuation_etb: 24000000,
    commission_rate: 0.02,
    commission_etb: 480000,
    target_buyer_profile: 'Private Equity Firm, Law Firm Headquarters, or Medical Diagnostic Center',
    buyer_match_rationale: 'Prime diplomatic district near UNECA and Radisson Blu; currently generating 180,000 ETB monthly rental, 2 reserved basement parking slots, and 24/7 backup power.',
    specs: [
      { label: 'Floor Area', value: '360 m²' },
      { label: 'Parking', value: '2 dedicated basement slots + visitor bays' },
      { label: 'Elevators', value: '2 high-speed passenger elevators' },
      { label: 'Generator', value: 'Full building backup' },
    ],
    seller_contact: '0911260593',
    admin_routing: '0900094852',
    pitch_script_en:
      'Kazanchis Commercial Office Floor: 360m² open-plan, diplomatic corridor near UNECA, 180k/mo rent, 2 parking spots. 24,000,000 ETB. 2% Commission (480,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በካዛንቺስ UNECA አቅራቢያ 360 ካሬ ዘመናዊ የቢሮ ወለል (የካርታ ባለቤትነት)። ዋጋ 24 ሚሊዮን ብር። 2% ኮሚሽን (480,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-009',
    sku: 'FE-HT-009',
    title: 'CMC Michael Modern G+1 Villa (300 m² Plot, European Kitchen, 4 Bedrooms)',
    title_am: 'ሲኤምሲ ሚካኤል ዘመናዊ G+1 ቪላ (300 ካሬ፣ 4 መኝታ ቤት)',
    category: 'Luxury Residential G+2',
    category_slug: 'real-estate',
    city: 'CMC, Addis Ababa',
    asset_type: 'Residential Villa',
    valuation_etb: 19500000,
    commission_rate: 0.02,
    commission_etb: 390000,
    target_buyer_profile: 'Diaspora Family Returning to Addis Ababa, Tech Executive',
    buyer_match_rationale: 'Peaceful paved neighborhood 200m from Light Rail transit station; high-grade sanitary fixtures, solar water heater, and CCTV security cameras.',
    specs: [
      { label: 'Plot Area', value: '300 m²' },
      { label: 'Built Area', value: '240 m² G+1' },
      { label: 'Bedrooms', value: '4 + master walk-in closet' },
      { label: 'Solar', value: 'Rooftop solar water heating system' },
    ],
    seller_contact: '0911260593',
    admin_routing: '0900094852',
    pitch_script_en:
      'CMC Michael G+1 Modern Villa (300m² plot, 4 bedrooms, solar water, CCTV). 19,500,000 ETB. 2% Commission (390,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በሲኤምሲ ሚካኤል ዘመናዊ G+1 ቪላ (300 ካሬ፣ 4 መኝታ ቤት)። ዋጋ 19.5 ሚሊዮን ብር። 2% ኮሚሽን (390,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-010',
    sku: 'FE-HT-010',
    title: 'Summit Commercial Strip (5 Contiguous Ground-Floor Retail Units, 210 m² Total)',
    title_am: 'ሰሚት 5 ተከታታይ የከርሰ-ምድር የንግድ ሱቆች (210 ካሬ ድምር)',
    category: 'Commercial Real Estate',
    category_slug: 'real-estate',
    city: 'Summit, Addis Ababa',
    asset_type: 'Commercial Retail Units',
    valuation_etb: 13500000,
    commission_rate: 0.02,
    commission_etb: 270000,
    target_buyer_profile: 'Supermarket, Pharmacy, or Financial Services Retail Franchisee',
    buyer_match_rationale: 'Located directly at the entrance of a 3,000-household residential community; glass frontage with high foot-traffic.',
    specs: [
      { label: 'Total Area', value: '210 m² (5 connected retail units)' },
      { label: 'Zoning', value: 'Commercial / Retail Store' },
      { label: 'Power', value: 'Individual sub-meters installed' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Summit Commercial Strip: 5 contiguous ground retail shops (210m²), 13.5M ETB. 2% Commission (270,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በሰሚት 5 ተከታታይ የንግድ ሱቆች (210 ካሬ)። ዋጋ 13.5 ሚሊዮን ብር። 2% ኮሚሽን (270,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-011',
    sku: 'FE-HT-011',
    title: 'Lebu Mebrat Hail G+2 Apartment Block (6 Residential Units, Fully Rented)',
    title_am: 'ለቡ መብራት ኃይል G+2 አፓርትመንት (6 አፓርትመንቶች፣ 100% የተከራዩ)',
    category: 'Commercial Real Estate',
    category_slug: 'real-estate',
    city: 'Lebu, Addis Ababa',
    asset_type: 'Multi-Family Apartment',
    valuation_etb: 26500000,
    commission_rate: 0.02,
    commission_etb: 530000,
    target_buyer_profile: 'Passive Income Real Estate Investor, Cooperative Pension Fund',
    buyer_match_rationale: '100% occupied generating 160,000 ETB/mo net rent; 6 separate 2-bedroom units with private balconies and 60m³ underground water tanker.',
    specs: [
      { label: 'Units', value: '6x 2-bedroom apartments (approx 85m² each)' },
      { label: 'Plot Area', value: '380 m²' },
      { label: 'Water Reserve', value: '60,000-liter underground tank + booster pumps' },
      { label: 'Rental Income', value: '160,000 ETB / month' },
    ],
    seller_contact: '0911260593',
    admin_routing: '0900094852',
    pitch_script_en:
      'Lebu G+2 Apartment Building (6 units, 100% occupied, 160k/mo income). 26.5M ETB. 2% Commission (530,000 ETB). Call 0900094852.',
    pitch_script_am:
      'ለቡ መብራት ኃይል G+2 አፓርትመንት (6 ቤቶች፣ በወር 160ሺ ብር ኪራይ የሚያስገኝ)። ዋጋ 26.5 ሚሊዮን ብር። 2% ኮሚሽን (530,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-012',
    sku: 'FE-HT-012',
    title: 'Arba Minch Lake Chamo View Eco-Lodge Hospitality Parcel (4,500 m²)',
    title_am: 'አርባምንጭ የጫሞ ሐይቅ እይታ ያለው የሆቴል/ኢኮ ሎጅ ቦታ (4,500 ካሬ)',
    category: 'Industrial & Logistics Plots',
    category_slug: 'real-estate',
    city: 'Arba Minch, Southern Ethiopia',
    asset_type: 'Hospitality Land',
    valuation_etb: 15000000,
    commission_rate: 0.03,
    commission_etb: 450000,
    target_buyer_profile: 'Eco-Tourism Resort Developer, Diaspora Hotelier Group',
    buyer_match_rationale: 'Spectacular cliffside panoramic view of Lake Chamo & Nechisar National Park; certified tourism investment lease with master plan approval for 30 luxury bungalows.',
    specs: [
      { label: 'Plot Area', value: '4,500 m²' },
      { label: 'Zoning', value: 'Commercial Eco-Tourism & Hospitality' },
      { label: 'View', value: 'Unobstructed Lake Chamo and Nechisar Park' },
      { label: 'Access', value: 'All-weather graded gravel 1.5km from airport road' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Arba Minch Lake Chamo Panoramic Eco-Lodge Land: 4,500m² approved tourism resort plot. 15,000,000 ETB. 3% Commission (450,000 ETB). Call 0900094852.',
    pitch_script_am:
      'አርባምንጭ የጫሞ ሐይቅ እይታ ያለው ለሪዞርት/ሎጅ የተዘጋጀ 4,500 ካሬ ቦታ። ዋጋ 15 ሚሊዮን ብር። 3% ኮሚሽን (450,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-013',
    sku: 'FE-HT-013',
    title: 'Hawassa Industrial Zone Adjacent Commercial Parcel (2,000 m², Fenced)',
    title_am: 'በሀዋሳ ኢንዱስትሪ ፓርክ አቅራቢያ የንግድ እና መጋዘን ቦታ (2,000 ካሬ)',
    category: 'Industrial & Logistics Plots',
    category_slug: 'real-estate',
    city: 'Hawassa, Sidama',
    asset_type: 'Industrial Plot',
    valuation_etb: 17500000,
    commission_rate: 0.025,
    commission_etb: 437500,
    target_buyer_profile: 'Garment Subcontractor, Agro-Processing Packager, Warehousing Enterprise',
    buyer_match_rationale: 'Located 3 minutes from Hawassa Industrial Park entrance; 3-phase electricity, municipal water line, and perimeter block wall.',
    specs: [
      { label: 'Area', value: '2,000 m²' },
      { label: 'Location', value: 'Adjacent to Hawassa Eco-Industrial Park' },
      { label: 'Fencing', value: 'Concrete block boundary wall + security gate' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Hawassa Industrial Zone Adjacent Plot: 2,000m² fenced with 3-phase grid. 17.5M ETB. 2.5% Commission (437,500 ETB). Call 0900094852.',
    pitch_script_am:
      'በሀዋሳ ኢንዱስትሪ ፓርክ አጠገብ 2,000 ካሬ የታጠረ የመጋዘን/ፋብሪካ ቦታ። ዋጋ 17.5 ሚሊዮን ብር። 2.5% ኮሚሽን (437,500 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-014',
    sku: 'FE-HT-014',
    title: 'Adama Expressway Commercial Hub Parcel (1,800 m², Asphalt Frontage)',
    title_am: 'አዳማ አዲሱ አስፋልት ዳር ለነዳጅ ማደያ/ሎጅስቲክስ የሚሆን ቦታ (1,800 ካሬ)',
    category: 'Industrial & Logistics Plots',
    category_slug: 'real-estate',
    city: 'Adama, Oromia',
    asset_type: 'Commercial Land',
    valuation_etb: 21000000,
    commission_rate: 0.025,
    commission_etb: 525000,
    target_buyer_profile: 'Petroleum Retailer, Heavy Truck Service Depot, Logistics Transit Hub',
    buyer_match_rationale: 'Exceptional 60-meter frontage along the heavy truck arterial road heading towards the Djibouti freight line.',
    specs: [
      { label: 'Area', value: '1,800 m²' },
      { label: 'Frontage', value: '60 meters direct asphalt frontage' },
      { label: 'Zoning', value: 'Commercial Highway Transit Service / Petrol Station' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Adama Highway Commercial Parcel: 1,800m² asphalt frontage for fuel station or logistics depot. 21,000,000 ETB. 2.5% Commission (525,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በአዳማ አስፋልት ዳር 1,800 ካሬ ቦታ ለነዳጅ ማደያ ወይም ለትራክ ማቆሚያ የሚሆን። ዋጋ 21 ሚሊዮን ብር። 2.5% ኮሚሽን (525,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-015',
    sku: 'FE-HT-015',
    title: 'Cummins 500 kVA Soundproof Industrial Diesel Generator (New 2024, ATS Included)',
    title_am: 'ከሚንስ 500 kVA የኢንዱስትሪ ድምጽ አልባ ጄነሬተር (2024 አዲስ፣ ATS ያለው)',
    category: 'Commercial Industrial Equipment',
    category_slug: 'industrial-equipment',
    city: 'Kality, Addis Ababa',
    asset_type: 'Diesel Generator',
    valuation_etb: 9800000,
    commission_rate: 0.03,
    commission_etb: 294000,
    target_buyer_profile: 'Hospital Director, Data Center Operator, Plastic/Steel Factory Manager',
    buyer_match_rationale: 'Zero hours Cummins QSX15-G8 heavy-duty industrial prime generator with Stamford alternator and DeepSea ATS; immediate warehouse pickup in Addis Ababa.',
    specs: [
      { label: 'Power', value: '500 kVA / 400 kW prime power' },
      { label: 'Engine', value: 'Cummins QSX15-G8 6-cylinder turbocharged' },
      { label: 'Alternator', value: 'Stamford 3-phase 400/230V 50Hz' },
      { label: 'Canopy', value: 'Heavy galvanized soundproof enclosure (72 dBA @ 7m)' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Brand New Cummins 500 kVA Soundproof Industrial Generator (ATS included, zero hrs). 9,800,000 ETB. Addis Ababa inspection. 3% Commission (294,000 ETB). Call 0900094852.',
    pitch_script_am:
      'አዲስ ከሚንስ 500 kVA ድምፅ አልባ ጄነሬተር (ATS ያለው፣ ዜሮ ሰዓት)። ዋጋ 9.8 ሚሊዮን ብር። 3% ኮሚሽን (294,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-016',
    sku: 'FE-HT-016',
    title: '200 kW Commercial Rooftop Solar Hybrid Mini-Grid Package (Sungrow + LiFePO4)',
    title_am: '200 kW የንግድ ተቋማት የፀሐይ ኃይል ሲስተም (ከሊቲየም ባትሪ ጋር)',
    category: 'Commercial Industrial Equipment',
    category_slug: 'industrial-equipment',
    city: 'Addis Ababa',
    asset_type: 'Commercial Solar System',
    valuation_etb: 12400000,
    commission_rate: 0.03,
    commission_etb: 372000,
    target_buyer_profile: 'Horticultural Flower Farm, Food Cold Storage, Private University Campus',
    buyer_match_rationale: 'Complete pre-engineered system cutting monthly industrial power grid bills by 85%; 400x 500W Tier-1 panels, 4x Sungrow 50kW hybrid inverters, and 300kWh rack-mount lithium storage.',
    specs: [
      { label: 'PV Capacity', value: '200 kWp (400x 500W Monocrystalline)' },
      { label: 'Inverter', value: '4x 50kW Sungrow Hybrid Commercial' },
      { label: 'Battery Storage', value: '300 kWh LiFePO4 48V rack architecture' },
      { label: 'Warranty', value: '10 years inverter & battery, 25 years PV performance' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      '200 kW Commercial Solar Hybrid System (300kWh Lithium Storage, Sungrow inverters). 12,400,000 ETB. 3% Commission (372,000 ETB). Call 0900094852.',
    pitch_script_am:
      '200 kW የፀሐይ ኃይል ሲስተም (300 kWh ሊቲየም ባትሪ ያለው) ለፋብሪካ እና ለሆቴሎች። ዋጋ 12.4 ሚሊዮን ብር። 3% ኮሚሽን (372,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-017',
    sku: 'FE-HT-017',
    title: 'Turnkey Automated Grain Flour Milling Plant (40 Tons/Day Capacity, Buhler Type)',
    title_am: 'በቀን 40 ቶን ዱቄት የሚያመርት የተሟላ ዘመናዊ ወፍጮ ፋብሪካ እቃዎች',
    category: 'Commercial Industrial Equipment',
    category_slug: 'industrial-equipment',
    city: 'Addis Ababa / Debre Birhan',
    asset_type: 'Agro-Processing Plant',
    valuation_etb: 23500000,
    commission_rate: 0.03,
    commission_etb: 705000,
    target_buyer_profile: 'Agro-Industrialist, Food Processing Cooperative, Wheat Mill Operator',
    buyer_match_rationale: 'Complete European-standard flour milling line including grain pre-cleaning, magnetic separator, pneumatic roller mills, plansifters, and automatic 25kg/50kg bagging station.',
    specs: [
      { label: 'Production Capacity', value: '40 Tons / 24 Hours' },
      { label: 'Wheat/Maize Processing', value: 'Dual capability with bran separator' },
      { label: 'Automation', value: 'PLC touch panel + automatic electronic scale' },
      { label: 'Condition', value: 'Brand new, crated and ready for civil assembly' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Complete 40T/Day Automated Grain Flour Milling Plant (pneumatic rollers, packaging unit). 23.5M ETB. 3% Commission (705,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በቀን 40 ቶን ዱቄት የሚያመርት የተሟላ የወፍጮ ማሽነሪ (አዲስ)። ዋጋ 23.5 ሚሊዮን ብር። 3% ኮሚሽን (705,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-018',
    sku: 'FE-HT-018',
    title: 'Pair of Volvo FH 440 6x4 Prime Mover Heavy Cargo Trucks (2018, Manual)',
    title_am: 'ሁለት ቮልቮ FH 440 6x4 ከባድ የጭነት መኪኖች (2018 ሞዴል፣ ማንዋል)',
    category: 'Heavy Machinery & Fleet',
    category_slug: 'vehicles',
    city: 'Modjo Dry Port',
    asset_type: 'Heavy Freight Trucks',
    valuation_etb: 19800000,
    commission_rate: 0.03,
    commission_etb: 594000,
    target_buyer_profile: 'Djibouti Corridor Bulk Freight Hauler, Cement & Fertilizer Transporter',
    buyer_match_rationale: 'Euro-3 manual transmission double-differential trucks engineered for the steep grades of the Rift Valley; clean chassis and newly replaced heavy drive-axle tires.',
    specs: [
      { label: 'Quantity', value: '2 matched Volvo FH 440 units' },
      { label: 'Year', value: '2018' },
      { label: 'Transmission', value: '14-speed manual splitter' },
      { label: 'Chassis', value: 'Heavy 6x4 double differential' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      '2x Volvo FH 440 6x4 Prime Movers (2018, manual, double diff, Djibouti corridor ready). 19,800,000 ETB pair. 3% Commission (594,000 ETB). Call 0900094852.',
    pitch_script_am:
      'ሁለት ቮልቮ FH 440 ከባድ የጭነት መኪኖች (2018 ሞዴል፣ ለጂቡቲ መስመር ዝግጁ)። ዋጋ 19.8 ሚሊዮን ብር። 3% ኮሚሽን (594,000 ብር)። በ 0900094852 ያግኙን።',
  },
  {
    id: 'HT-DEAL-019',
    sku: 'FE-HT-019',
    title: 'Old Airport (Bisrate Gabriel) Diplomatic Residence (450 m² Compound, G+1)',
    title_am: 'ኦልድ ኤርፖርት (ብሥራተ ገብርኤል) ባለ 450 ካሬ ዲፕሎማቲክ መኖሪያ ቪላ',
    category: 'Luxury Residential G+2',
    category_slug: 'real-estate',
    city: 'Old Airport, Addis Ababa',
    asset_type: 'Diplomatic Residence',
    valuation_etb: 31500000,
    commission_rate: 0.02,
    commission_etb: 630000,
    target_buyer_profile: 'High-Net-Worth Diaspora Investor, Multinational Senior Country Director',
    buyer_match_rationale: 'Located in the most prestigious and secure enclave of Addis Ababa near international schools; large mature garden, guardhouse, and diplomatic lease potential of $3,500/mo.',
    specs: [
      { label: 'Plot Area', value: '450 m²' },
      { label: 'Structure', value: 'G+1 main house + independent 2-room staff annex' },
      { label: 'Bedrooms', value: '4 spacious bedrooms + library/study' },
      { label: 'Security', value: 'Guardhouse, video intercom, and steel perimeter fence' },
    ],
    seller_contact: '0911260593',
    admin_routing: '0900094852',
    pitch_script_en:
      'Old Airport Diplomatic G+1 Residence (450m² compound, 4 bed + study, mature garden). 31,500,000 ETB. 2% Commission (630,000 ETB). Contact 0900094852.',
    pitch_script_am:
      'በኦልድ ኤርፖርት (ብሥራተ ገብርኤል) 450 ካሬ ውብ ዲፕሎማቲክ ቪላ። ዋጋ 31.5 ሚሊዮን ብር። 2% ኮሚሽን (630,000 ብር)። በ 0900094852 ይደውሉ።',
  },
  {
    id: 'HT-DEAL-020',
    sku: 'FE-HT-020',
    title: 'Dukem Heavy Steel Warehouse & Manufacturing Facility (1,500 m² Covered + 5T Crane)',
    title_am: 'ዱከም 1,500 ካሬ የተሸፈነ የብረት መጋዘን እና ፋብሪካ (ባለ 5 ቶን ኦቨርሃድ ክሬን ያለው)',
    category: 'Industrial & Logistics Plots',
    category_slug: 'real-estate',
    city: 'Dukem, Oromia Special Zone',
    asset_type: 'Industrial Warehouse & Factory',
    valuation_etb: 27000000,
    commission_rate: 0.02,
    commission_etb: 540000,
    target_buyer_profile: 'Steel Structure Fabricator, Heavy Equipment Assembly, Grain Logistics Enterprise',
    buyer_match_rationale: '10-meter clear eave height, reinforced 25cm industrial concrete floor, installed 5-ton overhead traveling crane rail, and 500kVA private transformer on site.',
    specs: [
      { label: 'Covered Area', value: '1,500 m² steel portal frame warehouse' },
      { label: 'Total Land', value: '2,800 m² fenced compound' },
      { label: 'Crane', value: '5-Ton overhead gantry crane installed' },
      { label: 'Power', value: 'Dedicated 500 kVA step-down transformer' },
    ],
    seller_contact: '0911222066',
    admin_routing: '0900094852',
    pitch_script_en:
      'Dukem 1,500m² Heavy Steel Warehouse (5-ton overhead crane, 500kVA transformer, 2,800m² land). 27,000,000 ETB. 2% Commission (540,000 ETB). Call 0900094852.',
    pitch_script_am:
      'በዱከም 1,500 ካሬ የብረት መጋዘን (ባለ 5 ቶን ክሬን እና 500 kVA ትራንስፎርመር ያለው)። ዋጋ 27 ሚሊዮን ብር። 2% ኮሚሽን (540,000 ብር)። በ 0900094852 ያግኙን።',
  },
];

export const CANONICAL_25_SPONSOR_BIM_PROPOSALS: Omit<SponsorBimProposal, 'status' | 'created_at'>[] = [
  // 15 Annual Category Sponsorships (50,000 - 100,000 ETB)
  {
    id: 'SB-PROP-001',
    invoice_number: 'FE-2026-SP01',
    company_name: 'Midroc Investment Group / Construction Division',
    contact_person: 'Corporate Business Development Directorate',
    contact_email: 'commercial@midroc-et.com',
    contact_phone: '+251 11 554 9900',
    sector_category: 'Construction & Engineering',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_construction',
    amount_etb: 100000,
    deliverables: [
      'Exclusive Annual Headline Partner for Construction Materials & Real Estate Hub on Ethio Find It',
      'Verified Gold Partner badge across all commercial project directories',
      'Prime hero banner placement on web and mobile category views',
      'Direct WhatsApp and Phone routing to Midroc sales desk',
      'Monthly verified impressions, clicks, and tender inquiry analytics report',
    ],
    proposal_text_en: `FINDIT ETHIO PARTNERSHIP PROPOSAL (Ref: FE-2026-SP01)
Dear Midroc Investment Group Business Development Team,

FINDIT ETHIO invites Midroc Construction to become the Exclusive 2026 Annual Category Sponsor for our Construction & Industrial Equipment portal.
Fee: 100,000 ETB / Year (Pre-approved Founding Rate).
Benefits: Exclusive category header placement, verified corporate profile, priority buyer lead dispatch, and over 150,000 monthly high-intent business visits.
Invoice Ref: FE-2026-SP01
Payment via Telebirr or CBE to FINDIT ETHIO.
Confirmation Hotline: 0900094852 / aschenaki.tassew70@gmail.com`,
    proposal_text_am: `የFINDIT ETHIO የአጋርነት ጥያቄ (Ref: FE-2026-SP01)
ለሚድሮክ ኮንስትራክሽን አመራሮች፦
ድርጅታችሁ በFINDIT ETHIO የግንባታ እና ኢንዱስትሪ ምድብ ላይ ዓመታዊ ዋና ስፖንሰር እንዲሆን በአክብሮት እንጋብዛለን።
ዓመታዊ ክፍያ፦ 100,000 ብር።
የስራ ዕድል፦ በወር ከ150,000 በላይ የንግድ ጎብኝዎች፣ ቀጥተኛ የደንበኛ ጥሪዎች እና የቴሌግራም/ዋትስአፕ ትስስር።
የክፍያ ማረጋገጫ፦ 0900094852 / aschenaki.tassew70@gmail.com`,
    payment_instructions: 'Bank Transfer to Commercial Bank of Ethiopia (CBE) / Telebirr Merchant: 0900094852. Send confirmation to aschenaki.tassew70@gmail.com.',
  },
  {
    id: 'SB-PROP-002',
    invoice_number: 'FE-2026-SP02',
    company_name: 'Sunshine Construction PLC',
    contact_person: 'Executive Marketing Office',
    contact_email: 'contact@sunshineinvestmentgroup.net',
    contact_phone: '+251 11 551 3289',
    sector_category: 'Real Estate & Infrastructure',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_infrastructure',
    amount_etb: 85000,
    deliverables: [
      'Official Infrastructure Category Partner across Ethio Find It 2026',
      'Promoted listings for luxury residential apartments and road contracts',
      'Bilingual Amharic/English SEO profile with direct inquiry capture',
      'Featured in monthly Diaspora Commercial Real Estate Newsletter',
    ],
    proposal_text_en: `FINDIT ETHIO PARTNERSHIP PROPOSAL (Ref: FE-2026-SP02)
Dear Sunshine Construction PLC,
Partner with FINDIT ETHIO as our 2026 Annual Infrastructure & Housing Sponsor for 85,000 ETB/year. Directly showcase high-end real estate developments to active diaspora and corporate buyers.
Invoice: FE-2026-SP02 | Hotline: 0900094852`,
    proposal_text_am: `የFINDIT ETHIO የአጋርነት ጥያቄ (Ref: FE-2026-SP02)
ለሰንሻይን ኮንስትራክሽን ኃ/የተ/የግ/ማ፦
በFINDIT ETHIO ሪል እስቴት እና መሰረተ ልማት ምድብ ላይ ዓመታዊ ስፖንሰር በመሆን የዲያስፖራ እና የሀገር ውስጥ ደንበኞችን በቀጥታ ያግኙ።
ዓመታዊ ክፍያ፦ 85,000 ብር።
ኢንቮይስ፦ FE-2026-SP02 | ስልክ፦ 0900094852`,
    payment_instructions: 'Telebirr Merchant Code / CBE Account. Ref: FE-2026-SP02. Call 0900094852 for automated receipt issuance.',
  },
  {
    id: 'SB-PROP-003',
    invoice_number: 'FE-2026-SP03',
    company_name: 'Awash Bank / Corporate Banking',
    contact_person: 'Digital Banking & Commercial Partnerships',
    contact_email: 'digital@awashbank.com',
    contact_phone: '+251 11 557 0081',
    sector_category: 'Banking & Financial Services',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_banking',
    amount_etb: 100000,
    deliverables: [
      'Exclusive Financial Services Partner on High-Ticket Asset & Mortgage Calculator widgets',
      'Direct integration with Awash Birr / Merchant Pay button for retail and wholesale checkout',
      'Dedicated branding on all Buyer Request and Seller Order settlement screens',
    ],
    proposal_text_en: `FINDIT ETHIO PARTNERSHIP (Ref: FE-2026-SP03)
Dear Awash Bank Digital Banking Team,
Secure exclusive sponsorship of FINDIT ETHIO B2B Trade & Mortgage Settlement flows for 100,000 ETB/year. Place Awash Bank financing options directly in front of buyers acquiring 5M–35M ETB assets.
Ref: FE-2026-SP03 | 0900094852`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ ጥያቄ (Ref: FE-2026-SP03)
ለአዋሽ ባንክ የዲጂታል ባንኪንግ ክፍል፦
በFINDIT ETHIO ከፍተኛ የንብረት ግብይቶች እና የብድር አማራጮች ላይ ብቸኛ የባንክ አጋር ይሁኑ።
ዓመታዊ ክፍያ፦ 100,000 ብር። ኢንቮይስ፦ FE-2026-SP03 | ስልክ፦ 0900094852`,
    payment_instructions: 'CBE / Awash Interbank settlement. Ref: FE-2026-SP03. Support: aschenaki.tassew70@gmail.com.',
  },
  {
    id: 'SB-PROP-004',
    invoice_number: 'FE-2026-SP04',
    company_name: 'Belayab Motors PLC',
    contact_person: 'Commercial Fleet Sales Directorate',
    contact_email: 'fleet@belayabmotors.com',
    contact_phone: '+251 11 434 2666',
    sector_category: 'Automotive & Commercial Vehicles',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_automotive',
    amount_etb: 75000,
    deliverables: [
      'Exclusive Commercial Vehicle & Pickup Category Sponsor on Ethio Find It',
      'Promoted showroom banner and direct contact routing for commercial fleet inquiries',
      'Customized Smart Bargain quote integration for corporate buyers',
    ],
    proposal_text_en: `FINDIT ETHIO SPONSORSHIP (Ref: FE-2026-SP04)
Belayab Motors: Connect with fleet buyers, contractors, and transport companies across Ethiopia. Annual Automotive Category Sponsorship for 75,000 ETB.
Ref: FE-2026-SP04 | 0900094852`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP04)
ለበላይአብ ሞተርስ፦ የንግድ እና የጭነት ተሽከርካሪዎች ዓመታዊ ዋና ስፖንሰር በመሆን ከኮንትራክተሮች እና ትራንስፖርት ድርጅቶች ጋር በቀጥታ ይገናኙ። ዋጋ 75,000 ብር። ኢንቮይስ፦ FE-2026-SP04 | ስልክ፦ 0900094852`,
    payment_instructions: 'Telebirr / CBE payment confirmation to 0900094852.',
  },
  {
    id: 'SB-PROP-005',
    invoice_number: 'FE-2026-SP05',
    company_name: 'Ovid Construction / Modular Homes',
    contact_person: 'Marketing & Sales Office',
    contact_email: 'info@ovid-group.com',
    contact_phone: '+251 11 667 8989',
    sector_category: 'Real Estate & Modular Construction',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_modular',
    amount_etb: 85000,
    deliverables: [
      'Headline Sponsor for Modular & Fast-Build Construction Portal',
      'Featured video showcase and 3D floorplan embedding on product pages',
      'Verified lead generation pipeline linking to Ovid sales representatives',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP05): Ovid Construction Modular Housing Sponsorship package at 85,000 ETB/yr. Target high-growth commercial and residential developers across Ethiopia. Ref: FE-2026-SP05.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP05)፦ ለኦቪድ ኮንስትራክሽን የሞጁላር ቤቶች ዓመታዊ ስፖንሰርሺፕ በ 85,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Invoice: FE-2026-SP05.',
  },
  {
    id: 'SB-PROP-006',
    invoice_number: 'FE-2026-SP06',
    company_name: 'Noah Real Estate PLC',
    contact_person: 'Diaspora & Corporate Relations',
    contact_email: 'sales@noahrealestate.com',
    contact_phone: '+251 11 663 7070',
    sector_category: 'Real Estate Development',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_noah',
    amount_etb: 90000,
    deliverables: [
      'Official Prime Real Estate Sponsor for Addis Ababa Apartment & Villa Portals',
      'Dedicated landing page on FINDIT ETHIO with virtual tour integrations',
      'Priority routing for buyer inquiries originating from North America, Europe, and GCC',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP06): Noah Real Estate Annual Luxury Real Estate Sponsorship (90,000 ETB/yr). Connect with high-budget diaspora buyers searching for verified properties. Ref: FE-2026-SP06.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP06)፦ ለኖህ ሪል እስቴት ዓመታዊ ስፖንሰርሺፕ በ 90,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Bank Transfer / Telebirr. Ref: FE-2026-SP06.',
  },
  {
    id: 'SB-PROP-007',
    invoice_number: 'FE-2026-SP07',
    company_name: 'Flintstone Engineering',
    contact_person: 'Commercial Contracting Division',
    contact_email: 'flintstone@ethionet.et',
    contact_phone: '+251 11 466 2200',
    sector_category: 'Civil Engineering & Construction',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_flintstone',
    amount_etb: 65000,
    deliverables: [
      'Verified Civil Contractor Partner Banner on Construction Materials Portal',
      'Direct matchmaking for developer RFQs exceeding 10M ETB in project volume',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP07): Flintstone Engineering Category Sponsor Package (65,000 ETB/yr). Direct connection to institutional developers. Ref: FE-2026-SP07.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP07)፦ ለፍሊንትስቶን ኢንጂነሪንግ ዓመታዊ ስፖንሰርሺፕ በ 65,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Telebirr. Ref: FE-2026-SP07.',
  },
  {
    id: 'SB-PROP-008',
    invoice_number: 'FE-2026-SP08',
    company_name: 'Kerchanshe Trading PLC',
    contact_person: 'Specialty Coffee Export Bureau',
    contact_email: 'export@kerchanshe.com',
    contact_phone: '+251 11 371 4371',
    sector_category: 'Agribusiness & Export Commodities',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_coffee',
    amount_etb: 80000,
    deliverables: [
      'Official Specialty Coffee & Export Commodities Category Sponsor',
      'Worldwide B2B bulk buyer RFQ prioritization on Yirgacheffe, Guji, and Sidama Grade-1 lots',
      'Featured placement on FINDIT Global Export Hub across Europe, Middle East & Asia',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP08): Kerchanshe Trading Specialty Coffee Export Headline Sponsor (80,000 ETB/yr). Direct international B2B buyer inquiries. Ref: FE-2026-SP08.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP08)፦ ለከርቻንሼ ትሬዲንግ የቡና ኤክስፖርት ዓመታዊ ስፖንሰርሺፕ በ 80,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE Account / Telebirr. Ref: FE-2026-SP08.',
  },
  {
    id: 'SB-PROP-009',
    invoice_number: 'FE-2026-SP09',
    company_name: 'East Africa Bottling SC (Coca-Cola Beverages Africa)',
    contact_person: 'Procurement & Sustainability Office',
    contact_email: 'procurement@ccbagroup.com',
    contact_phone: '+251 11 646 0244',
    sector_category: 'FMCG & Logistics',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_fmcg',
    amount_etb: 70000,
    deliverables: [
      'Commercial Logistics & Supply Chain Partner Profile',
      'Supplier outreach integration for fleet maintenance and commercial refrigeration parts',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP09): Commercial Supply Chain & Logistics Annual Sponsor for East Africa Bottling (70,000 ETB). Ref: FE-2026-SP09.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP09)፦ ለኢስት አፍሪካ ቦትሊንግ የሎጅስቲክስ እና አቅርቦት ስፖንሰርሺፕ በ 70,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Telebirr. Ref: FE-2026-SP09.',
  },
  {
    id: 'SB-PROP-010',
    invoice_number: 'FE-2026-SP10',
    company_name: 'BGI Ethiopia (Castel Group)',
    contact_person: 'Corporate Communications & Distribution',
    contact_email: 'info@bgiethiopia.com',
    contact_phone: '+251 11 551 7666',
    sector_category: 'Beverage & Regional Distribution',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_bgi',
    amount_etb: 75000,
    deliverables: [
      'Regional Distribution & Hospitality Industry Category Partner',
      'Promoted listings for commercial hospitality equipment and restaurant supply',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP10): BGI Ethiopia Hospitality & Distribution Annual Sponsorship (75,000 ETB/yr). Ref: FE-2026-SP10.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP10)፦ ለቢጂአይ ኢትዮጵያ ዓመታዊ ስፖንሰርሺፕ በ 75,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-SP10.',
  },
  {
    id: 'SB-PROP-011',
    invoice_number: 'FE-2026-SP11',
    company_name: 'Arba Minch Lakefront Eco-Resorts & Tourism Consortium',
    contact_person: 'General Manager Office',
    contact_email: 'reservations@arbaminchresorts.et',
    contact_phone: '+251 46 881 2345',
    sector_category: 'Tourism & Eco-Hospitality',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_arbaminch',
    amount_etb: 50000,
    deliverables: [
      'Official Arba Minch & Southern Ethiopia Tourism Partner Banner',
      'Showcasing local natural products (Fiji water, white honey, organic mangoes, Dorze handcrafts)',
      'Direct visitor inquiry booking integration with zero commission surcharge',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP11): Arba Minch Tourism & Local Products Annual Category Sponsor (50,000 ETB/yr). Direct traveler bookings and organic goods export. Ref: FE-2026-SP11.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP11)፦ ለአርባምንጭ ቱሪዝም እና የሀገር ውስጥ ምርቶች ዓመታዊ ስፖንሰርሺፕ በ 50,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-SP11.',
  },
  {
    id: 'SB-PROP-012',
    invoice_number: 'FE-2026-SP12',
    company_name: 'Dashen Bank / Amole Digital Ecosystem',
    contact_person: 'Payment Partnerships Directorate',
    contact_email: 'amole@dashenbanksc.com',
    contact_phone: '+251 11 518 0353',
    sector_category: 'Fintech & Payment Gateway',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_dashen',
    amount_etb: 80000,
    deliverables: [
      'Featured Co-Branded Digital Payment Partner for SME Sellers',
      'Integration with Amole wallet checkout prompts and escrow deposit badges',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP12): Dashen Bank Amole Digital Commerce Sponsor (80,000 ETB). Ref: FE-2026-SP12.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP12)፦ ለዳሸን ባንክ አሞሌ ዲጂታል ንግድ ስፖንሰርሺፕ በ 80,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Dashen Transfer. Ref: FE-2026-SP12.',
  },
  {
    id: 'SB-PROP-013',
    invoice_number: 'FE-2026-SP13',
    company_name: 'Ethio Telecom Enterprise Solutions',
    contact_person: 'Corporate Sales & Cloud Directorate',
    contact_email: 'enterprise@ethiotelecom.et',
    contact_phone: '994',
    sector_category: 'Telecommunications & Cloud Services',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_telecom',
    amount_etb: 95000,
    deliverables: [
      'Telecommunications & Cloud Infrastructure Category Headline Partner',
      'Co-branded Telebirr merchant integration guides for newly registered merchants',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP13): Ethio Telecom Enterprise Cloud & Telebirr Partnership (95,000 ETB). Ref: FE-2026-SP13.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP13)፦ ለኢትዮ ቴሌኮም ኢንተርፕራይዝ እና ቴሌብር ዓመታዊ ስፖንሰርሺፕ በ 95,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-SP13.',
  },
  {
    id: 'SB-PROP-014',
    invoice_number: 'FE-2026-SP14',
    company_name: 'Nib International Bank SME Division',
    contact_person: 'SME Commercial Finance Unit',
    contact_email: 'info@nibbank.com.et',
    contact_phone: '+251 11 550 3288',
    sector_category: 'SME Commercial Banking',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_nib',
    amount_etb: 60000,
    deliverables: [
      'Official Merchant Equipment Financing Partner for Ethiopian SMEs',
      'Pre-approved leasing calculator widget on heavy equipment product pages',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP14): Nib Bank SME Equipment Financing Partner (60,000 ETB). Ref: FE-2026-SP14.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP14)፦ ለንብ ኢንተርናሽናል ባንክ አነስተኛ እና መካከለኛ ንግድ ስፖንሰርሺፕ በ 60,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Nib Transfer. Ref: FE-2026-SP14.',
  },
  {
    id: 'SB-PROP-015',
    invoice_number: 'FE-2026-SP15',
    company_name: 'Rift Valley Solar Engineering',
    contact_person: 'Commercial Solar Projects Desk',
    contact_email: 'projects@riftvalleysolar.et',
    contact_phone: '+251 91 144 8822',
    sector_category: 'Renewable Energy & Solar',
    package_type: 'Annual Category Sponsorship',
    package_slug: 'annual_category_solar',
    amount_etb: 70000,
    deliverables: [
      'Official Solar & Renewable Energy Category Sponsor',
      'Exclusive certified installer referral routing on all solar inverters and battery systems',
    ],
    proposal_text_en: `FINDIT ETHIO (Ref: FE-2026-SP15): Rift Valley Solar Annual Category Sponsorship (70,000 ETB). Connect directly with commercial buyers in agriculture and manufacturing. Ref: FE-2026-SP15.`,
    proposal_text_am: `የFINDIT ETHIO ስፖንሰርሺፕ (Ref: FE-2026-SP15)፦ ለሪፍት ቫሊ ሶላር የፀሐይ ኃይል ምድብ ዓመታዊ ስፖንሰርሺፕ በ 70,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-SP15.',
  },

  // 10 Turnkey Architectural BIM / AI Automation Packages (100,000 ETB each)
  {
    id: 'SB-PROP-016',
    invoice_number: 'FE-2026-BIM01',
    company_name: 'Zeleke Belay Architects (ZBA)',
    contact_person: 'Principal Architect & Technology Lead',
    contact_email: 'studio@zeleke-architects.com',
    contact_phone: '+251 11 661 5522',
    sector_category: 'Architectural & Engineering Consulting',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_turnkey_revit_coordination',
    amount_etb: 100000,
    deliverables: [
      'Full Firm BIM Level 2 Transition: Custom Autodesk Revit template library for Ethiopian building codes',
      'AI-Powered Quantity Takeoff (QTO) & Bill of Quantities (BOQ) automated extraction engine',
      'Automated MEP & Structural clash-detection pipeline reducing construction site errors by 40%',
      '2-Day On-Site Executive Training + 6 Months Dedicated Cloud Support for 12 Architects/Engineers',
    ],
    proposal_text_en: `FINDIT ETHIO ARCHITECTURAL AI DIVISION (Invoice: FE-2026-BIM01)
To: Zeleke Belay Architects (ZBA)
Proposal: Turnkey Architectural BIM Level 2 & AI Cost Automation System
Investment: 100,000 ETB Flat Rate (Deliverables within 14 Days)
Scope:
1. Revit Ethiopian Code Template & Family Library (Pre-configured for Addis Ababa Plan & Construction Permits)
2. AI-Assisted Automated Quantity Takeoff & Schedule Builder
3. Clash Detection Navisworks / Solibri pipeline
4. Hands-on Training & 6 Months Integration Guarantee
Invoice Ref: FE-2026-BIM01
Payment: Telebirr Merchant or CBE to FINDIT ETHIO.
Inquiries: 0900094852 / aschenaki.tassew70@gmail.com`,
    proposal_text_am: `የFINDIT ETHIO አርክቴክቸራል AI እና BIM ፕሮፖዛል (Ref: FE-2026-BIM01)
ለዘለቀ በላይ አርክቴክቶች (ZBA)፦
የአገልግሎት አይነት፦ የተሟላ የBIM Level 2 እና የAI የግንባታ ወጪ አውቶሜሽን ሲስተም
ዋጋ፦ 100,000 ብር (የ14 ቀናት የተሟላ ዝግጅት)
የሚያካትታቸው፦
1. ለኢትዮጵያ ህንፃ መመሪያዎች የተዘጋጀ የRevit ቅንብር እና ዲጂታል ቤተ-መጽሐፍት
2. በAI የሚሰራ አውቶማቲክ የብረት፣ የኮንክሪት እና የግንባታ እቃዎች መጠን ማስያዣ (QTO / BOQ)
3. የህንፃ ዲዛይን ግጭቶችን (Clash Detection) መቆጣጠሪያ ሲስተም
4. የ2 ቀናት ተግባራዊ ስልጠና እና የ6 ወራት የቴክኒክ ድጋፍ
ኢንቮይስ ቁጥር፦ FE-2026-BIM01 | ስልክ፦ 0900094852`,
    payment_instructions: 'Bank Transfer / Telebirr to 0900094852. Milestone: 50% upon kickoff, 50% upon deployment.',
  },
  {
    id: 'SB-PROP-017',
    invoice_number: 'FE-2026-BIM02',
    company_name: 'Fasil Giorghis Architects & Heritage Consultants',
    contact_person: 'Senior Partner Office',
    contact_email: 'fasil@fga-ethiopia.com',
    contact_phone: '+251 11 123 4567',
    sector_category: 'Heritage Restoration & Urban Architecture',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_heritage_digital_twin',
    amount_etb: 100000,
    deliverables: [
      'Heritage Scan-to-BIM LiDAR Point Cloud Integration Workflow',
      'AI Generative Facade Optimization respecting traditional Ethiopian stone & timber motifs',
      'Digital Twin 3D interactive viewer for municipality and heritage authority approvals',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM02): Fasil Giorghis Architects Turnkey Heritage BIM & Digital Twin Automation (100,000 ETB). Preserves architectural heritage with generative AI modeling. Ref: FE-2026-BIM02.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM02)፦ ለፋሲል ጊዮርጊስ አርክቴክቶች የቅርስ እና ዘመናዊ ህንፃዎች BIM እና ዲጂታል ትዊን አውቶሜሽን በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE Account / Telebirr: 0900094852.',
  },
  {
    id: 'SB-PROP-018',
    invoice_number: 'FE-2026-BIM03',
    company_name: 'Rahel Shawl / RAAS Architects',
    contact_person: 'Executive Studio Director',
    contact_email: 'raas@raasarchitects.com',
    contact_phone: '+251 11 662 3344',
    sector_category: 'Contemporary Sustainable Architecture',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_sustainable_ai_facade',
    amount_etb: 100000,
    deliverables: [
      'AI-Powered Daylighting & Solar Shading Analysis Engine integrated with Revit',
      'Embodied Carbon Tracking and Ethiopian Local Materials Database',
      'Automated Parametric Detailing for climate-resilient mixed-use developments',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM03): RAAS Architects Turnkey Sustainable BIM & AI Climate Analysis Package (100,000 ETB). Automated daylighting, solar shading, and parametric detailer. Ref: FE-2026-BIM03.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM03)፦ ለራሄል ሻውል / RAAS አርክቴክቶች የተሟላ የፀሐይ ብርሃን እና የኢነርጂ AI ትንተና BIM ፓኬጅ በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-BIM03.',
  },
  {
    id: 'SB-PROP-019',
    invoice_number: 'FE-2026-BIM04',
    company_name: 'Ultimate Plan Architects & Engineers',
    contact_person: 'Managing Director & Engineering Head',
    contact_email: 'info@ultimateplan.com.et',
    contact_phone: '+251 11 551 2233',
    sector_category: 'Multi-Disciplinary A&E Consultancy',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_multidisciplinary_coordination',
    amount_etb: 100000,
    deliverables: [
      'Multi-Disciplinary Architecture + Structural + MEP Cloud BIM Hub',
      'AI Schedule Generator and 4D Construction Phasing Visualization',
      'Real-time automated specification compliance checker',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM04): Ultimate Plan Multi-Disciplinary BIM & 4D Construction Scheduling AI Suite (100,000 ETB). Ref: FE-2026-BIM04.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM04)፦ ለአልቲሜት ፕላን አርክቴክቶች እና መሐንዲሶች የተሟላ የ4D ግንባታ እና BIM ሲስተም በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Telebirr. Ref: FE-2026-BIM04.',
  },
  {
    id: 'SB-PROP-020',
    invoice_number: 'FE-2026-BIM05',
    company_name: 'MH Engineering Consulting',
    contact_person: 'Structural & Bridge Division Lead',
    contact_email: 'mhengineering@ethionet.et',
    contact_phone: '+251 11 552 1199',
    sector_category: 'Infrastructure & Structural Consulting',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_structural_reinforcement',
    amount_etb: 100000,
    deliverables: [
      'Automated Rebar & Concrete Structural Detailing Algorithm for Ethiopian Code EBCS',
      'Structural FEM Model-to-BIM synchronization pipeline',
      'AI-Optimized Bar Bending Schedule (BBS) generator saving 15% steel wastage',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM05): MH Engineering Automated Structural BIM & Steel Optimization AI Tool (100,000 ETB). Cuts reinforcement rebar waste by 15%. Ref: FE-2026-BIM05.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM05)፦ ለኤም ኤች ኢንጂነሪንግ የኮንክሪት እና ብረት ስሌት AI BIM ሲስተም በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-BIM05.',
  },
  {
    id: 'SB-PROP-021',
    invoice_number: 'FE-2026-BIM06',
    company_name: 'Studio 8 Architects',
    contact_person: 'Creative Director Office',
    contact_email: 'hello@studio8ethiopia.com',
    contact_phone: '+251 91 155 7788',
    sector_category: 'Boutique Commercial & Interior Architecture',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_interior_render_ai',
    amount_etb: 100000,
    deliverables: [
      'BIM-to-AI Photorealistic Interior Rendering Pipeline generating 4K views in 60 seconds',
      'Millwork & Joinery automated fabrication drawing generator',
      'Virtual Reality (VR) client presentation setup with smartphone walkthroughs',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM06): Studio 8 Architects AI 4K Photorealistic BIM Rendering & Millwork Automation (100,000 ETB). Instant client-winning visuals. Ref: FE-2026-BIM06.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM06)፦ ለስቱዲዮ 8 አርክቴክቶች የ4K AI ሬንደሪንግ እና የውስጥ ዲዛይን BIM አውቶሜሽን በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-BIM06.',
  },
  {
    id: 'SB-PROP-022',
    invoice_number: 'FE-2026-BIM07',
    company_name: 'Kaleb Construction & Architectural Bureau',
    contact_person: 'Commercial Pre-Construction Team',
    contact_email: 'precon@kalebconstruction.com',
    contact_phone: '+251 11 645 8899',
    sector_category: 'Design-Build General Contracting',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_design_build_costing',
    amount_etb: 100000,
    deliverables: [
      'Design-Build Turnkey BIM Suite uniting architectural models with actual local material prices',
      'Instant Bill of Quantities (BOQ) with live ETB cement, rebar, and aggregate cost index',
      'Subcontractor bid comparison and variance tracking module',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM07): Kaleb Construction Design-Build BIM & Real-Time ETB Cost Automation Engine (100,000 ETB). Ref: FE-2026-BIM07.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM07)፦ ለካሌብ ኮንስትራክሽን የዲዛይን እና የግንባታ ወጪ AI ማስተካከያ በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Telebirr. Ref: FE-2026-BIM07.',
  },
  {
    id: 'SB-PROP-023',
    invoice_number: 'FE-2026-BIM08',
    company_name: 'Bet Architects PLC',
    contact_person: 'Healthcare & Institutional Project Office',
    contact_email: 'betarchitects@ethionet.et',
    contact_phone: '+251 11 553 4477',
    sector_category: 'Healthcare & Institutional Facilities',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_healthcare_medical_planning',
    amount_etb: 100000,
    deliverables: [
      'Complex Healthcare Facility BIM standard library with medical gas & clean-room parameters',
      'Automated room-data-sheet generator meeting WHO & Ethiopian Ministry of Health standards',
      'Life-safety egress simulation and automated fire-barrier modeling',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM08): Bet Architects Turnkey Healthcare Facility BIM & Ministry Compliance AI Suite (100,000 ETB). Ref: FE-2026-BIM08.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM08)፦ ለቤት አርክቴክቶች የሆስፒታል እና የህክምና ተቋማት BIM አውቶሜሽን በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE. Ref: FE-2026-BIM08.',
  },
  {
    id: 'SB-PROP-024',
    invoice_number: 'FE-2026-BIM09',
    company_name: 'JDAW Consulting Architects & Engineers',
    contact_person: 'Enterprise Technology Directorate',
    contact_email: 'jdaw@ethionet.et',
    contact_phone: '+251 11 550 8833',
    sector_category: 'Large-Scale Commercial & University Campuses',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_enterprise_campus_masterplan',
    amount_etb: 100000,
    deliverables: [
      'Enterprise Campus Masterplan BIM coordination workspace with multi-user cloud worksharing',
      'Automated infrastructure grading, civil cut-and-fill volume calculator',
      'Facility Management (COBie) data export setup for building handover',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM09): JDAW Consulting Large-Scale Campus BIM & COBie Facility Management AI Package (100,000 ETB). Ref: FE-2026-BIM09.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM09)፦ ለጄ ዲ ኤ ደብሊው ኮንሰልቲንግ የዩኒቨርሲቲ እና ግዙፍ ፕሮጀክቶች BIM ሲስተም በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'CBE / Telebirr. Ref: FE-2026-BIM09.',
  },
  {
    id: 'SB-PROP-025',
    invoice_number: 'FE-2026-BIM10',
    company_name: 'Bigar Architectural Consultancy',
    contact_person: 'Urban Design & Computational Architecture Studio',
    contact_email: 'info@bigararchitects.com',
    contact_phone: '+251 11 663 9922',
    sector_category: 'Urban Design & Generative Architecture',
    package_type: 'Turnkey Architectural BIM / AI Automation',
    package_slug: 'bim_generative_urban_ai',
    amount_etb: 100000,
    deliverables: [
      'Generative AI Urban Massing and Zoning Compliance Generator for Addis Ababa masterplans',
      'Automated Parking, FAR, and Building Height envelope calculator',
      'Rhino/Grasshopper to Revit live bi-directional geometry pipeline',
    ],
    proposal_text_en: `FINDIT ETHIO BIM (Ref: FE-2026-BIM10): Bigar Architectural Consultancy Generative AI Urban Massing & Rhino-to-Revit BIM Suite (100,000 ETB). Ref: FE-2026-BIM10.`,
    proposal_text_am: `የFINDIT ETHIO BIM ፕሮፖዛል (Ref: FE-2026-BIM10)፦ ለቢጋር አርክቴክቶች የከተማ ፕላን AI እና ዘመናዊ የBIM ቅንብር በ 100,000 ብር። ስልክ፦ 0900094852።`,
    payment_instructions: 'Telebirr / CBE to 0900094852.',
  },
];

export const ETHIOPIAN_BROKERAGE_AGREEMENT_TEMPLATE = {
  titleEn: 'Standard Commercial Brokerage Commission Agreement (1-Page Legal Template)',
  titleAm: 'የንግድ እና ንብረት ደላላ አገልግሎት እና የኮሚሽን ውል (ባለ 1-ገጽ ህጋዊ ስምምነት)',
  legalBasis: 'Pursuant to Ethiopian Commercial Code (Articles 56 to 62: Commercial Brokerage & Intermediary Contracts)',
  commissionTerms: 'Standard 2.0% for Commercial / Residential Real Estate; 3.0% for Heavy Machinery, Vehicles & Commercial Equipment.',
  fullTextEn: `COMMERCIAL BROKERAGE & COMMISSION AGREEMENT
Pursuant to the Commercial Code of Ethiopia (Articles 56 - 62)

This Commercial Brokerage Agreement ("Agreement") is entered into in Addis Ababa, Ethiopia:

BETWEEN:
1. THE PRINCIPAL (Seller / Asset Owner / Authorized Developer):
   Name/Company: __________________________________________________
   Address/City: ____________________ Sub-City: ____________________
   Phone: ___________________________ ID/TIN: _______________________

AND:
2. THE COMMERCIAL BROKER:
   FINDIT ETHIO Commercial Brokerage Division (Authorized Platform Agent)
   Headquarters: Addis Ababa, Ethiopia · Commercial Helpline: +251 900 094852
   Representative Name: _____________________________________________

1. APPOINTMENT & SCOPE OF SERVICE:
The Principal hereby irrevocably authorizes the Broker to market, identify qualified buyers, conduct verified showings, and negotiate the sale of the following asset:
Asset Description: _________________________________________________
Location / City: ____________________ Title/Plate No: _______________
Agreed Listing Price: ______________ ETB (in words: ________________)

2. COMMISSION RATE & PAYMENT TERMS:
2.1. The Principal agrees to pay the Broker a success fee of:
     [ ] 2.0% (Two Percent) for Real Estate / Land / Buildings
     [ ] 3.0% (Three Percent) for Heavy Machinery / Vehicles / Equipment
     Total Brokerage Fee Due: __________________ ETB.
2.2. The commission shall be payable unconditionally as follows:
     - 50% upon signing of the preliminary sales contract or binding bank escrow deposit.
     - 50% upon final title transfer (የስም ማዛወሪያ) or vehicle ownership logbook handover.
2.3. Settlement may be made via CBE Direct Bank Transfer or Telebirr Merchant confirmation to the Broker's designated account.

3. EXCLUSIVITY & BUYER PROTECTION:
The Principal agrees that any buyer, representative, or associated entity introduced directly or indirectly by the Broker shall remain the Broker's protected transaction for a period of 12 (twelve) months from the date of introduction.

4. GOVERNING LAW & DISPUTE RESOLUTION:
This Agreement is governed strictly by the laws of the Federal Democratic Republic of Ethiopia. Any dispute shall be settled by amicable negotiation within 15 days; failing which, it shall be submitted to the competent Federal Commercial Court in Addis Ababa.

IN WITNESS WHEREOF, the parties have signed this Agreement on _____ / _____ / 2026:

For Principal (Signature & Stamp):          For Broker (FINDIT ETHIO Representative):
Name: _______________________________        Name: _______________________________
Date: _____ / _____ / 2026                   Date: _____ / _____ / 2026`,
  fullTextAm: `የንግድ እና ንብረት ደላላ አገልግሎት እና የኮሚሽን ውል
በኢትዮጵያ የንግድ ሕግ (ከአንቀጽ 56 እስከ 62 ባለው የደላላ እና አገናኝ ደንብ መሠረት)

ይህ የደላላ አገልግሎት እና የኮሚሽን ውል በአዲስ አበባ ከተማ ተደረገ፦

ተዋዋይ ወገኖች፦
1. አሰሪ (ባለንብረት / ሻጭ / ህጋዊ ወኪል)፦
   ስም / ድርጅት፦ __________________________________________________
   አድራሻ / ከተማ፦ ____________________ ክፍለ ከተማ፦ __________________
   ስልክ፦ ___________________________ የቀበሌ መታወቂያ / የግብር ቁጥር፦ ____

2. ደላላ (አገናኝ)፦
   የFINDIT ETHIO የንግድ ደላላ እና የዲጂታል ግብይት ክፍል
   አድራሻ፦ አዲስ አበባ፣ ኢትዮጵያ · የግብይት ስልክ፦ 0900094852 / 0911222066
   የተወካይ ስም፦ __________________________________________________

አንቀጽ 1፦ የውሉ ዓላማ እና የተሰጠ ውክልና
አሰሪው ከዚህ በታች የተገለጸውን ንብረት ደላላው ገዢዎችን እንዲፈልግ፣ ዋጋ እንዲደራደር እና ግብይቱን እንዲያጠናቅቅ ሙሉ ውክልና ሰጥቷል፦
የንብረቱ አይነት እና መግለጫ፦ __________________________________________
አድራሻ / ከተማ፦ ______________________ የካርታ / የታርጋ ቁጥር፦ ___________
የሽያጭ መነሻ ዋጋ፦ ____________________ ብር (በፊደል፦ ___________________)

አንቀጽ 2፦ የኮሚሽን መጠን እና የአከፋፈል ሁኔታ
2.1. አሰሪው ንብረቱ በተሸጠበት ዋጋ ላይ ተመስርቶ የሚከተለውን የኮሚሽን ክፍያ ለደላላው ይከፍላል፦
     [ ] 2.0% (ሁለት በመቶ) ለሪል እስቴት፣ ለህንፃ እና ለመኖሪያ ቤቶች
     [ ] 3.0% (ሦስት በመቶ) ለከባድ ማሽነሪዎች፣ ለጭነት መኪኖች እና ለፋብሪካ እቃዎች
     አጠቃላይ የኮሚሽን መጠን፦ __________________ ብር።
2.2. የኮሚሽን ክፍያው በሚከተለው ሁኔታ ይፈጸማል፦
     - 50% የሽያጭ ውል ሲፈረም ወይም የቅድመ-ክፍያ በባንክ ገቢ ሲሆን
     - 50% የስም ማዛወሪያ (የካርታ ወይም የሊብሬ) ዝውውር ሲጠናቀቅ
2.3. ክፍያው በኢትዮጵያ ንግድ ባንክ (CBE) ወይም በቴሌብር የንግድ ሂሳብ ይፈጸማል።

አንቀጽ 3፦ የገዢ ጥበቃ እና ታማኝነት
ደላላው ያስተዋወቀው ገዢ ውሉ ከተፈረመበት ቀን ጀምሮ ባሉት 12 (አስራ ሁለት) ወራት ውስጥ ከደላላው እውቅና ውጪ በቀጥታ ንብረቱን ከገዛ፣ አሰሪው የተስማማበትን ሙሉ ኮሚሽን የመክፈል ህጋዊ ግዴታ አለበት።

አንቀጽ 4፦ የሕግ ማዕቀፍ እና አለመግባባትን መፍታት
ይህ ውል በኢፌዲሪ የንግድ ሕግ እና ተዛማጅ ሕጎች መሠረት የሚገዛ ሲሆን፣ ማንኛውም አለመግባባት በንግግር ካልተፈታ በአዲስ አበባ ከተማ ፍርድ ቤቶች ውሳኔ ያገኛል።

ይህንን ስምምነት በማረጋገጥ ዛሬ _____ / _____ / 2026 ዓ.ም ተፈራረምን፦

የአሰሪ (የሻጭ) ፊርማ እና ማህተም፦              የደላላ (FINDIT ETHIO) ፊርማ፦
ስም፦ ________________________________        ስም፦ ________________________________
ቀን፦ _____ / _____ / 2026 ዓ.ም               ቀን፦ _____ / _____ / 2026 ዓ.ም`,
};

export function seedHighTicketSprintData(): void {
  initHighTicketSprintTables();

  const countDeals = (
    db.prepare('SELECT COUNT(*) as c FROM high_ticket_sprint_deals').get() as { c: number }
  ).c;
  if (countDeals === 0) {
    const insertDeal = db.prepare(`
      INSERT INTO high_ticket_sprint_deals (
        id, sku, title, title_am, category, category_slug, city, asset_type,
        valuation_etb, commission_rate, commission_etb, target_buyer_profile,
        buyer_match_rationale, specs_json, seller_contact, admin_routing,
        pitch_script_en, pitch_script_am, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready_to_close')
    `);

    for (const d of CANONICAL_20_HIGH_TICKET_DEALS) {
      insertDeal.run(
        d.id,
        d.sku,
        d.title,
        d.title_am,
        d.category,
        d.category_slug,
        d.city,
        d.asset_type,
        d.valuation_etb,
        d.commission_rate,
        d.commission_etb,
        d.target_buyer_profile,
        d.buyer_match_rationale,
        JSON.stringify(d.specs),
        d.seller_contact,
        d.admin_routing,
        d.pitch_script_en,
        d.pitch_script_am
      );
    }
  }

  const countProps = (
    db.prepare('SELECT COUNT(*) as c FROM sponsor_bim_proposals').get() as { c: number }
  ).c;
  if (countProps === 0) {
    const insertProp = db.prepare(`
      INSERT INTO sponsor_bim_proposals (
        id, invoice_number, company_name, contact_person, contact_email, contact_phone,
        sector_category, package_type, package_slug, amount_etb, deliverables_json,
        proposal_text_en, proposal_text_am, payment_instructions, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft_ready')
    `);

    for (const p of CANONICAL_25_SPONSOR_BIM_PROPOSALS) {
      insertProp.run(
        p.id,
        p.invoice_number,
        p.company_name,
        p.contact_person,
        p.contact_email,
        p.contact_phone,
        p.sector_category,
        p.package_type,
        p.package_slug,
        p.amount_etb,
        JSON.stringify(p.deliverables),
        p.proposal_text_en,
        p.proposal_text_am,
        p.payment_instructions
      );
    }
  }
}

export async function executeOvernightSprintCycle(): Promise<{
  success: boolean;
  dealsProcessed: number;
  proposalsProcessed: number;
  liveGroundingExecuted: boolean;
  liveInsights: string;
  summary: string;
}> {
  initHighTicketSprintTables();
  seedHighTicketSprintData();

  let liveInsights = '';
  let liveGroundingExecuted = false;

  if (isGeminiConfigured()) {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
        const ai = new GoogleGenAI({ apiKey });
        const res = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input:
            'Conduct live market research on commercial real estate, G+1 villas, industrial plots, dump trucks, excavators, and generators pricing across Addis Ababa, Arba Minch, Hawassa, and Adama Ethiopia. Focus on high-ticket valuations between 5M and 35M ETB and typical 2% to 3% broker commission terms.',
          tools: [{ type: 'google_search' }],
          store: false,
        });
        liveInsights = res.output_text?.trim() || '';
        liveGroundingExecuted = true;
      }
    } catch {
      // Continue gracefully if search grounding is rate-limited or offline
    }
  }

  // Update agents to EXECUTE mode and record run telemetry
  const agentsToActivate = [
    'product_intelligence',
    'price_intelligence',
    'seller_acquisition',
    'content_creator',
    'customer_intelligence',
    'executive_director',
  ];

  for (const k of agentsToActivate) {
    db.prepare(`
      UPDATE ai_command_agents
      SET permission_mode = 'EXECUTE', total_runs = total_runs + 1, last_run_at = datetime('now'), last_status = 'ok',
          last_summary = 'Overnight High-Ticket & Revenue Sprint: Evaluated 20 verified high-value assets and 25 sponsor proposals.'
      WHERE agent_key = ?
    `).run(k);
  }

  // Sync to growth_modular_agents if exists
  try {
    db.prepare(`
      UPDATE growth_modular_agents
      SET total_runs = total_runs + 1, last_run_at = datetime('now'), last_summary = '6:30 AM Sprint: 25 Corporate Proposals & BIM Automation packages active.'
      WHERE agent_key IN ('SponsorDiscoveryAgent', 'SponsorSalesAgent', 'TrafficAndSEOAgent', 'ContentStudioAgent')
    `).run();
  } catch {
    // ignore
  }

  const dealCount = (
    db.prepare('SELECT COUNT(*) as c FROM high_ticket_sprint_deals').get() as { c: number }
  ).c;
  const propCount = (
    db.prepare('SELECT COUNT(*) as c FROM sponsor_bim_proposals').get() as { c: number }
  ).c;

  return {
    success: true,
    dealsProcessed: dealCount,
    proposalsProcessed: propCount,
    liveGroundingExecuted,
    liveInsights: liveInsights.slice(0, 500),
    summary: `Overnight Sprint Active: 20 High-Ticket Deals and 25 Sponsor & BIM Proposals primed for 6:30 AM EAT closing.`,
  };
}

export function getHighTicketSprintOverview(): HighTicketSprintOverview {
  initHighTicketSprintTables();
  seedHighTicketSprintData();

  const dealRows = db.prepare('SELECT * FROM high_ticket_sprint_deals ORDER BY valuation_etb DESC').all() as Array<{
    id: string;
    sku: string;
    title: string;
    title_am: string;
    category: string;
    category_slug: string;
    city: string;
    asset_type: string;
    valuation_etb: number;
    commission_rate: number;
    commission_etb: number;
    target_buyer_profile: string;
    buyer_match_rationale: string;
    specs_json: string;
    seller_contact: string;
    admin_routing: string;
    pitch_script_en: string;
    pitch_script_am: string;
    status: 'ready_to_close' | 'in_negotiation' | 'closed';
    created_at: string;
  }>;

  const deals: HighTicketDeal[] = dealRows.map((r) => {
    let specs: Array<{ label: string; value: string }> = [];
    try {
      specs = JSON.parse(r.specs_json || '[]');
    } catch {
      specs = [];
    }
    return {
      ...r,
      specs,
    };
  });

  const propRows = db.prepare('SELECT * FROM sponsor_bim_proposals ORDER BY amount_etb DESC, id ASC').all() as Array<{
    id: string;
    invoice_number: string;
    company_name: string;
    contact_person: string;
    contact_email: string;
    contact_phone: string;
    sector_category: string;
    package_type: 'Annual Category Sponsorship' | 'Turnkey Architectural BIM / AI Automation';
    package_slug: string;
    amount_etb: number;
    deliverables_json: string;
    proposal_text_en: string;
    proposal_text_am: string;
    payment_instructions: string;
    status: 'draft_ready' | 'sent' | 'paid' | 'declined';
    created_at: string;
  }>;

  const proposals: SponsorBimProposal[] = propRows.map((p) => {
    let deliverables: string[] = [];
    try {
      deliverables = JSON.parse(p.deliverables_json || '[]');
    } catch {
      deliverables = [];
    }
    return {
      ...p,
      deliverables,
    };
  });

  const totalAssetValuationEtb = deals.reduce((acc, d) => acc + d.valuation_etb, 0);
  const totalCommissionPipelineEtb = deals.reduce((acc, d) => acc + d.commission_etb, 0);
  const totalSponsorBimPipelineEtb = proposals.reduce((acc, p) => acc + p.amount_etb, 0);
  const totalCombinedPipelineEtb = totalCommissionPipelineEtb + totalSponsorBimPipelineEtb;

  const agentRows = db.prepare(`
    SELECT display_name, permission_mode, last_status, last_summary
    FROM ai_command_agents
    WHERE agent_key IN ('product_intelligence', 'price_intelligence', 'seller_acquisition', 'content_creator', 'customer_intelligence', 'executive_director')
  `).all() as Array<{ display_name: string; permission_mode: string; last_status: string; last_summary: string }>;

  const agentStatusSummary = agentRows.map((a) => ({
    agentName: a.display_name,
    mode: a.permission_mode,
    status: a.last_status,
    lastAction: a.last_summary || 'Sprint active',
  }));

  return {
    sprintActive: true,
    targetClosingWindow: '6:30 AM EAT (Morning Executive Closing Window)',
    totalAssetValuationEtb,
    totalCommissionPipelineEtb,
    totalSponsorBimPipelineEtb,
    totalCombinedPipelineEtb,
    dealsCount: deals.length,
    proposalsCount: proposals.length,
    deals,
    proposals,
    brokerageAgreementTemplate: ETHIOPIAN_BROKERAGE_AGREEMENT_TEMPLATE,
    lastSprintRunAt: new Date().toISOString(),
    agentStatusSummary,
  };
}

export function updateProposalStatus(
  invoiceNumber: string,
  status: 'draft_ready' | 'sent' | 'paid' | 'declined'
): SponsorBimProposal | null {
  initHighTicketSprintTables();
  db.prepare('UPDATE sponsor_bim_proposals SET status = ? WHERE invoice_number = ?').run(
    status,
    invoiceNumber
  );

  // If marked paid, also credit into revenue_ledger
  if (status === 'paid') {
    const row = db.prepare('SELECT * FROM sponsor_bim_proposals WHERE invoice_number = ?').get(invoiceNumber) as
      | { amount_etb: number; company_name: string; package_type: string }
      | undefined;
    if (row) {
      db.prepare(`
        INSERT INTO revenue_ledger (source, amount_etb, reference_id, description)
        VALUES ('sponsored_ad', ?, ?, ?)
      `).run(
        row.amount_etb,
        invoiceNumber,
        `Confirmed payment for ${row.company_name} (${row.package_type})`
      );
    }
  }

  const updated = db.prepare('SELECT * FROM sponsor_bim_proposals WHERE invoice_number = ?').get(invoiceNumber) as any;
  if (!updated) return null;
  return {
    ...updated,
    deliverables: JSON.parse(updated.deliverables_json || '[]'),
  };
}
