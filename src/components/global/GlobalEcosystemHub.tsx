import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Cpu,
  Gamepad2,
  Globe,
  Layers,
  PackageCheck,
  Palette,
  Search,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import type { GlobalDivisionConfig, GlobalDivisionSlug } from '../../types/globalPlatform';
import type { LanguageCode } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface GlobalEcosystemHubProps {
  divisions: GlobalDivisionConfig[];
  language: LanguageCode;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenSearch: () => void;
  onOpenAccount: () => void;
}

const DIVISION_ICONS: Record<GlobalDivisionSlug, typeof Globe> = {
  market: ShoppingBag,
  jobs: Briefcase,
  social: Users,
  learn: BookOpen,
  play: Gamepad2,
  sports: Trophy,
  'digital-store': PackageCheck,
  creator: Palette,
  services: Wrench,
  intelligence: Cpu,
};

export function divisionSlugToTab(slug: GlobalDivisionSlug): ActiveTab {
  if (slug === 'market') return 'marketplace';
  return slug as ActiveTab;
}

export function GlobalEcosystemHub({
  divisions,
  language,
  onNavigateTab,
  onOpenSearch,
  onOpenAccount,
}: GlobalEcosystemHubProps) {
  const isAm = language === 'am';
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'enabled'>('enabled');

  const visibleDivisions =
    statusFilter === 'enabled' ? divisions.filter((d) => d.enabled) : divisions;
  const totalFeatures = visibleDivisions.reduce((acc, d) => acc + d.features.length, 0);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      {/* Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] border border-[#C59B38]/35 p-6 sm:p-10 shadow-xl">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#E2BC5B]">
            <Globe className="w-4 h-4 shrink-0" />
            <span>FINDIT ETHIO · FINDIT GLOBAL SUPER PLATFORM</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
            {isAm
              ? 'አንድ ዓለም። አንድ መድረክ። ማለቂያ የሌላቸው እድሎች።'
              : 'ONE WORLD. ONE PLATFORM. INFINITE POSSIBILITIES.'}
          </h1>
          <p className="text-sm sm:text-base text-[#D1DDD6] leading-relaxed max-w-2xl">
            {isAm
              ? 'በአንድ የተዋሃደ መለያ ገበያ፣ ስራዎች፣ ማህበራዊ አውታረ መረብ፣ ትምህርት፣ ጨዋታዎች፣ ስፖርት፣ ዲጂታል መደብር፣ ፈጣሪ ስቱዲዮ፣ አገልግሎቶች እና AI ይጠቀሙ።'
              : 'Seamless multi-division commerce, global & Ethiopian jobs, certified learning academies, creator tools, verified software, sports, local services, and FINDIT AI — unified under one identity.'}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] text-sm font-bold shadow-sm transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>{isAm ? 'ሁሉንም ክፍሎች ይፈልጉ' : 'Search All 10 Divisions'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAccount}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-[#FAF8F3] text-sm font-semibold transition-colors"
            >
              <UserCheck className="w-4 h-4 text-[#E2BC5B]" />
              <span>{isAm ? 'የእኔ የተዋሃደ ዳሽቦርድ' : 'Unified Account & CV Hub'}</span>
            </button>
          </div>
        </div>

        {/* High-Signal KPI Strip */}
        <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-[#9AB0A3] uppercase tracking-wider text-[11px]">Active Divisions</p>
            <p className="font-mono text-2xl font-bold text-[#E2BC5B] tabular-nums mt-0.5">
              {divisions.filter((d) => d.enabled).length} / 10
            </p>
          </div>
          <div>
            <p className="text-[#9AB0A3] uppercase tracking-wider text-[11px]">Modular Capabilities</p>
            <p className="font-mono text-2xl font-bold text-[#FAF8F3] tabular-nums mt-0.5">{totalFeatures}</p>
          </div>
          <div>
            <p className="text-[#9AB0A3] uppercase tracking-wider text-[11px]">Preserved Core</p>
            <p className="font-mono text-lg font-bold text-[#00F0A8] mt-1">FINDIT ETHIO</p>
          </div>
          <div>
            <p className="text-[#9AB0A3] uppercase tracking-wider text-[11px]">Currency & Language</p>
            <p className="font-mono text-lg font-bold text-[#FAF8F3] mt-1">ETB · USD · EUR | EN / አማ</p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E3DDD0] dark:border-[#24342C] pb-4">
        <div className="flex items-center gap-2">
          <Layers className="w-5 h-5 text-[#C59B38]" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F291E] dark:text-[#FAF8F3]">
              {isAm ? '10 ዋና የFINDIT GLOBAL ክፍሎች' : 'The 10 Divisions & 100 Modular Capabilities'}
            </h2>
            <p className="text-xs text-[#5A635D] dark:text-[#9AA79E]">
              {isAm
                ? 'በቀጥታ ወደ ማንኛውም ክፍል ይግቡ ወይም 100 ባህሪያትን ያስሱ'
                : 'Launch any live division workspace directly or inspect all 10 modular features per division.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#EFEAE0] dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] rounded-xl text-xs self-start">
          <button
            type="button"
            onClick={() => setStatusFilter('enabled')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              statusFilter === 'enabled'
                ? 'bg-white dark:bg-[#213129] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs'
                : 'text-[#5A635D] dark:text-[#A3B1A8]'
            }`}
          >
            Active Only ({divisions.filter((d) => d.enabled).length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              statusFilter === 'all'
                ? 'bg-white dark:bg-[#213129] text-[#0F291E] dark:text-[#FAF8F3] shadow-xs'
                : 'text-[#5A635D] dark:text-[#A3B1A8]'
            }`}
          >
            All 10 Divisions
          </button>
        </div>
      </div>

      {/* 10 Division Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleDivisions.map((div) => {
          const Icon = DIVISION_ICONS[div.slug] || Sparkles;
          const isExpanded = expandedId === div.id;
          return (
            <div
              key={div.id}
              className={`rounded-2xl border p-6 transition-all flex flex-col justify-between gap-5 ${
                div.enabled
                  ? 'bg-white dark:bg-[#131B17] border-[#E3DDD0] dark:border-[#24342C] hover:border-[#C59B38]'
                  : 'bg-[#F4F2EC] dark:bg-[#101613] border-[#E3DDD0] dark:border-[#1E2A23] opacity-70'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0F291E] dark:bg-[#1C2D24] text-[#E2BC5B] flex items-center justify-center shrink-0 border border-[#C59B38]/30">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                          DIVISION {div.id}
                        </span>
                        {!div.enabled && (
                          <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300">
                            Disabled by Admin
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                        {isAm ? div.nameAm : div.name}
                      </h3>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#5A635D] dark:text-[#98A69D] shrink-0">
                    {div.features.length} Features
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-[#4D5550] dark:text-[#B4C0B9] leading-relaxed">
                  {div.tagline}
                </p>

                {/* Feature Preview / Expandable 10-Point Directory */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-[#EFEAE0] dark:border-[#1E2B24] text-xs">
                  {(isExpanded ? div.features : div.features.slice(0, 4)).map((f) => (
                    <div key={f.code} className="flex items-center justify-between gap-2 py-0.5">
                      <span className="truncate text-[#242D28] dark:text-[#DCE5DF]">
                        <span className="font-mono text-[10px] text-[#9E7823] dark:text-[#E2BC5B] mr-1.5">
                          {f.code}
                        </span>
                        {isAm ? f.titleAm : f.title}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-[#6D7771] dark:text-[#8E9B93] shrink-0">
                        {f.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : div.id)}
                  className="text-xs font-semibold text-[#5A635D] dark:text-[#A9B4AD] hover:text-[#0F291E] dark:hover:text-[#FAF8F3]"
                >
                  {isExpanded ? 'Show fewer features' : `View all ${div.features.length} features`}
                </button>

                <button
                  type="button"
                  disabled={!div.enabled}
                  onClick={() => onNavigateTab(divisionSlugToTab(div.slug))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold hover:opacity-95 transition-opacity disabled:opacity-40"
                >
                  <span>{isAm ? 'ክፍሉን ክፈት' : `Open ${div.name.replace('FINDIT ', '')}`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
