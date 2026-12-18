import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  MessageSquare,
  ShieldCheck,
  Star,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import type { CurrencyCode, MarketplaceUser } from '../types/marketplace';

interface TrustAndSafetyPortalProps {
  user: MarketplaceUser | null;
  authToken: string | null;
  currency: CurrencyCode;
  rates: { USD: number; EUR: number };
  onOpenAuth: () => void;
  onNotify: (msg: string) => void;
}

export function TrustAndSafetyPortal({
  user,
  authToken,
  onOpenAuth,
  onNotify,
}: TrustAndSafetyPortalProps) {
  const [reportType, setReportType] = useState<'product_report' | 'fraud_report' | 'order_dispute'>('product_report');
  const [targetId, setTargetId] = useState('');
  const [reason, setReason] = useState('Suspicious pricing or misleading description');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    if (!targetId.trim() || !details.trim()) {
      onNotify('Please provide target ID and detailed explanation.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/disputes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          type: reportType,
          targetId: Number(targetId) || 1,
          reason,
          details: details.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report submission failed.');
      onNotify('Report submitted securely to FINDIT Trust & Safety moderation team.');
      setTargetId('');
      setDetails('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Report failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#121A15] text-white rounded-3xl p-6 sm:p-8 border border-[#24322A] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D8FF3E]">
            <ShieldCheck className="w-4 h-4" />
            <span>FINDIT Trust &amp; Safety Center</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            SECURE MARKETPLACE &amp; BUYER PROTECTION
          </h1>
          <p className="text-sm text-[#C4CFC8] leading-relaxed">
            Our multi-layer security verifies seller identities, holds seller payout balances until delivery confirmation, blocks fake reviews, and enforces active anti-fraud moderation.
          </p>
        </div>

        <div className="bg-[#1E2A23] border border-[#2F4237] px-4 py-3 rounded-2xl text-xs space-y-1 shrink-0">
          <p className="font-bold text-white flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-[#D8FF3E]" />
            <span>Delivery Settlement Hold</span>
          </p>
          <p className="text-[#A3B1A8]">Seller payouts release only after delivery confirmation</p>
        </div>
      </div>

      {/* Core Safety Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#D8FF3E]/10 text-[#121A15] dark:text-[#D8FF3E] flex items-center justify-center font-bold">
            <UserCheck className="w-5 h-5" />
          </div>
          <h3 className="font-display text-base font-bold text-[#121A15] dark:text-white">
            Seller Identity Verification
          </h3>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            All professional and business sellers undergo document review (Business License / Tin / Kebele ID) before receiving the official Verified Business Badge.
          </p>
        </div>

        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#D8FF3E]/10 text-[#121A15] dark:text-[#D8FF3E] flex items-center justify-center font-bold">
            <Lock className="w-5 h-5" />
          </div>
          <h3 className="font-display text-base font-bold text-[#121A15] dark:text-white">
            Payment Verification &amp; Settlement Hold
          </h3>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            Verified payments made via Telebirr, CBE, or Stripe keep seller wallet payouts on hold until buyers confirm delivery and inspection.
          </p>
        </div>

        <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-[#D8FF3E]/10 text-[#121A15] dark:text-[#D8FF3E] flex items-center justify-center font-bold">
            <Star className="w-5 h-5" />
          </div>
          <h3 className="font-display text-base font-bold text-[#121A15] dark:text-white">
            Verified Purchase Reviews
          </h3>
          <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            Only verified buyers who completed checkout and delivery can leave star ratings and reviews, completely eliminating fake reviews and bot tampering.
          </p>
        </div>
      </div>

      {/* Reporting & Dispute Submission Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white">
              Report a Suspicious Listing or Buyer Dispute
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] mt-1">
              Our moderation team reviews all reports within 4 hours. Fraudulent accounts or counterfeit listings are permanently suspended.
            </p>
          </div>

          <form onSubmit={handleReportSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                  Report Type
                </label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as 'product_report' | 'fraud_report' | 'order_dispute')}
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                >
                  <option value="product_report">Suspicious Listing</option>
                  <option value="fraud_report">Seller Fraud / Misconduct</option>
                  <option value="order_dispute">Order Dispute / Non-Delivery</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                  Target ID (Product ID or Order ID)
                </label>
                <input
                  type="number"
                  required
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  placeholder="e.g. 101"
                  className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Reason for Report
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
              >
                <option value="Suspicious pricing or misleading description">Suspicious pricing or misleading description</option>
                <option value="Counterfeit or prohibited item">Counterfeit or prohibited item</option>
                <option value="Non-delivery or seller unreachable">Non-delivery or seller unreachable</option>
                <option value="Scam attempt or fake payment request">Scam attempt or fake payment request</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#121A15] dark:text-white mb-1">
                Detailed Explanation &amp; Evidence
              </label>
              <textarea
                rows={4}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Provide details, order number, or communication history..."
                className="w-full px-3 py-2 text-xs bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              {submitting ? 'Submitting Report...' : 'Submit Secure Trust & Safety Report'}
            </button>
          </form>
        </div>

        {/* Right: Transparent Buyer Safety Guidelines */}
        <div className="lg:col-span-5 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-base font-bold text-[#121A15] dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#D8FF3E]" />
            <span>Buyer Safety Guidelines</span>
          </h2>
          <div className="space-y-3 text-xs text-[#5C665F] dark:text-[#A3B1A8] leading-relaxed">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span><strong>Always pay through FINDIT Checkout or verified COD:</strong> Never transfer funds directly to unverified personal accounts outside official checkout instructions.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span><strong>Meet in Safe Public Spots:</strong> For local pickup in Addis Ababa, meet in secure commercial areas (e.g. Bole Medhane Alem malls or registered partner shops).</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span><strong>Inspect Upon Delivery:</strong> Check your package before confirming delivery. If items are damaged or incorrect, open a dispute within 7 days for an Admin-reviewed refund.</span>
            </div>
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span><strong>Official Support Contacts:</strong> Reach out directly via phone <strong>0716904480</strong> or email <strong>aschenaki.tassew70@gmail.com</strong> for assistance.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
