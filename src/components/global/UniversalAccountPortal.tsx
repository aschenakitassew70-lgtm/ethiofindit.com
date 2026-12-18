import {
  Bell,
  Bookmark,
  Briefcase,
  CheckCircle2,
  FileText,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GlobalAccountRole, GlobalSavedItem, UserExtendedProfile } from '../../types/globalPlatform';
import type { LanguageCode, MarketplaceUser } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface UniversalAccountPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  onOpenAuth: () => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onNotify: (msg: string) => void;
}

const ALL_ROLES: Array<{ id: GlobalAccountRole; label: string }> = [
  { id: 'buyer', label: 'Buyer / Shopper' },
  { id: 'seller', label: 'Marketplace Seller' },
  { id: 'employer', label: 'Employer / Recruiter' },
  { id: 'professional', label: 'Job Seeker / Skilled Pro' },
  { id: 'creator', label: 'Digital Creator' },
  { id: 'instructor', label: 'Learn Instructor' },
  { id: 'developer', label: 'App / Game Developer' },
];

export function UniversalAccountPortal({
  user,
  authToken,
  language,
  onOpenAuth,
  onNavigateTab,
  onNotify,
}: UniversalAccountPortalProps) {
  const isAm = language === 'am';
  const [subView, setSubView] = useState<'overview' | 'cv' | 'saved' | 'notifications'>('overview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState<UserExtendedProfile | null>(null);
  const [savedItems, setSavedItems] = useState<GlobalSavedItem[]>([]);
  const [notifications, setNotifications] = useState<
    Array<{ id: number; title: string; message: string; type: string; created_at: string }>
  >([]);

  const [roles, setRoles] = useState<GlobalAccountRole[]>(['buyer']);
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [cvSummary, setCvSummary] = useState('');
  const [cvExperience, setCvExperience] = useState('');
  const [cvEducation, setCvEducation] = useState('');

  async function loadProfile() {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/global/profile', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        const p: UserExtendedProfile = d.profile;
        setProfile(p);
        setRoles((p.roles as GlobalAccountRole[]) || ['buyer']);
        setHeadline(p.headline || '');
        setBio(p.bio || '');
        setSkillsText((p.skills || []).join(', '));
        setPortfolioUrl(p.portfolio_url || '');
        setCvSummary(p.cv_summary || '');
        setCvExperience(p.cv_experience || '');
        setCvEducation(p.cv_education || '');
        setSavedItems(d.savedItems || []);
        setNotifications(d.notifications || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [authToken]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    setSaving(true);
    try {
      const res = await fetch('/api/global/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          roles,
          headline,
          bio,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          portfolio_url: portfolioUrl,
          cv_summary: cvSummary,
          cv_experience: cvExperience,
          cv_education: cvEducation,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onNotify(err.error || 'Could not save profile.');
        return;
      }
      onNotify('Unified account & CV profile saved.');
      loadProfile();
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveSaved(id: number) {
    if (!authToken) return;
    await fetch(`/api/global/save/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    setSavedItems((prev) => prev.filter((item) => item.id !== id));
    onNotify('Removed from saved items.');
  }

  if (!user || !authToken) {
    return (
      <section className="max-w-2xl mx-auto px-4 py-14">
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-3xl p-8 text-center space-y-4">
          <UserCheck className="w-10 h-10 text-[#C59B38] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
            {isAm ? 'የተዋሃደ የFINDIT GLOBAL መለያ' : 'Universal FINDIT Account & Dashboard'}
          </h1>
          <p className="text-sm text-[#4D5550] dark:text-[#A9B4AD]">
            Sign in once to manage your Buyer orders, Seller storefront, Employer vacancies, Professional CV, Creator assets, Courses, and Notifications across all 10 divisions.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-sm font-bold"
          >
            Sign In / Create Account
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/30 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <ShieldCheck className="w-4 h-4" />
            <span>UNIFIED IDENTITY · {user.subscription_tier.toUpperCase()} TIER</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{user.name}</h1>
          <p className="text-xs text-[#C7D2CC]">
            {headline || `${user.email} · ${user.city}, ${user.country}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="px-4 py-2.5 rounded-xl bg-white/10">
            <span className="block text-[10px] text-[#9AB0A3]">FOLLOWERS</span>
            <span className="text-lg font-bold tabular-nums">{profile?.followers_count || 0}</span>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-white/10">
            <span className="block text-[10px] text-[#9AB0A3]">SAVED ITEMS</span>
            <span className="text-lg font-bold tabular-nums">{savedItems.length}</span>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-white/10">
            <span className="block text-[10px] text-[#9AB0A3]">ALERTS</span>
            <span className="text-lg font-bold tabular-nums">{notifications.length}</span>
          </div>
        </div>
      </div>

      {/* Sub-Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl overflow-x-auto">
        {(
          [
            ['overview', 'Roles & Bio'],
            ['cv', 'CV & Portfolio Builder'],
            ['saved', `Saved Cross-Division (${savedItems.length})`],
            ['notifications', `Notifications (${notifications.length})`],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setSubView(k)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              subView === k
                ? 'bg-white dark:bg-[#213129] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs'
                : 'text-[#4D5550] dark:text-[#A3B1A8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#131B17] animate-pulse" />
      ) : subView === 'overview' || subView === 'cv' ? (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-6"
        >
          {subView === 'overview' ? (
            <>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5A635D] dark:text-[#98A69D]">
                  Active Platform Roles (Multi-Role Switcher)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ALL_ROLES.map((r) => {
                    const checked = roles.includes(r.id);
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() =>
                          setRoles((prev) =>
                            prev.includes(r.id) ? prev.filter((x) => x !== r.id) : [...prev, r.id]
                          )
                        }
                        className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                          checked
                            ? 'bg-[#0F291E]/10 dark:bg-[#C59B38]/15 border-[#C59B38] text-[#0F291E] dark:text-[#E2BC5B]'
                            : 'bg-[#FAF8F3] dark:bg-[#0C120F] border-[#DDD5C4] dark:border-[#24342C] text-[#4D5550] dark:text-[#A3B1A8]'
                        }`}
                      >
                        <span>{r.label}</span>
                        {checked && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Professional Headline</label>
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g. Verified Electronics Importer & Full-Stack Developer"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Portfolio / Website URL</label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Public Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Describe your business, skills, or creator focus..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Core Skills (comma-separated)</label>
                <input
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  placeholder="TypeScript, Solar Sizing, Wholesale Sourcing, Amharic SEO"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#C59B38]" />
                  <h2 className="font-display text-lg font-bold">Unified CV &amp; Resume Snapshot</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('jobs')}
                  className="text-xs font-bold text-[#0F291E] dark:text-[#E2BC5B] hover:underline flex items-center gap-1"
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  <span>Browse &amp; Apply on FINDIT JOBS</span>
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Career Summary</label>
                <textarea
                  rows={3}
                  value={cvSummary}
                  onChange={(e) => setCvSummary(e.target.value)}
                  placeholder="3-4 sentences summarizing your measurable experience..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Work Experience</label>
                <textarea
                  rows={5}
                  value={cvExperience}
                  onChange={(e) => setCvExperience(e.target.value)}
                  placeholder="Company · Role · Years · Key achievements..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Education &amp; Certifications</label>
                <textarea
                  rows={3}
                  value={cvEducation}
                  onChange={(e) => setCvEducation(e.target.value)}
                  placeholder="University / FINDIT LEARN certificates..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-sm font-bold disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Universal Profile'}</span>
            </button>
          </div>
        </form>
      ) : subView === 'saved' ? (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#C59B38]" />
            <span>Saved Items Across FINDIT GLOBAL</span>
          </h2>
          {savedItems.length === 0 ? (
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">
              No saved jobs, courses, apps, or services yet. Click Save on any item across the platform.
            </p>
          ) : (
            <div className="divide-y divide-[#EFEAE0] dark:divide-[#223028]">
              {savedItems.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#9E7823] dark:text-[#E2BC5B]">
                      {item.division} · {item.item_type}
                    </span>
                    <p className="text-sm font-semibold">{item.title}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(item.division === 'market' ? 'marketplace' : (item.division as ActiveTab))}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EFEAE0] dark:bg-[#1E2B24]"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveSaved(item.id)}
                      aria-label="Remove saved item"
                      className="p-1.5 text-rose-600 hover:bg-rose-500/10 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#C59B38]" />
            <span>Unified Notifications Inbox</span>
          </h2>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#5A635D] dark:text-[#98A69D]">No notifications yet.</p>
          ) : (
            <div className="divide-y divide-[#EFEAE0] dark:divide-[#223028]">
              {notifications.map((n) => (
                <div key={n.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0F291E] dark:text-[#FAF8F3]">{n.title}</span>
                    <span className="font-mono text-[11px] text-[#78827C]">{n.created_at?.slice(0, 16)}</span>
                  </div>
                  <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD]">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
