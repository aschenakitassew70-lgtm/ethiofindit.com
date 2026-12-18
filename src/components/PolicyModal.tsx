import { HelpCircle, Mail, Phone, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import { SUPPORT_EMAIL, SUPPORT_PHONE, TELEBIRR_PAYMENT_PHONE } from '../lib/i18n';
import type { LanguageCode } from '../types/marketplace';

export type PolicyTab = 'about' | 'pricing' | 'safety' | 'help' | 'privacy' | 'terms' | 'returns';

interface PolicyModalProps {
  open: boolean;
  activeTab: PolicyTab;
  onChangeTab: (tab: PolicyTab) => void;
  onClose: () => void;
  language?: LanguageCode;
  authToken?: string | null;
  defaultName?: string;
  defaultContact?: string;
  onNotify?: (msg: string) => void;
}

export function PolicyModal({
  open,
  activeTab,
  onChangeTab,
  onClose,
  language = 'en',
  authToken,
  defaultName = '',
  defaultContact = '',
  onNotify,
}: PolicyModalProps) {
  const isAm = language === 'am';
  const [name, setName] = useState(defaultName);
  const [contact, setContact] = useState(defaultContact);
  const [subject, setSubject] = useState(
    isAm ? 'የትዕዛዝ / የክፍያ እና የደህንነት እገዛ' : 'Order / Settlement Hold Assistance'
  );
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketSent, setTicketSent] = useState(false);

  if (!open) return null;

  async function handleSupportSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/support/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({ name, contact, subject, message }),
      });
      const d = await res.json();
      if (!res.ok) {
        onNotify?.(d.error || (isAm ? 'የድጋፍ ጥያቄውን መላክ አልተቻለም።' : 'Could not submit support request.'));
        return;
      }
      setTicketSent(true);
      setMessage('');
      onNotify?.(
        isAm
          ? `የድጋፍ ጥያቄዎ ተመዝግቧል። ቢሮ፡ ${SUPPORT_PHONE} · ${SUPPORT_EMAIL}`
          : `Support request logged. Desk: ${SUPPORT_PHONE} · ${SUPPORT_EMAIL}`
      );
    } finally {
      setSubmitting(false);
    }
  }

  const tabs: ReadonlyArray<readonly [PolicyTab, string]> = [
    ['about', isAm ? 'ስለ Ethio Find It / ማረጋገጫ' : 'About & Verification'],
    ['pricing', isAm ? 'የማስታወቂያ ዋጋዎች' : 'Boost & Pricing'],
    ['safety', isAm ? 'የደህንነት መመሪያዎች' : 'Safety Rules & Scam Report'],
    ['help', isAm ? 'ድጋፍ ያግኙ' : 'Contact Support'],
    ['privacy', isAm ? 'ግላዊነት' : 'Privacy'],
    ['terms', isAm ? 'ደንቦች' : 'Terms'],
    ['returns', isAm ? 'ክፍያ እና ተመላሽ' : 'Settlement & Refunds'],
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#141D18] border border-[#E4E6DF] dark:border-[#24322A] rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E6DF] dark:border-[#24322A] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {activeTab === 'help' ? (
              <HelpCircle className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E]" />
            )}
            <h2 className="font-display text-base sm:text-lg font-semibold text-[#121A15] dark:text-white">
              {isAm
                ? 'Ethio Find It (FINDIT ETHIO) — የመረጃ፣ የደህንነት እና የድጋፍ ማዕከል'
                : 'Ethio Find It (FINDIT ETHIO) — Safety, Verification & Support Center'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAm ? 'መስኮቱን ዝጋ' : 'Close modal'}
            className="p-1.5 rounded-lg text-[#525D55] dark:text-[#A3B1A8] hover:bg-[#F2F3EE] dark:hover:bg-[#1E2A23]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 flex gap-1 bg-[#F7F7F4] dark:bg-[#0D1310] border-b border-[#E4E6DF] dark:border-[#24322A] overflow-x-auto">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeTab(key)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg border-t border-x transition-colors whitespace-nowrap shrink-0 ${
                activeTab === key
                  ? 'bg-white dark:bg-[#141D18] border-[#E4E6DF] dark:border-[#24322A] text-[#121A15] dark:text-white'
                  : 'border-transparent text-[#525D55] dark:text-[#A3B1A8] hover:text-[#121A15] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-[#353E38] dark:text-[#CBD5CE] leading-relaxed">
          {activeTab === 'about' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm
                  ? 'ስለ Ethio Find It እና የሰማያዊ "Verified Seller" ማረጋገጫ አሰራር'
                  : 'About Ethio Find It & How to Get Verified'}
              </h3>
              <p>
                {isAm
                  ? 'Ethio Find It (FINDIT ETHIO) በአዲስ አበባ እና በሁሉም የኢትዮጵያ ክልሎች የሚገኙ ታማኝ ነጋዴዎችን ከገዢዎች እና ከዓለም አቀፍ አስመጪዎች ጋር የሚያገናኝ ግልጽ ዋጋ ያለው የግብይት መድረክ ነው።'
                  : "Ethio Find It (FINDIT ETHIO) is Ethiopia's high-trust local marketplace and global export platform, built to connect Addis Ababa and regional merchants with domestic shoppers and international buyers."}
              </p>
              <div className="p-4 bg-[#EEF6FF] dark:bg-[#132133] border border-[#BFDBFE] dark:border-[#1E3A5F] rounded-xl text-xs space-y-1.5">
                <p className="font-bold text-[#1E3A8A] dark:text-[#93C5FD]">
                  {isAm
                    ? 'ሰማያዊ "Verified Seller" የታማኝነት ምልክት እንዴት ማግኘት ይቻላል?'
                    : 'How to Get the Blue "Verified Seller" Checkmark Badge'}
                </p>
                <p className="text-[#1E40AF] dark:text-[#BFDBFE]">
                  {isAm ? (
                    <>
                      1. መለያ ይፍጠሩ እና <strong>Sell / Apply</strong> የሚለውን ይክፈቱ። 2. የብሔራዊ መታወቂያ (National ID / Kebele ID) ወይም የንግድ ፈቃድ ያስገቡ። 3. ስልክዎን ያረጋግጡ ወይም በቴሌግራም <strong>@EthioFindItSupport</strong> (ወይም በስልክ <strong>{SUPPORT_PHONE}</strong>) ያናግሩን። አስተዳዳሪው ሲያጸድቀው ሁሉም ማስታወቂያዎችዎ ሰማያዊ ማረጋገጫ ይኖራቸዋል።
                    </>
                  ) : (
                    <>
                      1. Register your account and open the <strong>Sell / Apply</strong> portal.{' '}
                      2. Submit your Ethiopian National ID / Kebele ID or Business Trade License.{' '}
                      3. Confirm your phone number or message <strong>@EthioFindItSupport</strong> on Telegram (or call <strong>{SUPPORT_PHONE}</strong>). Once approved by Admin, every listing carries the blue Verified Seller badge.
                    </>
                  )}
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1">
                  <p className="font-semibold text-[#121A15] dark:text-white">
                    {isAm ? 'የሀገር ውስጥ ግብይት' : 'Local Ethiopian Commerce'}
                  </p>
                  <p className="text-[#525D55] dark:text-[#A3B1A8]">
                    {isAm
                      ? 'በቦሌ፣ ፒያሳ፣ አርባምንጭ፣ ሀዋሳ፣ አዳማ እና ባህር ዳር በቴሌብር፣ በCBE ብር ወይም ሲደርስ በጥሬ ገንዘብ (COD) መክፈል ይቻላል።'
                      : 'Instant Telebirr, CBE Birr, and Cash-on-Delivery workflows across Bole, Piassa, Arba Minch, Hawassa, Adama, and Bahir Dar.'}
                  </p>
                </div>
                <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1">
                  <p className="font-semibold text-[#121A15] dark:text-white">
                    {isAm ? 'ዓለም አቀፍ ኤክስፖርት እና ዳያስፖራ' : 'Global Export & Diaspora Trade'}
                  </p>
                  <p className="text-[#525D55] dark:text-[#A3B1A8]">
                    {isAm
                      ? 'ለይርጋጨፌ ቡና፣ በእጅ የተሸመኑ ጨርቆች እና የጅምላ ትዕዛዞች በETB እና USD ዋጋ እና ቀጥተኛ የኤክስፖርት ጥያቄ አለን።'
                      : 'Dual ETB and USD pricing with international shipping inquiry forms for single-origin coffee, handwoven textiles, and wholesale orders.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pricing' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm
                  ? 'የሻጮች ክፍያ፣ የአባልነት ፓኬጆች እና ማስታወቂያ ማሳደጊያ'
                  : 'Seller Pricing, Subscriptions & Listing Boosts'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1.5">
                  <p className="font-semibold text-[#121A15] dark:text-white">
                    {isAm ? 'መነሻ (ነፃ)' : 'Starter (Free)'}
                  </p>
                  <p className="font-mono text-base font-bold text-[#275A39] dark:text-[#D8FF3E]">0 ETB / mo</p>
                  <p className="text-[#525D55] dark:text-[#A3B1A8]">
                    {isAm
                      ? 'እስከ 5 ንቁ ማስታወቂያዎች (21 ቀን ቆይታ)፣ ከገዢዎች ጋር ቀጥታ ውይይት እና የክፍያ ጥበቃ።'
                      : 'Up to 5 active listings (21-day cycle), direct buyer chat, and verified delivery payouts.'}
                  </p>
                </div>
                <div className="p-4 bg-[#FAFFE6] dark:bg-[#192616] border border-[#C5D86D] dark:border-[#39552D] rounded-xl space-y-1.5">
                  <p className="font-semibold text-[#121A15] dark:text-white">
                    {isAm ? 'ፕሮፌሽናል' : 'Professional'}
                  </p>
                  <p className="font-mono text-base font-bold text-[#121A15] dark:text-[#D8FF3E]">1,500 ETB / mo</p>
                  <p className="text-[#424B45] dark:text-[#CBD5CE]">
                    {isAm
                      ? 'እስከ 50 ማስታወቂያዎች፣ የCSV/JSON ጅምላ ጭነት እና የሽያጭ ትንታኔ።'
                      : 'Up to 50 listings, Bulk CSV/JSON import, and lead conversion analytics.'}
                  </p>
                </div>
                <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl space-y-1.5">
                  <p className="font-semibold text-[#121A15] dark:text-white">
                    {isAm ? 'ቢዝነስ ኤክስፖርት' : 'Business Export'}
                  </p>
                  <p className="font-mono text-base font-bold text-[#275A39] dark:text-[#D8FF3E]">4,500 ETB / mo</p>
                  <p className="text-[#525D55] dark:text-[#A3B1A8]">
                    {isAm
                      ? 'ያልተገደበ ማስታወቂያዎች፣ የB2B ጅምላ ቅድሚያ እና ዓለም አቀፍ ድጋፍ።'
                      : 'Unlimited listings, wholesale RFQ priority, and verified export support.'}
                  </p>
                </div>
              </div>
              <div className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#E4E6DF] dark:border-[#24322A] rounded-xl text-xs space-y-1.5">
                <p className="font-semibold text-[#121A15] dark:text-white">
                  {isAm ? 'የተመረጠ ማስታወቂያ (Boost Packages — 14 ቀናት)' : 'Featured Advertising & Boost Packages (14 Days)'}
                </p>
                <p className="text-[#525D55] dark:text-[#A3B1A8]">
                  {isAm ? (
                    <>
                      <strong>Gold Featured Listing:</strong> 600–950 ETB (የወርቅ ባጅ እና የፍለጋ ቅድሚያ) ·{' '}
                      <strong>Top-of-Category Boost:</strong> 1,200 ETB ·{' '}
                      <strong>Verified Seller Checkmark:</strong> 1,500 ETB። ክፍያ በቴሌብር ({TELEBIRR_PAYMENT_PHONE}) ወይም CBE ይፈጸማል።
                    </>
                  ) : (
                    <>
                      <strong>Gold Featured Listing:</strong> 600–950 ETB (Gold badge + prominent search placement) ·{' '}
                      <strong>Top-of-Category Boost:</strong> 1,200 ETB ·{' '}
                      <strong>Verified Seller Checkmark:</strong> 1,500 ETB. Pay via Telebirr ({TELEBIRR_PAYMENT_PHONE}) / CBE or Seller Wallet.
                    </>
                  )}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'safety' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm ? 'የገዢዎች የደህንነት መመሪያዎች እና ማጭበርበር ሪፖርት' : 'Buyer Safety Rules & How to Report a Scam'}
              </h3>
              <ul className="list-disc list-inside space-y-2 text-xs">
                <li>
                  <strong>{isAm ? 'ከመክፈልዎ በፊት እቃውን ይመልከቱ፡' : 'Inspect Before Paying:'}</strong>{' '}
                  {isAm
                    ? 'ከሻጩ ጋር ህዝብ በሚበዛባቸው ብርሃናማ ቦታዎች (ለምሳሌ የቦሌ የገበያ ማዕከላት ወይም ባንክ አካባቢ) ተገናኝተው እቃውን በደንብ ካዩ በኋላ ይክፈሉ።'
                    : 'Meet sellers in busy, well-lit public places (such as Bole shopping centers or bank branches) and inspect the item thoroughly before transferring money.'}
                </li>
                <li>
                  <strong>{isAm ? 'ሰማያዊ "Verified Seller" ምልክቱን ይመልከቱ፡' : 'Look for the Blue Verified Seller Badge:'}</strong>{' '}
                  {isAm
                    ? 'ሰማያዊ ማረጋገጫ ያላቸው ሻጮች መታወቂያ ወይም የንግድ ፈቃድ ለአስተዳደር አቅርበው የተረጋገጡ ናቸው።'
                    : 'Sellers carrying the blue Verified Seller checkmark have submitted business/identity documentation reviewed by Admin.'}
                </li>
                <li>
                  <strong>{isAm ? 'ዋስትና ያለው የEscrow ክፍያ ይጠቀሙ፡' : 'Use Verified Checkout & Escrow:'}</strong>{' '}
                  {isAm
                    ? 'በመድረኩ በኩል የሚፈጸሙ ክፍያዎች እቃው እጅዎ መድረሱን እስኪያረጋግጡ ድረስ በአስተማማኝ ዋስትና (Escrow) ውስጥ ይቆያሉ።'
                    : 'Paid checkout orders keep seller wallet settlements on hold until you confirm delivery of your item (or use Cash on Delivery).'}
                </li>
                <li>
                  <strong>{isAm ? 'ላልተረጋገጡ ሰዎች ቅድመ ክፍያ አይላኩ፡' : 'Never Send Pre-Payments to Unverified Strangers:'}</strong>{' '}
                  {isAm
                    ? 'ከፍተኛ ዋጋ ያላቸውን እቃዎች በአካል ሳያዩ ወይም በEscrow ጥበቃ ስር ሳይሆኑ "የማድረሻ ቀብድ" በስልክ አይላኩ።'
                    : 'Avoid sending "delivery deposits" before seeing high-value items unless protected inside Feresegna Escrow.'}
                </li>
                <li>
                  <strong>{isAm ? 'አጠራጣሪ ማስታወቂያ ወዲያውኑ ሪፖርት ያድርጉ፡' : 'Report a Scam Immediately:'}</strong>{' '}
                  {isAm ? (
                    <>
                      አጠራጣሪ ሻጮችን በ"ድጋፍ ያግኙ" በኩል፣ በቴሌግራም <strong>@EthioFindItSupport</strong> ወይም በስልክ <strong>{SUPPORT_PHONE}</strong> ያሳውቁን።
                    </>
                  ) : (
                    <>
                      Report suspicious ads via &ldquo;Contact Support&rdquo;, message <strong>@EthioFindItSupport</strong> on Telegram, or call <strong>{SUPPORT_PHONE}</strong>.
                    </>
                  )}
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'help' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <a
                  href={`tel:${SUPPORT_PHONE}`}
                  className="p-4 bg-[#F2F9EC] dark:bg-[#192616] border border-[#C6E6AE] dark:border-[#35532B] rounded-xl flex items-center gap-3 hover:border-[#275A39]"
                >
                  <Phone className="w-5 h-5 text-[#275A39] dark:text-[#D8FF3E] shrink-0" />
                  <div>
                    <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">
                      {isAm ? `የድጋፍ ስልክ እና ቴሌብር (${TELEBIRR_PAYMENT_PHONE})` : `Official Support Phone & Telebirr (${TELEBIRR_PAYMENT_PHONE})`}
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#121A15] dark:text-white">
                      {SUPPORT_PHONE} · Telebirr: {TELEBIRR_PAYMENT_PHONE}
                    </p>
                  </div>
                </a>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="p-4 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-xl flex items-center gap-3 hover:border-[#121A15]"
                >
                  <Mail className="w-5 h-5 text-[#121A15] dark:text-[#D8FF3E] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-[#525D55] dark:text-[#A3B1A8]">
                      {isAm ? 'ይፋዊ የድጋፍ ኢሜይል' : 'Official Support Email'}
                    </p>
                    <p className="font-mono text-xs sm:text-sm font-semibold text-[#121A15] dark:text-white truncate">
                      {SUPPORT_EMAIL}
                    </p>
                  </div>
                </a>
              </div>

              <form onSubmit={handleSupportSubmit} className="space-y-3 border border-[#E4E6DF] dark:border-[#24322A] rounded-xl p-4">
                <h3 className="font-display text-sm font-semibold text-[#121A15] dark:text-white">
                  {isAm ? 'የድጋፍ መልእክት ይላኩ (ወይም አጠራጣሪ ጉዳይ ሪፖርት ያድርጉ)' : 'Send a Support Ticket or Scam Report'}
                </h3>
                {ticketSent && (
                  <p className="p-2.5 bg-[#E8F5E9] dark:bg-[#192D1E] border border-[#A5D6A7] dark:border-[#2F5938] text-[#1B5E20] dark:text-[#A7F3D0] rounded-lg text-xs">
                    {isAm
                      ? `ጥያቄዎ ለድጋፍ ቡድናችን (${SUPPORT_PHONE} / ${SUPPORT_EMAIL}) ተልኳል።`
                      : `Your support ticket was logged with our support contacts (${SUPPORT_PHONE} / ${SUPPORT_EMAIL}).`}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={isAm ? 'ሙሉ ስምዎ *' : 'Your Name *'}
                    className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <input
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder={isAm ? 'ስልክ ቁጥር ወይም ኢሜይል *' : 'Your Phone or Email *'}
                    className="px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={isAm ? 'ርዕስ' : 'Subject'}
                    className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                  <textarea
                    required
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={
                      isAm
                        ? 'ስለ ትዕዛዝዎ፣ የሻጭ ማረጋገጫ ወይም ሪፖርት ስለሚያደርጉት ማስታወቂያ ይጻፉ...'
                        : 'Describe your order, settlement hold, seller verification, or report...'
                    }
                    className="sm:col-span-2 px-3 py-2 bg-[#F7F7F4] dark:bg-[#0D1310] border border-[#DCE0D5] dark:border-[#24322A] rounded-lg text-[#121A15] dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-[#121A15] dark:bg-[#D8FF3E] text-white dark:text-[#121A15] rounded-lg hover:opacity-95 disabled:opacity-50"
                >
                  {submitting
                    ? isAm
                      ? 'በመላክ ላይ...'
                      : 'Sending...'
                    : isAm
                      ? 'ጥያቄውን ላክ'
                      : 'Submit Support Request'}
                </button>
              </form>
            </div>
          )}

          {activeTab === 'privacy' && (
            <>
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm ? 'የግላዊነት ፖሊሲ' : 'Privacy Policy'}
              </h3>
              <p>
                {isAm
                  ? 'Ethio Find It (FINDIT ETHIO) በኢትዮጵያና በዓለም አቀፍ ደረጃ ገዢዎችን እና ሻጮችን ለማገናኘት አስፈላጊ የሆነውን የመለያ እና የትዕዛዝ መረጃ ብቻ ይሰበስባል።'
                  : 'Ethio Find It (FINDIT ETHIO) collects only the account, storefront, delivery, and order metadata needed to connect buyers and independent sellers across Ethiopia and worldwide.'}
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs">
                <li>
                  <strong>{isAm ? 'የገዢ መረጃ፡' : 'Buyer Data:'}</strong>{' '}
                  {isAm
                    ? `የስልክ እና የማድረሻ አድራሻ መረጃ ትዕዛዝዎን ለሚያደርሰው ሻጭ እና ለድጋፍ ቡድኑ (${SUPPORT_PHONE}) ብቻ ይጋራል።`
                    : `Contact details and delivery addresses are shared solely with the seller fulfilling your order and support desk (${SUPPORT_PHONE} · ${SUPPORT_EMAIL}).`}
                </li>
                <li>
                  <strong>{isAm ? 'የሻጭ ማረጋገጫ፡' : 'Seller Verification:'}</strong>{' '}
                  {isAm
                    ? 'የሚቀርቡ የማረጋገጫ ሰነዶች ለገበያው ደህንነት እና ለአስተዳደር ማረጋገጫ ብቻ ይውላሉ።'
                    : 'Submitted verification records are used strictly for marketplace safety and administrator approval.'}
                </li>
                <li>
                  <strong>{isAm ? 'የደህንነት ጥበቃ፡' : 'Session Security:'}</strong>{' '}
                  {isAm
                    ? 'የይለፍ ቃሎች በሰርቨር ላይ በምስጠራ (hashed) ይቀመጣሉ።'
                    : 'Passwords are salted and hashed server-side; bearer tokens expire automatically.'}
                </li>
              </ul>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm ? 'የአገልግሎት ደንቦች' : 'Marketplace Terms of Service'}
              </h3>
              <p>
                {isAm
                  ? 'Ethio Find It (FINDIT ETHIO) ነጋዴዎችን፣ ጅምላ ሻጮችን እና ገዢዎችን ግልጽ ዋጋ ባለው መድረክ ያገናኛል።'
                  : 'Ethio Find It (FINDIT ETHIO) connects independent sellers and buyers across retail e-commerce, B2B wholesale, and local classifieds.'}
              </p>
              <ul className="list-disc list-inside space-y-1.5 text-xs">
                <li>
                  <strong>{isAm ? 'እውነተኛ ዋጋ እና 21 ቀን ቆይታ፡' : 'Upfront Pricing & 21-Day Freshness:'}</strong>{' '}
                  {isAm
                    ? 'ሁሉም ማስታወቂያዎች ግልጽ የሆነ የETB ዋጋ ማሳየት አለባቸው፤ ከ21 ቀናት በኋላ በራሳቸው ያልቃሉ (በ1-ክሊክ ማደስ ይቻላል)።'
                    : 'All listings must show an upfront ETB price greater than 0 and auto-expire every 21 days unless renewed by the seller.'}
                </li>
                <li>
                  <strong>{isAm ? 'የአስተዳደር ቁጥጥር፡' : 'Admin Moderation:'}</strong>{' '}
                  {isAm
                    ? 'አዲስ ሱቆችና ማስታወቂያዎች ለሕዝብ ከመታየታቸው በፊት ይገመገማሉ።'
                    : 'New seller storefronts and product listings undergo administrator review before going live.'}
                </li>
                <li>
                  <strong>{isAm ? 'የEscrow ክፍያ እና ኮሚሽን፡' : 'Delivery Settlement Hold & Split Commissions:'}</strong>{' '}
                  {isAm
                    ? 'የተከፈሉ ትዕዛዞች እቃው መድረሱ እስኪረጋገጥ ድረስ በዋስትና (Escrow) ይቀመጣሉ።'
                    : 'Verified paid order balances remain in a seller settlement hold until delivery confirmation, with category commissions deducted upon payout release.'}
                </li>
              </ul>
            </>
          )}

          {activeTab === 'returns' && (
            <>
              <h3 className="font-display text-base font-semibold text-[#121A15] dark:text-white">
                {isAm ? 'የክፍያ ማስለቀቂያ እና የተመላሽ ገንዘብ ፖሊሲ' : 'Settlement Hold, Return & Refund Policy'}
              </h3>
              <ul className="list-disc list-inside space-y-1.5 text-xs">
                <li>
                  <strong>{isAm ? 'ሲደርስ ክፍያ መልቀቅ፡' : 'Payout Release on Delivery:'}</strong>{' '}
                  {isAm
                    ? 'ትዕዛዝዎ በትክክል እንደደረሰ ከመለያዎ (Account Portal) ላይ ያረጋግጡ።'
                    : 'Confirm delivery from your Account Portal once your order arrives intact.'}
                </li>
                <li>
                  <strong>{isAm ? 'የ7 ቀን የቅሬታ ጊዜ፡' : '7-Day Dispute Window:'}</strong>{' '}
                  {isAm
                    ? `የተበላሸ ወይም የተሳሳተ እቃ ከደረሰ በ7 ቀን ውስጥ በስልክ (${SUPPORT_PHONE}) ወይም በኢሜይል (${SUPPORT_EMAIL}) ያሳውቁ።`
                    : `Report damaged or mismatched items within 7 days via Account Portal, phone (${SUPPORT_PHONE}), or email (${SUPPORT_EMAIL}).`}
                </li>
                <li>
                  <strong>{isAm ? 'የተመላሽ ገንዘብ ማስተካከያ፡' : 'Refund Reconciliation:'}</strong>{' '}
                  {isAm
                    ? 'የጸደቁ የተመላሽ ገንዘብ ጥያቄዎች የEscrow ክፍያውን በቀጥታ ይመልሳሉ።'
                    : 'Approved refunds for paid orders restore inventory and reverse seller settlement holds automatically.'}
                </li>
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
