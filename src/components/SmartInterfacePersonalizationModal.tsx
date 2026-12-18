import React, { useState, useMemo, useEffect } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Filter,
  Layers,
  LayoutGrid,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  Sliders,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  X,
  Zap,
} from 'lucide-react';
import type { FeatureCategory, FeatureIconItem, InterfacePreferences } from '../types/interfacePersonalization';
import {
  FEATURE_ICONS_CATALOG,
  getDefaultPreferences,
  getSmartUsageSuggestions,
} from '../lib/interfacePersonalization';
import type { LanguageCode } from '../types/marketplace';

interface SmartInterfacePersonalizationModalProps {
  open: boolean;
  onClose: () => void;
  preferences: InterfacePreferences;
  onSavePreferences: (newPrefs: InterfacePreferences) => void;
  language: LanguageCode;
  onNavigateToFeature?: (featureId: string) => void;
}

export function SmartInterfacePersonalizationModal({
  open,
  onClose,
  preferences,
  onSavePreferences,
  language,
  onNavigateToFeature,
}: SmartInterfacePersonalizationModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FeatureCategory | 'all'>('all');
  const [hiddenIds, setHiddenIds] = useState<string[]>(() => preferences.hiddenIconIds);
  const [mode, setMode] = useState<'expanded' | 'compact'>(() => preferences.mode);

  useEffect(() => {
    if (open) {
      setHiddenIds(preferences.hiddenIconIds);
      setMode(preferences.mode);
    }
  }, [open, preferences]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const isAm = language === 'am';

  const smartSuggestions = useMemo(() => {
    return getSmartUsageSuggestions(hiddenIds);
  }, [hiddenIds]);

  const categories: Array<{ id: FeatureCategory | 'all'; labelEn: string; labelAm: string }> = [
    { id: 'all', labelEn: 'All Icons', labelAm: 'ሁሉም አይኮኖች' },
    { id: 'shopping', labelEn: 'Shopping', labelAm: 'ገበያና ሸመታ' },
    { id: 'ai', labelEn: 'AI & Agents', labelAm: 'AI እና ወኪሎች' },
    { id: 'business', labelEn: 'Business & Earning', labelAm: 'ንግድና ገቢ' },
    { id: 'jobs', labelEn: 'Jobs & Services', labelAm: 'ስራዎችና አገልግሎቶች' },
    { id: 'wholesale', labelEn: 'Wholesale', labelAm: 'ጅምላ ንግድ' },
    { id: 'learn', labelEn: 'Learn', labelAm: 'ትምህርት' },
    { id: 'news', labelEn: 'News & Discover', labelAm: 'ዜናና ግኝት' },
    { id: 'account', labelEn: 'Account & Safety', labelAm: 'አካውንትና ደህንነት' },
  ];

  const filteredIcons = useMemo(() => {
    return FEATURE_ICONS_CATALOG.filter((item) => {
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      const query = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !query ||
        item.labelEn.toLowerCase().includes(query) ||
        item.labelAm.toLowerCase().includes(query) ||
        item.descriptionEn.toLowerCase().includes(query) ||
        item.descriptionAm.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!open) return null;

  const toggleIconVisibility = (id: string) => {
    setHiddenIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((x) => x !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleShowAll = () => {
    setHiddenIds([]);
  };

  const handleHideAllInView = () => {
    const idsInView = filteredIcons.map((i) => i.id);
    setHiddenIds((prev) => Array.from(new Set([...prev, ...idsInView])));
  };

  const handleRestoreDefaults = () => {
    const defaults = getDefaultPreferences();
    setHiddenIds(defaults.hiddenIconIds);
    setMode(defaults.mode);
  };

  const handleSave = () => {
    onSavePreferences({
      hiddenIconIds: hiddenIds,
      mode,
      customizedAt: new Date().toISOString(),
    });
    onClose();
  };

  const visibleCount = FEATURE_ICONS_CATALOG.length - hiddenIds.length;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Customize My FINDIT Interface"
    >
      <div className="relative max-w-4xl w-full max-h-[92vh] bg-gradient-to-b from-[#0F172A] via-[#090E1D] to-[#040814] text-slate-100 rounded-3xl border border-cyan-500/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0A1226]/90 border-b border-cyan-900/50 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-600 to-blue-700 text-white shadow-lg">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-base sm:text-lg text-white">
                  {isAm ? 'የእኔን FINDIT አስተካክል' : 'Customize My FINDIT'}
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                  {isAm ? 'የግል ምርጫ' : 'CLIENT-CONTROLLED'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {isAm
                  ? 'የሚታዩትን አይኮኖች፣ የኮምፓክት አቀማመጥና ተወዳጅ ክፍሎችን እንደ ፍላጎትዎ ይምረጡ።'
                  : 'Personalize which feature icons you see. Changes are saved to your browser and account.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Mode switch: Compact vs Expanded */}
            <div className="flex items-center bg-black/40 rounded-xl p-1 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setMode('expanded')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  mode === 'expanded' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isAm ? 'ሰፊ' : 'Expanded'}
              </button>
              <button
                type="button"
                onClick={() => setMode('compact')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  mode === 'compact' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isAm ? 'ኮምፓክት' : 'Compact'}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Customization"
              className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Quick Actions & Live Indicator Ribbon */}
        <div className="px-6 py-2.5 bg-[#060B18] border-b border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-mono">
            <span className="text-slate-400">{isAm ? 'የሚታዩ አይኮኖች:' : 'Visible Icons:'}</span>
            <span className="text-cyan-300 font-bold">
              {visibleCount} / {FEATURE_ICONS_CATALOG.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShowAll}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 transition-colors"
            >
              {isAm ? 'ሁሉንም አሳይ' : 'Show All'}
            </button>
            <button
              type="button"
              onClick={handleHideAllInView}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 transition-colors"
            >
              {isAm ? 'የተመረጡትን ደብቅ' : 'Hide In View'}
            </button>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAm ? 'ነባሪ መልስ' : 'Restore Defaults'}</span>
            </button>
          </div>
        </div>

        {/* Smart Recommendations Alert */}
        {(smartSuggestions.suggestUnarchive.length > 0 || smartSuggestions.suggestArchive.length > 0) && (
          <div className="px-6 py-2 bg-gradient-to-r from-amber-950/40 via-cyan-950/40 to-slate-900 border-b border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>{isAm ? 'ብልህ ጥቆማ:' : 'Smart Suggestion:'}</strong>{' '}
              {smartSuggestions.suggestUnarchive.length > 0 &&
                `You frequently use hidden feature: ${smartSuggestions.suggestUnarchive.join(', ')}. `}
              {smartSuggestions.suggestArchive.length > 0 &&
                `You rarely use ${smartSuggestions.suggestArchive.join(', ')}. Consider hiding to streamline ribbon.`}
            </span>
          </div>
        )}

        {/* Search & Category Filter */}
        <div className="p-4 sm:p-6 pb-2 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAm ? 'አይኮኖችን ይፈልጉ...' : 'Search icons or features...'}
              className="w-full bg-[#040816] text-white text-xs rounded-xl pl-9 pr-4 py-2.5 border border-white/15 focus:border-cyan-400 focus:outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap transition-all ${
                  selectedCategory === c.id
                    ? 'bg-cyan-600 text-white font-bold shadow-md'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {isAm ? c.labelAm : c.labelEn}
              </button>
            ))}
          </div>
        </div>

        {/* Feature Icons List */}
        <div className="flex-1 p-4 sm:p-6 pt-0 overflow-y-auto space-y-2.5">
          {filteredIcons.map((item) => {
            const isHidden = hiddenIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                  isHidden
                    ? 'bg-black/30 border-white/5 opacity-60'
                    : 'bg-[#060D1E] border-cyan-500/30 shadow-sm'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs sm:text-sm">
                      {isAm ? item.labelAm : item.labelEn}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/10 text-slate-300">
                      {isAm ? item.categoryLabelAm : item.categoryLabelEn}
                    </span>
                    {item.isNew && (
                      <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/40 uppercase">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {isAm ? item.descriptionAm : item.descriptionEn}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {/* Direct launch if hidden */}
                  {isHidden && onNavigateToFeature && (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToFeature(item.id);
                        onClose();
                      }}
                      className="text-[11px] font-mono text-cyan-400 hover:underline"
                    >
                      {isAm ? 'ክፈት' : 'Open'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleIconVisibility(item.id)}
                    aria-label={`Toggle ${item.labelEn}`}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isHidden
                        ? 'bg-white/10 text-slate-400 hover:text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md'
                    }`}
                  >
                    {isHidden ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{isAm ? 'የተደበቀ' : 'Hidden'}</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isAm ? 'የሚታይ' : 'Visible'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-[#0A1226] border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-400 font-mono">
            {isAm ? 'ምርጫዎች በአሳሽዎ እና በመገለጫዎ ይቀመጣሉ።' : 'Preferences saved to your profile & local storage.'}
          </p>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold transition-colors"
            >
              {isAm ? 'ሰርዝ' : 'Cancel'}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold shadow-lg transition-transform hover:scale-[1.02]"
            >
              {isAm ? 'ምርጫዎችን መዝግብ' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
