# Design Decisions

Each accepted decision records why the boundary exists and what future changes
must preserve or deliberately revisit.

## 1. Single Administrator, Private Use

**Context:** The product manages one person's or a small trusted group's private
nodes. **Decision:** One administrator account and no customer lifecycle.
**Why:** Keeps authentication, data ownership and UX understandable.
**Consequences:** Registration, billing, packages, orders, traffic accounting,
referrals and tickets are out of scope. **Future constraint:** Multi-tenant or
commercial lifecycle work requires an explicit product decision, not an
incremental UI addition.

## 2. SQLite Instead Of A Server Database

**Context:** One-instance workloads need portability more than horizontal write
scale. **Decision:** SQLite in WAL mode with `synchronous=FULL`. **Why:** It is
transactional, reliable and easy to back up/migrate. **Consequences:** One
application writer; migration and backup code must respect WAL and locking.
MySQL/Postgres are not supported. **Future constraint:** Do not change WAL,
`synchronous=FULL` or storage engines as a speculative performance fix; require
measured evidence plus migration and recovery design.

## 3. No Redis Or Queue

**Context:** Current work is synchronous CRUD/rendering. **Decision:** Do not add
Redis, brokers or background workers. **Why:** They add failure modes without a
demonstrated need. **Consequences:** Current operations remain in-process and
transactional. **Future constraint:** Revisit only for measured demand that
cannot be met safely by the current model.

## 4. Sub-Store Adapter Over A Custom Parser

**Context:** Proxy URI formats have mature, changing conventions. **Decision:**
Adapt a pinned, attributed Sub-Store subset and retain a lossless sidecar.
**Why:** Avoid a second speculative protocol implementation. **Consequences:**
Upgrades require provenance and protocol regression review. **Future
constraint:** Do not invent mappings or replace the pinned adapter without
mature-source evidence and lossless regression coverage.

## 5. No Xray Core In v0.x

**Context:** dx-dy distributes configuration; it does not run proxy traffic.
**Decision:** Do not bundle Xray Core in v0.x. **Why:** It would expand privilege,
network and lifecycle scope. **Consequences:** Runtime connection testing is not
an advertised capability. **Future constraint:** Do not bundle or start a proxy
core as an incidental validation feature.

## 6. Universal Base64 Is Canonical

**Context:** Supported clients accept standard URI subscriptions. **Decision:**
One LF-separated UTF-8 URI body encoded with standard Base64 for `/s/:token` and
legacy aliases. **Why:** Stable shared behavior avoids UA branches.
**Consequences:** Raw is admin debugging only; format changes need evidence.
**Future constraint:** Preserve Legacy `/s/:token` bytes and UA independence
unless a separately approved compatibility change proves otherwise.

## 7. Collections Are Management Only

**Context:** Historical Collections organized a global library before Node
Groups became the user-visible ownership model. **Decision:** Preserve
Collection data and compatibility APIs, but do not expose Collections in the
current UI or let membership grant access or change a Subscription. **Why:**
Automation would create surprising distribution changes. **Consequences:**
Users explicitly select Subscription Nodes; old data remains recoverable.
**Future constraint:** Do not delete or transform historical Collection data as
part of UI cleanup, and do not reintroduce it as implicit ownership.

## 8. NO AUTO SUBSCRIPTION

**Context:** Bulk Collection operations and Subscriptions have different intent.
**Decision:** No trigger or service synchronizes them. **Why:** Subscription
changes must be deliberate. **Consequences:** Tests assert relationship hashes
stay unchanged after Collection edits. **Future constraint:** No trigger,
background job, migration or UI shortcut may infer Subscription membership
from a Collection or Group.

## 9. Semantic Duplicate Means Connection Semantics

**Context:** Names and IDs are display/storage identity. **Decision:** Compare
the current rendered connection after removing only display identity. **Why:**
Same names may be different connections; different names may be identical.
**Consequences:** Unknown/private connection parameters remain significant and
false-positive suppression is avoided. **Future constraint:** Do not substitute
display name, database ID or an incomplete protocol subset for the shared
semantic representation.

## 10. Semantic Keys Are Runtime Values

**Context:** Renderer behavior can evolve. **Decision:** Compute SHA-256 semantic
keys at runtime; do not persist or globally constrain them. **Why:** Avoid stale
database identity and preserve Library duplicates. **Consequences:** Selector
and final renderer share the same implementation; historical pivots remain.
**Future constraint:** Do not persist or uniquely constrain semantic hashes
without a migration design for renderer evolution.

## 11. Caddy Provides Automatic HTTPS

**Context:** Public installs need TLS and host routing. **Decision:** The host
Caddy service owns ports 80/443, proxying and, by default, automatic HTTPS/ACME.
**Why:** A small declarative surface handles renewal and dual hosts.
**Consequences:** DNS/ports must be correct; no certbot, acme.sh or Nginx is
installed. Compatible operator-managed TLS policy may override the default.
**Future constraint:** Keep Caddy ownership and never overwrite a verified
custom TLS policy merely to restore the canonical template.

## 12. The Web Process Does Not Manage Infrastructure

**Context:** Caddy/domain mutation needs host privilege. **Decision:** Run the
app as `dx-dy`, localhost-only, without systemd/Caddy control or writable root
config. **Why:** An admin web compromise must not become host control.
**Consequences:** Web settings can change canonical URL only; root
infrastructure uses SSH. **Future constraint:** Do not grant the Web process
root, Caddy/systemd write access or a privileged control socket.

## 13. `dx-dy` Is The Privileged Operations Layer

**Context:** Administrators need safe lifecycle and recovery workflows.
**Decision:** A root-owned shell manager coordinates systemd/Caddy while invoking
application CLIs for business mutations. **Why:** Keeps hash/database policy in
the app and privilege outside it. **Consequences:** Passwords use hidden stdin,
not argv or direct SQL. **Future constraint:** Privileged lifecycle work stays
in the manager, while business mutation stays in validated application CLIs.

## 14. Full Migration Is An Encrypted Credential Bundle

**Context:** Token continuity needs both SQLite and `APP_MASTER_KEY`.
**Decision:** `.psmbackup` encrypts an authenticated payload with scrypt and
AES-256-GCM. **Why:** One portable file can restore the complete instance.
**Consequences:** The file is as sensitive as credentials and requires a separate
password; DB-only backup still needs the matching key. **Future constraint:** A
new backup format must preserve authenticated encryption, Token decryptability,
key continuity and isolated restore verification.

## 15. Direct Version Tags From 0.1.8

**Context:** Pre-public 0.1.0-0.1.7 used RC tags. **Decision:** Starting at 0.1.8,
completed releases use annotated unsigned `vX.Y.Z` directly. **Why:** The public
release process has one full gate. **Consequences:** Historical RC tags remain;
no new RC tags or moved public tags. **Future constraint:** Never move or reuse a
published version tag; a new source state requires a new version.

## 16. Native Versioned Releases From 0.1.9

**Context:** End users should not administer a container platform to run one
private service. **Decision:** GitHub Release distributes separate amd64/arm64
artifacts with a bundled Node runtime; systemd and host Caddy own lifecycle and
TLS. **Why:** This removes Docker, Compose and GHCR from the user runtime while
keeping builds reproducible. **Consequences:** Native dependencies are resolved
per architecture, mutable data/config remain outside `/opt`, and updates use an
atomic `current` symlink plus a WAL-safe rollback backup. **Future constraint:**
Preserve separate immutable releases, external mutable data/config, native
architecture validation and a recoverable previous release; do not make a
global host Node installation the runtime dependency.

## 17. Protected Bootstrap Is Atomic

**Context:** Authentication can succeed before required business resources have
loaded, and default empty arrays cannot distinguish loading from a real empty
database. **Decision:** Treat authentication verification and the complete
protected workspace load as one generation-scoped bootstrap. Commit user and
business data atomically only after every required request succeeds. **Why:** A
partial Shell creates false-empty and mixed-generation states. **Consequences:**
The UI has explicit unauthenticated, loading, ready and error states; 401 leaves
the Shell, stale/aborted work cannot commit, and recoverable failures expose
bounded/manual retry. **Future constraint:** Login HTTP 200 alone must never
mount a real-looking empty workspace or bypass `/auth/me` verification.

## 18. Browser URL Is The Page Source Of Truth

**Context:** Component-only navigation loses identity on refresh, history and
new-tab entry. **Decision:** React Router browser-history routes with stable
resource IDs identify every administration page. **Why:** Navigation must obey
normal browser semantics. **Consequences:** Direct entry, refresh,
Back/Forward, missing resources and login return-to are tested behavior.
**Future constraint:** Do not replace route identity with transient component
state, and never place a Subscription Token in an admin URL.

## 19. Caddy Main Configuration And Owned Fragment Are Distinct

**Context:** Hosts may run Caddy with a custom main config, adapter and import
directory while dx-dy owns only one fragment. **Decision:** Discover the
running main config and adapter from systemd `MainPID` and process argv; track
the dx-dy fragment separately. **Why:** Fragment location does not identify the
configuration Caddy actually loads. **Consequences:** Candidate validation uses
the complete real config; ambiguity fails closed before mutation. Compatible
operator TLS policy is preserved. **Future constraint:** Never treat a fragment
as the main Caddyfile, overwrite unrelated sites, or reload Caddy when no
effective dx-dy change is required.

## 20. Protected Resource Cache Is Session-scoped And Memory-only

**Context:** Protected pages repeatedly request the same bounded resources, but
their values belong to an authenticated Session. **Decision:** Coordinate cache
and in-flight requests in memory under a monotonically changing Session
generation. **Why:** This reduces duplicate work without persisting sensitive
administrator state. **Consequences:** Logout, 401 and Session replacement
abort and clear all protected work. **Future constraint:** Do not write protected
business data to localStorage, sessionStorage or IndexedDB, and never let an
old Session response enter a new Session generation.

## 21. Cache Optimization Must Prove Consistency

**Context:** A fast cache can still be wrong after mutation or out-of-order
responses. **Decision:** Use stable query keys, in-flight deduplication,
revisions, abort and stale-response rejection, plus precise update or
invalidation after successful mutations. **Why:** Business consistency is part
of performance correctness. **Consequences:** Failed mutations retain prior
state; successful mutations affect only owned resources; older GETs cannot
overwrite newer data. **Future constraint:** Every new cached mutation path
requires explicit ownership, invalidation/update and race tests. Do not add a
state library merely to mask an undefined consistency model.

## 22. Complete Node Import Responses Are Authoritative

**Context:** Single-link import already returns the saved canonical Node, while
full Nodes and Groups reloads delay visibility and add I/O. **Decision:** Commit
the complete mutation response directly and update the affected Group count
under the existing revision/session guards. **Why:** The server response is the
authoritative result of that transaction. **Consequences:** Successful import
requires no unconditional `GET /nodes` or `GET /node-groups`; failure changes
nothing. **Future constraint:** Keep the response complete and canonical. If a
mutation cannot return enough authority, invalidate only the resource that
cannot be updated correctly rather than assuming fields or refreshing all data.

## 23. Session Activity Persistence Is Throttled, Validation Is Not

**Context:** Persisting `last_seen_at` on every request creates synchronous
writes even though Session expiration is fixed. **Decision:** Validate every
request against the database and fixed `expires_at`, but persist activity at
most once per Session per 60 seconds using conditional compare-and-update.
**Why:** It removes redundant writes without changing the security boundary.
**Consequences:** Concurrent touches merge per Session; different Sessions are
independent. Cookie, CSRF, logout, rotation, 401/403 and fixed 12-hour expiry
remain unchanged. **Future constraint:** Never use the throttle as a Session
existence cache, extend absolute expiration, or infer update count from timing
duration alone.
