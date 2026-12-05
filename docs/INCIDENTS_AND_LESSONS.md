# Incidents And Lessons

Only source-, test-, research- or release-evidenced incidents belong here.
Operational facts are sanitized: no production address, domain, account,
credential path, Token, key, node URI, Cookie or private log is retained.

## 1. Mihomo Client Identification (v0.3.1)

- **Symptom:** A broad Clash family match could select YAML behavior for clients whose contract was not verified.
- **User observation:** Clash Meta needed a reliable dedicated view without changing Generic subscriptions.
- **Reproduction:** Send the source-evidenced `clash.meta` User-Agent and compare Legacy, Smart and explicit outputs.
- **Root cause:** Client names were being treated as interchangeable instead of as exact external contracts.
- **Why tests missed it:** Earlier coverage proved Generic output, not the identity of this new client family.
- **Fix:** Map only the verified UA to `clash-meta`, reuse the Mihomo renderer, and expose an explicit profile.
- **Fix commit:** [`896e7b5`](https://github.com/torr9522/dx-dy/commit/896e7b5).
- **Regression:** Official Mihomo v1.19.33 parses supported fixtures; Legacy bytes remain UA independent.
- **Current status:** Fixed in v0.3.1; known lossy extras remain documented.
- **Future rule:** Never add wide `clash` substring matching. Require upstream identity evidence and keep Legacy Generic unchanged.
- **Evidence:** [Clash Meta / Mihomo Audit](research/v0.3.1/CLASH_META_MIHOMO_AUDIT.md).

## 2. Missing Dual-domain Caddy Routes (v0.3.2)

- **Symptom:** After upgrading, `/smart` and `/client` returned 404 on the subscription host although the Runtime supported them.
- **User observation:** Runtime identity was new, but public route behavior still matched the old allowlist.
- **Reproduction:** Upgrade an older dual-domain native installation without reconciling its dx-dy fragment.
- **Root cause:** The Manager switched Runtime releases but did not treat the owned Caddy fragment as part of the upgrade transaction.
- **Why tests missed it:** Runtime/API tests bypassed the persisted host reverse-proxy route policy.
- **Fix:** Render from persisted domains and target template, validate the complete config, replace atomically, reload gracefully, verify both hosts and roll back as one operation.
- **Fix commit:** [`4ca4af2`](https://github.com/torr9522/dx-dy/commit/4ca4af241f00bd463e51ad1371b54f45b5bb3dd7).
- **Regression:** Native manager tests exercise older allowlists, both hosts, reload failure and rollback.
- **Current status:** Fixed in v0.3.2 and refined by v0.3.7-v0.3.8.
- **Future rule:** Runtime and owned route fragment are one upgrade consistency boundary; never rewrite unrelated Caddy content.

## 3. First-login False Empty (v0.3.3)

- **Symptom:** A successful login could briefly or persistently show real-looking zero counts before data loaded.
- **User observation:** Existing Nodes, Groups or Subscriptions appeared empty immediately after authentication.
- **Reproduction:** Cold-login under delayed, failed or aborted protected-resource requests.
- **Root cause:** `setUser()` mounted the protected Shell while default `[]` values still represented “not loaded.”
- **Why tests missed it:** Earlier login tests treated POST 200 and Shell visibility as completion rather than testing the full bootstrap boundary under delay/failure.
- **Fix:** Verify `/auth/me`, load all required resources, then atomically commit; distinguish bootstrapping, unauthenticated, loading, ready and error states with generation guards.
- **Fix commit:** [`7827f1e`](https://github.com/torr9522/dx-dy/commit/7827f1eb1218d7e72c84d1c8588bb0ce9e132031).
- **Regression:** `tests/e2e/auth-bootstrap.spec.ts` covers 50 fresh logins, 20 logout/login cycles, 401, 500, abort and retry with zero false-empty results.
- **Current status:** Fixed; v0.3.5 routing and v0.3.9 caching preserve the gate.
- **Future rule:** Login 200 is not application readiness. Never render an empty business state before successful authenticated bootstrap.

## 4. SPA Refresh Lost Page Identity (v0.3.5)

- **Symptom:** Refresh, Back/Forward or opening a copied URL returned to the Dashboard instead of the selected resource.
- **User observation:** In-app page state worked only for the current mounted session.
- **Reproduction:** Navigate to a Group or Subscription detail, then refresh or open the URL in a new tab.
- **Root cause:** Component state, rather than browser history and stable route IDs, represented page identity.
- **Why tests missed it:** Earlier navigation coverage clicked within one mounted application and did not assert direct-entry URLs.
- **Fix:** Use React Router `BrowserRouter`, stable routes, `NavLink`, `useNavigate` and login return-to.
- **Fix commit:** [`1ec5d88`](https://github.com/torr9522/dx-dy/commit/1ec5d88).
- **Regression:** `tests/e2e/routing.spec.ts` covers deep link, refresh, history, new tab, missing resources, login and logout.
- **Current status:** Fixed in v0.3.5.
- **Future rule:** The URL is the source of page identity. Never put Subscription Tokens in admin URLs.

## 5. Main Caddy Configuration Confused With Fragment (v0.3.7)

- **Symptom:** A valid custom import layout could make validation target the fragment as if it were the running main Caddyfile.
- **User observation:** Update could not reliably identify the same configuration Caddy actually loaded.
- **Reproduction:** Run Caddy with a custom `--config`/`--adapter` and store the dx-dy fragment in another directory.
- **Root cause:** Main config location was derived from fragment placement instead of the running service process.
- **Why tests missed it:** Canonical-path fixtures made the two locations appear equivalent.
- **Fix:** Read systemd `MainPID`, parse NUL-delimited process argv and persist executable, main config, adapter and fragment separately.
- **Fix commit:** [`5ed5558`](https://github.com/torr9522/dx-dy/commit/5ed5558602b0dced96928075f8159bf22424a905).
- **Regression:** Custom import directories, adapters, argv ambiguity and isolated full-config validation are covered.
- **Current status:** Fixed in v0.3.7.
- **Future rule:** Never infer the main Caddyfile from the managed fragment. Ambiguous discovery must fail closed before mutation.
- **Evidence:** [Caddy Config Discovery](research/v0.3.7/CADDY_CONFIG_DISCOVERY.md).

## 6. Custom TLS Policy Was Overwritten (v0.3.8)

- **Symptom:** Update reconciliation could replace a valid customized dx-dy fragment with the canonical automatic-TLS template.
- **User observation:** Environments with an intentional TLS policy, including global `auto_https off`, lost that policy during update.
- **Reproduction:** Customize only the dx-dy fragment's compatible TLS behavior, then run the earlier canonical reconciliation.
- **Root cause:** “Different from template” was treated as “stale,” ignoring valid operator ownership.
- **Why tests missed it:** v0.3.2 fixtures covered obsolete route allowlists, not compatible custom TLS variants.
- **Fix:** Preserve compatible custom fragments byte-for-byte; replace only release-managed or incompatible route content and skip unnecessary reload.
- **Fix commit:** [`f8906bd`](https://github.com/torr9522/dx-dy/commit/f8906bd10c410cf5c814bd4634c3b82793e30b5f).
- **Regression:** Custom TLS and global `auto_https off` fixtures verify preservation and no reload.
- **Current status:** Fixed in v0.3.8.
- **Future rule:** Do not overwrite an effective operator TLS policy merely to match a canonical template.
- **Evidence:** [Caddy Reconcile and Rollback](research/v0.3.8/CADDY_RECONCILE_ROLLBACK.md).

## 7. Rollback Health Check Ran Before Old Runtime (v0.3.8)

- **Symptom:** Rollback could report public health failure while the restored application was still intentionally stopped.
- **User observation:** Restored proxy configuration was checked against an upstream that had not started.
- **Reproduction:** Inject update failure after service stop and enter rollback with a public health check.
- **Root cause:** Recovery ordering restored/reloaded Caddy and checked public health before starting the old Runtime.
- **Why tests missed it:** Earlier rollback fixtures did not enforce that the app remained stopped during the proxy check.
- **Fix:** Restore/reload the old fragment, start the old Runtime, then verify internal and public health.
- **Fix commit:** [`f8906bd`](https://github.com/torr9522/dx-dy/commit/f8906bd10c410cf5c814bd4634c3b82793e30b5f).
- **Regression:** Failure injection asserts service state and command ordering.
- **Current status:** Fixed in v0.3.8.
- **Future rule:** Recovery health checks come only after every dependency required by that check has been restored and started.

## 8. Performance Cache Could Threaten Consistency (v0.3.9)

- **Symptom:** Naive request reuse can let an old response overwrite a mutation or a replacement Session.
- **User observation:** The optimization target was redundant protected GETs, but business state had to remain immediately correct after mutations.
- **Reproduction:** Race a delayed GET with mutation, logout/login, 401 or navigation to the same query.
- **Root cause:** Request count reduction without Session ownership, revisioning, abort and invalidation has no consistency proof.
- **Why tests missed it:** Pre-optimization code did not share requests, so cross-request stale-write races did not exist.
- **Fix:** Add Session generation, in-flight deduplication, query keys, revisions, abort, stale-response rejection and precise mutation invalidation/update.
- **Fix commit:** [`bb6e749`](https://github.com/torr9522/dx-dy/commit/bb6e749).
- **Regression:** `tests/resource-cache.test.ts` and `tests/e2e/performance-cache.spec.ts` cover races, clearing and request counts.
- **Current status:** Fixed in v0.3.9 and extended by v0.3.10 import commits.
- **Future rule:** Cache performance is valid only with consistency. Old-Session work must never commit, and protected data must remain memory-only.

## 9. Session Persistence Frequency (v0.3.10)

- **Symptom:** Every authenticated request persisted `last_seen_at`, adding synchronous writes without extending fixed expiration.
- **User observation:** Concurrent management requests generated avoidable Session write pressure.
- **Reproduction:** Send ten authenticated requests for one stale Session and inspect database changes.
- **Root cause:** Session validity and Session activity persistence were coupled in every request path.
- **Why tests missed it:** Security tests verified validity, expiry and logout, not write count under concurrent authenticated reads.
- **Fix:** Keep the per-request validity query but touch at most once per Session per 60 seconds using a conditional compare-and-update.
- **Fix commit:** [`c78774f`](https://github.com/torr9522/dx-dy/commit/c78774f468096414c49e1bce330256dbbcbd187f).
- **Regression:** `tests/session-timing.test.ts` proves one database change for ten concurrent stale requests and independent touches for two Sessions, plus expiry/rotation/logout.
- **Current status:** Fixed in v0.3.10.
- **Future rule:** Throttling persistence must never skip Session validation, extend `expires_at`, change the 12-hour Cookie, or weaken 401/403/CSRF behavior.

## 10. Node Import Reloaded Whole Resources (v0.3.10)

- **Symptom:** Successful single-link import immediately issued full `GET /nodes` and `GET /node-groups` requests.
- **User observation:** The new Node was already returned by the mutation, yet visibility waited for redundant workspace reloads.
- **Reproduction:** Import one link and count management API requests until the Node appears.
- **Root cause:** Mutation completion used a generic full-refresh path rather than its authoritative response.
- **Why tests missed it:** Functional tests asserted eventual visibility, not the request sequence or immediate authoritative state.
- **Fix:** Return the complete canonical Node and directly commit it plus the affected Group count under cache revision/session guards.
- **Fix commit:** [`c78774f`](https://github.com/torr9522/dx-dy/commit/c78774f468096414c49e1bce330256dbbcbd187f).
- **Regression:** `tests/e2e/node-import-precise-update.spec.ts` asserts zero post-import GETs for Nodes and Groups and verifies authoritative fields/order.
- **Current status:** Fixed in v0.3.10.
- **Future rule:** Use complete mutation responses directly. Failure changes nothing, and stale responses must not overwrite newer state.

## 11. Production Performance Diagnosis Boundary (v0.3.10)

- **Symptom:** Most application stages were short, but end-to-end operations occasionally stalled for seconds.
- **User observation:** Sanitized acceptance samples measured parser P50 about 0.9 ms, database P50 about 3.4 ms and transaction P50 about 58.8 ms, with one storage stall about 15.6 seconds. System samples found iowait P95 about 47.8% and I/O PSI full P95 about 88.9%; CPU was not an obvious bottleneck.
- **Reproduction:** Not repository-reproducible. These are one production acceptance run's Server-Timing, Chromium and host I/O observations.
- **Root cause:** **UNKNOWN.** Evidence is consistent with intermittent storage contention but cannot isolate virtual disk, host competition, another process or SQLite from one tail event.
- **Why tests missed it:** Local/CI storage and synthetic request paths do not reproduce a shared production host's I/O tail.
- **Fix:** No product fix is claimed. v0.3.10 added measured `Server-Timing` stages and reduced known avoidable writes/GETs.
- **Fix commit:** Diagnostics and optimizations are in [`c78774f`](https://github.com/torr9522/dx-dy/commit/c78774f468096414c49e1bce330256dbbcbd187f); no commit resolves the external tail.
- **Regression:** Local tests prove metric exposure/security and request/write reductions, not production hardware latency.
- **Current status:** **INCONCLUSIVE.** Do not rewrite this as performance PASS.
- **Future rule:** Correlate Server-Timing, real Chromium timing, CPU, iowait, PSI, disk I/O and other processes. Never equate one transaction delay with a SQLite defect or mix network, application, database and hardware latency.
