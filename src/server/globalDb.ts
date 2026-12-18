import { db } from './db.ts';
import { GLOBAL_DIVISIONS_CATALOG } from '../data/globalDivisions.ts';

let initializedGlobalDb = false;

export function initGlobalDatabase(): void {
  if (initializedGlobalDb) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS global_division_settings (
      division_id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      name_am TEXT NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 1,
      config_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_extended_profiles (
      user_id INTEGER PRIMARY KEY,
      roles_json TEXT NOT NULL DEFAULT '["buyer"]',
      headline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      skills_json TEXT NOT NULL DEFAULT '[]',
      portfolio_url TEXT NOT NULL DEFAULT '',
      cv_summary TEXT NOT NULL DEFAULT '',
      cv_experience TEXT NOT NULL DEFAULT '',
      cv_education TEXT NOT NULL DEFAULT '',
      followers_count INTEGER NOT NULL DEFAULT 0,
      following_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id INTEGER NOT NULL,
      following_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS global_saved_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      title TEXT NOT NULL,
      division TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS global_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employer_id INTEGER,
      company_name TEXT NOT NULL,
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      job_scope TEXT NOT NULL DEFAULT 'ethiopian',
      category TEXT NOT NULL DEFAULT 'Technology',
      location TEXT NOT NULL DEFAULT 'Addis Ababa',
      employment_type TEXT NOT NULL DEFAULT 'Full-time',
      salary_display TEXT NOT NULL DEFAULT 'Competitive',
      description TEXT NOT NULL,
      skills_json TEXT NOT NULL DEFAULT '[]',
      experience_level TEXT NOT NULL DEFAULT 'Mid-Level',
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_job_applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER NOT NULL,
      applicant_id INTEGER NOT NULL,
      cover_note TEXT NOT NULL DEFAULT '',
      cv_snapshot_json TEXT NOT NULL DEFAULT '{}',
      portfolio_link TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(job_id, applicant_id)
    );

    CREATE TABLE IF NOT EXISTS global_learn_courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      instructor_id INTEGER,
      instructor_name TEXT NOT NULL,
      academy TEXT NOT NULL DEFAULT 'programming',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT 'Beginner',
      price_etb REAL NOT NULL DEFAULT 0,
      duration_hours REAL NOT NULL DEFAULT 4,
      lessons_json TEXT NOT NULL DEFAULT '[]',
      description TEXT NOT NULL,
      certificate_enabled INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_learn_enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 0,
      completed_lessons_json TEXT NOT NULL DEFAULT '[]',
      certificate_code TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(course_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS global_digital_store_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      developer_id INTEGER,
      developer_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'productivity',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      official_url TEXT NOT NULL DEFAULT '',
      license_type TEXT NOT NULL DEFAULT 'Free / Official',
      version_label TEXT NOT NULL DEFAULT 'Latest',
      price_etb REAL NOT NULL DEFAULT 0,
      avg_rating REAL NOT NULL DEFAULT 4.8,
      reviews_count INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_digital_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comment TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(item_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS global_sports_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type TEXT NOT NULL DEFAULT 'news',
      region TEXT NOT NULL DEFAULT 'ethiopian',
      league TEXT NOT NULL DEFAULT 'Ethiopian Premier League',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      home_team TEXT NOT NULL DEFAULT '',
      away_team TEXT NOT NULL DEFAULT '',
      score_or_time TEXT NOT NULL DEFAULT '',
      status_label TEXT NOT NULL DEFAULT 'Scheduled / Curated',
      source_name TEXT NOT NULL DEFAULT 'FINDIT Sports Desk',
      source_url TEXT NOT NULL DEFAULT '',
      verified_at TEXT NOT NULL DEFAULT (datetime('now')),
      summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_social_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      author_id INTEGER NOT NULL,
      author_name TEXT NOT NULL,
      post_type TEXT NOT NULL DEFAULT 'post',
      group_slug TEXT NOT NULL DEFAULT 'general',
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      media_url TEXT NOT NULL DEFAULT '',
      embed_url TEXT NOT NULL DEFAULT '',
      likes_count INTEGER NOT NULL DEFAULT 0,
      comments_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_social_likes (
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS global_social_comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      user_name TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_play_games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      developer_id INTEGER,
      developer_name TEXT NOT NULL,
      game_type TEXT NOT NULL DEFAULT 'browser_playable',
      engine_key TEXT NOT NULL DEFAULT 'memory',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      genre TEXT NOT NULL DEFAULT 'Strategy',
      description TEXT NOT NULL,
      official_url TEXT NOT NULL DEFAULT '',
      avg_rating REAL NOT NULL DEFAULT 4.8,
      plays_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_creator_assets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creator_id INTEGER,
      creator_name TEXT NOT NULL,
      asset_type TEXT NOT NULL DEFAULT 'template',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      license_summary TEXT NOT NULL DEFAULT 'Commercial Royalty-Free',
      price_etb REAL NOT NULL DEFAULT 0,
      preview_palette TEXT NOT NULL DEFAULT '#0F291E:#C59B38',
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      provider_id INTEGER,
      provider_name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'home-repairs',
      title TEXT NOT NULL,
      title_am TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      price_from_etb REAL NOT NULL DEFAULT 500,
      response_sla TEXT NOT NULL DEFAULT 'Same-day response',
      phone TEXT NOT NULL DEFAULT '0716904480',
      description TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'approved',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_service_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_id INTEGER NOT NULL,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Addis Ababa',
      preferred_date TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'requested',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS global_search_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query_text TEXT NOT NULL,
      division TEXT NOT NULL DEFAULT 'all',
      results_count INTEGER NOT NULL DEFAULT 0,
      user_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Seed division settings idempotently
  const insertDiv = db.prepare(`
    INSERT OR IGNORE INTO global_division_settings (division_id, slug, name, name_am, tagline, enabled, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const div of GLOBAL_DIVISIONS_CATALOG) {
    insertDiv.run(div.id, div.slug, div.name, div.nameAm, div.tagline, div.enabled ? 1 : 0, div.sortOrder);
  }

  seedInitialGlobalRecords();
  initializedGlobalDb = true;
}

function seedInitialGlobalRecords(): void {
  const jobsCount = (db.prepare('SELECT COUNT(*) as c FROM global_jobs').get() as { c: number }).c;
  if (jobsCount === 0) {
    const insJob = db.prepare(`
      INSERT INTO global_jobs (company_name, title, title_am, job_scope, category, location, employment_type, salary_display, description, skills_json, experience_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleJobs = [
      [
        'Abyssinia FinTech Systems',
        'Senior Full-Stack TypeScript Engineer',
        'ከፍተኛ የሶፍትዌር መሃንዲስ',
        'ethiopian',
        'Software & AI',
        'Addis Ababa (Bole)',
        'Full-time',
        '85,000 – 130,000 ETB / mo',
        'Lead payment gateway integrations (Telebirr, CBE, Chapa) and scalable marketplace APIs for Ethiopian retail and B2B commerce.',
        JSON.stringify(['TypeScript', 'React', 'Node.js', 'SQLite/Postgres']),
        'Senior',
      ],
      [
        'Rift Valley Solar Energy PLC',
        'Solar Microgrid Field Engineer',
        'የሶላር ኢነርጂ መሃንዲስ',
        'ethiopian',
        'Engineering & Solar',
        'Hawassa / Arba Minch',
        'Full-time',
        '42,000 – 65,000 ETB / mo',
        'Design, size, and commission hybrid lithium-inverter installations for commercial farms, clinics, and lodges across southern Ethiopia.',
        JSON.stringify(['Solar PV', 'LiFePO4 Inverters', 'AutoCAD', 'Site Auditing']),
        'Mid-Level',
      ],
      [
        'Global Commerce Remote Lab',
        'Remote Bilingual E-Commerce Growth Specialist',
        'የርቀት የንግድ እድገት ባለሙያ',
        'remote',
        'Marketing & SEO',
        'Remote (Worldwide / EAT Overlap)',
        'Contract',
        '$1,200 – $2,000 USD / mo',
        'Manage bilingual SEO, product conversion copy, and international supplier outreach across East Africa and EMEA.',
        JSON.stringify(['SEO', 'Amharic & English Copy', 'Analytics', 'Growth Marketing']),
        'Mid-Level',
      ],
      [
        'Nile Architectural Studio',
        'BIM & 3D Interior Visualization Architect',
        'አርክቴክት እና የውስጥ ዲዛይነር',
        'freelance',
        'Architecture & Design',
        'Addis Ababa / Remote',
        'Freelance',
        '35,000 – 75,000 ETB / project',
        'Produce permit-ready Revit models and photorealistic commercial interior packages for Addis Ababa mixed-use buildings.',
        JSON.stringify(['Revit', 'BIM', 'AutoCAD', '3D Visualization']),
        'Mid-Level',
      ],
      [
        'EthioLogistics Express',
        'Supply Chain & Fleet Operations Intern',
        'የሎጂስቲክስ ልምምድ ስራ',
        'internship',
        'Operations & Logistics',
        'Adama / Addis Ababa',
        'Internship',
        '12,000 ETB stipend + training',
        '6-month structured training rotation covering warehouse inventory, regional dispatch routing, and seller verification.',
        JSON.stringify(['Excel', 'Operations', 'Customer Care']),
        'Entry-Level',
      ],
      [
        'Selam Certified Technicians Network',
        'Master Smartphone & Laptop Micro-Soldering Technician',
        'የስልክ እና ላፕቶፕ ጥገና ባለሙያ',
        'ethiopian',
        'Skilled Trades',
        'Addis Ababa (Megenagna)',
        'Full-time / Partner',
        '30,000 – 55,000 ETB / mo',
        'Board-level diagnostics, screen calibration, and warranty-backed hardware repair for verified marketplace buyers.',
        JSON.stringify(['Hardware Diagnostics', 'Micro-Soldering', 'Laptop Repair']),
        'Mid-Level',
      ],
    ];
    for (const j of sampleJobs) {
      insJob.run(...j);
    }
  }

  const coursesCount = (db.prepare('SELECT COUNT(*) as c FROM global_learn_courses').get() as { c: number }).c;
  if (coursesCount === 0) {
    const insCourse = db.prepare(`
      INSERT INTO global_learn_courses (instructor_name, academy, title, title_am, level, price_etb, duration_hours, lessons_json, description, certificate_enabled)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleCourses = [
      [
        'Eng. Dawit Bekele',
        'programming',
        'Full-Stack Web & TypeScript Engineering for Ethiopian FinTech',
        'ዘመናዊ የድረገጽ እና ታይፕስክሪፕት ፕሮግራሚንግ',
        'Intermediate',
        0,
        12,
        JSON.stringify([
          { id: 'l1', title: 'Modern TypeScript & API Security Foundations', durationMin: 35, summary: 'Type-safe backend patterns, input validation, and environment secret hygiene.' },
          { id: 'l2', title: 'React 19 Responsive Storefront Architecture', durationMin: 45, summary: 'Mobile-first UI patterns for bilingual English/Amharic marketplaces.' },
          { id: 'l3', title: 'ETB/USD Currency Engine & Payment Webhooks', durationMin: 50, summary: 'Building idempotent checkout verification and escrow ledger workflows.' },
          { id: 'l4', title: 'Production Deployment & SEO Indexing', durationMin: 40, summary: 'Dynamic sitemaps, structured JSON-LD data, and Core Web Vitals.' },
        ]),
        'Complete practical path to building fast, bilingual digital commerce and financial web applications.',
        1,
      ],
      [
        'Arch. Mekdes Tadesse',
        'engineering',
        'Solar PV Sizing & Modern Ethiopian Residential Architecture',
        'የሶላር ሲስተም ዲዛይን እና ዘመናዊ አርክቴክቸር',
        'Beginner',
        1800,
        8,
        JSON.stringify([
          { id: 's1', title: 'Calculating Household & Shop kWh Loads', durationMin: 30, summary: 'Load auditing for refrigerators, pumps, POS terminals, and lighting.' },
          { id: 's2', title: 'Inverter, MPPT & LiFePO4 Battery Matching', durationMin: 40, summary: 'Preventing voltage drop and sizing hybrid backup banks safely.' },
          { id: 's3', title: 'Roof Orientation & Ethiopian Sun-Hour Maps', durationMin: 35, summary: 'Optimizing tilt angles across Addis Ababa, Hawassa, and Bahir Dar.' },
        ]),
        'Hands-on engineering blueprint for sizing off-grid and hybrid solar installations with Ethiopian cost breakdowns.',
        1,
      ],
      [
        'Selamawit Girma (MBA)',
        'business',
        'Import, B2B Wholesale & E-Commerce Profit Mastery in Ethiopia',
        'የጅምላ ንግድ እና የኦንላይን ገበያ ስትራቴጂ',
        'Beginner',
        0,
        6,
        JSON.stringify([
          { id: 'b1', title: 'Validating High-Margin Product Demand', durationMin: 25, summary: 'Using search trends and local trust signals before committing capital.' },
          { id: 'b2', title: 'MOQ Negotiation & Landed Cost Math', durationMin: 35, summary: 'Calculating customs, transport, and ETB retail margin accurately.' },
          { id: 'b3', title: 'Closing High-Ticket Deals Safely', durationMin: 30, summary: 'Using Telebirr escrow, inspection checklists, and repeat buyer retention.' },
        ]),
        'Learn how Ethiopian entrepreneurs launch profitable retail and wholesale lines from Addis Ababa to regional markets.',
        1,
      ],
      [
        'Dr. Yohannes Alemu',
        'ai',
        'Practical Generative AI Workflows for Small Businesses',
        'ለአነስተኛ ንግዶች ተግባራዊ የAI አጠቃቀም',
        'Beginner',
        0,
        5,
        JSON.stringify([
          { id: 'a1', title: 'Writing Bilingual Amharic & English Product Listings', durationMin: 25, summary: 'Structured prompts that preserve exact technical specifications.' },
          { id: 'a2', title: 'AI Customer Support Without Hallucinations', durationMin: 30, summary: 'Grounding responses strictly in verified store inventory and pricing.' },
          { id: 'a3', title: 'Human-in-the-Loop Marketing Automation', durationMin: 35, summary: 'Designing approval gates before publishing ads or sending outreach.' },
        ]),
        'Zero-fluff guide to applying modern AI responsibly for product catalogs, customer inquiries, and operations.',
        1,
      ],
      [
        'Hanna Tesfaye',
        'languages',
        'Business Amharic & Global Trade English Accelerator',
        'የንግድ አማርኛ እና እንግሊዝኛ ቋንቋ ስልጠና',
        'Beginner',
        0,
        7,
        JSON.stringify([
          { id: 'lang1', title: 'Marketplace Negotiation Phrases (EN ↔ አማ)', durationMin: 25, summary: 'Polite bargaining, MOQ requests, and delivery confirmation phrasing.' },
          { id: 'lang2', title: 'International Supplier RFQs in Professional English', durationMin: 35, summary: 'Requesting proforma invoices, warranty terms, and shipping timelines.' },
        ]),
        'Master practical bilingual communication for closing local Ethiopian deals and negotiating with international suppliers.',
        1,
      ],
    ];
    for (const c of sampleCourses) {
      insCourse.run(...c);
    }
  }

  const storeCount = (db.prepare('SELECT COUNT(*) as c FROM global_digital_store_items').get() as { c: number }).c;
  if (storeCount === 0) {
    const insStore = db.prepare(`
      INSERT INTO global_digital_store_items (developer_name, category, title, title_am, summary, official_url, license_type, version_label, price_etb, avg_rating, reviews_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleApps = [
      [
        'Google / Official Play',
        'android',
        'Telebirr SuperApp (Official Android Directory)',
        'ቴሌብር ኦፊሴላዊ መተግበሪያ',
        'Official Ethio Telecom mobile money, merchant QR, utility bill, and marketplace escrow payments.',
        'https://play.google.com/store/apps/details?id=cn.tydic.ethiopay',
        'Free Official App',
        'Official Store Link',
        0,
        4.8,
        124,
      ],
      [
        'LibreOffice Foundation',
        'windows',
        'LibreOffice Business Suite (Windows & Mac)',
        'ነፃ የቢሮ ሰነድ እና ስሌት ሶፍትዌር',
        'Full offline-ready word processor, spreadsheet, and invoice builder for Ethiopian SMEs with zero subscription fees.',
        'https://www.libreoffice.org/download/download-libreoffice/',
        'Open Source (MPL 2.0)',
        '24.8 Official',
        0,
        4.9,
        68,
      ],
      [
        'FINDIT Design Systems',
        'templates',
        'Addis Commerce Next-Gen Landing & Catalog Template',
        'የንግድ ድረገጽ ቴምፕሌት',
        'Clean responsive Tailwind + React storefront template with ETB currency switcher and Amharic typography ready.',
        'https://tailwindcss.com/',
        'Commercial License',
        'v2.1',
        2400,
        4.9,
        19,
      ],
      [
        'Keyman / SIL International',
        'fonts-graphics',
        'Geez / Amharic Keyboard & Noto Sans Ethiopic Kit',
        'የግዕዝ እና አማርኛ ኪቦርድ እና ፎንት',
        'Official multi-platform Amharic/Ethiopic typing engine and clean Noto Ethiopic web fonts.',
        'https://keyman.com/amharic/',
        'Free Open Source',
        'Official Release',
        0,
        4.9,
        83,
      ],
      [
        'Automattic / WordPress.org',
        'wordpress',
        'WooCommerce Ethiopia Storefront Starter Directory',
        'ዎርድፕረስ ኢ-ኮሜርስ መሳሪያ',
        'Official WordPress e-commerce plugin directory link with multilingual storefront and tax configuration guides.',
        'https://wordpress.org/plugins/woocommerce/',
        'GPL Open Source',
        'Official Directory',
        0,
        4.7,
        41,
      ],
      [
        'Visual Studio Code',
        'dev-tools',
        'VS Code + TypeScript Productivity Pack',
        'የፕሮግራመሮች ኮድ መጻፊያ',
        'Industry-standard cross-platform code editor for Windows, macOS, and Linux web engineering.',
        'https://code.visualstudio.com/',
        'Free Official Binary',
        'Stable',
        0,
        5.0,
        210,
      ],
      [
        'GIMP / Inkscape Project',
        'mac',
        'Inkscape Vector & Logo Studio (Mac / Windows / Linux)',
        'ነፃ የሎጎ እና ግራፊክስ ዲዛይን ሶፍትዌር',
        'Professional open-source SVG vector design software for brand kits, packaging labels, and print signage.',
        'https://inkscape.org/',
        'GPL Open Source',
        '1.4 Official',
        0,
        4.8,
        52,
      ],
      [
        'FINDIT AI Curated Tools',
        'ai-tools',
        'Bilingual Invoice & Catalog Formatter Utility',
        'የAI ካታሎግ እና ደረሰኝ አዘጋጅ',
        'Built-in FINDIT workspace utility for turning raw product specs into clean English/Amharic retail and wholesale sheets.',
        'https://finditethio.com/',
        'Included on Platform',
        'v1.0',
        0,
        4.8,
        27,
      ],
    ];
    for (const a of sampleApps) {
      insStore.run(...a);
    }
  }

  const sportsCount = (db.prepare('SELECT COUNT(*) as c FROM global_sports_items').get() as { c: number }).c;
  if (sportsCount === 0) {
    const insSports = db.prepare(`
      INSERT INTO global_sports_items (item_type, region, league, title, title_am, home_team, away_team, score_or_time, status_label, source_name, source_url, summary)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleSports = [
      [
        'match',
        'ethiopian',
        'Ethiopian Premier League',
        'Saint George SC vs Ethiopian Coffee SC — Addis Ababa Derby Preview',
        'ቅዱስ ጊዮርጊስ ከ ኢትዮጵያ ቡና',
        'Saint George SC',
        'Ethiopian Coffee SC',
        'Upcoming Fixture · Check Official EPL Schedule',
        'Schedule Notice (Not Live Telemetry)',
        'Ethiopian Premier League Official Desk',
        'https://soccerethiopia.net/',
        'Historic Addis Ababa derby fixture highlight. Live minute-by-minute score feeds require an external sports data subscription; check verified local broadcast schedules before kickoff.',
      ],
      [
        'news',
        'ethiopian',
        'Ethiopian Athletics & Distance Running',
        'Ethiopian Distance Squad Prepares High-Altitude Camp in Sululta & Bekoji',
        'የኢትዮጵያ አትሌቶች የከፍታ ቦታ ልምምድ',
        'Ethiopia National Athletics',
        '',
        'Editorial Briefing',
        'Verified Editorial Summary',
        'Ethiopian Athletics Federation Coverage',
        'https://worldathletics.org/',
        'Training updates from Sululta and Arsi camps as marathon and 10,000m contenders finalize seasonal road and track calendars.',
      ],
      [
        'club',
        'ethiopian',
        'Ethiopian Premier League',
        'Hawassa City FC & Bahir Dar Kenema Regional Club Profiles',
        'ሀዋሳ ከተማ እና ባህር ዳር ከነማ',
        'Hawassa City FC',
        'Bahir Dar Kenema',
        'Club Directory',
        'Verified Club Profile',
        'FINDIT Sports Directory',
        'https://soccerethiopia.net/',
        'Community profiles, stadium hubs (Hawassa International Stadium & Bahir Dar Stadium), and fan merchandise links.',
      ],
      [
        'news',
        'global',
        'UEFA Champions League & Premier League',
        'European Tactical Trends: High-Press Midfield Rotations This Season',
        'የአውሮፓ እግር ኳስ ታክቲክ ትንታኔ',
        '',
        '',
        'Tactical Feature',
        'Curated Analysis',
        'FINDIT Global Sports Desk',
        'https://www.uefa.com/',
        'Tactical breakdown of pressing triggers, inverted full-backs, and squad rotation depth across top European clubs.',
      ],
      [
        'transfer',
        'global',
        'Global Transfer Window Watch',
        'Official Transfer Tracker Standards — Confirmed Club Announcements Only',
        'የተረጋገጡ የተጫዋቾች ዝውውር ዜና',
        '',
        '',
        'Transfer Desk',
        'Verified Sources Only',
        'FIFA / Official Club Statements',
        'https://www.fifa.com/',
        'We separate confirmed club registrations from unverified social rumors so Ethiopian and global fans follow accurate updates.',
      ],
    ];
    for (const s of sampleSports) {
      insSports.run(...s);
    }
  }

  const playCount = (db.prepare('SELECT COUNT(*) as c FROM global_play_games').get() as { c: number }).c;
  if (playCount === 0) {
    const insPlay = db.prepare(`
      INSERT INTO global_play_games (developer_name, game_type, engine_key, title, title_am, genre, description, official_url, avg_rating, plays_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleGames = [
      [
        'FINDIT Arcade Studio',
        'browser_playable',
        'ethio-trivia',
        'Ethiopia & Global Knowledge Blitz',
        'የኢትዮጵያ እና ዓለም እውቀት ውድድር',
        'Trivia & Educational',
        'Interactive multi-round quiz testing Ethiopian geography, coffee heritage, technology, and global trade facts.',
        '',
        4.9,
        42,
      ],
      [
        'FINDIT Arcade Studio',
        'browser_playable',
        'memory-match',
        'Addis Market Memory Grid (4x4)',
        'የማስታወስ ችሎታ ጨዋታ',
        'Memory Puzzle',
        'Fast-paced card-matching brain trainer with move counter and speed ranking right in your browser.',
        '',
        4.8,
        31,
      ],
      [
        'FINDIT Arcade Studio',
        'browser_playable',
        'tactical-chess',
        'Quick Tactical Tic-Tac-Toe & Strategy Arena',
        'የስትራቴጂ ቦርድ ጨዋታ',
        'Board & Strategy',
        'Play instant strategy matches against an unbeaten minimax AI opponent with difficulty modes.',
        '',
        4.7,
        28,
      ],
      [
        'Lichess Open Source',
        'android_directory',
        'external-directory',
        'Lichess — Free Ad-Free Global Chess (Android / Web)',
        'ነፃ የቼዝ ጨዋታ (Lichess)',
        'Chess & Esports',
        'Official open-source chess arena for bullet, blitz, and classical tournaments with zero paywalls.',
        'https://lichess.org/mobile',
        5.0,
        95,
      ],
    ];
    for (const g of sampleGames) {
      insPlay.run(...g);
    }
  }

  const servicesCount = (db.prepare('SELECT COUNT(*) as c FROM global_services').get() as { c: number }).c;
  if (servicesCount === 0) {
    const insSrv = db.prepare(`
      INSERT INTO global_services (provider_name, category, title, title_am, city, price_from_etb, response_sla, phone, description, verified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleServices = [
      [
        'Bole Rapid Tech & Home Repair',
        'home-repairs',
        'Electrical, Plumbing & Solar Inverter Troubleshooting',
        'የኤሌክትሪክ፣ የቧንቧ እና ሶላር ጥገና',
        'Addis Ababa',
        850,
        'Under 2 hours in Addis',
        '0716904480',
        'Licensed technicians for residential wiring, water heater service, AC maintenance, and inverter fault repair.',
        1,
      ],
      [
        'Habesha Arch & Interior Collective',
        'architecture-interior',
        'Full Residential & Commercial Interior Architecture Package',
        'የአርክቴክቸር እና የውስጥ ዲዛይን አገልግሎት',
        'Addis Ababa',
        25000,
        '24h consultation booking',
        '0716904480',
        'Space planning, BOQ cost estimation, custom carpentry drawings, and site supervision across Addis Ababa & Hawassa.',
        1,
      ],
      [
        'Kality Civil & Structural Builders',
        'construction',
        'Turnkey Shop Renovation & Steel Partition Contracting',
        'የግንባታ እና የሱቅ እድሳት ስራ',
        'Addis Ababa',
        45000,
        'Site visit in 48 hours',
        '0716904480',
        'Transparent bill-of-quantities contracting for retail showrooms, warehouses, and office build-outs.',
        1,
      ],
      [
        'Sheger Express Cargo & Courier',
        'transport-delivery',
        'Addis ↔ Hawassa ↔ Arba Minch Door-to-Door Parcel & Freight',
        'ፈጣን የእቃ ማመላለሻ አገልግሎት',
        'Arba Minch',
        450,
        'Daily scheduled dispatch',
        '0716904480',
        'Insured marketplace delivery with COD verification for electronics, spare parts, and wholesale cartons.',
        1,
      ],
      [
        'CleanEthiopia Facility Care',
        'cleaning',
        'Post-Construction & Deep Office Cleaning Team',
        'የቢሮ እና የቤት ጥልቅ ጽዳት',
        'Addis Ababa',
        2500,
        'Next-morning crew',
        '0716904480',
        'Industrial vacuuming, glass facade cleaning, and sanitization with eco-safe supplies.',
        1,
      ],
      [
        'Nile Heritage Travel & Lodges',
        'travel-accommodation',
        'Arba Minch & Hawassa Lakefront Lodge Bookings + Airport Transfer',
        'የጉዞ እና የሆቴል ማስያዣ',
        'Arba Minch',
        4200,
        'Instant desk confirmation',
        '0716904480',
        'Curated eco-lodges, Nechisar park guides, and reliable private vehicle transfers.',
        1,
      ],
      [
        'Mesob Events & Catering Studio',
        'events-weddings',
        'Corporate Conferences, Weddings & Sound Stage Production',
        'የሰርግ እና የዝግጅት አገልግሎት',
        'Bahir Dar',
        35000,
        'Same-day quote',
        '0716904480',
        'Full event planning, traditional & international catering, LED walls, and bilingual MCs.',
        1,
      ],
      [
        'Ethiopian Trade & Compliance Desk',
        'consultations',
        'Business Licensing, Import Tax & Marketplace Growth Consulting',
        'የንግድ ፈቃድ እና ግብር ማማከር',
        'Addis Ababa',
        3000,
        'Booked video or office session',
        '0716904480',
        'Guidance for new Ethiopian SMEs registering trade licenses, TIN, and wholesale distribution.',
        1,
      ],
    ];
    for (const s of sampleServices) {
      insSrv.run(...s);
    }
  }

  const creatorCount = (db.prepare('SELECT COUNT(*) as c FROM global_creator_assets').get() as { c: number }).c;
  if (creatorCount === 0) {
    const insCr = db.prepare(`
      INSERT INTO global_creator_assets (creator_name, asset_type, title, title_am, description, license_summary, price_etb, preview_palette)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const sampleAssets = [
      [
        'Studio Kaffa Design',
        'logo_brand',
        'Ethiopian Coffee & Export Brand Identity Pack',
        'የቡና ብራንድ እና ሎጎ ፓኬጅ',
        'Editable SVG emblem system, roast bag label layouts, and bilingual Amharic typography rules.',
        'Full Commercial Rights',
        3500,
        '#0F291E:#C59B38',
      ],
      [
        'Zema Audio Lab',
        'audio',
        'Modern Ethio-Jazz & Podcast Intro Loop Pack',
        'ኢትዮ-ጃዝ የድምጽ እና የፖድካስት ሙዚቃ',
        'Royalty-free 24-bit WAV loops blended with krar harmonics for YouTube, TikTok, and commercial ads.',
        'Royalty-Free Broadcast License',
        1200,
        '#1A1E2E:#D6AE4B',
      ],
      [
        'Rift Lens Collective',
        'photo',
        'High-Resolution Addis Skyline & Artisan Pack (25 Photos)',
        'ከፍተኛ ጥራት ያላቸው የአዲስ አበባ ፎቶዎች',
        'Verified editorial & commercial photography pack covering Bole, Merkato, coffee ceremonies, and solar farms.',
        'Commercial Web & Print License',
        0,
        '#2C1E14:#E5B94C',
      ],
      [
        'FINDIT Creator Network',
        'brand_collab',
        'Verified Ethiopian Tech & Fashion Brand Collaboration Brief',
        'የብራንድ እና የፈጣሪዎች ትብብር ጥሪ',
        'Open sponsorship brief for Ethiopian creators with 5k+ followers to review solar kits, smartphones, and local fashion.',
        'Direct Escrow Brand Deal',
        0,
        '#0E2A22:#00F0A8',
      ],
    ];
    for (const c of sampleAssets) {
      insCr.run(...c);
    }
  }

  const socialCount = (db.prepare('SELECT COUNT(*) as c FROM global_social_posts').get() as { c: number }).c;
  if (socialCount === 0) {
    const insPost = db.prepare(`
      INSERT INTO global_social_posts (author_id, author_name, post_type, group_slug, title, body, media_url, embed_url, likes_count, comments_count)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const samplePosts = [
      [
        1,
        'FINDIT ETHIO Official',
        'story',
        'ethiopia-founders',
        'Welcome to FINDIT GLOBAL · One World. One Platform.',
        'Buy, sell wholesale, hire talent across Addis Ababa & globally, learn certified skills, and showcase your brand—all linked to one unified account.',
        '',
        '',
        18,
        2,
      ],
      [
        1,
        'Addis Tech & Solar Builders',
        'forum',
        'solar-and-ev',
        'Best LiFePO4 5kWh Inverter Setups for Shops in Addis & Hawassa?',
        'Share real wattage numbers, battery cycle warranty experiences, and verified supplier quotes from Merkato or Bole.',
        '',
        '',
        12,
        1,
      ],
      [
        1,
        'Kaffa Origin Roasters',
        'post',
        'coffee-exporters',
        'Fresh Grade-1 Yirgacheffe & Guji Lots Ready for Wholesale RFQ',
        'Direct farm-gate roasted and green bean lots available for cafes in Addis Ababa and international sample shipments.',
        '',
        '',
        9,
        0,
      ],
    ];
    for (const p of samplePosts) {
      insPost.run(...p);
    }
  }
}
