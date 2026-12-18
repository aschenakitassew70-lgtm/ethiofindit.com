import React from 'react';

interface OpportunityFoundryIconProps {
  onClick: () => void;
  compact?: boolean;
  className?: string;
  isAm?: boolean;
  pulseActive?: boolean;
}

export function OpportunityFoundrySvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {/* Core Forge Gradient: Molten Gold into Electric Cyan */}
        <radialGradient id="f2070-foundry-core" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="#FFF2A3" />
          <stop offset="25%" stopColor="#F5CE62" />
          <stop offset="60%" stopColor="#00F0FF" />
          <stop offset="85%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#051026" />
        </radialGradient>

        {/* Forge Crucible Outer Shell */}
        <linearGradient id="f2070-crucible-shell" x1="12" y1="14" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>

        {/* Golden Fusion Rings */}
        <linearGradient id="f2070-fusion-gold" x1="8" y1="20" x2="56" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5CE62" />
          <stop offset="50%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#00F0FF" />
        </linearGradient>

        {/* Synapse Beams */}
        <linearGradient id="f2070-synapse-beam" x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00F0FF" stopOpacity="0.8" />
          <stop offset="50%" stopColor="#F5CE62" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0284C7" stopOpacity="0.5" />
        </linearGradient>
      </defs>

      {/* Atmospheric Halo */}
      <circle cx="32" cy="32" r="28" fill="#00F0FF" fillOpacity="0.08" />

      {/* Orbital Pathway 1 (Rotated Angle) */}
      <ellipse
        cx="32"
        cy="32"
        rx="27"
        ry="11"
        transform="rotate(-30 32 32)"
        stroke="url(#f2070-fusion-gold)"
        strokeWidth="1.25"
        strokeDasharray="4 3"
        strokeOpacity="0.65"
      />

      {/* Orbital Pathway 2 (Cross Axis) */}
      <ellipse
        cx="32"
        cy="32"
        rx="27"
        ry="11"
        transform="rotate(35 32 32)"
        stroke="#38BDF8"
        strokeWidth="1"
        strokeDasharray="3 3"
        strokeOpacity="0.45"
      />

      {/* Forge Base / Hexagonal Crucible Shield */}
      <polygon
        points="32,10 49,20 49,44 32,54 15,44 15,20"
        fill="url(#f2070-crucible-shell)"
        stroke="#38BDF8"
        strokeWidth="1.2"
        strokeOpacity="0.85"
      />

      {/* Molten Opportunity Core Sphere */}
      <circle cx="32" cy="32" r="14" fill="url(#f2070-foundry-core)" />

      {/* Compiler Geometrics & Laser Grid */}
      <path
        d="M24 32H40M32 24V40M26 26L38 38M38 26L26 38"
        stroke="#040814"
        strokeWidth="1.2"
        strokeOpacity="0.75"
        strokeLinecap="round"
      />

      {/* Center Catalyst Spark */}
      <circle cx="32" cy="32" r="3.5" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="1.5" fill="#F5CE62" />

      {/* Dynamic Network Synapse Nodes */}
      {/* Node: Buyer Demand Source */}
      <circle cx="16" cy="18" r="2.4" fill="#00F0FF" />
      <circle cx="16" cy="18" r="4.2" stroke="#00F0FF" strokeWidth="0.8" strokeOpacity="0.6" />

      {/* Node: Verified Supplier */}
      <circle cx="48" cy="18" r="2.2" fill="#F5CE62" />
      <circle cx="48" cy="18" r="3.8" stroke="#F5CE62" strokeWidth="0.8" strokeOpacity="0.6" />

      {/* Node: Fulfilled Corridor / Payment Escrow */}
      <circle cx="32" cy="54" r="2.4" fill="#34D399" />

      {/* Laser Synapse Connections into Core */}
      <line x1="16" y1="18" x2="25" y2="25" stroke="#00F0FF" strokeWidth="1" strokeOpacity="0.75" />
      <line x1="48" y1="18" x2="39" y2="25" stroke="#F5CE62" strokeWidth="1" strokeOpacity="0.75" />
      <line x1="32" y1="54" x2="32" y2="44" stroke="#34D399" strokeWidth="1" strokeOpacity="0.75" />
    </svg>
  );
}

export function OpportunityFoundryLaunchButton({
  onClick,
  compact = false,
  className = '',
  isAm = false,
  pulseActive = true,
}: OpportunityFoundryIconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isAm ? 'ኦፖርቹኒቲ ፋውንድሪ — የንግድ ማመንጫ' : 'OPPORTUNITY FOUNDRY — FINDIT 2070'}
      title={
        isAm
          ? 'OPPORTUNITY FOUNDRY — የደንበኛ ፍላጎትን ወደ ተቀናጀ ንግድ እና ገቢ የሚቀይር ብልህ ማዕከል'
          : 'OPPORTUNITY FOUNDRY — Request-to-Economy Compiler & Autonomous Trade Network'
      }
      className={`group relative inline-flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-[#110B22] via-[#09152E] to-[#041A25] text-slate-100 shadow-[0_0_24px_rgba(245,206,98,0.25)] backdrop-blur-md transition-all duration-300 hover:scale-[1.03] hover:border-amber-300 hover:shadow-[0_0_32px_rgba(245,206,98,0.45)] cursor-pointer select-none ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
      } ${className}`}
    >
      {/* Outer subtle glow ring */}
      <span className="relative flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#060A18] border border-amber-400/40 shadow-inner overflow-hidden">
        <OpportunityFoundrySvg className="h-8 w-8 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-105" />
        {pulseActive && (
          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400"></span>
          </span>
        )}
      </span>

      {/* Typography Badge */}
      <span className="flex flex-col items-start text-left leading-tight">
        <span className="font-display text-[11px] sm:text-xs font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-cyan-300 whitespace-nowrap">
          OPPORTUNITY FOUNDRY
        </span>
        {!compact && (
          <span className="font-mono text-[9px] font-semibold text-amber-300/80 tracking-tight whitespace-nowrap">
            {isAm ? 'የኢኮኖሚ ማመንጫ' : 'REQUEST-TO-ECONOMY'}
          </span>
        )}
      </span>
    </button>
  );
}
