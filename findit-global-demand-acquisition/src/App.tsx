import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, FileEdit, Users } from 'lucide-react';

type Tab = 'partners' | 'content' | 'intent' | 'intelligence';

export function AcquisitionApp() {
  const [tab, setTab] = useState<Tab>('partners');
  const [notice, setNotice] = useState('');
  const [partners, setPartners] = useState<Array<Record<string, unknown>>>([]);
  const [campaigns, setCampaigns] = useState<Array<Record<string, unknown>>>([]);
  const [assets, setAssets] = useState<Array<Record<string, unknown>>>([]);
  const [leads, setLeads] = useState<Array<Record<string, unknown>>>([]);
  const [intel, setIntel] = useState<{ channelPerformance: Array<Record<string, unknown>>; spendPolicy: string } | null>(null);
  const [selectedDash, setSelectedDash] = useState<Record<string, unknown> | null>(null);

  const [partnerForm, setPartnerForm] = useState({
    name: '',
    email: '',
    partnerType: 'affiliate_publisher',
    primaryChannel: 'whatsapp',
    commissionSplitPct: '75',
  });
  const [contentForm, setContentForm] = useState({ title: '', contentType: 'buying_guide', bodyText: '' });

  const loadAll = useCallback(async () => {
    const [pRes, cRes, aRes, lRes, iRes] = await Promise.all([
      fetch('/api/fgdan/partners'),
      fetch('/api/fgdan/campaigns'),
      fetch('/api/fgdan/content'),
      fetch('/api/fgdan/intent-leads'),
      fetch('/api/fgdan/intelligence'),
    ]);
    if (pRes.ok) setPartners((await pRes.json()).partners || []);
    if (cRes.ok) setCampaigns((await cRes.json()).campaigns || []);
    if (aRes.ok) setAssets((await aRes.json()).assets || []);
    if (lRes.ok) setLeads((await lRes.json()).leads || []);
    if (iRes.ok) setIntel(await iRes.json());
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function registerPartner(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgdan/partners/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...partnerForm, commissionSplitPct: Number(partnerForm.commissionSplitPct) }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Partner registration failed.');
      return;
    }
    setNotice(`Registered partner ${d.partner.name} (${d.partner.ref_code}).`);
    setPartnerForm((f) => ({ ...f, name: '', email: '' }));
    await loadAll();
  }

  async function openDashboard(id: number) {
    const res = await fetch(`/api/fgdan/partners/${id}/dashboard`);
    if (res.ok) setSelectedDash(await res.json());
  }

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgdan/content/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(contentForm),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Draft creation failed.');
      return;
    }
    setNotice(`Content asset ${d.asset.asset_uid} saved in approval queue.`);
    setContentForm({ title: '', contentType: 'buying_guide', bodyText: '' });
    await loadAll();
  }

  async function approveAsset(id: number) {
    await fetch(`/api/fgdan/content/${id}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvedBy: 'Editorial Lead' }),
    });
    setNotice('Editorial approval recorded; asset ready to publish.');
    await loadAll();
  }

  async function publishAsset(id: number) {
    const res = await fetch(`/api/fgdan/content/${id}/publish`, { method: 'POST' });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Publish blocked.');
      return;
    }
    setNotice(`Published ${d.asset.asset_uid} to authorized channel.`);
    await loadAll();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#partners" onClick={(e) => { e.preventDefault(); setTab('partners'); }} className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            FINDIT Acquisition
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { id: 'partners', label: 'Partners' },
              { id: 'content', label: 'Editorial Queue' },
              { id: 'intent', label: 'Purchase Intent' },
              { id: 'intelligence', label: 'Intelligence' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as Tab)}
                className={`whitespace-nowrap shrink-0 cursor-pointer ${tab === item.id ? 'text-slate-900 underline underline-offset-4' : 'hover:text-slate-900'}`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <button type="button" onClick={() => setTab('partners')} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg whitespace-nowrap shrink-0 cursor-pointer">
            Join Network
          </button>
        </div>
      </header>

      {notice && (
        <div className="max-w-7xl mx-auto px-6 pt-4">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-xs flex justify-between">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-slate-500 cursor-pointer">Close</button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {tab === 'partners' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={registerPartner} className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h1 className="text-base font-bold flex items-center gap-2"><Users className="w-4 h-4" /> Self-Service Partner Registration</h1>
              <input required value={partnerForm.name} onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })} placeholder="Partner / Creator Name *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <input required type="email" value={partnerForm.email} onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })} placeholder="Partner Email *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <select value={partnerForm.partnerType} onChange={(e) => setPartnerForm({ ...partnerForm, partnerType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                <option value="affiliate_publisher">Affiliate Publisher</option>
                <option value="content_creator">Content Creator</option>
                <option value="influencer">Influencer</option>
                <option value="blogger">Blogger</option>
                <option value="community_promoter">Community Promoter</option>
                <option value="business_referral">Business Referral Partner</option>
              </select>
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-md font-semibold cursor-pointer">Register &amp; Generate Ref Code</button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <h2 className="text-base font-bold">Partners ({partners.length}) &amp; Campaigns ({campaigns.length})</h2>
              <div className="divide-y divide-slate-200 text-xs">
                {partners.map((p) => (
                  <div key={String(p.id)} className="py-2.5 flex justify-between items-center">
                    <div>
                      <p className="font-semibold">{String(p.name)} · <span className="font-mono">{String(p.ref_code)}</span></p>
                      <p className="text-slate-500">{String(p.partner_type)} · Split {String(p.commission_split_pct)}%</p>
                    </div>
                    <button type="button" onClick={() => void openDashboard(Number(p.id))} className="px-3 py-1.5 border border-slate-300 rounded-md cursor-pointer">
                      View Statement
                    </button>
                  </div>
                ))}
              </div>
              {selectedDash && (
                <div className="pt-3 border-t border-slate-200 grid grid-cols-3 gap-3 text-xs">
                  {Object.entries((selectedDash.metrics as Record<string, number>) || {}).map(([k, v]) => (
                    <div key={k} className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <p className="text-slate-500">{k}</p>
                      <p className="font-mono font-bold text-sm tabular-nums">{v.toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'content' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={createDraft} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h1 className="text-base font-bold flex items-center gap-2"><FileEdit className="w-4 h-4" /> Prepare Original Content Asset</h1>
              <input required value={contentForm.title} onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })} placeholder="Article / Guide Title *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <select value={contentForm.contentType} onChange={(e) => setContentForm({ ...contentForm, contentType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                <option value="comparison_article">Product Comparison Article</option>
                <option value="buying_guide">Buying Guide</option>
                <option value="supplier_intro">Supplier Introduction</option>
                <option value="social_post">Social Media Post</option>
                <option value="newsletter">Email Newsletter</option>
                <option value="video_script">Promotional Video Script</option>
              </select>
              <textarea required rows={4} value={contentForm.bodyText} onChange={(e) => setContentForm({ ...contentForm, bodyText: e.target.value })} placeholder="Original helpful copy *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-md font-semibold cursor-pointer">Save for Editorial Review</button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h2 className="text-base font-bold">Human-Gated Content Queue ({assets.length})</h2>
              <div className="divide-y divide-slate-200">
                {assets.map((a) => (
                  <div key={String(a.id)} className="py-3 flex justify-between gap-3 items-center">
                    <div>
                      <p className="font-semibold text-sm">{String(a.title)}</p>
                      <p className="text-slate-500 font-mono">{String(a.asset_uid)} · {String(a.status)}</p>
                    </div>
                    <div className="flex gap-2">
                      {a.status === 'pending_human_approval' && (
                        <button type="button" onClick={() => void approveAsset(Number(a.id))} className="px-3 py-1.5 bg-slate-900 text-white rounded-md cursor-pointer">Approve</button>
                      )}
                      {a.status === 'approved_ready' && (
                        <button type="button" onClick={() => void publishAsset(Number(a.id))} className="px-3 py-1.5 bg-emerald-700 text-white rounded-md cursor-pointer">Publish</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'intent' && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <h1 className="text-base font-bold flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Spam-Free Permitted Intent Discovery ({leads.length})</h1>
            <p className="text-xs text-slate-600">Only permitted public procurement notices, buyer requests, and opt-in community signals are indexed.</p>
            <div className="divide-y divide-slate-200 text-xs">
              {leads.map((l) => (
                <div key={String(l.id)} className="py-2.5 flex justify-between">
                  <div>
                    <p className="font-semibold">{String(l.topic)}</p>
                    <p className="text-slate-500">{String(l.source_type)} · {String(l.evidence_note)}</p>
                  </div>
                  <span className="font-mono text-slate-500">{String(l.intent_uid)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'intelligence' && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
            <h1 className="text-base font-bold flex items-center gap-2"><BarChart3 className="w-4 h-4" /> Distribution Channel Intelligence</h1>
            <p className="text-xs text-slate-600">{intel?.spendPolicy || 'Zero unauthorized ad spend.'}</p>
            <div className="divide-y divide-slate-200 text-xs">
              {(intel?.channelPerformance || []).map((c, idx) => (
                <div key={idx} className="py-2.5 flex justify-between font-mono">
                  <span>{String(c.channel)}</span>
                  <span>{Number(c.conversions_count)} verified conversions · {Number(c.net_findit_revenue_etb).toLocaleString()} ETB net</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
