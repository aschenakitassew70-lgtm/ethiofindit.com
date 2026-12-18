import React from 'react';

interface Findit2070FloatingIconProps {
  onClick: () => void;
  isAm?: boolean;
  className?: string;
}

export function OpportunityEngineSvg({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {/* Deep Cosmic Globe Gradient */}
        <radialGradient id="oe-globe" cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="35%" stopColor="#0284C7" />
          <stop offset="75%" stopColor="#0B1630" />
          <stop offset="100%" stopColor="#030816" />
        </radialGradient>

        {/* Golden Magnifying Rim */}
        <linearGradient id="oe-gold-lens" x1="10" y1="10" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFE58F" />
          <stop offset="45%" stopColor="#F5CE62" />
          <stop offset="100%" stopColor="#D4AF37" />
        </linearGradient>

        {/* Upward Growth Arrow Gradient */}
        <linearGradient id="oe-growth-arrow" x1="24" y1="36" x2="36" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" />
          <stop offset="50%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#F5CE62" />
        </linearGradient>
      </defs>

      {/* Atmospheric Glow */}
      <circle cx="30" cy="30" r="26" fill="#00F0FF" fillOpacity="0.08" />

      {/* Background Orbit Arc */}
      <ellipse
        cx="30"
        cy="30"
        rx="24"
        ry="9"
        transform="rotate(-28 30 30)"
        stroke="#F5CE62"
        strokeWidth="1.2"
        strokeDasharray="3 2"
        strokeOpacity="0.55"
      />

      {/* Glowing Globe Sphere */}
      <circle cx="30" cy="30" r="17" fill="url(#oe-globe)" stroke="#00F0FF" strokeWidth="0.8" strokeOpacity="0.6" />

      {/* Meridian Longitude Lines */}
      <ellipse cx="30" cy="30" rx="9" ry="17" stroke="#38BDF8" strokeWidth="0.7" fill="none" strokeOpacity="0.4" />
      <line x1="13" y1="30" x2="47" y2="30" stroke="#38BDF8" strokeWidth="0.6" strokeOpacity="0.4" />

      {/* Lens / Magnifying Glass Body */}
      <circle
        cx="30"
        cy="30"
        r="14"
        fill="#00F0FF"
        fillOpacity="0.12"
        stroke="url(#oe-gold-lens)"
        strokeWidth="2.2"
      />

      {/* Upward Growth Trend Arrow Symbol inside the Lens */}
      <path
        d="M23 35 L28 30 L32 33 L38 24"
        stroke="url(#oe-growth-arrow)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34 24 H38 V28"
        stroke="#F5CE62"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Magnifying Glass Handle at 45 degree angle */}
      <line
        x1="41"
        y1="41"
        x2="53"
        y2="53"
        stroke="url(#oe-gold-lens)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <line
        x1="43"
        y1="43"
        x2="51"
        y2="51"
        stroke="#040816"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Pulsing AI Discovery Spark */}
      <circle cx="38" cy="24" r="2.2" fill="#FFFFFF" />
      <circle cx="38" cy="24" r="4" stroke="#F5CE62" strokeWidth="0.8" strokeOpacity="0.8" />
    </svg>
  );
}

export function Findit2070FloatingIcon({
  onClick,
  isAm = false,
  className = '',
}: Findit2070FloatingIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="FINDIT 2070 — Discover Hidden Opportunities"
      title={
        isAm
          ? 'FINDIT 2070 — የተሰወሩ የንግድ ዕድሎችን ማግኛ እና ማመንጫ'
          : 'FINDIT 2070 — Discover Hidden Opportunities & Convert into Real Transactions'
      }
      className={`group fixed bottom-6 left-4 md:left-6 z-40 inline-flex items-center gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 rounded-2xl border border-cyan-400/50 bg-gradient-to-r from-[#060D20]/95 via-[#0A1634]/95 to-[#051124]/95 text-slate-100 shadow-[0_4px_28px_rgba(6,182,212,0.38)] backdrop-blur-md transition-all duration-300 hover:scale-[1.03] hover:border-amber-400 hover:shadow-[0_4px_36px_rgba(245,206,98,0.45)] cursor-pointer select-none ${className}`}
    >
      {/* Glowing Icon Orb */}
      <span className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#030614] border border-amber-400/50 shadow-inner overflow-hidden">
        <OpportunityEngineSvg className="h-8 w-8 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-105" />
        <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400"></span>
        </span>
      </span>

      {/* Typography Badge */}
      <span className="flex flex-col items-start text-left leading-tight">
        <span className="font-display text-xs sm:text-sm font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-white to-cyan-300 whitespace-nowrap">
          FINDIT 2070
        </span>
        <span className="font-mono text-[9px] sm:text-[10px] font-semibold text-cyan-300/90 tracking-tight whitespace-nowrap">
          {isAm ? 'የተሰወሩ የንግድ ዕድሎች' : 'Discover Hidden Opportunities'}
        </span>
      </span>
    </button>
  );
}
