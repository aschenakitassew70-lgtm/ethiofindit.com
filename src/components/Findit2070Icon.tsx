import React from 'react';

interface Findit2070IconProps {
  onClick: () => void;
  compact?: boolean;
  className?: string;
  isAm?: boolean;
  pulseActive?: boolean;
}

export function Findit2070PlanetSvg({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {/* Core Planet Gradient: Deep Space Navy into Electric Cyan */}
        <radialGradient id="f2070-planet" cx="38%" cy="34%" r="62%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="28%" stopColor="#0284C7" />
          <stop offset="68%" stopColor="#0B152B" />
          <stop offset="100%" stopColor="#040814" />
        </radialGradient>

        {/* Atmospheric Glow */}
        <radialGradient id="f2070-atmosphere" cx="50%" cy="50%" r="50%">
          <stop offset="70%" stopColor="#38BDF8" stopOpacity="0" />
          <stop offset="92%" stopColor="#00F0FF" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.8" />
        </radialGradient>

        {/* Golden Equatorial Orbit Band */}
        <linearGradient id="f2070-gold-orbit" x1="4" y1="18" x2="60" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5CE62" stopOpacity="0.9" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="70%" stopColor="#00F0FF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.95" />
        </linearGradient>

        {/* Silver Meridian Lines */}
        <linearGradient id="f2070-meridian" x1="16" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#64748B" stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Outer Halo */}
      <circle cx="32" cy="32" r="28" fill="#00F0FF" fillOpacity="0.06" />

      {/* Background Orbital Arc 1 */}
      <ellipse
        cx="32"
        cy="32"
        rx="26"
        ry="10.5"
        transform="rotate(-28 32 32)"
        stroke="url(#f2070-gold-orbit)"
        strokeWidth="1.2"
        strokeDasharray="4 3"
        strokeOpacity="0.45"
      />

      {/* Main Planet Sphere */}
      <circle cx="32" cy="32" r="18.5" fill="url(#f2070-planet)" />
      <circle cx="32" cy="32" r="18.5" fill="url(#f2070-atmosphere)" />

      {/* Digital Continental / Longitude Grid */}
      <ellipse cx="32" cy="32" rx="11" ry="18.5" stroke="url(#f2070-meridian)" strokeWidth="0.85" fill="none" strokeOpacity="0.5" />
      <line x1="13.5" y1="32" x2="50.5" y2="32" stroke="#38BDF8" strokeWidth="0.75" strokeOpacity="0.4" />
      <line x1="16" y1="23" x2="48" y2="23" stroke="#38BDF8" strokeWidth="0.6" strokeOpacity="0.3" strokeDasharray="2 2" />
      <line x1="16" y1="41" x2="48" y2="41" stroke="#38BDF8" strokeWidth="0.6" strokeOpacity="0.3" strokeDasharray="2 2" />

      {/* Foreground Orbital Ring (Angled with Silver & Gold Accents) */}
      <path
        d="M8.5 39.5C14.5 49 46.5 46.5 56.5 27.5"
        stroke="url(#f2070-gold-orbit)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Active Intelligent Network Nodes */}
      {/* Node: Addis Ababa / East Africa */}
      <circle cx="35" cy="34" r="2.2" fill="#00F0FF" />
      <circle cx="35" cy="34" r="4.2" stroke="#00F0FF" strokeWidth="0.8" strokeOpacity="0.75" />

      {/* Node: Middle East / Gulf */}
      <circle cx="38" cy="27" r="1.6" fill="#F5CE62" />

      {/* Node: Europe */}
      <circle cx="30" cy="22" r="1.4" fill="#E2E8F0" />

      {/* Node: Asia / Shenzhen */}
      <circle cx="45" cy="28" r="1.7" fill="#00F0FF" />

      {/* Connection Synapse Beams */}
      <path d="M35 34L38 27M38 27L30 22M38 27L45 28" stroke="#38BDF8" strokeWidth="0.7" strokeOpacity="0.6" />

      {/* Orbiting AI Intelligence Satellite Node */}
      <circle cx="53" cy="23.5" r="2.5" fill="#FFFFFF" />
      <circle cx="53" cy="23.5" r="4.5" stroke="#F5CE62" strokeWidth="1" strokeOpacity="0.85" />
    </svg>
  );
}

export function Findit2070LaunchButton({
  onClick,
  compact = false,
  className = '',
  isAm = false,
  pulseActive = true,
}: Findit2070IconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isAm ? 'FINDIT 2070 — ኢኮኖሚክ ኢንተለጀንስ' : 'FINDIT 2070 — ECONOMIC INTELLIGENCE'}
      title={isAm ? 'FINDIT 2070 — ኢኮኖሚክ ኢንተለጀንስ እና እውነተኛ ገቢ' : 'FINDIT 2070 — ECONOMIC INTELLIGENCE & REVENUE ENGINE'}
      className={`group relative inline-flex items-center gap-2.5 rounded-2xl border border-cyan-400/50 bg-gradient-to-r from-[#070D1E] via-[#0B1530] to-[#0A1A2F] text-slate-100 shadow-[0_0_24px_rgba(6,182,212,0.35)] backdrop-blur-md transition-all duration-300 hover:scale-[1.03] hover:border-cyan-300 hover:shadow-[0_0_32px_rgba(6,182,212,0.55)] cursor-pointer select-none ${
        compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
      } ${className}`}
    >
      {/* Outer subtle glow ring */}
      <span className="relative flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#040814] border border-cyan-500/40 shadow-inner overflow-hidden">
        <Findit2070PlanetSvg className="h-8 w-8 transition-transform duration-500 group-hover:rotate-12" />
        {pulseActive && (
          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400"></span>
          </span>
        )}
      </span>

      {/* Typography Badge */}
      <span className="flex flex-col items-start text-left leading-tight">
        <span className="font-display text-[11px] sm:text-xs font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-200 to-amber-300 whitespace-nowrap">
          FINDIT 2070
        </span>
        {!compact && (
          <span className="font-mono text-[9px] font-semibold text-cyan-300/80 tracking-tight whitespace-nowrap">
            {isAm ? 'ኢኮኖሚክ ኢንተለጀንስ' : 'ECONOMIC INTELLIGENCE'}
          </span>
        )}
      </span>
    </button>
  );
}
