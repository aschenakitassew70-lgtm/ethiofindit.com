import { Globe, Pause, Plane, Play, RotateCcw, Ship, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types/marketplace';

export interface GlobalTradeLane {
  id: string;
  city: string;
  cityAm: string;
  country: string;
  code: string;
  lon: number;
  lat: number;
  mode: 'air' | 'sea';
  transitEta: string;
  topDemand: string;
  freightPerKgUsd: string;
  demandGrowth: string;
}

export const GLOBAL_TRADE_LANES: GlobalTradeLane[] = [
  {
    id: 'dubai',
    city: 'Dubai',
    cityAm: 'ዱባይ',
    country: 'UAE',
    code: 'DXB / JEA',
    lon: 55.27,
    lat: 25.2,
    mode: 'air',
    transitEta: '48h Air · 6d Sea',
    topDemand: 'Arba Minch White Honey & Grade 1 Coffee',
    freightPerKgUsd: '$2.40 / kg',
    demandGrowth: '+24% Q1 Volume',
  },
  {
    id: 'frankfurt',
    city: 'Frankfurt',
    cityAm: 'ፍራንክፈርት',
    country: 'Germany',
    code: 'FRA / HAM',
    lon: 8.68,
    lat: 50.11,
    mode: 'sea',
    transitEta: '72h Air · 14d Sea',
    topDemand: 'Yirgacheffe Lot #ET-804 & Organic Honey',
    freightPerKgUsd: '$3.10 / kg',
    demandGrowth: '+18% EU Spot',
  },
  {
    id: 'london',
    city: 'London',
    cityAm: 'ለንደን',
    country: 'UK',
    code: 'LHR / FXE',
    lon: -0.12,
    lat: 51.5,
    mode: 'air',
    transitEta: '72h Air · 16d Sea',
    topDemand: 'Single-Origin Arabica & Rift Valley Reserve',
    freightPerKgUsd: '$3.25 / kg',
    demandGrowth: '+15% Specialty',
  },
  {
    id: 'newyork',
    city: 'New York',
    cityAm: 'ኒው ዮርክ',
    country: 'USA',
    code: 'JFK / EWR',
    lon: -74.0,
    lat: 40.71,
    mode: 'sea',
    transitEta: '4d Air · 18d Sea',
    topDemand: 'Estate Wine Lot #RV-109 & Washed Coffee',
    freightPerKgUsd: '$3.85 / kg',
    demandGrowth: '+21% US Import',
  },
  {
    id: 'shanghai',
    city: 'Shanghai',
    cityAm: 'ሻንጋይ',
    country: 'China',
    code: 'PVG / SHA',
    lon: 121.47,
    lat: 31.23,
    mode: 'sea',
    transitEta: '4d Air · 19d Sea',
    topDemand: 'Specialty Green Beans & Sesame/Spices',
    freightPerKgUsd: '$2.70 / kg',
    demandGrowth: '+29% Asia Lane',
  },
  {
    id: 'tokyo',
    city: 'Tokyo',
    cityAm: 'ቶኪዮ',
    country: 'Japan',
    code: 'NRT / TYO',
    lon: 139.69,
    lat: 35.68,
    mode: 'air',
    transitEta: '4d Air · 21d Sea',
    topDemand: 'Heirloom Yirgacheffe & Raw White Honey',
    freightPerKgUsd: '$3.60 / kg',
    demandGrowth: '+16% Roaster',
  },
];

// Ethiopia hub origin coordinates (Addis / Djibouti export corridor centroid)
const ETHIOPIA_ORIGIN = { lon: 39.2, lat: 8.6 };

// Compact accurate [lon, lat] landmass polygons for Crisp 3D Orthographic World Globe
const WORLD_LANDMASSES: Array<{ name: string; isEthiopia?: boolean; coords: Array<[number, number]> }> = [
  {
    name: 'Africa',
    coords: [
      [-17, 15], [-16, 21], [-13, 28], [-6, 36], [3, 37], [10, 37], [11, 33],
      [20, 32], [32, 31], [34, 28], [38, 21], [41, 15], [43.5, 12], [51, 12],
      [49, 5], [41, -2], [40, -11], [35, -19], [33, -26], [28, -33], [18.5, -34.5],
      [15, -26], [12, -16], [12, -6], [9, 4], [2, 6], [-8, 5], [-14, 10],
    ],
  },
  {
    name: 'Madagascar',
    coords: [[49, -12], [50, -16], [47, -25], [44, -24], [44, -17]],
  },
  {
    name: 'Europe',
    coords: [
      [-9, 37], [-9, 43], [-2, 44], [-5, 48], [2, 51], [8, 54], [6, 59],
      [10, 64], [18, 69], [28, 71], [32, 69], [28, 60], [22, 59], [20, 55],
      [14, 54], [24, 50], [30, 46], [28, 41], [23, 37], [19, 40], [16, 38],
      [12, 42], [9, 44], [3, 43], [-5, 36],
    ],
  },
  {
    name: 'UK',
    coords: [[-6, 50], [-5, 55], [-2, 58], [1.5, 53], [1, 51]],
  },
  {
    name: 'Asia & Middle East',
    coords: [
      [27, 41], [36, 37], [35, 31], [39, 21], [43, 13], [54, 17], [59, 22],
      [56, 26], [51, 26], [49, 30], [56, 27], [62, 25], [68, 23], [73, 19],
      [77, 8], [80, 13], [88, 22], [93, 20], [98, 15], [103, 2], [105, 10],
      [109, 14], [108, 21], [114, 22], [121, 25], [122, 31], [120, 38],
      [126, 39], [129, 35], [131, 43], [141, 53], [140, 60], [162, 60],
      [178, 66], [170, 70], [135, 72], [105, 76], [72, 73], [60, 70],
      [42, 67], [30, 60], [36, 46], [41, 42], [36, 37],
    ],
  },
  {
    name: 'Japan',
    coords: [[130, 31], [135, 34], [140, 36], [145, 44], [141, 45], [136, 37], [131, 34]],
  },
  {
    name: 'Indonesia',
    coords: [[96, 5], [105, -6], [114, -8], [118, -3], [109, 1], [103, 1]],
  },
  {
    name: 'Australia',
    coords: [
      [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [149, -20],
      [153, -28], [150, -37], [140, -38], [131, -32], [122, -34], [115, -34], [113, -26],
    ],
  },
  {
    name: 'North America',
    coords: [
      [-168, 65], [-162, 55], [-145, 60], [-130, 54], [-124, 48], [-124, 40],
      [-117, 32], [-105, 20], [-96, 16], [-84, 9], [-78, 9], [-83, 15],
      [-88, 21], [-97, 26], [-90, 29], [-82, 25], [-80, 32], [-75, 36],
      [-70, 42], [-60, 46], [-53, 47], [-60, 55], [-66, 62], [-80, 70],
      [-95, 74], [-125, 72], [-156, 71],
    ],
  },
  {
    name: 'Greenland',
    coords: [[-44, 60], [-52, 68], [-62, 77], [-32, 83], [-18, 76], [-24, 68]],
  },
  {
    name: 'South America',
    coords: [
      [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
      [-41, -22], [-53, -33], [-64, -42], [-68, -55], [-74, -52], [-73, -40],
      [-71, -30], [-71, -18], [-81, -5], [-79, 2],
    ],
  },
  {
    name: 'Ethiopia',
    isEthiopia: true,
    coords: [
      [34, 14], [38, 15], [40, 14], [43, 12], [48, 8], [44, 5], [39, 3.5], [36, 4.5], [34, 8], [33, 11],
    ],
  },
];

const DEG2RAD = Math.PI / 180;

function projectPoint(
  lon: number,
  lat: number,
  rotLon: number,
  rotLat: number,
  cx: number,
  cy: number,
  radius: number,
  elevScale = 1
): { x: number; y: number; z: number; visible: boolean } {
  const lambda = (lon - rotLon) * DEG2RAD;
  const phi = lat * DEG2RAD;
  const phi0 = rotLat * DEG2RAD;

  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);
  const cosPhi0 = Math.cos(phi0);
  const sinPhi0 = Math.sin(phi0);
  const cosLambda = Math.cos(lambda);
  const sinLambda = Math.sin(lambda);

  const z = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosLambda;
  const x3d = cosPhi * sinLambda;
  const y3d = cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosLambda;

  return {
    x: cx + radius * elevScale * x3d,
    y: cy - radius * elevScale * y3d,
    z,
    visible: z >= -0.08,
  };
}

function slerpLonLat(
  lon1: number,
  lat1: number,
  lon2: number,
  lat2: number,
  t: number
): [number, number] {
  const p1 = lat1 * DEG2RAD;
  const l1 = lon1 * DEG2RAD;
  const p2 = lat2 * DEG2RAD;
  const l2 = lon2 * DEG2RAD;

  const x1 = Math.cos(p1) * Math.cos(l1);
  const y1 = Math.cos(p1) * Math.sin(l1);
  const z1 = Math.sin(p1);

  const x2 = Math.cos(p2) * Math.cos(l2);
  const y2 = Math.cos(p2) * Math.sin(l2);
  const z2 = Math.sin(p2);

  const dot = Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  if (omega < 0.0001) return [lon1, lat1];

  const sinOmega = Math.sin(omega);
  const a = Math.sin((1 - t) * omega) / sinOmega;
  const b = Math.sin(t * omega) / sinOmega;

  const x = a * x1 + b * x2;
  const y = a * y1 + b * y2;
  const z = a * z1 + b * z2;

  const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) / DEG2RAD;
  const lon = Math.atan2(y, x) / DEG2RAD;
  return [lon, lat];
}

interface WorldTradeGlobeProps {
  language: LanguageCode;
  onOpenAiAssistant: (query?: string) => void;
}

export function WorldTradeGlobe({ language, onOpenAiAssistant }: WorldTradeGlobeProps) {
  const isAm = language === 'am';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedLane, setSelectedLane] = useState<GlobalTradeLane>(GLOBAL_TRADE_LANES[0]);
  const [autoSpin, setAutoSpin] = useState(true);

  const rotationRef = useRef<{ lon: number; lat: number }>({ lon: 36, lat: 18 });
  const targetRotRef = useRef<{ lon: number; lat: number } | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const selectedIdRef = useRef<string>(selectedLane.id);
  const autoSpinRef = useRef<boolean>(autoSpin);

  selectedIdRef.current = selectedLane.id;
  autoSpinRef.current = autoSpin;

  function focusLane(lane: GlobalTradeLane) {
    setSelectedLane(lane);
    // Aim camera halfway between Ethiopia and the destination city
    let midLon = (ETHIOPIA_ORIGIN.lon + lane.lon) / 2;
    if (Math.abs(ETHIOPIA_ORIGIN.lon - lane.lon) > 180) {
      midLon += 180;
    }
    const midLat = Math.max(-20, Math.min(42, (ETHIOPIA_ORIGIN.lat + lane.lat) / 2));
    targetRotRef.current = { lon: midLon, lat: midLat };
  }

  function resetToEthiopia() {
    setAutoSpin(true);
    targetRotRef.current = { lon: 36, lat: 18 };
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = 360;
    let height = 310;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(280, Math.floor(rect.width));
      height = Math.max(260, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();
    const resizeObs = new ResizeObserver(updateSize);
    resizeObs.observe(container);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let startTime = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - startTime) / 1000;

      // Smooth focus easing or gentle spin
      if (targetRotRef.current && !dragRef.current.active) {
        const dx = targetRotRef.current.lon - rotationRef.current.lon;
        const dy = targetRotRef.current.lat - rotationRef.current.lat;
        rotationRef.current.lon += dx * 0.08;
        rotationRef.current.lat += dy * 0.08;
        if (Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25) {
          targetRotRef.current = null;
        }
      } else if (autoSpinRef.current && !dragRef.current.active && !prefersReduced) {
        rotationRef.current.lon += 0.14;
      }

      const rotLon = rotationRef.current.lon;
      const rotLat = rotationRef.current.lat;
      const cx = width / 2;
      const cy = height / 2;
      const radius = Math.min(width, height) * 0.43;

      ctx.clearRect(0, 0, width, height);

      // Ambient deep-emerald starlight / space aura
      const aura = ctx.createRadialGradient(cx, cy, radius * 0.6, cx, cy, radius * 1.45);
      aura.addColorStop(0, 'rgba(34, 108, 76, 0.28)');
      aura.addColorStop(0.65, 'rgba(15, 41, 30, 0.15)');
      aura.addColorStop(1, 'rgba(7, 21, 15, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Ocean sphere base
      const sphereGrad = ctx.createRadialGradient(
        cx - radius * 0.28,
        cy - radius * 0.28,
        radius * 0.1,
        cx,
        cy,
        radius
      );
      sphereGrad.addColorStop(0, '#164532');
      sphereGrad.addColorStop(0.55, '#0B241A');
      sphereGrad.addColorStop(1, '#06130D');

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = sphereGrad;
      ctx.fill();

      // Atmospheric gold-emerald rim
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(226, 188, 91, 0.42)';
      ctx.stroke();

      // Clip inside globe
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Latitude / Longitude Graticule Lines
      ctx.strokeStyle = 'rgba(124, 184, 154, 0.13)';
      ctx.lineWidth = 0.7;

      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = projectPoint(lon, lat, rotLon, rotLat, cx, cy, radius);
          if (p.z >= 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      for (let lon = -150; lon <= 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -84; lat <= 84; lat += 6) {
          const p = projectPoint(lon, lat, rotLon, rotLat, cx, cy, radius);
          if (p.z >= 0) {
            if (!started) {
              ctx.moveTo(p.x, p.y);
              started = true;
            } else {
              ctx.lineTo(p.x, p.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      }

      // Draw World Continents
      for (const poly of WORLD_LANDMASSES) {
        const projected = poly.coords.map(([lon, lat]) =>
          projectPoint(lon, lat, rotLon, rotLat, cx, cy, radius)
        );
        const visibleCount = projected.filter((p) => p.z > -0.15).length;
        if (visibleCount < 2) continue;

        ctx.beginPath();
        projected.forEach((p, idx) => {
          // Clamp slightly back-facing vertices smoothly to the limb
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.hypot(dx, dy);
          let px = p.x;
          let py = p.y;
          if (p.z < 0 && dist > 0.001) {
            px = cx + (dx / dist) * radius;
            py = cy + (dy / dist) * radius;
          }
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();

        if (poly.isEthiopia) {
          ctx.fillStyle = 'rgba(226, 188, 91, 0.85)';
          ctx.fill();
          ctx.strokeStyle = '#FFE89E';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(29, 82, 59, 0.88)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(134, 198, 167, 0.36)';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }

      // Draw Great-Circle 3D Interconnection Arcs from Ethiopia to Global Trade Hubs
      GLOBAL_TRADE_LANES.forEach((lane, idx) => {
        const isSelected = lane.id === selectedIdRef.current;
        const steps = 32;
        const arcPoints: Array<{ x: number; y: number; z: number }> = [];

        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const [lon, lat] = slerpLonLat(
            ETHIOPIA_ORIGIN.lon,
            ETHIOPIA_ORIGIN.lat,
            lane.lon,
            lane.lat,
            t
          );
          const lift = 1 + Math.sin(t * Math.PI) * (isSelected ? 0.16 : 0.11);
          const p = projectPoint(lon, lat, rotLon, rotLat, cx, cy, radius, lift);
          arcPoints.push(p);
        }

        // Render visible segments of arc
        for (let s = 0; s < arcPoints.length - 1; s++) {
          const p1 = arcPoints[s];
          const p2 = arcPoints[s + 1];
          if (p1.z < -0.05 && p2.z < -0.05) continue;

          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = isSelected
            ? 'rgba(255, 225, 138, 0.95)'
            : 'rgba(197, 155, 56, 0.45)';
          ctx.lineWidth = isSelected ? 2.4 : 1.15;
          ctx.stroke();
        }

        // Animated Cargo Packet moving along the arc
        if (!prefersReduced) {
          const packetT = (elapsed * 0.34 + idx * 0.17) % 1;
          const [pLon, pLat] = slerpLonLat(
            ETHIOPIA_ORIGIN.lon,
            ETHIOPIA_ORIGIN.lat,
            lane.lon,
            lane.lat,
            packetT
          );
          const lift = 1 + Math.sin(packetT * Math.PI) * (isSelected ? 0.16 : 0.11);
          const packetPos = projectPoint(pLon, pLat, rotLon, rotLat, cx, cy, radius, lift);
          if (packetPos.z >= 0) {
            ctx.beginPath();
            ctx.arc(packetPos.x, packetPos.y, isSelected ? 4 : 2.6, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#FFFFFF' : '#FFE18A';
            ctx.fill();

            if (isSelected) {
              ctx.beginPath();
              ctx.arc(packetPos.x, packetPos.y, 7.5, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(255, 225, 138, 0.32)';
              ctx.fill();
            }
          }
        }
      });

      // Draw Destination Beacons + Labels
      GLOBAL_TRADE_LANES.forEach((lane) => {
        const p = projectPoint(lane.lon, lane.lat, rotLon, rotLat, cx, cy, radius);
        if (p.z < 0.05) return;

        const isSelected = lane.id === selectedIdRef.current;

        if (isSelected) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 9 + Math.sin(elapsed * 4) * 2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 225, 138, 0.25)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, isSelected ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? '#FFE18A' : '#FAF8F3';
        ctx.fill();
        ctx.strokeStyle = '#091C14';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.font = isSelected
          ? '700 11px "Plus Jakarta Sans", sans-serif'
          : '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#06130D';
        ctx.fillText(lane.city, p.x + 8, p.y + 4);
        ctx.fillStyle = isSelected ? '#FFE18A' : '#E2EAE5';
        ctx.fillText(lane.city, p.x + 7, p.y + 3);
      });

      // Draw Ethiopia Origin Beacon
      const ethPos = projectPoint(
        ETHIOPIA_ORIGIN.lon,
        ETHIOPIA_ORIGIN.lat,
        rotLon,
        rotLat,
        cx,
        cy,
        radius
      );
      if (ethPos.z >= -0.02) {
        const pulseR = 11 + Math.sin(elapsed * 3.2) * 3;
        ctx.beginPath();
        ctx.arc(ethPos.x, ethPos.y, pulseR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 225, 138, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ethPos.x, ethPos.y, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFE18A';
        ctx.fill();
        ctx.strokeStyle = '#06130D';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#06130D';
        ctx.fillText('ETHIOPIA', ethPos.x + 9, ethPos.y + 4);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('ETHIOPIA', ethPos.x + 8, ethPos.y + 3);
      }

      ctx.restore();
      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
    };
  }, []);

  return (
    <div className="bg-[#081912] border border-[#1E4433] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-inner">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#FAF8F3] inline-flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#E2BC5B]" />
          <span>
            {isAm
              ? 'ዓለም አቀፍ የኢትዮጵያ ንግድ ትስስር ካርታ (3D)'
              : 'Global World Trade Map · Ethiopia Interconnected'}
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoSpin((s) => !s)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F291E] hover:bg-[#193F2E] border border-[#24533E] text-[11px] font-medium text-[#E2BC5B] transition-colors"
            title={autoSpin ? 'Pause globe rotation' : 'Spin globe'}
          >
            {autoSpin ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{autoSpin ? 'Pause' : 'Spin'}</span>
          </button>
          <button
            type="button"
            onClick={resetToEthiopia}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F291E] hover:bg-[#193F2E] border border-[#24533E] text-[11px] font-medium text-[#D1DDD6] transition-colors"
            title="Center on Ethiopia"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Ethiopia</span>
          </button>
        </div>
      </div>

      {/* Interactive Draggable 3D Canvas Globe */}
      <div
        ref={containerRef}
        className="relative w-full h-[270px] sm:h-[295px] rounded-xl bg-radial from-[#0D271C] via-[#07160F] to-[#040D09] border border-[#1A3B2C] overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none"
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          targetRotRef.current = null;
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          rotationRef.current.lon -= dx * 0.45;
          rotationRef.current.lat = Math.max(
            -55,
            Math.min(60, rotationRef.current.lat + dy * 0.35)
          );
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />

        {/* Subtle HUD Overlay Corners */}
        <div className="absolute top-2.5 left-3 pointer-events-none flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-[#E2BC5B]/90">
          <span className="w-2 h-2 rounded-full bg-[#FFE18A] animate-pulse" />
          <span>6 Active Export Corridors · Drag to Rotate</span>
        </div>

        <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="px-2.5 py-1 rounded-lg bg-[#06130D]/85 border border-[#23523D] backdrop-blur-xs text-[11px] text-[#FAF8F3] inline-flex items-center gap-1.5">
            {selectedLane.mode === 'air' ? (
              <Plane className="w-3.5 h-3.5 text-[#E2BC5B]" />
            ) : (
              <Ship className="w-3.5 h-3.5 text-[#E2BC5B]" />
            )}
            <span className="font-semibold">
              Addis / Djibouti → {selectedLane.city} ({selectedLane.code})
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#06130D]/85 border border-[#C59B38]/40 text-[11px] font-mono text-[#E2BC5B] tabular-nums">
            {selectedLane.transitEta}
          </span>
        </div>
      </div>

      {/* Global Destination Pills */}
      <div className="flex flex-wrap gap-1.5">
        {GLOBAL_TRADE_LANES.map((lane) => {
          const active = lane.id === selectedLane.id;
          return (
            <button
              key={lane.id}
              type="button"
              onClick={() => focusLane(lane)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                active
                  ? 'bg-[#C59B38] text-[#0C120F] border-[#C59B38] font-semibold'
                  : 'bg-[#0C1F17] text-[#D1DDD6] border-[#1E4433] hover:border-[#C59B38]/60 hover:text-white'
              }`}
            >
              <span>{isAm ? lane.cityAm : lane.city}</span>
              <span className={`text-[10px] font-mono ${active ? 'text-[#0C120F]/80' : 'text-[#E2BC5B]'}`}>
                {lane.demandGrowth.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Global Lane Telemetry Card */}
      <div className="p-3.5 rounded-xl bg-[#0D251B] border border-[#1E4433] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono text-[#E2BC5B]">
            <span>{selectedLane.demandGrowth}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedLane.freightPerKgUsd}</span>
          </div>
          <p className="text-xs font-semibold text-[#FAF8F3] truncate">
            {selectedLane.topDemand}
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onOpenAiAssistant(
              `Calculate landed cost in USD to ${selectedLane.city}`
            )
          }
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#C59B38] hover:bg-[#D4AA46] text-[#0C120F] rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isAm ? 'የጭነት ዋጋ አስላ' : `Quote to ${selectedLane.city}`}</span>
        </button>
      </div>
    </div>
  );
}
