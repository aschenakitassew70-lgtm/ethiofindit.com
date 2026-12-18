import type { FeatureIconItem, InterfacePreferences } from '../types/interfacePersonalization';

export const FEATURE_ICONS_CATALOG: FeatureIconItem[] = [
  // 1. Shopping and Marketplace
  {
    id: 'marketplace',
    labelEn: 'Marketplace',
    labelAm: 'ገበያ',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Browse live products, wholesale lots and retail items.',
    descriptionAm: 'የተረጋገጡ ምርቶችንና የችርቻሮ ዕቃዎችን ይመልከቱ።',
    defaultVisible: true,
  },
  {
    id: 'categories',
    labelEn: 'Categories Directory',
    labelAm: 'የምድቦች ማውጫ',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Explore department hierarchy and regional collections.',
    descriptionAm: 'ሁሉንም የምርት ክፍሎችና ምድቦች ይመልከቱ።',
    defaultVisible: true,
  },
  {
    id: 'motors',
    labelEn: 'Motors & Bajaj',
    labelAm: 'ሞተርና ባጃጅ',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Motorcycles, three-wheelers and genuine spare parts.',
    descriptionAm: 'ሞተርሳይክል፣ ባጃጅና ኦሪጅናል መለዋወጫዎች።',
    defaultVisible: true,
  },
  {
    id: 'cars',
    labelEn: 'Cars & EVs',
    labelAm: 'መኪናና ኤሌክትሪክ',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Sedans, electric SUVs and commercial fleets.',
    descriptionAm: 'መኪኖች፣ ኤሌክትሪክ ተሽከርካሪዎችና የንግድ መኪኖች።',
    defaultVisible: true,
  },
  {
    id: 'real-estate',
    labelEn: 'Real Estate',
    labelAm: 'ቤትና ንብረት',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Villas, apartments and commercial buildings across Ethiopia.',
    descriptionAm: 'ቪላዎች፣ አፓርትመንቶችና የንግድ ቤቶች በመላው ኢትዮጵያ።',
    defaultVisible: true,
  },
  {
    id: 'solar',
    labelEn: 'Solar & Power Storage',
    labelAm: 'ሶላርና ሃይል ማከማቻ',
    category: 'shopping',
    categoryLabelEn: 'Shopping & Marketplace',
    categoryLabelAm: 'ገበያና ሸመታ',
    descriptionEn: 'Hybrid inverters, lithium battery banks and solar panels.',
    descriptionAm: 'ኢንቨርተሮች፣ ሊቲየም ባትሪዎችና የፀሐይ ብርሃን ኃይል።',
    defaultVisible: true,
  },

  // 2. AI and Intelligent Agents
  {
    id: 'findit-2070',
    labelEn: 'FINDIT 2070 (Ribbon Launcher)',
    labelAm: 'FINDIT 2070 (የላይኛው አይኮን)',
    category: 'ai',
    categoryLabelEn: 'AI & Intelligent Agents',
    categoryLabelAm: 'AI እና ብልህ ወኪሎች',
    descriptionEn: 'Economic Intelligence Revolution, Resource Alchemy & Global Trade Corridors.',
    descriptionAm: 'ኢኮኖሚክ ኢንተለጀንስ፣ ሪሶርስ አልኬሚ እና ዓለም አቀፍ የንግድ ኮሪደሮች።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'floating-findit-2070',
    labelEn: 'FINDIT 2070 (Floating Orb)',
    labelAm: 'FINDIT 2070 (ተንሳፋፊ አይኮን)',
    category: 'ai',
    categoryLabelEn: 'AI & Intelligent Agents',
    categoryLabelAm: 'AI እና ብልህ ወኪሎች',
    descriptionEn: 'Floating shortcut to discover hidden opportunities and rescue zero-result searches.',
    descriptionAm: 'የተሰወሩ የንግድ ዕድሎችን ማግኛ ተንሳፋፊ ፈጣን ቁልፍ።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'findit-ai',
    labelEn: 'FINDIT AI Opportunity Icon',
    labelAm: 'FINDIT AI ዕድል',
    category: 'ai',
    categoryLabelEn: 'AI & Intelligent Agents',
    categoryLabelAm: 'AI እና ብልህ ወኪሎች',
    descriptionEn: 'Compact neural orbital icon for AI Opportunity Engine.',
    descriptionAm: 'የFINDIT AI ዕድል ማመንጫ አይኮን።',
    defaultVisible: true,
  },
  {
    id: 'ai-command',
    labelEn: 'AI Autopilot Command',
    labelAm: 'AI አውቶፓይለት',
    category: 'ai',
    categoryLabelEn: 'AI & Intelligent Agents',
    categoryLabelAm: 'AI እና ብልህ ወኪሎች',
    descriptionEn: 'Autonomous multi-agent commerce & market research autopilot.',
    descriptionAm: '12 ራሳቸውን የቻሉ የንግድና የገበያ ጥናት ወኪሎች።',
    defaultVisible: true,
  },
  {
    id: 'request-anything',
    labelEn: 'Let AI Find It (Request Anything)',
    labelAm: 'AI ይፈልግልዎት (ፍላጎት ማቅረቢያ)',
    category: 'ai',
    categoryLabelEn: 'AI & Intelligent Agents',
    categoryLabelAm: 'AI እና ብልህ ወኪሎች',
    descriptionEn: 'Submit buyer sourcing demand and let AI match verified suppliers.',
    descriptionAm: 'ያጡትን እቃ ያስገቡ፤ AI ከአቅራቢዎች ጋር ያገናኝዎታል።',
    defaultVisible: true,
  },

  // 3. Business and Earning Opportunities
  {
    id: 'first-money',
    labelEn: 'FIRST MONEY / NEXT CUSTOMER HUNTER',
    labelAm: 'የመጀመሪያ ገቢ / NEXT CUSTOMER HUNTER',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Find a Need. Find a Supplier. Close a Deal. Verified commission pipeline & /opportunity pages.',
    descriptionAm: 'ፍላጎት ያግኙ፣ አቅራቢ ያግኙ፣ ሽያጭ ይዝጉ። እውነተኛ የኮሚሽን ክትትል።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'deal-connector',
    labelEn: 'AI DEAL CONNECTOR 2070',
    labelAm: 'AI ዲል አገናኝ 2070',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Find buyers, connect sellers, manage the 10-stage pipeline, and verify commissions.',
    descriptionAm: 'ገዢዎችን ያግኙ፣ ሻጮችን ያገናኙ እና ኮሚሽኖችን ይከታተሉ።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'global-brokers',
    labelEn: 'GLOBAL AI BROKERS (3-Broker Network)',
    labelAm: 'ዓለም አቀፍ AI ደላሎች (3-Broker Network)',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Global Scout, Customer Hunter & Global Deal Broker autonomous brokerage network.',
    descriptionAm: 'ግሎባል ስካውት፣ የደንበኛ አዳኝ እና የዓለም አቀፍ ዲል ደላላ አውታረመረብ።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'money-bridge',
    labelEn: 'FINDIT MONEY BRIDGE 2070',
    labelAm: 'FINDIT MONEY BRIDGE 2070',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Turn every unfulfilled demand into a commercial opportunity with 24/7 supplier matching.',
    descriptionAm: 'ማንኛውንም የገበያ ፍላጎት ወደ ተረጋገጠ የንግድ ዕድል ይቀይሩ።',
    defaultVisible: true,
    isNew: true,
  },
  {
    id: 'live-earning',
    labelEn: 'LIVE EARNING ENGINE',
    labelAm: 'ቀጥታ ገቢ ማመንጫ',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Demand Scout, Buyer Matcher, Architecture Scout and Real Ledger.',
    descriptionAm: 'የፍላጎት ስካውት፣ የገዢና ሻጭ አገናኝ እና የገቢ መዝገብ።',
    defaultVisible: true,
  },
  {
    id: 'earn-with-findit',
    labelEn: 'EARN WITH FINDIT (80/20)',
    labelAm: 'በFINDIT ያግኙ (80/20 ሪፈራል)',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Generate trackable links and earn 80% seller-funded commissions.',
    descriptionAm: 'የምርት ማስፈንጠሪያ በማጋራት 80% የሻጭ ኮሚሽን ያግኙ።',
    defaultVisible: true,
  },
  {
    id: 'money-radar',
    labelEn: 'Money Radar (Admin Desk)',
    labelAm: 'የገንዘብ ራዳር (የአስተዳዳሪ)',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Cash opportunities, telebirr settlements and growth tracking.',
    descriptionAm: 'የክፍያና የገንዘብ እንቅስቃሴ መከታተያ ራዳር።',
    defaultVisible: true,
  },
  {
    id: 'sponsor',
    labelEn: 'Advertise & Sponsor',
    labelAm: 'ስፖንሰርሺፕና ማስታወቂያ',
    category: 'business',
    categoryLabelEn: 'Business & Earning',
    categoryLabelAm: 'ንግድ እና ገቢ ማመንጫ',
    descriptionEn: 'Media kit, rate card, and sponsor campaign bookings.',
    descriptionAm: 'የማስታወቂያ ዋጋ ዝርዝርና ስፖንሰርሺፕ።',
    defaultVisible: false,
  },

  // 4. Jobs and Professional Services
  {
    id: 'jobs',
    labelEn: 'FINDIT JOBS',
    labelAm: 'ስራዎች (FINDIT JOBS)',
    category: 'jobs',
    categoryLabelEn: 'Jobs & Professional Services',
    categoryLabelAm: 'ስራዎችና የሙያ አገልግሎቶች',
    descriptionEn: 'Ethiopian and remote career vacancies with AI interview coach.',
    descriptionAm: 'የሀገር ውስጥና የውጭ የርቀት ስራዎች።',
    defaultVisible: true,
  },
  {
    id: 'services',
    labelEn: 'FINDIT SERVICES',
    labelAm: 'የባለሙያ አገልግሎቶች',
    category: 'jobs',
    categoryLabelEn: 'Jobs & Professional Services',
    categoryLabelAm: 'ስራዎችና የሙያ አገልግሎቶች',
    descriptionEn: 'Vetted architects, engineers, solar technicians and legal translators.',
    descriptionAm: 'የተመሰከረላቸው አርክቴክቶች፣ መሃንዲሶችና የሶላር ባለሙያዎች።',
    defaultVisible: true,
  },

  // 5. Wholesale and Suppliers
  {
    id: 'wholesale',
    labelEn: 'Wholesale B2B RFQ',
    labelAm: 'የጅምላ B2B ጥያቄ',
    category: 'wholesale',
    categoryLabelEn: 'Wholesale & Suppliers',
    categoryLabelAm: 'ጅምላ እና አቅራቢዎች',
    descriptionEn: 'Bulk export coffee, white honey, inverters and factory cartons.',
    descriptionAm: 'የጅምላ ቡና፣ ማር፣ ማሽነሪዎችና የፋብሪካ እቃዎች።',
    defaultVisible: true,
  },

  // 6. Learning and Tutorials
  {
    id: 'learn',
    labelEn: 'FINDIT LEARN Academy',
    labelAm: 'ትምህርትና ስልጠና',
    category: 'learn',
    categoryLabelEn: 'Learning & Tutorials',
    categoryLabelAm: 'ትምህርትና ስልጠና',
    descriptionEn: 'Agribusiness, solar tech and software engineering courses.',
    descriptionAm: 'የግብርና ቢዝነስ፣ የሶላር ቴክኖሎጂና የሶፍትዌር ኮርሶች።',
    defaultVisible: false,
  },

  // 7. News and Discover
  {
    id: 'social',
    labelEn: 'FINDIT SOCIAL Community',
    labelAm: 'ማህበረሰብ ፎረም',
    category: 'news',
    categoryLabelEn: 'News & Discover',
    categoryLabelAm: 'ዜና እና ግኝት',
    descriptionEn: 'Verified regional business discussions and trader groups.',
    descriptionAm: 'የነጋዴዎች ውይይትና የክልል የንግድ ፎረሞች።',
    defaultVisible: false,
  },
  {
    id: 'sports',
    labelEn: 'FINDIT SPORTS',
    labelAm: 'ስፖርት ዜና',
    category: 'news',
    categoryLabelEn: 'News & Discover',
    categoryLabelAm: 'ዜና እና ግኝት',
    descriptionEn: 'Ethiopian athletics and Premier League football headlines.',
    descriptionAm: 'የኢትዮጵያ አትሌቲክስና የእግር ኳስ ዜናዎች።',
    defaultVisible: false,
  },
  {
    id: 'digital-store',
    labelEn: 'Digital Store & POS Tools',
    labelAm: 'ዲጂታል መደብርና ሶፍትዌር',
    category: 'news',
    categoryLabelEn: 'News & Discover',
    categoryLabelAm: 'ዜና እና ግኝት',
    descriptionEn: 'Amharic-ready POS utilities, templates and business software.',
    descriptionAm: 'የአማርኛ የሂሳብ መዝገብና የንግድ ሶፍትዌሮች።',
    defaultVisible: false,
  },

  // 8. Account and Personal Tools
  {
    id: 'safety',
    labelEn: 'Safety & Escrow Guide',
    labelAm: 'የደህንነት መመሪያ',
    category: 'account',
    categoryLabelEn: 'Account & Safety Tools',
    categoryLabelAm: 'የአካውንትና የደህንነት መሳሪያዎች',
    descriptionEn: 'Tips for cash-on-delivery, bank escrow and avoiding fraud.',
    descriptionAm: 'የክፍያ ኤስክሮውና ደህንነቱ የተጠበቀ የንግድ መመሪያ።',
    defaultVisible: true,
  },
];

const STORAGE_KEY = 'findit_interface_prefs_v3';
const USAGE_KEY = 'findit_icon_usage_v1';

export function getDefaultPreferences(): InterfacePreferences {
  // Default: All defaultVisible icons are shown, hidden list has only initially non-default items
  const initiallyHidden = FEATURE_ICONS_CATALOG.filter((f) => !f.defaultVisible).map((f) => f.id);
  return {
    hiddenIconIds: initiallyHidden,
    mode: 'expanded',
    customizedAt: null,
  };
}

export function loadUserInterfacePreferences(userId?: string | number | null): InterfacePreferences {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}_${userId || 'guest'}`) || localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.hiddenIconIds)) {
        return {
          hiddenIconIds: parsed.hiddenIconIds,
          mode: parsed.mode === 'compact' ? 'compact' : 'expanded',
          customizedAt: parsed.customizedAt || null,
        };
      }
    }
  } catch {
    // Fall back to defaults
  }
  return getDefaultPreferences();
}

export async function saveUserInterfacePreferences(
  prefs: InterfacePreferences,
  userId?: string | number | null
): Promise<void> {
  try {
    const serialized = JSON.stringify(prefs);
    localStorage.setItem(STORAGE_KEY, serialized);
    if (userId) {
      localStorage.setItem(`${STORAGE_KEY}_${userId}`, serialized);
      // Also persist to backend profile
      await fetch('/api/user/interface-preferences', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': String(userId),
        },
        body: JSON.stringify(prefs),
      }).catch(() => {});
    }
  } catch {
    // Storage fail safe
  }
}

export function recordIconUsage(iconId: string): void {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[iconId] = (map[iconId] || 0) + 1;
    localStorage.setItem(USAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function getSmartUsageSuggestions(hiddenIds: string[]): {
  suggestUnarchive: string[];
  suggestArchive: string[];
} {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    if (!raw) return { suggestUnarchive: [], suggestArchive: [] };
    const map: Record<string, number> = JSON.parse(raw);

    // If an icon is hidden but has > 5 clicks, suggest unarchiving it
    const suggestUnarchive = hiddenIds.filter((id) => (map[id] || 0) >= 5);

    // If an icon is visible but has 0 clicks after 20 total session clicks, suggest archiving
    const visibleIds = FEATURE_ICONS_CATALOG.filter((f) => !hiddenIds.includes(f.id)).map((f) => f.id);
    const totalClicks = Object.values(map).reduce((a, b) => a + b, 0);
    const suggestArchive = totalClicks > 20 ? visibleIds.filter((id) => (map[id] || 0) === 0).slice(0, 2) : [];

    return { suggestUnarchive, suggestArchive };
  } catch {
    return { suggestUnarchive: [], suggestArchive: [] };
  }
}
