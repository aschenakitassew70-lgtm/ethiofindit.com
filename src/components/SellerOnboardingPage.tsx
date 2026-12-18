import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Loader2,
  MessageCircle,
  Send,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { ADMIN_PHONE_LOCAL, openDirectChat } from '../lib/i18n';
import { saveCloudSellerApplication } from '../services/firestoreMarketplace';
import type { Category, MarketplaceUser } from '../types/marketplace';
import type { PolicyTab } from './PolicyModal';

interface SellerOnboardingPageProps {
  categories: Category[];
  smsOtpConfigured: boolean;
  onAuthSuccess: (token: string, user: MarketplaceUser) => void;
  onOpenAuth: () => void;
  onOpenPolicy: (tab: PolicyTab) => void;
  onNotify: (msg: string) => void;
}

export function SellerOnboardingPage({
  categories,
  smsOtpConfigured,
  onAuthSuccess,
  onOpenAuth,
  onOpenPolicy,
  onNotify,
}: SellerOnboardingPageProps) {
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [city, setCity] = useState('Addis Ababa');
  const [address, setAddress] = useState('');
  const [businessCategory, setBusinessCategory] = useState(
    categories[0]?.slug || 'electronics-gadgets'
  );
  const [sellerDescription, setSellerDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [logoFileName, setLogoFileName] = useState('');
  const [verificationDocsText, setVerificationDocsText] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Quick WhatsApp/Telegram fallback desk submission
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPrice, setQuickPrice] = useState('');

  function handleLogoFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2.4 * 1024 * 1024) {
      onNotify('Logo file must be smaller than 2.4MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setLogoFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleRegisterSeller(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptedTerms) {
      onNotify('Please accept the Marketplace Terms of Service to register.');
      return;
    }

    const errors: Record<string, string> = {};
    if (!fullName.trim() || fullName.trim().length < 2) errors.fullName = 'Full name must be at least 2 characters.';
    if (!businessName.trim() || businessName.trim().length < 2) errors.businessName = 'Business name must be at least 2 characters.';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) errors.email = 'Enter a valid business email address.';
    const cleanPhone = phone.trim().replace(/[\s-]/g, '');
    const ethioPhoneRegex = /^(?:\+251|0)[97]\d{8}$/;
    if (!cleanPhone || !ethioPhoneRegex.test(cleanPhone)) {
      errors.phone = 'Enter a valid Ethiopian phone number (e.g. 0911223344 or 0716904480).';
    }
    if (!password || password.length < 6) errors.password = 'Password must be at least 6 characters.';
    if (!address.trim()) errors.address = 'Shop or subcity address is required.';

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const verificationDocs = verificationDocsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch('/api/sellers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          businessName: businessName.trim(),
          phone: cleanPhone,
          email: email.trim().toLowerCase(),
          password,
          city: city.trim(),
          address: address.trim(),
          businessCategory,
          sellerDescription: sellerDescription.trim(),
          logoUrl: logoDataUrl ? '' : logoUrl,
          logoDataUrl: logoDataUrl || undefined,
          verificationDocs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'Could not submit seller application.');
        return;
      }

      // Save application directly to Cloud Firestore
      try {
        await saveCloudSellerApplication({
          userId: String(data.user?.id || Date.now()),
          fullName,
          businessName,
          phone,
          email,
          city,
          address,
          businessCategory,
          sellerDescription,
          logoUrl: logoDataUrl ? '' : logoUrl,
          verificationDocs,
        });
      } catch (cloudErr) {
        console.warn('Firestore cloud seller sync notice:', cloudErr);
      }

      onAuthSuccess(data.token, data.user);
      onNotify('Seller application submitted! Pending Administrator approval.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-12">
      {/* Hero Banner */}
      <section className="bg-[#121A15] text-white rounded-2xl p-8 sm:p-12 border border-[#24322A] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D8FF3E]">
            BECOME A SELLER ON FINDIT ETHIO
          </p>
          <h1
            className="font-display font-semibold tracking-tight text-white leading-[1.08]"
            style={{ fontSize: 'clamp(1.875rem, 3.6vw, 3rem)', textWrap: 'balance' }}
          >
            Your Products. Your Business. A Bigger Market.
          </h1>
          <p className="text-sm sm:text-base text-[#C2CCC5] max-w-2xl leading-relaxed">
            FINDIT ETHIO is a multi-vendor marketplace connecting independent Ethiopian merchants,
            producers, and global suppliers directly to buyers across Addis Ababa, regional cities,
            and international diaspora markets. Free to register — pay commissions only when verified
            orders complete.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="#seller-application-form"
              className="px-5 py-3 text-xs font-semibold bg-[#D8FF3E] text-[#121A15] rounded-lg hover:brightness-95"
            >
              Start Seller Application (Free)
            </a>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-3 text-xs font-medium bg-white/10 text-white border border-white/20 rounded-lg hover:bg-white/15"
            >
              Existing Seller Sign In
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 bg-[#1B271F] border border-[#2C3C32] rounded-xl p-5 space-y-3 text-xs">
          <p className="font-display text-sm font-semibold text-white">Seller Desk Highlights</p>
          <ul className="space-y-2 text-[#C2CCC5]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D8FF3E] shrink-0 mt-0.5" />
              <span>Free initial seller registration with private inventory dashboard</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D8FF3E] shrink-0 mt-0.5" />
              <span>Set prices in ETB, USD, or EUR with automatic retail + wholesale MOQ tiers</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D8FF3E] shrink-0 mt-0.5" />
              <span>Split buyer carts route only your items directly to your order queue</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D8FF3E] shrink-0 mt-0.5" />
              <span>Direct Seller Support: {ADMIN_PHONE_LOCAL} (WhatsApp / Telegram)</span>
            </li>
          </ul>
        </div>
      </section>

      {/* 4-Step Workflow */}
      <section className="space-y-4">
        <div className="border-b border-[#E4E6DF] dark:border-[#24322A] pb-3">
          <h2 className="font-display text-2xl font-semibold text-[#121A15] dark:text-[#F1F5F2]">
            How Selling on FINDIT ETHIO Works
          </h2>
          <p className="text-xs text-[#5C665F] dark:text-[#98A69D] mt-1">
            Structured onboarding protects genuine sellers and ensures buyer confidence on every order.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#275A39] dark:text-[#6EE7B7]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">1. Apply &amp; Get Approved</h3>
            <p className="text-xs text-[#525D55] dark:text-[#A4B2A9] leading-relaxed">
              Submit your business name, city, phone, and verification references. Marketplace Admins
              approve genuine merchants and issue Verified Seller badges.
            </p>
          </div>
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-2">
            <Layers className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">2. Upload Real Listings</h3>
            <p className="text-xs text-[#525D55] dark:text-[#A4B2A9] leading-relaxed">
              Add multiple product photos, technical specifications, delivery options, stock, and
              ETB/USD/EUR pricing. Approved listings go live in search &amp; AI recommendations.
            </p>
          </div>
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-2">
            <TrendingUp className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">3. Accept &amp; Ship Orders</h3>
            <p className="text-xs text-[#525D55] dark:text-[#A4B2A9] leading-relaxed">
              Receive instant dashboard alerts when buyers order your items. Accept, pack, ship,
              and track fulfillment right from your private Seller Center.
            </p>
          </div>
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-5 space-y-2">
            <Wallet className="w-5 h-5 text-[#275A39] dark:text-[#6EE7B7]" />
            <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-[#F1F5F2]">4. Transparent Payouts</h3>
            <p className="text-xs text-[#525D55] dark:text-[#A4B2A9] leading-relaxed">
              Commissions (typically 6%–10% by category) are calculated only on completed, payment-verified
              orders with full line-by-line commission statements.
            </p>
          </div>
        </div>
      </section>

      {/* Main Seller Application Form */}
      <section
        id="seller-application-form"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <form
          onSubmit={handleRegisterSeller}
          className="lg:col-span-8 bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="border-b border-[#ECEEE7] dark:border-[#223028] pb-4">
            <h2 className="font-display text-xl font-semibold text-[#121A15] dark:text-[#F1F5F2]">
              Independent Seller Registration Application
            </h2>
            <p className="text-xs text-[#5C665F] dark:text-[#98A69D] mt-1">
              Free initial registration · All applications are reviewed by FINDIT ETHIO Trust &amp; Safety.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Owner Full Name *</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Dawit Kebede"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Business / Store Name *</label>
              <input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Abyssinia Tech Hub"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Phone Number (WhatsApp/Call) *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251 9..."
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Business Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="store@company.com"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Account Password (min 6 chars) *</label>
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Primary Business Category *</label>
              <select
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name_en} ({Math.round(c.commission_rate * 100)}% commission)
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">City *</label>
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Addis Ababa, Hawassa, Bahir Dar"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Street / Subcity / Shop Address *</label>
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. Bole Medhanialem, Building 4B, Floor 2"
                className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">Seller Description &amp; Product Focus</label>
            <textarea
              rows={3}
              value={sellerDescription}
              onChange={(e) => setSellerDescription(e.target.value)}
              placeholder="Tell buyers what your business specializes in, warranty terms, and pickup/delivery locations..."
              className="w-full px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9] block">
                Store Logo / Profile Image (Upload or URL)
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-dashed border-[#BFC5B7] dark:border-[#34483D] rounded-lg cursor-pointer hover:bg-[#EFF1EA] dark:hover:bg-[#1D2A23] dark:text-[#C5D0C9]">
                <ImagePlus className="w-4 h-4 text-[#525D55] dark:text-[#A4B2A9]" />
                <span>{logoFileName ? `Selected: ${logoFileName}` : 'Upload PNG / JPG Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFileSelect}
                  className="hidden"
                />
              </label>
              {!logoDataUrl && (
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="Or paste logo https://..."
                  className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
                />
              )}
            </div>

            <div className="space-y-1">
              <label className="font-medium text-[#424B45] dark:text-[#C5D0C9]">
                Verification Documents / Trade License Refs (one per line)
              </label>
              <textarea
                rows={3}
                value={verificationDocsText}
                onChange={(e) => setVerificationDocsText(e.target.value)}
                placeholder={'Trade License #ET-...\nTIN Certificate #...\nNational / Fayda ID Ref'}
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
          </div>

          <div className="p-3.5 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-[11px] text-[#525D55] dark:text-[#A4B2A9]">
            <strong className="dark:text-[#F1F5F2]">Phone Verification:</strong>{' '}
            {smsOtpConfigured
              ? 'Automated SMS verification is active on this server. You can verify your OTP in the dashboard immediately after applying.'
              : `Automated SMS OTP requires SMS_API_KEY in server secrets. After submitting, our Admin confirms your phone number during application review or via ${ADMIN_PHONE_LOCAL}.`}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#424B45] dark:text-[#C5D0C9]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
            />
            <span>
              I agree to the FINDIT ETHIO{' '}
              <button
                type="button"
                onClick={() => onOpenPolicy('terms')}
                className="underline font-semibold text-[#121A15] dark:text-[#D8FF3E]"
              >
                Terms of Service
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => onOpenPolicy('privacy')}
                className="underline font-semibold text-[#121A15] dark:text-[#D8FF3E]"
              >
                Privacy Policy
              </button>
              .
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto px-6 py-3 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:bg-[#223027] dark:hover:brightness-95 disabled:opacity-50"
          >
            {submitting ? 'Submitting Application...' : 'Submit Seller Application'}
          </button>
        </form>

        {/* Right Side: Seller Benefits & Direct WhatsApp Desk Fallback */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
              Why Ethiopian &amp; Global Sellers Choose FINDIT ETHIO
            </h3>
            <ul className="space-y-2.5 text-xs text-[#525D55] dark:text-[#A4B2A9]">
              <li>
                <strong className="text-[#121A15] dark:text-[#F1F5F2]">Zero Upfront Risk:</strong> Free store setup;
                commission applies only after verified delivery.
              </li>
              <li>
                <strong className="text-[#121A15] dark:text-[#F1F5F2]">Multi-Currency Visibility:</strong> Buyers in
                Addis Ababa pay in ETB while diaspora &amp; international buyers browse in USD/EUR.
              </li>
              <li>
                <strong className="text-[#121A15] dark:text-[#F1F5F2]">Wholesale B2B Inquiries:</strong> Capture bulk
                MOQ quotes alongside single-unit retail orders.
              </li>
              <li>
                <strong className="text-[#121A15] dark:text-[#F1F5F2]">Optional Growth Tools:</strong> Boost specific
                products with Featured Placements or Sponsored Ads whenever you want extra reach.
              </li>
            </ul>
          </div>

          <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-[#F1F5F2]">
              Quick Desk Submission ({ADMIN_PHONE_LOCAL})
            </h3>
            <p className="text-xs text-[#5C665F] dark:text-[#98A69D]">
              Prefer onboarding support by phone or messaging first? Send a sample item to our
              seller desk directly.
            </p>
            <div className="space-y-2 text-xs">
              <input
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Product title"
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
              <input
                value={quickPrice}
                onChange={(e) => setQuickPrice(e.target.value)}
                placeholder="Price (ETB)"
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg font-mono dark:text-[#F1F5F2]"
              />
              <input
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Your name / store"
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
              <input
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3 py-2 bg-[#F7F7F4] dark:bg-[#19241E] border border-[#DCE0D5] dark:border-[#2A3A31] rounded-lg dark:text-[#F1F5F2]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  openDirectChat(
                    'wa',
                    `NEW SELLER ONBOARDING:\nProduct: ${quickTitle}\nPrice: ${quickPrice} ETB\nSeller: ${quickName}\nPhone: ${quickPhone}`
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#1FA855] text-white rounded-lg"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  openDirectChat(
                    'tg',
                    `NEW SELLER ONBOARDING:\nProduct: ${quickTitle}\nPrice: ${quickPrice} ETB\nSeller: ${quickName}\nPhone: ${quickPhone}`
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#229ED9] text-white rounded-lg"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Telegram</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
