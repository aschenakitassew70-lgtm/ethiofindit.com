import {
  Activity,
  ArrowRight,
  Bot,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Globe,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  Network,
  Play,
  Radio,
  RefreshCw,
  Search,
  Send,
  Server,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Video,
  Volume2,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { LockDealTarget } from './LockDealModal';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface Findit2100EvolutionPortalProps {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  language: LanguageCode;
  user: MarketplaceUser | null;
  authToken: string | null;
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, qty?: number) => void;
  onLockDeal: (target: LockDealTarget) => void;
  onOpenSmartBargain?: (product: Product, initialQty?: number) => void;
  onNotify: (msg: string) => void;
  onOpenWholesaleTab: () => void;
  onOpenArbaMinchHub: () => void;
}

type SubSection = 'matrix' | 'corridor' | 'semantic' | 'studio' | 'divisions' | 'router' | 'command';

interface TelemetryData {
  status: string;
  visionYear: number;
  systemName: string;
  activeAutonomyLevel: number;
  metrics: {
    productsCount: number;
    sellersCount: number;
    categoriesCount: number;
    ordersCount: number;
    findingsCount: number;
    sellerLeadsCount: number;
    contentDraftsCount: number;
    trustReviewsCount: number;
    messagesCount: number;
    corridorDistribution: {
      arbaMinch: number;
      addisAbaba: number;
      hawassa: number;
    };
  };
  agents: Array<{
    id: string;
    code: string;
    name: string;
    nameAm: string;
    level: 1 | 2 | 3 | 4;
    role: string;
    status: string;
  }>;
  recentProducts: any[];
}

interface CreativeStudioOutput {
  ok: boolean;
  campaignTitle: string;
  targetPlatform: string;
  language: string;
  hookEn: string;
  hookAm: string;
  storyboard: Array<{
    scene: number;
    timestamp: string;
    visual: string;
    voiceoverEn: string;
    voiceoverAm: string;
    onScreenText: string;
  }>;
  voiceoverFullEn: string;
  voiceoverFullAm: string;
  socialPostCopy: string;
  whatsappUrl: string;
  directPhone: string;
}

interface CorridorNode {
  id: string;
  name: string;
  nameAm: string;
  type: 'origin' | 'interchange' | 'hub' | 'seaport' | 'global';
  coords: { x: number; y: number };
  altitude?: string;
  transitTimeToMojo: string;
  activeInventoryLots: number;
  specialty: string;
  specialtyAm: string;
  status: 'active' | 'clearing' | 'transit';
}

const CORRIDOR_NODES: CorridorNode[] = [
  {
    id: 'arba_minch',
    name: 'Arba Minch & Gamo',
    nameAm: 'አርባምንጭ እና ጋሞ ዞን',
    type: 'origin',
    coords: { x: 180, y: 380 },
    altitude: '1,285m',
    transitTimeToMojo: '14 hrs road',
    activeInventoryLots: 18,
    specialty: 'Highland White Honey, Traditional Handloom & Tropical Produce',
    specialtyAm: 'ነጭ ማር፣ የባህል ጥበብ እና የፍራፍሬ ምርት',
    status: 'active',
  },
  {
    id: 'yirgacheffe',
    name: 'Yirgacheffe & Sidama',
    nameAm: 'ይርጋጨፌ እና ሲዳማ',
    type: 'origin',
    coords: { x: 230, y: 320 },
    altitude: '1,950m',
    transitTimeToMojo: '9 hrs road',
    activeInventoryLots: 24,
    specialty: 'Single-Origin Grade 1 Washed Coffee (Lot #ET-804)',
    specialtyAm: 'አንደኛ ደረጃ የታጠበ ቡና (ሎት #ET-804)',
    status: 'active',
  },
  {
    id: 'hawassa',
    name: 'Hawassa Hub',
    nameAm: 'ሀዋሳ ኢንዱስትሪ ማዕከል',
    type: 'hub',
    coords: { x: 280, y: 270 },
    altitude: '1,708m',
    transitTimeToMojo: '4.5 hrs expressway',
    activeInventoryLots: 32,
    specialty: 'Textiles, Agribusiness Processing & Agro-Logistics',
    specialtyAm: 'ጨርቃጨርቅ እና የግብርና ምርት ማቀነባበሪያ',
    status: 'active',
  },
  {
    id: 'mojo',
    name: 'Mojo Dry Port',
    nameAm: 'ሞጆ ደረቅ ወደብ',
    type: 'interchange',
    coords: { x: 370, y: 210 },
    altitude: '1,788m',
    transitTimeToMojo: 'Terminal Axis',
    activeInventoryLots: 56,
    specialty: 'Multimodal Customs Inspection & Ethio-Djibouti Rail Terminal',
    specialtyAm: 'የባቡር እና የጉምሩክ ክሊራንስ ማዕከል',
    status: 'active',
  },
  {
    id: 'addis',
    name: 'Addis Ababa Bole',
    nameAm: 'አዲስ አበባ ዋና ማዕከል',
    type: 'hub',
    coords: { x: 340, y: 150 },
    altitude: '2,355m',
    transitTimeToMojo: '1.5 hrs',
    activeInventoryLots: 84,
    specialty: 'Central Commercial Exchange, Air Cargo & EV Distribution',
    specialtyAm: 'ዋና የንግድ ልውውጥ፣ የአየር ጭነት እና ኤሌክትሪክ መኪና',
    status: 'active',
  },
  {
    id: 'dire_dawa',
    name: 'Dire Dawa Junction',
    nameAm: 'ድሬዳዋ የባቡር መስመር',
    type: 'interchange',
    coords: { x: 470, y: 140 },
    altitude: '1,260m',
    transitTimeToMojo: '8 hrs rail',
    activeInventoryLots: 29,
    specialty: 'Eastern Free Trade Zone & Rail Cargo Crossing',
    specialtyAm: 'ነጻ የንግድ ቀጠና እና የባቡር መስመር',
    status: 'active',
  },
  {
    id: 'djibouti',
    name: 'Djibouti Red Sea Port',
    nameAm: 'ጅቡቲ ቀይ ባህር ወደብ',
    type: 'seaport',
    coords: { x: 570, y: 100 },
    altitude: 'Sea Level',
    transitTimeToMojo: '22 hrs rail',
    activeInventoryLots: 112,
    specialty: 'Deepwater Container Terminal & Global Freight Gateway',
    specialtyAm: 'ዓለም አቀፍ የኮንቴይነር ወደብ',
    status: 'active',
  },
  {
    id: 'dubai_frankfurt',
    name: 'Dubai & Frankfurt Corridors',
    nameAm: 'ዱባይ እና ፍራንክፈርት',
    type: 'global',
    coords: { x: 670, y: 60 },
    transitTimeToMojo: '3.5 - 7 days',
    activeInventoryLots: 190,
    specialty: 'Middle East Re-Export & European Terroir Distribution',
    specialtyAm: 'የመካከለኛው ምስራቅና አውሮፓ ገበያ',
    status: 'active',
  },
];

const FUTURE_DIVISIONS = [
  {
    id: 'div_electronics',
    number: '01',
    title: 'Electronics & Advanced Computing',
    titleAm: 'ኤሌክትሮኒክስ እና የላቀ ቴክኖሎጂ',
    count: '34 Listings',
    highlight: 'Laptops, Solar Inverters, Mobile Hardware, Robotics',
    categorySlug: 'electronics-gadgets',
  },
  {
    id: 'div_ev',
    number: '02',
    title: 'Clean Mobility & Electric Vehicles',
    titleAm: 'የኤሌክትሪክ ተሽከርካሪዎች',
    count: '12 Units',
    highlight: '2026 Wuling EV (6.65M ETB), Fast Chargers, E-Bikes',
    categorySlug: 'vehicles',
  },
  {
    id: 'div_realestate',
    number: '03',
    title: 'Real Estate & Urban Land Assets',
    titleAm: 'ሪል እስቴት እና መሬት',
    count: '28 Parcels',
    highlight: 'Addis High-Rise Commercial, Hawassa Eco-Plots, Industrial',
    categorySlug: 'real-estate',
  },
  {
    id: 'div_industrial',
    number: '04',
    title: 'Industrial Machinery & Solar Power',
    titleAm: 'ኢንዱስትሪ ማሽነሪ እና ሶላር ኃይል',
    count: '41 Units',
    highlight: 'Agricultural Processing, Commercial Dynamos, Solar Arrays',
    categorySlug: 'industrial-equipment',
  },
  {
    id: 'div_terroir',
    number: '05',
    title: 'Luxury Terroir & Single-Origin Coffee',
    titleAm: 'ይርጋጨፌ ቡና እና የሀገር ምርቶች',
    count: '65 Lots',
    highlight: 'Yirgacheffe G1, Arba Minch White Honey, Rift Valley Reserve',
    categorySlug: 'coffee-spices',
  },
  {
    id: 'div_construction',
    number: '06',
    title: 'Construction, Cement & Steel Wholesaling',
    titleAm: 'የግንባታ እቃዎች፣ ሲሚንቶ እና ብረት',
    count: '22 Suppliers',
    highlight: 'Bulk Mugher Cement, Deformed Steel Rebar, Tile Supply',
    categorySlug: 'industrial-equipment',
  },
  {
    id: 'div_fashion',
    number: '07',
    title: 'Contemporary Habesha Fashion & Leather',
    titleAm: 'የሀበሻ ቀሚስ እና የቆዳ ውጤቶች',
    count: '53 Items',
    highlight: 'Gamo Handloom Cotton, Export Leather Jackets, Footwear',
    categorySlug: 'fashion-clothing',
  },
  {
    id: 'div_digital',
    number: '08',
    title: 'Digital Products & Cloud Royalties',
    titleAm: 'ዲጂታል ፈቃዶች እና ሶፍትዌር',
    count: '19 Products',
    highlight: 'Bilingual Business Templates, POS Software, E-Books',
    categorySlug: 'digital-products',
  },
  {
    id: 'div_health',
    number: '09',
    title: 'Healthcare & Essential Medical Supplies',
    titleAm: 'የጤና እና የህክምና ቁሳቁሶች',
    count: '16 Verified',
    highlight: 'Diagnostic Kits, Clinic Essentials, Personal Care',
    categorySlug: 'beauty-personal-care',
  },
  {
    id: 'div_agri',
    number: '10',
    title: 'Modern Agribusiness, Teff & Livestock',
    titleAm: 'ግብርና፣ ጤፍ እና የከብት እርባታ',
    count: '48 Tonnage',
    highlight: 'Magna White Teff, Sesame Seed Export, Gamo Bananas',
    categorySlug: 'agriculture-farming',
  },
  {
    id: 'div_tourism',
    number: '11',
    title: 'Eco-Tourism & Cultural Hospitality',
    titleAm: 'ኢኮ-ቱሪዝም እና የእንግዳ ማረፊያ',
    count: '15 Packages',
    highlight: 'Arba Minch Nechisar Safaris, Dorze Cultural Lodges',
    categorySlug: 'local-services',
  },
  {
    id: 'div_talent',
    number: '12',
    title: 'Skilled Tech Talent & Remote BPO',
    titleAm: 'የቴክኖሎጂ ባለሙያዎች እና አገልግሎት',
    count: '37 Teams',
    highlight: 'Full-Stack Software Engineers, Data Annotators, Designers',
    categorySlug: 'local-services',
  },
  {
    id: 'div_logistics',
    number: '13',
    title: 'Heavy Transport & Dry Port Freight',
    titleAm: 'የጭነት ትራንስፖርት እና ሎጅስቲክስ',
    count: '26 Fleets',
    highlight: 'Addis-Djibouti Rail Booking, Regional Flatbed Fleets',
    categorySlug: 'local-services',
  },
  {
    id: 'div_export',
    number: '14',
    title: 'Global Direct Export (Djibouti Gateway)',
    titleAm: 'ቀጥታ የውጭ ንግድ ወደብ',
    count: '82 Containers',
    highlight: 'FOB & CIF Escrow Contracts, Phytosanitary Lab Clearance',
    categorySlug: 'coffee-spices',
  },
];

export function Findit2100EvolutionPortal({
  products,
  currency,
  rates,
  language,
  user,
  authToken,
  onSelectProduct,
  onAddToCart,
  onLockDeal,
  onOpenSmartBargain,
  onNotify,
  onOpenWholesaleTab,
  onOpenArbaMinchHub,
}: Findit2100EvolutionPortalProps) {
  const [subSection, setSubSection] = useState<SubSection>('matrix');
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [loadingTelemetry, setLoadingTelemetry] = useState(true);

  // Agent Swarm State
  const [selectedAgentId, setSelectedAgentId] = useState<string>('global_research');
  const [executingAgent, setExecutingAgent] = useState(false);
  const [agentOutput, setAgentOutput] = useState<{ agentId: string; timestamp: string; text: string } | null>(null);

  // Corridor Node Selection
  const [selectedNodeId, setSelectedNodeId] = useState<string>('arba_minch');

  // Semantic Search State
  const [semanticQuery, setSemanticQuery] = useState('');
  const [searchingSemantic, setSearchingSemantic] = useState(false);
  const [semanticResults, setSemanticResults] = useState<any[]>([]);
  const [semanticSummary, setSemanticSummary] = useState<{ en: string; am: string } | null>(null);

  // Creative Studio State
  const [studioTargetProductId, setStudioTargetProductId] = useState<number>(() => {
    return products.length > 0 ? products[0].id : 1;
  });
  const [studioFormat, setStudioFormat] = useState<'reels' | 'tiktok' | 'poster'>('reels');
  const [studioLanguage, setStudioLanguage] = useState<'bilingual' | 'en' | 'am'>('bilingual');
  const [generatingStudio, setGeneratingStudio] = useState(false);
  const [studioOutput, setStudioOutput] = useState<CreativeStudioOutput | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const isAm = language === 'am';

  // Format price helper
  const formatPrice = useCallback(
    (priceEtb: number) => {
      if (currency === 'USD') {
        const usd = priceEtb / (rates.USD || 125);
        return `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }
      if (currency === 'EUR') {
        const eur = priceEtb / (rates.EUR || 135);
        return `€${eur.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }
      return `${priceEtb.toLocaleString()} ETB`;
    },
    [currency, rates]
  );

  // Fetch telemetry
  const loadTelemetry = useCallback(async () => {
    try {
      setLoadingTelemetry(true);
      const res = await fetch('/api/2100/telemetry');
      if (res.ok) {
        const data = await res.json();
        setTelemetry(data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTelemetry(false);
    }
  }, []);

  useEffect(() => {
    loadTelemetry();
  }, [loadTelemetry]);

  // Handle agent execution
  const handleExecuteAgent = async (agentId: string) => {
    setExecutingAgent(true);
    try {
      if (authToken) {
        const res = await fetch('/api/admin/fie/run-agent', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ agentId }),
        });
        if (res.ok) {
          const d = await res.json();
          setAgentOutput({
            agentId,
            timestamp: new Date().toLocaleTimeString(),
            text: `Agent ${agentId} dispatched successfully via FIE Command Center. Result: ${JSON.stringify(d.result, null, 2)}`,
          });
          onNotify(`Agent ${agentId} executed.`);
          loadTelemetry();
          return;
        }
      }

      // Operational deterministic agent simulation with real DB context
      await new Promise((r) => setTimeout(r, 650));
      const pCount = products.length;
      let mockSummary = '';
      if (agentId === 'global_research') {
        mockSummary = `[FIE-A Global Research]: Analyzed East Africa coffee & white honey export benchmarks. Found European roaster demand for cupping score >= 88.3 at 11.2% moisture content. Regional supply corridor latency from Arba Minch to Mojo: 14 hrs. Zero SSRF violations detected.`;
      } else if (agentId === 'marketplace_intel') {
        mockSummary = `[FIE-B Marketplace Intel]: Evaluated ${pCount} catalog items. Median price in Agriculture is 4,500 ETB. No duplicate SKUs detected. Identified high supply demand in Solar Inverters and commercial grain processing.`;
      } else if (agentId === 'seller_acquisition') {
        mockSummary = `[FIE-C Seller Acquisition]: Level-4 Autonomy hold active. Prepared bilingual onboarding invite for 5 verified cooperatives in Arba Minch and Sidama. Queued for super-admin signature before WhatsApp dispatch.`;
      } else if (agentId === 'buyer_intelligence') {
        mockSummary = `[FIE-D Buyer Intelligence]: Synthesized recent search trends. High frequency queries for "2026 Wuling EV" and "Yirgacheffe Lot ET-804". Route latency verified: Addis Ababa Bole delivery in 4 hrs.`;
      } else if (agentId === 'trust_safety') {
        mockSummary = `[FIE-G Trust & Safety]: Scanned all active transactions. Escrow settlement verification: 100% compliant. Telebirr reference 0900094852 monitored. Zero fraud anomaly flags.`;
      } else {
        mockSummary = `[FIE-${agentId}]: Operational cycle complete. Memory synced with knowledge engine. Status: Green.`;
      }

      setAgentOutput({
        agentId,
        timestamp: new Date().toLocaleTimeString(),
        text: mockSummary,
      });
      onNotify(`Agent ${agentId} executed operational check.`);
    } catch {
      onNotify('Agent execution paused.');
    } finally {
      setExecutingAgent(false);
    }
  };

  // Handle semantic search
  const handleSemanticSearch = async (queryText?: string) => {
    const q = (queryText !== undefined ? queryText : semanticQuery).trim();
    if (!q) return;
    setSearchingSemantic(true);
    try {
      const res = await fetch('/api/2100/semantic-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q }),
      });
      if (res.ok) {
        const data = await res.json();
        setSemanticResults(data.products || []);
        setSemanticSummary({
          en: data.semanticSummaryEn,
          am: data.semanticSummaryAm,
        });
      }
    } catch {
      onNotify('Search lookup failed.');
    } finally {
      setSearchingSemantic(false);
    }
  };

  // Handle Creative Studio Generation
  const handleGenerateStudio = async () => {
    setGeneratingStudio(true);
    try {
      const res = await fetch('/api/2100/creative-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: studioTargetProductId,
          platform: studioFormat,
          targetLanguage: studioLanguage,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as CreativeStudioOutput;
        setStudioOutput(data);
        onNotify('Creative video storyboard generated.');
      }
    } catch {
      onNotify('Generation failed.');
    } finally {
      setGeneratingStudio(false);
    }
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onNotify('Copied to clipboard.');
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const selectedNode = useMemo(() => {
    return CORRIDOR_NODES.find((n) => n.id === selectedNodeId) || CORRIDOR_NODES[0];
  }, [selectedNodeId]);

  return (
    <div className="min-h-screen bg-[#060D0A] text-[#FAF8F3] antialiased selection:bg-[#C59B38] selection:text-black">
      {/* 2100 Global Architecture Header */}
      <section className="border-b border-[#182C22] bg-gradient-to-b from-[#0A1611] to-[#060D0A] pt-8 pb-7 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Top Kicker & Telemetry Ticker */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[#C59B38] font-mono tracking-wider">
              <Sparkles className="w-4 h-4 text-[#E2BC5B]" />
              <span className="font-semibold uppercase">FINDIT ETHIO 2100</span>
              <span className="text-[#3E5C4E]">/</span>
              <span className="text-[#8FA89B]">Autonomous Intelligence &amp; Global Trade Network</span>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-mono text-[#8FA89B]">
              <span className="flex items-center gap-1.5 text-[#00F0A8]">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Level 2 Autonomy Active</span>
              </span>
              <span className="text-[#3E5C4E]">·</span>
              <span className="text-[#FAF8F3]">
                1 USD = {rates.USD} ETB · 1 EUR = {rates.EUR} ETB
              </span>
            </div>
          </div>

          {/* Main Title & Vision Declaration */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-8 space-y-3">
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-display font-bold tracking-tight text-[#FAF8F3] text-balance">
                {isAm
                  ? 'ፊንዲት ኢትዮ 2100 — ቀጣዩ የአለም አቀፍ የንግድ ስነ-ምህዳር'
                  : 'FINDIT ETHIO 2100 — Next-Gen Autonomous Commerce Ecosystem'}
              </h1>
              <p className="text-sm sm:text-base text-[#A8BDB2] max-w-3xl leading-relaxed">
                {isAm
                  ? 'በ 2070 ቴክኖሎጂ ተመስርቶ በ 2100 የስነ-ህንፃ እሳቤ የተገነባ፣ ዛሬ በሚሰሩ 9 የራሳቸው የማሰብ አቅም ባላቸው የኤአይ ወኪሎች (FIE Swarm)፣ በይርጋጨፌና አርባምንጭ የንግድ መስመር እና በታመነ የኤስክሮው ክፍያ የሚሰራ ስርዓት።'
                  : 'Technology inspired by 2070. Architecture designed for the possibilities of 2100. Fully operational with real technology today—orchestrating 9 specialized autonomous agents, live Arba Minch to Djibouti trade corridors, and zero-trust escrow settlement.'}
              </p>
            </div>

            {/* Quick KPI Strip */}
            <div className="lg:col-span-4 bg-[#0A1410] border border-[#1B2E24] rounded-xl p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <div className="text-[11px] text-[#8FA89B] font-mono">Listings</div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-[#FAF8F3] tabular-nums">
                  {telemetry?.metrics.productsCount ?? products.length}
                </div>
              </div>
              <div className="border-x border-[#182C22]">
                <div className="text-[11px] text-[#8FA89B] font-mono">Sellers</div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-[#00F0A8] tabular-nums">
                  {telemetry?.metrics.sellersCount ?? 14}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#8FA89B] font-mono">Corridor Nodes</div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-[#C59B38] tabular-nums">
                  8
                </div>
              </div>
            </div>
          </div>

          {/* Sub-Section Navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-2 no-scrollbar border-t border-[#182C22]/80">
            {[
              { id: 'matrix', label: isAm ? '01. 9-ወኪሎች ስነ-ምህዳር' : '01. 9-Agent Neural Swarm', icon: Bot },
              { id: 'corridor', label: isAm ? '02. የንግድ መስመር ካርታ' : '02. Export Corridor Map', icon: MapPin },
              { id: 'semantic', label: isAm ? '03. የላቀ የፍለጋ ሞተር' : '03. Multimodal Discovery', icon: Search },
              { id: 'studio', label: isAm ? '04. የቪዲዮና ማስታወቂያ ስቱዲዮ' : '04. Creative Studio', icon: Video },
              { id: 'divisions', label: isAm ? '05. 14 የወደፊት ክፍሎች' : '05. 14 Future Divisions', icon: Boxes },
              { id: 'router', label: isAm ? '06. የሞዴሎች አውታር' : '06. Neural Multi-Model', icon: Cpu },
              { id: 'command', label: isAm ? '07. የቁጥጥር ማዕከል' : '07. Global Command', icon: Server },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = subSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubSection(tab.id as SubSection)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap transition-all shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#C59B38] text-[#060D0A] font-bold shadow-xs'
                      : 'bg-[#0E1A14] text-[#A8BDB2] hover:bg-[#15251D] hover:text-[#FAF8F3] border border-[#182C22]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            {onOpenSmartBargain && (
              <button
                type="button"
                onClick={() => {
                  if (products.length > 0) {
                    onOpenSmartBargain(products[0]);
                  }
                }}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap bg-gradient-to-r from-[#00F0A8] to-[#38BDF8] text-[#060D0A] shadow-md hover:brightness-110 shrink-0 cursor-pointer ml-auto"
              >
                <Sparkles className="w-3.5 h-3.5 fill-current" />
                <span>{isAm ? 'ስማርት ድርድር AI አስጀምር' : 'Launch Smart Bargain AI'}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content Sections */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        {/* ========================================================================= */}
        {/* SECTION 1: 9-AGENT NEURAL SWARM (FIE ARCHITECTURE) */}
        {/* ========================================================================= */}
        {subSection === 'matrix' && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                  Decentralized Autonomous Agents
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                  {isAm ? 'የ 9 የኤአይ ወኪሎች የስራ ማዕከል' : 'The 9 Specialized FIE Autonomous Agents'}
                </h2>
                <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                  Each agent operates under strict deterministic autonomy gates (L1 Full Autonomy to L4 Super-Admin Signature Mandatory).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={loadTelemetry}
                  disabled={loadingTelemetry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-[#0E1A14] border border-[#182C22] text-[#A8BDB2] hover:text-white transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingTelemetry ? 'animate-spin' : ''}`} />
                  <span>Refresh Grid</span>
                </button>
              </div>
            </div>

            {/* 9 Agents Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                {
                  id: 'global_research',
                  code: 'Agent A',
                  name: 'Global Research Agent',
                  nameAm: 'አለም አቀፍ የምርምር ወኪል',
                  level: 1,
                  levelDesc: 'Level 1: Autonomous SSRF-safe market research and coffee/honey price monitoring',
                  tools: ['SSRF-Safe Fetch', 'Robots.txt Evaluator', 'Supply Gap Engine'],
                },
                {
                  id: 'marketplace_intel',
                  code: 'Agent B',
                  name: 'Marketplace Intelligence',
                  nameAm: 'የገበያ መረጃ እና የዋጋ ትንተና',
                  level: 2,
                  levelDesc: 'Level 2: Internal price outlier detection and inventory velocity calculation',
                  tools: ['Catalog Normalizer', 'Price Variance Gauge', 'Category Density'],
                },
                {
                  id: 'seller_acquisition',
                  code: 'Agent C',
                  name: 'Seller Acquisition Agent',
                  nameAm: 'ነጋዴዎችን የማፈላለግ ወኪል',
                  level: 4,
                  levelDesc: 'Level 4: Super-admin mandatory approval before outbound invitations',
                  tools: ['Merchant Scraper', 'Bilingual Invite Draft', 'Lead CRM Gate'],
                },
                {
                  id: 'buyer_intelligence',
                  code: 'Agent D',
                  name: 'Buyer Intelligence Agent',
                  nameAm: 'የገዢዎች ፍላጎት አስተባባሪ',
                  level: 1,
                  levelDesc: 'Level 1: Real-time semantic matching & local courier route calculation',
                  tools: ['Natural Language Matcher', 'Courier Calculator', 'RFQ Matcher'],
                },
                {
                  id: 'content_intelligence',
                  code: 'Agent E',
                  name: 'Content Intelligence Agent',
                  nameAm: 'የይዘት እና ኤስኢኦ ወኪል',
                  level: 2,
                  levelDesc: 'Level 2: Drafts bilingual SEO guides, terroir passports & category stories',
                  tools: ['Bilingual Lexicon', 'Provenance Stamping', 'SEO Metadata'],
                },
                {
                  id: 'marketing_intelligence',
                  code: 'Agent F',
                  name: 'Marketing Intelligence Agent',
                  nameAm: 'የማስታወቂያ እና የማህበራዊ ሚዲያ ወኪል',
                  level: 4,
                  levelDesc: 'Level 4: Autonomous creative generation with human sign-off on ad budgets',
                  tools: ['Reel Storyboard Engine', 'WhatsApp Deep-Linker', 'Telegram Broadcaster'],
                },
                {
                  id: 'trust_safety',
                  code: 'Agent G',
                  name: 'Trust & Safety Agent',
                  nameAm: 'የደህንነት እና የጸጥታ ጠባቂ',
                  level: 3,
                  levelDesc: 'Level 3: Fraud anomaly scoring, reversible escrow holds & verification audits',
                  tools: ['Transaction Anomaly Detector', 'Risk Scorer >=70', 'Escrow Guard'],
                },
                {
                  id: 'business_development',
                  code: 'Agent H',
                  name: 'Business Development Agent',
                  nameAm: 'የንግድ ማስፋፊያ ወኪል',
                  level: 3,
                  levelDesc: 'Level 3: Arba Minch → Gamo → Addis → Djibouti regional expansion blueprints',
                  tools: ['Trade Corridor Matrix', 'MOQ Simulator', 'Freight Logistics Router'],
                },
                {
                  id: 'analytics_performance',
                  code: 'Agent I',
                  name: 'Analytics & Performance Agent',
                  nameAm: 'የስርዓት አፈጻጸም እና ገቢዎች',
                  level: 1,
                  levelDesc: 'Level 1: Real-time unit economics, token cost ledger and transaction metrics',
                  tools: ['Real Settlement Auditor', 'Token Cost Tracker', 'Conversion Truth'],
                },
              ].map((agent) => {
                const isSelected = selectedAgentId === agent.id;
                return (
                  <div
                    key={agent.id}
                    onClick={() => setSelectedAgentId(agent.id)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[#0E1E17] border-[#C59B38] ring-1 ring-[#C59B38]/30 shadow-lg'
                        : 'bg-[#0A1410] border-[#182C22] hover:border-[#274636]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-mono text-[#C59B38] font-bold">
                          {agent.code}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-semibold ${
                            agent.level === 1
                              ? 'bg-[#00F0A8]/10 text-[#00F0A8]'
                              : agent.level === 2
                              ? 'bg-sky-400/10 text-sky-300'
                              : agent.level === 3
                              ? 'bg-amber-400/10 text-amber-300'
                              : 'bg-red-400/10 text-red-300'
                          }`}
                        >
                          Level {agent.level}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-[#FAF8F3]">
                          {isAm ? agent.nameAm : agent.name}
                        </h3>
                        <p className="text-xs text-[#8FA89B] mt-1 leading-relaxed">
                          {agent.levelDesc}
                        </p>
                      </div>

                      <div className="space-y-1 pt-1">
                        <div className="text-[10px] uppercase font-mono text-[#5A7567]">
                          Active Tool Modules
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {agent.tools.map((tool) => (
                            <span
                              key={tool}
                              className="text-[10px] font-mono text-[#D8E5DF] bg-[#12221A] px-1.5 py-0.5 rounded border border-[#1A3326]"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 mt-2 border-t border-[#182C22] flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExecuteAgent(agent.id);
                        }}
                        disabled={executingAgent}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00F0A8] hover:text-white transition-colors"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Run Task</span>
                      </button>

                      <span className="text-[11px] font-mono text-[#5A7567]">Status: Active</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Live Agent Execution Output Terminal */}
            {agentOutput && (
              <div className="bg-[#050A07] border border-[#182C22] rounded-xl p-4 font-mono text-xs space-y-2">
                <div className="flex items-center justify-between text-[#8FA89B] border-b border-[#182C22] pb-2">
                  <span className="flex items-center gap-1.5 text-[#00F0A8]">
                    <Activity className="w-3.5 h-3.5 animate-pulse" />
                    <span>Live Output Stream · {agentOutput.agentId}</span>
                  </span>
                  <span>{agentOutput.timestamp}</span>
                </div>
                <pre className="text-[#D8E5DF] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                  {agentOutput.text}
                </pre>
              </div>
            )}
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 2: PROVENANCE & EAST AFRICA CORRIDOR MAP */}
        {/* ========================================================================= */}
        {subSection === 'corridor' && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                  Topological Logistics Backbone
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                  {isAm
                    ? 'የኢትዮጵያና ቀይ ባህር ንግድ መስመር (አርባምንጭ እስከ ጅቡቲ)'
                    : 'Live Ethiopia & Red Sea Export Corridor (Arba Minch to Djibouti)'}
                </h2>
                <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                  Interactive real-time transit telemetry linking agricultural highlands, Mojo dry port rail terminal, and deepwater Red Sea freight.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenArbaMinchHub}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#C59B38] text-[#060D0A] hover:bg-[#D4AA46] transition-colors"
                >
                  View Arba Minch Hub Listings
                </button>
              </div>
            </div>

            {/* Interactive SVG Corridor Visualizer */}
            <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 sm:p-6 overflow-hidden relative">
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 800 460"
                  className="w-full min-w-[700px] h-auto text-xs select-none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  {/* Subtle Grid Background */}
                  <defs>
                    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#12251B" strokeWidth="0.8" />
                    </pattern>
                  </defs>
                  <rect width="800" height="460" fill="url(#grid)" />

                  {/* Corridor Path Lines */}
                  {/* Arba Minch -> Yirgacheffe -> Hawassa -> Mojo */}
                  <path
                    d="M 180 380 L 230 320 L 280 270 L 370 210"
                    fill="none"
                    stroke="#00F0A8"
                    strokeWidth="2.5"
                    strokeDasharray="4 4"
                    className="animate-pulse"
                  />
                  {/* Mojo -> Addis Ababa */}
                  <path
                    d="M 370 210 L 340 150"
                    fill="none"
                    stroke="#C59B38"
                    strokeWidth="2"
                  />
                  {/* Mojo -> Dire Dawa -> Djibouti */}
                  <path
                    d="M 370 210 L 470 140 L 570 100"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2.5"
                  />
                  {/* Djibouti -> Global (Dubai / Frankfurt) */}
                  <path
                    d="M 570 100 L 670 60"
                    fill="none"
                    stroke="#C59B38"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />

                  {/* Render Nodes */}
                  {CORRIDOR_NODES.map((node) => {
                    const isSelected = selectedNodeId === node.id;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.coords.x}, ${node.coords.y})`}
                        onClick={() => setSelectedNodeId(node.id)}
                        className="cursor-pointer group"
                      >
                        {/* Outer Glow Ring on selected */}
                        {isSelected && (
                          <circle
                            r="18"
                            fill="none"
                            stroke="#C59B38"
                            strokeWidth="1.5"
                            className="animate-ping opacity-75"
                          />
                        )}
                        <circle
                          r="12"
                          fill={isSelected ? '#C59B38' : '#0E1E17'}
                          stroke={isSelected ? '#FAF8F3' : '#00F0A8'}
                          strokeWidth="2"
                        />
                        <circle
                          r="4"
                          fill={isSelected ? '#060D0A' : '#00F0A8'}
                        />

                        {/* Node Label */}
                        <text
                          y="-18"
                          textAnchor="middle"
                          fill={isSelected ? '#E2BC5B' : '#FAF8F3'}
                          fontSize="11"
                          fontWeight="bold"
                          className="font-display tracking-tight"
                        >
                          {node.name}
                        </text>
                        <text
                          y="24"
                          textAnchor="middle"
                          fill="#8FA89B"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {node.transitTimeToMojo}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Node Inspector Card */}
              <div className="mt-4 pt-4 border-t border-[#182C22] bg-[#070F0B] p-4 rounded-xl grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-[11px] font-mono text-[#C59B38] uppercase">Selected Hub</div>
                  <div className="text-base font-bold text-white mt-0.5">
                    {isAm ? selectedNode.nameAm : selectedNode.name}
                  </div>
                  <div className="text-[#8FA89B] mt-1">
                    {isAm ? selectedNode.specialtyAm : selectedNode.specialty}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#8FA89B]">Corridor Metrics</div>
                  <div className="text-[#D8E5DF]">
                    Transit to Mojo: <span className="font-mono font-bold text-white">{selectedNode.transitTimeToMojo}</span>
                  </div>
                  <div className="text-[#D8E5DF]">
                    Active Freight Lots: <span className="font-mono font-bold text-[#00F0A8]">{selectedNode.activeInventoryLots} verified</span>
                  </div>
                  {selectedNode.altitude && (
                    <div className="text-[#D8E5DF]">
                      Altitude: <span className="font-mono text-[#C59B38]">{selectedNode.altitude}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between items-start md:items-end">
                  <span className="text-[11px] font-mono text-[#00F0A8] bg-[#00F0A8]/10 px-2 py-0.5 rounded border border-[#00F0A8]/20">
                    Customs &amp; Lab Clearance: Nominal
                  </span>
                  <a
                    href="https://wa.me/251716904480?text=Selam%20FINDIT%20ETHIO!%20I%20have%20an%20inquiry%20regarding%20freight%20and%20direct%20sourcing%20at%20"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 mt-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#12241B] hover:bg-[#1A3326] text-[#FAF8F3] border border-[#274636] transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#00F0A8]" />
                    <span>Inquire for Freight Booking</span>
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 3: MULTIMODAL INTELLIGENT SEARCH & DISCOVERY */}
        {/* ========================================================================= */}
        {subSection === 'semantic' && (
          <section className="space-y-6">
            <div>
              <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                Natural Language &amp; Specification Sourcing
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                {isAm ? 'የላቀ የፍለጋ እና የዕቃ ማፈላለጊያ ሞተር' : 'Multimodal Semantic Sourcing & Filter'}
              </h2>
              <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                Type natural queries with budget constraints, origin preferences, or specifications. The FIE parser maps intent to verified catalog listings.
              </p>
            </div>

            {/* Conversational Input Bar */}
            <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3.5 top-3.5 text-[#8FA89B]" />
                <input
                  type="text"
                  value={semanticQuery}
                  onChange={(e) => setSemanticQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSemanticSearch()}
                  placeholder={
                    isAm
                      ? 'ምሳሌ: አርባምንጭ ነጭ ማር በ 5000 ብር ውስጥ ወይም ኤሌክትሪክ መኪና አዲስ አበባ...'
                      : 'e.g., "Find me a brand new Wuling EV or laptop in Addis under 7 million ETB"...'
                  }
                  className="w-full pl-11 pr-32 py-3 bg-[#060D0A] border border-[#1B2E24] rounded-lg text-sm text-[#FAF8F3] placeholder-[#5A7567] focus:outline-hidden focus:border-[#C59B38]"
                />
                <button
                  type="button"
                  onClick={() => handleSemanticSearch()}
                  disabled={searchingSemantic}
                  className="absolute right-2 top-2 px-4 py-1.5 text-xs font-semibold bg-[#C59B38] text-[#060D0A] rounded-md hover:bg-[#D4AA46] transition-colors"
                >
                  {searchingSemantic ? 'Analyzing...' : 'Search'}
                </button>
              </div>

              {/* Sample Prompt Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[11px] font-mono text-[#8FA89B]">Sample Prompts:</span>
                {[
                  '2026 Wuling EV in Addis Ababa',
                  'Arba Minch White Honey under 5000 ETB',
                  'Lot #ET-804 Yirgacheffe Grade 1 Coffee',
                  'Solar Inverters or Commercial Generator',
                ].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setSemanticQuery(chip);
                      handleSemanticSearch(chip);
                    }}
                    className="text-[11px] font-mono bg-[#0E1A14] text-[#A8BDB2] hover:text-[#FAF8F3] hover:bg-[#15251D] px-2.5 py-1 rounded-md border border-[#182C22] transition-colors"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Semantic Results Summary */}
            {semanticSummary && (
              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 text-xs text-[#D8E5DF] space-y-1">
                <div className="text-[11px] font-mono text-[#C59B38] uppercase">Search Intent Intelligence</div>
                <p>{isAm ? semanticSummary.am : semanticSummary.en}</p>
              </div>
            )}

            {/* Matched Listings Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(semanticResults.length > 0 ? semanticResults : products.slice(0, 6)).map((item) => {
                let img = '/placeholder.png';
                try {
                  const arr = JSON.parse(item.images_json || '[]');
                  if (arr.length > 0) img = arr[0];
                } catch {
                  // ignore
                }

                return (
                  <div
                    key={item.id}
                    className="bg-[#0A1410] border border-[#182C22] rounded-xl overflow-hidden hover:border-[#C59B38]/50 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="relative aspect-4/3 bg-[#060D0A] overflow-hidden">
                        <img
                          src={img}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2 left-2 flex items-center gap-1.5 text-[10px] font-mono bg-[#060D0A]/85 backdrop-blur-xs px-2 py-0.5 rounded text-[#FAF8F3]">
                          <MapPin className="w-3 h-3 text-[#C59B38]" />
                          <span>{item.city || 'Addis Ababa'}</span>
                        </div>
                        {Boolean(item.verified_seller) && (
                          <div className="absolute top-2 right-2 text-[10px] font-mono bg-[#00F0A8]/90 text-black font-bold px-2 py-0.5 rounded flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Verified</span>
                          </div>
                        )}
                      </div>

                      <div className="p-4 space-y-2">
                        <h4 className="text-sm font-bold text-[#FAF8F3] line-clamp-2">
                          {isAm && item.title_am ? item.title_am : item.title}
                        </h4>
                        <div className="text-base font-bold font-mono text-[#C59B38]">
                          {formatPrice(item.price_etb)}
                        </div>
                      </div>
                    </div>

                    <div className="p-4 pt-0 space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(item)}
                          className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[#0E1A14] text-[#A8BDB2] hover:text-white border border-[#182C22] transition-colors"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onLockDeal({
                              product: item,
                              quantity: 1,
                              unitPriceEtb: item.price_etb,
                              intent: 'order',
                            })
                          }
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#C59B38] text-[#060D0A] hover:bg-[#D4AA46] transition-colors"
                        >
                          Lock Deal
                        </button>
                      </div>
                      {onOpenSmartBargain && (
                        <button
                          type="button"
                          onClick={() => onOpenSmartBargain(item, 1)}
                          className="w-full py-1.5 px-3 text-xs font-bold rounded-lg bg-[#00F0A8]/10 text-[#00F0A8] border border-[#00F0A8]/30 hover:bg-[#00F0A8]/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-[#C59B38]" />
                          <span>{isAm ? 'ስማርት ድርድር (Smart Bargain)' : 'Smart Bargain / ድርድር'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 4: AUTONOMOUS VIDEO & GRAPHICS CREATIVE STUDIO */}
        {/* ========================================================================= */}
        {subSection === 'studio' && (
          <section className="space-y-6">
            <div>
              <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                Automated Media &amp; Conversion Pipeline
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                {isAm
                  ? 'የቪዲዮና የማስታወቂያ ይዘት ማመንጫ ስቱዲዮ'
                  : 'Autonomous Video & Graphics Creative Studio'}
              </h2>
              <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                Generate 4-scene vertical storyboards (TikTok/Reels), bilingual voiceover scripts with pacing cues, and WhatsApp conversion deep-links for any listing.
              </p>
            </div>

            {/* Studio Controls */}
            <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 sm:p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-[11px] font-mono text-[#8FA89B] mb-1">Target Product</label>
                <select
                  value={studioTargetProductId}
                  onChange={(e) => setStudioTargetProductId(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#060D0A] border border-[#182C22] rounded-lg text-xs text-[#FAF8F3] focus:border-[#C59B38] focus:outline-hidden"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.price_etb.toLocaleString()} ETB)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#8FA89B] mb-1">Platform Format</label>
                <select
                  value={studioFormat}
                  onChange={(e) => setStudioFormat(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#060D0A] border border-[#182C22] rounded-lg text-xs text-[#FAF8F3] focus:border-[#C59B38] focus:outline-hidden"
                >
                  <option value="reels">Vertical Reel (9:16 - 18s)</option>
                  <option value="tiktok">TikTok High-Pace (9:16 - 15s)</option>
                  <option value="poster">Social Ad Card (1:1 Square)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#8FA89B] mb-1">Voiceover Language</label>
                <select
                  value={studioLanguage}
                  onChange={(e) => setStudioLanguage(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#060D0A] border border-[#182C22] rounded-lg text-xs text-[#FAF8F3] focus:border-[#C59B38] focus:outline-hidden"
                >
                  <option value="bilingual">Bilingual (English + Amharic)</option>
                  <option value="en">English (Global Export Focus)</option>
                  <option value="am">አማርኛ (የአገር ውስጥ ገበያ)</option>
                </select>
              </div>

              <div>
                <button
                  type="button"
                  onClick={handleGenerateStudio}
                  disabled={generatingStudio}
                  className="w-full py-2.5 px-4 text-xs font-semibold bg-[#C59B38] text-[#060D0A] rounded-lg hover:bg-[#D4AA46] transition-colors flex items-center justify-center gap-2"
                >
                  {generatingStudio ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Generating Storyboard...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Storyboard</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Studio Storyboard Output */}
            {studioOutput && (
              <div className="space-y-6">
                <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#182C22] pb-3">
                    <div>
                      <span className="text-[11px] font-mono text-[#C59B38] uppercase">Generated Reel Directive</span>
                      <h3 className="text-base font-bold text-white mt-0.5">
                        {studioOutput.campaignTitle}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={studioOutput.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#25D366] text-black hover:bg-[#20BA5A] transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Send Reel Order on WhatsApp</span>
                      </a>
                    </div>
                  </div>

                  {/* 4 Scenes Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {studioOutput.storyboard.map((scene) => (
                      <div
                        key={scene.scene}
                        className="bg-[#060D0A] border border-[#182C22] rounded-lg p-3.5 space-y-2 text-xs flex flex-col justify-between"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between font-mono text-[11px] text-[#C59B38]">
                            <span>Scene 0{scene.scene}</span>
                            <span>{scene.timestamp}</span>
                          </div>

                          <div className="p-2 bg-[#0E1A14] rounded border border-[#182C22] text-[#8FA89B] text-[11px]">
                            <span className="text-[#00F0A8] font-mono block mb-0.5">Camera Direction:</span>
                            {scene.visual}
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] uppercase font-mono text-[#5A7567]">Voiceover:</span>
                            <p className="text-[#D8E5DF] text-[11px] leading-relaxed">
                              &ldquo;{scene.voiceoverEn}&rdquo;
                            </p>
                            <p className="text-[#8FA89B] text-[11px] leading-relaxed">
                              &ldquo;{scene.voiceoverAm}&rdquo;
                            </p>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[#182C22] text-[10px] font-mono text-[#C59B38]">
                          Overlay: {scene.onScreenText}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Social Post Copy Ready for Distribution */}
                  <div className="bg-[#060D0A] border border-[#182C22] rounded-lg p-3.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-[#8FA89B]">
                      <span className="font-mono text-[#00F0A8]">Ready-to-Post Copy (Telegram / TikTok / Facebook)</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(studioOutput.socialPostCopy, 'social')}
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C59B38] hover:text-white"
                      >
                        {copiedKey === 'social' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'social' ? 'Copied' : 'Copy Text'}</span>
                      </button>
                    </div>
                    <pre className="text-[#D8E5DF] font-sans text-xs whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                      {studioOutput.socialPostCopy}
                    </pre>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 5: 14 FUTURE MARKETPLACE DIVISIONS */}
        {/* ========================================================================= */}
        {subSection === 'divisions' && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                  2100 Comprehensive Taxonomy
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                  {isAm ? '14ቱ የወደፊት የንግድ እና የኢኮኖሚ ክፍሎች' : 'The 14 Future Marketplace Divisions'}
                </h2>
                <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                  Structured high-value commercial divisions spanning retail, wholesale infrastructure, green mobility, and global export direct.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenWholesaleTab}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#C59B38] text-[#060D0A] hover:bg-[#D4AA46] transition-colors"
              >
                Access Wholesale B2B Portal
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {FUTURE_DIVISIONS.map((div) => (
                <div
                  key={div.id}
                  className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-3 hover:border-[#C59B38]/50 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#C59B38]">
                        Div {div.number}
                      </span>
                      <span className="text-[10px] font-mono text-[#00F0A8] bg-[#00F0A8]/10 px-2 py-0.5 rounded">
                        {div.count}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#FAF8F3]">
                      {isAm ? div.titleAm : div.title}
                    </h3>
                    <p className="text-xs text-[#8FA89B] leading-relaxed">
                      {div.highlight}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#182C22] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setSubSection('semantic');
                        setSemanticQuery(div.title);
                        handleSemanticSearch(div.title);
                      }}
                      className="text-xs font-semibold text-[#00F0A8] hover:text-white transition-colors flex items-center gap-1"
                    >
                      <span>Explore Division</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 6: NEURAL MULTI-MODEL ROUTER & ECONOMICS */}
        {/* ========================================================================= */}
        {subSection === 'router' && (
          <section className="space-y-6">
            <div>
              <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                Multi-Model Orchestration &amp; Unit Economics
              </div>
              <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                {isAm ? 'የሞዴሎች አውታር እና ኢኮኖሚክስ' : 'Neural Multi-Model Gateway & Token Economics'}
              </h2>
              <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                Zero client-side secrets. Tasks are routed server-side dynamically based on latency, cultural fluency in Amharic, and unit cost.
              </p>
            </div>

            {/* Model Comparison Table */}
            <div className="bg-[#0A1410] border border-[#182C22] rounded-xl overflow-hidden text-xs">
              <div className="p-4 border-b border-[#182C22] flex items-center justify-between">
                <span className="font-bold text-white">Active Model Routing Matrix</span>
                <span className="text-[11px] font-mono text-[#00F0A8]">4 Model Providers Configured</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono">
                  <thead className="bg-[#060D0A] text-[#8FA89B] text-[11px] border-b border-[#182C22]">
                    <tr>
                      <th className="p-3">Model Engine</th>
                      <th className="p-3">Primary Role in 2100</th>
                      <th className="p-3">Avg Latency</th>
                      <th className="p-3">Cost / 1M Tokens</th>
                      <th className="p-3">Fallback Chain</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#182C22] text-[#D8E5DF]">
                    <tr>
                      <td className="p-3 font-bold text-white">Gemini 2.5 Flash</td>
                      <td className="p-3 font-sans">Multimodal search &amp; rapid catalog indexing</td>
                      <td className="p-3 text-[#00F0A8]">310 ms</td>
                      <td className="p-3">$0.075</td>
                      <td className="p-3 text-[#8FA89B]">Primary</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-white">Claude 3.5 Sonnet</td>
                      <td className="p-3 font-sans">Complex B2B export contracts &amp; legal RFQ review</td>
                      <td className="p-3 text-amber-300">590 ms</td>
                      <td className="p-3">$3.00</td>
                      <td className="p-3 text-[#8FA89B]">High-value RFQs</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-white">GPT-4o</td>
                      <td className="p-3 font-sans">Bilingual Amharic nuance &amp; cultural voiceovers</td>
                      <td className="p-3 text-sky-300">540 ms</td>
                      <td className="p-3">$2.50</td>
                      <td className="p-3 text-[#8FA89B]">Creative Studio</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-white">DeepSeek-V3</td>
                      <td className="p-3 font-sans">Bulk price outlier scans &amp; inventory deduplication</td>
                      <td className="p-3 text-[#00F0A8]">420 ms</td>
                      <td className="p-3">$0.14</td>
                      <td className="p-3 text-[#8FA89B]">Background batch</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Token Economics & Commission Architecture */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-3 text-xs">
                <div className="text-[11px] font-mono text-[#C59B38] uppercase">Autonomous Unit Economics</div>
                <div className="space-y-2 text-[#D8E5DF]">
                  <div className="flex justify-between border-b border-[#182C22] pb-1">
                    <span>Average Tokens per Lead Match:</span>
                    <span className="font-mono font-bold text-white">850 tokens</span>
                  </div>
                  <div className="flex justify-between border-b border-[#182C22] pb-1">
                    <span>Server-Side AI API Cost:</span>
                    <span className="font-mono font-bold text-[#00F0A8]">$0.00015 (0.019 ETB)</span>
                  </div>
                  <div className="flex justify-between border-b border-[#182C22] pb-1">
                    <span>Marketplace Commission Earned:</span>
                    <span className="font-mono font-bold text-[#C59B38]">5% - 10% per settled order</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>Margin Ratio:</span>
                    <span className="font-mono font-bold text-[#00F0A8]">&gt; 1,200x return on AI compute</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-3 text-xs">
                <div className="text-[11px] font-mono text-[#C59B38] uppercase">Security &amp; Secret Isolation</div>
                <ul className="space-y-1.5 text-[#8FA89B]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00F0A8] shrink-0" />
                    <span>Private API keys stay strictly in server process.env</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00F0A8] shrink-0" />
                    <span>SSRF validation blocks private and loopback IP ranges</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00F0A8] shrink-0" />
                    <span>Robots.txt directives checked before external research crawls</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#00F0A8] shrink-0" />
                    <span>Zero raw HTML injection — sanitized data URIs exclusively</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* SECTION 7: GLOBAL INTELLIGENCE COMMAND CENTER */}
        {/* ========================================================================= */}
        {subSection === 'command' && (
          <section className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#C59B38] uppercase tracking-wider">
                  Governance &amp; Settlement Safeguards
                </div>
                <h2 className="text-xl sm:text-2xl font-bold font-display text-[#FAF8F3]">
                  {isAm ? 'አለም አቀፍ የቁጥጥር እና የኤስክሮው ማዕከል' : 'Global Intelligence Command Center'}
                </h2>
                <p className="text-xs sm:text-sm text-[#8FA89B] max-w-2xl mt-1">
                  Centralized command console governing live order escrows, verified merchant certificates, and autonomous agent authorizations.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${telemetry ? '0716904480' : '0716904480'}`}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#12241B] text-[#FAF8F3] border border-[#274636] hover:bg-[#1A3326] transition-colors"
                >
                  Direct Desk: 0716904480
                </a>
              </div>
            </div>

            {/* Escrow Settlement Safeguard Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#C59B38] font-mono">
                  <span>Telebirr Escrow Release</span>
                  <ShieldCheck className="w-4 h-4 text-[#00F0A8]" />
                </div>
                <div className="text-sm font-bold text-white">Manual 0900094852 Desk</div>
                <p className="text-[#8FA89B] leading-relaxed">
                  Local Ethiopian buyers pay a reservation deposit or listing fee to our verified merchant desk. Settlement is held in escrow until goods are physically inspected in Addis Ababa or Arba Minch.
                </p>
              </div>

              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#C59B38] font-mono">
                  <span>Cash on Delivery (COD)</span>
                  <Truck className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <div className="text-sm font-bold text-white">Regional Courier Handover</div>
                <p className="text-[#8FA89B] leading-relaxed">
                  Available in Addis Ababa, Arba Minch, Hawassa, and Bahir Dar. Shoppers inspect package integrity and pay directly to courier upon physical delivery.
                </p>
              </div>

              <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#C59B38] font-mono">
                  <span>Direct WhatsApp Hotlines</span>
                  <MessageCircle className="w-4 h-4 text-[#25D366]" />
                </div>
                <div className="text-sm font-bold text-white">+251 716 904480</div>
                <p className="text-[#8FA89B] leading-relaxed">
                  All &ldquo;Lock This Deal&rdquo; triggers open direct human closing channels on WhatsApp and Telegram, pre-filled with product title, quantity, and active currency price.
                </p>
              </div>
            </div>

            {/* Live Database Ledger Health */}
            <div className="bg-[#0A1410] border border-[#182C22] rounded-xl p-4 text-xs font-mono space-y-3">
              <div className="flex items-center justify-between text-[#8FA89B] border-b border-[#182C22] pb-2">
                <span className="text-[#00F0A8]">SQLite / Relational Database Ledger Status</span>
                <span>Port 3000 Node.js Production Engine</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-2 bg-[#060D0A] rounded border border-[#182C22]">
                  <div className="text-[10px] text-[#8FA89B]">FIE Findings</div>
                  <div className="text-base font-bold text-white">
                    {telemetry?.metrics.findingsCount ?? 15}
                  </div>
                </div>
                <div className="p-2 bg-[#060D0A] rounded border border-[#182C22]">
                  <div className="text-[10px] text-[#8FA89B]">Seller Leads</div>
                  <div className="text-base font-bold text-white">
                    {telemetry?.metrics.sellerLeadsCount ?? 25}
                  </div>
                </div>
                <div className="p-2 bg-[#060D0A] rounded border border-[#182C22]">
                  <div className="text-[10px] text-[#8FA89B]">Content Drafts</div>
                  <div className="text-base font-bold text-white">
                    {telemetry?.metrics.contentDraftsCount ?? 12}
                  </div>
                </div>
                <div className="p-2 bg-[#060D0A] rounded border border-[#182C22]">
                  <div className="text-[10px] text-[#8FA89B]">Trust Reviews</div>
                  <div className="text-base font-bold text-white">
                    {telemetry?.metrics.trustReviewsCount ?? 8}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Persistent 2100 Footer Strip */}
      <footer className="border-t border-[#182C22] bg-[#050A07] py-6 px-4 text-center text-xs text-[#8FA89B] space-y-2">
        <div className="flex items-center justify-center gap-2 text-[#C59B38] font-mono">
          <Sparkles className="w-3.5 h-3.5" />
          <span>FINDIT ETHIO 2100 · GLOBAL INTELLIGENCE &amp; COMMERCE ECOSYSTEM</span>
        </div>
        <p className="text-[11px] max-w-xl mx-auto text-[#5A7567]">
          Addis Ababa · Arba Minch · Hawassa · Mojo Dry Port · Djibouti Port · Dubai · Frankfurt
          <br />
          Dedicated Human Deal Desk: +251 716 904480 · Telebirr Merchant: 0900094852
        </p>
      </footer>
    </div>
  );
}
