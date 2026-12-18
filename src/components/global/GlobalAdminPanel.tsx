import { Globe, Power, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

interface GlobalAdminPanelProps {
  authToken: string | null;
  onDivisionsChanged?: () => void;
  onNotify: (msg: string) => void;
}

interface DivisionRow {
  division_id: string;
  slug: string;
  name: string;
  name_am: string;
  enabled: number;
  sort_order: number;
}

interface ModerationItem {
  id: number;
  title?: string;
  body?: string;
  company_name?: string;
  instructor_name?: string;
  developer_name?: string;
  author_name?: string;
  provider_name?: string;
  status: string;
  created_at: string;
}

export function GlobalAdminPanel({ authToken, onDivisionsChanged, onNotify }: GlobalAdminPanelProps) {
  const [divisions, setDivisions] = useState<DivisionRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [topSearches, setTopSearches] = useState<
    Array<{ query_text: string; division: string; searches: number; avg_results: number }>
  >([]);
  const [queues, setQueues] = useState<{
    jobs: ModerationItem[];
    courses: ModerationItem[];
    digitalApps: ModerationItem[];
    socialPosts: ModerationItem[];
    services: ModerationItem[];
  }>({
    jobs: [],
    courses: [],
    digitalApps: [],
    socialPosts: [],
    services: [],
  });
  const [modTab, setModTab] = useState<'job' | 'course' | 'app' | 'post' | 'service'>('job');

  async function loadOverview() {
    if (!authToken) return;
    const res = await fetch('/api/global/admin/overview', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const d = await res.json();
      setDivisions(d.divisions || []);
      setCounts(d.counts || {});
      setTopSearches(d.topSearches || []);
      setQueues(
        d.moderationQueues || {
          jobs: [],
          courses: [],
          digitalApps: [],
          socialPosts: [],
          services: [],
        }
      );
    }
  }

  useEffect(() => {
    loadOverview();
  }, [authToken]);

  async function handleToggleDivision(divisionId: string, nextEnabled: boolean) {
    if (!authToken) return;
    const res = await fetch(`/api/global/admin/divisions/${encodeURIComponent(divisionId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ enabled: nextEnabled }),
    });
    if (res.ok) {
      onNotify(`Division ${divisionId} ${nextEnabled ? 'enabled' : 'disabled'}.`);
      loadOverview();
      onDivisionsChanged?.();
    }
  }

  async function handleModerate(entityType: string, id: number, status: string) {
    if (!authToken) return;
    const res = await fetch('/api/global/admin/moderate', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ entityType, id, status }),
    });
    if (res.ok) {
      onNotify(`${entityType.toUpperCase()} #${id} marked ${status}.`);
      loadOverview();
    }
  }

  const activeList =
    modTab === 'job'
      ? queues.jobs
      : modTab === 'course'
        ? queues.courses
        : modTab === 'app'
          ? queues.digitalApps
          : modTab === 'post'
            ? queues.socialPosts
            : queues.services;

  return (
    <div className="space-y-6">
      {/* Division Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          ['Jobs', counts.jobs || 0],
          ['Applications', counts.applications || 0],
          ['Courses', counts.courses || 0],
          ['Digital Apps', counts.digitalApps || 0],
          ['Social Posts', counts.socialPosts || 0],
          ['Service Bookings', counts.bookings || 0],
        ].map(([label, val]) => (
          <div
            key={String(label)}
            className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4"
          >
            <span className="text-[11px] text-[#616B64] dark:text-[#98A69D]">{label}</span>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#121A15] dark:text-white mt-0.5">
              {val}
            </p>
          </div>
        ))}
      </div>

      {/* Enable / Disable 10 Divisions */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#C59B38]" />
              <span>FINDIT GLOBAL Division Controls (Enable / Disable Modules)</span>
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">
              Turning off a division hides it from global navigation, search results, and sitemap immediately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {divisions.map((div) => {
            const isEnabled = div.enabled === 1;
            return (
              <div
                key={div.division_id}
                className="p-3.5 rounded-xl bg-[#FAF8F3] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                    DIVISION {div.division_id} · /{div.slug}
                  </span>
                  <p className="text-sm font-bold">{div.name}</p>
                  <p className="text-[11px] text-[#5C665F]">{div.name_am}</p>
                </div>
                <button
                  type="button"
                  disabled={div.slug === 'market'}
                  onClick={() => handleToggleDivision(div.division_id, !isEnabled)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    div.slug === 'market'
                      ? 'bg-emerald-600/20 text-emerald-700 dark:text-emerald-300 cursor-not-allowed'
                      : isEnabled
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-rose-600/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{div.slug === 'market' ? 'Core Always On' : isEnabled ? 'Enabled' : 'Disabled'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Content Moderation Across Divisions */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
            <span>Cross-Division Content Moderation</span>
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                ['job', 'Jobs'],
                ['course', 'Courses'],
                ['app', 'Digital Store'],
                ['post', 'Social Posts'],
                ['service', 'Services'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setModTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  modTab === k
                    ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]'
                    : 'bg-[#F0F1EC] dark:bg-[#1B2621]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-[#ECEEE7] dark:divide-[#223028] text-xs">
          {activeList.map((item) => (
            <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm">
                  {item.title || item.body?.slice(0, 70) || `Entry #${item.id}`}
                </p>
                <p className="text-[#5C665F]">
                  {item.company_name ||
                    item.instructor_name ||
                    item.developer_name ||
                    item.author_name ||
                    item.provider_name ||
                    'User'}{' '}
                  · Status: <span className="font-mono font-bold uppercase">{item.status}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleModerate(modTab, item.id, 'approved')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => handleModerate(modTab, item.id, modTab === 'post' ? 'removed' : 'rejected')}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Popular Global Searches */}
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5 space-y-3">
        <h2 className="font-display text-base font-bold flex items-center gap-2">
          <Search className="w-4 h-4 text-[#C59B38]" />
          <span>Popular Universal Search Queries</span>
        </h2>
        {topSearches.length === 0 ? (
          <p className="text-xs text-[#5C665F]">No logged global searches yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] text-[#5C665F]">
                  <th className="py-2 px-3">Query</th>
                  <th className="py-2 px-3">Division Filter</th>
                  <th className="py-2 px-3 text-right">Searches</th>
                  <th className="py-2 px-3 text-right">Avg Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#223028]">
                {topSearches.map((s, i) => (
                  <tr key={i}>
                    <td className="py-2 px-3 font-semibold">{s.query_text}</td>
                    <td className="py-2 px-3 font-mono">{s.division}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{s.searches}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{Math.round(s.avg_results)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
