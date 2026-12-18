import Database from 'better-sqlite3';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDocs, writeBatch } from 'firebase/firestore';
import fs from 'node:fs';
import path from 'node:path';

// Load Firebase Config
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
if (!fs.existsSync(configPath)) {
  console.error('firebase-applet-config.json not found!');
  process.exit(1);
}
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const app = getApps().length > 0 ? getApp() : initializeApp(config);
const firestoreDb = getFirestore(app, config.firestoreDatabaseId);

const dbPath = path.resolve(process.cwd(), 'data', 'findit_ethio.db');
if (!fs.existsSync(dbPath)) {
  console.error('SQLite database not found at', dbPath);
  process.exit(1);
}
const sqliteDb = new Database(dbPath);

async function migrate() {
  console.log('🚀 Starting SQLite to Firebase Firestore migration...');
  console.log('Firestore Target Project:', config.projectId);
  console.log('Firestore Database ID:', config.firestoreDatabaseId);

  // 1. Categories
  const categories = sqliteDb.prepare('SELECT * FROM categories').all() as any[];
  console.log(`Found ${categories.length} categories in SQLite.`);
  
  const catBatch = writeBatch(firestoreDb);
  for (const cat of categories) {
    const docRef = doc(firestoreDb, 'categories', String(cat.slug));
    catBatch.set(docRef, {
      id: cat.id,
      slug: cat.slug,
      name_en: cat.name_en,
      name_am: cat.name_am || '',
      group_name: cat.group_name || '',
      description: cat.description || '',
      commission_rate: Number(cat.commission_rate) || 0.08,
      updated_at: new Date().toISOString(),
    }, { merge: true });
  }
  await catBatch.commit();
  console.log(`✅ Migrated ${categories.length} categories to Firestore.`);

  // 2. Products with Images & Specs
  const products = sqliteDb.prepare('SELECT * FROM products').all() as any[];
  const images = sqliteDb.prepare('SELECT * FROM product_images ORDER BY sort_order ASC').all() as any[];
  
  const imagesByProduct: Record<number, string[]> = {};
  for (const img of images) {
    if (!imagesByProduct[img.product_id]) imagesByProduct[img.product_id] = [];
    imagesByProduct[img.product_id].push(img.image_url);
  }

  console.log(`Found ${products.length} products in SQLite.`);
  
  // Batch in chunks of 20
  for (let i = 0; i < products.length; i += 20) {
    const chunk = products.slice(i, i + 20);
    const prodBatch = writeBatch(firestoreDb);
    for (const p of chunk) {
      const docRef = doc(firestoreDb, 'products', String(p.id));
      let parsedSpecs: any[] = [];
      try {
        parsedSpecs = JSON.parse(p.specs_json || '[]');
      } catch {
        parsedSpecs = [];
      }

      const productImages = imagesByProduct[p.id] || [];
      if (p.image_url && !productImages.includes(p.image_url)) {
        productImages.unshift(p.image_url);
      }

      prodBatch.set(docRef, {
        id: p.id,
        slug: p.slug,
        title: p.title,
        title_am: p.title_am || '',
        brand: p.brand || 'FINDIT Curated',
        model: p.model || '',
        sku: p.sku || `FE-${p.id}`,
        category_slug: p.category_slug,
        subcategory: p.subcategory || '',
        price_etb: Number(p.price_etb),
        old_price_etb: p.old_price_etb ? Number(p.old_price_etb) : null,
        wholesale_price_etb: p.wholesale_price_etb ? Number(p.wholesale_price_etb) : null,
        moq: Number(p.moq) || 1,
        stock: Number(p.stock) || 10,
        condition: p.condition || 'Brand New',
        city: p.city || 'Addis Ababa',
        country: p.country || 'Ethiopia',
        origin_type: p.origin_type || 'global',
        image_url: p.image_url || '',
        images: productImages,
        specs: parsedSpecs,
        delivery_options: p.delivery_options || 'Addis Ababa Courier & Regional Bus Cargo',
        emoji: p.emoji || '📦',
        tag: p.tag || '',
        description: p.description || '',
        description_am: p.description_am || '',
        is_featured: Boolean(p.is_featured),
        is_sponsored: Boolean(p.is_sponsored),
        is_digital: Boolean(p.is_digital),
        digital_delivery_note: p.digital_delivery_note || '',
        affiliate_url: p.affiliate_url || '',
        approval_status: p.approval_status || 'approved',
        seller_id: p.seller_id ? String(p.seller_id) : 'findit_direct',
        seller_name: p.seller_name || 'FINDIT ETHIO Direct',
        seller_verified: Boolean(p.seller_verified),
        seller_phone: p.seller_phone && p.seller_phone !== '0900094852' ? p.seller_phone : '0716904480',
        views: Number(p.views) || 0,
        sales_count: Number(p.sales_count) || 0,
        listing_type: p.listing_type || 'retail',
        negotiable: Boolean(p.negotiable),
        created_at: p.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, { merge: true });
    }
    await prodBatch.commit();
  }
  console.log(`✅ Migrated ${products.length} products to Firestore.`);

  // 3. Platform Settings
  const settings = sqliteDb.prepare('SELECT * FROM platform_settings').all() as any[];
  if (settings.length > 0) {
    const settingsDoc = doc(firestoreDb, 'platform_settings', 'config');
    const settingsObj: Record<string, any> = {};
    for (const s of settings) {
      settingsObj[s.key] = s.value;
    }
    settingsObj['updated_at'] = new Date().toISOString();
    await setDoc(settingsDoc, settingsObj, { merge: true });
    console.log(`✅ Migrated platform settings to Firestore.`);
  }

  // 4. Promo codes
  const promos = sqliteDb.prepare('SELECT * FROM promo_codes').all() as any[];
  for (const pr of promos) {
    await setDoc(doc(firestoreDb, 'promo_codes', pr.code), {
      code: pr.code,
      discount_type: pr.discount_type,
      discount_value: Number(pr.discount_value),
      min_order_etb: Number(pr.min_order_etb),
      active: Boolean(pr.active),
      uses_count: Number(pr.uses_count) || 0,
    }, { merge: true });
  }
  console.log(`✅ Migrated ${promos.length} promo codes to Firestore.`);

  // 5. Verification check
  const catSnap = await getDocs(collection(firestoreDb, 'categories'));
  const prodSnap = await getDocs(collection(firestoreDb, 'products'));
  console.log(`🎉 Migration verified in Cloud Firestore!`);
  console.log(` - Cloud Categories in Firestore: ${catSnap.size}`);
  console.log(` - Cloud Products in Firestore: ${prodSnap.size}`);
  process.exit(0);
}

migrate().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
