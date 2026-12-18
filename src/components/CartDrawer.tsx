import { CheckCircle2, Copy, Download, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getAnalyticsSessionId, trackFirstPartyAndGa4Event } from '../lib/analytics';
import { ADMIN_PHONE_LOCAL, formatMoney, openDirectChat, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type { CartItem, CurrencyCode, GatewayStatus, MarketplaceUser, Order } from '../types/marketplace';
import type { PolicyTab } from './PolicyModal';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onRemoveItem: (productId: number) => void;
  onClearCart: () => void;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  user: MarketplaceUser | null;
  authToken: string | null;
  gatewayStatus: GatewayStatus;
  onOrderCreated: (order: Order) => void;
  onOpenPolicy: (tab: PolicyTab) => void;
  onNotify: (msg: string) => void;
  initialPromoCode?: string;
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  currency,
  rates,
  user,
  authToken,
  gatewayStatus,
  onOrderCreated,
  onOpenPolicy,
  onNotify,
  initialPromoCode = '',
}: CartDrawerProps) {
  const [buyerName, setBuyerName] = useState(user?.name || '');
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || '');
  const [buyerEmail, setBuyerEmail] = useState(user?.email || '');
  const [deliveryCountry, setDeliveryCountry] = useState('Ethiopia');
  const [deliveryCity, setDeliveryCity] = useState('Addis Ababa');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [shippingMethod, setShippingMethod] = useState('Standard Local Courier');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentEvidence, setPaymentEvidence] = useState('');
  const [promoCode, setPromoCode] = useState(initialPromoCode);
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discount_type: string; discount_value: number } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [saveContact, setSaveContact] = useState('');

  useEffect(() => {
    if (initialPromoCode && !promoCode) {
      setPromoCode(initialPromoCode);
    }
  }, [initialPromoCode, promoCode]);

  useEffect(() => {
    if (user) {
      setBuyerName((prev) => prev || user.name);
      setBuyerPhone((prev) => prev || user.phone);
      setBuyerEmail((prev) => prev || user.email);
      setDeliveryCity((prev) => prev || user.city || 'Addis Ababa');
    }
  }, [user]);

  useEffect(() => {
    if (!open || items.length === 0) return;
    const totalEst = items.reduce((s, it) => s + Number(it.product.price_etb || 0) * it.quantity, 0);
    trackFirstPartyAndGa4Event({
      sessionId: getAnalyticsSessionId(),
      authToken,
      eventType: 'begin_checkout',
      productId: items[0]?.product.id,
      productTitle: items[0]?.product.title,
      categorySlug: items[0]?.product.category_slug,
      city: deliveryCity,
      country: deliveryCountry,
      priceEtb: totalEst,
    });
  }, [open, items.length]);

  const { subtotalEtb, allDigital } = useMemo(() => {
    let sum = 0;
    let digitalOnly = items.length > 0;
    for (const item of items) {
      if (!item.product.is_digital) digitalOnly = false;
      const unit =
        item.product.wholesale_price_etb && item.product.moq > 1 && item.quantity >= item.product.moq
          ? item.product.wholesale_price_etb
          : item.product.price_etb;
      sum += unit * item.quantity;
    }
    return { subtotalEtb: sum, allDigital: digitalOnly };
  }, [items]);

  const rawShippingEtb = useMemo(() => {
    if (allDigital || items.length === 0) return 0;
    const c = deliveryCountry.toLowerCase();
    const city = deliveryCity.toLowerCase();
    if (c === 'ethiopia') {
      if (city.includes('addis')) return shippingMethod === 'Express Same-Day' ? 350 : subtotalEtb >= 8000 ? 0 : 150;
      return shippingMethod === 'Express Air Cargo' ? 650 : 320;
    }
    if (['kenya', 'djibouti', 'uganda'].includes(c)) return 2400;
    if (['uae', 'saudi arabia'].includes(c)) return 3200;
    return 4500;
  }, [allDigital, items.length, deliveryCountry, deliveryCity, shippingMethod, subtotalEtb]);

  const taxEtb = useMemo(() => {
    const c = deliveryCountry.toLowerCase();
    const rate = c === 'ethiopia' ? 0.15 : ['uae', 'saudi arabia'].includes(c) ? 0.05 : 0.19;
    return Math.round(subtotalEtb * rate);
  }, [subtotalEtb, deliveryCountry]);

  const shippingFeeEtb =
    appliedPromo?.discount_type === 'shipping' ? 0 : rawShippingEtb;
  const discountEtb =
    appliedPromo?.discount_type === 'percent'
      ? Math.round((subtotalEtb * appliedPromo.discount_value) / 100)
      : appliedPromo?.discount_type === 'fixed'
        ? Math.min(subtotalEtb, Math.round(appliedPromo.discount_value))
        : 0;
  const totalEtb = Math.max(0, subtotalEtb + shippingFeeEtb + taxEtb - discountEtb);

  if (!open) return null;

  async function handleValidatePromo() {
    if (!promoCode.trim()) return;
    const res = await fetch('/api/promo/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: promoCode.trim(), subtotalEtb }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Invalid promo code.');
      return;
    }
    setAppliedPromo(data.promo);
    onNotify(`Promo ${data.promo.code} applied.`);
  }

  async function handleSaveCartReminder() {
    if (!saveContact.trim() || items.length === 0) return;
    const res = await fetch('/api/abandoned-carts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contact: saveContact.trim(),
        items: items.map((i) => ({ id: i.product.id, title: i.product.title, qty: i.quantity })),
        totalEtb,
      }),
    });
    if (res.ok) {
      setSaveContact('');
      onNotify('Cart saved. We will send a WhatsApp or email reminder if needed.');
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;
    if (paymentMethod === 'telebirr_manual' || paymentMethod === 'cbe_birr_manual') {
      const cleanRef = paymentReference.trim();
      if (!/^[a-zA-Z0-9_-]{6,64}$/.test(cleanRef)) {
        onNotify('Enter a valid Telebirr or CBE transaction reference (at least 6 letters or numbers).');
        return;
      }
    }
    setSubmitting(true);
    try {
      let referralCode = '';
      try {
        referralCode = localStorage.getItem('findit_ref_code') || '';
      } catch {
        referralCode = '';
      }
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          buyerName: buyerName || user?.name || '',
          buyerPhone: buyerPhone || user?.phone || '',
          buyerEmail: buyerEmail || user?.email || '',
          deliveryCity,
          deliveryCountry,
          deliveryAddress,
          shippingMethod,
          currency,
          paymentMethod,
          paymentReference,
          paymentEvidence,
          referralCode,
          promoCode: appliedPromo?.code || '',
          items: items.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Checkout failed.');
        return;
      }
      trackFirstPartyAndGa4Event({
        sessionId: getAnalyticsSessionId(),
        authToken,
        eventType: 'purchase',
        orderNumber: data.order?.order_number,
        city: deliveryCity,
        country: deliveryCountry,
        priceEtb: Number(data.order?.total_etb || totalEtb),
      });
      if (data.stripeCheckoutUrl) {
        onOrderCreated(data.order);
        onClearCart();
        window.location.href = data.stripeCheckoutUrl;
        return;
      }
      if (data.chapaCheckoutUrl) {
        onOrderCreated(data.order);
        onClearCart();
        window.location.href = data.chapaCheckoutUrl;
        return;
      }
      try {
        localStorage.removeItem('findit_ref_code');
      } catch {
        // ignore
      }
      setPaymentReference('');
      setPaymentEvidence('');
      setConfirmedOrder(data.order);
      onOrderCreated(data.order);
      onClearCart();
      onNotify(`Order ${data.order.order_number} confirmed.`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex justify-end">
      <div className="bg-[#FAF8F3] dark:bg-[#131B17] text-[#161A18] dark:text-[#F4EFE6] w-full max-w-lg h-full flex flex-col shadow-2xl border-l border-[#E3DDD0] dark:border-[#24342C]">
        <div className="px-6 py-4 border-b border-[#E3DDD0] dark:border-[#24342C] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#0F291E] dark:text-[#E2BC5B]" />
            <h2 className="font-display text-lg font-semibold text-[#161A18] dark:text-[#FAF8F3]">
              {confirmedOrder ? 'Order Confirmation' : `Shopping Cart (${items.reduce((a, b) => a + b.quantity, 0)})`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close cart"
            className="p-1.5 rounded-lg hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-5 bg-[#F2F9EC] border border-[#C6E6AE] rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-[#275A39] font-semibold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>
                    {confirmedOrder.payment_status === 'pending_verification'
                      ? `Order ${confirmedOrder.order_number} Received — Pending Payment Verification`
                      : confirmedOrder.payment_status === 'cod_pending' ||
                          confirmedOrder.payment_status === 'cod_confirmed'
                        ? `Order ${confirmedOrder.order_number} Placed — Pay on Delivery`
                        : `Order ${confirmedOrder.order_number} Confirmed`}
                  </span>
                </div>
                <p className="text-xs text-[#384A32]">
                  Order Status: <strong>{confirmedOrder.order_status}</strong> · Payment:{' '}
                  <strong>{confirmedOrder.payment_status.replace('_', ' ')}</strong> · Settlement Hold:{' '}
                  <strong className="uppercase">{confirmedOrder.escrow_status || 'pending'}</strong>
                  {confirmedOrder.payment_reference ? (
                    <>
                      {' '}
                      · Ref: <strong className="font-mono">{confirmedOrder.payment_reference}</strong>
                    </>
                  ) : null}
                </p>
              </div>

              <div className="border border-[#E4E6DF] rounded-xl p-4 space-y-3 text-xs">
                <h3 className="font-semibold text-sm">Order Summary</h3>
                {confirmedOrder.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#121A15]">
                        {item.product_title} × {item.quantity}
                      </p>
                      {Boolean(item.is_digital) && (
                        <div className="mt-1 space-y-1">
                          <p className="text-[11px] text-[#275A39]">{item.digital_delivery_note}</p>
                          <a
                            href={`/api/digital/download/${item.product_id}?order=${encodeURIComponent(
                              confirmedOrder.order_number
                            )}&phone=${encodeURIComponent(confirmedOrder.buyer_phone)}`}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#121A15] underline"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download Digital Package</span>
                          </a>
                        </div>
                      )}
                    </div>
                    <span className="font-mono tabular-nums">
                      {formatMoney(item.unit_price_etb * item.quantity, currency, rates)}
                    </span>
                  </div>
                ))}
                <div className="border-t border-[#ECEEE7] pt-3 flex justify-between font-semibold text-sm tabular-nums">
                  <span>Total Charged</span>
                  <span className="font-mono">{formatMoney(confirmedOrder.total_etb, currency, rates)}</span>
                </div>
              </div>

              {confirmedOrder.seller_orders && confirmedOrder.seller_orders.length > 0 && (
                <div className="border border-[#E4E6DF] rounded-xl p-4 space-y-2 text-xs">
                  <h3 className="font-semibold text-sm">
                    Seller Fulfillment Split ({confirmedOrder.seller_orders.length}{' '}
                    {confirmedOrder.seller_orders.length === 1 ? 'seller' : 'sellers'})
                  </h3>
                  {confirmedOrder.seller_orders.map((so) => (
                    <div key={so.id} className="flex items-center justify-between py-1 border-b last:border-b-0 border-[#ECEEE7]">
                      <div>
                        <p className="font-mono font-semibold text-[#121A15]">{so.seller_order_number}</p>
                        <p className="text-[11px] text-[#616B64]">Fulfilled by {so.seller_name}</p>
                      </div>
                      <span className="px-2 py-0.5 bg-[#EFF1EA] rounded text-[11px] uppercase">
                        {so.fulfillment_status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openDirectChat(
                      'wa',
                      `Order ${confirmedOrder.order_number} placed by ${confirmedOrder.buyer_name} (${confirmedOrder.buyer_phone}). Total: ${Math.round(confirmedOrder.total_etb)} ETB.`
                    )
                  }
                  className="px-4 py-2 text-xs font-semibold bg-[#1FA855] text-white rounded-lg"
                >
                  Confirm on WhatsApp ({ADMIN_PHONE_LOCAL})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedOrder(null);
                    onClose();
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[#F7F7F4] border border-[#DCE0D5] rounded-lg"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#8A948D]" />
              <p className="text-sm text-[#5C665F] dark:text-[#A3B1A8]">Your cart is empty.</p>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
              >
                Explore Products
              </button>
            </div>
          ) : (
            <>
              {/* Itemized List */}
              <div className="space-y-3">
                {items.map(({ product, quantity }) => {
                  const unitPrice =
                    product.wholesale_price_etb && product.moq > 1 && quantity >= product.moq
                      ? product.wholesale_price_etb
                      : product.price_etb;
                  return (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 p-3 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-[#121A15] dark:text-white truncate">{product.title}</p>
                        <p className="text-[11px] font-mono text-[#525D55] dark:text-[#A3B1A8] mt-0.5 tabular-nums">
                          {formatMoney(unitPrice, currency, rates)} each
                          {product.wholesale_price_etb && quantity >= product.moq ? ' (Wholesale Rate)' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(product.id, quantity - 1)}
                          className="p-1 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-md"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-mono w-5 text-center tabular-nums">{quantity}</span>
                        <button
                          type="button"
                          disabled={!product.is_digital && quantity >= product.stock}
                          onClick={() => onUpdateQty(product.id, quantity + 1)}
                          className="p-1 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-md disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          className="p-1 text-[#DC2626] hover:bg-white dark:hover:bg-[#1E2A23] rounded-md"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code */}
              <div className="flex gap-2">
                <input
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  placeholder="Promo code (try SELAM10 or ADDISFREE)"
                  className="flex-1 px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleValidatePromo}
                  className="px-3 py-2 text-xs font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg"
                >
                  Apply
                </button>
              </div>

              {/* Save Cart Reminder (Abandoned Cart Recovery) */}
              <div className="flex gap-2 items-center bg-[#F7F7F4] dark:bg-[#0D1310] p-2.5 rounded-lg border border-[#E4E6DF] dark:border-[#24322A]">
                <input
                  value={saveContact}
                  onChange={(e) => setSaveContact(e.target.value)}
                  placeholder="Email or WhatsApp to save cart for later"
                  className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-md text-[#121A15] dark:text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveCartReminder}
                  className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#1E2A23] border border-[#DCE0D5] dark:border-[#24322A] rounded-md hover:bg-[#EAECE3] dark:hover:bg-[#24322A]"
                >
                  Save Cart
                </button>
              </div>

              {/* Checkout Form */}
              <form onSubmit={handleCheckout} className="space-y-3 border-t border-[#E4E6DF] dark:border-[#24322A] pt-4">
                <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
                  Delivery &amp; Payment Details
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="Full Name *"
                    className="px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <input
                    required
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="Phone / WhatsApp *"
                    className="px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <input
                    type="email"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    placeholder="Email (for receipt)"
                    className="col-span-2 px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <select
                    value={deliveryCountry}
                    onChange={(e) => setDeliveryCountry(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  >
                    <option value="Ethiopia">Ethiopia</option>
                    <option value="Kenya">Kenya (East Africa)</option>
                    <option value="UAE">UAE (Middle East)</option>
                    <option value="Germany">Germany (Europe)</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="United States">United States</option>
                  </select>
                  <input
                    required
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    placeholder="City (e.g. Addis Ababa)"
                    className="px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <input
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Subcity / Street / Landmark *"
                    className="col-span-2 px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                </div>

                {!allDigital && (
                  <select
                    value={shippingMethod}
                    onChange={(e) => setShippingMethod(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  >
                    <option value="Standard Local Courier">Standard Courier / Regional Delivery</option>
                    <option value="Express Same-Day">Express Same-Day (Addis Ababa)</option>
                    <option value="Express Air Cargo">Regional / International Air Cargo</option>
                  </select>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#525D55] dark:text-[#A3B1A8]">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  >
                    <option value="cod">Cash on Delivery (Inspect &amp; Pay on Arrival)</option>
                    <option value="chapa_gateway" disabled={!gatewayStatus.chapaAutomated}>
                      Chapa Ethiopia (Telebirr, CBE Birr, Amole, Cards){' '}
                      {gatewayStatus.chapaAutomated ? '(Active)' : '(Requires CHAPA_SECRET_KEY)'}
                    </option>
                    <option value="telebirr_manual">
                      Telebirr Transfer (Manual Transfer via {TELEBIRR_PAYMENT_PHONE} · Verify Reference)
                    </option>
                    <option value="cbe_birr_manual">CBE Birr / Commercial Bank of Ethiopia Transfer</option>
                    <option value="card_gateway" disabled={!gatewayStatus.stripeAutomated}>
                      International Card {gatewayStatus.stripeAutomated ? '(Stripe Active)' : '(Unavailable — requires STRIPE_SECRET_KEY)'}
                    </option>
                  </select>
                  {paymentMethod === 'telebirr_manual' && (
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-900 via-fuchsia-900 to-pink-900 text-white shadow-xl space-y-3 border border-pink-500/50 relative overflow-hidden">
                      <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-pink-500/25 rounded-full blur-xl pointer-events-none" />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="w-9 h-9 rounded-2xl bg-white text-purple-950 font-display font-black text-sm flex items-center justify-center shadow-md">
                            📱
                          </span>
                          <div>
                            <p className="font-display text-[11px] font-bold uppercase tracking-wider text-pink-200">
                              Official Telebirr Transfer Account
                            </p>
                            <p className="font-mono text-lg font-black tracking-wide text-white">
                              {TELEBIRR_PAYMENT_PHONE}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(TELEBIRR_PAYMENT_PHONE);
                            onNotify(`Telebirr number ${TELEBIRR_PAYMENT_PHONE} copied to clipboard!`);
                          }}
                          className="px-3.5 py-2 bg-white text-purple-950 rounded-xl text-xs font-bold hover:bg-pink-100 transition-colors shadow-sm inline-flex items-center gap-1.5 shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy #</span>
                        </button>
                      </div>

                      <div className="text-[11px] text-pink-100 space-y-1 pt-2 border-t border-white/20">
                        <p>1. Open Telebirr or dial <strong className="text-white">*127#</strong>.</p>
                        <p>2. Send <strong>{formatMoney(totalEtb, currency, rates)}</strong> to <strong>{TELEBIRR_PAYMENT_PHONE}</strong> (Aschenaki Tassew / FINDIT ETHIO).</p>
                        <p>3. Paste your transaction reference below.</p>
                      </div>

                      <input
                        required
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="Enter Telebirr SMS Transaction Reference *"
                        className="w-full px-3 py-2.5 text-xs bg-white/15 border border-white/40 rounded-xl text-white placeholder-pink-200/80 focus:outline-none focus:border-white"
                      />
                      <input
                        value={paymentEvidence}
                        onChange={(e) => setPaymentEvidence(e.target.value)}
                        placeholder="Optional payment evidence (SMS snippet, sender name, or receipt link)"
                        className="w-full px-3 py-2 text-xs bg-white/10 border border-white/30 rounded-xl text-white placeholder-pink-200/75 focus:outline-none focus:border-white"
                      />
                    </div>
                  )}

                  {paymentMethod === 'cbe_birr_manual' && (
                    <div className="space-y-1.5 pt-1">
                      <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">
                        Transfer {formatMoney(totalEtb, currency, rates)} to CBE Account 1000194852001 and paste reference below.
                      </p>
                      <input
                        required
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="Enter CBE Transaction Reference *"
                        className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                      />
                      <input
                        value={paymentEvidence}
                        onChange={(e) => setPaymentEvidence(e.target.value)}
                        placeholder="Optional payment evidence (branch, sender name, or receipt note)"
                        className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                      />
                    </div>
                  )}
                </div>

                {/* Totals */}
                <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-[#525D55] dark:text-[#A3B1A8]">
                    <span>Subtotal</span>
                    <span className="font-mono">{formatMoney(subtotalEtb, currency, rates)}</span>
                  </div>
                  <div className="flex justify-between text-[#525D55] dark:text-[#A3B1A8]">
                    <span>Shipping ({deliveryCountry})</span>
                    <span className="font-mono">
                      {shippingFeeEtb === 0 ? 'Free' : formatMoney(shippingFeeEtb, currency, rates)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#525D55] dark:text-[#A3B1A8]">
                    <span>Estimated VAT / Duty</span>
                    <span className="font-mono">{formatMoney(taxEtb, currency, rates)}</span>
                  </div>
                  {discountEtb > 0 && (
                    <div className="flex justify-between text-[#0F291E] dark:text-[#E2BC5B] font-medium">
                      <span>Discount ({appliedPromo?.code})</span>
                      <span className="font-mono">-{formatMoney(discountEtb, currency, rates)}</span>
                    </div>
                  )}
                  <div className="border-t border-[#E3DDD0] dark:border-[#24342C] pt-2 flex justify-between font-semibold text-sm text-[#161A18] dark:text-[#FAF8F3]">
                    <span>Total</span>
                    <span className="font-mono">{formatMoney(totalEtb, currency, rates)}</span>
                  </div>
                  {deliveryCountry !== 'Ethiopia' && (
                    <p className="text-[11px] text-[#7A5E18] dark:text-[#E2BC5B] pt-1">
                      Destination import duties, local customs clearance, and international courier inspection outside Ethiopia remain the buyer&apos;s responsibility unless quoted separately.
                    </p>
                  )}
                </div>

                <div className="p-3 bg-[#EFEAE0] dark:bg-[#192620] border border-[#DDD5C4] dark:border-[#2A3E34] rounded-xl text-[11px] text-[#0F291E] dark:text-[#E2BC5B] space-y-0.5">
                  <p className="font-semibold">Verified Payment &amp; Delivery Settlement Hold</p>
                  <p className="dark:text-[#C2CCC5]">
                    Once your payment is verified, seller wallet payouts remain on hold until delivery is confirmed. Platform commission is reconciled automatically when settlement releases.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 text-sm font-semibold bg-[#0F291E] dark:bg-[#C59B38] text-[#FAF8F3] dark:text-[#0C120F] rounded-lg hover:opacity-95 disabled:opacity-50 transition-opacity"
                >
                  {submitting ? 'Processing Order...' : `Place Order (${formatMoney(totalEtb, currency, rates)})`}
                </button>
                <p className="text-[11px] text-center text-[#616B64] dark:text-[#A3B1A8]">
                  Protected by our{' '}
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('returns')}
                    className="underline text-[#121A15] dark:text-white font-medium"
                  >
                    Return &amp; Refund Policy
                  </button>
                  .
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
