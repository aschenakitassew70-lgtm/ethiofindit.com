export type CurrencyCode = 'ETB' | 'USD' | 'EUR';
export type LanguageCode = 'en' | 'am';
export type UserRole = 'buyer' | 'seller' | 'admin';
export type SubscriptionTier = 'free' | 'professional' | 'business';
export type ProductOrigin = 'local' | 'global';
export type ApprovalStatus = 'approved' | 'pending' | 'rejected';

export interface Category {
  id: number;
  slug: string;
  name_en: string;
  name_am: string;
  group_name: string;
  description: string;
  commission_rate: number;
  product_count?: number;
}

export interface SellerProfile {
  id: number;
  user_id: number;
  business_name: string;
  business_category: string;
  seller_description: string;
  city: string;
  address: string;
  logo_url: string;
  verification_docs: string[];
  phone_verified: boolean;
  application_status: 'pending' | 'approved' | 'rejected' | 'suspended';
  admin_notes: string;
  approved_at: string | null;
  created_at: string;
  owner_name?: string;
  owner_email?: string;
  owner_phone?: string;
  seller_verified?: boolean;
}

export interface MarketplaceUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  city: string;
  country: string;
  subscription_tier: SubscriptionTier;
  seller_verified: boolean;
  verification_status: 'none' | 'pending' | 'verified' | 'rejected';
  suspended: boolean;
  referral_code: string;
  created_at: string;
  seller_profile?: SellerProfile | null;
}

export interface ProductImage {
  id: number;
  product_id: number;
  image_url: string;
  sort_order: number;
  is_primary: boolean;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: number;
  slug: string;
  title: string;
  title_am?: string;
  brand: string;
  model?: string;
  sku: string;
  category_slug: string;
  category_name?: string;
  subcategory: string;
  price_etb: number;
  price_currency?: CurrencyCode;
  base_price_amount?: number;
  old_price_etb: number | null;
  wholesale_price_etb: number | null;
  moq: number;
  stock: number;
  condition: 'Brand New' | 'Like New' | 'Refurbished' | 'Used - Good' | string;
  city: string;
  country: string;
  origin_type: ProductOrigin;
  image_url: string;
  images?: ProductImage[];
  specs?: ProductSpec[];
  delivery_options?: string;
  emoji: string;
  tag: string;
  description: string;
  description_am?: string;
  is_featured: boolean;
  is_sponsored: boolean;
  is_digital: boolean;
  digital_delivery_note: string;
  affiliate_url: string;
  approval_status: ApprovalStatus;
  seller_id: number | null;
  seller_name: string;
  seller_verified: boolean;
  claims_verified?: boolean;
  seller_phone: string;
  referral_reward_etb?: number;
  referral_funded_etb?: number;
  referral_enabled?: boolean;
  referral_funding_ref?: string;
  listing_type?: 'retail' | 'classified';
  promotion_tier?: 'none' | 'highlight' | 'top_category';
  promotion_expires_at?: string | null;
  negotiable?: boolean;
  call_clicks?: number;
  email_clicks?: number;
  views: number;
  sales_count: number;
  avg_rating: number;
  review_count: number;
  agreed_commission_rate?: number | null;
  expires_at?: string | null;
  created_at: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface OrderItem {
  id: number;
  order_id: number;
  seller_order_id?: number | null;
  product_id: number;
  product_title: string;
  quantity: number;
  unit_price_etb: number;
  is_digital: boolean;
  digital_delivery_note: string;
  seller_id: number | null;
}

export interface SellerOrder {
  id: number;
  master_order_id: number;
  order_number?: string;
  seller_order_number: string;
  seller_id: number | null;
  seller_name: string;
  subtotal_etb: number;
  shipping_etb: number;
  commission_rate: number;
  commission_etb: number;
  net_seller_etb: number;
  fulfillment_status:
    | 'pending_acceptance'
    | 'accepted'
    | 'processing'
    | 'shipped'
    | 'delivered'
    | 'cancelled'
    | 'refunded';
  tracking_note: string;
  buyer_name?: string;
  buyer_phone?: string;
  delivery_city?: string;
  delivery_address?: string;
  payment_status?: string;
  created_at: string;
  items: OrderItem[];
}

export interface PaymentRecord {
  id: number;
  order_id: number;
  method: string;
  reference: string;
  amount_etb: number;
  currency: CurrencyCode;
  status: 'pending_verification' | 'cod_pending' | 'verified' | 'rejected' | 'refunded';
  verified_at: string | null;
  created_at: string;
}

export interface CommissionRecord {
  id: number;
  seller_order_id: number;
  seller_id: number | null;
  seller_name?: string;
  seller_order_number?: string;
  gross_amount_etb: number;
  commission_rate: number;
  commission_amount_etb: number;
  net_payout_etb: number;
  status: 'pending' | 'earned' | 'voided' | 'refunded';
  earned_at: string | null;
  created_at: string;
}

export interface Order {
  id: number;
  order_number: string;
  buyer_id: number | null;
  buyer_name: string;
  buyer_phone: string;
  buyer_email: string;
  delivery_city: string;
  delivery_country: string;
  delivery_address: string;
  shipping_method: string;
  shipping_fee_etb: number;
  tax_etb: number;
  discount_etb: number;
  promo_code: string;
  subtotal_etb: number;
  total_etb: number;
  currency: CurrencyCode;
  payment_method: string;
  payment_reference: string;
  payment_status: string;
  order_status: string;
  escrow_status?: 'pending' | 'held' | 'released' | 'refunded';
  buyer_confirmed_at?: string | null;
  created_at: string;
  items: OrderItem[];
  seller_orders?: SellerOrder[];
}

export interface WholesaleRfq {
  id: number;
  product_id: number;
  product_title?: string;
  buyer_id: number | null;
  company_name: string;
  contact_phone: string;
  contact_email: string;
  quantity: number;
  target_price_etb: number;
  destination_country: string;
  notes: string;
  status: 'open' | 'quoted' | 'accepted';
  quoted_price_etb: number | null;
  seller_notes: string;
  created_at: string;
}

export interface Review {
  id: number;
  product_id: number;
  user_id: number | null;
  author_name: string;
  rating: number;
  comment: string;
  verified_purchase: boolean;
  created_at: string;
}

export interface DisputeReport {
  id: number;
  type: 'product_report' | 'order_dispute' | 'fraud_report';
  target_id: number;
  reporter_id: number | null;
  reporter_name?: string;
  reason: string;
  details: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolution_notes: string;
  created_at: string;
}

export interface RevenueEntry {
  id: number;
  source:
    | 'seller_commission'
    | 'featured_listing'
    | 'seller_subscription'
    | 'sponsored_ad'
    | 'wholesale_commission'
    | 'affiliate_referral'
    | 'digital_product_fee'
    | 'business_service';
  amount_etb: number;
  reference_id: string;
  description: string;
  created_at: string;
}

export interface PromoCode {
  code: string;
  discount_type: 'percent' | 'shipping';
  discount_value: number;
  min_order_etb: number;
  active: boolean;
  uses_count: number;
}

export interface SellerNotification {
  id: number;
  user_id: number;
  title: string;
  message: string;
  type: string;
  read: boolean;
  created_at: string;
}

export interface ProductInquiry {
  id: number;
  inquiry_uid?: string;
  quality_status?: 'qualified' | 'duplicate' | 'unqualified';
  product_id: number;
  product_title?: string;
  seller_id: number | null;
  buyer_id: number | null;
  buyer_name: string;
  buyer_contact: string;
  message: string;
  seller_reply: string;
  status: 'open' | 'replied';
  created_at: string;
}

export interface AuditLogEntry {
  id: number;
  admin_id: number | null;
  admin_name: string;
  action: string;
  target_type: string;
  target_id: string;
  details: string;
  created_at: string;
}

export interface GatewayStatus {
  geminiConfigured: boolean;
  telebirrAutomated: boolean;
  chapaAutomated?: boolean;
  stripeAutomated: boolean;
  stripeWebhookConfigured?: boolean;
  emailConfigured?: boolean;
  smsOtpConfigured: boolean;
  adminPasscodeEnvConfigured: boolean;
  adminClaimed: boolean;
}

export type SourcingDataMode = 'live_api' | 'web_grounded' | 'url_extracted' | 'cached' | 'catalog';

export interface SourcingConnectorStatus {
  id: string;
  name: string;
  mode: 'live_api' | 'web_grounded' | 'manual_url_only';
  modeLabel: string;
  supportedDomains: string[];
  affiliateDisclosure: string;
  description: string;
  externalSearchBaseUrl: string;
}

export interface SourcedOffer {
  id: string;
  title: string;
  imageUrl: string;
  sourceSite: string;
  sourceConnectorId: string;
  sourceUrl: string;
  price: number | null;
  currency: string;
  estimatedEtb: number | null;
  supplierName: string;
  specifications: ProductSpec[];
  availability: string;
  shippingInfo: string;
  affiliateDisclosure: string;
  dataMode: SourcingDataMode;
  lastCheckedAt: string;
  resaleNote?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SourcingSearchResponse {
  summary: string;
  offers: SourcedOffer[];
  groundingSources: GroundingSource[];
  connectorsUsed: string[];
  cached: boolean;
  lastCheckedAt: string;
}

export interface UrlImportDraft {
  importId: number | null;
  sourceUrl: string;
  sourceSite: string;
  sourceConnectorId: string;
  dataMode: SourcingDataMode;
  lastCheckedAt: string;
  affiliateDisclosure: string;
  title: string;
  brand: string;
  model: string;
  categorySlug: string;
  subcategory: string;
  description: string;
  sourcePrice: number | null;
  sourceCurrency: CurrencyCode;
  suggestedRetailEtb: number;
  suggestedWholesaleEtb: number;
  suggestedMoq: number;
  shippingEstimateEtb: number;
  resalePotentialNote: string;
  availability: string;
  shippingInfo: string;
  deliveryOptions: string;
  specs: ProductSpec[];
  images: string[];
  missingFields: string[];
  extractionNotes: string;
}

export interface SourcingImportRecord {
  id: number;
  seller_id: number;
  source_site: string;
  source_url: string;
  data_mode: string;
  draft_json: string;
  product_id: number | null;
  status: 'draft' | 'published';
  created_at: string;
  product_title?: string;
  product_approval_status?: ApprovalStatus;
}

export interface EscrowHold {
  id: number;
  order_id: number;
  order_number?: string;
  seller_order_id: number;
  seller_order_number?: string;
  seller_id: number | null;
  seller_name?: string;
  gross_etb: number;
  commission_etb: number;
  net_etb: number;
  status: 'held' | 'released' | 'refunded';
  released_at: string | null;
  created_at: string;
}

export interface SellerWallet {
  seller_id: number;
  held_balance_etb: number;
  available_balance_etb: number;
  total_earned_etb: number;
  total_withdrawn_etb: number;
  updated_at: string;
}

export interface WalletTransaction {
  id: number;
  seller_id: number;
  type: string;
  amount_etb: number;
  reference_id: string;
  description: string;
  created_at: string;
}

export interface PayoutRequest {
  id: number;
  seller_id: number;
  seller_name?: string;
  amount_etb: number;
  method: string;
  account_details: string;
  status: 'pending' | 'paid' | 'rejected';
  admin_notes: string;
  processed_at: string | null;
  created_at: string;
}

export interface ListingPromotion {
  id: number;
  product_id: number | null;
  product_title?: string;
  seller_id: number;
  seller_name?: string;
  boost_type: 'top_category' | 'highlight' | 'verified_badge' | 'paid_business_profile';
  amount_etb: number;
  duration_days: number;
  payment_reference: string;
  payment_evidence?: string;
  receipt_number?: string;
  status: 'pending_verification' | 'active' | 'expired' | 'rejected';
  activated_at: string | null;
  expires_at: string | null;
  created_at: string;
}


export interface ChatThread {
  id: number;
  product_id: number;
  product_title: string;
  product_price_etb: number;
  product_image: string;
  buyer_id: number;
  buyer_name: string;
  seller_id: number;
  seller_name: string;
  last_message_preview: string;
  last_message_at: string;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  thread_id: number;
  sender_id: number;
  sender_name?: string;
  message_type: 'text' | 'offer' | 'offer_accepted' | 'offer_declined' | 'system';
  body: string;
  offer_price_etb: number | null;
  offer_status: 'pending' | 'accepted' | 'declined' | 'none';
  created_at: string;
}

export interface SellerLeadSummary {
  id: number;
  lead_uid?: string;
  product_id: number;
  product_title: string;
  channel: 'call' | 'email' | 'whatsapp' | 'chat';
  contact_info: string;
  lead_status?: 'new' | 'contacted' | 'qualified' | 'converted' | 'disputed_unqualified';
  quality_status?: 'qualified' | 'duplicate' | 'unqualified';
  is_billable?: number | boolean;
  billed_etb?: number;
  created_at: string;
}

export interface LeadBillingAccount {
  seller_id: number;
  pay_per_lead_enabled: boolean;
  consent_accepted_at: string | null;
  lead_credits_balance: number;
  price_per_lead_etb: number;
  total_qualified_leads_billed: number;
  total_spent_etb: number;
}

export interface LeadCreditPurchase {
  id: number;
  purchase_uid: string;
  seller_id: number;
  credits_count: number;
  amount_etb: number;
  payment_method: string;
  payment_reference: string;
  payment_evidence?: string;
  receipt_number?: string;
  status: 'pending_verification' | 'verified_paid' | 'rejected';
  created_at: string;
}

export interface ReferralLinkRecord {
  id: number;
  code: string;
  owner_user_id: number;
  product_id: number | null;
  product_title?: string | null;
  label: string;
  commission_rate: number;
  clicks: number;
  orders_count: number;
  delivered_sales_etb: number;
  created_at: string;
}

export interface ReferralCommissionRecord {
  id: number;
  referral_link_id: number;
  referral_code?: string;
  promoter_user_id: number;

  promoter_name?: string;
  order_id: number;
  order_number: string;
  order_total_etb: number;
  commission_rate: number;
  commission_etb: number;
  status: 'pending_delivery' | 'owed' | 'paid' | 'voided';
  paid_reference?: string;
  paid_at?: string | null;
  created_at: string;
}

export interface TransactionalMessage {
  id: number;
  recipient: string;
  channel: 'email' | 'sms';
  template_key: string;
  subject: string;
  body: string;
  support_phone: string;
  support_email: string;
  status: string;
  created_at: string;
}

export interface SubscriptionRequest {
  id: number;
  user_id: number;
  seller_name?: string;
  seller_email?: string;
  seller_phone?: string;
  requested_tier: SubscriptionTier;
  amount_etb: number;
  payment_reference: string;
  payment_evidence?: string;
  receipt_number?: string;
  status: 'pending' | 'approved' | 'rejected';
  admin_notes: string;
  created_at: string;
}

export interface ItemsDesignAssetPack {
  aestheticName: string;
  palette: {
    primary: string;
    accent: string;
    surface: string;
  };
  organicImageMask: {
    label: string;
    clipPathCss: string;
    maskSvg: string;
    containerCss: string;
  };
  floatingCalloutBadge: {
    title: string;
    subtitle: string;
    svgMarkup: string;
    positioningCss: string;
  };
  featureIcons: Array<{
    id: string;
    label: string;
    svgMarkup: string;
  }>;
  backgroundTexture: {
    name: string;
    svgPatternMarkup: string;
    cssSnippet: string;
  };
}

export interface EarnCatalogProduct {
  id: number;
  slug: string;
  sku: string;
  title: string;
  title_am?: string;
  brand?: string;
  category_slug: string;
  category_name?: string;
  price_etb: number;
  stock: number;
  condition: string;
  city: string;
  image_url: string;
  seller_id: number | null;
  seller_name: string;
  seller_verified: boolean;
  claims_verified: boolean;
  referral_reward_etb: number;
  referral_funded_etb: number;
  referral_enabled: boolean;
  promoter_share_etb: number;
  findit_share_etb: number;
  user_referral_code?: string | null;
  direct_share_url?: string;
  whatsapp_share_url?: string;
  facebook_share_url?: string;
  telegram_share_url?: string;
}

export interface BuyerRequestMatch {
  sourceType: 'catalog_product' | 'verified_seller' | 'verified_discovery';
  refId: number;
  title: string;
  sellerName: string;
  sellerVerified: boolean;
  priceEtb: number | null;
  currency: string;
  city: string;
  matchScore: number;
  url: string;
  verificationNote: string;
}

export interface BuyerRequestRecord {
  id: number;
  request_uid: string;
  buyer_user_id: number | null;
  buyer_name: string;
  buyer_phone: string;
  buyer_email: string;
  contact_protected: boolean;
  consent_to_share_contact: boolean;
  pilot_category: string;
  category_slug: string;
  title: string;
  specifications: string;
  quantity: number;
  budget_amount: number | null;
  budget_currency: CurrencyCode | string;
  delivery_city: string;
  delivery_date: string;
  reference_image_url: string;
  ai_missing_info: string[];
  ai_comparison_summary: string;
  ai_matches: BuyerRequestMatch[];
  ai_mode: string;
  matched_suppliers_count: number;
  quotes_count: number;
  accepted_quote_id: number | null;
  status: string;
  transaction_status: string;
  potential_commission_etb: number;
  confirmed_commission_etb: number;
  created_at: string;
  updated_at: string;
}

export interface RequestQuoteRecord {
  id: number;
  quote_uid: string;
  request_id: number;
  seller_user_id: number | null;
  seller_name: string;
  seller_verified: number | boolean;
  unit_price: number;
  total_price: number;
  currency: string;
  product_specs: string;
  availability: string;
  delivery_cost: number;
  estimated_delivery: string;
  warranty_return_terms: string;
  valid_until: string;
  notes: string;
  terms_accepted: number | boolean;
  commission_rate: number;
  status: string;
  created_at: string;
  updated_at: string;
}

