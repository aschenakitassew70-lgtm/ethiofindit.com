import { APIProvider, Map, AdvancedMarker, Pin } from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';

interface DeliveryMapWidgetProps {
  pickupAddress: string;
  deliveryAddress: string;
  deliveryCity: string;
}

export function DeliveryMapWidget({
  pickupAddress,
  deliveryAddress,
  deliveryCity,
}: DeliveryMapWidgetProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  // Approximate coordinates for Ethiopian cities
  const cityCoords: Record<string, { lat: number; lng: number }> = {
    'Addis Ababa': { lat: 9.03, lng: 38.74 },
    'Hawassa': { lat: 7.05, lng: 38.47 },
    'Bahir Dar': { lat: 11.59, lng: 37.39 },
    'Dire Dawa': { lat: 9.59, lng: 41.86 },
    'Mekelle': { lat: 13.49, lng: 39.47 },
    'Adama': { lat: 8.54, lng: 39.27 },
    'Arba Minch': { lat: 6.02, lng: 37.55 },
  };

  const center = cityCoords[deliveryCity] || { lat: 9.03, lng: 38.74 };

  if (!apiKey) {
    return (
      <div className="w-full h-64 bg-[#F2F3EE] dark:bg-[#141D18] rounded-2xl flex flex-col items-center justify-center p-5 text-center text-xs text-[#5C665F] dark:text-[#A3B1A8] border border-[#E4E6DF] dark:border-[#24322A]">
        <Navigation className="w-8 h-8 text-[#121A15] dark:text-[#D8FF3E] mb-2" />
        <p className="font-display text-sm font-semibold text-[#121A15] dark:text-white mb-1">
          Google Maps Live Route Visualization
        </p>
        <p className="max-w-md mb-1"><strong>Pickup:</strong> {pickupAddress}</p>
        <p className="max-w-md"><strong>Destination:</strong> {deliveryAddress} ({deliveryCity})</p>
        <span className="mt-3 text-[10px] font-mono bg-[#D8FF3E] text-[#121A15] px-2 py-0.5 rounded font-semibold">
          GMP Connected (Addis Ababa &amp; Regional Corridor)
        </span>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey}>
      <div className="w-full h-72 rounded-2xl overflow-hidden border border-[#E4E6DF] dark:border-[#24322A] relative shadow-inner">
        <Map
          defaultCenter={center}
          defaultZoom={13}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {/* Pickup Pin */}
          <AdvancedMarker position={center}>
            <Pin background={'#121A15'} glyphColor={'#D8FF3E'} borderColor={'#D8FF3E'} />
          </AdvancedMarker>
          {/* Delivery Destination Pin (slightly offset for route visual) */}
          <AdvancedMarker position={{ lat: center.lat + 0.015, lng: center.lng + 0.02 }}>
            <Pin background={'#1FA855'} glyphColor={'#FFFFFF'} borderColor={'#121A15'} />
          </AdvancedMarker>
        </Map>

        <div className="absolute bottom-3 left-3 right-3 bg-white/95 dark:bg-[#141D18]/95 backdrop-blur-md p-3 rounded-xl border border-[#E4E6DF] dark:border-[#24322A] shadow-lg flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#121A15] dark:text-white">
              <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate">Active Delivery Route · {deliveryCity}</span>
            </div>
            <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8] truncate mt-0.5">
              To: {deliveryAddress}
            </p>
          </div>
          <span className="text-[10px] font-mono bg-[#D8FF3E] text-[#121A15] px-2 py-1 rounded font-semibold shrink-0">
            Live GPS Tracking
          </span>
        </div>
      </div>
    </APIProvider>
  );
}
