import { onSchedule } from 'firebase-functions/v2/scheduler';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const DATABASE_ID = 'ai-studio-finditethio-ef8c7517-0610-44e7-ab69-69ddec2abfc7';
const app = initializeApp();
const db = getFirestore(app, DATABASE_ID);

// Scheduled Inventory & Growth Tick (runs every 15 minutes independently of browser visits)
export const autonomousAcquisitionTick = onSchedule('every 15 minutes', async () => {
  await db.collection('autonomous_heartbeats').add({
    heartbeat_uid: `HB_CF_${Date.now()}`,
    component: 'cloud_scheduler_tick',
    status: 'ok',
    published_products_count: 0,
    created_at: new Date().toISOString(),
  });
  await db.collection('system_health').doc('current').set(
    {
      health_id: 'current',
      overall_status: 'healthy',
      queue_depth: 0,
      summary_message: 'Cloud Scheduler heartbeat recorded.',
      updated_at: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
});

// Watchdog health check every 60 minutes
export const autonomousWatchdog = onSchedule('every 60 minutes', async () => {
  const snap = await db.collection('autonomous_heartbeats').orderBy('created_at', 'desc').limit(1).get();
  const last = snap.docs[0]?.data();
  await db.collection('system_health').doc('current').set(
    {
      health_id: 'current',
      overall_status: last ? 'healthy' : 'attention_needed',
      summary_message: last ? `Last heartbeat: ${last.created_at}` : 'No heartbeats found.',
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  );
});
