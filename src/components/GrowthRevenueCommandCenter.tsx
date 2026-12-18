import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bot,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  Lock,
  Mail,
  Megaphone,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatMoney, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type { Category, CurrencyCode, MarketplaceUser, Product } from '../types/marketplace';

interface GrowthRevenueCommandCenterProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAdminLogin: () => void;
  onBackToMarketplace: () => void;
  onNotify: (msg: string) => void;
}

type CommandTab =
  | 'overview'
  | 'launch'
  | 'four-agents'
  | 'seo'
  | 'sponsors'
  | 'packages'
  | 'outreach'
  | 'studio'
  | 'monetization'
  | 'workforce';


const SPONSOR_SECTORS = [
  'All',
  'Telecommunications & Mobile Money',
  'Banks & Financial Institutions',
  'Smartphone Distributors & Electronics',
  'Vehicle & Motorcycle Dealers',
  'Real Estate & Construction',
  'Travel, Aviation & Hospitality',
  'Universities & Educational Institutions',
  'Importers, Exporters & Wholesalers',
  'Solar & Industrial Equipment',
  'Fashion and beauty brands',
  'Software, SaaS & B2B Services',
  'Inbound Sponsor Inquiry',
];

const STUDIO_CHANNELS = [
  { id: 'facebook', label: 'Facebook Campaign' },
  { id: 'instagram', label: 'Instagram Carousel' },
  { id: 'tiktok_script', label: 'TikTok 30s Script' },
  { id: 'youtube_shorts', label: 'YouTube Shorts' },
  { id: 'product_ad', label: 'Product Ad Copy' },
  { id: 'banner_copy', label: 'Banner Copy' },
  { id: 'business_intro', label: 'Sponsor Intro' },
  { id: 'seo_article', label: 'SEO Article' },
  { id: 'email_campaign', label: 'Email Newsletter' },
  { id: 'weekly_calendar', label: '7-Day Calendar' },
] as const;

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

export function GrowthRevenueCommandCenter({
  user,
  authToken,
  categories,
  products,
  currency,
  rates,
  onOpenAdminLogin,
  onBackToMarketplace,
  onNotify,
}: GrowthRevenueCommandCenterProps) {
  const [tab, setTab] = useState<CommandTab>('overview');
  const [loading, setLoading] = useState(false);

  // Overview state
  const [overview, setOverview] = useState<any>(null);
  const [receipts, setReceipts] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);

  // Traffic & SEO state
  const [seoReport, setSeoReport] = useState<any>(null);
  const [guideCat, setGuideCat] = useState('electronics-gadgets');
  const [guideCity, setGuideCity] = useState('Addis Ababa');
  const [guideKeyword, setGuideKeyword] = useState('');
  const [generatingGuide, setGeneratingGuide] = useState(false);

  // Sponsor CRM state
  const [prospects, setProspects] = useState<any[]>([]);
  const [sectorFilter, setSectorFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchCrm, setSearchCrm] = useState('');
  const [discoverSector, setDiscoverSector] = useState('Banks and financial institutions');
  const [discoverCountry, setDiscoverCountry] = useState('Ethiopia');
  const [discovering, setDiscovering] = useState(false);
  const [showAddProspect, setShowAddProspect] = useState(false);
  const [newCompany, setNewCompany] = useState('');
  const [newWebsite, setNewWebsite] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSector, setNewSector] = useState('Telecommunications & Mobile Money');
  const [newCountry, setNewCountry] = useState('Ethiopia');
  const [newOpp, setNewOpp] = useState('');
  const [editingProspect, setEditingProspect] = useState<Record<number, { email: string; notes: string }>>({});

  // Packages & Invoices state
  const [packages, setPackages] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [pkgEdits, setPkgEdits] = useState<Record<string, { price_etb: string; price_usd: string; duration_days: string; inventory_slots: string }>>({});
  const [invCompany, setInvCompany] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invPkgSlug, setInvPkgSlug] = useState('growth');
  const [invMethod, setInvMethod] = useState('telebirr_or_bank');
  const [invProspectId, setInvProspectId] = useState<number | null>(null);
  const [payRefByInv, setPayRefByInv] = useState<Record<number, string>>({});

  // Outreach Approval state
  const [outreachEdits, setOutreachEdits] = useState<Record<number, { email: string; subject: string; body: string }>>({});
  const [mailtoLinks, setMailtoLinks] = useState<Record<number, string>>({});

  // Marketing Studio state
  const [studioAssets, setStudioAssets] = useState<any[]>([]);
  const [studioChannel, setStudioChannel] = useState<string>('facebook');
  const [studioLang, setStudioLang] = useState<'en' | 'am' | 'bilingual'>('bilingual');
  const [studioProductId, setStudioProductId] = useState<string>('');
  const [studioTopic, setStudioTopic] = useState('');
  const [generatingAsset, setGeneratingAsset] = useState(false);
  const [assetEdits, setAssetEdits] = useState<Record<number, { title: string; body: string }>>({});

  // Workforce & Controls state
  const [agents, setAgents] = useState<any[]>([]);
  const [schedulerLogs, setSchedulerLogs] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [automationState, setAutomationState] = useState<any>(null);
  const [dailyEmailCapInput, setDailyEmailCapInput] = useState('15');
  const [maxAiRunsInput, setMaxAiRunsInput] = useState('40');
  const [runningCadence, setRunningCadence] = useState<string | null>(null);

  // First Money Engine & 4-Agent Control Center state
  const [myRevenue, setMyRevenue] = useState<any>(null);
  const [launchPlan, setLaunchPlan] = useState<any>(null);
  const [merchantOpportunities, setMerchantOpportunities] = useState<any>(null);
  const [fourAgents, setFourAgents] = useState<any>(null);
  const [fourAgentTestResults, setFourAgentTestResults] = useState<Record<string, any>>({});
  const [testingAgent, setTestingAgent] = useState<string | null>(null);
  const [runningFourAgent, setRunningFourAgent] = useState<string | null>(null);
  const [activeSeoAudit, setActiveSeoAudit] = useState<any>(null);
  const [activeTinyFishReport, setActiveTinyFishReport] = useState<any>(null);
  const [budgetInputs, setBudgetInputs] = useState<Record<string, string>>({});
  const [selectedApolloSector, setSelectedApolloSector] = useState('Electronics & Mobile Distributors');
  const [inviteTargetCity, setInviteTargetCity] = useState('Addis Ababa');
  const [inviteTargetTopic, setInviteTargetTopic] = useState('Verified Storefront & Lead Growth');
  const [preparingInviteFor, setPreparingInviteFor] = useState<string | null>(null);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);
  const [settlingCommissionId, setSettlingCommissionId] = useState<number | null>(null);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken || ''}`,
    }),
    [authToken]
  );

  const loadAll = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoading(true);
    try {
      const h = { Authorization: `Bearer ${authToken}` };
      const [ovRes, seoRes, spRes, pkRes, invRes, stRes, wfRes, faRes] = await Promise.all([
        fetch('/api/admin/growth-command/overview', { headers: h }),
        fetch('/api/admin/growth-command/seo-traffic', { headers: h }),
        fetch('/api/admin/growth-command/sponsors', { headers: h }),
        fetch('/api/admin/growth-command/packages', { headers: h }),
        fetch('/api/admin/growth-command/invoices', { headers: h }),
        fetch('/api/admin/growth-command/studio', { headers: h }),
        fetch('/api/admin/growth-command/workforce', { headers: h }),
        fetch('/api/admin/four-agents/overview', { headers: h }),
      ]);

      if (ovRes.ok) {
        const d = await ovRes.json();
        setOverview(d.overview || null);
        setMyRevenue(d.myRevenue || null);
        setLaunchPlan(d.launchPlan || null);
        setMerchantOpportunities(d.merchantOpportunities || null);
        setReceipts(d.monetizationReceipts || []);
        setInquiries(d.sponsorInquiries || []);
      }
      if (faRes && faRes.ok) {
        const d = await faRes.json();
        setFourAgents(d);
        const bMap: Record<string, string> = {};
        for (const cfg of d.configs || []) {
          bMap[cfg.agent_key] = String(cfg.budget_limit_usd || 0);
        }
        setBudgetInputs(bMap);
      }
      if (seoRes.ok) {
        const d = await seoRes.json();
        setSeoReport(d.report || null);
      }
      if (spRes.ok) {
        const d = await spRes.json();
        setProspects(d.prospects || []);
      }
      if (pkRes.ok) {
        const d = await pkRes.json();
        const rows = d.packages || [];
        setPackages(rows);
        const map: Record<string, any> = {};
        for (const p of rows) {
          map[p.slug] = {
            price_etb: String(p.price_etb),
            price_usd: String(p.price_usd),
            duration_days: String(p.duration_days),
            inventory_slots: String(p.inventory_slots),
          };
        }
        setPkgEdits(map);
      }
      if (invRes.ok) {
        const d = await invRes.json();
        setInvoices(d.invoices || []);
      }
      if (stRes.ok) {
        const d = await stRes.json();
        setStudioAssets(d.assets || []);
      }
      if (wfRes.ok) {
        const d = await wfRes.json();
        setAgents(d.agents || []);
        setSchedulerLogs(d.schedulerLogs || []);
        setAuditLogs(d.auditLogs || []);
        setAutomationState(d.automationState || null);
        if (d.automationState) {
          setDailyEmailCapInput(String(d.automationState.dailyEmailCap || 15));
          setMaxAiRunsInput(String(d.automationState.maxDailyAiRuns || 40));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const reloadSponsors = useCallback(async () => {
    if (!authToken) return;
    const params = new URLSearchParams();
    if (sectorFilter !== 'All') params.set('sector', sectorFilter);
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (searchCrm.trim()) params.set('q', searchCrm.trim());
    const r = await fetch(`/api/admin/growth-command/sponsors?${params.toString()}`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (r.ok) {
      const d = await r.json();
      setProspects(d.prospects || []);
    }
  }, [authToken, sectorFilter, statusFilter, searchCrm]);

  useEffect(() => {
    if (user?.role === 'admin' && authToken) {
      reloadSponsors();
    }
  }, [reloadSponsors, user?.role, authToken]);

  if (!user || user.role !== 'admin') {
    return (
      <section className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-[#0F291E] text-[#E2BC5B] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            FINDIT AI Growth &amp; Revenue Command Center
          </h1>
          <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
            Administrator sign-in is required to view real platform telemetry, sponsor CRM, revenue ledgers, and AI workforce controls.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAdminLogin}
              className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
            >
              Open Admin Console Sign-In
            </button>
            <button
              type="button"
              onClick={onBackToMarketplace}
              className="px-4 py-2.5 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
            >
              Return to Marketplace
            </button>
          </div>
        </div>
      </section>
    );
  }

  async function handleVerifyReceipt(id: number) {
    const res = await fetch(`/api/admin/growth-command/receipts/${id}/verify`, {
      method: 'POST',
      headers: authHeaders(),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not verify receipt.');
      return;
    }
    onNotify(`Verified receipt ${d.receiptRef || id} and recorded in revenue ledger.`);
    loadAll();
  }

  async function handleVerifyPendingPayment(item: any) {
    setVerifyingPaymentId(`${item.kind}-${item.id}`);
    try {
      let res: Response;
      if (item.kind === 'order') {
        res = await fetch(`/api/orders/${item.id}/status`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ payment_status: 'paid' }),
        });
      } else if (item.kind === 'subscription') {
        res = await fetch(`/api/admin/subscription-requests/${item.id}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ status: 'approved' }),
        });
      } else if (item.kind === 'promotion') {
        res = await fetch(`/api/admin/promotions/${item.id}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ status: 'active' }),
        });
      } else if (item.kind === 'lead_pack') {
        res = await fetch(`/api/admin/lead-purchases/${item.id}`, {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ status: 'verified_paid' }),
        });
      } else if (item.kind === 'monetization_receipt') {
        res = await fetch(`/api/admin/growth-command/receipts/${item.id}/verify`, {
          method: 'POST',
          headers: authHeaders(),
        });
      } else if (item.kind === 'sponsor_invoice') {
        const ref = item.paymentReference || `SP-VERIFIED-${Date.now().toString().slice(-4)}`;
        res = await fetch(`/api/admin/growth-command/invoices/${item.id}/mark-paid`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ paymentReference: ref }),
        });
      } else {
        return;
      }
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Failed to verify payment.');
        return;
      }
      onNotify(`Payment verified for ${item.label} (${item.partyName || item.refCode}) and credited to revenue ledger.`);
      loadAll();
    } finally {
      setVerifyingPaymentId(null);
    }
  }

  async function handleSettleReferralCommission(id: number) {
    setSettlingCommissionId(id);
    try {
      const res = await fetch(`/api/admin/referral-commissions/${id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: 'paid', paidReference: `REF-PAID-${Date.now().toString().slice(-4)}` }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Could not mark commission paid.');
        return;
      }
      onNotify('Referral commission marked settled and paid to promoter.');
      loadAll();
    } finally {
      setSettlingCommissionId(null);
    }
  }

  async function handleToggleLaunchStep(dayKey: string, completed: boolean) {
    const res = await fetch('/api/admin/growth-command/launch-7day/toggle', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ dayKey, completed }),
    });
    const d = await res.json();
    if (res.ok) {
      setLaunchPlan(d.launchPlan);
      onNotify(`Launch step updated (${completed ? 'Completed' : 'Pending'}).`);
    }
  }

  async function handlePrepareMerchantInvite(merchantName: string, city: string, topic: string, productId?: number | null) {
    setPreparingInviteFor(merchantName);
    try {
      const res = await fetch('/api/admin/growth-command/merchant-agent/prepare-invite', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ merchantName, merchantCity: city, focusTopic: topic, productId }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Failed to draft merchant invitation.');
        return;
      }
      onNotify(`Drafted personalized invite for ${merchantName} in Marketing Studio drafts.`);
      setTab('studio');
      loadAll();
    } finally {
      setPreparingInviteFor(null);
    }
  }

  async function handleTestAgentConnection(agentKey: string) {
    setTestingAgent(agentKey);
    try {
      const res = await fetch(`/api/admin/four-agents/${agentKey}/test-connection`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const d = await res.json();
      setFourAgentTestResults((prev) => ({ ...prev, [agentKey]: d }));
      if (d.connected) {
        onNotify(`${d.agentKey.toUpperCase()} connected successfully!`);
      } else {
        onNotify(`[${d.status}] ${d.message}`);
      }
      loadAll();
    } finally {
      setTestingAgent(null);
    }
  }

  async function handleRunFourAgent(agentKey: string) {
    setRunningFourAgent(agentKey);
    try {
      let body: any = {};
      if (agentKey === 'apollo') {
        body = { sector: selectedApolloSector, country: 'Ethiopia' };
      } else if (agentKey === 'tinyfish') {
        body = { categorySlug: 'electronics-gadgets' };
      }

      const res = await fetch(`/api/admin/four-agents/${agentKey}/run`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(body),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || `Failed to run ${agentKey}.`);
        return;
      }

      if (agentKey === 'openseo' && d.audit) {
        setActiveSeoAudit(d.audit);
        onNotify(`OpenSEO Technical Audit completed (Score: ${d.audit.score}/100, ${d.audit.sitemapXml?.totalUrls || 0} sitemap URLs checked).`);
      } else if (agentKey === 'tinyfish' && d.research) {
        setActiveTinyFishReport(d.research);
        onNotify('TinyFish Market Opportunity Report generated (0 USD spent).');
      } else if (agentKey === 'apollo') {
        onNotify(`Apollo.io discovery finished: +${d.inserted} verified businesses queued in CRM (${d.duplicates} duplicates skipped).`);
        reloadSponsors();
      } else if (agentKey === 'metricool') {
        onNotify('Metricool 7-day marketing calendar with UTM links queued for approval.');
      }
      loadAll();
    } finally {
      setRunningFourAgent(null);
    }
  }

  async function handleTaskDecision(taskId: number, decision: 'approve' | 'reject') {
    const res = await fetch(`/api/admin/four-agents/tasks/${taskId}/decision`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ decision }),
    });
    const d = await res.json();
    if (res.ok) {
      onNotify(`Task #${taskId} ${decision === 'approve' ? 'approved & marked completed' : 'rejected'}.`);
      loadAll();
    }
  }

  async function handleSaveAgentBudget(agentKey: string) {
    const val = Number(budgetInputs[agentKey] || 0);
    const res = await fetch(`/api/admin/four-agents/${agentKey}/budget`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ budgetLimitUsd: val }),
    });
    const d = await res.json();
    if (res.ok) {
      onNotify(`${agentKey.toUpperCase()} budget limit set to $${val.toFixed(2)} USD.`);
      loadAll();
    }
  }

  async function handleApplySafeSeoFixes() {
    const res = await fetch('/api/admin/four-agents/openseo/apply-safe-fixes', {
      method: 'POST',
      headers: authHeaders(),
    });
    const d = await res.json();
    if (res.ok) {
      onNotify(`Applied safe SEO canonical slug fixes to ${d.fixedCount} listings.`);
      loadAll();
    }
  }


  async function handleGenerateGuide(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingGuide(true);
    try {
      const res = await fetch('/api/admin/growth-command/seo-traffic/generate-guide', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          targetCategory: guideCat,
          targetCity: guideCity,
          focusKeyword: guideKeyword.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Failed to draft guide.');
        return;
      }
      setGuideKeyword('');
      onNotify(`Drafted bilingual SEO guide "${d.draft?.title}" for human approval.`);
      loadAll();
    } finally {
      setGeneratingGuide(false);
    }
  }

  async function handleGuideDecision(contentId: string, decision: 'approved' | 'rejected') {
    const res = await fetch(`/api/admin/growth-command/guides/${encodeURIComponent(contentId)}/decision`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      onNotify(`Guide ${contentId} marked ${decision}.`);
      loadAll();
    }
  }

  async function handleDiscoverProspects() {
    setDiscovering(true);
    try {
      const res = await fetch('/api/admin/growth-command/sponsors/discover', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ sector: discoverSector, country: discoverCountry }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Discovery failed.');
        return;
      }
      onNotify(`Discovery added ${d.inserted} new prospects (${d.duplicates} duplicates skipped).`);
      reloadSponsors();
    } finally {
      setDiscovering(false);
    }
  }

  async function handleAddManualProspect(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/growth-command/sponsors', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        companyName: newCompany,
        officialWebsite: newWebsite,
        contactEmail: newEmail,
        sectorCategory: newSector,
        country: newCountry,
        advertisingOpportunity: newOpp,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Failed to add prospect.');
      return;
    }
    setNewCompany('');
    setNewWebsite('');
    setNewEmail('');
    setNewOpp('');
    setShowAddProspect(false);
    onNotify(`Added prospect ${d.prospectUid} to Sponsor CRM.`);
    reloadSponsors();
  }

  async function handleSaveProspectDetails(p: any) {
    const patch = editingProspect[p.id];
    if (!patch) return;
    const res = await fetch(`/api/admin/growth-command/sponsors/${p.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        contact_email: patch.email,
        reply_notes: patch.notes,
      }),
    });
    if (res.ok) {
      onNotify(`Saved details for ${p.company_name}.`);
      reloadSponsors();
    }
  }

  async function handleDraftOutreach(prospect: any) {
    const res = await fetch(`/api/admin/growth-command/sponsors/${prospect.id}/draft-outreach`, {
      method: 'POST',
      headers: authHeaders(),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not draft outreach.');
      return;
    }
    onNotify(`Compliant outreach draft ready for approval (${prospect.company_name}).`);
    await reloadSponsors();
    setTab('outreach');
  }

  async function handleApproveAndSend(prospect: any) {
    const edit = outreachEdits[prospect.id];
    const contactEmail = (edit?.email ?? prospect.contact_email ?? '').trim();
    const subject = (edit?.subject ?? prospect.outreach_subject ?? '').trim();
    const body = (edit?.body ?? prospect.outreach_draft ?? '').trim();

    const res = await fetch(`/api/admin/growth-command/sponsors/${prospect.id}/approve-send`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ contactEmail, subject, body }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Failed to approve/send email.');
      return;
    }
    if (d.deliveryMode === 'manual_required' && d.mailtoUrl) {
      setMailtoLinks((prev) => ({ ...prev, [prospect.id]: d.mailtoUrl }));
      onNotify('Approved! No RESEND_API_KEY configured — click "Open Mail Client" to dispatch manually.');
    } else {
      onNotify(`Approved email sent to ${d.recipientEmail}.`);
    }
    reloadSponsors();
    loadAll();
  }

  async function handleSavePackage(slug: string) {
    const e = pkgEdits[slug];
    if (!e) return;
    const res = await fetch(`/api/admin/growth-command/packages/${encodeURIComponent(slug)}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        price_etb: Number(e.price_etb),
        price_usd: Number(e.price_usd),
        duration_days: Number(e.duration_days),
        inventory_slots: Number(e.inventory_slots),
      }),
    });
    if (res.ok) {
      onNotify(`Updated package "${slug}".`);
      loadAll();
    }
  }

  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/growth-command/invoices', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        prospectId: invProspectId,
        companyName: invCompany,
        contactEmail: invEmail,
        packageSlug: invPkgSlug,
        paymentMethod: invMethod,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not create invoice.');
      return;
    }
    setInvCompany('');
    setInvEmail('');
    setInvProspectId(null);
    onNotify(`Created proposal & unpaid invoice ${d.invoiceNumber} (held in pipeline until paid).`);
    loadAll();
  }

  async function handleUpdateInvoiceStatus(id: number, agreementStatus: string) {
    const res = await fetch(`/api/admin/growth-command/invoices/${id}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ agreement_status: agreementStatus }),
    });
    if (res.ok) {
      onNotify(`Invoice #${id} marked ${agreementStatus}.`);
      loadAll();
    }
  }

  async function handleMarkInvoicePaid(id: number) {
    const ref = payRefByInv[id] || '';
    const res = await fetch(`/api/admin/growth-command/invoices/${id}/mark-paid`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ paymentReference: ref }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Verification failed.');
      return;
    }
    onNotify(`Verified payment for ${d.invoiceNumber} (+${d.amountEtb} ETB added to verified ledger).`);
    loadAll();
  }

  async function handleGenerateStudioAsset(e: React.FormEvent) {
    e.preventDefault();
    setGeneratingAsset(true);
    try {
      const res = await fetch('/api/admin/growth-command/studio/generate', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          channel: studioChannel,
          targetLanguage: studioLang,
          productId: studioProductId ? Number(studioProductId) : null,
          topicOrFocus: studioTopic.trim(),
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Studio generation failed.');
        return;
      }
      setStudioTopic('');
      onNotify(`Generated "${d.asset?.title}" as draft for review.`);
      loadAll();
    } finally {
      setGeneratingAsset(false);
    }
  }

  async function handleUpdateStudioAsset(asset: any, status: 'draft' | 'approved' | 'published' | 'archived') {
    const edits = assetEdits[asset.id];
    const res = await fetch(`/api/admin/growth-command/studio/${asset.id}`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        title: edits?.title ?? asset.title,
        content_body: edits?.body ?? asset.content_body,
        status,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Failed to update asset.');
      return;
    }
    onNotify(`Studio asset marked ${status}${d.publishedRef ? ` (${d.publishedRef})` : ''}.`);
    loadAll();
  }

  async function handleUpdateMode(nextMode: string, schedulerEnabled?: boolean) {
    const res = await fetch('/api/admin/growth-command/mode', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        operatingMode: nextMode,
        schedulerEnabled,
        dailyEmailCap: Number(dailyEmailCapInput),
        maxDailyAiRuns: Number(maxAiRunsInput),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setAutomationState(d.automationState);
      onNotify(`Command operating mode set to ${d.automationState.operatingMode}.`);
      loadAll();
    }
  }

  async function handleToggleAgent(agentKey: string, enabled: boolean) {
    const res = await fetch(`/api/admin/growth-command/agents/${encodeURIComponent(agentKey)}/toggle`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ enabled }),
    });
    if (res.ok) {
      onNotify(`${agentKey} ${enabled ? 'enabled' : 'paused'}.`);
      loadAll();
    }
  }

  async function handleRunCadence(cadence: '15m' | '1h' | 'daily' | 'weekly' | 'monthly') {
    setRunningCadence(cadence);
    try {
      const res = await fetch('/api/admin/growth-command/scheduler/run', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ cadence }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Scheduler run failed.');
        return;
      }
      onNotify(`Completed ${cadence} cycle (${d.summary || 'ok'}).`);
      loadAll();
    } finally {
      setRunningCadence(null);
    }
  }

  const visitors = overview?.visitors;
  const searchCat = overview?.searchAndCatalog;
  const commRev = overview?.commerceAndRevenue;
  const integrations = overview?.integrations;
  const outreachQueue = prospects.filter((p) =>
    ['draft_awaiting_approval', 'approved_manual', 'approved_sent'].includes(p.contact_status)
  );

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Executive Header */}
      <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-6 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#E2BC5B]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>FINDIT AI GROWTH &amp; REVENUE COMMAND CENTER</span>
            {automationState && (
              <span className="px-2 py-0.5 rounded bg-[#C59B38] text-[#0B110E] font-bold">
                MODE: {automationState.operatingMode}
              </span>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Autonomous Traffic, Sponsor CRM &amp; Verified Revenue Ops
          </h1>
          <p className="text-xs text-[#C8D4CD]">
            100% live database &amp; telemetry metrics — zero fabricated visitors, contacts, or unpaid revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Data</span>
          </button>
          <button
            type="button"
            onClick={onBackToMarketplace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C59B38] text-[#0B110E] text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Marketplace</span>
          </button>
        </div>
      </div>

      {/* Navigation Strip */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl overflow-x-auto">
        {(
          [
            ['overview', 'My Revenue & Telemetry', BarChart3],
            ['launch', `First 7-Day Launch (${launchPlan?.completedCount ?? 0}/7)`, CheckCircle2],
            ['four-agents', `4-Agent AI Control (${fourAgents?.tasksQueue?.length ? `${fourAgents.tasksQueue.length} queued` : 'Ready'})`, Bot],
            ['seo', 'Traffic & SEO Engine', Search],
            ['sponsors', `Sponsor CRM (${prospects.length})`, Building2],
            ['packages', `Packages & Invoices (${invoices.length})`, FileText],
            ['outreach', `Outreach Approval (${outreachQueue.length})`, Mail],
            ['studio', `Marketing Studio (${studioAssets.length})`, Megaphone],
            ['monetization', 'Revenue Streams & Receipts', Wallet],
            ['workforce', '8 AI Agents & Controls', Layers],
          ] as const
        ).map(([id, label, Icon]) => (

          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === id
                ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E]'
                : 'text-[#4D5550] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* MY REVENUE DASHBOARD: 9 Live Database Verified Commercial KPIs */}
          <div className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-[#C59B38]" />
                  <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                    My Revenue Dashboard (100% Real Database Ledger)
                  </h2>
                </div>
                <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                  Verified earned money across orders, subscriptions, listing boosts, qualified leads, referral commissions &amp; sponsors.
                </p>
              </div>
              <span className="font-mono text-xs px-3 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold">
                Telebirr: {TELEBIRR_PAYMENT_PHONE} · CBE: 1000194852001
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3.5 text-xs">
              {/* Metric 1 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">1. Today's Revenue</span>
                <p className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
                  {formatMoney(myRevenue?.todayRevenueEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">{myRevenue?.todayRevenueEntries ?? 0} settled transactions</span>
              </div>

              {/* Metric 2 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">2. Monthly Revenue (30 Days)</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.monthlyRevenueEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">{myRevenue?.monthlyRevenueEntries ?? 0} settled transactions</span>
              </div>

              {/* Metric 3 */}
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900">
                <span className="text-[11px] text-amber-900 dark:text-amber-300 font-medium block">3. Total Pending Payments</span>
                <p className="font-mono text-xl font-bold text-amber-800 dark:text-amber-300 mt-1 tabular-nums">
                  {formatMoney(myRevenue?.pendingPaymentsTotalEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-amber-800 dark:text-amber-400 font-mono">
                  {myRevenue?.pendingPaymentsCount ?? 0} pending verification in queue below
                </span>
              </div>

              {/* Metric 4 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">4. Paid Seller Subscriptions</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.paidSubscriptionsEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">{myRevenue?.paidSubscriptionsCount ?? 0} active Pro/Biz sellers</span>
              </div>

              {/* Metric 5 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">5. Featured Listings &amp; Profiles Sold</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.featuredListingsSoldEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">{myRevenue?.featuredListingsSoldCount ?? 0} paid boosts / profiles</span>
              </div>

              {/* Metric 6 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">6. Qualified Leads Sold</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.qualifiedLeadsSoldEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">
                  {myRevenue?.qualifiedLeadsBilledCount ?? 0} leads billed ({myRevenue?.qualifiedLeadPacksCount ?? 0} packs)
                </span>
              </div>

              {/* Metric 7 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">7. Verified Platform &amp; Referral Commissions</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.verifiedCommissionsEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">
                  {myRevenue?.verifiedCommissionOrdersCount ?? 0} delivered &amp; paid commission orders
                </span>
              </div>

              {/* Metric 8 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">8. Verified Sponsor Revenue</span>
                <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] mt-1 tabular-nums">
                  {formatMoney(myRevenue?.sponsorRevenueEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">{myRevenue?.sponsorPaidDealsCount ?? 0} paid sponsor agreements</span>
              </div>

              {/* Metric 9 */}
              <div className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                <span className="text-[11px] text-[#5A635D] font-medium block">9. Outstanding Merchant Balances</span>
                <p className="font-mono text-xl font-bold text-amber-700 dark:text-amber-400 mt-1 tabular-nums">
                  {formatMoney(myRevenue?.outstandingMerchantBalancesEtb ?? 0, currency, rates)}
                </p>
                <span className="text-[10px] text-[#78827C] font-mono">
                  Wallets: {formatMoney(myRevenue?.merchantWalletAvailableEtb ?? 0, currency, rates)} · Owed Ref: {formatMoney(myRevenue?.referralCommissionsOwedEtb ?? 0, currency, rates)}
                </span>
              </div>
            </div>
          </div>

          {/* UNIFIED PENDING PAYMENTS VERIFICATION QUEUE */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                  <span>Unified Pending Payments Verification Queue ({myRevenue?.pendingPaymentsCount ?? 0})</span>
                </h3>
                <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                  Orders, seller subscription requests, listing boosts, lead packs, and sponsor invoices awaiting Admin payment confirmation.
                </p>
              </div>
              <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                Pending: {formatMoney(myRevenue?.pendingPaymentsTotalEtb ?? 0, currency, rates)}
              </span>
            </div>

            {(myRevenue?.pendingPaymentsQueue || []).length === 0 ? (
              <div className="p-6 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] text-center text-xs text-[#78827C]">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto mb-1.5" />
                Zero pending payments — all seller subscriptions, boosts, lead packs, and orders are verified.
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {(myRevenue?.pendingPaymentsQueue || []).map((item: any) => (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">
                          {item.kind.replace('_', ' ')}
                        </span>
                        <span className="font-mono font-bold">{item.refCode}</span>
                        <span className="font-semibold">{item.partyName}</span>
                      </div>
                      <p className="text-[#5A635D] dark:text-[#A3B1A8]">
                        {item.label} · Reference: <strong className="font-mono">{item.paymentReference || 'Manual'}</strong>
                        {item.paymentEvidence ? ` · Evidence: "${item.paymentEvidence}"` : ''}
                      </p>
                      <p className="text-[10px] font-mono text-[#78827C]">Submitted: {item.createdAt}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                        {formatMoney(item.amountEtb, currency, rates)}
                      </span>
                      <button
                        type="button"
                        disabled={verifyingPaymentId === `${item.kind}-${item.id}`}
                        onClick={() => handleVerifyPendingPayment(item)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50"
                      >
                        {verifyingPaymentId === `${item.kind}-${item.id}` ? 'Verifying...' : 'Verify & Settle'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Owed vs Paid Referral Commissions Table */}
          {(myRevenue?.owedReferralList || []).length > 0 && (
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">Referral Commissions Payout Queue</h3>
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300">
                  Total Owed: {formatMoney(myRevenue?.referralCommissionsOwedEtb ?? 0, currency, rates)}
                </span>
              </div>
              <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
                {(myRevenue?.owedReferralList || []).map((rc: any) => (
                  <div
                    key={rc.id}
                    className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold">
                        {rc.promoter_name} ({rc.promoter_phone || 'Promoter'}) · Order: <span className="font-mono">{rc.order_number}</span>
                      </p>
                      <p className="text-[11px] text-[#5A635D] font-mono">
                        Ref Code: {rc.referral_code || 'Link'} · Order Total: {formatMoney(rc.order_total_etb, currency, rates)} · Status: {rc.status.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300">
                        {formatMoney(rc.commission_etb, currency, rates)}
                      </span>
                      {rc.status === 'owed' && (
                        <button
                          type="button"
                          disabled={settlingCommissionId === rc.id}
                          onClick={() => handleSettleReferralCommission(rc.id)}
                          className="px-3 py-1 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold text-xs"
                        >
                          {settlingCommissionId === rc.id ? 'Marking Paid...' : 'Mark Paid (Telebirr/CBE)'}
                        </button>
                      )}
                      {rc.status === 'paid' && (
                        <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                          PAID
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Primary KPI Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 space-y-1">
              <p className="text-[11px] font-medium text-[#5A635D] dark:text-[#98A69D]">Daily / Weekly / Monthly Visitors</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums">
                {visitors?.daily ?? 0} / {visitors?.weekly ?? 0} / {visitors?.monthly ?? 0}
              </p>
              <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                Active now: {visitors?.activeNow ?? 0} · Returning (30d): {visitors?.returningVisitors30d ?? 0}
              </p>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 space-y-1">
              <p className="text-[11px] font-medium text-[#5A635D] dark:text-[#98A69D]">Google Organic vs Social Referrals (30d)</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums">
                {visitors?.googleOrganicVisitors30d ?? 0} / {visitors?.socialReferralVisitors30d ?? 0}
              </p>
              <p className="text-[11px] font-mono text-[#5A635D] dark:text-[#98A69D]">
                Search-to-Inquiry: {searchCat?.searchToInquiryRatePct ?? 0}% ({(searchCat?.totalInquiries ?? 0) + (searchCat?.totalRfqs ?? 0)} leads)
              </p>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 space-y-1">
              <p className="text-[11px] font-medium text-[#5A635D] dark:text-[#98A69D]">Sellers / Listings / Paid Orders</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#FAF8F3] tabular-nums">
                {commRev?.sellerRegistrations ?? 0} / {commRev?.activeProductListings ?? 0} / {commRev?.paidOrdersCount ?? 0}
              </p>
              <p className="text-[11px] font-mono text-[#5A635D] dark:text-[#98A69D]">
                Paid GMV: {formatMoney(commRev?.paidGmvEtb ?? 0, currency, rates)}
              </p>
            </div>

            <div className="bg-[#0F291E] text-[#FAF8F3] border border-[#C59B38]/40 rounded-2xl p-4 space-y-1">
              <p className="text-[11px] font-mono text-[#E2BC5B]">Verified Earned Revenue</p>
              <p className="font-mono text-2xl font-bold tabular-nums">
                {formatMoney(commRev?.verifiedTotalRevenueEtb ?? 0, currency, rates)}
              </p>
              <p className="text-[11px] font-mono text-[#C8D4CD]">
                Unpaid Sponsor Pipeline: {formatMoney(commRev?.sponsorshipPipelineEtb ?? 0, currency, rates)} ({commRev?.sponsorshipPipelineDeals ?? 0})
              </p>
            </div>
          </div>

          {/* Secondary Revenue & Affiliate Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#5A635D] dark:text-[#98A69D]">Verified Advertising &amp; Sponsorship Revenue</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                {formatMoney(commRev?.advertisingRevenueEtb ?? 0, currency, rates)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#5A635D] dark:text-[#98A69D]">Affiliate Outbound Clicks &amp; Earned Revenue</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                {commRev?.affiliateClicksTotal ?? 0} clicks · {formatMoney(commRev?.affiliateRevenueEtb ?? 0, currency, rates)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4">
              <p className="text-xs font-semibold text-[#5A635D] dark:text-[#98A69D]">Buyer Accounts &amp; Total Orders</p>
              <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                {commRev?.buyerRegistrations ?? 0} buyers · {commRev?.totalOrders ?? 0} orders
              </p>
            </div>
          </div>

          {/* Geography + Top Pages + Most Searched */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#C59B38]" />
                <span>Visitor Countries &amp; Cities (30d)</span>
              </h2>
              <div className="space-y-2 text-xs">
                <div>
                  <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] mb-1">Countries</p>
                  {(visitors?.countries || []).length === 0 ? (
                    <p className="text-[#78827C]">No country telemetry recorded yet.</p>
                  ) : (
                    (visitors?.countries || []).slice(0, 6).map((c: any) => (
                      <div key={c.country} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                        <span>{c.country}</span>
                        <span className="font-mono font-semibold">{c.visitors} visitors</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="pt-1">
                  <p className="text-[11px] font-semibold text-[#5A635D] dark:text-[#98A69D] mb-1">Cities</p>
                  {(visitors?.cities || []).length === 0 ? (
                    <p className="text-[#78827C]">No city telemetry recorded yet.</p>
                  ) : (
                    (visitors?.cities || []).slice(0, 6).map((c: any) => (
                      <div key={c.city} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                        <span>{c.city}</span>
                        <span className="font-mono font-semibold">{c.visitors}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold flex items-center gap-2">
                <Search className="w-4 h-4 text-[#C59B38]" />
                <span>Most Searched Products &amp; Services</span>
              </h2>
              <div className="space-y-1.5 text-xs">
                {(searchCat?.mostSearched || []).length === 0 ? (
                  <p className="text-[#78827C]">No live shopper searches logged in the past 30 days yet.</p>
                ) : (
                  (searchCat?.mostSearched || []).slice(0, 8).map((s: any) => (
                    <div key={s.query} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                      <span className="truncate">{s.query}</span>
                      <span className="font-mono font-semibold shrink-0">{s.searches}×</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#C59B38]" />
                <span>Top Pages &amp; Categories (30d)</span>
              </h2>
              <div className="space-y-2 text-xs">
                {(searchCat?.topPages || []).slice(0, 5).map((pg: any) => (
                  <div key={pg.page_path} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                    <span className="font-mono truncate">{pg.page_path}</span>
                    <span className="font-mono font-semibold shrink-0">{pg.views} views</span>
                  </div>
                ))}
                {(searchCat?.topCategories || []).slice(0, 4).map((cat: any) => (
                  <div key={cat.category_slug} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                    <span className="truncate">{cat.category_name}</span>
                    <span className="font-mono text-[#9E7823] dark:text-[#E2BC5B] shrink-0">{cat.hits} hits</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Pending Monetization Receipts & Inbound Sponsor Inquiries */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Boost &amp; Pro Seller Receipts ({receipts.length})</h2>
                <span className="text-[11px] font-mono text-[#5A635D]">Manual Settlement Verification</span>
              </div>
              {receipts.length === 0 ? (
                <p className="text-xs text-[#78827C]">No seller boost or Pro Seller receipts submitted yet.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {receipts.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{rec.partner_name} · {rec.tier_name}</p>
                        <p className="text-[11px] font-mono text-[#5A635D]">
                          Ref: {rec.receipt_ref} · {formatMoney(rec.amount_etb, currency, rates)}
                        </p>
                      </div>
                      {rec.status === 'verified_paid' ? (
                        <span className="px-2 py-1 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                          VERIFIED PAID
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleVerifyReceipt(rec.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-[11px] font-bold"
                        >
                          Verify &amp; Record
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">Inbound Sponsor Inquiries ({inquiries.length})</h2>
                <button
                  type="button"
                  onClick={() => setTab('packages')}
                  className="text-[11px] font-semibold text-[#9E7823] hover:underline"
                >
                  Open Packages &amp; Invoices →
                </button>
              </div>
              {inquiries.length === 0 ? (
                <p className="text-xs text-[#78827C]">No inbound sponsor inquiries submitted yet via /sponsor.</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold">
                          {inq.company_name} ({inq.package_slug.toUpperCase()})
                        </p>
                        <p className="text-[11px] text-[#5A635D]">
                          {inq.contact_name} · {inq.contact_email} · {inq.country}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setInvCompany(inq.company_name);
                          setInvEmail(inq.contact_email);
                          setInvPkgSlug(inq.package_slug || 'growth');
                          setTab('packages');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-[11px] font-bold"
                      >
                        Draft Invoice
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Integration Status Badges */}
          {integrations && (
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-sm font-bold flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                <span>External Integrations &amp; Environment Connections</span>
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
                {[
                  ['Gemini AI', integrations.geminiConfigured],
                  ['OpenAI Adapter', integrations.openaiConfigured],
                  ['Anthropic Adapter', integrations.anthropicConfigured],
                  ['Resend Email API', integrations.resendEmailConfigured],
                  ['Google Analytics 4', integrations.ga4Configured],
                  ['Search Console', integrations.gscConfigured],
                  ['Chapa Payments', integrations.chapaConfigured],
                  ['Stripe Payments', integrations.stripeConfigured],
                  ['Telegram Channel Bot', integrations.telegramBotConfigured],
                  ['Social Webhook', integrations.socialWebhookConfigured],
                ].map(([label, ok]) => (
                  <div
                    key={String(label)}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                      ok
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900'
                        : 'bg-[#FAF8F3] dark:bg-[#0D1310] border-[#E3DDD0] dark:border-[#24342C]'
                    }`}
                  >
                    <span className="truncate font-medium">{label}</span>
                    <span
                      className={`font-mono text-[10px] font-bold ${
                        ok ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {ok ? 'CONNECTED' : 'OPTIONAL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: FIRST 7-DAY REVENUE LAUNCH PLAN */}
      {tab === 'launch' && (
        <div className="space-y-6">
          <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-6 border border-[#C59B38]/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="font-mono text-xs text-[#E2BC5B] uppercase font-bold">
                  Monetization Roadmap · First Real Birr Earned
                </span>
                <h2 className="font-display text-2xl font-bold">
                  FINDIT ETHIO First 7-Day Revenue Launch Mode
                </h2>
                <p className="text-xs text-[#C8D4CD]">
                  Progress tracking tied directly to live database records. Check off milestones or let verified transactions automatically complete them.
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-[#C8D4CD]">Progress</span>
                <p className="font-mono text-2xl font-bold text-[#E2BC5B]">
                  {launchPlan?.completedCount ?? 0} / {launchPlan?.totalCount ?? 7}
                </p>
              </div>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[#C59B38] transition-all duration-300"
                style={{
                  width: `${Math.round(((launchPlan?.completedCount ?? 0) / (launchPlan?.totalCount || 7)) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="space-y-3">
            {(launchPlan?.days || []).map((day: any) => (
              <div
                key={day.dayKey}
                className={`p-5 rounded-2xl border transition-all ${
                  day.completed
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                    : 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 max-w-2xl">
                    <button
                      type="button"
                      onClick={() => handleToggleLaunchStep(day.dayKey, !day.completed)}
                      className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all ${
                        day.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38]'
                      }`}
                    >
                      {day.completed && <Check className="w-4 h-4" />}
                    </button>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">
                          DAY {day.day}
                        </span>
                        <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                          {day.title}
                        </h3>
                        {day.completed && (
                          <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-emerald-200/80 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200">
                            {day.autoCompleted ? 'Auto-Verified by DB' : 'Marked Completed'}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">{day.objective}</p>
                      <p className="text-xs font-mono font-semibold text-[#0F291E] dark:text-[#E2BC5B]">
                        Live Platform Status: {day.liveMetric}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setTab(day.targetTab as CommandTab)}
                    className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold shrink-0 inline-flex items-center gap-1.5"
                  >
                    <span>Open Workstation</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: FOUR-AGENT AI CONTROL CENTER */}
      {tab === 'four-agents' && (
        <div className="space-y-6">
          {/* Header & Zero-Budget Protection Banner */}
          <div className="bg-[#0F291E] text-[#FAF8F3] rounded-2xl p-6 border border-[#C59B38]/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 font-mono text-xs text-[#E2BC5B] font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>ZERO-BUDGET PROTECTION ENFORCED (DEFAULT SPENDING LIMIT: $0.00 USD)</span>
                </div>
                <h2 className="font-display text-2xl font-bold">
                  FINDIT AI Control Center (Metricool · OpenSEO · Apollo.io · TinyFish)
                </h2>
                <p className="text-xs text-[#C8D4CD]">
                  Autonomous commercial operations with human approval gates. Live connection probes verify external services honestly without faking connections.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-white/10 border border-white/15 text-xs font-mono space-y-1 shrink-0">
                <span className="text-[#E2BC5B] font-bold block">Current Aggregate Spend</span>
                <p className="text-xl font-bold">
                  ${(fourAgents?.totalSpentUsd ?? 0).toFixed(2)} / ${(fourAgents?.totalBudgetLimitUsd ?? 0).toFixed(2)} USD
                </p>
                <span className="text-[10px] text-[#A3B1A8]">Zero cost on local audits &amp; free tiers</span>
              </div>
            </div>
          </div>

          {/* 4 Agent Workstation Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Agent 1 — Metricool */}
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold uppercase">
                    Agent 1
                  </span>
                  <h3 className="font-display text-base font-bold mt-1">Metricool Social Marketing &amp; Attribution</h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                    Social media marketing calendar, product promotion drafts &amp; click-through attribution tracking.
                  </p>
                </div>
                <span
                  className={`font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg ${
                    fourAgents?.configs?.find((c: any) => c.agent_key === 'metricool')?.connection_status === 'connected'
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {fourAgents?.configs?.find((c: any) => c.agent_key === 'metricool')?.connection_status === 'connected'
                    ? 'CONNECTED'
                    : 'NOT CONNECTED'}
                </span>
              </div>

              {/* Status & Credential check */}
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Authorization Status:</span>
                  <span className="font-mono font-semibold">
                    {fourAgents?.configs?.find((c: any) => c.agent_key === 'metricool')?.authorization_status || 'pending'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Required Environment:</span>
                  <span className="font-mono text-[11px]">METRICOOL_API_TOKEN, METRICOOL_USER_ID</span>
                </div>
                {fourAgentTestResults['metricool'] && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono pt-1">
                    Probe: {fourAgentTestResults['metricool'].message}
                  </p>
                )}
              </div>

              {/* Live Attribution stats */}
              <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                <div className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                  <span className="text-[10px] text-[#78827C]">Social Events</span>
                  <p className="font-bold text-sm">
                    {fourAgents?.metricoolAttribution?.socialVisits?.total_events ?? 0}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                  <span className="text-[10px] text-[#78827C]">Unique Visits</span>
                  <p className="font-bold text-sm">
                    {fourAgents?.metricoolAttribution?.socialVisits?.unique_sessions ?? 0}
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                  <span className="text-[10px] text-[#78827C]">Attributed Inq.</span>
                  <p className="font-bold text-sm text-emerald-700 dark:text-emerald-400">
                    {fourAgents?.metricoolAttribution?.socialVisits?.attributed_inquiries ?? 0}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={testingAgent === 'metricool'}
                  onClick={() => handleTestAgentConnection('metricool')}
                  className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                >
                  {testingAgent === 'metricool' ? 'Probing...' : 'Test Connection'}
                </button>
                <button
                  type="button"
                  disabled={runningFourAgent === 'metricool'}
                  onClick={() => handleRunFourAgent('metricool')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                >
                  {runningFourAgent === 'metricool' ? 'Drafting...' : 'Generate 7-Day Calendar & UTMs'}
                </button>
              </div>
            </div>

            {/* Agent 2 — OpenSEO */}
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold uppercase">
                    Agent 2
                  </span>
                  <h3 className="font-display text-base font-bold mt-1">OpenSEO Technical Audits &amp; Optimization</h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                    Technical SEO audits, sitemap &amp; robots validation, broken link detection &amp; safe slug fixes.
                  </p>
                </div>
                <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  READY (LOCAL ENGINE ACTIVE)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Local Engine:</span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">100% Free / In-Process</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">External API (Optional):</span>
                  <span className="font-mono text-[11px]">OPENSEO_API_KEY, OPENSEO_API_URL</span>
                </div>
                {activeSeoAudit && (
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 pt-1">
                    Last Audit Score: {activeSeoAudit.score}/100 · {activeSeoAudit.sitemapXml?.totalUrls || 0} URLs in sitemap
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={testingAgent === 'openseo'}
                  onClick={() => handleTestAgentConnection('openseo')}
                  className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                >
                  {testingAgent === 'openseo' ? 'Probing...' : 'Test Connection'}
                </button>
                <button
                  type="button"
                  disabled={runningFourAgent === 'openseo'}
                  onClick={() => handleRunFourAgent('openseo')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                >
                  {runningFourAgent === 'openseo' ? 'Auditing...' : 'Run Live Technical SEO Audit'}
                </button>
                <button
                  type="button"
                  onClick={handleApplySafeSeoFixes}
                  className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
                >
                  Apply Safe Slug Fixes
                </button>
              </div>
            </div>

            {/* Agent 3 — Apollo.io */}
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold uppercase">
                    Agent 3
                  </span>
                  <h3 className="font-display text-base font-bold mt-1">Apollo.io Commercial Prospecting</h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                    Ethiopian retailer &amp; brand discovery. Populates Sponsor CRM with human approval before outreach.
                  </p>
                </div>
                <span
                  className={`font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg ${
                    fourAgents?.configs?.find((c: any) => c.agent_key === 'apollo')?.connection_status === 'connected'
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                      : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  }`}
                >
                  {fourAgents?.configs?.find((c: any) => c.agent_key === 'apollo')?.connection_status === 'connected'
                    ? 'CONNECTED'
                    : 'NOT CONNECTED'}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Compliance:</span>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">Zero DB Reselling · Human Gate Active</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Required Secret:</span>
                  <span className="font-mono text-[11px]">APOLLO_API_KEY</span>
                </div>
                {fourAgentTestResults['apollo'] && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 font-mono pt-1">
                    Probe: {fourAgentTestResults['apollo'].message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-semibold">Target Sector for Discovery</label>
                <select
                  value={selectedApolloSector}
                  onChange={(e) => setSelectedApolloSector(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs"
                >
                  <option value="Electronics & Mobile Distributors">Electronics &amp; Smartphone Distributors</option>
                  <option value="Vehicle & Motorcycle Dealers">Vehicle &amp; Motorcycle Dealers (Bajaj/TVS)</option>
                  <option value="Wholesale, Coffee & Agriculture">Wholesale, Coffee &amp; Agriculture Corridors</option>
                  <option value="Fashion and beauty brands">Fashion, Leather &amp; Beauty Brands</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={testingAgent === 'apollo'}
                  onClick={() => handleTestAgentConnection('apollo')}
                  className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                >
                  {testingAgent === 'apollo' ? 'Probing...' : 'Test Connection'}
                </button>
                <button
                  type="button"
                  disabled={runningFourAgent === 'apollo'}
                  onClick={() => handleRunFourAgent('apollo')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                >
                  {runningFourAgent === 'apollo' ? 'Discovering...' : 'Discover Commercial Prospects'}
                </button>
              </div>
            </div>

            {/* Agent 4 — TinyFish */}
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] font-bold uppercase">
                    Agent 4
                  </span>
                  <h3 className="font-display text-base font-bold mt-1">TinyFish Web Research &amp; Opportunity Engine</h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#A3B1A8]">
                    Public web research, product demand analysis &amp; competitor offer comparison.
                  </p>
                </div>
                <span className="font-mono text-[10px] font-bold px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  READY (FREE SSRF-SAFE ENGINE)
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">Budget Guard:</span>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    $0.00 Limit (Strict Zero-Budget Enforced)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5A635D]">External API (Optional):</span>
                  <span className="font-mono text-[11px]">TINYFISH_API_KEY, TINYFISH_API_URL</span>
                </div>
                {activeTinyFishReport && (
                  <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 pt-1">
                    Last Report: {activeTinyFishReport.publicOffersCompared?.length || 0} public offers compared (${activeTinyFishReport.costUsd.toFixed(2)} spent)
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={testingAgent === 'tinyfish'}
                  onClick={() => handleTestAgentConnection('tinyfish')}
                  className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                >
                  {testingAgent === 'tinyfish' ? 'Probing...' : 'Test Connection'}
                </button>
                <button
                  type="button"
                  disabled={runningFourAgent === 'tinyfish'}
                  onClick={() => handleRunFourAgent('tinyfish')}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                >
                  {runningFourAgent === 'tinyfish' ? 'Researching...' : 'Run Opportunity Research (Free)'}
                </button>
              </div>
            </div>
          </div>

          {/* Task & Approval Queue */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <h3 className="font-display text-base font-bold">
              Autonomous Agent Task &amp; Approval Queue ({fourAgents?.tasksQueue?.length ?? 0})
            </h3>
            {(fourAgents?.tasksQueue || []).length === 0 ? (
              <p className="text-xs text-[#78827C]">No agent tasks awaiting approval. Run any agent above to generate tasks.</p>
            ) : (
              <div className="space-y-2">
                {(fourAgents?.tasksQueue || []).map((t: any) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">
                          {t.agent_key}
                        </span>
                        <span className="font-bold">{t.title}</span>
                      </div>
                      <p className="text-[11px] font-mono text-[#5A635D] mt-0.5">
                        Task UID: {t.task_uid} · Est. Cost: ${Number(t.estimated_cost_usd || 0).toFixed(2)} USD · Status: {t.status}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleTaskDecision(t.id, 'approve')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold text-xs"
                      >
                        Approve &amp; Execute
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTaskDecision(t.id, 'reject')}
                        className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active SEO Audit Output Viewer */}
          {activeSeoAudit && (
            <div className="bg-white dark:bg-[#131B17] border border-emerald-300 dark:border-emerald-800 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-2">
                <h3 className="font-display text-base font-bold text-emerald-800 dark:text-emerald-300">
                  OpenSEO Live Technical Audit Results (Score: {activeSeoAudit.score}/100)
                </h3>
                <span className="font-mono text-[11px]">{activeSeoAudit.timestamp.slice(0, 19)}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
                <div className="p-2.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310]">
                  <span className="text-[#5A635D]">robots.txt:</span> {activeSeoAudit.robotsTxt?.ok ? '200 OK (Sitemap present)' : 'Failed'}
                </div>
                <div className="p-2.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310]">
                  <span className="text-[#5A635D]">sitemap.xml:</span> {activeSeoAudit.sitemapXml?.totalUrls} verified URLs
                </div>
                <div className="p-2.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310]">
                  <span className="text-[#5A635D]">Duplicates:</span> {activeSeoAudit.duplicateContentIssues?.length} detected
                </div>
              </div>
              <div>
                <p className="font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">Key Actionable Recommendations:</p>
                <ul className="list-disc list-inside space-y-0.5 text-[#5A635D] dark:text-[#A3B1A8]">
                  {activeSeoAudit.recommendations.map((rec: string, i: number) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Active TinyFish Research Output Viewer */}
          {activeTinyFishReport && (
            <div className="bg-white dark:bg-[#131B17] border border-emerald-300 dark:border-emerald-800 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE0] dark:border-[#24342C] pb-2">
                <h3 className="font-display text-base font-bold text-emerald-800 dark:text-emerald-300">
                  TinyFish Market Opportunity Report ({activeTinyFishReport.focusCategory})
                </h3>
                <span className="font-mono text-[11px]">Cost: $0.00 USD (Zero-Budget Enforced)</span>
              </div>
              <p className="text-[#5A635D] dark:text-[#A3B1A8]">{activeTinyFishReport.demandSummary}</p>
              <div>
                <p className="font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">Public Market Price Comparisons:</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(activeTinyFishReport.publicOffersCompared || []).map((off: any, idx: number) => (
                    <div key={idx} className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
                      <p className="font-bold truncate">{off.product}</p>
                      <p className="text-[11px] font-mono text-[#5A635D]">
                        FINDIT: {formatMoney(off.finditPriceEtb, currency, rates)} vs Retail: {formatMoney(off.estimatedMarketEtb, currency, rates)} ({off.priceAdvantage})
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TRAFFIC & SEO ENGINE */}
      {tab === 'seo' && (

        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Bilingual Guide Draft Generator */}
            <form
              onSubmit={handleGenerateGuide}
              className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4"
            >
              <div>
                <h2 className="font-display text-base font-bold">
                  Autonomous Bilingual SEO Buyer Guide Generator (EN + አማርኛ)
                </h2>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                  Uses real approved catalog listings to draft indexable guides for `/guides/:slug` (published after your approval).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Target Category</label>
                  <select
                    value={guideCat}
                    onChange={(e) => setGuideCat(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name_en} ({c.slug})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Ethiopian City Hub</label>
                  <select
                    value={guideCity}
                    onChange={(e) => setGuideCity(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                  >
                    {ETHIOPIAN_CITIES.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Focus Search Keyword (optional)</label>
                <input
                  value={guideKeyword}
                  onChange={(e) => setGuideKeyword(e.target.value)}
                  placeholder="e.g. wholesale solar inverters in Addis Ababa"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={`/ethiopia/${encodeURIComponent(guideCity.toLowerCase().replace(/\s+/g, '-'))}/${encodeURIComponent(guideCat)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[11px] font-mono text-[#9E7823] hover:underline inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Preview Programmatic City×Category SSR URL</span>
                </a>
                <button
                  type="submit"
                  disabled={generatingGuide}
                  className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                >
                  {generatingGuide ? 'Drafting Guide...' : 'Draft Bilingual Guide'}
                </button>
              </div>
            </form>

            {/* Zero-Result Searches & Undersupplied Categories */}
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base font-bold">Real Search Gaps &amp; Undersupplied Categories</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="text-[11px] font-semibold text-[#5A635D] mb-1.5">Zero-Result Searches</p>
                  {(seoReport?.zeroResultSearches || []).length === 0 ? (
                    <p className="text-[#78827C]">No unmet searches logged yet.</p>
                  ) : (
                    (seoReport?.zeroResultSearches || []).slice(0, 8).map((z: any) => (
                      <div key={z.query} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                        <span className="truncate">{z.query}</span>
                        <span className="font-mono">{z.count}×</span>
                      </div>
                    ))
                  )}
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#5A635D] mb-1.5">Categories Needing More Listings</p>
                  {(seoReport?.undersuppliedCategories || []).map((c: any) => (
                    <div key={c.slug} className="flex justify-between py-1 border-b border-[#F3EFE6] dark:border-[#1E2A23]">
                      <span className="truncate">{c.name_en}</span>
                      <span className="font-mono text-amber-700 dark:text-amber-300">{c.listing_count} items</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Guide Approval Queue */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold">
              Bilingual SEO Guide Approval Queue ({seoReport?.guidesAndDrafts?.length ?? 0})
            </h2>
            {(seoReport?.guidesAndDrafts || []).length === 0 ? (
              <p className="text-xs text-[#78827C]">No SEO guides drafted yet. Use the generator above to draft one.</p>
            ) : (
              <div className="space-y-2">
                {(seoReport?.guidesAndDrafts || []).map((g: any) => (
                  <div
                    key={g.content_id}
                    className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 max-w-2xl">
                      <p className="font-bold">{g.title}</p>
                      {g.title_am && <p className="text-[11px] text-[#5A635D] dark:text-[#A3B1A8]">{g.title_am}</p>}
                      <p className="text-[11px] font-mono text-[#78827C]">
                        /guides/{g.slug} · {g.target_city} · {g.target_category} · Status: {g.approval_status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {g.approval_status === 'approved' && (
                        <a
                          href={`/guides/${encodeURIComponent(g.slug)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
                        >
                          View Live
                        </a>
                      )}
                      {g.approval_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleGuideDecision(g.content_id, 'approved')}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold"
                        >
                          Approve &amp; Publish
                        </button>
                      )}
                      {g.approval_status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleGuideDecision(g.content_id, 'rejected')}
                          className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 dark:text-red-300 font-semibold"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Missing Metadata Alerts */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold">
              Listings Missing SEO Metadata or Amharic Titles ({seoReport?.missingMetadataProducts?.length ?? 0})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {(seoReport?.missingMetadataProducts || []).slice(0, 9).map((p: any) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] space-y-1"
                >
                  <p className="font-semibold truncate">{p.title}</p>
                  <p className="text-[11px] font-mono text-[#5A635D]">
                    {p.city} · {p.views} views
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono">
                    {Boolean(p.needs_amharic) && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">No Amharic</span>}
                    {Boolean(p.needs_description) && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">Short Desc</span>}
                    {Boolean(p.needs_image) && <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-900">No Image</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SPONSOR CRM */}
      {tab === 'sponsors' && (
        <div className="space-y-5">
          {/* Discovery + Filter Toolbar */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">AI Sponsor &amp; Advertiser Discovery CRM</h2>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                  All seeded &amp; discovered prospects clearly flag verification status — never fabricates emails or prior interest.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddProspect((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Verified Prospect</span>
              </button>
            </div>

            {showAddProspect && (
              <form
                onSubmit={handleAddManualProspect}
                className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
              >
                <input
                  required
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  placeholder="Company Name *"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                />
                <input
                  value={newWebsite}
                  onChange={(e) => setNewWebsite(e.target.value)}
                  placeholder="https://official-site.com"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                />
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="Verified Business Email"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                />
                <select
                  value={newSector}
                  onChange={(e) => setNewSector(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  {SPONSOR_SECTORS.filter((s) => s !== 'All').map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  value={newCountry}
                  onChange={(e) => setNewCountry(e.target.value)}
                  placeholder="Country"
                  className="px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                />
                <div className="flex gap-2">
                  <input
                    value={newOpp}
                    onChange={(e) => setNewOpp(e.target.value)}
                    placeholder="Placement fit note..."
                    className="flex-1 px-3 py-2 rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]"
                  />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#0F291E] text-[#FAF8F3] font-bold">
                    Save
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs pt-1">
              <div className="md:col-span-4 flex gap-2">
                <select
                  value={discoverSector}
                  onChange={(e) => setDiscoverSector(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  <option value="Banks and financial institutions">Banks &amp; Financial Institutions</option>
                  <option value="Telecommunications companies">Telecommunications Companies</option>
                  <option value="Universities and educational institutions">Universities &amp; Education</option>
                  <option value="Fashion and beauty brands">Fashion &amp; Beauty Brands</option>
                  <option value="Electronics & Smartphone Distributors">Electronics &amp; Smartphones</option>
                  <option value="Vehicle & Motorcycle Dealers">Vehicles &amp; Motorcycles</option>
                  <option value="Real Estate & Construction">Real Estate &amp; Construction</option>
                  <option value="Solar & Industrial Equipment">Solar &amp; Industrial</option>
                </select>
                <button
                  type="button"
                  onClick={handleDiscoverProspects}
                  disabled={discovering}
                  className="px-3.5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold whitespace-nowrap"
                >
                  {discovering ? 'Searching...' : 'AI Discover'}
                </button>
              </div>

              <div className="md:col-span-3">
                <input
                  value={searchCrm}
                  onChange={(e) => setSearchCrm(e.target.value)}
                  placeholder="Search CRM company or sector..."
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  {SPONSOR_SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  <option value="All">All Statuses</option>
                  <option value="researched">Researched</option>
                  <option value="draft_awaiting_approval">Awaiting Approval</option>
                  <option value="approved_sent">Sent</option>
                  <option value="replied">Replied</option>
                  <option value="converted">Converted</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </select>
              </div>
            </div>
          </div>

          {/* CRM Table / Cards */}
          <div className="space-y-3">
            {prospects.map((p) => {
              const edit = editingProspect[p.id] || {
                email: p.contact_email || '',
                notes: p.reply_notes || '',
              };
              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold">{p.company_name}</h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1E2A23]">
                          Fit: {p.commercial_fit_score}/100
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B]">
                          {p.contact_status}
                        </span>
                      </div>
                      <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
                        {p.sector_category} · {p.country} · Recommended: {p.suggested_package_slug.toUpperCase()}
                      </p>
                      <p className="text-xs">{p.advertising_opportunity}</p>
                      <p className="text-[11px] font-mono text-[#78827C]">
                        Source: {p.research_source} {p.official_website ? `· ${p.official_website}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!p.unsubscribed && (
                        <button
                          type="button"
                          onClick={() => handleDraftOutreach(p)}
                          className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-xs font-bold"
                        >
                          Draft Outreach
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setInvProspectId(p.id);
                          setInvCompany(p.company_name);
                          setInvEmail(edit.email);
                          setInvPkgSlug(p.suggested_package_slug || 'growth');
                          setTab('packages');
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C] text-xs font-semibold"
                      >
                        Create Invoice
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-[#F3EFE6] dark:border-[#1E2A23] text-xs">
                    <input
                      type="email"
                      value={edit.email}
                      onChange={(e) =>
                        setEditingProspect((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, email: e.target.value },
                        }))
                      }
                      placeholder="Verified public business email (required before send)"
                      className="sm:col-span-4 px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                    />
                    <input
                      value={edit.notes}
                      onChange={(e) =>
                        setEditingProspect((prev) => ({
                          ...prev,
                          [p.id]: { ...edit, notes: e.target.value },
                        }))
                      }
                      placeholder="Verification or reply notes..."
                      className="sm:col-span-6 px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveProspectDetails(p)}
                      className="sm:col-span-2 px-3 py-1.5 rounded-lg bg-[#EFEAE0] dark:bg-[#1E2A23] font-semibold"
                    >
                      Save CRM
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: PACKAGES & INVOICES */}
      {tab === 'packages' && (
        <div className="space-y-6">
          {/* Editable Sponsorship Packages */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold">Editable Sponsorship Packages &amp; Inventory</h2>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                  Changes reflect immediately on the public `/sponsor` Media Kit and Rate Card.
                </p>
              </div>
              <a href="/sponsor" target="_blank" rel="noreferrer" className="text-xs font-mono text-[#9E7823] hover:underline">
                Open Public /sponsor Media Kit →
              </a>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {packages.map((pkg) => {
                const edit = pkgEdits[pkg.slug] || {
                  price_etb: String(pkg.price_etb),
                  price_usd: String(pkg.price_usd),
                  duration_days: String(pkg.duration_days),
                  inventory_slots: String(pkg.inventory_slots),
                };
                return (
                  <div
                    key={pkg.slug}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] space-y-2.5"
                  >
                    <p className="font-mono font-bold text-[#9E7823] dark:text-[#E2BC5B]">{pkg.name}</p>
                    <p className="text-[11px] text-[#5A635D] line-clamp-2">{pkg.placement_scope}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[#5A635D]">Price (ETB)</label>
                        <input
                          type="number"
                          value={edit.price_etb}
                          onChange={(e) =>
                            setPkgEdits((prev) => ({ ...prev, [pkg.slug]: { ...edit, price_etb: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 rounded bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#5A635D]">Price (USD)</label>
                        <input
                          type="number"
                          value={edit.price_usd}
                          onChange={(e) =>
                            setPkgEdits((prev) => ({ ...prev, [pkg.slug]: { ...edit, price_usd: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 rounded bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#5A635D]">Days</label>
                        <input
                          type="number"
                          value={edit.duration_days}
                          onChange={(e) =>
                            setPkgEdits((prev) => ({ ...prev, [pkg.slug]: { ...edit, duration_days: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 rounded bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[#5A635D]">Slots ({pkg.slots_used} used)</label>
                        <input
                          type="number"
                          value={edit.inventory_slots}
                          onChange={(e) =>
                            setPkgEdits((prev) => ({ ...prev, [pkg.slug]: { ...edit, inventory_slots: e.target.value } }))
                          }
                          className="w-full px-2 py-1.5 rounded bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSavePackage(pkg.slug)}
                      className="w-full py-1.5 rounded-lg bg-[#0F291E] text-[#FAF8F3] font-bold"
                    >
                      Save Tier
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Create Proposal & Unpaid Invoice */}
          <form
            onSubmit={handleCreateInvoice}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-base font-bold">Generate Sponsor Proposal &amp; Invoice</h2>
            <p className="text-[#5A635D]">
              Unpaid invoices stay in the Sponsorship Pipeline only and never inflate Verified Earned Revenue until settled.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                value={invCompany}
                onChange={(e) => setInvCompany(e.target.value)}
                placeholder="Sponsor Company Name *"
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <input
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="Sponsor Contact Email"
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <select
                value={invPkgSlug}
                onChange={(e) => setInvPkgSlug(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                {packages.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.price_etb.toLocaleString()} ETB)
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={invMethod}
                  onChange={(e) => setInvMethod(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                >
                  <option value="telebirr_or_bank">Telebirr / Bank</option>
                  <option value="chapa">Chapa</option>
                  <option value="stripe_intl">Stripe (USD)</option>
                </select>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold"
                >
                  Create
                </button>
              </div>
            </div>
          </form>

          {/* Invoices Table */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Sponsor Agreements &amp; Invoices ({invoices.length})</h2>
            {invoices.length === 0 ? (
              <p className="text-xs text-[#78827C]">No sponsorship invoices created yet.</p>
            ) : (
              <div className="space-y-3">
                {invoices.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#9E7823]">{inv.invoice_number}</span>
                        <span className="font-bold ml-2">{inv.company_name}</span>
                        <span className="text-[#5A635D] ml-2">
                          · {inv.package_name} · {formatMoney(inv.amount_etb, currency, rates)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1E2A23]">
                          Agreement: {inv.agreement_status}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${
                            inv.payment_status === 'paid'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                              : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {inv.payment_status.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    {inv.payment_status !== 'paid' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateInvoiceStatus(inv.id, 'sent')}
                          className="px-2.5 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C]"
                        >
                          Mark Sent
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateInvoiceStatus(inv.id, 'signed')}
                          className="px-2.5 py-1 rounded border border-[#DDD5C4] dark:border-[#24342C]"
                        >
                          Mark Signed
                        </button>
                        <input
                          value={payRefByInv[inv.id] || ''}
                          onChange={(e) => setPayRefByInv((prev) => ({ ...prev, [inv.id]: e.target.value }))}
                          placeholder="Payment ref / Telebirr TX..."
                          className="px-2.5 py-1 rounded bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => handleMarkInvoicePaid(inv.id)}
                          className="px-3 py-1 rounded bg-emerald-700 text-white font-bold"
                        >
                          Verify Paid → Revenue Ledger
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: OUTREACH APPROVAL */}
      {tab === 'outreach' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold">Compliant Human-Approved Sponsor Outreach Queue</h2>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Every email requires a verified public business email, opt-out unsubscribe link, and explicit Admin click on Approve &amp; Send.
              </p>
            </div>
            <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]">
              Daily Send Cap: {automationState?.emailsSentToday ?? 0} / {automationState?.dailyEmailCap ?? 15}
            </span>
          </div>

          {outreachQueue.length === 0 ? (
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-8 text-center text-xs text-[#5A635D]">
              No outreach drafts awaiting approval yet. Open Sponsor CRM and click &quot;Draft Outreach&quot; on any prospect.
            </div>
          ) : (
            outreachQueue.map((p) => {
              const edit = outreachEdits[p.id] || {
                email: p.contact_email || '',
                subject: p.outreach_subject || '',
                body: p.outreach_draft || '',
              };
              const mailto = mailtoLinks[p.id];
              return (
                <div
                  key={p.id}
                  className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold">{p.company_name}</h3>
                      <p className="text-[#5A635D]">{p.sector_category} · Status: {p.contact_status}</p>
                    </div>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      Unsubscribe Token Attached
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Verified Business Email *</label>
                      <input
                        type="email"
                        value={edit.email}
                        onChange={(e) =>
                          setOutreachEdits((prev) => ({ ...prev, [p.id]: { ...edit, email: e.target.value } }))
                        }
                        placeholder="partnerships@company.com"
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Email Subject</label>
                      <input
                        value={edit.subject}
                        onChange={(e) =>
                          setOutreachEdits((prev) => ({ ...prev, [p.id]: { ...edit, subject: e.target.value } }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Outreach Body (editable before sending)</label>
                    <textarea
                      rows={6}
                      value={edit.body}
                      onChange={(e) =>
                        setOutreachEdits((prev) => ({ ...prev, [p.id]: { ...edit, body: e.target.value } }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] font-mono text-[11px]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {mailto && (
                      <a
                        href={mailto}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white font-bold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Mail Client</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleApproveAndSend(p)}
                      disabled={p.contact_status === 'approved_sent'}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{p.contact_status === 'approved_sent' ? 'Sent' : 'Approve & Send'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {/* AI Merchant & Inventory Sales Agent Section */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                    AI Merchant &amp; Inventory Sales Agent
                  </h3>
                  <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                    Identifies high-traffic products ready for paid Boost promotions and active free-tier sellers ready for Pro verification &amp; lead credit packs.
                  </p>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                100% Human Approval Gated
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Column 1: Top Boost Candidates */}
              <div className="bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                    Top Products for Paid Boost ({(merchantOpportunities?.topBoostCandidates || []).length})
                  </h4>
                  <span className="text-[10px] text-[#5A635D]">High buyer views &amp; leads</span>
                </div>

                {(!merchantOpportunities?.topBoostCandidates || merchantOpportunities.topBoostCandidates.length === 0) ? (
                  <p className="text-xs text-[#5A635D] py-4 text-center">No unboosted active products found.</p>
                ) : (
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {merchantOpportunities.topBoostCandidates.map((p: any) => (
                      <div
                        key={p.id}
                        className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-lg p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-[#0F291E] dark:text-[#FAF8F3] line-clamp-1">{p.title}</div>
                            <div className="text-[11px] text-[#5A635D]">
                              Seller: <span className="font-semibold text-foreground">{p.seller_name || 'Merchant'}</span> · {p.city || 'Addis Ababa'}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            {formatMoney(p.price_etb, currency, rates)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-3 text-[11px] text-[#5A635D]">
                            <span>👁 {p.views || 0} views</span>
                            <span>💬 {p.inquiries_count || 0} inquiries</span>
                          </div>
                          <button
                            type="button"
                            disabled={preparingInviteFor === (p.seller_name || p.title)}
                            onClick={() =>
                              handlePrepareMerchantInvite(
                                p.seller_name || 'Merchant Partner',
                                p.city || 'Addis Ababa',
                                `Listing Spotlight: ${p.title}`,
                                p.id
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-[11px] font-bold hover:opacity-90 disabled:opacity-50"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{preparingInviteFor === (p.seller_name || p.title) ? 'Drafting...' : 'Draft Boost Invite'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Column 2: Free Tier Sellers to Upgrade */}
              <div className="bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-600" />
                    Free-Tier Sellers for Pro Upgrade ({(merchantOpportunities?.freeTierMerchants || []).length})
                  </h4>
                  <span className="text-[10px] text-[#5A635D]">High catalog engagement</span>
                </div>

                {(!merchantOpportunities?.freeTierMerchants || merchantOpportunities.freeTierMerchants.length === 0) ? (
                  <p className="text-xs text-[#5A635D] py-4 text-center">No free-tier sellers currently listed.</p>
                ) : (
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                    {merchantOpportunities.freeTierMerchants.map((m: any) => (
                      <div
                        key={m.id}
                        className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-lg p-3 text-xs space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-[#0F291E] dark:text-[#FAF8F3]">{m.name}</div>
                            <div className="text-[11px] text-[#5A635D]">
                              {m.city || 'Addis Ababa'} · {m.phone || m.email || 'No direct phone'}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                            {m.subscription_tier || 'Free'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-3 text-[11px] text-[#5A635D]">
                            <span>📦 {m.listing_count || 0} items</span>
                            <span>👁 {m.total_views || 0} views</span>
                            <span>🎟 {m.lead_credits_balance || 0} leads</span>
                          </div>
                          <button
                            type="button"
                            disabled={preparingInviteFor === m.name}
                            onClick={() =>
                              handlePrepareMerchantInvite(
                                m.name,
                                m.city || 'Addis Ababa',
                                'Verified Pro Seller & Lead Credit Pack',
                                null
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] text-[11px] font-bold hover:opacity-90 disabled:opacity-50"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{preparingInviteFor === m.name ? 'Drafting...' : 'Draft Pro Invite'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Demand Gaps & Unsupplied Searches */}
            {((merchantOpportunities?.zeroResultSearches && merchantOpportunities.zeroResultSearches.length > 0) ||
              (merchantOpportunities?.undersuppliedCategories && merchantOpportunities.undersuppliedCategories.length > 0)) && (
              <div className="bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C] rounded-xl p-4 text-xs space-y-2">
                <div className="font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-blue-600" />
                  Market Demand Gaps (High Buyer Search Volume with Missing Inventory)
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(merchantOpportunities?.zeroResultSearches || []).slice(0, 6).map((q: any, idx: number) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-900 font-mono text-[11px]"
                    >
                      &quot;{q.query_text}&quot; ({q.search_count} searches)
                    </span>
                  ))}
                  {(merchantOpportunities?.undersuppliedCategories || []).slice(0, 4).map((c: any, idx: number) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-900 font-mono text-[11px]"
                    >
                      Category: {c.category_name} ({c.active_products} active)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: MARKETING STUDIO */}
      {tab === 'studio' && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateStudioAsset}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4 text-xs"
          >
            <div>
              <h2 className="font-display text-base font-bold">AI Content &amp; Social Media Studio</h2>
              <p className="text-[#5A635D] dark:text-[#98A69D]">
                Draft Facebook, Instagram, TikTok, YouTube Shorts, Banner, Sponsor Intros, SEO Articles &amp; 7-Day Calendars with Admin approval.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={studioChannel}
                onChange={(e) => setStudioChannel(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                {STUDIO_CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={studioLang}
                onChange={(e) => setStudioLang(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                <option value="bilingual">Bilingual (EN + አማርኛ)</option>
                <option value="en">English Only</option>
                <option value="am">Amharic Only (አማርኛ)</option>
              </select>
              <select
                value={studioProductId}
                onChange={(e) => setStudioProductId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                <option value="">Top Featured Product (Auto)</option>
                {products.slice(0, 30).map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.title.slice(0, 48)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={generatingAsset}
                className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold"
              >
                {generatingAsset ? 'Generating...' : 'Generate Draft'}
              </button>
            </div>
            <input
              value={studioTopic}
              onChange={(e) => setStudioTopic(e.target.value)}
              placeholder="Optional campaign angle (e.g. Weekend Addis Ababa Solar & Coffee Promo)..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </form>

          <div className="space-y-3">
            {studioAssets.map((a) => {
              const edit = assetEdits[a.id] || { title: a.title, body: a.content_body };
              return (
                <div
                  key={a.id}
                  className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#0F291E] text-[#E2BC5B] uppercase">
                        {a.channel}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1E2A23]">
                        {a.status.toUpperCase()}
                      </span>
                    </div>
                    {a.published_channel_ref && (
                      <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                        {a.published_channel_ref}
                      </span>
                    )}
                  </div>

                  <input
                    value={edit.title}
                    onChange={(e) =>
                      setAssetEdits((prev) => ({ ...prev, [a.id]: { ...edit, title: e.target.value } }))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] font-bold"
                  />
                  <textarea
                    rows={4}
                    value={edit.body}
                    onChange={(e) =>
                      setAssetEdits((prev) => ({ ...prev, [a.id]: { ...edit, body: e.target.value } }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]"
                  />
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`${edit.title}\n\n${edit.body}`).catch(() => {});
                        onNotify('Campaign copy copied to clipboard.');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#DDD5C4] dark:border-[#24342C]"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateStudioAsset(a, 'approved')}
                      className="px-3 py-1.5 rounded-lg bg-[#EFEAE0] dark:bg-[#1E2A23] font-semibold"
                    >
                      Save &amp; Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateStudioAsset(a, 'published')}
                      className="px-3 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E] font-bold"
                    >
                      Publish / Dispatch
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 7: MONETIZATION STREAMS */}
      {tab === 'monetization' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-base font-bold">Verified Revenue Ledger by Stream</h2>
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
              Only settled marketplace orders, verified boosts/Pro Seller receipts, verified paid sponsor invoices, and confirmed affiliate entries appear here.
            </p>
            {(commRev?.revenueByStream || []).length === 0 ? (
              <p className="text-xs text-[#78827C]">No verified revenue ledger entries recorded yet.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(commRev?.revenueByStream || []).map((row: any) => (
                  <div
                    key={row.source}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E3DDD0] dark:border-[#24342C]"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#5A635D]">{row.source}</p>
                    <p className="font-mono text-xl font-bold text-[#0F291E] dark:text-[#E2BC5B] mt-1 tabular-nums">
                      {formatMoney(row.total_etb, currency, rates)}
                    </p>
                    <p className="text-[11px] font-mono text-[#78827C]">{row.entries} verified transactions</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 8: WORKFORCE & CONTROLS */}
      {tab === 'workforce' && (
        <div className="space-y-6">
          {/* Operating Mode & Governance */}
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">AI Operating Mode, Guardrails &amp; Bounded Scheduler</h2>
                <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                  Default CONTROLLED mode guarantees human approval before external outreach, ad publishing, or ledger settlements.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['OFF', 'ASSISTED', 'CONTROLLED', 'ADVANCED'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleUpdateMode(m)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                      automationState?.operatingMode === m
                        ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0B110E]'
                        : 'bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#EFEAE0] dark:border-[#1E2A23]">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Daily Compliant Email Cap</label>
                <input
                  type="number"
                  value={dailyEmailCapInput}
                  onChange={(e) => setDailyEmailCapInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Max Daily AI Executions</label>
                <input
                  type="number"
                  value={maxAiRunsInput}
                  onChange={(e) => setMaxAiRunsInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] font-mono"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateMode(
                      automationState?.operatingMode || 'CONTROLLED',
                      !automationState?.schedulerEnabled
                    )
                  }
                  className="flex-1 py-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
                >
                  Scheduler: {automationState?.schedulerEnabled ? 'ON (Click to Pause)' : 'PAUSED (Enable)'}
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateMode(automationState?.operatingMode || 'CONTROLLED')}
                  className="px-4 py-2 rounded-xl bg-[#0F291E] text-[#FAF8F3] font-bold"
                >
                  Save Caps
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-xs font-semibold">Run Manual Cycle:</span>
              {(['15m', '1h', 'daily', 'weekly', 'monthly'] as const).map((cad) => (
                <button
                  key={cad}
                  type="button"
                  disabled={Boolean(runningCadence)}
                  onClick={() => handleRunCadence(cad)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#DDD5C4] dark:border-[#24342C] text-xs font-mono hover:border-[#C59B38]"
                >
                  <Play className="w-3 h-3" />
                  <span>{runningCadence === cad ? '...' : cad}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 8 Modular Agents */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {agents.map((ag) => (
              <div
                key={ag.agent_key}
                className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1E2A23]">
                      {ag.cadence}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleAgent(ag.agent_key, !ag.enabled)}
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        ag.enabled
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300'
                      }`}
                    >
                      {ag.enabled ? 'ACTIVE' : 'PAUSED'}
                    </button>
                  </div>
                  <p className="font-bold text-sm">{ag.display_name}</p>
                  <p className="text-[11px] text-[#5A635D]">{ag.division_scope}</p>
                  {ag.last_summary && <p className="text-[11px] text-[#78827C] pt-1">{ag.last_summary}</p>}
                </div>
                <p className="text-[10px] font-mono text-[#78827C]">
                  Runs: {ag.total_runs} · {ag.requires_approval_for_external ? 'Human Gate ON' : 'Internal Only'}
                </p>
              </div>
            ))}
          </div>

          {/* Scheduler Logs & Audit Logs */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold">Recent Scheduler Executions ({schedulerLogs.length})</h3>
              <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
                {schedulerLogs.map((l) => (
                  <div key={l.id} className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] flex justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold">[{l.cadence}]</span> {l.summary}
                    </div>
                    <span className="font-mono text-[10px] text-[#78827C] shrink-0">{l.duration_ms}ms</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-2.5">
              <h3 className="font-display text-sm font-bold">Governance &amp; Security Audit Log ({auditLogs.length})</h3>
              <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs">
                {auditLogs.map((l) => (
                  <div key={l.id} className="p-2 rounded-lg bg-[#FAF8F3] dark:bg-[#0D1310] flex justify-between gap-2">
                    <div className="truncate">
                      <span className="font-mono font-bold text-[#9E7823]">{l.agent_name}</span> · {l.action} ({l.target_id})
                    </div>
                    <span className="font-mono text-[10px] text-[#78827C] shrink-0">{l.operating_mode}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
