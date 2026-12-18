import type { FaioeIconState } from './types';

export interface FinditAiIconProps {
  state: FaioeIconState;
  stateLabel?: string;
  onClick: () => void;
  compact?: boolean;
  className?: string;
}

const STATE_VISUALS: Record<
  FaioeIconState,
  {
    ringColor: string;
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    dotColor: string;
    defaultText: string;
  }
> = {
  offline: {
    ringColor: '#64748B',
    badgeBg: 'bg-slate-900/95',
    badgeBorder: 'border-slate-600/60',
    badgeText: 'text-slate-300',
    dotColor: 'bg-slate-400',
    defaultText: 'Offline',
  },
  ready: {
    ringColor: '#3B82F6',
    badgeBg: 'bg-[#0B1226]/95',
    badgeBorder: 'border-indigo-400/50',
    badgeText: 'text-indigo-200',
    dotColor: 'bg-sky-400',
    defaultText: 'Ready',
  },
  processing: {
    ringColor: '#8B5CF6',
    badgeBg: 'bg-[#120F2D]/95',
    badgeBorder: 'border-violet-400/70',
    badgeText: 'text-violet-200',
    dotColor: 'bg-violet-400',
    defaultText: 'Processing',
  },
  success: {
    ringColor: '#10B981',
    badgeBg: 'bg-[#081A18]/95',
    badgeBorder: 'border-emerald-400/55',
    badgeText: 'text-emerald-200',
    dotColor: 'bg-emerald-400',
    defaultText: 'Verified',
  },
  error: {
    ringColor: '#EF4444',
    badgeBg: 'bg-[#220B12]/95',
    badgeBorder: 'border-red-400/65',
    badgeText: 'text-red-200',
    dotColor: 'bg-red-400',
    defaultText: 'Attention',
  },
};

export function FinditAiLaunchIcon({
  state,
  stateLabel,
  onClick,
  compact = false,
  className = '',
}: FinditAiIconProps) {
  const v = STATE_VISUALS[state];
  const isProcessing = state === 'processing';
  const statusText = stateLabel || v.defaultText;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`FINDIT AI Opportunity Engine — Status: ${statusText}`}
      title={`FINDIT AI Opportunity Engine (${statusText})`}
      className={`faioe-scope group relative inline-flex items-center gap-2.5 rounded-2xl border ${v.badgeBorder} ${v.badgeBg} ${
        compact ? 'px-2.5 py-2' : 'px-3.5 py-2'
      } shadow-[0_12px_32px_-8px_rgba(79,70,229,0.45)] backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 cursor-pointer select-none ${className}`}
    >
      {/* Orbital Neural Emblem */}
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#131B3A] via-[#1C1642] to-[#0B1022] border border-indigo-400/35 shadow-inner">
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="h-8 w-8"
        >
          <defs>
            <linearGradient id="faioe-bv-grad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
            <radialGradient id="faioe-core-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#A5B4FC" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#6366F1" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Subtle neural ambient halo */}
          <circle cx="24" cy="24" r="18" fill="url(#faioe-core-glow)" />

          {/* Orbital Ring 1 */}
          <g className={isProcessing ? 'faioe-orbit-ring-processing' : 'faioe-orbit-ring'}>
            <ellipse
              cx="24"
              cy="24"
              rx="18.5"
              ry="8.2"
              transform="rotate(-28 24 24)"
              stroke="url(#faioe-bv-grad)"
              strokeWidth="1.4"
              strokeOpacity="0.85"
            />
            <circle cx="38.5" cy="15.2" r="2.1" fill="#38BDF8" />
          </g>

          {/* Counter Orbital Ring 2 */}
          <ellipse
            cx="24"
            cy="24"
            rx="18.5"
            ry="8.2"
            transform="rotate(32 24 24)"
            stroke="url(#faioe-bv-grad)"
            strokeWidth="1.2"
            strokeOpacity="0.55"
          />

          {/* Neural Nodes & Core Matrix */}
          <path
            d="M24 13.5L32.8 24L24 34.5L15.2 24L24 13.5Z"
            stroke="url(#faioe-bv-grad)"
            strokeWidth="1.5"
            fill="#0F172A"
            fillOpacity="0.65"
          />
          <circle
            cx="24"
            cy="24"
            r="3.8"
            className={isProcessing ? 'faioe-core-pulse' : ''}
            fill="url(#faioe-bv-grad)"
          />
          <circle cx="24" cy="13.5" r="1.5" fill="#E0E7FF" />
          <circle cx="32.8" cy="24" r="1.5" fill="#C4B5FD" />
          <circle cx="24" cy="34.5" r="1.5" fill="#7DD3FC" />
          <circle cx="15.2" cy="24" r="1.5" fill="#A5B4FC" />
        </svg>

        {/* Truthful Operational Corner Beacon */}
        <span
          className={`absolute -top-1 -right-1 flex h-3 w-3 items-center justify-center rounded-full border border-[#070B16] ${v.dotColor} ${
            isProcessing ? 'animate-ping' : ''
          }`}
          style={{ boxShadow: `0 0 8px ${v.ringColor}` }}
          aria-hidden="true"
        />
        {isProcessing && (
          <span
            className={`absolute -top-1 -right-1 h-3 w-3 rounded-full border border-[#070B16] ${v.dotColor}`}
            aria-hidden="true"
          />
        )}
      </span>

      {/* Label + Truthful State Indicator */}
      <span className="flex flex-col items-start text-left leading-tight">
        <span className="faioe-display text-xs font-bold tracking-wide text-white whitespace-nowrap">
          FINDIT AI
        </span>
        {!compact && (
          <span className={`faioe-mono text-[10px] font-medium whitespace-nowrap ${v.badgeText}`}>
            {statusText}
          </span>
        )}
      </span>
    </button>
  );
}
