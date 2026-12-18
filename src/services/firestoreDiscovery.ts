import { collection, doc, getDocs, limit, orderBy, query, setDoc, where } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { DiscoveryControlOverview, DiscoveryItem } from '../types/discovery';

const ITEMS_COL = 'discoveryItems';
const RUNS_COL = 'discoveryRuns';
const SOURCES_COL = 'discoverySources';
const APPROVALS_COL = 'discoveryApprovals';
const ANALYTICS_COL = 'discoveryAnalytics';

/**
 * Fetch publicly approved live discoveries for a department (bounded limit <= 20).
 */
export async function fetchApprovedDiscoveryItemsFromFirestore(
  departmentSlug?: string
): Promise<DiscoveryItem[]> {
  try {
    const q = departmentSlug
      ? query(
          collection(db, ITEMS_COL),
          where('status', '==', 'approved'),
          where('department_slug', '==', departmentSlug),
          orderBy('last_verified_at', 'desc'),
          limit(10)
        )
      : query(
          collection(db, ITEMS_COL),
          where('status', '==', 'approved'),
          orderBy('last_verified_at', 'desc'),
          limit(50)
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: Number(data.numeric_id || 0),
        doc_id: String(data.doc_id || d.id),
        slug: String(data.slug || d.id),
        department_slug: String(data.department_slug || ''),
        department_name: String(data.department_name || ''),
        department_name_am: '',
        category_slug: String(data.category_slug || ''),
        title: String(data.title || ''),
        title_am: String(data.title_am || ''),
        description: String(data.description || ''),
        specs: [],
        image_url: String(data.image_url || ''),
        image_verified: Boolean(data.image_url),
        price_amount: typeof data.price_etb === 'number' ? data.price_etb : null,
        price_currency: 'ETB',
        price_etb: typeof data.price_etb === 'number' ? data.price_etb : null,
        price_display: String(data.price_display || 'Price not published by source'),
        seller_name: String(data.seller_name || data.source_name || ''),
        seller_contact: '',
        source_name: String(data.source_name || ''),
        source_domain: String(data.source_domain || ''),
        source_url: String(data.source_url || ''),
        canonical_url: String(data.source_url || ''),
        location: String(data.location || 'Ethiopia'),
        listing_type: (data.listing_type as DiscoveryItem['listing_type']) || 'physical',
        source_verified: Boolean(data.source_verified),
        http_status: 200,
        freshness_label: 'Verified today',
        status: 'approved',
        duplicate_of_id: null,
        invite_sent_at: null,
        seller_verification_requested: false,
        click_count: Number(data.click_count || 0),
        search_impressions: 0,
        discovered_at: String(data.discovered_at || ''),
        last_verified_at: String(data.last_verified_at || ''),
        expires_at: null,
        created_at: String(data.discovered_at || ''),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, ITEMS_COL);
    return [];
  }
}

/**
 * Sync admin Live Discovery overview records to Firestore (strictly gated behind verified Firebase Admin session).
 */
export async function syncDiscoveryOverviewToFirestore(
  overview: DiscoveryControlOverview
): Promise<{ synced: number; skippedReason?: string }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return { synced: 0, skippedReason: 'Firebase Admin sign-in inactive.' };
  }

  let synced = 0;

  // 1. Sync compact analytics rollup
  try {
    await setDoc(
      doc(db, ANALYTICS_COL, 'live_summary'),
      {
        metric_id: 'live_summary',
        total_today: Number(overview.metrics.totalDiscoveriesToday || 0),
        pending_count: Number(overview.metrics.pendingApprovals || 0),
        approved_count: Number(overview.metrics.approvedDiscoveries || 0),
        duplicate_count: Number(overview.metrics.duplicatesDetected || 0),
        expired_count: Number(overview.metrics.expiredListings || 0),
        category_counts_json: JSON.stringify(
          overview.departmentBreakdown.map((d) => ({
            slug: d.department_slug,
            name: d.department_name,
            approved: d.approved_count,
            pending: d.pending_count,
          }))
        ).slice(0, 3900),
        top_clicked_json: JSON.stringify(
          overview.mostClickedDiscoveries.slice(0, 10).map((i) => ({
            doc_id: i.doc_id,
            title: i.title.slice(0, 80),
            clicks: i.click_count,
          }))
        ).slice(0, 3900),
        updated_at: new Date().toISOString().slice(0, 64),
      },
      { merge: true }
    );
    synced += 1;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${ANALYTICS_COL}/live_summary`);
  }

  // 2. Sync sources (bounded)
  for (const s of overview.sources.slice(0, 25)) {
    const safeId = s.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    try {
      await setDoc(
        doc(db, SOURCES_COL, safeId),
        {
          source_id: safeId,
          name: s.name.slice(0, 120),
          domain: s.domain.slice(0, 120),
          country: s.country.slice(0, 80),
          robots_status: s.robots_status,
          enabled: Boolean(s.enabled),
          total_checked: Number(s.total_checked || 0),
          total_verified: Number(s.total_verified || 0),
          last_checked_at: (s.last_checked_at || new Date().toISOString()).slice(0, 64),
        },
        { merge: true }
      );
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${SOURCES_COL}/${safeId}`);
    }
  }

  // 3. Sync recent runs (bounded)
  for (const r of overview.recentRuns.slice(0, 10)) {
    const safeId = r.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    try {
      await setDoc(
        doc(db, RUNS_COL, safeId),
        {
          run_id: safeId,
          status: r.status,
          trigger_type: r.trigger_type,
          sources_checked: Number(r.sources_checked || 0),
          items_found: Number(r.items_found || 0),
          items_verified: Number(r.items_verified || 0),
          duplicates_skipped: Number(r.duplicates_skipped || 0),
          expired_removed: Number(r.expired_removed || 0),
          failed_jobs: Number(r.failed_jobs || 0),
          started_at: r.started_at.slice(0, 64),
          finished_at: (r.finished_at || r.started_at).slice(0, 64),
        },
        { merge: true }
      );
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${RUNS_COL}/${safeId}`);
    }
  }

  // 4. Sync latest approved + pending items (capped batch)
  const itemsBatch = [...overview.approvedItems.slice(0, 110), ...overview.pendingItems.slice(0, 40)];
  for (const item of itemsBatch) {
    const safeDocId = item.doc_id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (!/^https?:\/\//.test(item.source_url)) continue;
    try {
      await setDoc(
        doc(db, ITEMS_COL, safeDocId),
        {
          doc_id: safeDocId,
          slug: item.slug.slice(0, 140),
          department_slug: item.department_slug.slice(0, 64),
          department_name: item.department_name.slice(0, 80),
          category_slug: item.category_slug.slice(0, 64),
          title: item.title.slice(0, 200),
          title_am: (item.title_am || '').slice(0, 220),
          description: (item.description || '').slice(0, 2000),
          image_url: (item.image_url || '').slice(0, 1000),
          price_etb: typeof item.price_etb === 'number' ? item.price_etb : null,
          price_display: item.price_display.slice(0, 80),
          seller_name: item.seller_name.slice(0, 120),
          source_name: item.source_name.slice(0, 120),
          source_domain: item.source_domain.slice(0, 120),
          source_url: item.source_url.slice(0, 1000),
          location: item.location.slice(0, 100),
          listing_type: item.listing_type,
          source_verified: Boolean(item.source_verified),
          status: item.status,
          click_count: Number(item.click_count || 0),
          discovered_at: item.discovered_at.slice(0, 64),
          last_verified_at: item.last_verified_at.slice(0, 64),
        },
        { merge: true }
      );
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${ITEMS_COL}/${safeDocId}`);
    }
  }

  // 5. Sync recent approvals
  for (const ap of overview.recentApprovals.slice(0, 20)) {
    const safeApId = `ap_${ap.id}`;
    const itemDocId = `disc_${ap.discovery_item_id}`;
    try {
      await setDoc(
        doc(db, APPROVALS_COL, safeApId),
        {
          approval_id: safeApId,
          item_doc_id: itemDocId,
          action: ap.action as 'approve' | 'reject' | 'duplicate' | 'verify_seller' | 'invite_seller' | 'expire',
          new_status: ap.new_status as 'pending_review' | 'approved' | 'rejected' | 'duplicate' | 'expired',
          admin_uid: currentUser.uid.slice(0, 128),
          created_at: ap.created_at.slice(0, 64),
        },
        { merge: true }
      );
      synced += 1;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `${APPROVALS_COL}/${safeApId}`);
    }
  }

  return { synced };
}
