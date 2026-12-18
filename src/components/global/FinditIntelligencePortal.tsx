import { Cpu, Languages, Megaphone, Send, ShieldCheck, ShoppingBag, Sparkles, Workflow } from 'lucide-react';
import { useState } from 'react';
import type { GlobalDivisionConfig } from '../../types/globalPlatform';
import type { LanguageCode } from '../../types/marketplace';
import type { ActiveTab } from '../TopBar';

interface FinditIntelligencePortalProps {
  authToken: string | null;
  language: LanguageCode;
  divisions: GlobalDivisionConfig[];
  onNavigateTab: (tab: ActiveTab) => void;
}

const AI_MODES = [
  { id: 'universal', label: 'Universal FINDIT AI', icon: Sparkles, hint: 'Ask about any division, pricing in ETB, or platform workflow.' },
  { id: 'shopping', label: 'AI Shopping & Sourcing', icon: ShoppingBag, hint: 'Compare retail vs wholesale MOQ, delivery cities, or specs.' },
  { id: 'career', label: 'AI Career & CV Coach', icon: Cpu, hint: 'Tailor your Ethiopian or remote tech/business resume.' },
  { id: 'marketing', label: 'AI Marketing Copy Studio', icon: Megaphone, hint: 'Draft Telegram, TikTok, or WhatsApp promo copy for products.' },
  { id: 'translation', label: 'EN ↔ አማ Translator', icon: Languages, hint: 'Translate product specs, RFQs, or business emails cleanly.' },
  { id: 'automation', label: 'Human-Approved Workflow', icon: Workflow, hint: 'Draft an action plan requiring your explicit approval before execution.' },
] as const;

export function FinditIntelligencePortal({
  authToken,
  language,
  divisions,
  onNavigateTab,
}: FinditIntelligencePortalProps) {
  const isAm = language === 'am';
  const [mode, setMode] = useState<string>('universal');
  const [targetDivision, setTargetDivision] = useState<string>('market');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; provider?: string; approvalNote?: boolean }>
  >([
    {
      role: 'assistant',
      text: isAm
        ? 'ሰላም! እኔ የFINDIT GLOBAL ሁለገብ AI ነኝ። በገበያ፣ በስራ፣ በትምህርት፣ በአገልግሎቶች ወይም በትርጉም እርዳታ ይጠይቁኝ።'
        : 'Selam! I am FINDIT AI — your context-aware assistant across all 10 FINDIT GLOBAL divisions. Pick a copilot mode below and ask your question.',
    },
  ]);

  const activeModeObj = AI_MODES.find((m) => m.id === mode) || AI_MODES[0];

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const userMsg = prompt.trim();
    setPrompt('');
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);
    try {
      const res = await fetch('/api/global/ai/assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          division: targetDivision,
          mode,
          language,
          prompt: userMsg,
        }),
      });
      const d = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: d.reply || d.error || 'Could not generate response.',
          provider: d.provider,
          approvalNote: Boolean(d.humanApprovalRequired),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Network error reaching FINDIT AI.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Cpu className="w-4 h-4" />
            <span>DIVISION J · FINDIT INTELLIGENCE COMMAND CENTER</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'ሁለገብ የFINDIT AI ረዳት' : 'Context-Aware AI Across Commerce, Careers, Copy & BI'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Powered by rate-limited, quota-guarded intelligence with strict human-approval safeguards — AI drafts plans and never fakes external payments or messages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('money-radar')}
          className="px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          Open Money Radar BI
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Modes */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#5A635D] mb-2">Select AI Agent Mode</h2>
            {AI_MODES.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 transition-colors ${
                    mode === m.id
                      ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                      : 'hover:bg-[#FAF8F3] dark:hover:bg-[#1A251F]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-[#5A635D]">
              Active Division Context
            </label>
            <select
              value={targetDivision}
              onChange={(e) => setTargetDivision(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              {divisions.filter((d) => d.enabled).map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#5A635D] pt-1 flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
              <span>Human-in-the-loop required for publishing, messaging, or order actions.</span>
            </p>
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-8 bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 flex flex-col justify-between gap-4 min-h-[460px]">
          <div className="space-y-3 overflow-y-auto max-h-[380px] pr-1">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#0F291E] text-[#FAF8F3] ml-8'
                    : 'bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#E3DDD0] dark:border-[#24342C] mr-8'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>
                {m.provider && (
                  <p className="text-[10px] font-mono text-[#9E7823] dark:text-[#E2BC5B] mt-2">
                    Engine: {m.provider} {m.approvalNote ? '· Human Confirmation Required' : ''}
                  </p>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAsk} className="space-y-2 pt-3 border-t border-[#EFEAE0] dark:border-[#223028]">
            <p className="text-[11px] text-[#5A635D]">{activeModeObj.hint}</p>
            <div className="flex gap-2">
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={`Ask ${activeModeObj.label}...`}
                className="flex-1 px-4 py-2.5 text-sm rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C] outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Thinking...' : 'Run'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
