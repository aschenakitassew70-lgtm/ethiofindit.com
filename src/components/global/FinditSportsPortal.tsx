import { AlertCircle, ExternalLink, MessageSquare, ShieldCheck, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SportsItem } from '../../types/globalPlatform';
import type { LanguageCode } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface FinditSportsPortalProps {
  language: LanguageCode;
  onNavigateTab: (tab: ActiveTab) => void;
}

export function FinditSportsPortal({ language, onNavigateTab }: FinditSportsPortalProps) {
  const isAm = language === 'am';
  const [region, setRegion] = useState<'all' | 'ethiopian' | 'global'>('all');
  const [itemType, setItemType] = useState<'all' | 'match' | 'news' | 'club' | 'transfer'>('all');
  const [items, setItems] = useState<SportsItem[]>([]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (region !== 'all') params.set('region', region);
    if (itemType !== 'all') params.set('type', itemType);
    fetch(`/api/global/sports?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.items) setItems(d.items);
      })
      .catch(() => {});
  }, [region, itemType]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Trophy className="w-4 h-4" />
            <span>DIVISION F · FINDIT SPORTS HUB</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የኢትዮጵያ እና ዓለም አቀፍ ስፖርት ማዕከል' : 'Ethiopian & Global Football, Athletics & Transfers'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Follow Ethiopian Premier League coverage, distance running dispatches, confirmed transfer notes, and fan discussions with transparent source attribution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('social')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Join Fan Match Discussions</span>
        </button>
      </div>

      {/* Zero-Fabrication Source Transparency Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-[#2D2412] dark:text-[#F4E3B2] flex items-start gap-3">
        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Editorial &amp; Feed Integrity:</strong> Every update below displays its verified source desk and verification timestamp. Real-time second-by-second match telemetry requires a licensed live sports data feed; we never display fabricated live scores.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(['all', 'ethiopian', 'global'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize ${
                region === r
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                  : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]'
              }`}
            >
              {r === 'all' ? 'Ethiopia & Global' : r}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['all', 'match', 'news', 'club', 'transfer'] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setItemType(tp)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                itemType === tp
                  ? 'bg-[#C59B38] text-[#0C120F]'
                  : 'bg-[#EFEAE0] dark:bg-[#19231E] text-[#4D5550] dark:text-[#A3B1A8]'
              }`}
            >
              {tp === 'all' ? 'All Updates' : tp}
            </button>
          ))}
        </div>
      </div>

      {/* Sports Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {items.map((item) => (
          <article
            key={item.id}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="font-bold uppercase text-[#9E7823] dark:text-[#E2BC5B]">
                {item.region} · {item.league}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                {item.status_label}
              </span>
            </div>

            <h2 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm && item.title_am ? item.title_am : item.title}
            </h2>

            {(item.home_team || item.away_team) && (
              <div className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between text-xs font-mono">
                <span className="font-bold">{item.home_team}</span>
                <span className="text-[#9E7823] dark:text-[#E2BC5B] px-2">{item.score_or_time || 'VS'}</span>
                <span className="font-bold">{item.away_team || 'Squad'}</span>
              </div>
            )}

            <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">{item.summary}</p>

            <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex items-center justify-between text-[11px] font-mono text-[#5A635D]">
              <span>
                Source: {item.source_name} · {item.verified_at?.slice(0, 10)}
              </span>
              {item.source_url && (
                <a
                  href={item.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#0F291E] dark:text-[#E2BC5B] hover:underline"
                >
                  <span>Official Source</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
