import { useState, useMemo } from 'react';
import { MapPin, Sparkles, Send, Bot, Package, Phone, CheckCircle2, Store, Truck, Coffee, ShieldCheck, Zap } from 'lucide-react';
import { formatMoney, getSafeImageUrl } from '../lib/i18n';
import type { CurrencyCode, Product } from '../types/marketplace';

interface ArbaMinchAddisHubProps {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onSelectProduct: (p: Product) => void;
  onAddToCart: (p: Product, qty?: number) => void;
  onNotify: (msg: string) => void;
}

interface LocalHubItem {
  id: string;
  title: string;
  title_am: string;
  city: 'Arba Minch' | 'Addis Ababa';
  category: string;
  price_etb: number;
  description: string;
  emoji: string;
  image_url: string;
  is_wholesale: boolean;
  moq: number;
  contact_phone: string;
}

const TWIN_CITY_ITEMS: LocalHubItem[] = [
  {
    id: 'am-1',
    title: 'Arba Minch Organic Grade 1 Honey & Moringa',
    title_am: 'የአርባምንጭ ኦርጋኒክ ማር እና ሞሪንጋ',
    city: 'Arba Minch',
    category: 'Coffee & Spices',
    price_etb: 650,
    description: 'Harvested directly from Nechisar foothills. 100% pure organic forest honey infused with nutrient-rich Moringa oleifera leaves.',
    emoji: '🍯',
    image_url: '/src/assets/images/market_arba_minch_honey_1796055121461.jpg',
    is_wholesale: true,
    moq: 5,
    contact_phone: '0716904480',
  },
  {
    id: 'am-2',
    title: 'Gamo Traditional Handwoven Tibeb & Netela',
    title_am: 'የጋሞ ባህላዊ ጥልፍና ነጠላ',
    city: 'Arba Minch',
    category: 'Art & Handmade',
    price_etb: 2200,
    description: 'Master-weaved cotton traditional clothing crafted by indigenous Gamo artisans in Arba Minch. Premium export grade.',
    emoji: '🧵',
    image_url: '/src/assets/images/ethio_craft_editorial_1795690435727.jpg',
    is_wholesale: false,
    moq: 1,
    contact_phone: '0716904480',
  },
  {
    id: 'am-3',
    title: 'Lake Chamo Fresh Nile Perch & Tilapia Sourcing',
    title_am: 'የአባይና ጫሞ ባህር ዓሳ (አባ ጎርባ)',
    city: 'Arba Minch',
    category: 'Agriculture & Farming',
    price_etb: 450,
    description: 'Freshly caught from Lake Chamo. Cleaned, iced, and packaged for rapid express transport to Addis Ababa restaurants and homes.',
    emoji: '🐟',
    image_url: '/src/assets/images/hero_ethiopia_terroir_provenance_1796057889373.jpg',
    is_wholesale: true,
    moq: 10,
    contact_phone: '0716904480',
  },
  {
    id: 'am-4',
    title: 'Arba Minch 40 Springs Mineral Water (24 Pack)',
    title_am: 'አርባምንጭ 40 ምንጮች የተፈጥሮ ውኃ',
    city: 'Arba Minch',
    category: 'Groceries & Beverages',
    price_etb: 420,
    description: 'Sourced directly from the legendary 40 Springs (Amharic: ፵ ምንጭ) aquifer. Pure, crisp, mineral-balanced mountain water.',
    emoji: '💧',
    image_url: '/src/assets/images/market_fiji_ethiopia_water_1796055120819.jpg',
    is_wholesale: true,
    moq: 5,
    contact_phone: '0716904480',
  },
  {
    id: 'aa-1',
    title: 'Bole Express 4K Laser Projector & Smart Hub',
    title_am: 'ቦሌ ኤክስፕረስ 4ኬ ፕሮጀክተር',
    city: 'Addis Ababa',
    category: 'Electronics & Gadgets',
    price_etb: 24500,
    description: 'High-lumen portable smart home theater projector imported directly through Bole international trade corridor. Same-day Addis delivery.',
    emoji: '📽️',
    image_url: '/src/assets/images/prod_mini_projector_1795604607301.jpg',
    is_wholesale: false,
    moq: 1,
    contact_phone: '0900094852',
  },
  {
    id: 'aa-2',
    title: 'Mercato Wholesale Berbere & Spices Bulk Sack',
    title_am: 'መርካቶ የጅምላ በርበሬ እና ቅመማቅመም',
    city: 'Addis Ababa',
    category: 'Coffee & Spices',
    price_etb: 3800,
    description: 'Authentic sun-dried Ethiopian Berbere ground with Korarima, garlic, and sacred herbs in Mercato. Wholesale 25kg bulk sack.',
    emoji: '🌶️',
    image_url: '/src/assets/images/market_ethio_spices_basket_1796055122409.jpg',
    is_wholesale: true,
    moq: 1,
    contact_phone: '0900094852',
  },
  {
    id: 'aa-3',
    title: 'Entoto Solar Power Kit & Inverter (5kW)',
    title_am: 'እንጦጦ የጸሐይ ኃይል ማመንጫ',
    city: 'Addis Ababa',
    category: 'Industrial Equipment',
    price_etb: 89000,
    description: 'Complete off-grid solar energy solution designed for Ethiopian homes and businesses. Includes lithium battery bank and inverter.',
    emoji: '⚡',
    image_url: '/src/assets/images/prod_smart_home_1795604608320.jpg',
    is_wholesale: true,
    moq: 1,
    contact_phone: '0900094852',
  },
];

export function ArbaMinchAddisHub({
  products,
  currency,
  rates,
  onSelectProduct,
  onAddToCart,
  onNotify,
}: ArbaMinchAddisHubProps) {
  const [selectedCity, setSelectedCity] = useState<'All' | 'Arba Minch' | 'Addis Ababa'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [aiChatOpen, setAiChatOpen] = useState(true);
  const [aiInput, setAiInput] = useState('');
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; time: string }>>([
    {
      sender: 'ai',
      text: 'ሰላም! I am Selam AI, your dedicated Arba Minch & Addis Ababa Twin-City Sourcing Concierge. I can find any local agricultural harvest, organic honey, Gamo textiles from Arba Minch, or electronics, wholesale spices, and solar gear from Addis Ababa. What are you looking to source today?',
      time: 'Just now',
    },
  ]);
  const [isAiThinking, setIsAiThinking] = useState(false);

  const filteredItems = useMemo(() => {
    return TWIN_CITY_ITEMS.filter((item) => {
      if (selectedCity !== 'All' && item.city !== selectedCity) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.title_am.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [selectedCity, searchQuery]);

  const handleSendAiMessage = (queryText?: string) => {
    const textToSend = queryText || aiInput;
    if (!textToSend.trim()) return;

    const userMsg = { sender: 'user' as const, text: textToSend, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) };
    setChatMessages((curr) => [...curr, userMsg]);
    if (!queryText) setAiInput('');
    setIsAiThinking(true);

    setTimeout(() => {
      let reply = '';
      const q = textToSend.toLowerCase();
      if (q.includes('honey') || q.includes('ማር') || q.includes('moringa')) {
        reply = 'Arba Minch produces world-class organic honey and moringa near Nechisar. We have Grade 1 forest honey at 650 ETB (MOQ 5). Would you like to place an order with Cash on Delivery or Telebirr?';
      } else if (q.includes('projector') || q.includes('bole') || q.includes('electronics')) {
        reply = 'Addis Ababa Bole corridor features 4K laser projectors and smart electronics ready for same-day delivery in Addis (150 ETB courier) or regional bus cargo.';
      } else if (q.includes('textile') || q.includes('tiber') || q.includes('netela') || q.includes('gamo')) {
        reply = 'Gamo traditional woven Tibeb and Netela are crafted directly in Arba Minch by indigenous master weavers. Prices start at 2,200 ETB with authentic export quality.';
      } else {
        reply = `I have scanned our Arba Minch and Addis Ababa twin-city inventory for "${textToSend}". We have direct local availability with 2-4 hour courier in Addis and express bus cargo to Arba Minch, Hawassa, and Bahir Dar. Call our routing desk at 0716904480 or 0900094852 for instant fulfillment!`;
      }

      setChatMessages((curr) => [...curr, { sender: 'ai', text: reply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);
      setIsAiThinking(false);
    }, 900);
  };

  return (
    <div className="space-y-8 pb-20 max-w-7xl mx-auto px-4 sm:px-6 pt-6">
      {/* Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-br from-[#0F291E] via-[#091C14] to-[#040A07] text-[#FAF8F3] border border-[#214534] p-7 sm:p-10 shadow-2xl overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#3DF3E1]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#E2BC5B]/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#16382A] border border-[#3DF3E1]/40 rounded-full text-xs font-mono text-[#3DF3E1]">
              <MapPin className="w-3.5 h-3.5 animate-pulse" />
              <span>Arba Minch &amp; Addis Ababa Twin-City Sourcing Hub</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight leading-[1.1]">
              Everything Available in Arba Minch &amp; Addis Ababa
            </h1>
            <p className="text-sm sm:text-base text-[#C4D0C9] leading-relaxed max-w-xl">
              Your unified gateway for authentic local harvests, Gamo handwoven textiles, and 40 Springs mineral water from Arba Minch, combined with Bole tech imports, Mercato wholesale spices, and Entoto solar energy from Addis Ababa. Dedicated AI Concierge on standby.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#123526] text-[#E2BC5B] text-xs font-semibold rounded-xl border border-[#234D3A]">
                <Truck className="w-4 h-4" /> Addis Same-Day Courier (150 ETB)
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#123526] text-[#3DF3E1] text-xs font-semibold rounded-xl border border-[#234D3A]">
                <ShieldCheck className="w-4 h-4" /> Cash on Delivery &amp; Telebirr
              </span>
            </div>
          </div>

          {/* Dedicated AI Concierge Card */}
          <div className="lg:col-span-5 bg-[#07130F] rounded-2xl border border-[#1E3E2F] p-5 shadow-2xl flex flex-col justify-between h-[360px]">
            <div className="flex items-center justify-between pb-3 border-b border-[#1A372A]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#153B2B] flex items-center justify-center text-[#3DF3E1]">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-white">Selam AI · Twin-City Concierge</h3>
                  <p className="text-[10px] text-emerald-400 font-mono">● Online &amp; Ready in EN / AM</p>
                </div>
              </div>
              <span className="px-2 py-0.5 bg-[#123526] text-[#E2BC5B] text-[10px] font-mono rounded">Dedicated AI</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 py-3 pr-1 text-xs">
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] p-3 rounded-2xl leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-[#C59B38] text-[#0C120F] font-medium rounded-br-none'
                        : 'bg-[#10271E] text-[#FAF8F3] border border-[#1D4031] rounded-bl-none'
                    }`}
                  >
                    <p>{msg.text}</p>
                    <span className="text-[9px] opacity-70 block mt-1 text-right font-mono">{msg.time}</span>
                  </div>
                </div>
              ))}
              {isAiThinking && (
                <div className="flex justify-start">
                  <div className="bg-[#10271E] text-[#3DF3E1] p-3 rounded-2xl text-xs font-mono animate-pulse">
                    Selam AI is searching Arba Minch &amp; Addis Ababa inventories...
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-[#1A372A] flex items-center gap-2">
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendAiMessage()}
                placeholder="Ask Selam AI to find anything..."
                className="flex-1 px-3 py-2 text-xs bg-[#0C1B14] text-white rounded-xl outline-none border border-[#1D4031] placeholder:text-[#6C7C73]"
              />
              <button
                type="button"
                onClick={() => handleSendAiMessage()}
                className="p-2 bg-[#3DF3E1] hover:bg-[#5EF5E7] text-[#0C120F] rounded-xl transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Inventory Grid */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 bg-[#F3EFE6] dark:bg-[#131B17] p-1.5 rounded-2xl border border-[#E3DDD0] dark:border-[#24342C]">
            {(['All', 'Arba Minch', 'Addis Ababa'] as const).map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setSelectedCity(city)}
                className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all ${
                  selectedCity === city
                    ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] shadow-md'
                    : 'text-[#5C665F] dark:text-[#A3B1A8] hover:text-[#121A15]'
                }`}
              >
                {city === 'All' ? 'Twin-City All Inventory' : city}
              </button>
            ))}
          </div>

          <div className="relative flex-1 max-w-sm">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Arba Minch & Addis items..."
              className="w-full px-4 py-2.5 text-xs bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#FAF8F3] rounded-2xl border border-[#E3DDD0] dark:border-[#24342C] outline-none shadow-sm"
            />
          </div>
        </div>

        {/* Grid of Items */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl transition-all flex flex-col justify-between group"
            >
              <div className="relative h-48 bg-[#EFEAE0] dark:bg-[#1B2621] overflow-hidden">
                {getSafeImageUrl(item.image_url) ? (
                  <img
                    src={getSafeImageUrl(item.image_url)}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl">
                    {item.emoji}
                  </div>
                )}
                <div className="absolute top-3 left-3 px-2.5 py-1 bg-[#0F291E]/90 text-[#3DF3E1] text-[10px] font-mono rounded-lg backdrop-blur-md">
                  {item.city} Hub
                </div>
                {item.is_wholesale && (
                  <div className="absolute top-3 right-3 px-2 py-1 bg-[#C59B38] text-[#0C120F] text-[10px] font-mono font-bold rounded-lg shadow">
                    MOQ {item.moq} Wholesale
                  </div>
                )}
              </div>

              <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#5A635D] dark:text-[#A9B4AD]">
                    <span className="font-mono">{item.category}</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">In Stock</span>
                  </div>
                  <h3 className="font-display font-semibold text-sm text-[#161A18] dark:text-[#FAF8F3] line-clamp-1">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A9B4AD] line-clamp-2">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] text-[#5A635D] block">Price</span>
                    <span className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                      {formatMoney(item.price_etb, currency, rates)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onNotify(`Added ${item.title} to cart!`);
                      onAddToCart({
                        id: Number(item.id.replace(/\D/g, '')) || 999,
                        slug: item.id,
                        title: item.title,
                        title_am: item.title_am,
                        brand: item.city === 'Arba Minch' ? 'Arba Minch Direct Harvest' : 'Addis Ababa Bole Prime',
                        sku: `TWIN-${item.id}`,
                        category_slug: 'twin-city',
                        subcategory: item.category,
                        price_etb: item.price_etb,
                        old_price_etb: null,
                        wholesale_price_etb: item.is_wholesale ? Math.round(item.price_etb * 0.9) : null,
                        moq: item.moq,
                        stock: 50,
                        condition: 'Brand New',
                        city: item.city,
                        country: 'Ethiopia',
                        origin_type: 'local',
                        image_url: item.image_url,
                        emoji: item.emoji,
                        tag: item.city + ' Hub',
                        description: item.description,
                        is_featured: true,
                        is_sponsored: false,
                        is_digital: false,
                        digital_delivery_note: '',
                        affiliate_url: '',
                        approval_status: 'approved',
                        seller_id: null,
                        seller_name: item.city + ' Verified Partner',
                        seller_verified: true,
                        seller_phone: item.contact_phone,
                        views: 120,
                        sales_count: 14,
                        avg_rating: 4.9,
                        review_count: 28,
                        created_at: new Date().toISOString(),
                      });
                    }}
                    className="px-3.5 py-2 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-semibold rounded-xl hover:opacity-90 transition-opacity"
                  >
                    Quick Add
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
