import React from 'react';

interface MoneyBridge2070IconProps {
  className?: string;
}

export function MoneyBridge2070Orb({ className = 'w-6 h-6' }: MoneyBridge2070IconProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="mbOrbBg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#071923" />
          <stop offset="55%" stopColor="#0D2F27" />
          <stop offset="100%" stopColor="#1A1508" />
        </linearGradient>
        <linearGradient id="mbBridgeGold" x1="6" y1="24" x2="34" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#E2BC5B" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>
      <circle cx="20" cy="20" r="18.5" fill="url(#mbOrbBg)" stroke="#E2BC5B" strokeOpacity="0.65" strokeWidth="1.4" />
      <path
        d="M8 25C12.5 14 27.5 14 32 25"
        stroke="url(#mbBridgeGold)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M11 25C14.5 18 25.5 18 29 25"
        stroke="#38BDF8"
        strokeOpacity="0.65"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <circle cx="9" cy="25" r="2.6" fill="#38BDF8" />
      <circle cx="31" cy="25" r="2.6" fill="#34D399" />
      <circle cx="20" cy="14" r="2.8" fill="#E2BC5B" />
      <line x1="8" y1="28.5" x2="32" y2="28.5" stroke="#E2BC5B" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

interface MoneyBridgeLaunchButtonProps {
  active?: boolean;
  compact?: boolean;
  language?: 'en' | 'am';
  onClick: () => void;
}

export function MoneyBridge2070LaunchButton({
  active = false,
  compact = false,
  language = 'en',
  onClick,
}: MoneyBridgeLaunchButtonProps) {
  const isAm = language === 'am';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open FINDIT MONEY BRIDGE 2070"
      title={
        isAm
          ? 'FINDIT MONEY BRIDGE 2070 — ያልተሟላ ፍላጎትን ወደ ንግድ ዕድል መቀየሪያ'
          : 'FINDIT MONEY BRIDGE 2070 — Turn Every Unfulfilled Demand Into a Commercial Opportunity'
      }
      className={`group inline-flex items-center gap-1.5 rounded-xl border font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${
        active
          ? 'bg-gradient-to-r from-[#E2BC5B] to-[#C59B38] text-[#08120D] border-[#FAF8F3]/60 shadow-md'
          : 'bg-gradient-to-r from-[#0B222C] via-[#0F2C22] to-[#1D2411] text-[#FAF8F3] border-[#E2BC5B]/60 hover:border-[#38BDF8] hover:shadow-md'
      }`}
    >
      <MoneyBridge2070Orb className={compact ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
      <span className="tracking-tight">
        {isAm ? 'MONEY BRIDGE 2070' : 'MONEY BRIDGE 2070'}
      </span>
    </button>
  );
}
