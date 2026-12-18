import { Award, CheckCircle2, ImagePlus, MapPin, Phone, Plus, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ADMIN_PHONE_LOCAL, getSafeImageUrl, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import { createCloudListing } from '../services/firestoreMarketplace';
import type { Category, CurrencyCode, MarketplaceUser } from '../types/marketplace';

interface PostListingModalProps {
  open: boolean;
  onClose: () => void;
  user: MarketplaceUser | null;
  authToken: string | null;
  categories: Category[];
  onOpenAuth: () => void;
  onOpenSellerOnboarding: () => void;
  onListingCreated: () => void;
  onNotify: (msg: string) => void;
  onOpenPaidUpgrade?: () => void;
}

export function PostListingModal({
  open,
  onClose,
  user,
  authToken,
  categories,
  onOpenAuth,
  onOpenSellerOnboarding,
  onListingCreated,
  onNotify,
  onOpenPaidUpgrade,
}: PostListingModalProps) {
  const [title, setTitle] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || 'electronics-gadgets');
  const [priceCurrency, setPriceCurrency] = useState<CurrencyCode>('ETB');
  const [priceAmount, setPriceAmount] = useState('');
  const [location, setLocation] = useState('Bole, Addis Ababa');
  const [originType, setOriginType] = useState<'local' | 'global'>('local');
  const [whatsappPhone, setWhatsappPhone] = useState(user?.phone || ADMIN_PHONE_LOCAL);
  const [description, setDescription] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [translatingAm, setTranslatingAm] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [promoteFeatured, setPromoteFeatured] = useState(false);
  const [featuredRef, setFeaturedRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.phone) setWhatsappPhone(user.phone);
  }, [user?.phone]);

  useEffect(() => {
    if (categories.length > 0 && !categories.some((c) => c.slug === categorySlug)) {
      setCategorySlug(categories[0].slug);
    }
  }, [categories, categorySlug]);

  if (!open) return null;

  const canPublish =
    user &&
    authToken &&
    (user.role === 'admin' ||
      (user.role === 'seller' && user.seller_profile?.application_status === 'approved'));

  async function handleUploadFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (!files.length || !authToken) return;
    setUploading(true);
    try {
      for (const file of files.slice(0, 5)) {
        if (file.size > 2.4 * 1024 * 1024) {
          onNotify(`${file.name} exceeds 2.4MB limit.`);
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('File read error'));
          reader.readAsDataURL(file);
        });
        const res = await fetch('/api/uploads/image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        const d = await res.json();
        if (res.ok && d.url) {
          setImageUrls((prev) => [...prev, d.url]);
        } else {
          onNotify(d.error || `Failed uploading ${file.name}`);
        }
      }
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  function handleAddPhotoUrl() {
    const clean = getSafeImageUrl(photoUrlInput);
    if (!clean) {
      onNotify('Enter a valid https:// photo URL.');
      return;
    }
    if (!imageUrls.includes(clean)) {
      setImageUrls((prev) => [...prev, clean]);
    }
    setPhotoUrlInput('');
  }

  async function handleTranslateToAmharic() {
    if (!authToken || (!title.trim() && !description.trim())) {
      onNotify('Enter an English title or description first.');
      return;
    }
    setTranslatingAm(true);
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ title: title.trim(), description: description.trim(), targetLang: 'am' }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || 'AI Amharic translation unavailable.');
        return;
      }
      if (data.translatedTitle || data.title) setTitleAm(data.translatedTitle || data.title);
      if (data.translatedDescription || data.description) setDescriptionAm(data.translatedDescription || data.description);
      onNotify('Amharic listing translation applied.');
    } finally {
      setTranslatingAm(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canPublish) return;
    const numericPrice = Number(priceAmount);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      onNotify('Enter an upfront price greater than 0 (no "Call for Price" listings allowed).');
      return;
    }
    if (promoteFeatured && user?.role !== 'admin' && !/^[a-zA-Z0-9_-]{6,64}$/.test(featuredRef.trim())) {
      onNotify(`Enter a valid Telebirr / CBE reference (min 6 chars, Telebirr ${TELEBIRR_PAYMENT_PHONE}) to request Featured placement.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          title,
          title_am: titleAm,
          category_slug: categorySlug,
          price_currency: priceCurrency,
          price_etb: Number(priceAmount),
          city: location,
          origin_type: originType,
          seller_phone: whatsappPhone,
          images: imageUrls,
          image_url: imageUrls[0] || '',
          description,
          description_am: descriptionAm,
          is_featured: promoteFeatured,
          promotion_reference: featuredRef.trim(),
          listing_type: ['vehicles', 'real-estate', 'local-services'].includes(categorySlug)
            ? 'classified'
            : 'retail',
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify(d.error || 'Could not submit listing.');
        return;
      }

      // Sync directly to permanent Cloud Firestore so all devices see the listing
      try {
        await createCloudListing({
          id: d.productId || d.product?.id,
          title,
          title_am: titleAm,
          category_slug: categorySlug,
          price_etb: Number(priceAmount),
          city: location,
          origin_type: originType,
          seller_phone: whatsappPhone,
          images: imageUrls,
          image_url: imageUrls[0] || '',
          description,
          description_am: descriptionAm,
          seller_id: user?.id,
          seller_name: user?.seller_profile?.business_name || user?.name || 'Verified Seller',
          listing_type: ['vehicles', 'real-estate', 'local-services'].includes(categorySlug) ? 'classified' : 'retail',
        });
      } catch (cloudErr) {
        console.warn('Firestore cloud sync notice:', cloudErr);
      }

      setTitle('');
      setTitleAm('');
      setPriceAmount('');
      setDescription('');
      setDescriptionAm('');
      setImageUrls([]);
      setPromoteFeatured(false);
      setFeaturedRef('');
      onListingCreated();
      onClose();
      onNotify(
        d.approvalStatus === 'approved'
          ? 'Listing published live on FINDIT ETHIO.'
          : promoteFeatured
            ? 'Listing & Featured promotion request submitted for Admin approval.'
            : 'Listing submitted to Admin approval queue.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#141D18]/95 backdrop-blur-md border-b border-[#E4E6DF] dark:border-[#24322A] px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            <h2 className="font-display text-lg font-semibold text-[#121A15] dark:text-white">
              Post a Listing on FINDIT ETHIO
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Post a Listing"
            className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!user ? (
            <div className="p-6 bg-[#F7F7F4] dark:bg-[#1A241E] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-center space-y-4">
              <ShieldCheck className="w-8 h-8 mx-auto text-[#275A39] dark:text-[#D8FF3E]" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                  Sign in or Register Your Seller Storefront
                </h3>
                <p className="text-xs text-[#5C665F] dark:text-[#A3B1A8] max-w-md mx-auto">
                  Independent sellers and local businesses sign in or apply once so buyers see verified badges and delivery settlement protection.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSellerOnboarding();
                  }}
                  className="px-4 py-2 text-xs font-semibold bg-[#D8FF3E] dark:bg-[#24322A] text-[#121A15] dark:text-white rounded-lg"
                >
                  Register as Seller
                </button>
              </div>
            </div>
          ) : !canPublish ? (
            <div className="p-6 bg-[#FFF8E6] dark:bg-[#242014] border border-[#F0D58C] dark:border-[#5C4B1D] rounded-xl space-y-3 text-xs">
              <p className="font-semibold text-[#121A15] dark:text-[#FDE68A]">
                {user.role === 'seller'
                  ? `Storefront Approval Status: ${(user.seller_profile?.application_status || 'pending').toUpperCase()}`
                  : 'Switch to a Seller Storefront to Publish Listings'}
              </p>
              <p className="text-[#424B45] dark:text-[#D1D5DB]">
                {user.role === 'seller'
                  ? `Your seller application is awaiting Admin review. Reach support at ${ADMIN_PHONE_LOCAL} to expedite verification.`
                  : 'Open Seller Onboarding to set up your store profile and upload unlimited inventory.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSellerOnboarding();
                }}
                className="px-4 py-2 font-semibold bg-[#121A15] text-white rounded-lg"
              >
                Open Seller Portal
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8]">
                      Item or Service Title *
                    </label>
                    <button
                      type="button"
                      disabled={translatingAm}
                      onClick={handleTranslateToAmharic}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#EFEAE0] dark:bg-[#1E2A23] text-[#0F291E] dark:text-[#E2BC5B] rounded-md hover:opacity-90 disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{translatingAm ? 'Translating...' : 'AI Translate EN → አማ'}</span>
                    </button>
                  </div>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Yirgacheffe Washed Coffee 5kg or iPhone 15 Pro Max"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none focus:border-[#121A15] dark:focus:border-[#D8FF3E]"
                  />
                  <input
                    value={titleAm}
                    onChange={(e) => setTitleAm(e.target.value)}
                    placeholder="Amharic Title / የአማርኛ ርዕስ (optional)"
                    className="mt-2 w-full px-3.5 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Category *
                  </label>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  >
                    {categories.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    Price ({priceCurrency}) *
                  </label>
                  <div className="flex gap-1.5">
                    <div className="flex border border-[#DCE0D5] dark:border-[#24322A] rounded-lg overflow-hidden shrink-0">
                      {(['ETB', 'USD'] as CurrencyCode[]).map((cur) => (
                        <button
                          key={cur}
                          type="button"
                          onClick={() => setPriceCurrency(cur)}
                          className={`px-2.5 py-2 font-mono font-semibold ${
                            priceCurrency === cur
                              ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15]'
                              : 'bg-[#F7F7F4] dark:bg-[#0D1310] text-[#525D55] dark:text-[#A3B1A8]'
                          }`}
                        >
                          {cur}
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      type="number"
                      min="1"
                      step="any"
                      value={priceAmount}
                      onChange={(e) => setPriceAmount(e.target.value)}
                      placeholder={priceCurrency === 'ETB' ? '4500' : '36'}
                      className="flex-1 min-w-0 px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C665F] dark:text-[#A3B1A8]">
                    100% upfront price required (no &ldquo;Call for Price&rdquo;). Ads stay active 21 days &amp; can be renewed 1-tap.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      Location / Delivery Scope *
                    </span>
                  </label>
                  <input
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Bole, Addis Ababa or International Shipping"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                </div>

                <div>
                  <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      WhatsApp / Phone Contact *
                    </span>
                  </label>
                  <input
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="0716904480"
                    className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                  Shipping Scope
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setOriginType('local')}
                    className={`flex-1 py-2 px-3 rounded-lg border font-medium ${
                      originType === 'local'
                        ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E]'
                        : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#DCE0D5] dark:border-[#24322A] text-[#525D55] dark:text-[#A3B1A8]'
                    }`}
                  >
                    Ethiopian Local Delivery (COD / Telebirr)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOriginType('global')}
                    className={`flex-1 py-2 px-3 rounded-lg border font-medium ${
                      originType === 'global'
                        ? 'bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] border-[#121A15] dark:border-[#D8FF3E]'
                        : 'bg-[#F7F7F4] dark:bg-[#0D1310] border-[#DCE0D5] dark:border-[#24322A] text-[#525D55] dark:text-[#A3B1A8]'
                    }`}
                  >
                    International Shipping &amp; Import
                  </button>
                </div>
              </div>

              {/* Photo Upload */}
              <div className="space-y-2 p-3.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#121A15] dark:text-white inline-flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4" />
                    Product Photos (Unique to this listing)
                  </span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-[#1A241E] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg cursor-pointer hover:bg-[#EFF1EA] dark:hover:bg-[#24322A] font-medium text-[#121A15] dark:text-white">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload Files'}</span>
                    <input type="file" accept="image/*" multiple onChange={handleUploadFiles} className="hidden" />
                  </label>
                </div>
                <div className="flex gap-2">
                  <input
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                    placeholder="Or paste HTTPS image URL..."
                    className="flex-1 px-3 py-2 bg-white dark:bg-[#141D18] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddPhotoUrl}
                    className="px-3 py-2 bg-[#121A15] dark:bg-[#24322A] text-white rounded-lg font-medium"
                  >
                    Add Photo
                  </button>
                </div>
                {imageUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {imageUrls.map((url) => (
                      <div key={url} className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#DCE0D5] dark:border-[#24322A]">
                        <img src={url} alt="Listing preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
                          className="absolute top-0.5 right-0.5 bg-black/75 text-white rounded-full p-0.5"
                          aria-label="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block font-medium text-[#525D55] dark:text-[#A3B1A8] mb-1">
                  Description &amp; Specifications *
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Condition, dimensions, warranty, pickup / shipping details..."
                  className="w-full px-3.5 py-2.5 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
                <textarea
                  rows={2}
                  value={descriptionAm}
                  onChange={(e) => setDescriptionAm(e.target.value)}
                  placeholder="Amharic Description / የአማርኛ መግለጫ (optional — auto-filled via AI Translate)"
                  className="w-full px-3.5 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white outline-none"
                />
              </div>

              {/* Monetized Featured Placement Checkbox */}
              <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/25 space-y-2.5">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={promoteFeatured}
                    onChange={(e) => setPromoteFeatured(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-500"
                  />
                  <div className="space-y-0.5">
                    <span className="font-semibold text-[#121A15] dark:text-amber-200 inline-flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-amber-500" />
                      Promote as Featured Listing (Gold Badge &amp; Top Placement · 950 ETB / 14 days)
                    </span>
                    <p className="text-[11px] text-[#525D55] dark:text-[#C2CCC5]">
                      Pin your item above standard ads with a gold Featured badge. Pay via Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE Birr and enter your reference below.
                    </p>
                    {onOpenPaidUpgrade && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenPaidUpgrade();
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 underline hover:no-underline pt-0.5"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>View All Paid Monetization Tiers (Spotlight &amp; Pro Seller Plans) →</span>
                      </button>
                    )}
                  </div>
                </label>
                {promoteFeatured && (
                  <input
                    required={user?.role !== 'admin'}
                    value={featuredRef}
                    onChange={(e) => setFeaturedRef(e.target.value)}
                    placeholder={`Telebirr (${TELEBIRR_PAYMENT_PHONE}) / CBE Reference *`}
                    className="w-full px-3 py-2 bg-white dark:bg-[#141D18] border border-amber-300 dark:border-amber-700/60 rounded-lg text-[#121A15] dark:text-white font-mono outline-none"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 text-xs font-medium bg-[#EFF1EA] dark:bg-[#1E2A23] text-[#121A15] dark:text-white rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{submitting ? 'Submitting...' : 'Submit Listing'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
