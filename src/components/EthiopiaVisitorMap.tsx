import { Globe, MapPin, Shield } from 'lucide-react';
import { useState } from 'react';
import type { GeoCityStat } from '../types/moneyRadar';

interface EthiopiaVisitorMapProps {
  cities: GeoCityStat[];
  internationalVisitors: number;
  internationalRegions: Array<{ country: string; visitors: number }>;
}

const CITY_MAP_POSITIONS: Record<string, { x: number; y: number; region: string }> = {
  Mekelle: { x: 245, y: 74, region: 'Tigray' },
  Gondar: { x: 148, y: 108, region: 'Amhara North' },
  'Bahir Dar': { x: 142, y: 148, region: 'Amhara / Lake Tana' },
  'Dire Dawa': { x: 312, y: 192, region: 'Dire Dawa / East' },
  'Addis Ababa': { x: 204, y: 206, region: 'Capital Hub' },
  Adama: { x: 228, y: 222, region: 'Oromia Central' },
  Jimma: { x: 132, y: 246, region: 'Oromia Southwest' },
  Hawassa: { x: 196, y: 266, region: 'Sidama' },
  'Arba Minch': { x: 168, y: 308, region: 'South Ethiopia' },
};

export function EthiopiaVisitorMap({
  cities,
  internationalVisitors,
  internationalRegions,
}: EthiopiaVisitorMapProps) {
  const [selectedCity, setSelectedCity] = useState<string>('Addis Ababa');

  const maxVisitors = Math.max(1, ...cities.map((c) => c.visitors));
  const selectedStat =
    cities.find((c) => c.city === selectedCity) ||
    cities[0] || {
      city: 'Addis Ababa',
      country: 'Ethiopia',
      visitors: 0,
      sessions: 0,
      pctOfTotal: 0,
    };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Interactive SVG Map of Ethiopia */}
      <div className="lg:col-span-7 bg-[#0C1014] border border-[#C59B38]/25 rounded-xl p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#FAF5E8]">
              Ethiopia Visitor Distribution Map
            </h3>
            <p className="text-xs text-[#9BA3AC]">
              Hover or select any regional hub to inspect aggregate anonymous traffic.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#D4B059]">
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>City-level aggregate only</span>
          </div>
        </div>

        <div className="relative bg-[#07090B] border border-white/10 rounded-lg p-3 overflow-hidden">
          <svg
            viewBox="0 0 460 360"
            className="w-full h-[300px] sm:h-[340px]"
            role="img"
            aria-label="Interactive Ethiopia Visitor Map"
          >
            <defs>
              <radialGradient id="ethMapGlow" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#163326" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#07090B" stopOpacity="0.05" />
              </radialGradient>
              <radialGradient id="goldNode" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FCE7A2" />
                <stop offset="60%" stopColor="#C59B38" />
                <stop offset="100%" stopColor="#8B6513" />
              </radialGradient>
            </defs>

            {/* Subtle Lat/Lng Grid */}
            {[60, 120, 180, 240, 300].map((y) => (
              <line key={`h-${y}`} x1="16" y1={y} x2="444" y2={y} stroke="#FFFFFF" strokeOpacity="0.05" strokeDasharray="3 4" />
            ))}
            {[80, 160, 240, 320, 400].map((x) => (
              <line key={`v-${x}`} x1={x} y1="16" x2={x} y2="344" stroke="#FFFFFF" strokeOpacity="0.05" strokeDasharray="3 4" />
            ))}

            {/* Stylized Geographic Silhouette of Ethiopia */}
            <path
              d="M168 46 L236 42 L266 76 L296 112 L338 148 L398 188 L430 226 L392 252 L338 262 L276 286 L230 326 L174 334 L128 310 L92 276 L72 224 L94 176 L108 134 L138 90 Z"
              fill="url(#ethMapGlow)"
              stroke="#C59B38"
              strokeOpacity="0.48"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Rift Valley & Highland Trade Corridors */}
            <path
              d="M245 74 L204 206 L228 222 L312 192 M204 206 L196 266 L168 308 M204 206 L142 148 L148 108 M204 206 L132 246"
              stroke="#C59B38"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="4 4"
              fill="none"
            />

            {/* City Nodes */}
            {Object.entries(CITY_MAP_POSITIONS).map(([cityName, pos]) => {
              const stat = cities.find((c) => c.city === cityName);
              const visitors = stat?.visitors || 0;
              const ratio = visitors / maxVisitors;
              const haloRadius = visitors > 0 ? 10 + ratio * 16 : 7;
              const coreRadius = visitors > 0 ? 4.5 + ratio * 4 : 3.5;
              const isSelected = selectedCity === cityName;

              return (
                <g
                  key={cityName}
                  onMouseEnter={() => setSelectedCity(cityName)}
                  onClick={() => setSelectedCity(cityName)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={haloRadius}
                    fill={visitors > 0 ? '#C59B38' : '#6B7280'}
                    fillOpacity={isSelected ? 0.34 : visitors > 0 ? 0.16 : 0.08}
                    stroke={isSelected ? '#FCE7A2' : 'none'}
                    strokeWidth={isSelected ? 1.2 : 0}
                  />
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={coreRadius}
                    fill={visitors > 0 ? 'url(#goldNode)' : '#4B5563'}
                    stroke="#07090B"
                    strokeWidth="1.2"
                  />
                  <text
                    x={pos.x + (cityName === 'Adama' ? 10 : 8)}
                    y={pos.y + (cityName === 'Adama' ? 12 : -4)}
                    fill={isSelected ? '#FCE7A2' : '#D5DCE2'}
                    fontSize="10.5"
                    fontWeight={isSelected ? '700' : '500'}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {cityName}
                  </text>
                  {visitors > 0 && (
                    <text
                      x={pos.x + (cityName === 'Adama' ? 10 : 8)}
                      y={pos.y + (cityName === 'Adama' ? 23 : 8)}
                      fill="#C59B38"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {visitors}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected Hub Readout */}
        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#E2BC5B] shrink-0" />
            <span className="font-semibold text-[#FAF5E8]">{selectedStat.city}</span>
            <span className="text-[#8E96A0]">
              {CITY_MAP_POSITIONS[selectedStat.city]?.region || 'Ethiopia'}
            </span>
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums text-[#E5E7EB]">
            <span>{selectedStat.visitors.toLocaleString()} visitors</span>
            <span className="text-[#8E96A0]">·</span>
            <span>{selectedStat.sessions.toLocaleString()} sessions</span>
            <span className="text-[#8E96A0]">·</span>
            <span className="text-[#E2BC5B] font-semibold">{selectedStat.pctOfTotal}% share</span>
          </div>
        </div>
      </div>

      {/* City Breakdown & International Visitors */}
      <div className="lg:col-span-5 bg-[#0C1014] border border-[#C59B38]/25 rounded-xl p-5 flex flex-col justify-between space-y-4">
        <div>
          <h4 className="font-display text-sm font-bold text-[#FAF5E8] mb-3">
            Aggregate City Traffic Breakdown
          </h4>
          <div className="space-y-2.5">
            {cities.map((c) => {
              const barPct = maxVisitors > 0 ? Math.max(c.visitors > 0 ? 6 : 0, Math.round((c.visitors / maxVisitors) * 100)) : 0;
              return (
                <button
                  key={c.city}
                  type="button"
                  onClick={() => setSelectedCity(c.city)}
                  className={`w-full text-left p-2 rounded-lg border transition-colors ${
                    selectedCity === c.city
                      ? 'bg-[#161C22] border-[#C59B38]/60'
                      : 'bg-transparent border-white/5 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-[#F3EFE6]">{c.city}</span>
                    <span className="font-mono tabular-nums text-[#E2BC5B]">
                      {c.visitors.toLocaleString()} ({c.pctOfTotal}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8E6714] via-[#C59B38] to-[#FCE7A2]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-white/10">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FAF5E8]">
              <Globe className="w-4 h-4 text-[#C59B38]" />
              International Visitors
            </span>
            <span className="font-mono tabular-nums text-xs font-bold text-[#E2BC5B]">
              {internationalVisitors.toLocaleString()}
            </span>
          </div>
          {internationalRegions.length === 0 ? (
            <p className="text-xs text-[#8E96A0]">
              No international corridor traffic recorded in the selected date window.
            </p>
          ) : (
            <div className="space-y-1">
              {internationalRegions.map((reg) => (
                <div key={reg.country} className="flex items-center justify-between text-xs text-[#CBD2D9]">
                  <span>{reg.country}</span>
                  <span className="font-mono tabular-nums text-[#E2BC5B]">{reg.visitors}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
