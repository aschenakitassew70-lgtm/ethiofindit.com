import type { CurrencyCode, LanguageCode, Product } from '../types/marketplace';

export const ADMIN_PHONE_LOCAL = '0716904480';
export const TELEBIRR_PAYMENT_PHONE = '0900094852';
export const ADMIN_ROUTING_PHONE = '0900094852';
export const ADMIN_ROUTING_WHATSAPP = '251900094852';
export const ADMIN_ROUTING_TELEGRAM = '+251900094852';
export const SUPPORT_PHONE = '0716904480';
export const SUPPORT_EMAIL = 'aschenaki.tassew70@gmail.com';
export const ADMIN_WHATSAPP = '251716904480';
export const ADMIN_TELEGRAM = '+251716904480';

export function formatMoney(
  amountEtb: number,
  currency: CurrencyCode,
  rates: { USD: number; EUR: number } = { USD: 125, EUR: 135 }
): string {
  const safeAmount = Number(amountEtb) || 0;
  if (currency === 'USD') {
    const val = safeAmount / (rates.USD || 125);
    return `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (currency === 'EUR') {
    const val = safeAmount / (rates.EUR || 135);
    return `€${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  return `${Math.round(safeAmount).toLocaleString('en-US')} ETB`;
}

export function formatPriceOrCall(
  amountEtb: number,
  currency: CurrencyCode,
  rates: { USD: number; EUR: number } = { USD: 125, EUR: 135 },
  language: LanguageCode = 'en'
): string {
  if ((Number(amountEtb) || 0) <= 0) {
    return language === 'am' ? 'ዋጋ ለማወቅ ይደውሉ' : 'Call for Price';
  }
  return formatMoney(amountEtb, currency, rates);
}

export function openDirectChat(channel: 'wa' | 'tg', message: string, customPhone?: string): void {
  const encoded = encodeURIComponent(message);
  if (channel === 'tg') {
    const raw = (customPhone || '').trim();
    if (raw.startsWith('@') && raw.length > 1) {
      window.open(`https://t.me/${raw.slice(1)}?text=${encoded}`, '_blank', 'noopener,noreferrer');
      return;
    }
    const digits = raw.replace(/\D/g, '');
    const tgTarget = digits
      ? `+${digits.startsWith('0') ? `251${digits.slice(1)}` : digits}`
      : ADMIN_TELEGRAM;
    window.open(`https://t.me/${tgTarget}?text=${encoded}`, '_blank', 'noopener,noreferrer');
    return;
  }
  const digits = (customPhone || '').replace(/\D/g, '') || ADMIN_WHATSAPP;
  const phone = digits.startsWith('0') ? `251${digits.slice(1)}` : digits;
  window.open(`https://wa.me/${phone}?text=${encoded}`, '_blank', 'noopener,noreferrer');
}

export function getSafeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function buildProductOrderMessage(product: Product, currency: CurrencyCode, rates: { USD: number; EUR: number }): string {
  const priceLine =
    (Number(product.price_etb) || 0) <= 0
      ? 'Call for Price'
      : `${formatMoney(product.price_etb, currency, rates)} (${Math.round(product.price_etb).toLocaleString('en-US')} ETB)`;
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://findit-ethio.ai.studio';
  const itemLink = `${origin}/?item=${encodeURIComponent(product.sku || String(product.id))}`;
  return (
    `Selam FINDIT ETHIO! I am inquiring about:\n` +
    `• Product: ${product.title} (${product.sku})\n` +
    `• Price: ${priceLine}\n` +
    `• Location: ${product.city}, ${product.country}\n` +
    `• Link: ${itemLink}\n\n` +
    `Please confirm availability and next steps.`
  );
}

export const COPY = {
  en: {
    deskLabel: 'Support Desk: 0716904480 · aschenaki.tassew70@gmail.com',
    navMarketplace: 'Marketplace',
    navCategories: 'Categories',
    navAiSourcing: 'FINDIT AI',
    navWholesale: 'Wholesale',
    navSell: 'Sell',
    navAdmin: 'Admin',
    heroTitle: 'Global commerce and Ethiopian craftsmanship in one trusted marketplace.',
    heroSubtitle:
      'Discover payment-verified electronics, local classifieds, Ethiopian exports, digital toolkits, and wholesale lots with delivery settlement protection across Addis Ababa, Africa, Europe, and the Middle East.',
    searchPlaceholder: 'Search projectors, Yirgacheffe coffee, solar inverters, wholesale...',
    searchBtn: 'Search',
    aiAssistBtn: 'Ask Selam AI',
    exploreCategories: 'Explore 20 Commerce Categories',
    featuredTitle: 'Curated & Trending Marketplace',
    allProducts: 'All Listings',
    localMade: 'Ethiopian Made',
    globalImports: 'Global Imports',
    wholesaleReady: 'Wholesale / Bulk',
    digitalGoods: 'Digital Downloads',
    under10: 'Under $10',
    under25: 'Under $25',
    under50: 'Under $50',
    under100: 'Under $100',
    addToCart: 'Add to Cart',
    viewDetails: 'Details',
    requestQuote: 'Request Quote',
    emptyCatalog: 'No matching listings found. Adjust your filters or ask Selam AI Concierge to source this product.',
    footerSummary:
      'FINDIT ETHIO unites verified marketplace checkout with local peer-to-peer classifieds across Ethiopia and global trade hubs. Official Support: 0716904480 · aschenaki.tassew70@gmail.com.',
    footerSafety: 'Seller payouts settle after delivery confirmation. Need help? Call 0716904480 or email aschenaki.tassew70@gmail.com.',
  },
  am: {
    deskLabel: 'የደንበኛ ድጋፍ: 0716904480 · aschenaki.tassew70@gmail.com',
    navMarketplace: 'ገበያ',
    navCategories: 'ምድቦች',
    navAiSourcing: 'FINDIT AI',
    navWholesale: 'ጅምላ',
    navSell: 'ይሽጡ',
    navAdmin: 'አስተዳደር',
    heroTitle: 'ዓለም አቀፍ ንግድ እና የኢትዮጵያ ምርቶች በአንድ ታማኝ መድረክ።',
    heroSubtitle:
      'በማረጋገጫ የተጠበቁ ጋጀቶችን፣ የአካባቢ ማስታወቂያዎችን፣ የኢትዮጵያ የእጅ ሥራዎችን እና የጅምላ ምርቶችን በአዲስ አበባ እና በዓለም ዙሪያ ያግኙ።',
    searchPlaceholder: 'ፕሮጀክተር፣ የይርጋጨፌ ቡና፣ ሶላር፣ ጅምላ ይፈልጉ...',
    searchBtn: 'ፈልግ',
    aiAssistBtn: 'ሰላም AIን ይጠይቁ',
    exploreCategories: '20 የንግድ ምድቦችን ይመልከቱ',
    featuredTitle: 'የተመረጡ የገበያ ምርቶች',
    allProducts: 'ሁሉም ምርቶች',
    localMade: 'የኢትዮጵያ ምርት',
    globalImports: 'ዓለም አቀፍ',
    wholesaleReady: 'የጅምላ ሽያጭ',
    digitalGoods: 'ዲጂታል',
    under10: 'ከ$10 በታች',
    under25: 'ከ$25 በታች',
    under50: 'ከ$50 በታች',
    under100: 'ከ$100 በታች',
    addToCart: 'ወደ ቅርጫት',
    viewDetails: 'ዝርዝር',
    requestQuote: 'የጅምላ ዋጋ ጠይቅ',
    emptyCatalog: 'ተዛማጅ ምርት አልተገኘም። ማጣሪያዎችን ይቀይሩ ወይም የAI ረዳቱን ይጠይቁ።',
    footerSummary:
      'FINDIT ETHIO የኢትዮጵያ ሻጮችን፣ ዓለም አቀፍ አቅራቢዎችን እና ገዢዎችን በግልጽ የብር፣ የዶላር እና የዩሮ ዋጋ ያገናኛል። ድጋፍ: 0716904480 · aschenaki.tassew70@gmail.com',
    footerSafety: 'ክፍያው ዕቃው መድረሱ እስኪረጋገጥ ድረስ በማቆያ ይጠበቃል። ድጋፍ: 0716904480',
  },
} satisfies Record<LanguageCode, Record<string, string>>;
