import os from 'node:os';
import {
  getOmniverseSetting,
  initOmniverseDatabase,
  logOmniverseAudit,
  omniverseDb,
} from '../db/omniverseDb.ts';
import {
  claimNextReadyTask,
  enqueueDueScheduledJobs,
  processSingleTask,
  recoverInterruptedTasks,
} from '../scheduler/omniverseScheduler.ts';

export class OmniverseCloudWorker {
  readonly workerId: string;
  private timer: NodeJS.Timeout | null = null;
  private runningTick = false;
  private stopped = false;

  constructor(workerId = `omniverse-worker-${os.hostname()}-${process.pid}`) {
    this.workerId = workerId;
  }

  private upsertHeartbeat(status: string, currentTaskUid: string | null = null, processedDelta = 0, recoveredDelta = 0, failedDelta = 0) {
    initOmniverseDatabase();
    omniverseDb
      .prepare(
        `INSERT INTO omniverse_workers (
          worker_id, hostname, pid, status, current_task_uid,
          processed_count, recovered_count, failed_count, last_heartbeat_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(worker_id) DO UPDATE SET
          status = excluded.status,
          current_task_uid = excluded.current_task_uid,
          processed_count = omniverse_workers.processed_count + ?,
          recovered_count = omniverse_workers.recovered_count + ?,
          failed_count = omniverse_workers.failed_count + ?,
          last_heartbeat_at = datetime('now'),
          updated_at = datetime('now')`
      )
      .run(
        this.workerId,
        os.hostname(),
        process.pid,
        status,
        currentTaskUid,
        processedDelta,
        recoveredDelta,
        failedDelta,
        processedDelta,
        recoveredDelta,
        failedDelta
      );
  }

  async runSingleCycle(): Promise<{ processed: number; recovered: number; factoryState: string }> {
    if (this.runningTick) {
      return { processed: 0, recovered: 0, factoryState: getOmniverseSetting('factory_state', 'paused') };
    }
    this.runningTick = true;
    let processed = 0;
    let recovered = 0;

    try {
      initOmniverseDatabase();
      const factoryState = getOmniverseSetting('factory_state', 'paused');
      const emergencyStop = getOmniverseSetting('emergency_stop', '0') === '1';

      if (emergencyStop || factoryState !== 'running') {
        this.upsertHeartbeat(emergencyStop ? 'emergency_stopped' : 'paused', null);
        return { processed: 0, recovered: 0, factoryState };
      }

      recovered = recoverInterruptedTasks(this.workerId);
      enqueueDueScheduledJobs();

      // Drain up to 8 ready tasks per cycle safely
      for (let i = 0; i < 8; i++) {
        const task = claimNextReadyTask();
        if (!task) break;
        this.upsertHeartbeat('running', task.task_uid);
        const res = await processSingleTask(task);
        processed += 1;
        this.upsertHeartbeat(
          'running',
          null,
          res.status === 'completed' || res.status === 'awaiting_approval' ? 1 : 0,
          0,
          res.status === 'dead_letter' || res.status === 'retry_wait' ? 1 : 0
        );
      }

      this.upsertHeartbeat('healthy_idle', null, 0, recovered, 0);
      return { processed, recovered, factoryState };
    } finally {
      this.runningTick = false;
    }
  }

  startDaemon(intervalMs = 20_000): void {
    if (this.timer) return;
    this.stopped = false;
    const recoveredOnBoot = recoverInterruptedTasks(this.workerId);
    this.upsertHeartbeat('booted', null, 0, recoveredOnBoot, 0);
    logOmniverseAudit({
      actor: this.workerId,
      actorRole: 'worker',
      action: 'worker_daemon_started',
      entityType: 'omniverse_workers',
      entityId: this.workerId,
      details: { intervalMs, recoveredOnBoot },
    });

    const safeTick = () => {
      if (this.stopped) return;
      this.runSingleCycle().catch((err) => {
        console.error('[OMNIVERSE WORKER] Cycle error:', err instanceof Error ? err.message : err);
      });
    };

    safeTick();
    this.timer = setInterval(safeTick, intervalMs);
  }

  stopDaemon(): void {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.upsertHeartbeat('stopped', null);
  }
}

// Allow running directly as a persistent 24/7 cloud background process:
// npx tsx omniverse/workers/omniverseWorker.ts
const isMainModule =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.endsWith('omniverseWorker.ts');

if (isMainModule) {
  const worker = new OmniverseCloudWorker();
  worker.startDaemon(15_000);
  const shutdown = () => {
    worker.stopDaemon();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
