export type MoneyRadarDateRange = 'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom';

export interface PeriodComparison {
  label: string;
  currentVisitors: number;
  previousVisitors: number;
  visitorDeltaPct: number | null;
  currentSessions: number;
  previousSessions: number;
  sessionDeltaPct: number | null;
  currentOrders: number;
  previousOrders: number;
}

export interface SearchPhraseRow {
  phrase: string;
  scriptType: 'en' | 'am' | 'mixed';
  searches: number;
  zeroResultCount: number;
  activeMatchingListings: number;
  clickConversions: number;
  searchToClickPct: number;
}

export interface TrafficSourceRow {
  source:
    | 'Google Organic Search'
    | 'Facebook'
    | 'TikTok'
    | 'Telegram'
    | 'Direct'
    | 'Other Search Engines'
    | 'Referral Websites';
  visitors: number;
  sessions: number;
  pctOfTotal: number;
  conversions: number;
  conversionRatePct: number;
}

export interface CampaignPerformanceRow {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  visitors: number;
  leads: number;
  orders: number;
  conversionRatePct: number;
}

export interface GeoCityStat {
  city: string;
  country: string;
  visitors: number;
  sessions: number;
  pctOfTotal: number;
}

export interface FunnelStepStat {
  step: 'VISITOR' | 'SEARCH' | 'PRODUCT VIEW' | 'SELLER CONTACT' | 'ENQUIRY' | 'PURCHASE';
  label: string;
  count: number;
  pctOfVisitors: number;
  dropOffFromPrevPct: number;
}

export interface OpportunityRadarSignal {
  id: string;
  signalType:
    | 'high_demand_low_supply'
    | 'high_views_low_contacts'
    | 'growing_category'
    | 'zero_result_gap'
    | 'growing_city'
    | 'enquiries_no_sales';
  title: string;
  summary: string;
  recommendation: string;
  sampleSize: number;
  metricBadge: string;
}

export interface MoneyRadarSummary {
  generatedAt: string;
  range: MoneyRadarDateRange;
  fromDate: string;
  toDate: string;
  activityWindowMinutes: number;
  liveVisitors: {
    uniqueVisitorsToday: number;
    totalSessionsToday: number;
    totalPageViewsToday: number;
    activeNow: number;
    uniqueVisitorsInRange: number;
    totalSessionsInRange: number;
    totalPageViewsInRange: number;
    newVisitors: number;
    returningVisitors: number;
    avgEngagementSec: number;
    bounceRatePct: number;
    engagementRatePct: number;
    comparisons: {
      daily: PeriodComparison;
      weekly: PeriodComparison;
      monthly: PeriodComparison;
    };
    hourlyTraffic: Array<{ hour: string; visitors: number; pageViews: number; searches: number }>;
    dailyTrend: Array<{ date: string; visitors: number; sessions: number; pageViews: number; orders: number }>;
  };
  searchIntelligence: {
    totalSearches: number;
    overallSearchToClickPct: number;
    topPhrases: SearchPhraseRow[];
    searchTrendsByHour: Array<{ hour: string; searches: number }>;
    mostSearchedProducts: Array<{ productId: number; title: string; titleAm: string; searches: number; activeStock: number }>;
    mostSearchedBrands: Array<{ brand: string; searches: number }>;
    mostSearchedCategories: Array<{ categorySlug: string; categoryName: string; searches: number }>;
    zeroResultSearches: Array<{ phrase: string; searches: number; lastSearchedAt: string }>;
    noListingSearches: Array<{ phrase: string; searches: number; activeMatches: number }>;
  };
  trafficSources: TrafficSourceRow[];
  campaigns: CampaignPerformanceRow[];
  geography: {
    ethiopiaCities: GeoCityStat[];
    internationalVisitors: number;
    internationalRegions: Array<{ country: string; visitors: number }>;
  };
  behavior: {
    mostVisitedPages: Array<{ pagePath: string; views: number; uniqueVisitors: number }>;
    mostViewedProducts: Array<{
      id: number;
      sku: string;
      title: string;
      titleAm: string;
      categoryName: string;
      priceEtb: number;
      stock: number;
      views: number;
      contacts: number;
    }>;
    mostClickedCards: Array<{ productId: number; title: string; clicks: number }>;
    compareActivityCount: number;
    topComparedProducts: Array<{ productId: number; title: string; compares: number }>;
    sellerProfileVisits: number;
    contactSellerClicks: number;
    whatsappClicks: number;
    addToFavoritesEvents: number;
    enquirySubmissions: number;
    checkoutStarts: number;
    confirmedTransactions: number;
    funnel: FunnelStepStat[];
    biggestDropOff: { step: string; dropOffPct: number } | null;
  };
  revenueIntelligence: {
    confirmedTransactionRevenueEtb: number;
    finditCommissionsEtb: number;
    featuredListingRevenueEtb: number;
    advertisingRevenueEtb: number;
    sellerSubscriptionRevenueEtb: number;
    totalVerifiedPlatformRevenueEtb: number;
    pendingEnquiriesCount: number;
    confirmedSalesCount: number;
    averageOrderValueEtb: number;
    streams: Array<{ source: string; label: string; amountEtb: number; entries: number }>;
    dailyRevenueTrend: Array<{ date: string; gmvEtb: number; platformRevenueEtb: number; salesCount: number }>;
  };
  opportunityRadar: {
    signals: OpportunityRadarSignal[];
    minimumSearchThreshold: number;
    minimumViewThreshold: number;
  };
  clientEvaluation: {
    summaryHeadline: string;
    newVisitors: number;
    returningVisitors: number;
    interestedCategories: Array<{ category: string; interestScore: number }>;
    popularSearches: Array<{ phrase: string; searches: number }>;
    frequentlyViewedProducts: Array<{ title: string; views: number; priceEtb: number }>;
    trafficSources: Array<{ source: string; visitors: number; pctOfTotal: number }>;
    cityDistribution: Array<{ city: string; visitors: number; pctOfTotal: number }>;
    enquiryActivity: {
      inquiriesCount: number;
      rfqsCount: number;
      buyerAlertsCount: number;
      sellerLeadsCount: number;
    };
  };
  privacyAndRetention: {
    retentionDays: number;
    ga4Configured: boolean;
    activeMeasurementId: string;
    lastPurgeSupported: boolean;
    totalStoredEvents: number;
  };
  notifications: {
    pendingEnquiriesBadge: number;
    openInquiries: number;
    openRfqs: number;
    newBuyerAlerts: number;
  };
}
