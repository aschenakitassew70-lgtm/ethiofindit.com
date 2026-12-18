export type GlobalDivisionId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J';

export type GlobalDivisionSlug =
  | 'market'
  | 'jobs'
  | 'social'
  | 'learn'
  | 'play'
  | 'sports'
  | 'digital-store'
  | 'creator'
  | 'services'
  | 'intelligence';

export type GlobalAccountRole =
  | 'buyer'
  | 'seller'
  | 'employer'
  | 'creator'
  | 'professional'
  | 'instructor'
  | 'developer';

export interface GlobalDivisionConfig {
  id: GlobalDivisionId;
  slug: GlobalDivisionSlug;
  name: string;
  nameAm: string;
  tagline: string;
  enabled: boolean;
  sortOrder: number;
  features: Array<{
    code: string;
    title: string;
    titleAm: string;
    status: 'live' | 'beta' | 'directory';
  }>;
}

export interface GlobalSearchResultItem {
  id: string;
  division: GlobalDivisionSlug;
  type: string;
  title: string;
  titleAm?: string;
  subtitle: string;
  priceEtb?: number | null;
  location?: string;
  badge?: string;
  url?: string;
  targetTab: string;
  rawId?: number | string;
}

export interface UserExtendedProfile {
  user_id: number;
  roles: GlobalAccountRole[];
  headline: string;
  bio: string;
  skills: string[];
  portfolio_url: string;
  cv_summary: string;
  cv_experience: string;
  cv_education: string;
  followers_count: number;
  following_count: number;
  subscription_tier: string;
  updated_at: string;
}

export interface GlobalSavedItem {
  id: number;
  user_id: number;
  item_type: string;
  item_id: string;
  title: string;
  division: GlobalDivisionSlug;
  metadata_json: string;
  created_at: string;
}

export interface JobListing {
  id: number;
  employer_id: number | null;
  company_name: string;
  title: string;
  title_am: string;
  job_scope: 'global' | 'ethiopian' | 'remote' | 'freelance' | 'internship';
  category: string;
  location: string;
  employment_type: string;
  salary_display: string;
  description: string;
  skills_json: string;
  experience_level: string;
  status: 'approved' | 'pending' | 'closed' | 'rejected';
  applications_count?: number;
  created_at: string;
}

export interface JobApplication {
  id: number;
  job_id: number;
  applicant_id: number;
  applicant_name?: string;
  applicant_email?: string;
  applicant_phone?: string;
  job_title?: string;
  company_name?: string;
  cover_note: string;
  cv_snapshot_json: string;
  portfolio_link: string;
  status: 'submitted' | 'shortlisted' | 'interview' | 'accepted' | 'rejected';
  created_at: string;
}

export interface LearnCourse {
  id: number;
  instructor_id: number | null;
  instructor_name: string;
  academy:
    | 'tutorials'
    | 'courses'
    | 'programming'
    | 'engineering'
    | 'business'
    | 'ai'
    | 'languages'
    | 'academic'
    | 'ebooks'
    | 'instructor';
  title: string;
  title_am: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  price_etb: number;
  duration_hours: number;
  lessons_json: string;
  description: string;
  certificate_enabled: number;
  enrollments_count?: number;
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface LearnEnrollment {
  id: number;
  course_id: number;
  user_id: number;
  progress_pct: number;
  completed_lessons_json: string;
  certificate_code: string | null;
  updated_at: string;
}

export interface DigitalStoreItem {
  id: number;
  developer_id: number | null;
  developer_name: string;
  category:
    | 'android'
    | 'windows'
    | 'mac'
    | 'opensource'
    | 'productivity'
    | 'ai-tools'
    | 'templates'
    | 'wordpress'
    | 'fonts-graphics'
    | 'dev-tools';
  title: string;
  title_am: string;
  summary: string;
  official_url: string;
  license_type: string;
  version_label: string;
  price_etb: number;
  avg_rating: number;
  reviews_count: number;
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface SportsItem {
  id: number;
  item_type: 'news' | 'match' | 'standing' | 'transfer' | 'club' | 'player' | 'analysis';
  region: 'ethiopian' | 'global';
  league: string;
  title: string;
  title_am: string;
  home_team: string;
  away_team: string;
  score_or_time: string;
  status_label: string;
  source_name: string;
  source_url: string;
  verified_at: string;
  summary: string;
  created_at: string;
}

export interface SocialPost {
  id: number;
  author_id: number;
  author_name: string;
  post_type: 'post' | 'photo' | 'short_video' | 'long_video' | 'story' | 'forum' | 'livestream';
  group_slug: string;
  title: string;
  body: string;
  media_url: string;
  embed_url: string;
  likes_count: number;
  comments_count: number;
  status: 'approved' | 'pending' | 'removed';
  created_at: string;
}

export interface PlayGameItem {
  id: number;
  developer_id: number | null;
  developer_name: string;
  game_type: 'browser_playable' | 'android_directory' | 'esports' | 'community';
  engine_key: string;
  title: string;
  title_am: string;
  genre: string;
  description: string;
  official_url: string;
  avg_rating: number;
  plays_count: number;
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface CreatorAssetItem {
  id: number;
  creator_id: number | null;
  creator_name: string;
  asset_type: 'logo_brand' | 'photo' | 'audio' | 'stock_video' | 'template' | 'brand_collab';
  title: string;
  title_am: string;
  description: string;
  license_summary: string;
  price_etb: number;
  preview_palette: string;
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface GlobalServiceItem {
  id: number;
  provider_id: number | null;
  provider_name: string;
  category:
    | 'home-repairs'
    | 'construction'
    | 'architecture-interior'
    | 'transport-delivery'
    | 'cleaning'
    | 'travel-accommodation'
    | 'restaurants'
    | 'events-weddings'
    | 'consultations'
    | 'b2b-suppliers';
  title: string;
  title_am: string;
  city: string;
  price_from_etb: number;
  response_sla: string;
  phone: string;
  description: string;
  verified: number;
  status: 'approved' | 'pending' | 'rejected';
  created_at: string;
}

export interface ServiceBooking {
  id: number;
  service_id: number;
  service_title?: string;
  user_id: number | null;
  customer_name: string;
  customer_phone: string;
  city: string;
  preferred_date: string;
  notes: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  created_at: string;
}
