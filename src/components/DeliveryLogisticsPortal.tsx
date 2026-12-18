import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  Shield,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { formatMoney } from '../lib/i18n';
import type { CurrencyCode, MarketplaceUser } from '../types/marketplace';
import { DeliveryMapWidget } from './DeliveryMapWidget';

interface DeliveryLogisticsPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

interface DeliveryShipment {
  id: number;
  order_id: number;
  seller_order_id: number | null;
  buyer_name: string;
  buyer_phone: string;
  delivery_address: string;
  delivery_city: string;
  pickup_address: string;
  driver_id: number | null;
  driver_name: string;
  driver_phone: string;
  status: 'unassigned' | 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'failed';
  delivery_fee_etb: number;
  distance_km: number;
  estimated_delivery_time: string;
  proof_of_delivery_url: string;
  proof_notes: string;
  delivered_at: string | null;
  created_at: string;
}

interface DeliveryPartnerProfile {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  vehicle_type: string;
  license_plate: string;
  city: string;
  status: string;
  rating: number;
  total_deliveries: number;
}

export function DeliveryLogisticsPortal({
  user,
  authToken,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: DeliveryLogisticsPortalProps) {
  const [partnerProfile, setPartnerProfile] = useState<DeliveryPartnerProfile | null>(null);
  const [shipments, setShipments] = useState<DeliveryShipment[]>([]);
  const [loading, setLoading] = useState(true);

  // Partner Registration Form state
  const [regFullName, setRegFullName] = useState(user?.name || '');
  const [regPhone, setRegPhone] = useState(user?.phone || '');
  const [regVehicle, setRegVehicle] = useState('Motorbike');
  const [regLicense, setRegLicense] = useState('');
  const [regCity, setRegCity] = useState(user?.city || 'Addis Ababa');
  const [registering, setRegistering] = useState(false);

  // Selected shipment for tracking / proof of delivery modal
  const [activeShipment, setActiveShipment] = useState<DeliveryShipment | null>(null);
  const [proofNotes, setProofNotes] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchData = useCallback(async () => {
    if (!authToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/delivery/portal', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const d = await res.json();
        setPartnerProfile(d.partnerProfile || null);
        setShipments(d.shipments || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function handleRegisterPartner(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    setRegistering(true);
    try {
      const res = await fetch('/api/delivery/partners/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          full_name: regFullName.trim(),
          phone: regPhone.trim(),
          vehicle_type: regVehicle,
          license_plate: regLicense.trim(),
          city: regCity.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Partner registration failed.');
      setPartnerProfile(data.partnerProfile);
      onNotify('Successfully registered as a FINDIT Delivery Partner!');
      fetchData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  }

  async function handleUpdateStatus(shipmentId: number, nextStatus: string) {
    if (!authToken) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/delivery/shipments/${shipmentId}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          status: nextStatus,
          proof_notes: proofNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed.');
      onNotify(`Shipment status updated to: ${nextStatus.replace('_', ' ')}`);
      setActiveShipment(null);
      setProofNotes('');
      fetchData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#121A15] text-white rounded-3xl p-6 sm:p-8 border border-[#24322A] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D8FF3E]">
            <Truck className="w-4 h-4" />
            <span>FINDIT ETHIO · Logistics &amp; Last-Mile Fleet</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            DELIVERY &amp; FULFILLMENT MANAGEMENT
          </h1>
          <p className="text-sm text-[#C4CFC8] leading-relaxed">
            Real-time shipment tracking, intelligent delivery fee calculation across Ethiopia, driver fleet assignment, and secure proof of delivery.
          </p>
        </div>

        {!authToken ? (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-3 bg-[#D8FF3E] text-[#121A15] rounded-xl text-xs font-bold hover:brightness-95 shrink-0"
          >
            Sign In to Join Fleet
          </button>
        ) : !partnerProfile && user?.role !== 'admin' ? (
          <span className="px-4 py-2 bg-white/10 text-[#D8FF3E] rounded-xl text-xs font-semibold">
            Register below to accept deliveries
          </span>
        ) : (
          <div className="bg-[#1E2A23] border border-[#2F4237] px-4 py-3 rounded-2xl text-xs space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#D8FF3E]" />
              <span>{user?.role === 'admin' ? 'Logistics Administrator' : partnerProfile?.full_name}</span>
            </p>
            <p className="text-[#A3B1A8]">
              {user?.role === 'admin' ? 'Full Fleet Oversight' : `${partnerProfile?.vehicle_type} · ${partnerProfile?.city}`}
            </p>
          </div>
        )}
      </div>

      {!authToken ? (
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-8 text-center space-y-4">
          <Truck className="w-12 h-12 text-[#121A15] dark:text-[#D8FF3E] mx-auto opacity-80" />
          <h2 className="font-display text-lg font-bold text-[#121A15] dark:text-white">
            Sign in to access Delivery Partner Registration &amp; Shipment Tracking
          </h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] max-w-md mx-auto">
            Delivery partners earn ETB on every completed delivery across Addis Ababa and regional corridors.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-6 py-3 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-xl text-xs font-semibold"
          >
            Sign In Now
          </button>
        </div>
      ) : !partnerProfile && user?.role === 'buyer' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Become a Delivery Partner Form */}
          <div className="lg:col-span-5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
                Become a FINDIT Delivery Partner
              </h2>
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
                Register your vehicle (Motorbike, Bajaj, or Van) to accept delivery dispatches and earn reliable fees.
              </p>
            </div>

            <form onSubmit={handleRegisterPartner} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">Phone Number (Telegram / SMS)</label>
                <input
                  type="text"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="0911223344"
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">Vehicle Type</label>
                  <select
                    value={regVehicle}
                    onChange={(e) => setRegVehicle(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                  >
                    <option value="Motorbike">Motorbike</option>
                    <option value="Bajaj / Tuk-Tuk">Bajaj / Tuk-Tuk</option>
                    <option value="Delivery Van">Delivery Van</option>
                    <option value="Intercity Bus Cargo">Intercity Bus Cargo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">License Plate</label>
                  <input
                    type="text"
                    required
                    value={regLicense}
                    onChange={(e) => setRegLicense(e.target.value)}
                    placeholder="Code 2 - 12345"
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">Operating City</label>
                <select
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                >
                  <option value="Addis Ababa">Addis Ababa</option>
                  <option value="Hawassa">Hawassa</option>
                  <option value="Bahir Dar">Bahir Dar</option>
                  <option value="Dire Dawa">Dire Dawa</option>
                  <option value="Adama">Adama</option>
                  <option value="Arba Minch">Arba Minch</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={registering}
                className="w-full py-3 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                {registering ? 'Registering Fleet Partner...' : 'Complete Partner Registration'}
              </button>
            </form>
          </div>

          {/* Active Shipments & Buyer View */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
                Recent Shipments &amp; Active Deliveries
              </h2>
              {shipments.length === 0 ? (
                <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] py-8 text-center">
                  No active shipment dispatches found yet. Place an order with delivery selected to see real-time routing.
                </p>
              ) : (
                <div className="space-y-3">
                  {shipments.map((s) => (
                    <div
                      key={s.id}
                      className="p-4 rounded-xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#121A15] dark:text-white">
                            Order #{s.order_id} · {s.delivery_city}
                          </p>
                          <p className="text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                            Recipient: {s.buyer_name} ({s.buyer_phone})
                          </p>
                        </div>
                        <span className="font-mono text-xs font-bold text-[#1FA855] px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950">
                          {formatMoney(s.delivery_fee_etb, currency, rates)}
                        </span>
                      </div>

                      <DeliveryMapWidget
                        pickupAddress={s.pickup_address}
                        deliveryAddress={s.delivery_address}
                        deliveryCity={s.delivery_city}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Driver / Admin Fleet Management Dashboard */
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5">
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Assigned Dispatches</p>
              <p className="text-2xl font-display font-bold text-[#121A15] dark:text-white mt-1">
                {shipments.length}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5">
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Completed Deliveries</p>
              <p className="text-2xl font-display font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {partnerProfile?.total_deliveries ?? shipments.filter((s) => s.status === 'delivered').length}
              </p>
            </div>
            <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-5">
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8]">Driver Rating</p>
              <p className="text-2xl font-display font-bold text-[#121A15] dark:text-white mt-1">
                ★ {partnerProfile?.rating ?? 5.0} / 5.0
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
              Logistics Fleet Dispatches
            </h2>

            {shipments.length === 0 ? (
              <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] py-8 text-center">
                No active dispatches assigned to your fleet profile.
              </p>
            ) : (
              <div className="space-y-4">
                {shipments.map((s) => (
                  <div
                    key={s.id}
                    className="p-5 rounded-2xl bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#121A15] dark:text-white">
                            Dispatch #{s.id} (Order #{s.order_id})
                          </span>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded font-semibold ${
                              s.status === 'delivered'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                            }`}
                          >
                            {s.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
                          Recipient: <strong>{s.buyer_name}</strong> ({s.buyer_phone}) · {s.delivery_address}, {s.delivery_city}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#121A15] dark:text-white">
                          {formatMoney(s.delivery_fee_etb, currency, rates)}
                        </span>
                      </div>
                    </div>

                    <DeliveryMapWidget
                      pickupAddress={s.pickup_address}
                      deliveryAddress={s.delivery_address}
                      deliveryCity={s.delivery_city}
                    />

                    {/* Status Update & Proof of Delivery Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E4E6DF] dark:border-[#24322A]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-[#5C665F] dark:text-[#A3B1A8]">Update Status:</span>
                        {(['assigned', 'picked_up', 'in_transit', 'delivered'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={updatingStatus}
                            onClick={() => handleUpdateStatus(s.id, st)}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                              s.status === st
                                ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]'
                                : 'bg-white dark:bg-[#1A2620] border border-[#DCE0D5] dark:border-[#24322A] text-[#121A15] dark:text-white hover:border-[#121A15]'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>

                      <a
                        href={`tel:${s.buyer_phone}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1FA855] text-white text-xs font-semibold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call Buyer</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
