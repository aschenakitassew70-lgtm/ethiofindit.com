import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Bot,
  CheckCircle2,
  Coins,
  FileCheck2,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  Terminal,
  TrendingUp,
} from 'lucide-react';
import { formatMoney } from '../lib/i18n';
import { syncBuyerRequestToCloud, syncRequestQuoteToCloud } from '../services/firestoreEarn';
import type {
  BuyerRequestMatch,
  BuyerRequestRecord,
  CurrencyCode,
  LanguageCode,
  MarketplaceUser,
  Product,
  RequestQuoteRecord,
} from '../types/marketplace';

interface RequestAnythingPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  products: Product[];
  onOpenAuth: () => void;
  onSelectProduct: (p: Product) => void;
  onNotify: (msg: string) => void;
}

const PILOT_CATEGORY_LIST = [
  'Electronics & Smartphones',
  'Construction Materials & Equipment',
  'Solar & Power Equipment',
  'Vehicles & Motorcycles',
];

const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Arba Minch',
  'Hawassa',
  'Bahir Dar',
  'Adama',
  'Dire Dawa',
  'Mekelle',
  'Jimma',
  'Gondar',
];

export function RequestAnythingPortal({
  user,
  authToken,
  language,
  currency,
  rates,
  products,
  onOpenAuth,
  onSelectProduct,
  onNotify,
}: RequestAnythingPortalProps) {
  const isAm = language === 'am';
  const [subTab, setSubTab] = useState<'request' | 'board' | 'phoenix'>('request');
  const [pilotFreeMode, setPilotFreeMode] = useState(true);

  // AI quick-qualify & buyer request form state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiQualifying, setAiQualifying] = useState(false);
  const [aiQualification, setAiQualification] = useState<{
    aiMode: string;
    pilotCategory: string;
    normalizedTitle: string;
    missingDetails: string[];
    comparisonSummary: string;
    potentialValueEtb: number;
    matches: BuyerRequestMatch[];
  } | null>(null);

  const [title, setTitle] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState<CurrencyCode>(currency);
  const [deliveryCity, setDeliveryCity] = useState('Addis Ababa');
  const [deliveryDate, setDeliveryDate] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');
  const [pilotCategory, setPilotCategory] = useState(PILOT_CATEGORY_LIST[0]);
  const [buyerName, setBuyerName] = useState(user?.name || '');
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || '');
  const [buyerEmail, setBuyerEmail] = useState(user?.email || '');
  const [consentChecked, setConsentChecked] = useState(false);
  const [submittingReq, setSubmittingReq] = useState(false);

  // Marketplace Board (Requests + Competitive Quotations + Messaging)
  const [boardCategory, setBoardCategory] = useState('All');
  const [requests, setRequests] = useState<BuyerRequestRecord[]>([]);
  const [selectedReq, setSelectedReq] = useState<BuyerRequestRecord | null>(null);
  const [quotes, setQuotes] = useState<RequestQuoteRecord[]>([]);
  const [messages, setMessages] = useState<Array<{ id: number; sender_name: string; sender_role: string; body: string; created_at: string }>>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Seller Quotation Submission State
  const [quoteUnitPrice, setQuoteUnitPrice] = useState('');
  const [quoteCurrency, setQuoteCurrency] = useState<CurrencyCode>('ETB');
  const [quoteSpecs, setQuoteSpecs] = useState('');
  const [quoteAvailability, setQuoteAvailability] = useState('In Stock — Ready for Inspection');
  const [quoteDeliveryCost, setQuoteDeliveryCost] = useState('0');
  const [quoteEta, setQuoteEta] = useState('2-4 business days');
  const [quoteWarranty, setQuoteWarranty] = useState('1 year seller warranty & verified return terms');
  const [quoteValidUntil, setQuoteValidUntil] = useState('');
  const [quoteNotes, setQuoteNotes] = useState('');
  const [quoteTermsAccepted, setQuoteTermsAccepted] = useState(false);
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [chatMsgBody, setChatMsgBody] = useState('');

  // Project Phoenix Owner Control Center (Admin)
  const [ownerDash, setOwnerDash] = useState<{
    kpis: Record<string, number>;
    flywheel: Record<string, number>;
    categoryPerformance: Array<Record<string, unknown>>;
    waitingOpportunities: Array<{ id: string; priority: string; type: string; title: string; detail: string; actionLabel: string; actionEndpoint: string }>;
    monetization: Record<string, number | boolean>;
    demandSignals: Array<Record<string, unknown>>;
    workforceQueue: Array<Record<string, unknown>>;
    distributionAssets: Array<Record<string, unknown>>;
    executiveLogs: Array<Record<string, unknown>>;
  } | null>(null);
  const [loadingOwner, setLoadingOwner] = useState(false);
  const [execCommand, setExecCommand] = useState('');
  const [execOutput, setExecOutput] = useState<{ summary: string; actionTaken: string; requiresAuthorization: boolean } | null>(null);
  const [runningExec, setRunningExec] = useState(false);
  const [runningWorkforce, setRunningWorkforce] = useState(false);

  useEffect(() => {
    fetch('/api/request-anything/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.monetization) setPilotFreeMode(Boolean(d.monetization.pilot_free_mode));
      })
      .catch(() => {});
  }, []);

  const loadBoardRequests = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const qs = boardCategory !== 'All' ? `?category=${encodeURIComponent(boardCategory)}` : '';
      const res = await fetch(`/api/request-anything/requests${qs}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.requests)) {
        setRequests(data.requests);
      }
    } finally {
      setLoadingBoard(false);
    }
  }, [boardCategory, authToken]);

  const loadRequestDetail = useCallback(
    async (reqId: number) => {
      const res = await fetch(`/api/request-anything/requests/${reqId}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (res.ok && data.request) {
        setSelectedReq(data.request);
        setQuotes(Array.isArray(data.quotes) ? data.quotes : []);
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      }
    },
    [authToken]
  );

  const loadOwnerDashboard = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoadingOwner(true);
    try {
      const res = await fetch('/api/request-anything/owner-dashboard', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (res.ok && data.kpis) {
        setOwnerDash(data);
        setPilotFreeMode(Boolean(data.monetization?.pilot_free_mode));
      }
    } finally {
      setLoadingOwner(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    if (subTab === 'board') loadBoardRequests();
    if (subTab === 'phoenix') loadOwnerDashboard();
  }, [subTab, loadBoardRequests, loadOwnerDashboard]);

  async function handleAiQualify() {
    const promptText = (aiPrompt || title).trim();
    if (promptText.length < 2) {
      onNotify('Describe what product or service you need so FINDIT AI can search suppliers.');
      return;
    }
    setAiQualifying(true);
    try {
      const res = await fetch('/api/request-anything/ai-qualify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          specifications,
          quantity: Number(quantity || 1),
          budgetAmount: budgetAmount ? Number(budgetAmount) : null,
          budgetCurrency,
          deliveryCity,
          deliveryDate,
          pilotCategory,
        }),
      });
      const data = await res.json();
      if (res.ok && data.normalizedTitle) {
        setAiQualification(data);
        if (!title.trim()) setTitle(data.normalizedTitle);
        if (data.pilotCategory) setPilotCategory(data.pilotCategory);
      }
    } finally {
      setAiQualifying(false);
    }
  }

  async function handleSubmitBuyerRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!consentChecked) {
      onNotify('Please confirm the explicit consent checkbox before sharing your request.');
      return;
    }
    setSubmittingReq(true);
    try {
      const res = await fetch('/api/request-anything/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim(),
          specifications: specifications.trim(),
          quantity: Number(quantity || 1),
          budgetAmount: budgetAmount.trim() ? Number(budgetAmount) : null,
          budgetCurrency,
          deliveryCity,
          deliveryDate,
          referenceImageUrl: referenceImageUrl.trim(),
          buyerName: (buyerName || user?.name || '').trim(),
          buyerPhone: (buyerPhone || user?.phone || '').trim(),
          buyerEmail: (buyerEmail || user?.email || '').trim(),
          consentToShareContact: consentChecked,
          pilotCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not submit buyer request.');
        return;
      }
      if (data.aiQualification) setAiQualification(data.aiQualification);
      syncBuyerRequestToCloud({
        requestUid: data.request.request_uid,
        title: data.request.title,
        specifications: data.request.specifications,
        quantity: data.request.quantity,
        budgetAmount: data.request.budget_amount,
        budgetCurrency: data.request.budget_currency,
        deliveryCity: data.request.delivery_city,
        pilotCategory: data.request.pilot_category,
        consentToShareContact: consentChecked,
        buyerName: data.request.buyer_name,
        buyerPhone: (buyerPhone || user?.phone || '').trim(),
        buyerEmail: (buyerEmail || user?.email || '').trim(),
      });
      setSelectedReq(data.request);
      onNotify(`Request ${data.request.request_uid} published! Matched ${data.request.matched_suppliers_count} FINDIT network option(s).`);
      loadBoardRequests();
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleSubmitQuote(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !selectedReq) return;
    setSubmittingQuote(true);
    try {
      const unitP = Number(quoteUnitPrice);
      const res = await fetch(`/api/request-anything/requests/${selectedReq.id}/quotes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          unitPrice: unitP,
          totalPrice: Math.round(unitP * (selectedReq.quantity || 1)),
          currency: quoteCurrency,
          productSpecs: quoteSpecs,
          availability: quoteAvailability,
          deliveryCost: Number(quoteDeliveryCost || 0),
          estimatedDelivery: quoteEta,
          warrantyReturnTerms: quoteWarranty,
          validUntil: quoteValidUntil,
          notes: quoteNotes,
          termsAccepted: quoteTermsAccepted,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not submit quotation.');
        return;
      }
      syncRequestQuoteToCloud({
        quoteUid: data.quote.quote_uid,
        requestUid: selectedReq.request_uid,
        sellerName: data.quote.seller_name,
        unitPrice: data.quote.unit_price,
        totalPrice: data.quote.total_price,
        currency: data.quote.currency,
        termsAccepted: true,
      });
      onNotify(`Quotation ${data.quote.quote_uid} submitted to buyer comparison matrix!`);
      setQuoteUnitPrice('');
      setQuoteNotes('');
      await loadRequestDetail(selectedReq.id);
      await loadBoardRequests();
    } finally {
      setSubmittingQuote(false);
    }
  }

  async function handleAcceptQuote(quoteId: number) {
    if (!selectedReq) return;
    const res = await fetch(`/api/request-anything/requests/${selectedReq.id}/accept-quote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({ quoteId }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not accept quotation.');
      return;
    }
    onNotify('Winning quotation accepted! Delivery & fulfillment steps are now active.');
    await loadRequestDetail(selectedReq.id);
    await loadBoardRequests();
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !selectedReq || !chatMsgBody.trim()) return;
    const res = await fetch(`/api/request-anything/requests/${selectedReq.id}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ body: chatMsgBody.trim() }),
    });
    if (res.ok) {
      setChatMsgBody('');
      await loadRequestDetail(selectedReq.id);
    }
  }

  async function handleRunWorkforce(roleName?: string) {
    if (!authToken) return;
    setRunningWorkforce(true);
    try {
      const res = await fetch('/api/request-anything/phoenix/workforce/run', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(roleName ? { workerRole: roleName } : {}),
      });
      const data = await res.json();
      if (res.ok) {
        onNotify(`Phoenix Workforce executed ${data.processed || 0} job(s).`);
        loadOwnerDashboard();
      }
    } finally {
      setRunningWorkforce(false);
    }
  }

  async function handleExecutiveCommand(cmdOverride?: string) {
    if (!authToken) return;
    const text = (cmdOverride || execCommand).trim();
    if (!text) return;
    setRunningExec(true);
    try {
      const res = await fetch('/api/request-anything/phoenix/executive-command', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ command: text }),
      });
      const data = await res.json();
      if (res.ok) {
        setExecOutput(data);
        loadOwnerDashboard();
      }
    } finally {
      setRunningExec(false);
    }
  }

  async function handleTogglePilotFreeMode() {
    if (!authToken || !ownerDash) return;
    const nextVal = !Boolean(ownerDash.monetization?.pilot_free_mode);
    const res = await fetch('/api/request-anything/admin/monetization', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ pilot_free_mode: nextVal }),
    });
    if (res.ok) {
      onNotify(nextVal ? 'Switched to Free Pilot Mode (0% platform commission).' : 'Paid Commission Mode enabled.');
      loadOwnerDashboard();
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6 pb-28">
      {/* Top Phoenix & Request Anything Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#0B1C14] via-[#122D20] to-[#08130E] text-[#FAF8F3] p-6 sm:p-8 border border-[#C59B38]/40 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C59B38]/20 border border-[#C59B38]/45 text-[#E2BC5B] text-xs font-mono font-bold">
              <Sparkles className="w-4 h-4" />
              <span>
                {pilotFreeMode
                  ? 'FINDIT REQUEST ANYTHING · FREE PILOT ACTIVE'
                  : 'FINDIT REQUEST ANYTHING · PROJECT PHOENIX NETWORK'}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              {isAm
                ? 'የሚፈልጉትን አላገኙም? AI ከኢትዮጵያና ከዓለም አቅራቢዎች ያፈላልግልዎ።'
                : "Can't Find What You Need? Let AI Find Verified Suppliers."}
            </h1>
            <p className="text-xs sm:text-sm text-[#CBD8D1] leading-relaxed">
              {isAm
                ? 'ያለምንም ግዢ የፍላጎት ጥያቄ ይላኩ። FINDIT AI የመጋዘን ክምችትን እና የተረጋገጡ ሻጮችን ይፈትሻል፣ የጎደሉ መግለጫዎችን ያሟላል፣ እና ሻጮች በውድድር ዋጋ እንዲያቀርቡ ያደርጋል።'
                : 'Submit any retail or B2B request without buying first. Our AI procurement assistant inspects live inventory, verified Ethiopian sellers, and supplier opportunities, then opens competitive quotation bidding.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {PILOT_CATEGORY_LIST.slice(0, 3).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setPilotCategory(cat);
                  setBoardCategory(cat);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                  pilotCategory === cat
                    ? 'bg-[#C59B38] text-[#0B110E] border-[#E2BC5B]'
                    : 'bg-white/10 text-[#E6ECE8] border-white/15 hover:bg-white/15'
                }`}
              >
                ★ Pilot: {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-4 border-t border-white/15">
          {[
            { id: 'request', label: isAm ? '1. ፍላጎት ይላኩ (AI Matching)' : 'Request Anything + AI Match', icon: Bot },
            { id: 'board', label: isAm ? '2. የገበያ ጥያቄዎች እና ዋጋ ውድድር' : 'Buyer Requests & Seller Quotes', icon: Store },
            ...(user?.role === 'admin'
              ? [{ id: 'phoenix', label: 'Project Phoenix Owner Control Center', icon: Activity }]
              : []),
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold min-h-[42px] cursor-pointer transition-all ${
                  subTab === t.id
                    ? 'bg-[#C59B38] text-[#0B110E] shadow-lg'
                    : 'bg-white/10 text-[#EAF0EC] hover:bg-white/20'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BUYER REQUEST & AI MATCHING */}
      {subTab === 'request' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            {/* AI Quick Qualify Prompt */}
            <div className="bg-white dark:bg-[#131B17] border border-[#C59B38]/45 rounded-2xl p-5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold flex items-center gap-2 text-[#0F291E] dark:text-[#E2BC5B]">
                  <Bot className="w-4 h-4" />
                  <span>Step 1 · AI Procurement Copilot Pre-Check</span>
                </h2>
                <span className="text-[11px] font-mono text-[#5A635D]">Free · No Login Required</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. 10x 5kVA Hybrid Solar Inverters + Lithium Batteries delivered to Hawassa"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-sm"
                />
                <button
                  type="button"
                  disabled={aiQualifying}
                  onClick={handleAiQualify}
                  className="px-4 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0B110E] text-xs font-bold inline-flex items-center justify-center gap-1.5 min-h-[42px] cursor-pointer disabled:opacity-50"
                >
                  {aiQualifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span>Find Network Matches</span>
                </button>
              </div>
            </div>

            {/* Full Buyer Request Form */}
            <form
              onSubmit={handleSubmitBuyerRequest}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold">Step 2 · Submit Official Sourcing Request</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold">Product or Service Wanted *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. TVS Apache RR 310, 500 bags Dangote Cement, or HP EliteBook"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Category / Pilot Focus</label>
                  <select
                    value={pilotCategory}
                    onChange={(e) => setPilotCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                  >
                    {PILOT_CATEGORY_LIST.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Quantity *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-sm"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold">Technical Specifications, Model, Warranty &amp; Condition</label>
                  <textarea
                    rows={3}
                    value={specifications}
                    onChange={(e) => setSpecifications(e.target.value)}
                    placeholder="Voltage, wattage, RAM/SSD, model year, brand preference, new vs used, warranty requirements..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Target Budget (Optional)</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      value={budgetAmount}
                      onChange={(e) => setBudgetAmount(e.target.value)}
                      placeholder="Amount"
                      className="flex-1 px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                    <select
                      value={budgetCurrency}
                      onChange={(e) => setBudgetCurrency(e.target.value as CurrencyCode)}
                      className="px-2.5 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-mono font-bold"
                    >
                      <option value="ETB">ETB</option>
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Delivery City</label>
                  <select
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                  >
                    {ETHIOPIAN_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Preferred Delivery Date</label>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Reference Image URL (Optional)</label>
                  <input
                    type="url"
                    value={referenceImageUrl}
                    onChange={(e) => setReferenceImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Your Name / Company *</label>
                  <input
                    type="text"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Full name or business"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold">Phone Number (or Email) *</label>
                  <input
                    type="text"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="e.g. 0911..."
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-semibold">Email (Optional if phone provided)</label>
                  <input
                    type="email"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="buyer@example.com"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-600"
                />
                <span className="leading-relaxed text-[#424B45] dark:text-[#CBD5CF]">
                  <strong>Explicit Contact Consent:</strong> I consent to FINDIT ETHIO sharing my non-public phone/email ONLY with verified FINDIT sellers responding to this request so they can deliver quotations.
                </span>
              </label>

              <button
                type="submit"
                disabled={submittingReq}
                className="w-full min-h-[44px] rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-sm font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submittingReq ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Submit Free Request &amp; Get Supplier Quotes</span>
              </button>
            </form>
          </div>

          {/* Right Panel: AI Matching & Comparison Report */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C59B38]" />
                  <span>AI Supplier Comparison Report</span>
                </h2>
                {aiQualification && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                    {aiQualification.aiMode}
                  </span>
                )}
              </div>

              {!aiQualification ? (
                <div className="p-6 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] text-xs text-[#5A635D] dark:text-[#98A69D] space-y-2">
                  <p className="font-semibold text-[#161A18] dark:text-[#FAF8F3]">What happens when you ask FINDIT AI:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Searches live approved Firestore &amp; marketplace inventory.</li>
                    <li>Matches verified Ethiopian sellers &amp; regional hubs.</li>
                    <li>Identifies missing specifications sellers need to quote accurately.</li>
                    <li>Broadcasts your non-PII requirement to competing verified suppliers.</li>
                  </ul>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <p className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] leading-relaxed">
                    {aiQualification.comparisonSummary}
                  </p>

                  {aiQualification.missingDetails.length > 0 && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60 space-y-1">
                      <p className="font-bold text-amber-900 dark:text-amber-200">Helpful Details to Confirm:</p>
                      <ul className="list-disc pl-4 space-y-0.5 text-amber-900/90 dark:text-amber-100/90">
                        {aiQualification.missingDetails.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="space-y-2">
                    <p className="font-bold text-xs uppercase tracking-wider text-[#5A635D]">
                      Ranked Network Matches ({aiQualification.matches.length})
                    </p>
                    {aiQualification.matches.length === 0 ? (
                      <p className="text-[#5A635D]">No immediate stock match — submitting sends this demand directly to verified sellers for custom sourcing.</p>
                    ) : (
                      aiQualification.matches.map((m, idx) => {
                        const prodObj = m.sourceType === 'catalog_product' ? products.find((p) => p.id === m.refId) : undefined;
                        return (
                          <div key={`${m.sourceType}-${m.refId}-${idx}`} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-1">
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-bold text-sm">{m.title}</span>
                              {m.priceEtb ? (
                                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                                  {formatMoney(m.priceEtb, currency, rates)}
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-[#5A635D] shrink-0">Quote Needed</span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">
                              {m.sellerName} · {m.city} · {m.verificationNote}
                            </p>
                            {prodObj && (
                              <button
                                type="button"
                                onClick={() => onSelectProduct(prodObj)}
                                className="text-[11px] font-bold text-[#0F291E] dark:text-[#E2BC5B] underline cursor-pointer"
                              >
                                Inspect Live Listing →
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OPEN REQUESTS BOARD & COMPETITIVE QUOTATION MARKETPLACE */}
      {subTab === 'board' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-[#131B17] p-3 rounded-2xl border border-[#E3DDD0] dark:border-[#24342C]">
              <span className="text-xs font-bold">Filter Requests:</span>
              <select
                value={boardCategory}
                onChange={(e) => setBoardCategory(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
              >
                <option value="All">All Categories</option>
                {PILOT_CATEGORY_LIST.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {loadingBoard ? (
              <div className="py-10 text-center text-xs flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading buyer demand...
              </div>
            ) : requests.length === 0 ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] text-center text-xs text-[#5A635D]">
                No open requests in this category yet. Submit the first request from tab 1!
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
                {requests.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => loadRequestDetail(r.id)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                      selectedReq?.id === r.id
                        ? 'bg-[#0F291E] text-white border-[#C59B38]'
                        : 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono opacity-80">
                      <span>{r.request_uid}</span>
                      <span className="uppercase">{r.status} · {r.quotes_count} quotes</span>
                    </div>
                    <h3 className="font-display font-bold text-sm mt-1">
                      {r.quantity}x {r.title}
                    </h3>
                    <p className="text-[11px] opacity-80 mt-1">
                      {r.pilot_category} · {r.delivery_city}
                      {r.budget_amount ? ` · Target: ${r.budget_amount.toLocaleString()} ${r.budget_currency}` : ''}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Request Detail, Quote Comparison & Competitive Seller Form */}
          <div className="lg:col-span-7 space-y-5">
            {!selectedReq ? (
              <div className="p-10 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] text-center text-xs text-[#5A635D]">
                Select any buyer demand card on the left to inspect specs, compare quotations, submit a competitive seller bid, or message the buyer.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
                  <div>
                    <p className="font-mono text-[11px] text-[#9E7823] font-bold">{selectedReq.request_uid} · {selectedReq.pilot_category}</p>
                    <h2 className="font-display text-xl font-bold mt-0.5">{selectedReq.quantity}x {selectedReq.title}</h2>
                    <p className="text-xs text-[#5A635D] dark:text-[#98A69D] mt-1">
                      Delivery: {selectedReq.delivery_city} {selectedReq.delivery_date ? `(Target ${selectedReq.delivery_date})` : ''}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold uppercase">
                      {selectedReq.status}
                    </span>
                    {selectedReq.budget_amount && (
                      <p className="mt-1.5 font-bold">Budget: {selectedReq.budget_amount.toLocaleString()} {selectedReq.budget_currency}</p>
                    )}
                  </div>
                </div>

                {selectedReq.specifications && (
                  <p className="text-xs bg-[#FAF8F3] dark:bg-[#0D1310] p-3 rounded-xl border border-[#E3DDD0] dark:border-[#24342C]">
                    <strong>Buyer Specs:</strong> {selectedReq.specifications}
                  </p>
                )}

                <div className="text-xs flex items-center gap-2 p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C]">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  {selectedReq.contact_protected ? (
                    <span>Buyer contact protected (consent-gated for signed-in sellers).</span>
                  ) : (
                    <span>
                      <strong>Consented Buyer Contact:</strong> {selectedReq.buyer_name} · {selectedReq.buyer_phone || selectedReq.buyer_email}
                    </span>
                  )}
                </div>

                {/* Competitive Quotations Matrix */}
                <div className="space-y-2.5">
                  <h3 className="font-display text-sm font-bold">Supplier Quotations ({quotes.length})</h3>
                  {quotes.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No supplier bids yet. Verified sellers can submit a competitive quotation below.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {quotes.map((q) => (
                        <div
                          key={q.id}
                          className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
                            q.status === 'accepted'
                              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500'
                              : 'bg-[#FAF8F3] dark:bg-[#0D1310] border-[#E3DDD0] dark:border-[#24342C]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 font-bold">
                              <span>{q.seller_name}</span>
                              {Boolean(q.seller_verified) && <BadgeCheck className="w-3.5 h-3.5 text-emerald-600" />}
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 uppercase">{q.status}</span>
                            </div>
                            <span className="font-mono text-sm font-extrabold text-[#0F291E] dark:text-[#E2BC5B]">
                              {q.unit_price.toLocaleString()} {q.currency}/unit · Total {q.total_price.toLocaleString()} {q.currency}
                            </span>
                          </div>
                          <p className="text-[#5A635D] dark:text-[#A9B4AD]">
                            Stock: {q.availability} · ETA: {q.estimated_delivery} · Delivery Fee: {q.delivery_cost.toLocaleString()} {q.currency} · Warranty: {q.warranty_return_terms}
                          </p>
                          {q.product_specs && <p>{q.product_specs}</p>}
                          {q.status === 'submitted' &&
                            (user?.role === 'admin' || !selectedReq.buyer_user_id || user?.id === selectedReq.buyer_user_id) && (
                              <button
                                type="button"
                                onClick={() => handleAcceptQuote(q.id)}
                                className="mt-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                              >
                                Accept Winning Quote
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Seller Submit Bid Form */}
                {(user?.role === 'seller' || user?.role === 'admin') && selectedReq.status !== 'completed' ? (
                  <form onSubmit={handleSubmitQuote} className="p-4 rounded-2xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#C59B38]/40 space-y-3">
                    <h3 className="font-display text-sm font-bold">Submit Competitive Quotation</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="number"
                        min={1}
                        required
                        value={quoteUnitPrice}
                        onChange={(e) => setQuoteUnitPrice(e.target.value)}
                        placeholder="Unit Price"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                      <select
                        value={quoteCurrency}
                        onChange={(e) => setQuoteCurrency(e.target.value as CurrencyCode)}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-mono"
                      >
                        <option value="ETB">ETB</option>
                        <option value="USD">USD</option>
                        <option value="EUR">EUR</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        value={quoteDeliveryCost}
                        onChange={(e) => setQuoteDeliveryCost(e.target.value)}
                        placeholder="Delivery Cost"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={quoteAvailability}
                        onChange={(e) => setQuoteAvailability(e.target.value)}
                        placeholder="Availability (e.g. In Stock)"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                      <input
                        type="text"
                        value={quoteEta}
                        onChange={(e) => setQuoteEta(e.target.value)}
                        placeholder="Estimated Delivery ETA"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                    </div>
                    <input
                      type="text"
                      value={quoteWarranty}
                      onChange={(e) => setQuoteWarranty(e.target.value)}
                      placeholder="Warranty & Return Terms"
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={quoteSpecs}
                        onChange={(e) => setQuoteSpecs(e.target.value)}
                        placeholder="Offered Product Specs / Brand"
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                      <input
                        type="date"
                        value={quoteValidUntil}
                        onChange={(e) => setQuoteValidUntil(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                    </div>
                    <textarea
                      rows={2}
                      value={quoteNotes}
                      onChange={(e) => setQuoteNotes(e.target.value)}
                      placeholder="Notes for buyer..."
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                    <label className="flex items-start gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={quoteTermsAccepted}
                        onChange={(e) => setQuoteTermsAccepted(e.target.checked)}
                        className="mt-0.5 rounded text-emerald-600"
                      />
                      <span>
                        I accept FINDIT ETHIO quotation accuracy rules and {pilotFreeMode ? 'Free Pilot (0% fee)' : 'applicable commission terms'}.
                      </span>
                    </label>
                    <button
                      type="submit"
                      disabled={submittingQuote}
                      className="w-full min-h-[40px] rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0B110E] text-xs font-bold cursor-pointer"
                    >
                      {submittingQuote ? 'Submitting Quotation...' : 'Submit Quotation to Buyer'}
                    </button>
                  </form>
                ) : !user ? (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="w-full py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-bold cursor-pointer"
                  >
                    Sign in as Verified Seller to Submit a Competitive Quotation
                  </button>
                ) : null}

                {/* Messaging Thread */}
                {authToken && (
                  <div className="space-y-2 pt-3 border-t border-[#E3DDD0] dark:border-[#24342C]">
                    <h4 className="text-xs font-bold flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" /> Request Q&amp;A Thread ({messages.length})
                    </h4>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
                      {messages.map((m) => (
                        <div key={m.id} className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310]">
                          <span className="font-bold">{m.sender_name} ({m.sender_role}): </span>
                          <span>{m.body}</span>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleSendMessage} className="flex gap-2">
                      <input
                        type="text"
                        value={chatMsgBody}
                        onChange={(e) => setChatMsgBody(e.target.value)}
                        placeholder="Ask a specification or delivery question..."
                        className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                      />
                      <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F291E] text-white text-xs font-bold cursor-pointer">
                        Send
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PROJECT PHOENIX OWNER CONTROL CENTER (ADMIN ONLY) */}
      {subTab === 'phoenix' && user?.role === 'admin' && (
        <section className="space-y-6">
          {loadingOwner || !ownerDash ? (
            <div className="py-12 text-center text-sm flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-[#C59B38]" /> Loading Project Phoenix Control Center...
            </div>
          ) : (
            <>
              {/* Live Truthful KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Requests Received', val: ownerDash.kpis.requestsReceived },
                  { label: 'Supplier Matches', val: ownerDash.kpis.matchedSuppliers },
                  { label: 'Quotes Received', val: ownerDash.kpis.quotesReceived },
                  { label: 'Accepted Deals', val: ownerDash.kpis.buyerSellerConnections },
                  { label: 'Verified Deals', val: ownerDash.kpis.completedTransactions },
                  { label: 'Confirmed Revenue', val: `${Math.round(ownerDash.kpis.confirmedRevenueEtb || 0).toLocaleString()} ETB` },
                  { label: 'Pipeline Commission', val: `${Math.round(ownerDash.kpis.potentialCommissionsEtb || 0).toLocaleString()} ETB` },
                  { label: 'Verified Sellers', val: ownerDash.kpis.availableVerifiedSellers },
                  { label: 'Pending Decisions', val: ownerDash.kpis.pendingBuyerDecisions },
                  { label: 'Open Opportunities', val: ownerDash.kpis.outstandingOpportunities },
                  { label: 'Platform Ledger', val: `${Math.round(ownerDash.kpis.totalPlatformLedgerEtb || 0).toLocaleString()} ETB` },
                  { label: 'AI Cost (USD)', val: `$${ownerDash.kpis.aiOperatingCostUsd}` },
                ].map((k) => (
                  <div key={k.label} className="p-3.5 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C]">
                    <p className="text-[10px] uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">{k.label}</p>
                    <p className="font-mono text-base font-extrabold mt-1">{k.val}</p>
                  </div>
                ))}
              </div>

              {/* Opportunities Waiting for the Owner + Self-Operating Executive Director */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-[#131B17] border border-[#C59B38]/45 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold flex items-center gap-2">
                      <Coins className="w-4 h-4 text-[#C59B38]" />
                      <span>OPPORTUNITIES WAITING FOR THE OWNER ({ownerDash.waitingOpportunities.length})</span>
                    </h2>
                    <button
                      type="button"
                      onClick={handleTogglePilotFreeMode}
                      className="px-2.5 py-1 rounded-lg bg-[#0F291E] text-[#E2BC5B] text-[11px] font-mono font-bold cursor-pointer"
                    >
                      {ownerDash.monetization?.pilot_free_mode ? 'Pilot: FREE MODE' : 'Mode: COMMISSION'}
                    </button>
                  </div>
                  {ownerDash.waitingOpportunities.length === 0 ? (
                    <p className="text-xs text-[#5A635D]">No unresolved commercial items waiting.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                      {ownerDash.waitingOpportunities.map((opp) => (
                        <div key={opp.id} className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold">{opp.title}</p>
                            <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D]">{opp.detail}</p>
                          </div>
                          {opp.actionEndpoint.includes('workforce') ? (
                            <button
                              type="button"
                              onClick={() => handleRunWorkforce('supplier_matching')}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F291E] text-white font-semibold shrink-0 cursor-pointer"
                            >
                              Run Match
                            </button>
                          ) : opp.actionEndpoint.includes('/complete') ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await fetch(opp.actionEndpoint, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
                                  body: JSON.stringify({}),
                                });
                                if (r.ok) {
                                  onNotify('Deal marked verified & completed!');
                                  loadOwnerDashboard();
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold shrink-0 cursor-pointer"
                            >
                              Verify Deal
                            </button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Engine 8: Executive Director Command Interface */}
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h2 className="font-display text-base font-bold flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-emerald-600" />
                    <span>Phoenix Executive Director Command</span>
                  </h2>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      'Rank our strongest commercial opportunities and fastest route to commission',
                      'Audit category conversion and ROI',
                      'Prepare tomorrow operating plan',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setExecCommand(preset);
                          handleExecutiveCommand(preset);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38] cursor-pointer"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={execCommand}
                      onChange={(e) => setExecCommand(e.target.value)}
                      placeholder="Give Executive Director an instruction..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                    />
                    <button
                      type="button"
                      disabled={runningExec}
                      onClick={() => handleExecutiveCommand()}
                      className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0B110E] text-xs font-bold cursor-pointer"
                    >
                      {runningExec ? 'Running...' : 'Execute'}
                    </button>
                  </div>
                  {execOutput && (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-400/50 text-xs space-y-1">
                      <p className="font-mono text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-300">
                        {execOutput.actionTaken}{execOutput.requiresAuthorization ? ' · Owner Authorization Suggested' : ''}
                      </p>
                      <p className="leading-relaxed">{execOutput.summary}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Engine 4 Workforce + Engine 5 Distribution Drafts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#C59B38]" />
                      <span>Workforce Queue ({ownerDash.workforceQueue.length})</span>
                    </h3>
                    <button
                      type="button"
                      disabled={runningWorkforce}
                      onClick={() => handleRunWorkforce()}
                      className="px-3 py-1.5 rounded-lg bg-[#0F291E] text-white text-xs font-bold cursor-pointer"
                    >
                      {runningWorkforce ? 'Running...' : 'Run Workforce Cycle'}
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto text-xs">
                    {ownerDash.workforceQueue.map((j) => (
                      <div key={String(j.id)} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] flex justify-between items-center">
                        <div>
                          <span className="font-mono font-bold">{String(j.worker_role)}</span>
                          <p className="text-[11px] text-[#5A635D]">{String(j.result_summary || j.status)}</p>
                        </div>
                        <span className="font-mono text-[10px] uppercase">{String(j.status)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
                  <h3 className="font-display text-base font-bold flex items-center gap-2">
                    <FileCheck2 className="w-4 h-4 text-emerald-600" />
                    <span>Distribution &amp; SEO Assets ({ownerDash.distributionAssets.length})</span>
                  </h3>
                  <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                    {ownerDash.distributionAssets.map((a) => (
                      <div key={String(a.id)} className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold">{String(a.headline_en)}</p>
                          <p className="text-[11px] text-[#5A635D]">{String(a.headline_am)} · {String(a.status)}</p>
                        </div>
                        {a.status !== 'published' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/request-anything/phoenix/distribution/${a.id}/approve`, {
                                method: 'POST',
                                headers: { Authorization: `Bearer ${authToken}` },
                              });
                              onNotify('Distribution asset published.');
                              loadOwnerDashboard();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold shrink-0 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Publish
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
