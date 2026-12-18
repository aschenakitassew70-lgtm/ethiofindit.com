import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  FileText,
  Globe,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

type NavSection = 'overview' | 'requests' | 'suppliers' | 'deals' | 'operations';

interface CommandCenterData {
  activity: {
    buyerRequests: number;
    countriesRepresented: number;
    verifiedSuppliers: number;
    activeOffers: number;
    pendingQuotations: number;
    activeDeals: number;
    completedTransactions: number;
  };
  revenue: {
    forecastRevenue: number;
    pendingCommissions: number;
    approvedCommissions: number;
    invoiceIssued: number;
    actualReceivedRevenue: number;
    refundedRevenue: number;
    netRealizedRevenue: number;
    supplierSubscriptions: number;
    enterpriseSubscriptions: number;
    operatingExpenses: number;
  };
  operations: {
    agentsRegistered: number;
    queuedTasks: number;
    awaitingHumanTasks: number;
    failedTasks: number;
    lastSuccessfulExecution: string | null;
    verificationBacklog: number;
    activeConnectors: number;
  };
  trust: {
    verificationBreakdown: Array<{ verification_level: number; count: number }>;
    disputedDeals: number;
    challengedVerifications: number;
    reviewsCount: number;
  };
  config: Record<string, string>;
}

export function FgcxApp() {
  const [section, setSection] = useState<NavSection>('overview');
  const [lang, setLang] = useState<'en' | 'am'>('en');
  const [notice, setNotice] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [command, setCommand] = useState<CommandCenterData | null>(null);

  const [requests, setRequests] = useState<Array<Record<string, unknown>>>([]);
  const [suppliersData, setSuppliersData] = useState<{
    suppliers: Array<Record<string, unknown>>;
    verifications: Array<Record<string, unknown>>;
    sources: Array<Record<string, unknown>>;
    products: Array<Record<string, unknown>>;
  }>({ suppliers: [], verifications: [], sources: [], products: [] });
  const [dealsData, setDealsData] = useState<{
    rooms: Array<Record<string, unknown>>;
    quotations: Array<Record<string, unknown>>;
    rfqs: Array<Record<string, unknown>>;
  }>({ rooms: [], quotations: [], rfqs: [] });
  const [ordersData, setOrdersData] = useState<{
    orders: Array<Record<string, unknown>>;
    payments: Array<Record<string, unknown>>;
    revenueRecords: Array<Record<string, unknown>>;
  }>({ orders: [], payments: [], revenueRecords: [] });
  const [opsData, setOpsData] = useState<{
    agents: Array<{ key: string; name: string; scope: string; humanApprovalRequiredFor: string }>;
    tasks: Array<Record<string, unknown>>;
    logs: Array<Record<string, unknown>>;
    connections: Array<Record<string, unknown>>;
  }>({ agents: [], tasks: [], logs: [], connections: [] });

  const [matchResults, setMatchResults] = useState<Array<Record<string, unknown>>>([]);
  const [clarificationOutput, setClarificationOutput] = useState<{
    questionsEn: string[];
    questionsAm: string[];
  } | null>(null);

  // Buyer Request Form
  const [reqForm, setReqForm] = useState({
    contactName: '',
    organizationName: '',
    email: '',
    phone: '',
    naturalLanguagePrompt: '',
    category: 'Commercial Coffee & Agro-Processing Equipment',
    quantity: '2',
    budgetAmount: '',
    budgetCurrency: 'ETB',
    destinationCountry: 'Ethiopia',
    destinationCity: 'Addis Ababa',
    deliveryRequirements: '',
    qualityRequirements: '',
    warrantyRequirements: '',
    installationRequirements: '',
    consentToShareWithSuppliers: false,
  });

  // Supplier Onboarding Form
  const [supForm, setSupForm] = useState({
    legalName: '',
    supplierType: 'manufacturer',
    country: 'Ethiopia',
    city: 'Addis Ababa',
    contactEmail: '',
    contactPhone: '',
  });
  const [verifyDraft, setVerifyDraft] = useState({
    supplierId: '',
    targetLevel: '3',
    verifiedBy: 'Compliance Officer',
    evidenceSummary: '',
    evidenceReference: '',
  });
  const [prodDraft, setProdDraft] = useState({
    supplierId: '',
    title: '',
    unitPrice: '',
    currency: 'ETB',
    moq: '1',
    leadTimeDays: '14',
    warrantyMonths: '12',
  });

  // API Client Creation
  const [apiPartnerName, setApiPartnerName] = useState('');
  const [issuedApiKey, setIssuedApiKey] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cmdRes, reqRes, supRes, dealRes, ordRes, agRes, intRes] = await Promise.all([
        fetch('/api/fgcx/command-center'),
        fetch('/api/fgcx/requests'),
        fetch('/api/fgcx/suppliers'),
        fetch('/api/fgcx/deal-rooms'),
        fetch('/api/fgcx/orders'),
        fetch('/api/fgcx/agents'),
        fetch('/api/fgcx/integrations'),
      ]);
      if (cmdRes.ok) setCommand(await cmdRes.json());
      if (reqRes.ok) setRequests((await reqRes.json()).requests || []);
      if (supRes.ok) setSuppliersData(await supRes.json());
      if (dealRes.ok) setDealsData(await dealRes.json());
      if (ordRes.ok) setOrdersData(await ordRes.json());
      const agJson = agRes.ok ? await agRes.json() : {};
      const intJson = intRes.ok ? await intRes.json() : {};
      setOpsData({
        agents: agJson.agents || [],
        tasks: agJson.tasks || [],
        logs: agJson.logs || [],
        connections: intJson.connections || [],
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgcx/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...reqForm,
        language: lang,
        quantity: Number(reqForm.quantity),
        budgetAmount: reqForm.budgetAmount ? Number(reqForm.budgetAmount) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Could not submit requirement.');
      return;
    }
    setClarificationOutput({
      questionsEn: data.clarification?.questionsEn || [],
      questionsAm: data.clarification?.questionsAm || [],
    });
    setNotice(`Structured requirement ${data.request.request_ref} recorded with buyer consent.`);
    setReqForm((f) => ({ ...f, naturalLanguagePrompt: '', budgetAmount: '', consentToShareWithSuppliers: false }));
    await loadAll();
  }

  async function handleRunMatch(requestId: number) {
    const res = await fetch(`/api/fgcx/requests/${requestId}/match`, { method: 'POST' });
    const data = await res.json();
    setMatchResults(data.offers || []);
    setNotice(`Evaluated ${data.offers?.length || 0} transparent offers using 30/25/20/15/10 scoring.`);
    await loadAll();
  }

  async function handleRegisterSupplier(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgcx/suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(supForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Supplier registration failed.');
      return;
    }
    setNotice(`Registered supplier ${data.supplier.uid} at Level 0 pending verification.`);
    setSupForm({ legalName: '', supplierType: 'manufacturer', country: 'Ethiopia', city: 'Addis Ababa', contactEmail: '', contactPhone: '' });
    await loadAll();
  }

  async function handleVerifySupplier(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyDraft.supplierId) return;
    const res = await fetch(`/api/fgcx/suppliers/${verifyDraft.supplierId}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetLevel: Number(verifyDraft.targetLevel),
        verifiedBy: verifyDraft.verifiedBy,
        evidenceSummary: verifyDraft.evidenceSummary,
        evidenceReference: verifyDraft.evidenceReference,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Verification update failed.');
      return;
    }
    setNotice(`Updated supplier verification to Level ${verifyDraft.targetLevel} with recorded evidence.`);
    setVerifyDraft((v) => ({ ...v, evidenceSummary: '', evidenceReference: '' }));
    await loadAll();
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!prodDraft.supplierId) return;
    const res = await fetch(`/api/fgcx/suppliers/${prodDraft.supplierId}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: prodDraft.title,
        unitPrice: Number(prodDraft.unitPrice),
        currency: prodDraft.currency,
        moq: Number(prodDraft.moq),
        leadTimeDays: Number(prodDraft.leadTimeDays),
        warrantyMonths: Number(prodDraft.warrantyMonths),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'Adding catalog offer failed.');
      return;
    }
    setNotice(`Catalog SKU ${data.product.uid} published under permitted source registry.`);
    setProdDraft((p) => ({ ...p, title: '', unitPrice: '' }));
    await loadAll();
  }

  async function handleProcessQueue() {
    const res = await fetch('/api/fgcx/agents/process-queue', { method: 'POST' });
    const data = await res.json();
    setNotice(`Durable worker processed ${data.processed || 0} queued agent tasks.`);
    await loadAll();
  }

  async function handleIssueApiKey(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgcx/integrations/api-clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partnerName: apiPartnerName,
        scopes: ['catalog:read', 'requests:write', 'orders:read'],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || 'API key issuance failed.');
      return;
    }
    setIssuedApiKey(data.apiKey);
    setApiPartnerName('');
    setNotice(`Scoped AI-to-AI API key issued for ${data.connectionUid}. Copy it once now.`);
    await loadAll();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#overview" onClick={(e) => { e.preventDefault(); setSection('overview'); }} className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            FINDIT Exchange
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { id: 'overview', label: lang === 'am' ? 'አጠቃላይ እይታ' : 'Overview' },
              { id: 'requests', label: lang === 'am' ? 'ፍላጎቶች' : 'Requests' },
              { id: 'suppliers', label: lang === 'am' ? 'አቅራቢዎች' : 'Suppliers' },
              { id: 'deals', label: lang === 'am' ? 'ስምምነቶች' : 'Deal Rooms' },
              { id: 'operations', label: lang === 'am' ? 'ገቢና ወኪሎች' : 'Revenue & Agents' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id as NavSection)}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 cursor-pointer ${
                  section === item.id ? 'text-slate-900 underline underline-offset-4' : 'hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setSection('requests')}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'am' ? 'አዲስ ትዕዛዝ ይጠይቁ' : 'Submit Request'}
          </button>
        </div>
      </header>

      {/* Workspace Utility Strip below Header */}
      <div className="bg-slate-100 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span>Demand-to-Deal Infrastructure</span>
            <span aria-hidden="true">·</span>
            <span>Pilot Category: {command?.config.pilot_category || 'Commercial Coffee & Agro-Processing Equipment'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Zero-Budget Guard: {command?.config.zero_budget_mode === 'true' ? 'Enabled' : 'Standard'}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'am' : 'en')}
              className="px-3 py-1 bg-white border border-slate-200 rounded-md text-slate-800 font-medium whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 inline mr-1.5" />
              {lang === 'en' ? 'Switch to አማርኛ' : 'Switch to English'}
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-3 py-1 bg-white border border-slate-200 rounded-md text-slate-800 font-medium whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 inline mr-1.5" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {notice && (
        <div className="max-w-7xl mx-auto px-6 pt-4">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-800 flex items-center justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-slate-500 hover:text-slate-900 font-medium cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* SECTION: OVERVIEW COMMAND CENTER */}
        {section === 'overview' && (
          <section className="space-y-8">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {lang === 'am' ? 'FINDIT ዓለም አቀፍ የንግድ ልውውጥ ማዕከል' : 'Global Commerce Exchange Command Center'}
              </h1>
              <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                Verified operational counters computed strictly from recorded requests, supplier verifications, deal rooms, settled payments, and audit logs.
              </p>
            </div>

            {loading && !command ? (
              <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-slate-500">Loading operational telemetry...</div>
            ) : command ? (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { k: 'Buyer Requests', v: command.activity.buyerRequests },
                    { k: 'Verified Suppliers', v: command.activity.verifiedSuppliers },
                    { k: 'Active Offers / Quotes', v: `${command.activity.activeOffers} / ${command.activity.pendingQuotations}` },
                    { k: 'Completed Orders', v: command.activity.completedTransactions },
                    { k: 'Net Realized Revenue', v: `${command.revenue.netRealizedRevenue.toLocaleString()} ETB` },
                    { k: 'Pending Commissions', v: `${command.revenue.pendingCommissions.toLocaleString()} ETB` },
                    { k: 'Agents Registered', v: command.operations.agentsRegistered },
                    { k: 'Disputed Deals', v: command.trust.disputedDeals },
                  ].map((item) => (
                    <div key={item.k} className="bg-white border border-slate-200 rounded-lg p-4">
                      <p className="text-xs text-slate-500">{item.k}</p>
                      <p className="text-xl font-semibold tabular-nums text-slate-900 mt-1">{item.v}</p>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-slate-600" />
                      <span>Global Market Activity</span>
                    </h2>
                    <dl className="divide-y divide-slate-100 text-xs">
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Countries Represented</dt><dd className="tabular-nums font-medium">{command.activity.countriesRepresented}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Active Deal Rooms</dt><dd className="tabular-nums font-medium">{command.activity.activeDeals}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Active Connectors</dt><dd className="tabular-nums font-medium">{command.operations.activeConnectors}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Verification Backlog</dt><dd className="tabular-nums font-medium">{command.operations.verificationBacklog}</dd></div>
                    </dl>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-slate-600" />
                      <span>Revenue Separation</span>
                    </h2>
                    <dl className="divide-y divide-slate-100 text-xs">
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Forecast Revenue</dt><dd className="tabular-nums font-medium">{command.revenue.forecastRevenue.toLocaleString()} ETB</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Approved Commissions</dt><dd className="tabular-nums font-medium">{command.revenue.approvedCommissions.toLocaleString()} ETB</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Actual Received Revenue</dt><dd className="tabular-nums font-semibold text-emerald-700">{command.revenue.actualReceivedRevenue.toLocaleString()} ETB</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Refunded Revenue</dt><dd className="tabular-nums font-medium text-red-700">{command.revenue.refundedRevenue.toLocaleString()} ETB</dd></div>
                    </dl>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
                    <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-slate-600" />
                      <span>Trust &amp; Queue Health</span>
                    </h2>
                    <dl className="divide-y divide-slate-100 text-xs">
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Queued Tasks</dt><dd className="tabular-nums font-medium">{command.operations.queuedTasks}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Awaiting Human Approval</dt><dd className="tabular-nums font-medium">{command.operations.awaitingHumanTasks}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Challenged Verifications</dt><dd className="tabular-nums font-medium">{command.trust.challengedVerifications}</dd></div>
                      <div className="py-2 flex justify-between"><dt className="text-slate-500">Last Agent Run</dt><dd className="tabular-nums font-medium">{command.operations.lastSuccessfulExecution || 'None yet'}</dd></div>
                    </dl>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        )}

        {/* SECTION: UNIVERSAL BUYER REQUEST ENGINE */}
        {section === 'requests' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleSubmitRequest} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {lang === 'am' ? 'ሁለገብ የገዢ ፍላጎት ማስገቢያ' : 'Universal Buyer Requirement Intake'}
                </h2>
                <p className="text-xs text-slate-600">
                  Converts English or Amharic requests into structured technical specifications and flags missing warranty, delivery, or standard requirements.
                </p>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <input required value={reqForm.contactName} onChange={(e) => setReqForm({ ...reqForm, contactName: e.target.value })} placeholder="Contact Name *" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input required type="email" value={reqForm.email} onChange={(e) => setReqForm({ ...reqForm, email: e.target.value })} placeholder="Business Email *" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input value={reqForm.organizationName} onChange={(e) => setReqForm({ ...reqForm, organizationName: e.target.value })} placeholder="Company / Organization" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input value={reqForm.destinationCity} onChange={(e) => setReqForm({ ...reqForm, destinationCity: e.target.value })} placeholder="Destination City" className="px-3 py-2 border border-slate-200 rounded-md" />
                </div>

                <textarea
                  required
                  rows={3}
                  value={reqForm.naturalLanguagePrompt}
                  onChange={(e) => setReqForm({ ...reqForm, naturalLanguagePrompt: e.target.value })}
                  placeholder={lang === 'am' ? 'የሚፈልጉትን እቃ መጠን፣ ሃይል (V/KW) እና መስፈርት ይግለጹ...' : 'Describe equipment, capacity, power specs (e.g., 15kg Commercial Coffee Roaster 380V 3-phase)...'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-md text-xs"
                />

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <input type="number" min={1} value={reqForm.quantity} onChange={(e) => setReqForm({ ...reqForm, quantity: e.target.value })} placeholder="Qty" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input type="number" value={reqForm.budgetAmount} onChange={(e) => setReqForm({ ...reqForm, budgetAmount: e.target.value })} placeholder="Budget" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <select value={reqForm.budgetCurrency} onChange={(e) => setReqForm({ ...reqForm, budgetCurrency: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-md">
                    <option value="ETB">ETB</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <input value={reqForm.deliveryRequirements} onChange={(e) => setReqForm({ ...reqForm, deliveryRequirements: e.target.value })} placeholder="Delivery / Incoterms" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input value={reqForm.warrantyRequirements} onChange={(e) => setReqForm({ ...reqForm, warrantyRequirements: e.target.value })} placeholder="Warranty Terms" className="px-3 py-2 border border-slate-200 rounded-md" />
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                  <input type="checkbox" checked={reqForm.consentToShareWithSuppliers} onChange={(e) => setReqForm({ ...reqForm, consentToShareWithSuppliers: e.target.checked })} required className="mt-0.5" />
                  <span>I consent to share this structured requirement with verified suppliers solely to obtain comparable quotations.</span>
                </label>

                <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-md text-xs font-semibold hover:bg-slate-800 cursor-pointer">
                  Validate &amp; Create Structured Request
                </button>

                {clarificationOutput && clarificationOutput.questionsEn.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 text-xs space-y-1.5">
                    <p className="font-semibold text-amber-700">Clarification Items Detected:</p>
                    {(lang === 'am' ? clarificationOutput.questionsAm : clarificationOutput.questionsEn).map((q, i) => (
                      <p key={i} className="text-slate-600">{i + 1}. {q}</p>
                    ))}
                  </div>
                )}
              </form>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">Recorded Buyer Requirements ({requests.length})</h2>
                {requests.length === 0 ? (
                  <p className="text-xs text-slate-500">No buyer requests submitted yet. Use the intake form to create your first structured requirement.</p>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {requests.map((r) => (
                      <div key={String(r.id)} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-slate-500 tabular-nums">
                            <span className="font-mono font-semibold text-slate-900">{String(r.request_ref)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{String(r.status)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{String(r.clarification_status)}</span>
                          </div>
                          <p className="font-medium text-slate-900">{String(r.natural_language_prompt)}</p>
                          <p className="text-slate-500">
                            Qty {Number(r.quantity)} · {String(r.destination_city)}, {String(r.destination_country)} · {r.budget_amount ? `${Number(r.budget_amount).toLocaleString()} ${String(r.budget_currency)}` : 'Budget pending'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleRunMatch(Number(r.id))}
                          className="px-3.5 py-2 border border-slate-300 rounded-md font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Run 5-Factor Match
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {matchResults.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <h3 className="text-sm font-semibold text-slate-900">Transparent Match Evaluation (30% Spec · 25% Cost · 20% Trust · 15% Delivery · 10% Warranty)</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2 pr-3">Supplier &amp; Product</th>
                            <th className="py-2 pr-3">Trust / Level</th>
                            <th className="py-2 pr-3">Est. Landed Cost</th>
                            <th className="py-2 text-right">Overall Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {matchResults.map((m) => (
                            <tr key={String(m.uid)}>
                              <td className="py-2.5 pr-3">
                                <p className="font-medium text-slate-900">{String(m.product_title)}</p>
                                <p className="text-slate-500">{String(m.supplier_name)}</p>
                              </td>
                              <td className="py-2.5 pr-3 tabular-nums">L{String(m.verification_level)} ({String(m.supplier_trust_score)}/100)</td>
                              <td className="py-2.5 pr-3 tabular-nums">{Number(m.estimated_landed_cost).toLocaleString()} {String(m.landed_cost_currency)} ({String(m.shipping_tax_status)})</td>
                              <td className="py-2.5 text-right font-mono font-semibold">{String(m.overall_match_score)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* SECTION: SUPPLIERS & MULTI-LEVEL VERIFICATION */}
        {section === 'suppliers' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleRegisterSupplier} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-slate-900">1. Register Supplier (Level 0)</h2>
                <input required value={supForm.legalName} onChange={(e) => setSupForm({ ...supForm, legalName: e.target.value })} placeholder="Legal Business Name *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
                <select value={supForm.supplierType} onChange={(e) => setSupForm({ ...supForm, supplierType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option value="manufacturer">Manufacturer</option>
                  <option value="wholesaler">Wholesaler</option>
                  <option value="distributor">Distributor</option>
                  <option value="reseller">Reseller</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input value={supForm.country} onChange={(e) => setSupForm({ ...supForm, country: e.target.value })} placeholder="Country" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input value={supForm.city} onChange={(e) => setSupForm({ ...supForm, city: e.target.value })} placeholder="City" className="px-3 py-2 border border-slate-200 rounded-md" />
                </div>
                <input value={supForm.contactEmail} onChange={(e) => setSupForm({ ...supForm, contactEmail: e.target.value })} placeholder="Official Email" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
                <button type="submit" className="w-full py-2 bg-slate-900 text-white rounded-md font-semibold cursor-pointer">Onboard Supplier</button>
              </form>

              <form onSubmit={handleVerifySupplier} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-slate-900">2. Evidence-Backed Verification (L1–L5)</h2>
                <select required value={verifyDraft.supplierId} onChange={(e) => setVerifyDraft({ ...verifyDraft, supplierId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option value="">Select Supplier...</option>
                  {suppliersData.suppliers.map((s) => (
                    <option key={String(s.id)} value={String(s.id)}>{String(s.legal_name)} (L{String(s.verification_level)})</option>
                  ))}
                </select>
                <select value={verifyDraft.targetLevel} onChange={(e) => setVerifyDraft({ ...verifyDraft, targetLevel: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option value="1">Level 1 — Contact Method Checked</option>
                  <option value="2">Level 2 — Business Identity Checked</option>
                  <option value="3">Level 3 — Business Registration Reviewed</option>
                  <option value="4">Level 4 — Product Auth &amp; Inventory Reviewed</option>
                  <option value="5">Level 5 — Verified Fulfillment History</option>
                </select>
                <input required value={verifyDraft.verifiedBy} onChange={(e) => setVerifyDraft({ ...verifyDraft, verifiedBy: e.target.value })} placeholder="Reviewer Full Name *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
                <input required value={verifyDraft.evidenceSummary} onChange={(e) => setVerifyDraft({ ...verifyDraft, evidenceSummary: e.target.value })} placeholder="Actual Evidence Examined *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
                <button type="submit" className="w-full py-2 border border-slate-900 text-slate-900 rounded-md font-semibold cursor-pointer">Record Verification Evidence</button>
              </form>

              <form onSubmit={handleAddProduct} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-slate-900">3. Publish Authorized Catalog Offer</h2>
                <select required value={prodDraft.supplierId} onChange={(e) => setProdDraft({ ...prodDraft, supplierId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                  <option value="">Select Supplier...</option>
                  {suppliersData.suppliers.map((s) => (
                    <option key={String(s.id)} value={String(s.id)}>{String(s.legal_name)}</option>
                  ))}
                </select>
                <input required value={prodDraft.title} onChange={(e) => setProdDraft({ ...prodDraft, title: e.target.value })} placeholder="Product Title & Model *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
                <div className="grid grid-cols-2 gap-2">
                  <input required type="number" value={prodDraft.unitPrice} onChange={(e) => setProdDraft({ ...prodDraft, unitPrice: e.target.value })} placeholder="Unit Price *" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <select value={prodDraft.currency} onChange={(e) => setProdDraft({ ...prodDraft, currency: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-md">
                    <option value="ETB">ETB</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" value={prodDraft.leadTimeDays} onChange={(e) => setProdDraft({ ...prodDraft, leadTimeDays: e.target.value })} placeholder="Lead Days" className="px-3 py-2 border border-slate-200 rounded-md" />
                  <input type="number" value={prodDraft.warrantyMonths} onChange={(e) => setProdDraft({ ...prodDraft, warrantyMonths: e.target.value })} placeholder="Warranty Months" className="px-3 py-2 border border-slate-200 rounded-md" />
                </div>
                <button type="submit" className="w-full py-2 border border-slate-300 text-slate-900 rounded-md font-semibold cursor-pointer">Add Product Offer</button>
              </form>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">Permitted Discovery Connectors ({suppliersData.sources.length}) &amp; Verified Registry ({suppliersData.suppliers.length})</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Supplier</th>
                      <th className="py-2 pr-3">Type</th>
                      <th className="py-2 pr-3">Location</th>
                      <th className="py-2 pr-3">Verification Tier</th>
                      <th className="py-2 text-right">SKUs</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {suppliersData.suppliers.map((s) => (
                      <tr key={String(s.id)}>
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{String(s.legal_name)}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{String(s.supplier_type)}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{String(s.city)}, {String(s.country)}</td>
                        <td className="py-2.5 pr-3 tabular-nums">Level {String(s.verification_level)} / 5</td>
                        <td className="py-2.5 text-right tabular-nums">{String(s.products_count || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* SECTION: DEAL ROOMS, QUOTATIONS & ORDERS */}
        {section === 'deals' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-slate-600" />
                  <span>Active Deal Rooms ({dealsData.rooms.length}) &amp; Quotations ({dealsData.quotations.length})</span>
                </h2>
                {dealsData.rooms.length === 0 ? (
                  <p className="text-xs text-slate-500">No deal rooms active yet. Issue an RFQ and approve a supplier quotation to open a secure deal workspace.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {dealsData.rooms.map((rm) => (
                      <div key={String(rm.id)} className="py-3 flex justify-between gap-3">
                        <div>
                          <p className="font-mono font-semibold text-slate-900">{String(rm.room_ref)} · {String(rm.milestone_status)}</p>
                          <p className="text-slate-600">{String(rm.buyer_name)} ↔ {String(rm.supplier_name)}</p>
                        </div>
                        <span className="tabular-nums text-slate-500">{rm.buyer_approved ? 'Buyer Approved' : 'Draft'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-slate-600" />
                  <span>Orders &amp; Payment Reconciliation ({ordersData.orders.length})</span>
                </h2>
                {ordersData.orders.length === 0 ? (
                  <p className="text-xs text-slate-500">No confirmed commercial orders yet. Only verified settlement evidence can mark an order paid.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {ordersData.orders.map((o) => (
                      <div key={String(o.id)} className="py-3 flex justify-between gap-3">
                        <div>
                          <p className="font-mono font-semibold">{String(o.order_ref)} · {String(o.order_status)}</p>
                          <p className="text-slate-600">{String(o.supplier_name)} · Payment: {String(o.payment_status)}</p>
                        </div>
                        <span className="font-mono font-semibold tabular-nums">{Number(o.total_amount).toLocaleString()} {String(o.currency)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* SECTION: 15-AGENT WORKFORCE, REVENUE & AI-TO-AI API KEYS */}
        {section === 'operations' && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900">15-Agent Autonomous Workforce &amp; Queue ({opsData.tasks.length})</h2>
                  <button type="button" onClick={() => void handleProcessQueue()} className="px-3.5 py-1.5 bg-slate-900 text-white rounded-md text-xs font-semibold cursor-pointer">
                    Run Worker Cycle
                  </button>
                </div>
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
                  {opsData.agents.map((ag) => (
                    <div key={ag.key} className="py-2.5 flex justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{ag.name}</p>
                        <p className="text-slate-500">{ag.scope}</p>
                      </div>
                      <span className="text-slate-500 text-right shrink-0">{ag.humanApprovalRequiredFor}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-slate-600" />
                  <span>AI-to-AI Scoped Commerce API Clients ({opsData.connections.length})</span>
                </h2>
                <form onSubmit={handleIssueApiKey} className="flex gap-2 text-xs">
                  <input required value={apiPartnerName} onChange={(e) => setApiPartnerName(e.target.value)} placeholder="External Agent or Partner Org *" className="flex-1 px-3 py-2 border border-slate-200 rounded-md" />
                  <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-md font-semibold whitespace-nowrap cursor-pointer">Issue Scoped Key</button>
                </form>
                {issuedApiKey && (
                  <div className="p-3 bg-slate-100 border border-slate-200 rounded-md font-mono text-xs break-all">
                    Issued Key (shown once): {issuedApiKey}
                  </div>
                )}
                <div className="divide-y divide-slate-100 text-xs">
                  {opsData.connections.map((c) => (
                    <div key={String(c.connection_uid)} className="py-2.5 flex justify-between gap-2">
                      <div>
                        <p className="font-medium text-slate-900">{String(c.partner_name)}</p>
                        <p className="font-mono text-slate-500">{String(c.scopes_json)}</p>
                      </div>
                      <span className="tabular-nums text-slate-600">{String(c.rate_limit_per_min)} req/min</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
