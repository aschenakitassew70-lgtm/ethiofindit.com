import { useId } from 'react';

interface MoneyRadarIconProps {
  className?: string;
}

export function GoldWalletRadarSvg({ className = 'w-5 h-5' }: MoneyRadarIconProps) {
  const gradId = useId();
  const shineId = useId();

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="2" y1="3" x2="26" y2="25" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FCE7A2" />
          <stop offset="48%" stopColor="#D4A93B" />
          <stop offset="100%" stopColor="#8E6714" />
        </linearGradient>
        <linearGradient id={shineId} x1="6" y1="6" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#C59B38" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      {/* Wallet Body */}
      <rect
        x="2.5"
        y="6.5"
        width="23"
        height="16"
        rx="4"
        fill="#0D1114"
        stroke={`url(#${gradId})`}
        strokeWidth="1.75"
      />
      {/* Top Metallic Flap */}
      <path
        d="M4.5 6.5L18.5 3.5C19.8 3.2 21 4.1 21 5.4V6.5"
        stroke={`url(#${gradId})`}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Radar Arcs */}
      <path
        d="M8.5 18.2C8.5 14.8 11.2 12 14.5 12"
        stroke={`url(#${shineId})`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M11.2 18.2C11.2 16.3 12.7 14.8 14.5 14.8"
        stroke={`url(#${gradId})`}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      {/* Gold Clasp / Coin Center */}
      <rect
        x="17.5"
        y="12"
        width="8"
        height="5.2"
        rx="2"
        fill={`url(#${gradId})`}
      />
      <circle cx="20.2" cy="14.6" r="1.15" fill="#0D1114" />
    </svg>
  );
}

interface MoneyRadarNavButtonProps {
  active: boolean;
  badgeCount?: number;
  compact?: boolean;
  onClick: () => void;
}

export function MoneyRadarNavButton({
  active,
  badgeCount = 0,
  compact = false,
  onClick,
}: MoneyRadarNavButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Money Radar Business Intelligence"
      title="MONEY RADAR — Live Traffic & Business Intelligence"
      className={`group relative inline-flex items-center gap-1.5 rounded-lg border transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-1.5 text-xs'
      } ${
        active
          ? 'bg-[#0C0F12] text-[#F9E39A] border-[#E2BC5B] shadow-[0_0_20px_rgba(226,188,91,0.45)]'
          : 'bg-gradient-to-b from-[#161B20] to-[#0B0E11] text-[#F2D57E] border-[#C59B38]/65 hover:border-[#F5D782] hover:-translate-y-0.5 shadow-[0_0_12px_rgba(197,155,56,0.22)] hover:shadow-[0_0_20px_rgba(226,188,91,0.42)]'
      }`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-lg bg-gradient-to-r from-[#C59B38]/0 via-[#FCE7A2]/12 to-[#C59B38]/0 opacity-75 group-hover:opacity-100 transition-opacity"
      />
      <GoldWalletRadarSvg className={compact ? 'w-4 h-4 shrink-0 relative z-10' : 'w-4.5 h-4.5 shrink-0 relative z-10'} />
      <span className="relative z-10 font-display font-bold tracking-wide text-[11px] bg-gradient-to-r from-[#F9E39A] via-[#DFB448] to-[#F5D782] bg-clip-text text-transparent">
        MONEY RADAR
      </span>
      {badgeCount > 0 && (
        <span
          aria-label={`${badgeCount} pending buyer enquiries`}
          className="relative z-10 ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-mono font-bold tabular-nums rounded-full bg-[#E2BC5B] text-[#090B0D] shadow-xs"
        >
          {badgeCount > 99 ? '99+' : badgeCount}
        </span>
      )}
    </button>
  );
}
