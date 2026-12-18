# FINDIT OMNIVERSE — Isolated Add-Only Architecture & Deployment Guide

## 1. Isolation Guarantee
- **Database**: Isolated SQLite database at `./data/findit_omniverse.db` (`omniverse_*` tables).
- **Read-Only Legacy Bridge**: Existing `./data/findit_ethio.db` is accessed strictly with `{ readonly: true }`. Zero writes, zero schema migrations, and zero modifications are performed on existing tables or files.
- **Independent Modules**:
  - `omniverse/db/omniverseDb.ts` — Isolated DB tables, settings, canonical hashes, audit logs.
  - `omniverse/security/omniverseSecurity.ts` — Independent RBAC, scrypt admin setup/login, HMAC tokens, SSRF validation, server-only credential reporting.
  - `omniverse/discovery/productDiscoveryService.ts` — Permitted public URL scouting, deduplication, bilingual copy generation.
  - `omniverse/suppliers/supplierNetworkService.ts` — Searchable verified supplier registry.
  - `omniverse/acquisition/acquisitionAndEmailService.ts` — 7-stage seller pipeline, approval-gated Gmail/Resend dispatch, daily caps, bounce & unsubscribe suppression.
  - `omniverse/crm/buyerMatchingService.ts` — Buyer inquiry matching against live verified inventory.
  - `omniverse/revenue/zeroDollarRevenueEngine.ts` — Zero-dollar monetization tracker separating collected vs projected revenue with owner approval gates.
  - `omniverse/analytics/omniverseAnalyticsService.ts` — Real execution analytics & read-only marketplace telemetry.
  - `omniverse/agents/omniverseAgents.ts` — 10 autonomous AI agents with checkpointing and failure escalation.
  - `omniverse/scheduler/omniverseScheduler.ts` — Durable task queue, crash recovery, exponential backoff retries, Dead-Letter Queue, START/PAUSE/RESUME/EMERGENCY STOP.
  - `omniverse/workers/omniverseWorker.ts` — Persistent 24/7 cloud worker process (`npx tsx omniverse/workers/omniverseWorker.ts`).
  - `omniverse/api/omniverseRouter.ts` & `standaloneServer.ts` — Express API + standalone runtime.
  - `omniverse/dashboard/OmniverseCommandCenter.tsx` & `OmniverseApp.tsx` — Standalone Command Center UI.

## 2. Running 24/7 Cloud Worker Independently
```bash
# Terminal 1: Start standalone Omniverse API + worker on port 3100
npx tsx omniverse/api/standaloneServer.ts

# OR Terminal 2: Run auto-restarting background worker supervisor
bash omniverse-infrastructure/jobs/run-omniverse-worker.sh
```

## 3. Optional Port 3000 Mounting (Requires Owner Approval)
Because all existing files are preserved strictly read-only, mounting `/omniverse` and `/api/omniverse/*` on the main port 3000 server requires adding 2 lines to `server.ts` and a `/omniverse` route check in `src/main.tsx`. Zero changes are needed in `App.tsx`, navigation, database schemas, or payments.
