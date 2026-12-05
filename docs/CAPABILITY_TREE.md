# dx-dy Capability Tree

## Core Data And UX

- Node Library, tags/status/order: [`db.ts`](../apps/api/src/db.ts), [`NodeLibrary.tsx`](../apps/web/src/NodeLibrary.tsx), [`api.test.ts`](../tests/api.test.ts).
- Ordered Subscription many-to-many: [`001_initial.sql`](../migrations/001_initial.sql), `subscription_nodes.position`.
- Collections many-to-many and bulk membership: [`002_node_collections.sql`](../migrations/002_node_collections.sql). Membership never deletes Nodes and means **NO AUTO SUBSCRIPTION**.
- Subscription Local Nodes and unified Global/Local order: [`003_subscription_local_nodes.sql`](../migrations/003_subscription_local_nodes.sql). Local Nodes belong to exactly one Subscription and never enter the Global Node Library or Collections.
- Node Group ownership, cross-Group copy and schema 004 migration: [`004_node_groups.sql`](../migrations/004_node_groups.sql), [`db.ts`](../apps/api/src/db.ts), API and Playwright Group tests.
- Tri-state/filter persistence/review/Shift range/row selection/disabled skip: [`nodeSelection.tsx`](../apps/web/src/nodeSelection.tsx), [`frontend.test.ts`](../tests/frontend.test.ts), Playwright.
- Atomic authenticated bootstrap and false-empty protection: [`main.tsx`](../apps/web/src/main.tsx), [`auth-bootstrap.spec.ts`](../tests/e2e/auth-bootstrap.spec.ts).
- Browser-history routes, stable resource IDs and login return-to: [`main.tsx`](../apps/web/src/main.tsx), [`routing.spec.ts`](../tests/e2e/routing.spec.ts).
- Session-scoped protected cache, in-flight deduplication, revisions and precise invalidation: [`resourceCache.ts`](../apps/web/src/resourceCache.ts), [`resource-cache.test.ts`](../tests/resource-cache.test.ts), [`performance-cache.spec.ts`](../tests/e2e/performance-cache.spec.ts).

## Protocol, Import And Subscription

- VLESS, VMess, Trojan, Shadowsocks, Hysteria2 and TUIC: [`proxy-adapter`](../packages/proxy-adapter), [`adapter.test.ts`](../tests/adapter.test.ts).
- Reality, Vision, TLS, TCP, WS, gRPC, HTTPUpgrade, XHTTP, IPv6, URL encoding and unknown/private parameters: normalized config plus lossless sidecar; see [Protocol Compatibility](PROTOCOL_COMPATIBILITY.md).
- Complete URI/multiline preview, `original_uri`, normalized config and unknown sidecar: adapter/API tests.
- Authoritative single-link import with no post-save Nodes/Groups reload: [`app.ts`](../apps/api/src/app.ts), [`main.tsx`](../apps/web/src/main.tsx), [`node-import-precise-update.spec.ts`](../tests/e2e/node-import-precise-update.spec.ts).
- Standard Universal Base64, LF/UTF-8, canonical `/s/:token`, authenticated raw view and legacy aliases: [`app.ts`](../apps/api/src/app.ts).
- Smart and explicit profiles, including the exact `clash.meta` contract and shared Mihomo renderer: [`app.ts`](../apps/api/src/app.ts), proxy-adapter renderer tests and [Clash Meta / Mihomo Audit](research/v0.3.1/CLASH_META_MIHOMO_AUDIT.md).
- Hashed/encrypted Tokens and runtime Semantic duplicate protection: [`security.ts`](../apps/api/src/security.ts), adapter/API/E2E tests.

## Backup And Domains

- WAL-safe Portable DB and encrypted Full Migration (scrypt N=32768/r=8/p=1 + AES-256-GCM): [`database.ts`](../scripts/database.ts), [`database.test.ts`](../tests/database.test.ts).
- Single/dual host isolation and native Caddy: [`deploy/native`](../deploy/native), app/API/ops tests.
- Running Caddy main-config discovery, custom-fragment preservation and rollback order: [`ops/dx-dy`](../ops/dx-dy), [`ops.test.ts`](../tests/ops.test.ts), [v0.3.7 research](research/v0.3.7/CADDY_CONFIG_DISCOVERY.md) and [v0.3.8 research](research/v0.3.8/CADDY_RECONCILE_ROLLBACK.md).

## Native Installation And Operations

- Debian 12, Ubuntu 22.04/24.04, amd64/arm64: [`install.sh`](../install.sh), [`ops.test.ts`](../tests/ops.test.ts).
- Bundled Node 26.10.0, architecture-specific production dependencies and artifacts: [`build-native-artifact.mjs`](../scripts/build-native-artifact.mjs).
- systemd lifecycle, journal logs, admin recovery, domain, backup/restore, doctor, uninstall, atomic update/rollback and legacy migration: [`ops/dx-dy`](../ops/dx-dy).
- Docker/Compose/GHCR: deprecated 0.1.8 migration/history and optional CI tooling only; not the current v0.3.10 runtime.

## Security And Release

- Single admin, Argon2id, hashed sessions, CSRF/origin, secure cookies, no secret logs: API/security tests and [Security Model](SECURITY_MODEL.md).
- Per-request Session validation, 60-second persistent touch threshold and protected `Server-Timing`: [`app.ts`](../apps/api/src/app.ts), [`session-timing.test.ts`](../tests/session-timing.test.ts).
- Service is non-root and localhost-only; secret env is root `0600`; Web has no privileged operations surface.
- Direct tags, source archive, amd64/arm64 artifacts, manifest/checksums, public privacy and Gitleaks gates: [Testing and Release](TESTING_AND_RELEASE.md), [workflows](../.github/workflows).
