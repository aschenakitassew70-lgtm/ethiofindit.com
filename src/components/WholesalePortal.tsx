import { Building2, Globe2, PackageCheck } from 'lucide-react';
import { useState } from 'react';
import { ADMIN_PHONE_LOCAL, formatMoney, openDirectChat } from '../lib/i18n';
import type { CurrencyCode, Product } from '../types/marketplace';
import type { LockDealTarget } from './LockDealModal';

interface WholesalePortalProps {
  products: Product[];
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  authToken: string | null;
  onSelectProduct: (p: Product) => void;
  onLockDeal?: (target: LockDealTarget) => void;
  onNotify: (msg: string) => void;
}

export function WholesalePortal({
  products,
  currency,
  rates,
  authToken,
  onSelectProduct,
  onLockDeal,
  onNotify,
}: WholesalePortalProps) {
  const wholesaleItems = products.filter((p) => p.wholesale_price_etb !== null || p.moq > 1);
  const [selectedId, setSelectedId] = useState<number>(wholesaleItems[0]?.id || products[0]?.id || 101);
  const [companyName, setCompanyName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [quantity, setQuantity] = useState(20);
  const [targetPrice, setTargetPrice] = useState(5000);
  const [destinationCountry, setDestinationCountry] = useState('Ethiopia');
  const [notes, setNotes] = useState('');

  async function handleRfqSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/rfqs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: JSON.stringify({
        productId: selectedId,
        companyName,
        contactPhone,
        contactEmail,
        quantity,
        targetPriceEtb: targetPrice,
        destinationCountry,
        notes,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(data.error || 'Could not submit RFQ.');
      return;
    }
    setCompanyName('');
    setNotes('');
    onNotify('Wholesale quotation request submitted to supplier.');
    const targetProduct = products.find((p) => p.id === selectedId);
    if (targetProduct && onLockDeal) {
      onLockDeal({
        product: targetProduct,
        quantity,
        unitPriceEtb: targetPrice ? Number(targetPrice) : targetProduct.wholesale_price_etb || targetProduct.price_etb,
        intent: 'rfq',
      });
    }
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-[#E4E6DF] dark:border-[#24322A] pb-5 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#121A15] dark:text-white">
            Wholesale, Bulk Trade &amp; Export Sourcing
          </h1>
          <p className="text-sm text-[#5C665F] dark:text-[#A3B1A8] mt-1">
            Connect directly with Ethiopian producers and verified global bulk suppliers with MOQ pricing and export logistics.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            openDirectChat(
              'wa',
              'Selam FINDIT ETHIO Trade Desk! I want to discuss wholesale bulk sourcing or export inquiries.'
            )
          }
          className="px-4 py-2 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95 whitespace-nowrap shrink-0"
        >
          Contact Trade Desk ({ADMIN_PHONE_LOCAL})
        </button>
      </div>

      {/* Trade Capabilities */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-2 shadow-sm">
          <Building2 className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
          <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">Direct Supplier MOQs</h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            Unlock tiered wholesale unit pricing automatically in cart or submit custom target-price RFQs for factory lots.
          </p>
        </div>
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-2 shadow-sm">
          <Globe2 className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
          <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">Cross-Border Logistics</h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            Domestic transport across Ethiopia plus air and sea export corridors to East Africa, Middle East, and Europe.
          </p>
        </div>
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-2 shadow-sm">
          <PackageCheck className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
          <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">Verified Supplier Directory</h2>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            Every wholesale supplier undergoes trade verification before receiving the Verified Supplier status.
          </p>
        </div>
      </div>

      {/* Bulk Catalog Table + RFQ Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E4E6DF] dark:border-[#24322A]">
            <h2 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
              Active Wholesale Lots ({wholesaleItems.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E6DF] dark:border-[#24322A] text-[#5C665F] dark:text-[#A3B1A8] bg-[#F7F7F4] dark:bg-[#0D1310]">
                  <th className="py-2.5 px-4 font-medium">Product</th>
                  <th className="py-2.5 px-4 font-medium">Origin</th>
                  <th className="py-2.5 px-4 font-medium text-right">MOQ</th>
                  <th className="py-2.5 px-4 font-medium text-right">Wholesale Unit</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE7] dark:divide-[#24322A]">
                {wholesaleItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F7F7F4] dark:hover:bg-[#1B2620]">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="font-semibold text-[#121A15] dark:text-white hover:underline text-left"
                      >
                        {item.title}
                      </button>
                      <p className="text-[11px] text-[#616B64] dark:text-[#A3B1A8]">{item.seller_name}</p>
                    </td>
                    <td className="py-3 px-4 text-[#525D55] dark:text-[#C2CCC5]">
                      {item.origin_type === 'local' ? 'Ethiopia' : 'Import'} · {item.city}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{item.moq}</td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                      {formatMoney(item.wholesale_price_etb || item.price_etb, currency, rates)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(item.id);
                          setQuantity(item.moq);
                          setTargetPrice(item.wholesale_price_etb || Math.round(item.price_etb * 0.85));
                        }}
                        className="px-2.5 py-1 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-md font-medium"
                      >
                        Quote
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={handleRfqSubmit}
          className="lg:col-span-5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
            Request Wholesale Quotation (RFQ)
          </h2>
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">Select Product</label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              >
                {wholesaleItems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} (MOQ {p.moq})
                  </option>
                ))}
              </select>
            </div>
            <input
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Business / Importer Name *"
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="WhatsApp / Phone *"
                className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="Business Email"
                className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-[#525D55] dark:text-[#A3B1A8] mb-1">Qty</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono text-[#121A15] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#525D55] dark:text-[#A3B1A8] mb-1">Target ETB</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg font-mono text-[#121A15] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#525D55] dark:text-[#A3B1A8] mb-1">Country</label>
                <input
                  required
                  value={destinationCountry}
                  onChange={(e) => setDestinationCountry(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                />
              </div>
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Packaging, export documentation, or shipping schedule requirements"
              className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95"
          >
            Send RFQ to Supplier
          </button>
        </form>
      </div>
    </section>
  );
}
