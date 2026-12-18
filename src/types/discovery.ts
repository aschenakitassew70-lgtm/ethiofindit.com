export type DiscoveryListingType = 'physical' | 'digital' | 'service';
export type DiscoveryItemStatus = 'pending_review' | 'approved' | 'rejected' | 'duplicate' | 'expired';

export interface DiscoveryDepartmentDef {
  departmentSlug: string;
  label: string;
  labelAm: string;
  categorySlugsCsv: string;
  primaryCategorySlug: string;
  defaultListingType: DiscoveryListingType;
  searchTopics: string[];
}

export interface DiscoveryItem {
  id: number;
  doc_id: string;
  slug: string;
  department_slug: string;
  department_name: string;
  department_name_am: string;
  category_slug: string;
  title: string;
  title_am: string;
  description: string;
  specs: Array<{ label: string; value: string }>;
  image_url: string;
  image_verified: boolean;
  price_amount: number | null;
  price_currency: string;
  price_etb: number | null;
  price_display: string;
  seller_name: string;
  seller_contact: string;
  source_name: string;
  source_domain: string;
  source_url: string;
  canonical_url: string;
  location: string;
  listing_type: DiscoveryListingType;
  source_verified: boolean;
  http_status: number;
  freshness_label: string;
  status: DiscoveryItemStatus;
  duplicate_of_id: number | null;
  invite_sent_at: string | null;
  seller_verification_requested: boolean;
  click_count: number;
  search_impressions: number;
  discovered_at: string;
  last_verified_at: string;
  expires_at: string | null;
  created_at: string;
}

export interface DiscoverySource {
  id: string;
  name: string;
  domain: string;
  base_url: string;
  country: string;
  category_focus: string;
  source_type: string;
  robots_status: 'allowed' | 'disallowed' | 'unchecked' | 'error';
  robots_rules_summary: string;
  robots_checked_at: string | null;
  enabled: boolean;
  rate_limit_ms: number;
  total_checked: number;
  total_verified: number;
  last_error: string;
  last_checked_at: string | null;
}

export interface DiscoveryRun {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: 'running' | 'completed' | 'failed' | 'paused';
  trigger_type: 'scheduled' | 'manual';
  department_filter: string;
  sources_checked: number;
  items_found: number;
  items_verified: number;
  duplicates_skipped: number;
  expired_removed: number;
  failed_jobs: number;
  error_summary: string;
  notes: string;
}

export interface DiscoveryApprovalRecord {
  id: number;
  discovery_item_id: number;
  item_title?: string;
  department_name?: string;
  action: string;
  previous_status: string;
  new_status: string;
  admin_name: string;
  notes: string;
  created_at: string;
}

export interface DiscoveryDepartmentSummary {
  department_slug: string;
  department_name: string;
  department_name_am: string;
  category_slugs_csv: string;
  approved_count: number;
  pending_count: number;
  target_count: number;
  last_updated_at: string | null;
}

export interface DiscoveryControlOverview {
  controlState: {
    is_paused: boolean;
    schedule_hours: number;
    last_scheduled_run_at: string | null;
    next_scheduled_run_at: string | null;
    gemini_configured: boolean;
  };
  metrics: {
    totalDiscoveriesToday: number;
    pendingApprovals: number;
    approvedDiscoveries: number;
    duplicatesDetected: number;
    expiredListings: number;
    sourcesChecked: number;
    failedJobs: number;
  };
  departmentBreakdown: DiscoveryDepartmentSummary[];
  pendingItems: DiscoveryItem[];
  approvedItems: DiscoveryItem[];
  expiredOrRejectedItems: DiscoveryItem[];
  sources: DiscoverySource[];
  recentRuns: DiscoveryRun[];
  recentApprovals: DiscoveryApprovalRecord[];
  mostClickedDiscoveries: DiscoveryItem[];
  mostSearchedProducts: Array<{ query: string; count: number }>;
}
