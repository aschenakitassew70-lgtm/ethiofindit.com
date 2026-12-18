import { getApp, getApps } from 'firebase/app';
import { getAnalytics, isSupported, logEvent, type Analytics } from 'firebase/analytics';
import firebaseConfig from '../../firebase-applet-config.json';

export type AnalyticsEventName =
  | 'page_view'
  | 'search'
  | 'view_item'
  | 'select_item'
  | 'contact_seller'
  | 'generate_lead'
  | 'add_to_favorites'
  | 'begin_checkout'
  | 'purchase'
  | 'compare_item'
  | 'seller_profile_view'
  | 'whatsapp_click';

export type ConsentLevel = 'granted' | 'essential_only';

const CONSENT_STORAGE_KEY = 'findit_analytics_consent_v1';
const ATTRIBUTION_SESSION_KEY = 'findit_utm_attribution_v1';
const SESSION_STORAGE_KEY = 'findit_session_v1';

let fallbackSessionId = '';
let firebaseAnalyticsInstance: Analytics | null = null;
let firebaseAnalyticsInitAttempted = false;
const recentDedupeMap = new Map<string, number>();

export function getAnalyticsSessionId(): string {
  try {
    const existing = localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing;
    const fresh = `fe-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    localStorage.setItem(SESSION_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    if (!fallbackSessionId) {
      fallbackSessionId = `fe-anon-${Date.now().toString(36)}`;
    }
    return fallbackSessionId;
  }
}

export function getAnalyticsConsent(): ConsentLevel {
  try {
    const val = localStorage.getItem(CONSENT_STORAGE_KEY);
    return val === 'essential_only' ? 'essential_only' : 'granted';
  } catch {
    return 'granted';
  }
}

export function setAnalyticsConsent(level: ConsentLevel): void {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, level);
  } catch {
    // ignore storage errors
  }
}

export function hasAnalyticsConsentBannerBeenDismissed(): boolean {
  try {
    return localStorage.getItem('findit_analytics_notice_ack_v1') === '1';
  } catch {
    return false;
  }
}

export function dismissAnalyticsNotice(): void {
  try {
    localStorage.setItem('findit_analytics_notice_ack_v1', '1');
  } catch {
    // ignore
  }
}

export interface SessionAttribution {
  referrerSource: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export function getSessionAttribution(): SessionAttribution {
  try {
    const params = new URLSearchParams(window.location.search);
    const urlUtmSource = (params.get('utm_source') || '').trim().toLowerCase().slice(0, 64);
    const urlUtmMedium = (params.get('utm_medium') || '').trim().toLowerCase().slice(0, 64);
    const urlUtmCampaign = (params.get('utm_campaign') || '').trim().slice(0, 80);

    let refHost = 'direct';
    if (document.referrer) {
      try {
        const parsed = new URL(document.referrer);
        const h = parsed.hostname.replace(/^www\./, '').toLowerCase();
        if (h && h !== window.location.hostname.replace(/^www\./, '').toLowerCase()) {
          refHost = h;
        }
      } catch {
        // ignore invalid referrer
      }
    }

    const storedRaw = sessionStorage.getItem(ATTRIBUTION_SESSION_KEY);
    const stored: SessionAttribution | null = storedRaw ? JSON.parse(storedRaw) : null;

    const merged: SessionAttribution = {
      referrerSource: refHost !== 'direct' ? refHost : stored?.referrerSource || 'direct',
      utmSource: urlUtmSource || stored?.utmSource || '',
      utmMedium: urlUtmMedium || stored?.utmMedium || '',
      utmCampaign: urlUtmCampaign || stored?.utmCampaign || '',
    };

    sessionStorage.setItem(ATTRIBUTION_SESSION_KEY, JSON.stringify(merged));
    return merged;
  } catch {
    return {
      referrerSource: 'direct',
      utmSource: '',
      utmMedium: '',
      utmCampaign: '',
    };
  }
}

export async function initFirebaseAnalyticsIfAvailable(dynamicMeasurementId?: string): Promise<void> {
  if (firebaseAnalyticsInitAttempted) return;
  if (getAnalyticsConsent() !== 'granted') return;

  const measurementId = (dynamicMeasurementId || firebaseConfig.measurementId || '').trim();
  if (!measurementId) return;
  firebaseAnalyticsInitAttempted = true;

  try {
    const supported = await isSupported();
    if (!supported || getApps().length === 0) return;
    firebaseAnalyticsInstance = getAnalytics(getApp());
  } catch {
    firebaseAnalyticsInstance = null;
  }
}

function mapToGa4Payload(
  eventName: AnalyticsEventName,
  details: {
    productId?: number;
    productTitle?: string;
    categorySlug?: string;
    queryText?: string;
    priceEtb?: number;
    orderNumber?: string;
    pagePath?: string;
    channel?: string;
  }
): Record<string, unknown> {
  switch (eventName) {
    case 'page_view':
      return { page_path: details.pagePath || window.location.pathname };
    case 'search':
      return { search_term: (details.queryText || '').slice(0, 100) };
    case 'view_item':
    case 'select_item':
    case 'add_to_favorites':
      return {
        currency: 'ETB',
        value: Number(details.priceEtb || 0),
        items: details.productId
          ? [
              {
                item_id: String(details.productId),
                item_name: details.productTitle || `Product #${details.productId}`,
                item_category: details.categorySlug || '',
                price: Number(details.priceEtb || 0),
              },
            ]
          : [],
      };
    case 'begin_checkout':
      return { currency: 'ETB', value: Number(details.priceEtb || 0) };
    case 'purchase':
      return {
        transaction_id: details.orderNumber || `ord-${Date.now()}`,
        currency: 'ETB',
        value: Number(details.priceEtb || 0),
      };
    default:
      return {
        event_category: details.categorySlug || 'marketplace',
        method: details.channel || eventName,
        value: Number(details.priceEtb || 0),
      };
  }
}

export function trackFirstPartyAndGa4Event(params: {
  sessionId: string;
  authToken?: string | null;
  eventType: AnalyticsEventName;
  productId?: number;
  productTitle?: string;
  categorySlug?: string;
  queryText?: string;
  pagePath?: string;
  city?: string;
  country?: string;
  searchResultsCount?: number | null;
  priceEtb?: number;
  orderNumber?: string;
  brandTag?: string;
  sellerIdTarget?: number | null;
  channel?: string;
}): void {
  if (!params.sessionId) return;
  if (getAnalyticsConsent() !== 'granted') return;

  const dedupeKey = `${params.eventType}:${params.productId || ''}:${params.categorySlug || ''}:${(params.queryText || '').toLowerCase()}:${params.pagePath || ''}`;
  const now = Date.now();
  const prevTs = recentDedupeMap.get(dedupeKey);
  if (prevTs && now - prevTs < 3500) {
    return;
  }
  recentDedupeMap.set(dedupeKey, now);
  if (recentDedupeMap.size > 150) {
    const oldestKey = recentDedupeMap.keys().next().value;
    if (oldestKey) recentDedupeMap.delete(oldestKey);
  }

  const attribution = getSessionAttribution();

  // 1. Dispatch to Firebase Analytics / gtag if configured (non-blocking)
  try {
    const gaPayload = mapToGa4Payload(params.eventType, {
      productId: params.productId,
      productTitle: params.productTitle,
      categorySlug: params.categorySlug,
      queryText: params.queryText,
      priceEtb: params.priceEtb,
      orderNumber: params.orderNumber,
      pagePath: params.pagePath,
      channel: params.channel,
    });
    if (firebaseAnalyticsInstance) {
      logEvent(firebaseAnalyticsInstance, params.eventType as string, gaPayload);
    }
    const winGtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof winGtag === 'function') {
      winGtag('event', params.eventType, gaPayload);
    }
  } catch {
    // ignore analytics SDK blockers
  }

  // 2. First-party privacy-conscious SQLite aggregation
  fetch('/api/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(params.authToken ? { Authorization: `Bearer ${params.authToken}` } : {}),
    },
    body: JSON.stringify({
      sessionId: params.sessionId,
      eventType: params.eventType,
      productId: params.productId,
      categorySlug: params.categorySlug,
      queryText: params.queryText,
      referrerSource: attribution.referrerSource,
      utmSource: attribution.utmSource,
      utmMedium: attribution.utmMedium,
      utmCampaign: attribution.utmCampaign,
      pagePath: params.pagePath || window.location.pathname,
      city: params.city,
      country: params.country,
      searchResultsCount: params.searchResultsCount,
      dedupeKey,
      brandTag: params.brandTag,
      sellerIdTarget: params.sellerIdTarget,
    }),
  }).catch(() => {});
}

export function sendEngagementPing(sessionId: string, durationSec: number, authToken?: string | null): void {
  if (!sessionId || durationSec <= 0 || getAnalyticsConsent() !== 'granted') return;
  const payload = JSON.stringify({
    sessionId,
    eventType: 'session_ping',
    durationSec: Math.round(durationSec),
  });
  try {
    if (navigator.sendBeacon && !authToken) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/events', blob);
      return;
    }
  } catch {
    // fallback to fetch
  }
  fetch('/api/events', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: payload,
    keepalive: true,
  }).catch(() => {});
}
