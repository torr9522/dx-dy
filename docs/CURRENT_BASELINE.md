# Current Baseline

## Public Release Identity

- Current Public Release: **v0.3.10**
- Tag: **v0.3.10** (annotated, unsigned, immutable)
- Tag target: `56a65b9173b7eb64a1727a558c29418be0aff7b6`
- GitHub Release: [v0.3.10](https://github.com/torr9522/dx-dy/releases/tag/v0.3.10)
- Previous Release: **v0.3.9**
- Database Schema: **004**
- Runtime Model: **native-systemd**
- Bundled Node: **26.10.0**
- Architectures: **linux/amd64 and linux/arm64**
- Version 0.3.4: **SKIPPED BY USER DECISION**

The tag target, package identity and public Release establish the repository
baseline. They do not establish what is active on a production server. Verify
the host's manager, `current` symlink, `RELEASE.json`, health response, schema
and service status before stating that production runs this version.

## Release Boundary

Version 0.3.10 retains the v0.3.9 session-scoped cache and Caddy behavior while
limiting persistent Session touches to one per Session per 60-second interval,
committing authoritative node-import responses directly to protected workspace
state and adding safe `Server-Timing` diagnostics to authenticated management
APIs. Every authenticated request still validates the Session. Fixed 12-hour
expiration, Cookie behavior, CSRF, logout and rotation remain unchanged.

The release does not change schema 004, SQLite WAL or `synchronous=FULL`. It
adds no dependency. Existing React Router, minimatch and cross-spawn packages
were updated for advisories known when v0.3.10 was released. A current
dependency audit remains authoritative for newly disclosed issues.

## Persistence And Invariants

- SQLite WAL with immutable migrations `001_initial.sql`,
  `002_node_collections.sql`, `003_subscription_local_nodes.sql` and
  `004_node_groups.sql`
- Migration in 0.2.5: **003_subscription_local_nodes.sql**
- Migration in 0.2.9: **004_node_groups.sql**
- Every Global Node belongs to exactly one Node Group
- Same-Group semantic duplicates are blocked; equal records in different
  Groups are independent
- Historical Collections remain in storage and compatibility APIs but are not
  a user-visible organization model
- **NO AUTO SUBSCRIPTION**: Collection changes never synchronize Subscriptions
- Local Nodes belong to one Subscription and share the ordered
  `subscription_entries` sequence with Global Nodes
- Canonical `/s/:token` is standard Base64 of UTF-8 LF-separated share URIs and
  is User-Agent independent
- Token continuity requires both SQLite data and the matching `APP_MASTER_KEY`

## Supported Installation

- Debian 12; Ubuntu 22.04 and 24.04 LTS
- linux/amd64 and linux/arm64 release artifacts
- Bundled Node runtime, native `dx-dy.service`, host Caddy and SQLite
- Non-login `dx-dy` application user listening on localhost
- Root-owned manager for privileged systemd and Caddy operations
- Docker 0.1.8 is a deprecated migration source, not the current runtime

## Primary Verification

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
shellcheck -x install.sh ops/dx-dy
pnpm release:check --full --public
```

The full release gate also covers native amd64/arm64 artifacts, bundled-runtime
smoke tests, backup/restore, source archive verification, Gitleaks and public
identity checks. See [Testing and Release](TESTING_AND_RELEASE.md).

## Historical Boundary

Existing public tags and Releases are immutable. `v0.3.3` was an implemented
development milestone without a public tag or Release. Version 0.3.4 was
skipped deliberately; no compensating tag, Release or history rewrite exists.
See [Development History](DEVELOPMENT_HISTORY.md) for evidence and unknowns.
