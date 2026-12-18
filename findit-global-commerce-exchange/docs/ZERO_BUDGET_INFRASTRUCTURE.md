# FINDIT GLOBAL COMMERCE EXCHANGE (FGCX)
## Zero-Budget Infrastructure Assessment, Quota Controls & 10-Phase Rollout

### 1. Strict Isolation & Preservation Guarantee
- Directory: `findit-global-commerce-exchange/`
- Database: Independent SQLite WAL database (`findit-global-commerce-exchange/data/fgcx.db`) with 28 domain tables. Zero shared tables or mutations against `data/findit_ethio.db` or Firestore collections.
- Baseline Snapshot: `findit-global-commerce-exchange/docs/READ_ONLY_BASELINE.json` records SHA-256 hashes of all existing FINDIT files prior to creation.

### 2. Zero-Budget Infrastructure Audit
| Layer | Zero-Budget Selection | Free Quota / Limit | Paid Upgrade Trigger | Estimated Monthly Cost (Pilot) |
| :--- | :--- | :--- | :--- | :--- |
| Frontend Hosting | Static Vite SPA bundle | 100 GB bandwidth (free tier) | >100k visits/mo | $0 |
| API & Worker | Single Node.js Express + Durable SQLite Worker | Local / single container instance | Dedicated multi-region cluster | $0 |
| Database | SQLite WAL (`fgcx.db`) with soft-delete & audit log | Up to ~5M structured rows on disk | Multi-writer HA Postgres/Cloud SQL | $0 |
| AI Adapter | Rule-based bilingual EN/AM interpreter + optional `FGCX_GEMINI_API_KEY` | `FGCX_DAILY_AI_QUOTA=250` calls/day hard stop | Higher volume commercial throughput | $0 |
| Search / Discovery | Permitted supplier catalogs, manufacturer feeds & authorized directories | Respects per-connector hourly rate limits | Licensed B2B data APIs (only upon approval) | $0 |
| Payments & Custody | Recorded manual / verified provider references (Chapa/Telebirr/Bank Wire) | Zero automated card storage | Gateway transaction % only on verified paid orders | $0 fixed |

### 3. Required External Credentials (All Optional Until Authorized)
1. `FGCX_ADMIN_PASSCODE`: Independent administrator passcode (separate from existing FINDIT credentials).
2. `FGCX_SUPPLIER_API_TOKEN`: Official partner catalog credential when onboarding API-enabled wholesalers.
3. `FGCX_FX_FEED_URL`: Authorized central bank or ECB reference feed for currency conversion.
4. `FGCX_GEMINI_API_KEY`: Separate API key scoped strictly to FGCX quota budgets.

### 4. Pilot Mission: Narrow Category First
- Pilot Category: **Commercial Coffee & Agro-Processing Equipment**
- Sequence: Onboard 10 legitimate suppliers (Level 2–4 verification) -> Recruit 5 genuine buyers -> Process 3 structured buyer requirements -> Issue 2+ comparable quotations per request -> Complete 1 verified introduction & record actual fee after settlement evidence.

### 5. 10-Phase Roadmap
1. Isolated architecture, baseline hash lock & 28-table schema (`db.ts`)
2. Bilingual EN/AM Universal Buyer Request Engine & consent records
3. Multi-level Supplier Registry (`Level 0`–`Level 5`) & evidence verification
4. Permissioned Global Supplier Discovery Connectors
5. Transparent 5-Factor Weighted Matching Engine (`30/25/20/15/10`)
6. Multi-version Quotation & Deal Room Workspace (human-signed commitments)
7. Transaction Execution, Shipment Tracking & Evidence-Based Payment Reconciliation
8. Revenue Ledger separating forecast, pending, approved, invoiced, received, refunded & net revenue
9. 15-Agent Durable Task Queue, Scheduler & Quota Circuit Breaker
10. Scoped AI-to-AI Public Commerce API & End-to-End Acceptance Verification
