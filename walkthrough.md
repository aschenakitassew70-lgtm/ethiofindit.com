# Security Summary

**Reviewed Files**: 22  
**Issues Resolved**: 9  

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Cloud Firestore Rules | `firestore.rules` | 1 | Public `products`, `orders`, `users`, and `seller_profiles` rules allowed overly broad writes or client-set privileged flags. | High | Fixed | Deployed hardened rules enforcing verified-owner checks, server-only approval/verification fields, and strict document constraints. |
| Role Privilege Bypass | `server.ts` | 4824 | `POST /api/launch/featured` allowed any signed-in buyer to submit or toggle featured placement flows without seller/admin enforcement. | High | Fixed | Restricted `POST /api/launch/featured` to approved `seller` and `admin` roles and required unique Telebirr/CBE payment references for non-admin sellers. |
| Featured Listing Payment Gate | `server.ts` | 1598 | Sellers could request `is_featured` or `is_sponsored` on `POST /api/products` without supplying a payment reference, and clients did not validate it. | Medium | Fixed | Added server and client checks requiring a valid unique `promotion_reference` (min 6 alphanumeric chars) before non-admin promotion requests enter the Admin queue. |
| Payment Reference Replay | `server.ts` | 1927 | Identical Telebirr or CBE Birr transaction reference numbers could be reused across multiple orders, boosts, or subscription upgrades. | High | Fixed | Added cross-table duplicate reference validation (`payments`, `listing_promotions`, and `subscription_requests`) rejecting reused transaction IDs with HTTP 400. |
| Unverified Order Refund & Double Refund | `server.ts` | 2714 | Refunds could be triggered against unpaid (`cod_pending`) orders or re-triggered on already-refunded orders, distorting stock and wallet totals. | High | Fixed | Restricted `POST /api/admin/orders/:id/refund` strictly to `payment_status = 'paid'` orders not yet refunded, reversed settlement holds and `total_earned_etb` accurately, and restored inventory once. |
| Paid-Order Buyer Cancellation Drift | `server.ts` | 2521 | Buyer cancellation on paid orders left seller delivery settlement holds (`escrow_holds` / `held_balance_etb`) active without reversal. | High | Fixed | Updated `POST /api/orders/:id/cancel` to reverse seller settlement holds, mark `payment_status = 'refunded'`, and log reversal entries in `wallet_transactions` inside an atomic SQLite transaction. |
| Broken Dispute Report Schema | `src/components/TrustAndSafetyPortal.tsx` | 22 | `TrustAndSafetyPortal` submitted `'listing'|'seller'|'order'` and `target_id` while `POST /api/disputes` requires `'product_report'|'fraud_report'|'order_dispute'` and `targetId`. | Medium | Fixed | Aligned `TrustAndSafetyPortal.tsx` request types and `targetId` key with the backend schema so buyer fraud/listing/order reports persist reliably. |
| Delivery Status Validation | `server.ts` | 4595 | `POST /api/delivery/shipments/:id/status` lacked strict status enum enforcement and partner ownership guard ordering. | Medium | Fixed | Enforced explicit allowed status values (`unassigned`, `assigned`, `picked_up`, `in_transit`, `delivered`, `failed`) and verified driver/admin authorization before applying updates. |
| Transitive Dependency Advisory | `bun.lock` | 1 | `bun audit` reports transitive `@grpc/grpc-js@1.9.16` advisories inside `firebase > @firebase/firestore`. | Low | Needs Follow-Up | Track Firebase SDK minor/major upgrades carefully with compatibility testing in a dedicated maintenance window. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `src/server/aiEngine.ts` | All LLM keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`) are read only on the backend via `process.env` and never sent to the browser. |
| Database Queries | `server.ts` | All SQLite queries use parameterized prepared statements (`db.prepare(...).run/get/all(...)`) and atomic `db.transaction(...)` blocks. |
| Authentication & Sessions | `server.ts` | Passwords use random salts with `crypto.scryptSync` + `crypto.timingSafeEqual`, and session tokens are stored as SHA-256 hashes with expiration checks. |
| WebSocket Protection | `server.ts` & `src/server/realtime.ts` | `/ws` requires a valid active session token (closing unauthorized sockets with `4001`), enforces `maxPayload: 65536`, handles malformed JSON safely, and applies per-socket frame rate limiting. |
| Non-Custodial Settlement Copy | `src/components/CartDrawer.tsx` & `src/components/PolicyModal.tsx` | Replaced ambiguous bank/escrow custody language with accurate `"Verified Payment & Delivery Settlement Hold"` disclosures and manual Telebirr/CBE verification steps. |

## PoC Verification

### 1. Telebirr Payment Reference Replay & Double-Refund Prevention
#### Summary
| Field | Value |
|---|---|
| Issue Type | Payment Reference Reuse & Refund Integrity |
| Impact | High |
| Affected File | `server.ts:1927`, `server.ts:2714` |
| Test Scenario | Submitted `POST /api/orders` with `paymentReference: "TEST-TELEBIRR-REF-991"`, re-submitted a second order with the same reference, tested `POST /api/admin/orders/:id/refund` before verification, verified payment, refunded once, and attempted a second refund. |

#### How It Was Fixed
`isPaymentReferenceDuplicate()` queries across `payments`, `listing_promotions`, and `subscription_requests` to reject any reused Telebirr or CBE Birr reference with HTTP `400`. `POST /api/admin/orders/:id/refund` checks that `payment_status === 'paid'` and `order_status !== 'refunded'` inside an atomic transaction before restoring stock and reversing seller settlement holds.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Second `POST /api/orders` arrives with `"TEST-TELEBIRR-REF-991"` | `isPaymentReferenceDuplicate()` matches existing payment row and returns HTTP `400`. |
| 2 | `POST /api/admin/orders/:id/refund` runs while order is `manual_pending` | Blocked with HTTP `400` because payment has not been verified (`paid`). |
| 3 | Order is marked `paid` and refunded once | Stock restores from `8` back to `10` and `escrow_status` becomes `'refunded'`. |
| 4 | Second `POST /api/admin/orders/:id/refund` runs | Blocked with HTTP `400` (already refunded). |

#### Conclusion
**Fix Verified** - Duplicate Telebirr/CBE references cannot be replayed across orders or boosts, unpaid orders cannot be refunded, and double-refunds are blocked idempotently.

---

### 2. Role Isolation on Launch Featured Promotions & Shipment Updates
#### Summary
| Field | Value |
|---|---|
| Issue Type | Broken Access Control |
| Impact | High |
| Affected File | `server.ts:4824`, `server.ts:4595` |
| Test Scenario | Signed-in buyer calls `POST /api/launch/featured` and `POST /api/delivery/shipments/:id/status` with `status: "delivered"` and `status: "bogus_status"`. |

#### How It Was Fixed
Added `requireRole(['seller', 'admin'])` plus seller approval checks on `/api/launch/featured`, and enforced strict delivery status validation + driver/admin authorization on `/api/delivery/shipments/:id/status`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Buyer bearer token calls `POST /api/launch/featured` | `requireRole(['seller', 'admin'])` rejects with HTTP `403`. |
| 2 | Buyer bearer token sends `status: "bogus_status"` to `/api/delivery/shipments/:id/status` | Allowed-status whitelist rejects with HTTP `400`. |
| 3 | Buyer bearer token sends `status: "delivered"` to `/api/delivery/shipments/:id/status` | Non-driver/non-admin check rejects with HTTP `403`. |

#### Conclusion
**Fix Verified** - Buyers cannot invoke seller/admin featured promotion endpoints or mutate delivery shipment statuses.

---

### 3. WebSocket Session Boundary & Malformed Frame Guard
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthenticated Socket Access & Unhandled Frame Parsing |
| Impact | Medium |
| Affected File | `server.ts:5868`, `src/server/realtime.ts:45` |
| Test Scenario | Connected to `ws://localhost:3000/ws` without a token, then connected with an active session token and sent malformed string `"not-json-payload"`. |

#### How It Was Fixed
The `/ws` connection handler validates the session token hash against non-expired sessions in SQLite before registering the socket, wraps frame parsing in `try/catch`, and enforces per-socket rate limits (`30` frames / `60s`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Anonymous client connects to `ws://localhost:3000/ws` | Closed immediately with WebSocket code `4001` (`Unauthorized`). |
| 2 | Authenticated client connects with `?token=<session>` and sends `"not-json-payload"` | Caught cleanly and returned `{"type":"error","error":...}` without crashing the server. |

#### Conclusion
**Fix Verified** - Only authenticated users can maintain live `/ws` sessions, and malformed or high-rate frames are handled safely.
