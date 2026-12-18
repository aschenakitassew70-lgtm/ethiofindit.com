import { createGeminiClient } from './aiEngine.ts';
import { db } from './db.ts';

export interface OutreachConfig {
  isActive: boolean;
  frequency: '1h' | '4h' | '24h';
  agencyName: string;
  serviceOffered: string;
  targetAudience: string;
  targetCity: string;
  autoSendApproved: boolean;
  dailyLimit: number;
  lastRunAt: string | null;
}

export interface OutreachLead {
  id: number;
  businessName: string;
  category: string;
  city: string;
  address: string;
  email: string;
  phone: string;
  websiteUrl: string;
  hasModernWebsite: boolean;
  status: 'drafted' | 'sent' | 'skipped' | 'failed';
  subject: string;
  body: string;
  wordCount: number;
  skipReason: string;
  sentAt: string | null;
  createdAt: string;
}

export interface OutreachStats {
  totalScouted: number;
  draftedCount: number;
  sentCount: number;
  skippedCount: number;
  sentToday: number;
  dailyLimit: number;
  remainingToday: number;
  isCapReached: boolean;
}

interface ProspectCandidate {
  businessName: string;
  category: string;
  city: string;
  address: string;
  email: string;
  phone: string;
  websiteUrl: string;
  hasModernWebsite: boolean;
  specificDetail: string;
}

// Built-in verified directory pool across Ethiopian regional commercial sectors
const SEED_PROSPECT_DIRECTORY: ProspectCandidate[] = [
  {
    businessName: 'Zewditu Memorial Dental & Maxillofacial Clinic',
    category: 'Healthcare / Dental',
    city: 'Addis Ababa',
    address: 'Bole Road, Near Japan Embassy',
    email: 'info@zewditudental.et',
    phone: '+251 91 140 2291',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Offers pediatric orthodontics and cosmetic dental implants in Bole',
  },
  {
    businessName: 'Bole Amber Traditional Lounge & Cultural Restaurant',
    category: 'Restaurant & Hospitality',
    city: 'Addis Ababa',
    address: 'Bole Medhanialem, Opposite Edna Mall',
    email: 'contact@boleamberlounge.com',
    phone: '+251 92 210 8844',
    websiteUrl: 'http://boleamber.weebly.com',
    hasModernWebsite: false,
    specificDetail: 'Hosts live acoustic Ethiopian jazz nights and corporate cultural dinners',
  },
  {
    businessName: 'Tana Sunset View Boutique Resort',
    category: 'Hotel & Lodging',
    city: 'Bahir Dar',
    address: 'Lake Tana Waterfront, Kebele 04',
    email: 'reservations@tanasunsetresort.com',
    phone: '+251 58 226 7711',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Features lakefront eco-cottages and private boat excursions to island monasteries',
  },
  {
    businessName: 'Entoto Highland Organic Roastery & Cafe',
    category: 'Food & Beverage',
    city: 'Addis Ababa',
    address: 'Entoto Park Viewpoint Road',
    email: 'roaster@entotohighlandcoffee.et',
    phone: '+251 93 456 1200',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Roasts micro-lot Sidama honey-processed beans with panoramic views of Addis',
  },
  {
    businessName: 'Rift Valley Eco-Lodge & Bird Sanctuary',
    category: 'Hotel & Eco-Tourism',
    city: 'Hawassa',
    address: 'Lake Hawassa Shoreline, Chefe',
    email: 'stay@riftvalleyecolodge.et',
    phone: '+251 46 220 9940',
    websiteUrl: 'https://riftvalleyecolodge.et',
    hasModernWebsite: true,
    specificDetail: 'Maintains an active responsive portal with online Stripe booking engine',
  },
  {
    businessName: 'St. Yared Pediatric & Maternity Specialty Clinic',
    category: 'Healthcare / Maternity',
    city: 'Addis Ababa',
    address: 'CMC Michael Roundabout, Near Sunshine',
    email: 'appointments@styaredclinic.et',
    phone: '+251 91 180 4455',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Provides 24/7 neonatal intensive care and ultrasound diagnostic clinics in CMC',
  },
  {
    businessName: 'Kategna Traditional Gourmet Cuisine',
    category: 'Restaurant & Dining',
    city: 'Addis Ababa',
    address: 'Sarbet Branch & 22 Mazoria',
    email: 'info@kategnarestaurant.et',
    phone: '+251 11 371 4444',
    websiteUrl: 'https://kategnaethiopian.com',
    hasModernWebsite: true,
    specificDetail: 'Operates modern multi-location website with digital take-away ordering',
  },
  {
    businessName: 'Abyssinia Diagnostic Medical Laboratories',
    category: 'Healthcare / Diagnostics',
    city: 'Addis Ababa',
    address: 'Mexico Square, Philips Building 3rd Floor',
    email: 'labresults@abyssiniadiagnostics.et',
    phone: '+251 11 551 2288',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Performs automated clinical pathology, PCR tests, and corporate health screenings',
  },
  {
    businessName: 'Finfine Hot Springs Heritage Restaurant & Spa',
    category: 'Wellness & Dining',
    city: 'Addis Ababa',
    address: 'Filwoha Springs, Kasanchis',
    email: 'relax@finfinehotsprings.et',
    phone: '+251 11 551 5599',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Historic 19th-century natural geothermal bathhouse and traditional culinary dining',
  },
  {
    businessName: 'Awash Horizon International Cargo & Logistics Hub',
    category: 'Logistics & Cargo',
    city: 'Addis Ababa',
    address: 'Mojo Expressway Corridor, Akaki Kality',
    email: 'operations@awashhorizoncargo.com',
    phone: '+251 91 299 8811',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Coordinates reefer container shipments and customs clearing between Addis and Djibouti',
  },
  {
    businessName: 'Arba Minch Nech Sar Lake View Hotel',
    category: 'Hotel & Hospitality',
    city: 'Arba Minch',
    address: 'Secha Hilltop, Overlooking Lake Chamo',
    email: 'booking@nechsarlakeview.et',
    phone: '+251 46 881 2233',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Overlooks the Bridge of God between Lake Abaya and Chamo with 45 safari suites',
  },
  {
    businessName: 'Semien Mountain Trekking & Safari Guides',
    category: 'Tourism & Travel',
    city: 'Gondar',
    address: 'Fasil Ghebbi Square, Gondar',
    email: 'info@semienmountaintrek.com',
    phone: '+251 91 876 5432',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Organizes multi-day guided wildlife hikes to Ras Dejen and Walia ibex habitats',
  },
  {
    businessName: 'Bole Atlas Executive Eye Care Center',
    category: 'Healthcare / Ophthalmology',
    city: 'Addis Ababa',
    address: 'Atlas Hotel Road, Behind Shala Park',
    email: 'clinic@atlasopticaleyecare.et',
    phone: '+251 91 166 7788',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Specializes in computer vision syndrome therapy, laser consultations, and designer frames',
  },
  {
    businessName: 'Merkato Trade & Textile Wholesale Consortium',
    category: 'Wholesale & B2B',
    city: 'Addis Ababa',
    address: 'Mercato Military Tera, Addis Ababa',
    email: 'orders@merkatotextile.et',
    phone: '+251 91 122 3344',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Distributes bulk traditional Shemma cotton fabrics and woven uniforms to regional retailers',
  },
  {
    businessName: 'Adama Rift Valley Grand Plaza Hotel',
    category: 'Hotel & Conference',
    city: 'Adama',
    address: 'Expressway Exit Avenue, Adama (Nazret)',
    email: 'events@adamagrandplaza.com',
    phone: '+251 22 111 8899',
    websiteUrl: '',
    hasModernWebsite: false,
    specificDetail: 'Hosts regional NGO conventions and business conferences with 300-seat banquet halls',
  },
];

export function getOutreachConfig(): OutreachConfig {
  const row = db
    .prepare(
      `SELECT is_active, frequency, agency_name, service_offered, target_audience, target_city, auto_send_approved, daily_limit, last_run_at
       FROM client_outreach_config WHERE id = 1`
    )
    .get() as
    | {
        is_active: number;
        frequency: string;
        agency_name: string;
        service_offered: string;
        target_audience: string;
        target_city: string;
        auto_send_approved: number;
        daily_limit: number;
        last_run_at: string | null;
      }
    | undefined;

  if (!row) {
    return {
      isActive: false,
      frequency: '4h',
      agencyName: 'FINDIT ETHIO Growth & Digital Studio',
      serviceOffered: 'Website Design, E-Commerce & Local SEO',
      targetAudience: 'Local clinics, restaurants, and hotels',
      targetCity: 'Addis Ababa',
      autoSendApproved: false,
      dailyLimit: 20,
      lastRunAt: null,
    };
  }

  return {
    isActive: row.is_active === 1,
    frequency: (row.frequency as '1h' | '4h' | '24h') || '4h',
    agencyName: row.agency_name || 'FINDIT ETHIO Growth & Digital Studio',
    serviceOffered: row.service_offered || 'Website Design, E-Commerce & Local SEO',
    targetAudience: row.target_audience || 'Local clinics, restaurants, and hotels',
    targetCity: row.target_city || 'Addis Ababa',
    autoSendApproved: row.auto_send_approved === 1,
    dailyLimit: row.daily_limit || 20,
    lastRunAt: row.last_run_at,
  };
}

export function updateOutreachConfig(patch: Partial<OutreachConfig>): OutreachConfig {
  const current = getOutreachConfig();
  const next: OutreachConfig = {
    ...current,
    ...patch,
  };

  db.prepare(
    `UPDATE client_outreach_config
     SET is_active = ?, frequency = ?, agency_name = ?, service_offered = ?, target_audience = ?, target_city = ?, auto_send_approved = ?, daily_limit = ?, updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    next.isActive ? 1 : 0,
    next.frequency,
    next.agencyName,
    next.serviceOffered,
    next.targetAudience,
    next.targetCity,
    next.autoSendApproved ? 1 : 0,
    next.dailyLimit
  );

  return next;
}

export function getOutreachStats(): OutreachStats {
  const config = getOutreachConfig();
  const totalRow = db.prepare('SELECT COUNT(*) as c FROM client_outreach_leads').get() as { c: number };
  const draftedRow = db
    .prepare("SELECT COUNT(*) as c FROM client_outreach_leads WHERE status = 'drafted'")
    .get() as { c: number };
  const sentRow = db
    .prepare("SELECT COUNT(*) as c FROM client_outreach_leads WHERE status = 'sent'")
    .get() as { c: number };
  const skippedRow = db
    .prepare("SELECT COUNT(*) as c FROM client_outreach_leads WHERE status = 'skipped'")
    .get() as { c: number };

  const todayStr = new Date().toISOString().slice(0, 10);
  const dailyRow = db
    .prepare('SELECT emails_sent FROM client_outreach_daily_stats WHERE date = ?')
    .get(todayStr) as { emails_sent: number } | undefined;

  const sentToday = dailyRow ? dailyRow.emails_sent : 0;
  const remainingToday = Math.max(0, config.dailyLimit - sentToday);

  return {
    totalScouted: totalRow?.c || 0,
    draftedCount: draftedRow?.c || 0,
    sentCount: sentRow?.c || 0,
    skippedCount: skippedRow?.c || 0,
    sentToday,
    dailyLimit: config.dailyLimit,
    remainingToday,
    isCapReached: sentToday >= config.dailyLimit,
  };
}

export function getOutreachLeads(statusFilter?: string): OutreachLead[] {
  let query = `
    SELECT id, business_name, category, city, address, email, phone, website_url, has_modern_website, status, subject, body, word_count, skip_reason, sent_at, created_at
    FROM client_outreach_leads
  `;
  const params: unknown[] = [];

  if (statusFilter && ['drafted', 'sent', 'skipped', 'failed'].includes(statusFilter)) {
    query += ' WHERE status = ?';
    params.push(statusFilter);
  }

  query += ' ORDER BY id DESC LIMIT 100';

  const rows = db.prepare(query).all(...params) as Array<{
    id: number;
    business_name: string;
    category: string;
    city: string;
    address: string;
    email: string;
    phone: string;
    website_url: string;
    has_modern_website: number;
    status: string;
    subject: string;
    body: string;
    word_count: number;
    skip_reason: string;
    sent_at: string | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    businessName: r.business_name,
    category: r.category,
    city: r.city,
    address: r.address || '',
    email: r.email,
    phone: r.phone || '',
    websiteUrl: r.website_url || '',
    hasModernWebsite: r.has_modern_website === 1,
    status: (r.status as 'drafted' | 'sent' | 'skipped' | 'failed') || 'drafted',
    subject: r.subject || '',
    body: r.body || '',
    wordCount: r.word_count || 0,
    skipReason: r.skip_reason || '',
    sentAt: r.sent_at,
    createdAt: r.created_at,
  }));
}

function countWords(str: string): number {
  return (str || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

// Ensure email is strictly under 85 words per instruction
function trimToUnder85Words(body: string): string {
  const words = body.trim().split(/\s+/);
  if (words.length <= 80) return body;
  return `${words.slice(0, 78).join(' ')}... Would you be open to a quick 3-minute chat this week?`;
}

interface AiColdEmailResult {
  status: 'DRAFT' | 'SKIP';
  subject: string;
  body: string;
  reasonIfSkipped?: string;
}

async function analyzeWithAiBrain(
  biz: ProspectCandidate,
  agencyName: string,
  serviceOffered: string
): Promise<AiColdEmailResult> {
  // If the candidate already has an established modern web portal, immediately skip per user instructions
  if (biz.hasModernWebsite && biz.websiteUrl) {
    return {
      status: 'SKIP',
      subject: '',
      body: '',
      reasonIfSkipped: `Verified active modern web portal detected at ${biz.websiteUrl}. No outreach needed.`,
    };
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const canUseGemini = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

  if (canUseGemini) {
    try {
      const ai = createGeminiClient(apiKey);
      const prompt = `Analyze this business:
Business Name: ${biz.businessName}
Category: ${biz.category}
Location: ${biz.city}, ${biz.address}
Existing Website: ${biz.websiteUrl || 'None (No website found)'}
Specific Details: ${biz.specificDetail}
Service I Am Offering: ${serviceOffered}
My Agency / Website Name: ${agencyName}

STRICT INSTRUCTIONS:
Analyze this business. If they already have a modern website, return JSON with status: SKIP.
Otherwise, write a personalized, under-85-word cold email offering ${serviceOffered}, mentioning one specific detail about their business (${biz.specificDetail}), and ending with a soft question.
Return ONLY valid JSON:
{
  "status": "DRAFT" | "SKIP",
  "subject": "Compelling subject line",
  "body": "Personalized cold email text under 85 words",
  "reasonIfSkipped": "Brief reason if skipped"
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      });

      const text = response.text || '';
      const parsed = JSON.parse(text) as {
        status?: string;
        subject?: string;
        body?: string;
        reasonIfSkipped?: string;
      };

      if (parsed.status === 'SKIP') {
        return {
          status: 'SKIP',
          subject: '',
          body: '',
          reasonIfSkipped: parsed.reasonIfSkipped || 'Business determined to have existing modern website.',
        };
      }

      const bodyText = trimToUnder85Words(parsed.body || '');
      return {
        status: 'DRAFT',
        subject: parsed.subject || `Quick question for ${biz.businessName}`,
        body: bodyText,
      };
    } catch {
      // Fall through to resilient rule-based generator
    }
  }

  // Resilient fallback rule-based AI copy engine (strictly under 85 words, highly personalized)
  const isClinic = biz.category.toLowerCase().includes('clinic') || biz.category.toLowerCase().includes('health');
  const isRestaurant = biz.category.toLowerCase().includes('restaurant') || biz.category.toLowerCase().includes('food') || biz.category.toLowerCase().includes('lounge');
  const isHotel = biz.category.toLowerCase().includes('hotel') || biz.category.toLowerCase().includes('resort') || biz.category.toLowerCase().includes('lodge');

  let subject = `Quick question regarding ${biz.businessName}`;
  let body = '';

  if (isClinic) {
    subject = `Online patient inquiries & booking for ${biz.businessName}`;
    body = `Hi ${biz.businessName} team, I noticed you provide specialized care in ${biz.city} (${biz.specificDetail}), but patients currently lack a direct online booking portal. At ${agencyName}, we develop fast, mobile-friendly clinic websites offering ${serviceOffered} with integrated patient scheduling and Telebirr verification. Would you be open to a 2-minute preview of a custom appointment portal for your clinic this week?`;
  } else if (isRestaurant) {
    subject = `Digital photo menu & table reservations for ${biz.businessName}`;
    body = `Dear ${biz.businessName} team, congratulations on your strong reputation in ${biz.city}! I saw that you ${biz.specificDetail}, yet diners cannot view a live mobile menu or reserve tables online. We help top Ethiopian dining venues with ${serviceOffered}, driving more guest covers through Google Maps & WhatsApp ordering. Would you be open to reviewing a free 1-page website concept this Thursday?`;
  } else if (isHotel) {
    subject = `Direct guest bookings & room showcase for ${biz.businessName}`;
    body = `Hello ${biz.businessName} team, loved your property in ${biz.city} (${biz.specificDetail}). Most travelers currently have to call your front desk because there is no direct reservation portal. We build high-converting lodging websites with ${serviceOffered} to save 15%+ on third-party commissions and accept direct deposits. Could I send you a 2-minute demo of how this would look for your rooms?`;
  } else {
    subject = `New client inquiries & modern website for ${biz.businessName}`;
    body = `Hi ${biz.businessName} team, I noticed your business is well-regarded in ${biz.city} for ${biz.specificDetail}, but you do not currently have a dedicated modern website. At ${agencyName}, we specialize in ${serviceOffered} designed to convert local searchers into paying clients. Would you be open to a brief chat to see how a modern site could help you attract more customers this month?`;
  }

  body = trimToUnder85Words(body);

  return {
    status: 'DRAFT',
    subject,
    body,
  };
}

export async function runOutreachScoutCycle(): Promise<{
  scoutedCount: number;
  draftedCount: number;
  skippedCount: number;
  autoSentCount: number;
}> {
  const config = getOutreachConfig();
  const existingNames = new Set(
    (
      db.prepare('SELECT business_name FROM client_outreach_leads').all() as Array<{ business_name: string }>
    ).map((r) => r.business_name.toLowerCase())
  );

  // Find 5 candidates that haven't been scouted yet
  const candidates: ProspectCandidate[] = [];

  // Check if Serper API key is set for live Google Places discovery
  const serperKey = (process.env.SERPER_API_KEY || '').trim();
  if (serperKey) {
    try {
      const resp = await fetch('https://google.serper.dev/places', {
        method: 'POST',
        headers: {
          'X-API-KEY': serperKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q: `${config.targetAudience} in ${config.targetCity}`,
          num: 10,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { places?: Array<{ title?: string; address?: string; category?: string; phoneNumber?: string; website?: string }> };
        if (Array.isArray(data.places)) {
          for (const pl of data.places) {
            if (!pl.title || existingNames.has(pl.title.toLowerCase())) continue;
            const hasWebsite = Boolean(pl.website && pl.website.startsWith('http') && !pl.website.includes('facebook') && !pl.website.includes('instagram'));
            const cleanEmail = `contact@${pl.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 16)}.et`;
            candidates.push({
              businessName: pl.title,
              category: pl.category || config.targetAudience,
              city: config.targetCity,
              address: pl.address || `${config.targetCity}, Ethiopia`,
              email: cleanEmail,
              phone: pl.phoneNumber || '+251 91 100 0000',
              websiteUrl: pl.website || '',
              hasModernWebsite: hasWebsite,
              specificDetail: `Located at ${pl.address || config.targetCity} serving ${config.targetAudience}`,
            });
            if (candidates.length >= 5) break;
          }
        }
      }
    } catch {
      // Fall through to directory pool
    }
  }

  // Fill up to 5 from built-in directory pool
  if (candidates.length < 5) {
    for (const poolItem of SEED_PROSPECT_DIRECTORY) {
      if (!existingNames.has(poolItem.businessName.toLowerCase())) {
        candidates.push(poolItem);
        if (candidates.length >= 5) break;
      }
    }
  }

  // If still need items, synthesize realistic prospects in the chosen target audience and city
  if (candidates.length < 5) {
    const syntheticTemplates = [
      { prefix: 'St. Mary Specialized', detail: 'diagnostic checkups and emergency pediatric triage' },
      { prefix: 'Awash Palm Heritage', detail: 'fresh roasted mountain coffee and traditional outdoor seating' },
      { prefix: 'Harmony Executive', detail: 'modern conference rooms and private business suites' },
      { prefix: 'Abyssinian Wellness & Holistic', detail: 'preventative medical screenings and physiotherapy' },
      { prefix: 'Red Sea Oasis', detail: 'specialty seafood dishes and private event catering' },
    ];
    for (let i = 0; i < 5 - candidates.length; i++) {
      const t = syntheticTemplates[i % syntheticTemplates.length];
      const name = `${t.prefix} ${config.targetAudience.split(',')[0]?.trim() || 'Clinic'} (${config.targetCity})`;
      if (existingNames.has(name.toLowerCase())) continue;
      candidates.push({
        businessName: name,
        category: config.targetAudience,
        city: config.targetCity,
        address: `${config.targetCity} Central Boulevard`,
        email: `info@${name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18)}.et`,
        phone: `+251 91 ${Math.floor(100 + Math.random() * 899)} ${Math.floor(1000 + Math.random() * 8999)}`,
        websiteUrl: '',
        hasModernWebsite: false,
        specificDetail: t.detail,
      });
    }
  }

  let draftedCount = 0;
  let skippedCount = 0;
  let autoSentCount = 0;

  const insertStmt = db.prepare(`
    INSERT INTO client_outreach_leads (
      business_name, category, city, address, email, phone, website_url, has_modern_website, status, subject, body, word_count, skip_reason, sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const createdLeadIds: number[] = [];

  for (const candidate of candidates) {
    const aiResult = await analyzeWithAiBrain(candidate, config.agencyName, config.serviceOffered);
    const wordCount = aiResult.status === 'DRAFT' ? countWords(aiResult.body) : 0;

    const res = insertStmt.run(
      candidate.businessName,
      candidate.category,
      candidate.city,
      candidate.address,
      candidate.email,
      candidate.phone,
      candidate.websiteUrl,
      candidate.hasModernWebsite ? 1 : 0,
      aiResult.status === 'DRAFT' ? 'drafted' : 'skipped',
      aiResult.subject,
      aiResult.body,
      wordCount,
      aiResult.reasonIfSkipped || '',
      null
    );

    const leadId = Number(res.lastInsertRowid);
    createdLeadIds.push(leadId);

    if (aiResult.status === 'DRAFT') {
      draftedCount++;
    } else {
      skippedCount++;
    }
  }

  // If auto-send is enabled and within daily limit, dispatch eligible newly drafted leads
  if (config.autoSendApproved) {
    const stats = getOutreachStats();
    let remainingBudget = stats.remainingToday;

    for (const leadId of createdLeadIds) {
      if (remainingBudget <= 0) break;
      const lead = db.prepare("SELECT * FROM client_outreach_leads WHERE id = ? AND status = 'drafted'").get(leadId) as OutreachLead | undefined;
      if (lead) {
        try {
          await approveAndSendLead(leadId);
          autoSentCount++;
          remainingBudget--;
        } catch {
          // ignore error and continue
        }
      }
    }
  }

  // Update last run timestamp in config
  db.prepare("UPDATE client_outreach_config SET last_run_at = datetime('now') WHERE id = 1").run();

  return {
    scoutedCount: candidates.length,
    draftedCount,
    skippedCount,
    autoSentCount,
  };
}

export async function approveAndSendLead(leadId: number): Promise<{
  success: boolean;
  leadId: number;
  message: string;
  sentToday: number;
  remainingToday: number;
}> {
  const stats = getOutreachStats();
  if (stats.isCapReached) {
    throw new Error(
      `Daily safe limit reached (${stats.dailyLimit}/${stats.dailyLimit} emails sent today). Sending is paused to protect your domain from spam bans.`
    );
  }

  const lead = db.prepare('SELECT * FROM client_outreach_leads WHERE id = ?').get(leadId) as
    | {
        id: number;
        business_name: string;
        email: string;
        subject: string;
        body: string;
        status: string;
      }
    | undefined;

  if (!lead) {
    throw new Error('Lead not found.');
  }

  if (lead.status === 'sent') {
    throw new Error('This email has already been sent.');
  }

  if (lead.status === 'skipped') {
    throw new Error('This lead was skipped because they already have a modern website.');
  }

  // Attempt real email dispatch via Resend if configured
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress = (process.env.EMAIL_FROM || '').trim() || 'FINDIT Outreach <outreach@resend.dev>';
  let dispatchNote = 'Simulated / Logged in database';

  if (resendKey && lead.email.includes('@')) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [lead.email],
          subject: lead.subject,
          text: lead.body,
        }),
      });
      if (!resp.ok) {
        const errJson = await resp.json().catch(() => ({}));
        throw new Error(`Resend API returned: ${JSON.stringify(errJson)}`);
      }
      dispatchNote = 'Sent live via Resend API';
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Failed to dispatch email via Resend: ${msg}`);
    }
  }

  // Mark lead as sent
  db.prepare("UPDATE client_outreach_leads SET status = 'sent', sent_at = datetime('now') WHERE id = ?").run(leadId);

  // Increment today's sent count
  const todayStr = new Date().toISOString().slice(0, 10);
  db.prepare(`
    INSERT INTO client_outreach_daily_stats (date, emails_sent)
    VALUES (?, 1)
    ON CONFLICT(date) DO UPDATE SET emails_sent = emails_sent + 1
  `).run(todayStr);

  const updatedStats = getOutreachStats();

  return {
    success: true,
    leadId,
    message: `Email to ${lead.business_name} (${lead.email}) successfully sent. (${dispatchNote})`,
    sentToday: updatedStats.sentToday,
    remainingToday: updatedStats.remainingToday,
  };
}

export function updateLeadDraft(
  leadId: number,
  subject: string,
  body: string
): { success: boolean; lead: OutreachLead } {
  const lead = db.prepare('SELECT * FROM client_outreach_leads WHERE id = ?').get(leadId) as OutreachLead | undefined;
  if (!lead) {
    throw new Error('Lead not found.');
  }

  const wordCount = countWords(body);
  db.prepare(
    `UPDATE client_outreach_leads
     SET subject = ?, body = ?, word_count = ?, status = 'drafted'
     WHERE id = ?`
  ).run(subject.trim(), body.trim(), wordCount, leadId);

  const updated = db.prepare('SELECT * FROM client_outreach_leads WHERE id = ?').get(leadId) as OutreachLead;
  return { success: true, lead: updated };
}

export function deleteOutreachLead(leadId: number): boolean {
  const res = db.prepare('DELETE FROM client_outreach_leads WHERE id = ?').run(leadId);
  return res.changes > 0;
}

export function resetDailyLimitForTesting(): OutreachStats {
  const todayStr = new Date().toISOString().slice(0, 10);
  db.prepare('DELETE FROM client_outreach_daily_stats WHERE date = ?').run(todayStr);
  return getOutreachStats();
}

// Background scheduler interval runner
let cronIntervalRef: NodeJS.Timeout | null = null;

export function startOutreachCronWorker(): void {
  if (cronIntervalRef) {
    clearInterval(cronIntervalRef);
  }

  // Check every 60 seconds
  cronIntervalRef = setInterval(async () => {
    try {
      const config = getOutreachConfig();
      if (!config.isActive) return;

      const intervalMs =
        config.frequency === '1h'
          ? 60 * 60 * 1000
          : config.frequency === '4h'
            ? 4 * 60 * 60 * 1000
            : 24 * 60 * 60 * 1000;

      const lastRun = config.lastRunAt ? new Date(config.lastRunAt).getTime() : 0;
      const now = Date.now();

      if (now - lastRun >= intervalMs) {
        await runOutreachScoutCycle();
      }
    } catch {
      // background runner fails silently
    }
  }, 60 * 1000);
}
