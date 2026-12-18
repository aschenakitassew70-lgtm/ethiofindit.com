import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Package,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, getSafeImageUrl, openDirectChat } from '../lib/i18n';
import type { CurrencyCode, LanguageCode, MarketplaceUser, Product } from '../types/marketplace';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  products: Product[];
  user?: MarketplaceUser | null;
  authToken?: string | null;
  onSelectProduct: (p: Product) => void;
  onAddToCart?: (p: Product, qty?: number) => void;
  onNotify?: (msg: string) => void;
}

interface TradeQuoteItem {
  productId: number;
  sku: string;
  title: string;
  qty: number;
  unitEtb: number;
  subtotalEtb: number;
}

interface SpotSignalItem {
  lot: string;
  label: string;
  signal: string;
}

interface TradeQuotePayload {
  quoteRef: string;
  title: string;
  primaryProductId: number;
  destination: string;
  moqSummary: string;
  items: TradeQuoteItem[];
  subtotalEtb: number;
  freightEtb: number;
  freightSavingsEtb?: number;
  totalEtb: number;
  usdRate: number;
  transitEta: string;
  escrowTerms: string;
  spotSignals?: SpotSignalItem[];
}

interface ChatCatalogMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  correctedQuery?: string;
  deliveryEstimate?: string;
  products?: Product[];
  followUps?: string[];
  tradeQuote?: TradeQuotePayload;
  provider?: string;
}

export function AiAssistantDrawer({
  open,
  onClose,
  initialQuery,
  language,
  currency,
  rates,
  products,
  user,
  authToken,
  onSelectProduct,
  onAddToCart,
  onNotify,
}: AiAssistantDrawerProps) {
  const [query, setQuery] = useState(initialQuery || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatCatalogMessage[]>([]);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [addedIds, setAddedIds] = useState<Record<number, boolean>>({});
  const [batchAddedTurnId, setBatchAddedTurnId] = useState<string | null>(null);
  const [buyerCompany, setBuyerCompany] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [quoteDestination, setQuoteDestination] = useState<Record<string, string>>({});
  const [submittingQuoteId, setSubmittingQuoteId] = useState<string | null>(null);
  const [submittedQuoteRefs, setSubmittedQuoteRefs] = useState<Record<string, string>>({});
  const [quoteErrorByTurn, setQuoteErrorByTurn] = useState<Record<string, string>>({});
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [inquiredIds, setInquiredIds] = useState<Record<number, boolean>>({});

  const endRef = useRef<HTMLDivElement | null>(null);
  const lastAutoRunRef = useRef<string>('');
  const loadingRef = useRef<boolean>(false);
  const messagesRef = useRef<ChatCatalogMessage[]>([]);
  messagesRef.current = messages;
  loadingRef.current = loading;

  useEffect(() => {
    if (user) {
      setBuyerCompany((prev) => prev || user.name);
      setBuyerPhone((prev) => prev || user.phone || user.email || '');
    }
  }, [user]);

  const handleCopyMessageText = useCallback(
    async (text: string, id: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedTurnId(id);
        setTimeout(() => setCopiedTurnId(null), 2500);
        onNotify?.(language === 'am' ? 'የማስታወቂያ/የሽያጭ ጽሑፍ ተቀድቷል!' : 'Ad script / pitch copied to clipboard!');
      } catch {
        // Fallback for environments where clipboard API is restricted
        onNotify?.(language === 'am' ? 'ጽሑፉን ይምረጡና ይቅዱ' : 'Please select and copy the text directly.');
      }
    },
    [language, onNotify]
  );

  const handleCaptureInquiry = useCallback(
    async (p: Product) => {
      if (inquiredIds[p.id]) return;
      const contact = (buyerPhone || user?.phone || user?.email || '').trim();
      const name = (buyerCompany || user?.name || 'Marketplace Shopper').trim();
      if (!contact) {
        onNotify?.(
          language === 'am'
            ? 'ሻጩ እንዲያገኝዎ እባክዎ ይግቡ ወይም ዋትስአፕ ይጠቀሙ።'
            : 'Sign in or open WhatsApp so the verified seller can reach back.'
        );
        onSelectProduct(p);
        onClose();
        return;
      }
      try {
        const res = await fetch('/api/inquiries', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          body: JSON.stringify({
            productId: p.id,
            buyerName: name,
            buyerContact: contact,
            message: `Selam AI inquiry on "${p.title}" (${formatMoney(p.price_etb, currency, rates)}). Please confirm stock & delivery.`,
          }),
        });
        if (res.ok) {
          setInquiredIds((prev) => ({ ...prev, [p.id]: true }));
          onNotify?.(
            language === 'am'
              ? `ጥያቄዎ ለ${p.seller_name} ተልኳል!`
              : `Inquiry sent to ${p.seller_name} and logged for callback.`
          );
        }
      } catch {
        onNotify?.('Could not submit inquiry right now.');
      }
    },
    [inquiredIds, buyerPhone, buyerCompany, user, authToken, currency, rates, language, onNotify, onSelectProduct, onClose]
  );

  const smartConciergePrompts = useMemo(
    () =>
      language === 'am'
        ? [
            {
              label: '🔥 የቲክቶክ/ዋትስአፕ ማስታወቂያ ፍጠር',
              prompt: 'Generate Viral TikTok / WhatsApp Ad for My Listing',
            },
            {
              label: '🎯 አሁን ደንበኞችን እና ገዢዎችን ፈልግ',
              prompt: 'Find & Pitch Buyers Now',
            },
            {
              label: 'የይርጋጨፌ ቡና + ነጭ ማር ጥቅል (15% ቅናሽ)',
              prompt: 'Bundle Yirgacheffe Coffee + White Honey to save 15% on air/sea freight',
            },
            {
              label: 'ወደ ዱባይ፣ ፍራንክፈርት ወይም ኒው ዮርክ የደረሰ ዋጋ',
              prompt: 'Calculate landed cost in USD to Dubai, Frankfurt, or New York',
            },
            {
              label: 'የተረጋገጠ የጅምላ RFQ በፈረሰኛ ኤስክሮ',
              prompt: 'Draft a verified Wholesale RFQ with Feresegna Escrow terms',
            },
            {
              label: 'የቀጥታ ዓለም አቀፍ የገበያ ፍላጎት አሳይ',
              prompt: 'Show live global spot demand for Ethiopian Honey & Specialty Coffee',
            },
          ]
        : [
            {
              label: '🔥 Generate Viral TikTok / WhatsApp Ad',
              prompt: 'Generate Viral TikTok / WhatsApp Ad for My Listing',
            },
            {
              label: '🎯 Find & Pitch Buyers Now',
              prompt: 'Find & Pitch Buyers Now',
            },
            {
              label: 'Bundle Coffee + White Honey (-15% Freight)',
              prompt: 'Bundle Yirgacheffe Coffee + White Honey to save 15% on air/sea freight',
            },
            {
              label: 'Landed Cost USD: Dubai / Frankfurt / NY',
              prompt: 'Calculate landed cost in USD to Dubai, Frankfurt, or New York',
            },
            {
              label: 'Draft RFQ with Feresegna Escrow',
              prompt: 'Draft a verified Wholesale RFQ with Feresegna Escrow terms',
            },
            {
              label: 'Live Spot Demand: Honey & Coffee',
              prompt: 'Show live global spot demand for Ethiopian Honey & Specialty Coffee',
            },
          ],
    [language]
  );

  const runCatalogQuery = useCallback(
    async (rawText: string) => {
      const cleanQuery = rawText.trim();
      if (!cleanQuery || loadingRef.current) return;

      const userTurn: ChatCatalogMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: cleanQuery,
      };
      const priorHistory = messagesRef.current.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userTurn]);
      setQuery('');
      setError('');
      setLoading(true);
      loadingRef.current = true;

      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: cleanQuery,
            language,
            history: priorHistory,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Selam AI Concierge could not respond.');
          return;
        }

        const recommendedIds: number[] = Array.isArray(data.recommendedIds)
          ? data.recommendedIds.map(Number)
          : [];
        const productMap = new Map(products.map((p) => [p.id, p]));
        const matchedProducts = recommendedIds
          .map((id) => productMap.get(id))
          .filter((p): p is Product => Boolean(p));

        const assistantTurn: ChatCatalogMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Here are verified export & catalog options from FINDIT ETHIO.',
          correctedQuery: data.correctedQuery,
          deliveryEstimate: data.deliveryEstimate,
          products: matchedProducts,
          followUps: Array.isArray(data.followUpSuggestions) ? data.followUpSuggestions : [],
          tradeQuote: data.tradeQuote || undefined,
          provider: data.provider,
        };
        setMessages((prev) => [...prev, assistantTurn]);
      } catch {
        setError(
          language === 'am'
            ? 'የኔትወርክ ችግር ተፈጥሯል። እባክዎ ደግመው ይሞክሩ።'
            : 'Network error contacting Selam AI Concierge. Please try again.'
        );
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    },
    [language, products]
  );

  useEffect(() => {
    if (!open) {
      lastAutoRunRef.current = '';
      return;
    }
    const cleanInit = (initialQuery || '').trim();
    if (cleanInit && lastAutoRunRef.current !== cleanInit) {
      lastAutoRunRef.current = cleanInit;
      void runCatalogQuery(cleanInit);
    }
  }, [open, initialQuery, runCatalogQuery]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, open]);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    void runCatalogQuery(query);
  }

  function handleQuickAdd(p: Product) {
    if (!onAddToCart) {
      onSelectProduct(p);
      onClose();
      return;
    }
    onAddToCart(p, 1);
    setAddedIds((prev) => ({ ...prev, [p.id]: true }));
    setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [p.id]: false }));
    }, 1500);
  }

  function handleAddAllTurnItems(turnId: string, items: Product[]) {
    if (!onAddToCart || items.length === 0) return;
    items.forEach((p) => onAddToCart(p, 1));
    setBatchAddedTurnId(turnId);
    setTimeout(() => {
      setBatchAddedTurnId((curr) => (curr === turnId ? null : curr));
    }, 1800);
  }

  async function handleBindingRfqSubmit(turnId: string, quote: TradeQuotePayload) {
    const company = buyerCompany.trim() || user?.name || 'Verified Export Buyer';
    const phone = buyerPhone.trim() || user?.phone || '0900094852';

    setSubmittingQuoteId(turnId);
    setQuoteErrorByTurn((prev) => ({ ...prev, [turnId]: '' }));

    try {
      const selectedDest = quoteDestination[turnId] || quote.destination;
      const totalUnits = quote.items.reduce((sum, it) => sum + it.qty, 0);
      const res = await fetch('/api/rfqs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          productId: quote.primaryProductId || products[0]?.id || 101,
          companyName: company,
          contactPhone: phone,
          contactEmail: user?.email || '',
          quantity: totalUnits,
          targetPriceEtb: Math.round(quote.totalEtb / Math.max(1, totalUnits)),
          destinationCountry: selectedDest,
          notes: `Selam AI Binding Quote ${quote.quoteRef} | ${quote.items
            .map((it) => `${it.sku} x${it.qty}`)
            .join(', ')} | ${quote.escrowTerms}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQuoteErrorByTurn((prev) => ({
          ...prev,
          [turnId]: data.error || 'Could not submit binding RFQ.',
        }));
        return;
      }
      const refCode = `RFQ-${data.rfq?.id || quote.quoteRef}`;
      setSubmittedQuoteRefs((prev) => ({ ...prev, [turnId]: refCode }));
      onNotify?.(`Binding Export RFQ (${refCode}) locked with Feresegna Escrow terms.`);
    } catch {
      setQuoteErrorByTurn((prev) => ({
        ...prev,
        [turnId]: 'Network error submitting binding RFQ. Please retry.',
      }));
    } finally {
      setSubmittingQuoteId(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-stretch justify-end">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={language === 'am' ? 'ሰላም AI · የንግድ እና ኤክስፖርት አማካሪ' : 'Selam AI · Trade & Export Concierge'}
        className="bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] w-full sm:max-w-xl h-[92vh] sm:h-full rounded-t-3xl sm:rounded-none flex flex-col shadow-2xl border-t sm:border-t-0 sm:border-l border-[#E3DDD0] dark:border-[#24342C] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#214534] flex items-center justify-between bg-[#0F291E] text-[#FAF8F3] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#C59B38] text-[#0C120F] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-[#FAF8F3] truncate">
                {language === 'am'
                  ? 'ሰላም AI · የንግድ እና ኤክስፖርት አማካሪ'
                  : 'Selam AI · Trade & Export Concierge'}
              </h2>
              <p className="text-[11px] text-[#D1DDD6] truncate">
                {language === 'am'
                  ? 'የኤክስፖርት ዋጋ፣ ጭነት እና ፈረሰኛ ኤስክሮ RFQ · EN / አማርኛ'
                  : 'Export Quotes, Landed Freight & Feresegna Escrow · EN / አማርኛ'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError('');
                }}
                aria-label="Reset conversation"
                title={language === 'am' ? 'ውይይቱን አጽዳ' : 'Reset Chat'}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#D1DDD6] hover:bg-white/10 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{language === 'am' ? 'አዲስ' : 'Reset'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Selam AI Concierge"
              className="p-2 rounded-lg text-[#FAF8F3] hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 1-Tap Smart Prompts Strip */}
        <div className="px-5 py-2.5 border-b border-[#E3DDD0] dark:border-[#24342C] bg-[#F4EFE6] dark:bg-[#0F1713] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {smartConciergePrompts.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={loading}
              onClick={() => void runCatalogQuery(preset.prompt)}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white dark:bg-[#18241E] border border-[#DDD5C4] dark:border-[#24342C] text-[#161A18] dark:text-[#E8EDE9] hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Conversation Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {messages.length === 0 && !loading && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-2">
                <p className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  {language === 'am'
                    ? 'ሰላም! ለኢትዮጵያ ኤክስፖርት እና ጅምላ ንግድ ዝግጁ ነኝ'
                    : 'Welcome to Selam AI — Direct Ethiopian Export & Sourcing Desk'}
                </p>
                <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">
                  {language === 'am'
                    ? 'ከታች ካሉት 4 ዘመናዊ ጥያቄዎች አንዱን ይምረጡ ወይም የፈለጉትን ይጠይቁ። ወዲያውኑ የETB/USD ዋጋ፣ የመላኪያ ስሌት እና የ1-ጠቅታ Binding RFQ ያገኛሉ።'
                    : 'Tap any smart trade prompt below or ask in English or Amharic. Selam AI generates itemized ETB/USD quotes, air & sea freight estimates, and 1-click Binding RFQs under Feresegna Escrow Protection.'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                {smartConciergePrompts.map((preset) => (
                  <button
                    key={`card-${preset.prompt}`}
                    type="button"
                    disabled={loading}
                    onClick={() => void runCatalogQuery(preset.prompt)}
                    className="p-3.5 rounded-2xl bg-white dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#0F291E] dark:hover:border-[#C59B38] text-left transition-colors flex items-center justify-between gap-3 group"
                  >
                    <span className="text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3] leading-snug">
                      {preset.prompt}
                    </span>
                    <span className="text-xs font-mono text-[#9E7823] dark:text-[#E2BC5B] shrink-0 group-hover:translate-x-0.5 transition-transform">
                      Run →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] px-4 py-2.5 rounded-2xl rounded-br-sm bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-medium leading-relaxed">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const turnProducts = msg.products || [];
            const bestValueProductId =
              turnProducts.length > 0
                ? [...turnProducts].sort((a, b) => a.price_etb - b.price_etb)[0]?.id
                : null;
            const isBatchAdded = batchAddedTurnId === msg.id;
            const quote = msg.tradeQuote;
            const confirmedRef = submittedQuoteRefs[msg.id];
            const quoteError = quoteErrorByTurn[msg.id];
            const activeDest = quote ? quoteDestination[msg.id] || quote.destination : '';

            return (
              <div key={msg.id} className="space-y-4">
                <div className="p-4 bg-white dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl rounded-tl-sm space-y-2">
                  <div className="flex items-center justify-between gap-2 border-b border-[#F0F2EC] dark:border-[#1E2A23] pb-1.5">
                    <p className="text-[11px] font-medium text-[#8C6A1D] dark:text-[#E2BC5B]">
                      {language === 'am' ? 'ሰላም AI · የንግድ አማካሪ' : 'Selam AI Concierge'}
                      {msg.correctedQuery ? ` · ${msg.correctedQuery}` : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopyMessageText(msg.text, msg.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-[#4D5550] dark:text-[#A9B4AD] hover:bg-[#F4EFE6] dark:hover:bg-[#1C2822] hover:text-[#0F291E] dark:hover:text-[#FAF8F3] transition-colors"
                      title={language === 'am' ? 'ይዘቱን ቅዳ' : 'Copy Text / Ad Pitch'}
                    >
                      {copiedTurnId === msg.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-600 font-semibold">{language === 'am' ? 'ተቀድቷል!' : 'Copied!'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{language === 'am' ? 'ቅዳ' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#121A15] dark:text-[#E8EDE9] leading-relaxed whitespace-pre-line">
                    {msg.text}
                  </p>
                  {msg.deliveryEstimate && (
                    <p className="text-[11px] font-mono text-[#5C665F] dark:text-[#98A69E] pt-2 border-t border-[#F0F2EC] dark:border-[#1E2A23]">
                      {msg.deliveryEstimate}
                    </p>
                  )}
                </div>

                {/* Structured Trade Quote Card with 1-Click Submit Binding RFQ */}
                {quote && (
                  <div className="rounded-2xl bg-white dark:bg-[#0D1310] border-2 border-[#C59B38]/65 p-4 sm:p-5 space-y-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#1E2A23] pb-3">
                      <div className="space-y-0.5">
                        <span className="font-mono text-[11px] font-semibold text-[#9E7823] dark:text-[#E2BC5B]">
                          {quote.quoteRef} · {quote.moqSummary}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                          {quote.title}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Feresegna Escrow</span>
                      </span>
                    </div>

                    {/* Optional Spot Demand Signals */}
                    {quote.spotSignals && quote.spotSignals.length > 0 && (
                      <div className="space-y-2 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#151F1A] border border-[#E3DDD0] dark:border-[#24342C]">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F291E] dark:text-[#E2BC5B] inline-flex items-center gap-1.5">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Live Spot Demand Signals</span>
                        </p>
                        <div className="space-y-1.5">
                          {quote.spotSignals.map((sig) => (
                            <div
                              key={sig.lot}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-medium text-[#161A18] dark:text-[#FAF8F3]">
                                <strong className="font-mono text-[#9E7823] dark:text-[#E2BC5B]">{sig.lot}</strong> · {sig.label}
                              </span>
                              <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                {sig.signal}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Itemized Pricing Table */}
                    <div className="space-y-2 text-xs">
                      {quote.items.map((it) => (
                        <div
                          key={`${msg.id}-${it.sku}`}
                          className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F4EFE6] dark:border-[#1E2A23]"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#161A18] dark:text-[#FAF8F3] truncate">
                              {it.title}
                            </p>
                            <p className="font-mono text-[11px] text-[#5C665F] dark:text-[#A3B1A8] tabular-nums">
                              {it.qty} units × {formatMoney(it.unitEtb, currency, rates)}
                            </p>
                          </div>
                          <div className="text-right font-mono font-semibold tabular-nums shrink-0">
                            <div className="text-[#0F291E] dark:text-[#FAF8F3]">
                              {Math.round(it.subtotalEtb).toLocaleString('en-US')} ETB
                            </div>
                            <div className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                              ${(it.subtotalEtb / (rates.USD || quote.usdRate || 125)).toFixed(2)} USD
                            </div>
                          </div>
                        </div>
                      ))}

                      <div className="pt-1 space-y-1 tabular-nums">
                        <div className="flex items-center justify-between text-[#5C665F] dark:text-[#A3B1A8]">
                          <span>Estimated Export Freight ({activeDest})</span>
                          <span className="font-mono">
                            {Math.round(quote.freightEtb).toLocaleString('en-US')} ETB ($
                            {(quote.freightEtb / (rates.USD || quote.usdRate || 125)).toFixed(2)})
                          </span>
                        </div>
                        {quote.freightSavingsEtb && quote.freightSavingsEtb > 0 ? (
                          <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300 font-medium">
                            <span>Consolidated Bundle Freight Credit (-15%)</span>
                            <span className="font-mono">
                              -{Math.round(quote.freightSavingsEtb).toLocaleString('en-US')} ETB
                            </span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between pt-2 border-t border-[#E3DDD0] dark:border-[#24342C] text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                          <span>Total Landed Export Estimate</span>
                          <span className="font-mono">
                            {Math.round(quote.totalEtb).toLocaleString('en-US')} ETB · $
                            {(quote.totalEtb / (rates.USD || quote.usdRate || 125)).toFixed(2)} USD
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[#4D5550] dark:text-[#C7D2CC] bg-[#FAF8F3] dark:bg-[#151F1A] p-2.5 rounded-xl border border-[#E3DDD0] dark:border-[#24342C]">
                      {quote.escrowTerms}
                    </p>

                    {/* Destination & Buyer Quick Binding RFQ Bar */}
                    {confirmedRef ? (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Binding RFQ Submitted ({confirmedRef}) — Supplier &amp; Escrow Desk notified.
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                          <select
                            value={activeDest}
                            onChange={(e) =>
                              setQuoteDestination((prev) => ({ ...prev, [msg.id]: e.target.value }))
                            }
                            aria-label="Destination corridor"
                            className="px-2.5 py-2 rounded-lg bg-[#FAF8F3] dark:bg-[#151F1A] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                          >
                            <option value="Dubai, UAE (DXB Air / Jebel Ali Sea)">Dubai (DXB)</option>
                            <option value="Frankfurt, Germany (FRA Air / Hamburg)">Frankfurt (FRA)</option>
                            <option value="New York, USA (JFK Air / Newark)">New York (JFK)</option>
                            <option value="Addis Ababa, Ethiopia">Addis Ababa</option>
                          </select>
                          <input
                            value={buyerCompany}
                            onChange={(e) => setBuyerCompany(e.target.value)}
                            placeholder="Company / Buyer Name"
                            className="px-2.5 py-2 rounded-lg bg-[#FAF8F3] dark:bg-[#151F1A] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                          />
                          <input
                            value={buyerPhone}
                            onChange={(e) => setBuyerPhone(e.target.value)}
                            placeholder="Phone / WhatsApp"
                            className="px-2.5 py-2 rounded-lg bg-[#FAF8F3] dark:bg-[#151F1A] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                          />
                        </div>

                        {quoteError && (
                          <p className="text-[11px] text-red-600 dark:text-red-400">{quoteError}</p>
                        )}

                        <button
                          type="button"
                          disabled={submittingQuoteId === msg.id}
                          onClick={() => void handleBindingRfqSubmit(msg.id, quote)}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold hover:opacity-95 disabled:opacity-50 transition-opacity"
                        >
                          {submittingQuoteId === msg.id
                            ? 'Locking Escrow Allocation...'
                            : 'Submit Binding RFQ'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Visual Catalog Cards */}
                {turnProducts.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                      <h3 className="font-display text-xs font-semibold text-[#5C665F] dark:text-[#A3B1A8]">
                        {language === 'am'
                          ? `ቀጥታ የካታሎግ ምርቶች (${turnProducts.length})`
                          : `Catalog Picks (${turnProducts.length})`}
                        <span aria-hidden="true"> · </span>
                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                          {language === 'am' ? 'ዝግጁ ክምችት' : 'Verified Stock'}
                        </span>
                      </h3>

                      {onAddToCart && turnProducts.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => handleAddAllTurnItems(msg.id, turnProducts)}
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                            isBatchAdded
                              ? 'bg-emerald-700 text-white'
                              : 'bg-[#EFEAE0] dark:bg-[#19231E] text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#E3DDD0] dark:hover:bg-[#24322A]'
                          }`}
                        >
                          {isBatchAdded ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <ShoppingBag className="w-3 h-3" />
                          )}
                          <span>
                            {isBatchAdded
                              ? language === 'am'
                                ? 'ሁሉም ገብተዋል'
                                : 'All Added to Cart'
                              : language === 'am'
                                ? 'ሁሉንም ወደ ጋሪ አስገባ'
                                : `Add All ${turnProducts.length} to Cart`}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {turnProducts.map((p) => {
                        const isBestValue = p.id === bestValueProductId;
                        const safeImg = getSafeImageUrl(p.image_url);
                        const showImg = Boolean(safeImg && !failedImages[p.id]);
                        const isAdded = Boolean(addedIds[p.id]);
                        const displayTitle = language === 'am' && p.title_am ? p.title_am : p.title;

                        return (
                          <article
                            key={`${msg.id}-${p.id}`}
                            className="rounded-2xl border border-[#E4E6DF] dark:border-[#24322A] bg-white dark:bg-[#0D1310] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-sm"
                          >
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProduct(p);
                                  onClose();
                                }}
                                className="relative block w-full aspect-[4/3] bg-[#EFEAE0] dark:bg-[#19231E] overflow-hidden"
                              >
                                {showImg ? (
                                  <img
                                    src={safeImg}
                                    alt={displayTitle}
                                    referrerPolicy="no-referrer"
                                    loading="lazy"
                                    onError={() =>
                                      setFailedImages((prev) => ({ ...prev, [p.id]: true }))
                                    }
                                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#5A635D]">
                                    <Package className="w-6 h-6" />
                                  </div>
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                                <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-medium text-white pointer-events-none">
                                  <span>{p.city}</span>
                                  {isBestValue && (
                                    <span className="text-[#E2BC5B] font-semibold">
                                      {language === 'am' ? 'ምርጥ ዋጋ' : 'Best Value'}
                                    </span>
                                  )}
                                </div>
                              </button>

                              <div className="p-3.5 space-y-1.5">
                                <p className="text-[11px] text-[#616B64] dark:text-[#A3B1A8] truncate">
                                  {p.seller_name} · {p.category_name}
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectProduct(p);
                                    onClose();
                                  }}
                                  className="text-left block w-full"
                                >
                                  <p className="font-display text-xs font-bold text-[#121A15] dark:text-white line-clamp-2 hover:underline">
                                    {displayTitle}
                                  </p>
                                </button>

                                <div className="pt-1 flex items-baseline justify-between gap-2">
                                  <span className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#E2BC5B] tabular-nums">
                                    {formatMoney(p.price_etb, currency, rates)}
                                  </span>
                                  {p.wholesale_price_etb && (
                                    <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 tabular-nums">
                                      MOQ {p.moq}: {formatMoney(p.wholesale_price_etb, currency, rates)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="px-3.5 pb-3.5 pt-2 border-t border-[#F0F2EC] dark:border-[#1E2A23] flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickAdd(p)}
                                className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                                  isAdded
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] hover:opacity-90'
                                }`}
                              >
                                {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
                                <span>
                                  {isAdded
                                    ? language === 'am'
                                      ? 'ገብቷል'
                                      : 'Added'
                                    : language === 'am'
                                      ? 'ወደ ጋሪ'
                                      : 'Add to Cart'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onSelectProduct(p);
                                  onClose();
                                }}
                                aria-label={`Inspect ${p.title}`}
                                className="p-2 rounded-lg bg-[#F2F3EE] dark:bg-[#1A2620] text-[#121A15] dark:text-white hover:bg-[#EAECE3] dark:hover:bg-[#24322A] transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => void handleCaptureInquiry(p)}
                                title={language === 'am' ? 'ጥያቄ ላክ' : 'Send Inquiry to Seller'}
                                aria-label={`Send inquiry for ${p.title}`}
                                className={`p-2 rounded-lg transition-colors ${
                                  inquiredIds[p.id]
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-[#F2F3EE] dark:bg-[#1A2620] text-[#0F291E] dark:text-[#E2BC5B] hover:bg-[#EAECE3] dark:hover:bg-[#24322A]'
                                }`}
                              >
                                {inquiredIds[p.id] ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const phone = p.seller_phone || '0716904480';
                                  openDirectChat(
                                    'wa',
                                    `Selam ${p.seller_name}! I am interested in your FINDIT ETHIO listing "${p.title}" (${formatMoney(p.price_etb, currency, rates)}). Is this available?`,
                                    phone
                                  );
                                }}
                                aria-label={`WhatsApp ${p.seller_name}`}
                                className="p-2 rounded-lg bg-[#1FA855] text-white hover:bg-[#188c45] transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tappable Follow-Up Chips */}
                {msg.followUps && msg.followUps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.followUps.map((chip) => (
                      <button
                        key={`${msg.id}-${chip}`}
                        type="button"
                        disabled={loading}
                        onClick={() => void runCatalogQuery(chip)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-[#EFEAE0] dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] text-[#0F291E] dark:text-[#E2BC5B] hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors disabled:opacity-50 text-left"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="p-4 rounded-2xl bg-white dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-2 animate-pulse">
              <div className="h-3 bg-[#EFEAE0] dark:bg-[#19231E] rounded w-1/3" />
              <div className="h-3 bg-[#EFEAE0] dark:bg-[#19231E] rounded w-5/6" />
              <div className="h-3 bg-[#EFEAE0] dark:bg-[#19231E] rounded w-2/3" />
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-[#FFF5F5] dark:bg-[#2A1515] border border-[#FECACA] dark:border-[#5C2424] text-[#DC2626] dark:text-[#FCA5A5] rounded-xl text-xs">
              {error}
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Sticky Multi-Turn Input Composer */}
        <form
          onSubmit={handleSubmit}
          className="px-5 py-4 border-t border-[#E3DDD0] dark:border-[#24342C] bg-[#F4EFE6] dark:bg-[#0C120F] shrink-0"
        >
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                language === 'am'
                  ? 'ሰላም AIን ይጠይቁ (ለምሳሌ፡ የቡና እና የማር ኤክስፖርት ዋጋ)...'
                  : 'Ask Selam AI (e.g. landed USD freight to Dubai, wholesale coffee RFQ)...'
              }
              className="flex-1 px-3.5 py-2.5 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-[#161A18] dark:text-[#FAF8F3] outline-none focus:border-[#0F291E] dark:focus:border-[#C59B38]"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-4 py-2.5 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{loading ? '...' : language === 'am' ? 'ላክ' : 'Send'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
