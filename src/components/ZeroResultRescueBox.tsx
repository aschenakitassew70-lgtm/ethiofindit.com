import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Compass,
  MapPin,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { LanguageCode } from '../types/marketplace';
import { OpportunityEngineSvg } from './Findit2070FloatingIcon';

interface ZeroResultRescueBoxProps {
  searchQuery?: string;
  language: LanguageCode;
  onOpenOpportunityEngine?: () => void;
  onNotify?: (msg: string) => void;
}

export function ZeroResultRescueBox({
  searchQuery = '',
  language,
  onOpenOpportunityEngine,
  onNotify,
}: ZeroResultRescueBoxProps) {
  const isAm = language === 'am';
  const [queryText, setQueryText] = useState(searchQuery);
  const [quantity, setQuantity] = useState('1');
  const [location, setLocation] = useState('Addis Ababa');
  const [budgetEtb, setBudgetEtb] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) {
      onNotify?.(isAm ? 'እባክዎ የሚፈልጉትን እቃ ያስገቡ።' : 'Please describe what you are looking for.');
      return;
    }
    if (!consent) {
      onNotify?.(isAm ? 'እባክዎ የአቅራቢዎችን ዋጋ ለመቀበል ፈቃድዎን ያረጋግጡ።' : 'Please check the consent box.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/findit-2070/rescue/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText,
          quantity: Number(quantity) || 1,
          location,
          budgetEtb: Number(budgetEtb) || 25000,
          buyerContact: contactInfo || 'Web Buyer Profile',
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSubmittedRef(data.rescueRef);
        onNotify?.(
          isAm
            ? `የፍላጎት ጥያቄዎ በመለያ ${data.rescueRef} ተመዝግቧል። አቅራቢዎች እየተጋበዙ ነው።`
            : `Zero-Result Rescue active! Ref: ${data.rescueRef}. Sourcing agent is matching verified suppliers.`
        );
      } else {
        onNotify?.(data.error || 'Failed to submit rescue request.');
      }
    } catch {
      onNotify?.('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="my-6 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#060D20] via-[#091530] to-[#040816] border border-cyan-500/40 text-slate-100 shadow-2xl text-left relative overflow-hidden">
      {/* Decorative Subtle Radial Grid */}
      <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative space-y-5">
        {/* Title Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#040816] border border-amber-400/50 shadow-inner">
              <OpportunityEngineSvg className="h-8 w-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-950 text-amber-300 border border-amber-500/50 uppercase tracking-widest">
                  FINDIT 2070 · RESCUE
                </span>
                <span className="text-xs font-mono text-cyan-300">
                  {isAm ? 'የጠፋ እቃ ፈልጎ ማግኛ' : 'Zero-Result Rescue Engine'}
                </span>
              </div>
              <h3 className="font-display font-bold text-lg sm:text-xl text-white mt-0.5">
                {isAm ? 'የፈለጉትን እቃ ማግኘት አልቻሉም? እኛ እንፈልግልዎታለን!' : "Can't find what you need? We'll discover it for you!"}
              </h3>
            </div>
          </div>

          {onOpenOpportunityEngine && (
            <button
              type="button"
              onClick={onOpenOpportunityEngine}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-cyan-300 text-xs font-mono border border-cyan-500/30 transition-colors flex items-center gap-1.5 self-start"
            >
              <span>{isAm ? 'ኦፖርቹኒቲ ማዕከልን ክፈት' : 'Open Opportunity Engine'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          {isAm
            ? 'በዚህ ፍለጋ ምንም እቃ ባይገኝም፣ ጥያቄዎን ያስገቡ፤ FINDIT 2070 ከተረጋገጡ የኢትዮጵያ አቅራቢዎችና አስመጪዎች ጋር አገናኝቶ የዋጋ ዝርዝር (Quotation) በነጻ ያቀርብልዎታል።'
            : 'Zero matching products were found in current inventory. Submit your product request below and FINDIT 2070 will coordinate vetted suppliers across Addis Ababa, regional corridors and global transit hubs to submit competitive quotations.'}
        </p>

        {submittedRef ? (
          <div className="p-5 rounded-2xl bg-emerald-950/40 border border-emerald-500/50 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>{isAm ? 'ጥያቄዎ በተሳካ ሁኔታ ተመዝግቧል!' : 'Rescue Request Logged Successfully!'}</span>
            </div>
            <p className="text-xs text-slate-300 font-mono">
              Reference: <strong className="text-white">{submittedRef}</strong> · Target:{' '}
              <strong className="text-white">{queryText}</strong> ({location})
            </p>
            <p className="text-[11px] text-emerald-200/80">
              {isAm
                ? 'የFINDIT 2070 AI ወኪሎች አቅራቢዎችን እያወዳደሩ ነው። አዲስ የዋጋ ዝርዝር ሲደርስ ማሳወቂያ ይደርስዎታል።'
                : 'Matching suppliers have been invited to quote. You can track this in the FINDIT 2070 workspace.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-mono text-slate-300 mb-1">
                  {isAm ? 'የሚፈልጉት ምርት ወይም እቃ ዝርዝር:' : 'Product or Item Description:'}
                </label>
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="e.g. 48V 200Ah Lithium Battery, Teff Cleaner, Honey Extractor..."
                  className="w-full bg-[#030614] text-white text-xs rounded-xl p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-300 mb-1">
                  {isAm ? 'የሚፈለገው ብዛት:' : 'Quantity Needed:'}
                </label>
                <input
                  type="number"
                  value={quantity}
                  min={1}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full bg-[#030614] text-white text-xs rounded-xl p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-300 mb-1">
                  {isAm ? 'የማድረሻ ከተማ:' : 'Delivery Location:'}
                </label>
                <select
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-[#030614] text-white text-xs rounded-xl p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none"
                >
                  <option value="Addis Ababa">Addis Ababa (አዲስ አበባ)</option>
                  <option value="Arba Minch">Arba Minch (አርባምንጭ)</option>
                  <option value="Hawassa">Hawassa (ሀዋሳ)</option>
                  <option value="Bahir Dar">Bahir Dar (ባህር ዳር)</option>
                  <option value="Adama">Adama (አዳማ)</option>
                  <option value="Global Transit">Global Transit / Diaspora</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-slate-300 mb-1">
                  {isAm ? 'የተገመተ በጀት (አማራጭ - ETB):' : 'Estimated Target Budget (Optional - ETB):'}
                </label>
                <input
                  type="number"
                  value={budgetEtb}
                  onChange={(e) => setBudgetEtb(e.target.value)}
                  placeholder="e.g. 45000"
                  className="w-full bg-[#030614] text-white text-xs rounded-xl p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-300 mb-1">
                  {isAm ? 'የስልክ ቁጥር ወይም ኢሜይል:' : 'Phone or Contact for Quotes:'}
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="e.g. 0911xxxxxx or your email"
                  className="w-full bg-[#030614] text-white text-xs rounded-xl p-2.5 border border-white/15 focus:border-amber-400 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="w-4 h-4 rounded text-cyan-600 focus:ring-0 bg-black/40 border-white/20"
                />
                <span>
                  {isAm
                    ? 'ከተረጋገጡ አቅራቢዎች የዋጋ ጥያቄዎችንና ማሳወቂያዎችን በደህንነት ለመቀበል እስማማለሁ።'
                    : 'I consent to receive competitive quotations from vetted Ethiopian suppliers. Zero spam guaranteed.'}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-cyan-400 hover:scale-[1.02] text-black font-extrabold text-xs shadow-lg transition-transform flex items-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{isAm ? 'በማስገባት ላይ...' : 'Launching Rescue...'}</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{isAm ? 'እቃውን ፈልግልኝ (Find It For Me)' : 'Find It For Me (Launch Rescue RFQ)'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
