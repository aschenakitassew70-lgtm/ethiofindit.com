import { Calendar, CheckCircle2, MapPin, Phone, Plus, ShieldCheck, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatMoney } from '../../lib/i18n';
import type { GlobalServiceItem, ServiceBooking } from '../../types/globalPlatform';
import type { CurrencyCode, LanguageCode, MarketplaceUser } from '../../types/marketplace';

interface FinditServicesPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  language: LanguageCode;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

const SERVICE_CATS = [
  { id: 'all', label: 'All Services' },
  { id: 'home-repairs', label: 'Home Repairs' },
  { id: 'construction', label: 'Construction' },
  { id: 'architecture-interior', label: 'Architecture & Interior' },
  { id: 'transport-delivery', label: 'Transport & Delivery' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'travel-accommodation', label: 'Travel & Lodges' },
  { id: 'restaurants', label: 'Restaurants & Catering' },
  { id: 'events-weddings', label: 'Events & Weddings' },
  { id: 'consultations', label: 'Consultations' },
  { id: 'b2b-suppliers', label: 'B2B Suppliers' },
];

export function FinditServicesPortal({
  user,
  authToken,
  language,
  currency,
  rates,
  onOpenAuth,
  onNotify,
}: FinditServicesPortalProps) {
  const isAm = language === 'am';
  const [cat, setCat] = useState('all');
  const [city, setCity] = useState('All');
  const [services, setServices] = useState<GlobalServiceItem[]>([]);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [bookingTarget, setBookingTarget] = useState<GlobalServiceItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // Booking fields
  const [custName, setCustName] = useState(user?.name || '');
  const [custPhone, setCustPhone] = useState(user?.phone || '');
  const [bookCity, setBookCity] = useState('Addis Ababa');
  const [bookDate, setBookDate] = useState('');
  const [bookNotes, setBookNotes] = useState('');

  // Add service fields
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('home-repairs');
  const [newCity, setNewCity] = useState('Addis Ababa');
  const [newPrice, setNewPrice] = useState('1000');
  const [newPhone, setNewPhone] = useState('');
  const [newDesc, setNewDesc] = useState('');

  async function loadServices() {
    const params = new URLSearchParams();
    if (cat !== 'all') params.set('category', cat);
    if (city !== 'All') params.set('city', city);
    const res = await fetch(`/api/global/services?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setServices(d.services || []);
    }
  }

  async function loadMyBookings() {
    if (!authToken) return;
    const res = await fetch('/api/global/my-bookings', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (res.ok) {
      const d = await res.json();
      setBookings(d.bookings || []);
    }
  }

  useEffect(() => {
    loadServices();
  }, [cat, city]);

  useEffect(() => {
    loadMyBookings();
  }, [authToken]);

  async function handleBookService(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingTarget) return;
    const res = await fetch(`/api/global/services/${bookingTarget.id}/book`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        customer_name: custName,
        customer_phone: custPhone,
        city: bookCity,
        preferred_date: bookDate,
        notes: bookNotes,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not submit booking.');
      return;
    }
    onNotify(`Service request #${d.bookingId} logged for "${d.serviceTitle}".`);
    setBookingTarget(null);
    setBookNotes('');
    loadMyBookings();
  }

  async function handlePublishService(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const res = await fetch('/api/global/services', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: newTitle,
        category: newCat,
        city: newCity,
        price_from_etb: Number(newPrice) || 500,
        phone: newPhone,
        description: newDesc,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onNotify(d.error || 'Could not publish service.');
      return;
    }
    onNotify('Service listing published!');
    setShowAdd(false);
    setNewTitle('');
    setNewDesc('');
    loadServices();
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="bg-[#0F291E] dark:bg-[#0B1711] text-[#FAF8F3] rounded-3xl p-6 sm:p-8 border border-[#C59B38]/35 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-[#E2BC5B]">
            <Wrench className="w-4 h-4" />
            <span>DIVISION I · FINDIT SERVICES DIRECTORY &amp; BOOKINGS</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-bold">
            {isAm ? 'የባለሙያዎች፣ ግንባታ፣ ዲዛይን እና ሎጂስቲክስ አገልግሎቶች' : 'Verified Technicians, Architecture, Construction & Local Services'}
          </h1>
          <p className="text-xs sm:text-sm text-[#D1DDD6]">
            Book trusted Ethiopian providers across Addis Ababa, Arba Minch, Hawassa, and Bahir Dar with transparent starting ETB rates.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C59B38] text-[#0C120F] text-xs font-bold self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{showAdd ? 'Close Form' : 'List Your Service'}</span>
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handlePublishService}
          className="bg-white dark:bg-[#131B17] border border-[#C59B38]/50 rounded-2xl p-6 space-y-3"
        >
          <h2 className="font-display text-lg font-bold">Register a Service Provider Listing</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Service Title"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            >
              {SERVICE_CATS.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              value={newCity}
              onChange={(e) => setNewCity(e.target.value)}
              placeholder="City (e.g. Addis Ababa)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="number"
              min={0}
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              placeholder="Starting Price (ETB)"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="Service Contact Phone"
              className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
          </div>
          <textarea
            required
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Describe deliverables, response SLA, and coverage..."
            className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
          >
            Publish Service
          </button>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {SERVICE_CATS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 ${
                cat === c.id
                  ? 'bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F]'
                  : 'bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#131B17] border border-[#DDD5C4] dark:border-[#24342C] self-start"
        >
          <option value="All">All Ethiopian Cities</option>
          <option value="Addis Ababa">Addis Ababa</option>
          <option value="Arba Minch">Arba Minch</option>
          <option value="Hawassa">Hawassa</option>
          <option value="Bahir Dar">Bahir Dar</option>
        </select>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {services.map((srv) => (
          <div
            key={srv.id}
            className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#C59B38] transition-colors"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="uppercase font-bold text-[#9E7823] dark:text-[#E2BC5B]">
                  {srv.category.replace('-', ' ')}
                </span>
                {srv.verified === 1 && (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </div>
              <h3 className="font-display text-base font-bold text-[#0F291E] dark:text-[#FAF8F3]">
                {isAm && srv.title_am ? srv.title_am : srv.title}
              </h3>
              <p className="text-xs font-semibold text-[#5A635D]">
                {srv.provider_name} · {srv.response_sla}
              </p>
              <p className="text-xs text-[#4D5550] dark:text-[#A9B4AD] leading-relaxed">{srv.description}</p>
            </div>

            <div className="pt-3 border-t border-[#EFEAE0] dark:border-[#1E2B24] flex items-center justify-between gap-2">
              <div className="text-xs space-y-0.5">
                <p className="font-mono font-bold text-[#0F291E] dark:text-[#E2BC5B]">
                  From {formatMoney(srv.price_from_etb, currency, rates)}
                </p>
                <p className="text-[11px] text-[#5A635D] flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {srv.city} · <Phone className="w-3 h-3 ml-1" /> {srv.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingTarget(srv)}
                className="px-4 py-2 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold shrink-0"
              >
                Book Now
              </button>
            </div>
          </div>
        ))}
      </div>

      {bookings.length > 0 && (
        <div className="bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-3">
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#C59B38]" />
            <span>My Service Bookings ({bookings.length})</span>
          </h2>
          <div className="divide-y divide-[#EFEAE0] dark:divide-[#223028] text-xs">
            {bookings.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold">{b.service_title}</p>
                  <p className="text-[#5A635D]">
                    {b.city} · {b.preferred_date || 'Flexible date'}
                  </p>
                </div>
                <span className="font-mono uppercase font-bold px-2 py-0.5 rounded bg-[#EFEAE0] dark:bg-[#1F2D26]">
                  {b.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {bookingTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleBookService}
            className="w-full max-w-md bg-white dark:bg-[#131B17] border border-[#E3DDD0] dark:border-[#24342C] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Request Service: {bookingTarget.title}</h3>
              <button type="button" onClick={() => setBookingTarget(null)} className="text-xs text-[#5A635D]">
                Close
              </button>
            </div>
            <input
              required
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Your Full Name"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <input
              required
              value={custPhone}
              onChange={(e) => setCustPhone(e.target.value)}
              placeholder="Phone Number (e.g. 09... or 07...)"
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                value={bookCity}
                onChange={(e) => setBookCity(e.target.value)}
                placeholder="City"
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
              <input
                type="date"
                value={bookDate}
                onChange={(e) => setBookDate(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
              />
            </div>
            <textarea
              rows={3}
              value={bookNotes}
              onChange={(e) => setBookNotes(e.target.value)}
              placeholder="Describe address landmarks or exact work needed..."
              className="w-full px-3 py-2 text-xs rounded-xl bg-[#FAF8F3] dark:bg-[#0C120F] border border-[#DDD5C4] dark:border-[#24342C]"
            />
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] text-xs font-bold"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Confirm Service Request</span>
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
