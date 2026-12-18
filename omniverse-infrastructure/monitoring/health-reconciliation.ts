import { initOmniverseDatabase } from '../../omniverse/db/omniverseDb.ts';
import { runDailySystemReconciliation } from '../../omniverse/scheduler/omniverseScheduler.ts';

initOmniverseDatabase();
const report = runDailySystemReconciliation('cli_health_check');
console.log(JSON.stringify(report, null, 2));
