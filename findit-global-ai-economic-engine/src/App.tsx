import { useCallback, useEffect, useState } from 'react';
import { Briefcase, Cpu, Network, Radar } from 'lucide-react';

type Tab = 'radar' | 'factory' | 'network' | 'enterprise';

export function EconomicEngineApp() {
  const [tab, setTab] = useState<Tab>('radar');
  const [notice, setNotice] = useState('');
  const [discoveries, setDiscoveries] = useState<Array<Record<string, unknown>>>([]);
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [network, setNetwork] = useState<{ entities: Array<Record<string, unknown>>; offerings: Array<Record<string, unknown>> }>({
    entities: [],
    offerings: [],
  });
  const [plansCatalog, setPlansCatalog] = useState<Array<Record<string, unknown>>>([]);
  const [jobs, setJobs] = useState<Array<Record<string, unknown>>>([]);

  const [radarForm, setRadarForm] = useState({
    title: '',
    sourceName: 'Public Procurement Bulletin',
    sourceType: 'public_procurement',
    signalCategory: 'insufficient_supply',
    category: 'Commercial Coffee & Agro-Processing Equipment',
    regionCity: 'Addis Ababa, Ethiopia',
    evidenceSummary: '',
    evidenceCount: '3',
    confidenceScore: '0.82',
    commercialPermissions: 'Public open procurement bulletin authorized for aggregation',
  });

  const [entityForm, setEntityForm] = useState({ companyName: '', entityType: 'business', country: 'Ethiopia', city: 'Addis Ababa' });

  const loadAll = useCallback(async () => {
    const [rRes, oRes, nRes, eRes, jRes] = await Promise.all([
      fetch('/api/fgee/radar'),
      fetch('/api/fgee/opportunities'),
      fetch('/api/fgee/network'),
      fetch('/api/fgee/enterprise/plans'),
      fetch('/api/fgee/jobs'),
    ]);
    if (rRes.ok) setDiscoveries((await rRes.json()).discoveries || []);
    if (oRes.ok) setPlans((await oRes.json()).plans || []);
    if (nRes.ok) setNetwork(await nRes.json());
    if (eRes.ok) setPlansCatalog((await eRes.json()).plans || []);
    if (jRes.ok) setJobs((await jRes.json()).jobs || []);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function submitDiscovery(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgee/radar/record', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...radarForm,
        evidenceCount: Number(radarForm.evidenceCount),
        confidenceScore: Number(radarForm.confidenceScore),
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Could not record radar discovery.');
      return;
    }
    setNotice(`Recorded verified signal ${d.discovery.discovery_uid}.`);
    setRadarForm((f) => ({ ...f, title: '', evidenceSummary: '' }));
    await loadAll();
  }

  async function generatePlan(discoveryId: number) {
    const res = await fetch('/api/fgee/opportunities/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ discoveryId, unitPriceEstimateEtb: 45000 }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Could not generate opportunity brief.');
      return;
    }
    setNotice(`Generated pilot blueprint ${d.plan.plan_uid}.`);
    setTab('factory');
    await loadAll();
  }

  async function registerEntity(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/fgee/network/entities', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entityForm),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || 'Entity registration failed.');
      return;
    }
    setNotice(`Directory profile ${d.entity.entity_uid} created.`);
    setEntityForm((f) => ({ ...f, companyName: '' }));
    await loadAll();
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a href="#radar" onClick={(e) => { e.preventDefault(); setTab('radar'); }} className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            FINDIT Economic Engine
          </a>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {[
              { id: 'radar', label: 'Demand Radar' },
              { id: 'factory', label: 'Opportunity Factory' },
              { id: 'network', label: 'Business Network' },
              { id: 'enterprise', label: 'Enterprise & AI' },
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
          <button
            type="button"
            onClick={() => setTab('radar')}
            className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Record Signal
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
        {tab === 'radar' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={submitDiscovery} className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h1 className="text-base font-bold flex items-center gap-2"><Radar className="w-4 h-4" /> Log Verified Demand Discovery</h1>
              <input required value={radarForm.title} onChange={(e) => setRadarForm({ ...radarForm, title: e.target.value })} placeholder="Demand / Shortage Signal Title *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <div className="grid grid-cols-2 gap-2">
                <input required value={radarForm.sourceName} onChange={(e) => setRadarForm({ ...radarForm, sourceName: e.target.value })} placeholder="Source Name *" className="px-3 py-2 border border-slate-200 rounded-md" />
                <select value={radarForm.signalCategory} onChange={(e) => setRadarForm({ ...radarForm, signalCategory: e.target.value })} className="px-3 py-2 border border-slate-200 rounded-md">
                  <option value="rising_demand">Rising Demand</option>
                  <option value="insufficient_supply">Insufficient Supply</option>
                  <option value="underserved_location">Underserved Location</option>
                  <option value="price_arbitrage">Market Price Difference</option>
                  <option value="supplier_shortage">Supplier Shortage</option>
                </select>
              </div>
              <textarea required rows={3} value={radarForm.evidenceSummary} onChange={(e) => setRadarForm({ ...radarForm, evidenceSummary: e.target.value })} placeholder="Observable evidence & provenance (never fabricated stats) *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <input required value={radarForm.commercialPermissions} onChange={(e) => setRadarForm({ ...radarForm, commercialPermissions: e.target.value })} placeholder="Commercial Permissions Basis *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={1} value={radarForm.evidenceCount} onChange={(e) => setRadarForm({ ...radarForm, evidenceCount: e.target.value })} placeholder="Evidence Count" className="px-3 py-2 border border-slate-200 rounded-md" />
                <input type="number" step="0.05" min="0" max="1" value={radarForm.confidenceScore} onChange={(e) => setRadarForm({ ...radarForm, confidenceScore: e.target.value })} placeholder="Confidence 0-1" className="px-3 py-2 border border-slate-200 rounded-md" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-md font-semibold cursor-pointer">Save Evidence-Backed Signal</button>
            </form>

            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-base font-bold">Permitted Demand Discoveries ({discoveries.length})</h2>
              {discoveries.length === 0 ? (
                <p className="text-xs text-slate-500">No signals recorded yet. Every discovery logs source, observation date, evidence, confidence, and commercial permissions.</p>
              ) : (
                <div className="divide-y divide-slate-200 text-xs">
                  {discoveries.map((d) => (
                    <div key={String(d.id)} className="py-3 flex justify-between gap-4">
                      <div>
                        <p className="font-mono text-slate-500">{String(d.discovery_uid)} · {String(d.source_name)} · Conf {String(d.confidence_score)}</p>
                        <p className="font-semibold text-sm text-slate-900 mt-0.5">{String(d.title)}</p>
                        <p className="text-slate-600 mt-0.5">{String(d.evidence_summary)}</p>
                      </div>
                      <button type="button" onClick={() => void generatePlan(Number(d.id))} className="px-3 py-2 border border-slate-300 rounded-md font-medium shrink-0 self-start cursor-pointer">
                        Build Pilot Plan
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'factory' && (
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h1 className="text-base font-bold flex items-center gap-2"><Briefcase className="w-4 h-4" /> AI Opportunity Factory &amp; Small Pilot Plans ({plans.length})</h1>
            {plans.length === 0 ? (
              <p className="text-xs text-slate-500">Generate a pilot plan from a verified Demand Radar discovery first.</p>
            ) : (
              <div className="divide-y divide-slate-200 text-xs">
                {plans.map((p) => (
                  <div key={String(p.id)} className="py-4 space-y-1.5">
                    <div className="flex justify-between font-mono text-slate-500">
                      <span>{String(p.plan_uid)}</span>
                      <span>Evidence {String(p.evidence_quality_score)}/100 · Feasibility {String(p.feasibility_score)}/100</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{String(p.title)}</p>
                    <p className="text-slate-700">Demand: {String(p.estimated_addressable_demand)} · Est. Cost {Number(p.expected_cost_etb).toLocaleString()} ETB · Est. Revenue {Number(p.potential_revenue_etb).toLocaleString()} ETB</p>
                    <p className="text-slate-600">Pilot: {String(p.pilot_plan)}</p>
                    <p className="text-amber-700">Risks &amp; Notice: {String(p.risk_factors)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'network' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <form onSubmit={registerEntity} className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
              <h1 className="text-base font-bold flex items-center gap-2"><Network className="w-4 h-4" /> Directory Registration</h1>
              <input required value={entityForm.companyName} onChange={(e) => setEntityForm({ ...entityForm, companyName: e.target.value })} placeholder="Business / Partner Name *" className="w-full px-3 py-2 border border-slate-200 rounded-md" />
              <select value={entityForm.entityType} onChange={(e) => setEntityForm({ ...entityForm, entityType: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-md">
                <option value="business">Business Account</option>
                <option value="manufacturer">Manufacturer</option>
                <option value="distributor">Distributor</option>
                <option value="reseller">Reseller</option>
                <option value="individual">Individual Buyer</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input value={entityForm.country} onChange={(e) => setEntityForm({ ...entityForm, country: e.target.value })} placeholder="Country" className="px-3 py-2 border border-slate-200 rounded-md" />
                <input value={entityForm.city} onChange={(e) => setEntityForm({ ...entityForm, city: e.target.value })} placeholder="City" className="px-3 py-2 border border-slate-200 rounded-md" />
              </div>
              <button type="submit" className="w-full py-2.5 bg-slate-900 text-white rounded-md font-semibold cursor-pointer">Create Network Profile</button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h2 className="text-base font-bold">Permissioned Business Directory ({network.entities.length})</h2>
              <div className="divide-y divide-slate-200 text-xs">
                {network.entities.map((ent) => (
                  <div key={String(ent.id)} className="py-2.5 flex justify-between">
                    <div>
                      <p className="font-semibold">{String(ent.company_name)}</p>
                      <p className="text-slate-500">{String(ent.entity_type)} · {String(ent.city)}, {String(ent.country)}</p>
                    </div>
                    <span className="font-mono text-slate-600">{String(ent.entity_uid)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'enterprise' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <h1 className="text-base font-bold flex items-center gap-2"><Cpu className="w-4 h-4" /> Enterprise Commercial Intelligence Plans</h1>
              <div className="divide-y divide-slate-200 text-xs">
                {plansCatalog.map((pl) => (
                  <div key={String(pl.slug)} className="py-3 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-sm">{String(pl.name)}</p>
                      <p className="text-slate-500">Monthly Query Limit: {Number(pl.monthly_query_limit).toLocaleString()}</p>
                    </div>
                    <span className="font-mono font-bold text-sm">${Number(pl.monthly_price_usd)} / mo</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <h2 className="text-base font-bold">Autonomous Operations Queue ({jobs.length})</h2>
              <p className="text-xs text-slate-500">Durable SQLite task queue with quota enforcement and company-level quotation isolation.</p>
              <div className="divide-y divide-slate-200 text-xs">
                {jobs.map((j) => (
                  <div key={String(j.id)} className="py-2 flex justify-between font-mono">
                    <span>{String(j.job_uid)} · {String(j.job_type)}</span>
                    <span>{String(j.status)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
