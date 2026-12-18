import {
  collection,
  doc,
  getDocs,
  setDoc,
  query,
  where,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { Category, Product, MarketplaceUser } from '../types/marketplace';

export const PRODUCTS_COLLECTION = 'products';
export const CATEGORIES_COLLECTION = 'categories';
export const USERS_COLLECTION = 'users';
export const SELLER_PROFILES_COLLECTION = 'seller_profiles';
export const ORDERS_COLLECTION = 'orders';

/**
 * Real-time listener for approved products matching hardened Firestore list rule
 */
export function subscribeToProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, PRODUCTS_COLLECTION), where('approval_status', '==', 'approved'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: Product[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const numericId = Number(data.id);
        if (!Number.isInteger(numericId) || numericId <= 0) return;
        list.push({
          id: numericId,
          slug: data.slug || docSnap.id,
          title: data.title || 'Untitled Listing',
          title_am: data.title_am || '',
          brand: data.brand || 'FINDIT Curated',
          model: data.model || '',
          sku: data.sku || `FE-${docSnap.id}`,
          category_slug: data.category_slug || 'electronics-gadgets',
          subcategory: data.subcategory || '',
          price_etb: Number(data.price_etb) || 0,
          old_price_etb: data.old_price_etb ? Number(data.old_price_etb) : null,
          wholesale_price_etb: data.wholesale_price_etb ? Number(data.wholesale_price_etb) : null,
          moq: Number(data.moq) || 1,
          stock: Number(data.stock) || 0,
          condition: data.condition || 'Brand New',
          city: data.city || 'Addis Ababa',
          country: data.country || 'Ethiopia',
          origin_type: data.origin_type || 'global',
          image_url: data.image_url || '',
          images: Array.isArray(data.images)
            ? data.images.map((img: string, idx: number) => ({
                id: idx + 1,
                product_id: numericId,
                image_url: img,
                sort_order: idx,
                is_primary: idx === 0,
              }))
            : [],
          specs: Array.isArray(data.specs) ? data.specs : [],
          delivery_options: data.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo',
          emoji: data.emoji || '📦',
          tag: data.tag || '',
          description: data.description || '',
          description_am: data.description_am || '',
          is_featured: Boolean(data.is_featured),
          is_sponsored: Boolean(data.is_sponsored),
          is_digital: Boolean(data.is_digital),
          digital_delivery_note: data.digital_delivery_note || '',
          affiliate_url: data.affiliate_url || '',
          approval_status: 'approved',
          seller_id: data.seller_id ? Number(data.seller_id) || null : null,
          seller_name: data.seller_name || 'FINDIT ETHIO Direct',
          seller_verified: Boolean(data.seller_verified),
          seller_phone: data.seller_phone || '0716904480',
          views: Number(data.views) || 0,
          sales_count: Number(data.sales_count) || 0,
          avg_rating: Number(data.avg_rating) || 0,
          review_count: Number(data.review_count) || 0,
          listing_type: data.listing_type || 'retail',
          negotiable: data.negotiable !== false,
          created_at: data.created_at || new Date().toISOString(),
        });
      });
      list.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
      handleFirestoreError(err, OperationType.LIST, PRODUCTS_COLLECTION);
    }
  );
}

/**
 * Fetch all categories from Firestore
 */
export async function getCloudCategories(): Promise<Category[]> {
  try {
    const snap = await getDocs(collection(db, CATEGORIES_COLLECTION));
    const list: Category[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      list.push({
        id: Number(d.id) || list.length + 1,
        slug: d.slug || docSnap.id,
        name_en: d.name_en || docSnap.id,
        name_am: d.name_am || '',
        group_name: d.group_name || 'General',
        description: d.description || '',
        commission_rate: Number(d.commission_rate) || 0.08,
      });
    });
    return list;
  } catch (err) {
    console.warn('Firestore offline/unavailable (categories fallback to local):', err);
    return [];
  }
}

/**
 * Sync newly submitted listing to Firestore only when Firebase Auth verified session is present.
 * Never sets privileged flags (approval_status='approved', seller_verified=true, is_featured=true) from client.
 */
export async function createCloudListing(productData: {
  id?: number;
  title: string;
  title_am?: string;
  category_slug: string;
  price_etb: number;
  brand?: string;
  model?: string;
  stock?: number;
  moq?: number;
  condition?: string;
  city?: string;
  country?: string;
  origin_type?: string;
  image_url?: string;
  images?: string[];
  specs?: Array<{ label: string; value: string }>;
  delivery_options?: string;
  description?: string;
  description_am?: string;
  seller_id?: string | number;
  seller_name?: string;
  seller_phone?: string;
  listing_type?: string;
  negotiable?: boolean;
}): Promise<string> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return '';
  }

  const newId = String(productData.id || Date.now());
  const slug =
    productData.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') + `-${newId.slice(-4)}`;

  const docRef = doc(db, PRODUCTS_COLLECTION, newId);
  const payload = {
    id: Number(newId),
    slug,
    title: productData.title.slice(0, 160),
    title_am: (productData.title_am || '').slice(0, 180),
    brand: (productData.brand || 'FINDIT Merchant').slice(0, 80),
    model: (productData.model || '').slice(0, 80),
    sku: `FE-${newId.slice(-6)}`,
    category_slug: productData.category_slug.slice(0, 64),
    subcategory: '',
    price_etb: Number(productData.price_etb),
    old_price_etb: null,
    wholesale_price_etb: null,
    moq: Number(productData.moq) || 1,
    stock: Number(productData.stock) || 1,
    condition: productData.condition || 'Brand New',
    city: (productData.city || 'Addis Ababa').slice(0, 80),
    country: (productData.country || 'Ethiopia').slice(0, 80),
    origin_type: productData.origin_type === 'local' ? 'local' : 'global',
    image_url: productData.image_url || productData.images?.[0] || '',
    images: (productData.images || (productData.image_url ? [productData.image_url] : [])).slice(0, 10),
    specs: (productData.specs || []).slice(0, 20),
    delivery_options: productData.delivery_options || 'Addis Ababa Same-Day Courier & Bus Cargo',
    emoji: '📦',
    tag: 'New Listing',
    description: (productData.description || '').slice(0, 4000),
    description_am: (productData.description_am || '').slice(0, 4000),
    is_featured: false,
    is_sponsored: false,
    is_digital: false,
    digital_delivery_note: '',
    affiliate_url: '',
    approval_status: 'pending',
    seller_uid: auth.currentUser.uid,
    seller_id: String(productData.seller_id || auth.currentUser.uid),
    seller_name: (productData.seller_name || 'Independent Seller').slice(0, 120),
    seller_verified: false,
    seller_phone: productData.seller_phone || '0716904480',
    views: 0,
    sales_count: 0,
    listing_type: productData.listing_type || 'retail',
    negotiable: productData.negotiable !== false,
    created_at: new Date().toISOString(),
    cloud_synced_at: new Date().toISOString(),
  };

  try {
    await setDoc(docRef, payload);
    return newId;
  } catch (err) {
    console.warn('Firestore offline/unavailable (listing cloud sync deferred):', err);
    return newId;
  }
}

/**
 * Sync pending seller onboarding application to Firestore when Firebase Auth verified session is present.
 * Never self-assigns approved or verified flags from client.
 */
export async function saveCloudSellerApplication(sellerData: {
  userId: string;
  fullName: string;
  businessName: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  businessCategory: string;
  sellerDescription: string;
  logoUrl?: string;
  verificationDocs?: string[];
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }

  const uid = auth.currentUser.uid;
  const profileRef = doc(db, SELLER_PROFILES_COLLECTION, uid);
  const payload = {
    uid,
    user_id: String(sellerData.userId),
    business_name: sellerData.businessName.slice(0, 140),
    business_category: sellerData.businessCategory.slice(0, 80),
    seller_description: sellerData.sellerDescription.slice(0, 2000),
    city: sellerData.city.slice(0, 80),
    address: sellerData.address.slice(0, 200),
    logo_url: sellerData.logoUrl || '',
    verification_docs: (sellerData.verificationDocs || []).slice(0, 10),
    phone_verified: false,
    application_status: 'pending',
    seller_verified: false,
    created_at: new Date().toISOString(),
  };

  try {
    await setDoc(profileRef, payload, { merge: true });
  } catch (err) {
    console.warn('Firestore offline/unavailable (seller profile sync deferred):', err);
  }
}

/**
 * Sync own non-privileged user profile fields to Firestore when Firebase Auth verified session is present.
 */
export async function saveCloudUser(user: Partial<MarketplaceUser> & { id: string | number }): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }
  const uid = auth.currentUser.uid;
  const userRef = doc(db, USERS_COLLECTION, uid);
  try {
    await setDoc(
      userRef,
      {
        uid,
        id: String(user.id),
        name: String(user.name || '').slice(0, 120),
        email: String(user.email || auth.currentUser.email || '').slice(0, 160),
        phone: String(user.phone || '').slice(0, 40),
        city: String(user.city || 'Addis Ababa').slice(0, 80),
        role: 'buyer',
        seller_verified: false,
        verification_status: 'none',
        updated_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Firestore offline/unavailable (user sync deferred):', err);
  }
}

/**
 * Sync order summary to Firestore when Firebase Auth verified session is present.
 */
export async function saveCloudOrder(orderData: {
  order_number: string;
  buyer_name: string;
  buyer_phone: string;
  buyer_email?: string;
  delivery_city: string;
  delivery_country: string;
  delivery_address: string;
  total_etb: number;
  items: Array<{
    product_id: number | string;
    product_title: string;
    quantity: number;
    unit_price_etb: number;
  }>;
}): Promise<void> {
  if (!auth.currentUser || !auth.currentUser.emailVerified) {
    return;
  }
  const orderRef = doc(db, ORDERS_COLLECTION, orderData.order_number);
  try {
    await setDoc(orderRef, {
      order_number: orderData.order_number.slice(0, 64),
      buyer_uid: auth.currentUser.uid,
      buyer_name: orderData.buyer_name.slice(0, 120),
      buyer_phone: orderData.buyer_phone.slice(0, 40),
      buyer_email: (orderData.buyer_email || '').slice(0, 160),
      delivery_city: orderData.delivery_city.slice(0, 80),
      delivery_country: orderData.delivery_country.slice(0, 80),
      delivery_address: orderData.delivery_address.slice(0, 300),
      total_etb: Number(orderData.total_etb) || 0,
      items: orderData.items.slice(0, 50),
      order_status: 'placed',
      payment_status: 'pending_verification',
      settlement_status: 'pending_verification',
      created_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Firestore offline/unavailable (order sync deferred):', err);
  }
}
