import {
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  FileText,
  Globe,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { JobApplication, JobListing } from '../../types/globalPlatform';
import type { LanguageCode, MarketplaceUser } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface FinditJobsPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  onOpenAuth: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onNotify: (msg: string) => void;
}

const JOB_SCOPES = [
  { id: 'all', label: 'All Opportunities' },
  { id: 'ethiopian', label: 'Ethiopian Jobs' },
  { id: 'global', label: 'Global Jobs' },
  { id: 'remote', label: 'Remote' },
  { id: 'freelance', label: 'Freelancing' },
  { id: 'internship', label: 'Internships' },
] as const;

export function FinditJobsPortal({
  user,
  authToken,
  language,
  onOpenAuth,
  onNavigateTab,
  onNotify,
}: FinditJobsPortalProps) {
  const isAm = language === 'am';
  const [subTab, setSubTab] = useState<'browse' | 'my-apps' | 'employer' | 'coach' | 'skilled'>('browse');
  const [scope, setScope] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [skilledWorkers, setSkilledWorkers] = useState<
    Array<{ id: number; name: string; city: string; country: string; headline: string; skills_json: string; portfolio_url: string }>
  >([]);
  const [myApps, setMyApps] = useState<JobApplication[]>([]);
  const [candidates, setCandidates] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState(true);

  // Apply Modal state
  const [applyTarget, setApplyTarget] = useState<JobListing | null>(null);
  const [coverNote, setCoverNote] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');
  const [submittingApp, setSubmittingApp] = useState(false);

  // Publish Job state
  const [companyName, setCompanyName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [jobTitleAm, setJobTitleAm] = useState('');
  const [jobScope, setJobScope] = useState<'ethiopian' | 'global' | 'remote' | 'freelance' | 'internship'>('ethiopian');
  const [jobCategory, setJobCategory] = useState('Software & AI');
  const [jobLocation, setJobLocation] = useState('Addis Ababa');
  const [salaryDisplay, setSalaryDisplay] = useState('');
  const [skillsCsv, setSkillsCsv] = useState('');
  const [jobDesc, setJobDesc] = useState('');

  // AI Interview Coach
  const [coachRole, setCoachRole] = useState('Full-Stack TypeScript Engineer');
  const [coachAnswer, setCoachAnswer] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachResult, setCoachResult] = useState<{
    questions: string[];
    feedback: string;
    strongExample: string;
  } | null>(null);

  async function loadJobs() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (scope !== 'all') params.set('scope', scope);
      if (query.trim()) params.set('q', query.trim());
      const res = await fetch(`/api/global/jobs?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setJobs(d.jobs || []);
        setSkilledWorkers(d.skilledWorkers || []);
      }
    } finally {
      setLoading(false);
    }
  }

  async function loadAuthedJobData() {
    if (!authToken) return;
    const headers = { Authorization: `Bearer ${authToken}` };
    const [aRes, cRes] = await Promise.all([
      fetch('/api/global/my-applications', { headers }),
      fetch('/api/global/employer/candidates', { headers }),
    ]);
    if (aRes.ok) {
      const a = await aRes.json();
      setMyApps(a.applications || []);
    }
    if (cRes.ok) {
      const c = await cRes.json();
      setCandidates(c.candidates || []);
    }
  }

  useEffect(() => {
    loadJobs();
  }, [scope]);

  useEffect(() => {
    loadAuthedJobData();
  }, [authToken]);

  async function handleApplySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken || !applyTarget) {
      onOpenAuth();
      return;
    }
    setSubmittingApp(true);
    try {
      const res = await fetch(`/api/global/jobs/${applyTarget.id}/apply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ cover_note: coverNote, portfolio_link: portfolioLink }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Could not submit application.');
        return;
      }
      onNotify(`Application sent to ${applyTarget.company_name}.`);
      setApplyTarget(null);
      setCoverNote('');
      setPortfolioLink('');
      loadJobs();
      loadAuthedJobData();
    } finally {
      setSubmittingApp(false);
    }
  }

  async function handleSaveJob(job: JobListing) {
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/save', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        itemType: 'job',
        itemId: String(job.id),
        title: `${job.title} — ${job.company_name}`,
        division: 'jobs',
      }),
    });
    if (res.ok) onNotify('Job saved to your Unified Account.');
  }

  async function handlePublishJob(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/jobs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        company_name: companyName,
        title: jobTitle,
        title_am: jobTitleAm,
        job_scope: jobScope,
        category: jobCategory,
        location: jobLocation,
        salary_display: salaryDisplay || 'Competitive',
        skills: skillsCsv
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        description: jobDesc,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not publish vacancy.');
      return;
    }
    onNotify('Job vacancy published live!');
    setCompanyName('');
    setJobTitle('');
    setJobTitleAm('');
    setSalaryDisplay('');
    setSkillsCsv('');
    setJobDesc('');
    setSubTab('browse');
    loadJobs();
  }

  async function handleCandidateStatus(appId: number, status: string) {
    if (!authToken) return;
    const res = await fetch(`/api/global/employer/applications/${appId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      onNotify(`Candidate moved to ${status}.`);
      loadAuthedJobData();
    }
  }

  async function handleRunCoach(e: React.FormEvent) {
    e.preventDefault();
    setCoachLoading(true);
    try {
      const res = await fetch('/api/global/jobs/interview-coach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ roleTitle: coachRole, answer: coachAnswer }),
      });
      const d = await res.json();
      if (res.ok && d.result) {
        setCoachResult(d.result);
      }
    } finally {
      setCoachLoading(false);
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Briefcase className="w-4 h-4" />
            <span>DIVISION B · FINDIT JOBS &amp; TALENT NETWORK</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የኢትዮጵያ እና ዓለም አቀፍ ስራዎች ማዕከል' : 'Ethiopian & Global Careers, Freelance & Recruitment'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Apply using your unified CV snapshot, practice with the AI Interview Coach, or publish vacancies and manage candidates as an Employer.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('account')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-semibold"
          >
            <FileText className="w-3.5 h-3.5 text-[#E2BC5B]" />
            <span>Edit My CV</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('employer')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post a Job (Employer)</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl overflow-x-auto">
        {(
          [
            ['browse', `Jobs Board (${jobs.length})`],
            ['skilled', 'Skilled-Worker Directory'],
            ['coach', 'AI Interview Coach'],
            ['my-apps', `My Applications (${myApps.length})`],
            ['employer', `Employer & Candidates (${candidates.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubTab(k)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              subTab === k
                ? 'bg-white dark:bg-[#213129] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs'
                : 'text-[#4D5550] dark:text-[#A3B1A8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'browse' && (
        <div className="space-y-5">
          <div className="flex flex-col md:flex-row gap-3 justify-between">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {JOB_SCOPES.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScope(sc.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                    scope === sc.id
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                      : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#A3B1A8]'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadJobs();
              }}
              className="flex gap-2"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#78827C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Role, skill, city..."
                  className="pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]"
              >
                Filter
              </button>
            </form>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-44 rounded-2xl bg-white dark:bg-[#131B17] animate-pulse" />
              ))}
            </div>
          ) : jobs.length === 0 ? (
            <div className="p-8 rounded-2xl bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] text-center text-sm">
              No matching positions found. Try switching to All Opportunities.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {jobs.map((job) => {
                let skills: string[] = [];
                try {
                  skills = JSON.parse(job.skills_json || '[]');
                } catch {
                  skills = [];
                }
                return (
                  <div
                    key={job.id}
                    className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#C59B38] transition-colors"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                          {job.job_scope} · {job.employment_type}
                        </span>
                        <span className="text-[#5A635D] dark:text-[#98A69D] tabular-nums">
                          {job.applications_count || 0} applicants
                        </span>
                      </div>
                      <div>
                        <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                          {isAm && job.title_am ? job.title_am : job.title}
                        </h3>
                        <p className="text-xs font-semibold text-[#4D5550] dark:text-[#C5D0C9] flex items-center gap-1.5 mt-0.5">
                          <Building2 className="w-3.5 h-3.5 text-[#C59B38]" />
                          <span>{job.company_name}</span>
                        </p>
                      </div>
                      <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] line-clamp-3 leading-relaxed">
                        {job.description}
                      </p>
                      {skills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {skills.slice(0, 4).map((sk) => (
                            <span
                              key={sk}
                              className="px-2 py-0.5 rounded bg-[#FAF8F3] dark:bg-[#1A251F] border border-[#E3DDD0] dark:border-[#24342C] text-[11px]"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs space-y-0.5">
                        <p className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                          {job.salary_display}
                        </p>
                        <p className="text-[11px] text-[#5A635D] dark:text-[#98A69D] flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{job.location}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveJob(job)}
                          aria-label="Save job"
                          className="p-2 rounded-xl border border-[#DDD5C4] dark:border-[#24342C] hover:border-[#C59B38]"
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!user) {
                              onOpenAuth();
                              return;
                            }
                            setApplyTarget(job);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
                        >
                          Apply Now
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'skilled' && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Users className="w-4 h-4 text-[#C59B38]" />
                <span>Skilled-Worker &amp; Freelancer Directory</span>
              </h2>
              <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
                Professionals who published skills &amp; portfolios in their Unified FINDIT Account appear here automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('account')}
              className="px-3.5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              List My Skills
            </button>
          </div>
          {skilledWorkers.length === 0 ? (
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D] py-4">
              Be the first professional listed! Enable the Professional role and add your skills inside Unified Account.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {skilledWorkers.map((w) => {
                let sks: string[] = [];
                try {
                  sks = JSON.parse(w.skills_json || '[]');
                } catch {
                  sks = [];
                }
                return (
                  <div
                    key={w.id}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{w.name}</span>
                      <span className="text-[11px] font-mono text-[#5A635D]">
                        {w.city}, {w.country}
                      </span>
                    </div>
                    {w.headline && <p className="text-xs text-[#9E7823] dark:text-[#E2BC5B] font-medium">{w.headline}</p>}
                    <div className="flex flex-wrap gap-1.5">
                      {sks.slice(0, 6).map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded bg-white dark:bg-[#19231E] text-[11px]">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === 'coach' && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C59B38]" />
              <span>AI Interview Coach &amp; Answer Reviewer</span>
            </h2>
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
              Generate realistic role-specific questions or paste your draft answer for structured STAR feedback.
            </p>
          </div>

          <form onSubmit={handleRunCoach} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Target Role Title</label>
              <input
                required
                value={coachRole}
                onChange={(e) => setCoachRole(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Your Draft Answer or Specific Question (Optional)</label>
              <textarea
                rows={3}
                value={coachAnswer}
                onChange={(e) => setCoachAnswer(e.target.value)}
                placeholder="Paste a mock interview answer you want reviewed..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={coachLoading}
              className="px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              {coachLoading ? 'Coaching...' : 'Get Questions & Feedback'}
            </button>
          </form>

          {coachResult && (
            <div className="p-5 rounded-2xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#C59B38]/40 space-y-4 text-xs">
              <div>
                <h3 className="font-bold text-[#9E7823] dark:text-[#E2BC5B] uppercase mb-1.5">
                  Likely Interview Questions
                </h3>
                <ul className="list-disc list-inside space-y-1">
                  {coachResult.questions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-bold text-[#9E7823] dark:text-[#E2BC5B] uppercase mb-1">Coach Feedback</h3>
                <p className="leading-relaxed">{coachResult.feedback}</p>
              </div>
              <div>
                <h3 className="font-bold text-[#9E7823] dark:text-[#E2BC5B] uppercase mb-1">Strong Example Answer</h3>
                <p className="leading-relaxed italic">{coachResult.strongExample}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'my-apps' && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold">My Job Applications</h2>
          {!authToken ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              Sign in to view applications
            </button>
          ) : myApps.length === 0 ? (
            <p className="text-xs text-[#5A635D]">You haven&apos;t applied to any vacancies yet.</p>
          ) : (
            <div className="divide-y divide-[#EFEAE0] dark:divide-[#223028]">
              {myApps.map((a) => (
                <div key={a.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm">{a.job_title}</p>
                    <p className="text-xs text-[#5A635D]">{a.company_name}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-mono uppercase font-bold bg-[#EFEAE0] dark:bg-[#1F2D26]">
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'employer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handlePublishJob}
            className="lg:col-span-6 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#C59B38]" />
              <span>Publish Job / Freelance Vacancy</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Company / Organization Name"
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <select
                value={jobScope}
                onChange={(e) => setJobScope(e.target.value as any)}
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              >
                <option value="ethiopian">Ethiopian Job</option>
                <option value="global">Global Job</option>
                <option value="remote">Remote Opportunity</option>
                <option value="freelance">Freelance Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <input
              required
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Role Title (English)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={jobTitleAm}
              onChange={(e) => setJobTitleAm(e.target.value)}
              placeholder="Role Title in Amharic (Optional)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                value={jobCategory}
                onChange={(e) => setJobCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <input
                value={jobLocation}
                onChange={(e) => setJobLocation(e.target.value)}
                placeholder="City / Remote"
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <input
                value={salaryDisplay}
                onChange={(e) => setSalaryDisplay(e.target.value)}
                placeholder="Salary (e.g. 45,000 ETB)"
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>
            <input
              value={skillsCsv}
              onChange={(e) => setSkillsCsv(e.target.value)}
              placeholder="Required Skills (comma separated)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <textarea
              required
              rows={4}
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              placeholder="Role responsibilities, qualifications, and deliverables (min 20 chars)..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              {authToken ? 'Publish Vacancy Live' : 'Sign In to Publish'}
            </button>
          </form>

          <div className="lg:col-span-6 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Employer Candidate Pipeline</h2>
            {!authToken ? (
              <p className="text-xs text-[#5A635D]">Sign in to review candidates who applied to your vacancies.</p>
            ) : candidates.length === 0 ? (
              <p className="text-xs text-[#5A635D]">No candidates yet for your posted vacancies.</p>
            ) : (
              <div className="space-y-3">
                {candidates.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm">{c.applicant_name}</p>
                        <p className="text-[#5A635D]">
                          {c.applicant_email} · {c.job_title}
                        </p>
                      </div>
                      <select
                        value={c.status}
                        onChange={(e) => handleCandidateStatus(c.id, e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#19231E] border border-[#DDD5C4] dark:border-[#24342C] font-semibold"
                      >
                        <option value="submitted">Submitted</option>
                        <option value="shortlisted">Shortlisted</option>
                        <option value="interview">Interview</option>
                        <option value="accepted">Accepted</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>
                    {c.cover_note && <p className="text-[#4D5550] dark:text-[#A9B4AD]">{c.cover_note}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {applyTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleApplySubmit}
            className="w-full max-w-lg bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Apply: {applyTarget.title}</h3>
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="text-xs font-semibold text-[#5A635D]"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">
              Your Unified FINDIT CV &amp; Skills snapshot will be attached automatically for {applyTarget.company_name}.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Cover Note</label>
              <textarea
                required
                rows={4}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Explain why you fit this role..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Portfolio / LinkedIn / GitHub Link (Optional)</label>
              <input
                type="url"
                value={portfolioLink}
                onChange={(e) => setPortfolioLink(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setApplyTarget(null)}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#EFEAE0] dark:bg-[#1E2B24]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingApp}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{submittingApp ? 'Sending...' : 'Submit Application'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
