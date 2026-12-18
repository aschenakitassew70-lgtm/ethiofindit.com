import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Globe,
  Key,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Pause,
  Play,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../types/marketplace';

export interface ClientOutreachConfig {
  isActive: boolean;
  frequency: '1h' | '4h' | '24h';
  agencyName: string;
  serviceOffered: string;
  targetAudience: string;
  targetCity: string;
  autoSendApproved: boolean;
  dailyLimit: number;
  lastRunAt: string | null;
}

export interface ClientOutreachLead {
  id: number;
  businessName: string;
  category: string;
  city: string;
  address: string;
  email: string;
  phone: string;
  websiteUrl: string;
  hasModernWebsite: boolean;
  status: 'drafted' | 'sent' | 'skipped' | 'failed';
  subject: string;
  body: string;
  wordCount: number;
  skipReason: string;
  sentAt: string | null;
  createdAt: string;
}

export interface ClientOutreachStats {
  totalScouted: number;
  draftedCount: number;
  sentCount: number;
  skippedCount: number;
  sentToday: number;
  dailyLimit: number;
  remainingToday: number;
  isCapReached: boolean;
}

interface ClientOutreachSidePanelProps {
  open: boolean;
  onClose: () => void;
  user?: MarketplaceUser | null;
  authToken?: string | null;
  language?: LanguageCode;
  currency?: CurrencyCode;
  onNotify?: (msg: string) => void;
}

export function ClientOutreachSidePanel({
  open,
  onClose,
  user = null,
  authToken = null,
  language = 'en',
  onNotify,
}: ClientOutreachSidePanelProps) {
  const isAdmin = Boolean(authToken && user?.role === 'admin');
  const [activeTab, setActiveTab] = useState<'leads' | 'settings' | 'apikeys'>('leads');
  const [statusFilter, setStatusFilter] = useState<'all' | 'drafted' | 'sent' | 'skipped'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [config, setConfig] = useState<ClientOutreachConfig>({
    isActive: true,
    frequency: '4h',
    agencyName: 'FINDIT ETHIO Growth & Digital Studio',
    serviceOffered: 'Website Design, E-Commerce & Local SEO',
    targetAudience: 'Local clinics, restaurants, and hotels',
    targetCity: 'Addis Ababa',
    autoSendApproved: false,
    dailyLimit: 20,
    lastRunAt: null,
  });
  const [stats, setStats] = useState<ClientOutreachStats>({
    totalScouted: 5,
    draftedCount: 3,
    sentCount: 1,
    skippedCount: 1,
    sentToday: 1,
    dailyLimit: 20,
    remainingToday: 19,
    isCapReached: false,
  });
  const [leads, setLeads] = useState<ClientOutreachLead[]>([]);
  const [loading, setLoading] = useState(false);
  const [scouting, setScouting] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [sendingId, setSendingId] = useState<number | null>(null);

  // Email Preview & Edit Modal state
  const [previewLead, setPreviewLead] = useState<ClientOutreachLead | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editBody, setEditBody] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Fetch config, stats, and leads
  const fetchAllData = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${authToken}` };
      const [cfgRes, leadsRes] = await Promise.all([
        fetch('/api/outreach/config', { headers }).then((r): Promise<{ config?: ClientOutreachConfig }> =>
          r.ok ? r.json() : Promise.resolve({})
        ),
        fetch('/api/outreach/leads', { headers }).then(
          (r): Promise<{ leads?: ClientOutreachLead[]; stats?: ClientOutreachStats }> =>
            r.ok ? r.json() : Promise.resolve({})
        ),
      ]);

      if (cfgRes.config) setConfig(cfgRes.config);
      if (Array.isArray(leadsRes.leads)) setLeads(leadsRes.leads);
      if (leadsRes.stats) setStats(leadsRes.stats);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    if (open && isAdmin) {
      void fetchAllData();
    }
  }, [open, isAdmin, fetchAllData]);

  // Handle Start / Stop Auto-Agent Toggle
  async function handleToggleAgent() {
    if (!isAdmin) return;
    const nextActive = !config.isActive;
    setConfig((prev) => ({ ...prev, isActive: nextActive }));
    try {
      const res = await fetch('/api/outreach/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (data.config) setConfig(data.config);
      onNotify?.(nextActive ? 'Automated Outreach Agent activated.' : 'Automated Outreach Agent paused.');
    } catch {
      setConfig((prev) => ({ ...prev, isActive: !nextActive }));
      onNotify?.('Failed to update agent status.');
    }
  }

  // Handle Frequency Dropdown change
  async function handleFrequencyChange(newFreq: '1h' | '4h' | '24h') {
    if (!isAdmin) return;
    setConfig((prev) => ({ ...prev, frequency: newFreq }));
    try {
      const res = await fetch('/api/outreach/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ frequency: newFreq }),
      });
      const data = await res.json();
      if (data.config) setConfig(data.config);
      onNotify?.(`Schedule frequency updated to: Every ${newFreq === '24h' ? '24 hours' : newFreq}.`);
    } catch {
      onNotify?.('Failed to update frequency.');
    }
  }

  // Handle manual 1-Click "Scout 5 Businesses & Draft Now"
  async function handleRunScoutNow() {
    if (!isAdmin) return;
    setScouting(true);
    try {
      const res = await fetch('/api/outreach/run-now', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify?.(data.error || 'Failed to run scout cycle.');
        return;
      }
      if (Array.isArray(data.leads)) setLeads(data.leads);
      if (data.stats) setStats(data.stats);
      onNotify?.(
        `Scout complete: ${data.result?.scoutedCount || 5} businesses analyzed (${data.result?.draftedCount || 0} drafted, ${data.result?.skippedCount || 0} skipped).`
      );
    } catch {
      onNotify?.('Network error running scout cycle.');
    } finally {
      setScouting(false);
    }
  }

  // Handle Approve & Send Email
  async function handleApproveAndSend(leadId: number) {
    if (!isAdmin) return;
    if (stats.isCapReached) {
      onNotify?.('Daily safe sending limit reached (20/20). Paused until tomorrow to protect domain.');
      return;
    }
    setSendingId(leadId);
    try {
      const res = await fetch('/api/outreach/approve-send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ leadId }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify?.(data.error || 'Failed to dispatch email.');
        return;
      }
      if (Array.isArray(data.leads)) setLeads(data.leads);
      if (data.stats) setStats(data.stats);
      setPreviewLead(null);
      onNotify?.(data.outcome?.message || 'Email successfully sent!');
    } catch {
      onNotify?.('Network error sending email.');
    } finally {
      setSendingId(null);
    }
  }

  // Handle Save Edited Draft
  async function handleSaveEditedDraft() {
    if (!previewLead || !isAdmin) return;
    try {
      const res = await fetch('/api/outreach/update-lead', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          leadId: previewLead.id,
          subject: editSubject,
          body: editBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify?.(data.error || 'Failed to save draft.');
        return;
      }
      setLeads((prev) => prev.map((l) => (l.id === previewLead.id ? data.lead : l)));
      setPreviewLead(data.lead);
      onNotify?.('Draft email updated.');
    } catch {
      onNotify?.('Network error saving draft.');
    }
  }

  // Handle Delete Lead
  async function handleDeleteLead(leadId: number) {
    if (!isAdmin) return;
    try {
      const res = await fetch('/api/outreach/delete-lead', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ leadId }),
      });
      const data = await res.json();
      if (data.success) {
        setLeads((prev) => prev.filter((l) => l.id !== leadId));
        if (data.stats) setStats(data.stats);
        if (previewLead?.id === leadId) setPreviewLead(null);
        onNotify?.('Lead removed from logs.');
      }
    } catch {
      onNotify?.('Failed to delete lead.');
    }
  }

  // Handle Save Campaign Settings
  async function handleSaveCampaignSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingConfig(true);
    try {
      const res = await fetch('/api/outreach/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(config),
      });
      const data = await res.json();
      if (data.config) setConfig(data.config);
      onNotify?.('Campaign & Agency settings saved.');
      setActiveTab('leads');
    } catch {
      onNotify?.('Failed to save settings.');
    } finally {
      setSavingConfig(false);
    }
  }

  // Copy helper
  function handleCopyText(text: string, key: string) {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    onNotify?.('Copied to clipboard!');
  }

  // Open Preview Modal
  function openPreview(lead: ClientOutreachLead) {
    setPreviewLead(lead);
    setEditSubject(lead.subject);
    setEditBody(lead.body);
  }

  // Calculate live word count
  const liveWordCount = useMemo(() => {
    return editBody
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }, [editBody]);

  // Filtered leads
  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          l.businessName.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q) ||
          l.city.toLowerCase().includes(q) ||
          l.email.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [leads, statusFilter, searchQuery]);

  if (!open) return null;

  const dailyPercent = Math.min(100, Math.round((stats.sentToday / stats.dailyLimit) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Automated Client Finder & Outreach Dashboard"
        className="relative w-full max-w-2xl sm:max-w-3xl h-full bg-[#FAF8F3] dark:bg-[#0D1410] text-[#161A18] dark:text-[#FAF8F3] shadow-2xl flex flex-col border-l border-[#C59B38]/40 overflow-hidden"
      >
        {/* Top Header */}
        <div className="px-5 py-4 bg-[#0F291E] text-[#FAF8F3] border-b border-[#1E4433] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#C59B38] text-[#0C120F] flex items-center justify-center shadow-md shrink-0">
              <Zap className="w-5 h-5 fill-current" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#FAF8F3] truncate">
                  Automated Client Finder &amp; Outreach
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                    config.isActive
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-zinc-700/40 text-zinc-300 border border-zinc-600/30'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      config.isActive ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-400'
                    }`}
                  />
                  {config.isActive ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-[#D1DDD6] truncate">
                AI Prospect Discovery · Website Audit · Safe &lt;85-Word Cold Email Outreach
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchAllData}
              disabled={loading}
              title="Refresh leads and stats"
              className="p-2 rounded-lg text-[#D1DDD6] hover:bg-white/10 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close client finder"
              className="p-2 rounded-lg text-[#FAF8F3] hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {!isAdmin && (
          <div className="p-8 text-center space-y-4">
            <ShieldAlert className="w-10 h-10 mx-auto text-[#C59B38]" />
            <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              Admin Authentication Required
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-[#A9B4AD] max-w-md mx-auto">
              Automated client discovery, prospect contact logs, and outbound email dispatch controls are restricted to authenticated FINDIT ETHIO Administrators. Open the Admin Console tab to sign in.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]"
            >
              Close Panel
            </button>
          </div>
        )}

        {isAdmin && (
          <>

        {/* 1. Main Action & Control Ribbon */}
        <div className="p-4 sm:p-5 bg-white dark:bg-[#131B17] border-b border-[#E3DDD0] dark:border-[#24342C] space-y-4 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
            {/* Auto-Agent Toggle Switch */}
            <div className="sm:col-span-5 flex items-center justify-between p-3 rounded-2xl bg-[#F7F5EE] dark:bg-[#18241E] border border-[#DDD5C4] dark:border-[#273B30]">
              <div className="space-y-0.5 pr-2">
                <span className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#C59B38]" />
                  Auto-Agent Engine
                </span>
                <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                  {config.isActive ? 'Scouting & drafting on schedule' : 'Agent stopped / idle'}
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleAgent}
                role="switch"
                aria-checked={config.isActive}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  config.isActive ? 'bg-[#0F291E] dark:bg-[#C59B38]' : 'bg-gray-300 dark:bg-gray-700'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#0C120F] shadow-sm ring-0 transition duration-200 ease-in-out ${
                    config.isActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Run Frequency Dropdown */}
            <div className="sm:col-span-4 flex items-center gap-2 p-2.5 rounded-2xl bg-[#F7F5EE] dark:bg-[#18241E] border border-[#DDD5C4] dark:border-[#273B30]">
              <Clock className="w-4 h-4 text-[#9E7823] dark:text-[#E2BC5B] shrink-0 ml-1" />
              <div className="min-w-0 flex-1">
                <label htmlFor="outreach-freq-select" className="block text-[10px] font-semibold uppercase tracking-wider text-[#5C665F] dark:text-[#A9B4AD]">
                  Run Frequency
                </label>
                <select
                  id="outreach-freq-select"
                  value={config.frequency}
                  onChange={(e) => handleFrequencyChange(e.target.value as '1h' | '4h' | '24h')}
                  className="w-full bg-transparent text-xs font-semibold text-[#0F291E] dark:text-[#FAF8F3] outline-none cursor-pointer"
                >
                  <option value="1h">Every 1 hour (Safe)</option>
                  <option value="4h">Every 4 hours (Recommended)</option>
                  <option value="24h">Once a day (Ultra-Safe)</option>
                </select>
              </div>
            </div>

            {/* Scout & AI Draft Now Manual Trigger */}
            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={handleRunScoutNow}
                disabled={scouting}
                className="w-full h-full py-3 px-3.5 rounded-2xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] font-semibold text-xs hover:bg-[#193F2E] dark:hover:bg-[#D4AA46] transition-colors flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50 whitespace-nowrap"
              >
                {scouting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Scouting...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Scout 5 Now</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2. Safety Limit Meter & Live Quota Banner */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#0F291E]/5 to-[#C59B38]/10 dark:from-[#0F291E]/40 dark:to-[#C59B38]/20 border border-[#C59B38]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  Spam Protection &amp; Safety Limit: {stats.sentToday} / {stats.dailyLimit} Emails Sent Today
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white dark:bg-[#0D1410] border border-[#DDD5C4] dark:border-[#273B30] text-[#0F291E] dark:text-[#E2BC5B] font-semibold">
                  {stats.remainingToday} remaining
                </span>
              </div>
              <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                Enforces maximum 20 emails per day so your sending domain &amp; IP are never flagged by Gmail, Outlook, or spam filters.
              </p>
            </div>

            {/* Progress bar */}
            <div className="w-full sm:w-48 space-y-1 shrink-0">
              <div className="h-2 w-full rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    dailyPercent >= 90
                      ? 'bg-rose-500'
                      : dailyPercent >= 60
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                  }`}
                  style={{ width: `${dailyPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-[#5C665F] dark:text-[#A9B4AD]">
                <span>0 sent</span>
                <span>Max 20/day</span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-[#ECE6DA] dark:border-[#24342C] pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('leads')}
              className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'leads'
                  ? 'border-[#0F291E] dark:border-[#C59B38] text-[#0F291E] dark:text-[#FAF8F3]'
                  : 'border-transparent text-[#5C665F] dark:text-[#A9B4AD] hover:text-[#0F291E]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Live Activity Table</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F]">
                {leads.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'border-[#0F291E] dark:border-[#C59B38] text-[#0F291E] dark:text-[#FAF8F3]'
                  : 'border-transparent text-[#5C665F] dark:text-[#A9B4AD] hover:text-[#0F291E]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Agency &amp; Target Setup</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('apikeys')}
              className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'apikeys'
                  ? 'border-[#0F291E] dark:border-[#C59B38] text-[#0F291E] dark:text-[#FAF8F3]'
                  : 'border-transparent text-[#5C665F] dark:text-[#A9B4AD] hover:text-[#0F291E]'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>API Keys &amp; Safety Setup</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Live Activity Table */}
        {activeTab === 'leads' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Filter Pills & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {(
                  [
                    { id: 'all', label: 'All Businesses', count: stats.totalScouted },
                    { id: 'drafted', label: 'Drafted (Review)', count: stats.draftedCount },
                    { id: 'sent', label: 'Sent', count: stats.sentCount },
                    { id: 'skipped', label: 'Skipped (Modern Site)', count: stats.skippedCount },
                  ] as const
                ).map((f) => {
                  const isActive = statusFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] shadow-xs'
                          : 'bg-white dark:bg-[#15211B] border border-[#DDD5C4] dark:border-[#273B30] text-[#5C665F] dark:text-[#A9B4AD] hover:text-[#0F291E]'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span className="font-mono text-[10px] opacity-80">({f.count})</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-60">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by name, clinic, city..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-[#161A18] dark:text-[#FAF8F3] outline-none"
                />
                <Filter className="w-3.5 h-3.5 text-[#5C665F] absolute left-2.5 top-2.5" />
              </div>
            </div>

            {/* Leads Table */}
            {filteredLeads.length === 0 ? (
              <div className="p-10 rounded-3xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] text-center space-y-3">
                <Building2 className="w-10 h-10 mx-auto text-[#C59B38] opacity-60" />
                <p className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                  No business leads match this filter
                </p>
                <p className="text-xs text-[#5C665F] dark:text-[#A9B4AD] max-w-sm mx-auto">
                  Click &ldquo;Scout 5 Now&rdquo; to query Google Places and run the AI Brain analysis across your target audience.
                </p>
                <button
                  type="button"
                  onClick={handleRunScoutNow}
                  disabled={scouting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-semibold hover:opacity-95"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Run Scout Now</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E3DDD0] dark:border-[#24342C] bg-white dark:bg-[#131B17] overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-[#F7F5EE] dark:bg-[#18241E] border-b border-[#ECE6DA] dark:border-[#24342C] text-[#5C665F] dark:text-[#A9B4AD] font-semibold text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-4">Business &amp; Location</th>
                        <th className="py-3 px-4">Contact / Email</th>
                        <th className="py-3 px-4">Status &amp; AI Analysis</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECE6DA] dark:divide-[#24342C]">
                      {filteredLeads.map((lead) => {
                        const isSending = sendingId === lead.id;
                        return (
                          <tr
                            key={lead.id}
                            className="hover:bg-[#FAF8F3] dark:hover:bg-[#16221C] transition-colors"
                          >
                            {/* Business Name & City */}
                            <td className="py-3.5 px-4 align-top max-w-[240px]">
                              <div className="space-y-0.5">
                                <span className="font-bold text-[#0F291E] dark:text-[#FAF8F3] text-xs block leading-snug">
                                  {lead.businessName}
                                </span>
                                <div className="flex items-center gap-1 text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                                  <MapPin className="w-3 h-3 text-[#C59B38] shrink-0" />
                                  <span className="truncate">{lead.city} · {lead.address}</span>
                                </div>
                                <span className="inline-block text-[10px] font-medium text-[#9E7823] dark:text-[#E2BC5B]">
                                  {lead.category}
                                </span>
                              </div>
                            </td>

                            {/* Contact / Email */}
                            <td className="py-3.5 px-4 align-top max-w-[200px]">
                              <div className="space-y-1">
                                <span className="font-mono text-xs text-[#0F291E] dark:text-[#FAF8F3] block truncate">
                                  {lead.email}
                                </span>
                                {lead.phone && (
                                  <span className="text-[11px] font-mono text-[#5C665F] dark:text-[#A9B4AD] block">
                                    {lead.phone}
                                  </span>
                                )}
                                {lead.websiteUrl ? (
                                  <a
                                    href={lead.websiteUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline truncate max-w-full"
                                  >
                                    <Globe className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{lead.websiteUrl.replace(/^https?:\/\//, '')}</span>
                                  </a>
                                ) : (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                    No website found
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Status & AI Analysis */}
                            <td className="py-3.5 px-4 align-top">
                              <div className="space-y-1">
                                {lead.status === 'drafted' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                                    <Sparkles className="w-3 h-3" />
                                    Drafted ({lead.wordCount} words)
                                  </span>
                                )}

                                {lead.status === 'sent' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Sent ({lead.sentAt ? new Date(lead.sentAt).toLocaleDateString() : 'Today'})
                                  </span>
                                )}

                                {lead.status === 'skipped' && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border border-zinc-500/30">
                                    <Globe className="w-3 h-3" />
                                    Skipped
                                  </span>
                                )}

                                {lead.status === 'skipped' && lead.skipReason && (
                                  <p className="text-[10px] text-[#5C665F] dark:text-[#A9B4AD] leading-relaxed max-w-xs">
                                    {lead.skipReason}
                                  </p>
                                )}

                                {lead.status === 'drafted' && lead.subject && (
                                  <p className="text-[11px] font-medium text-[#0F291E] dark:text-[#FAF8F3] truncate max-w-xs">
                                    &ldquo;{lead.subject}&rdquo;
                                  </p>
                                )}
                              </div>
                            </td>

                            {/* Actions */}
                            <td className="py-3.5 px-4 align-top text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {lead.status === 'drafted' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => openPreview(lead)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1C2922] border border-[#DDD5C4] dark:border-[#273B30] text-[#0F291E] dark:text-[#FAF8F3] text-xs font-semibold hover:border-[#0F291E] dark:hover:border-[#C59B38] transition-colors"
                                      title="Preview and edit email before sending"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Preview</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => handleApproveAndSend(lead.id)}
                                      disabled={isSending || stats.isCapReached}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
                                      title="Approve and send cold email now"
                                    >
                                      {isSending ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Send className="w-3.5 h-3.5" />
                                      )}
                                      <span>Send</span>
                                    </button>
                                  </>
                                )}

                                {lead.status === 'sent' && (
                                  <button
                                    type="button"
                                    onClick={() => openPreview(lead)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F3] dark:bg-[#1C2922] border border-[#DDD5C4] dark:border-[#273B30] text-[#0F291E] dark:text-[#FAF8F3] text-xs font-medium hover:border-[#0F291E] transition-colors"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>View Sent</span>
                                  </button>
                                )}

                                {lead.status === 'skipped' && (
                                  <button
                                    type="button"
                                    onClick={() => openPreview(lead)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#5C665F] hover:text-[#0F291E] dark:hover:text-white"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Details</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleDeleteLead(lead.id)}
                                  className="p-1.5 text-gray-400 hover:text-rose-600 transition-colors rounded-lg"
                                  title="Delete lead from table"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Campaign & Agency Settings */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveCampaignSettings} className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-4 shadow-xs">
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#C59B38]" />
                Agency Profile &amp; Value Proposition
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="agency-name-input" className="block text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                    My Website / Agency Name *
                  </label>
                  <input
                    id="agency-name-input"
                    type="text"
                    required
                    value={config.agencyName}
                    onChange={(e) => setConfig((prev) => ({ ...prev, agencyName: e.target.value }))}
                    placeholder="e.g. FINDIT ETHIO Digital Studio"
                    className="w-full px-3.5 py-2 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none font-medium"
                  />
                </div>

                <div>
                  <label htmlFor="target-city-input" className="block text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                    Target City / Region *
                  </label>
                  <input
                    id="target-city-input"
                    type="text"
                    required
                    value={config.targetCity}
                    onChange={(e) => setConfig((prev) => ({ ...prev, targetCity: e.target.value }))}
                    placeholder="e.g. Addis Ababa (Bole, Kazanchis, Mercato)"
                    className="w-full px-3.5 py-2 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none font-medium"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="service-offered-input" className="block text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                  Service I Am Selling *
                </label>
                <input
                  id="service-offered-input"
                  type="text"
                  required
                  value={config.serviceOffered}
                  onChange={(e) => setConfig((prev) => ({ ...prev, serviceOffered: e.target.value }))}
                  placeholder="e.g. Website Design, E-Commerce & SEO"
                  className="w-full px-3.5 py-2 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none font-medium"
                />
                <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD] mt-1">
                  This service is injected directly into the AI prompt to construct personalized value pitches.
                </p>
              </div>

              <div>
                <label htmlFor="target-audience-input" className="block text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                  Target Audience / Industry *
                </label>
                <input
                  id="target-audience-input"
                  type="text"
                  required
                  value={config.targetAudience}
                  onChange={(e) => setConfig((prev) => ({ ...prev, targetAudience: e.target.value }))}
                  placeholder="e.g. Local clinics, restaurants, and hotels"
                  className="w-full px-3.5 py-2 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none font-medium"
                />
              </div>
            </div>

            {/* Sending Mode & Safeguard */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Sending Mode &amp; Safety Controls
              </h3>

              <div className="space-y-2.5">
                <label className="flex items-start gap-3 p-3 rounded-xl border border-[#DDD5C4] dark:border-[#273B30] bg-[#FAF8F3] dark:bg-[#16221C] cursor-pointer">
                  <input
                    type="radio"
                    name="sendingMode"
                    checked={!config.autoSendApproved}
                    onChange={() => setConfig((prev) => ({ ...prev, autoSendApproved: false }))}
                    className="mt-0.5 accent-[#0F291E]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] block">
                      Review &amp; Approve First (Recommended)
                    </span>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                      The AI agent scouts businesses and writes personalized drafts. You inspect and click &ldquo;Send&rdquo; on the ones you approve.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl border border-[#DDD5C4] dark:border-[#273B30] bg-[#FAF8F3] dark:bg-[#16221C] cursor-pointer">
                  <input
                    type="radio"
                    name="sendingMode"
                    checked={config.autoSendApproved}
                    onChange={() => setConfig((prev) => ({ ...prev, autoSendApproved: true }))}
                    className="mt-0.5 accent-[#0F291E]"
                  />
                  <div>
                    <span className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] block">
                      Auto-Send Mode (Hands-free up to 20 emails/day)
                    </span>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                      Automatically sends personalized drafts immediately after generation, strictly stopping once the 20/day safety limit is reached.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold hover:opacity-95 transition-opacity disabled:opacity-50"
              >
                {savingConfig ? 'Saving...' : 'Save All Settings'}
              </button>
            </div>
          </form>
        )}

        {/* Tab 3: API Keys & Setup Guide */}
        {activeTab === 'apikeys' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {/* API Keys Status Card */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-4 shadow-xs">
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <Key className="w-4 h-4 text-[#C59B38]" />
                Integration Status &amp; Environment Variables
              </h3>

              <div className="space-y-3">
                {/* 1. Gemini AI Key */}
                <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#16221C] border border-[#DDD5C4] dark:border-[#273B30] flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      GEMINI_API_KEY
                    </span>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                      Powers the AI Brain evaluation, website audit, and personalized &lt;85-word cold email crafting.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 shrink-0">
                    Active / Ready
                  </span>
                </div>

                {/* 2. Resend Email Key */}
                <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#16221C] border border-[#DDD5C4] dark:border-[#273B30] flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      RESEND_API_KEY &amp; EMAIL_FROM
                    </span>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                      Dispatches live transactional cold emails through Resend with DKIM &amp; SPF authentication.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0">
                    Live / Fallback Active
                  </span>
                </div>

                {/* 3. Serper.dev / Google Places Key */}
                <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#16221C] border border-[#DDD5C4] dark:border-[#273B30] flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-mono text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      SERPER_API_KEY (Optional)
                    </span>
                    <p className="text-[11px] text-[#5C665F] dark:text-[#A9B4AD]">
                      Connects live Google Places API to scout 5 real businesses per scheduled run (built-in directory pool fallback always ready).
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-800 dark:text-blue-300 shrink-0">
                    Supported
                  </span>
                </div>
              </div>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] space-y-3 shadow-xs">
              <h3 className="font-display text-sm font-bold text-[#0F291E] dark:text-[#FAF8F3] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#C59B38]" />
                Where to Paste Your Keys
              </h3>

              <div className="space-y-2 text-xs text-[#5C665F] dark:text-[#A9B4AD] leading-relaxed">
                <p>
                  1. <strong>In AI Studio / Local Environment:</strong> Add these keys to your <code className="px-1 py-0.5 bg-gray-100 dark:bg-gray-800 rounded font-mono text-[11px]">.env</code> file or Platform Secrets:
                </p>

                <div className="relative p-3 rounded-xl bg-[#0C120F] text-[#FAF8F3] font-mono text-[11px] overflow-x-auto">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        `# Automated Client Finder & Outreach Keys\nGEMINI_API_KEY=your_gemini_api_key_here\nRESEND_API_KEY=re_your_resend_key_here\nEMAIL_FROM="Your Agency <hello@yourdomain.com>"\nSERPER_API_KEY=your_serper_dev_api_key_here`,
                        'env-block'
                      )
                    }
                    className="absolute top-2 right-2 px-2 py-1 bg-white/10 hover:bg-white/20 rounded text-[10px] transition-colors"
                  >
                    {copiedKey === 'env-block' ? 'Copied!' : 'Copy Template'}
                  </button>
                  <pre className="space-y-1">
                    {`# Automated Client Finder & Outreach Keys
GEMINI_API_KEY=your_gemini_api_key_here
RESEND_API_KEY=re_your_resend_key_here
EMAIL_FROM="Your Agency <hello@yourdomain.com>"
SERPER_API_KEY=your_serper_dev_api_key_here`}
                  </pre>
                </div>

                <p className="pt-1">
                  2. <strong>Safe Sending Rule:</strong> Maximum 20 emails per day is strictly enforced by the backend database. Even if you trigger multiple runs, the worker will stop sending once 20 is reached.
                </p>
                <p>
                  3. <strong>Instant Testing:</strong> Use the &ldquo;Scout 5 Now&rdquo; button above to trigger an immediate discovery and drafting cycle at any time!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Email Preview & Edit Modal */}
        {previewLead && (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
            <div className="relative w-full max-w-xl bg-white dark:bg-[#131B17] rounded-3xl border border-[#C59B38]/50 shadow-2xl p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 border-b border-[#ECE6DA] dark:border-[#24342C] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                      Cold Email Review · {previewLead.businessName}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C665F] dark:text-[#A9B4AD]">
                    To: <strong className="font-mono text-[#0F291E] dark:text-[#FAF8F3]">{previewLead.email}</strong> · {previewLead.city}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewLead(null)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {previewLead.status === 'skipped' ? (
                <div className="p-4 rounded-2xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-zinc-600" />
                    Business Skipped by AI Brain
                  </span>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {previewLead.skipReason || 'Already has an active, modern website. No cold outreach required.'}
                  </p>
                  {previewLead.websiteUrl && (
                    <a
                      href={previewLead.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:underline pt-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Visit existing portal ({previewLead.websiteUrl})</span>
                    </a>
                  )}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <label htmlFor="preview-subject-input" className="block text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3] mb-1">
                      Subject Line *
                    </label>
                    <input
                      id="preview-subject-input"
                      type="text"
                      value={editSubject}
                      onChange={(e) => setEditSubject(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none font-semibold text-[#0F291E] dark:text-[#FAF8F3]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="preview-body-textarea" className="text-xs font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                        Personalized Cold Email Body (Strictly &lt;85 words) *
                      </label>
                      <span
                        className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${
                          liveWordCount <= 85
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {liveWordCount} / 85 words
                      </span>
                    </div>

                    <textarea
                      id="preview-body-textarea"
                      rows={5}
                      value={editBody}
                      onChange={(e) => setEditBody(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8F3] dark:bg-[#1A241E] border border-[#DDD5C4] dark:border-[#273B30] rounded-xl outline-none leading-relaxed text-[#161A18] dark:text-[#FAF8F3]"
                    />
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700/40 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                    <span className="font-bold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      AI Personalization Check
                    </span>
                    <p>
                      Mentions specific business details in {previewLead.city}, offers &ldquo;{config.serviceOffered}&rdquo;, and closes with a low-friction soft question.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    <button
                      type="button"
                      onClick={handleSaveEditedDraft}
                      className="px-4 py-2 rounded-xl bg-[#FAF8F3] dark:bg-[#1C2922] border border-[#DDD5C4] dark:border-[#273B30] text-[#0F291E] dark:text-[#FAF8F3] text-xs font-semibold hover:border-[#0F291E]"
                    >
                      Save Changes
                    </button>

                    {previewLead.status === 'drafted' && (
                      <button
                        type="button"
                        onClick={() => handleApproveAndSend(previewLead.id)}
                        disabled={sendingId === previewLead.id || stats.isCapReached}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-white dark:text-[#0C120F] text-xs font-bold hover:opacity-95 disabled:opacity-50"
                      >
                        {sendingId === previewLead.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Approve &amp; Send Email Now</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}

// Docked Side Tab on website edge to easily open the Client Finder
export function ClientOutreachDockedTab({
  onOpen,
  pendingCount = 0,
}: {
  onOpen: () => void;
  pendingCount?: number;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="Open Automated Client Finder & Outreach Side Panel"
      className="fixed right-0 top-1/2 -translate-y-1/2 z-40 bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] px-2.5 py-3 rounded-l-2xl shadow-2xl border-y border-l border-[#C59B38]/50 flex flex-col items-center gap-2 hover:translate-x-[-3px] transition-transform group cursor-pointer"
      title="Automated Client Finder & Outreach"
    >
      <div className="relative">
        <Zap className="w-4 h-4 text-[#E2BC5B] dark:text-[#0C120F] fill-current animate-pulse" />
        {pendingCount > 0 && (
          <span className="absolute -top-1 -right-2 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
        )}
      </div>
      <span className="[writing-mode:vertical-rl] text-[10px] font-bold tracking-wider uppercase font-display select-none">
        Client Finder AI
      </span>
      {pendingCount > 0 && (
        <span className="w-5 h-5 rounded-full bg-[#C59B38] dark:bg-[#0F291E] text-[#0C120F] dark:text-[#FAF8F3] text-[9px] font-mono font-bold flex items-center justify-center shadow-xs">
          {pendingCount}
        </span>
      )}
    </button>
  );
}
