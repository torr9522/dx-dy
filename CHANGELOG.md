# Changelog

## [0.3.10] - 2026-12-04

- Keep validating every authenticated request while limiting persistent
  `last_seen_at` touches to one per Session per 60-second interval; fixed
  12-hour Session and Cookie expiration remain unchanged.
- Use the complete authoritative node-import response to update Nodes and Node
  Group counts without the previous full Nodes and Groups reloads.
- Add low-overhead `Server-Timing` metrics for authenticated management APIs,
  including Session, parser, validation, database and transaction stages where
  they are directly measured.
- Update existing React Router, minimatch and cross-spawn packages to patched
  releases for newly disclosed advisories; no dependency is added.
- Preserve schema 004, SQLite WAL and `synchronous=FULL`, authentication, CSRF,
  public subscription endpoints, renderers, UI and deployment architecture.

## [0.3.9] - 2026-11-08

- Deduplicate protected workspace and subscription-detail requests with a
  session-scoped in-memory cache, shared in-flight promises and stale-response
  protection.
- Remove the unconditional full workspace refresh from initial Subscription
  Management loading and refresh only affected resources after successful
  mutations.
- Reuse Multi-client profile results within the authenticated session and clear
  all protected values and requests on logout, authentication failure or
  session replacement.
- Memoize repeated Node Library, Dashboard and Subscription ordering
  calculations without changing layout, theme, routing or interaction rules.
- Preserve the v0.3.3 atomic authentication gate and false-empty protection,
  schema 004, APIs, subscription output, deployment architecture and all v0.3.8
  Caddy behavior.

## [0.3.8] - 2026-11-03

- Preserve a customized, valid and healthy dx-dy Caddy fragment during runtime
  updates instead of replacing its TLS and shared-host policy with a canonical
  release template.
- Continue replacing byte-identical release-managed fragments atomically, while
  skipping Caddy reload when either the current template or a customized
  fragment is already compatible with the new runtime.
- Restore and reload the previous fragment before starting a rolled-back
  application, then verify internal and public health only after that service is
  running.
- Add regression coverage for global `auto_https off`/custom TLS preservation
  and for rollback public health while the application is stopped.
- Keep schema 004, the v0.3.6 light blue theme, qs 6.16.1, minimatch 11.0.1 and
  all subscription and business-data formats unchanged.

## [0.3.7] - 2026-11-03

- Discover and persist the active Caddy main configuration from the running
  systemd service's `MainPID` and NUL-delimited process argv instead of deriving
  it from the dx-dy fragment directory.
- Keep the Caddy main configuration, adapter, executable and managed dx-dy
  fragment as distinct values; fail closed before runtime, database or Caddy
  mutation when discovery is ambiguous or unsupported.
- Validate the complete configuration with the candidate fragment in an
  isolated mount namespace, skip reload for byte-identical fragments and use
  Caddy's graceful reload command with rollback on reload or health failure.
- Preserve the v0.3.6 light blue theme, qs 6.16.1, minimatch 11.0.1, schema 004,
  subscription output and all business data formats.

## [0.3.6] - 2026-11-03

- Replace the green brand palette with a light blue visual theme for the
  Dashboard, navigation, Node Library, Groups, Subscriptions, dialogs, forms,
  controls and responsive navigation.
- Preserve the existing page structure, dimensions, spacing, typography,
  responsive breakpoints, routing, authentication and business behavior.
- Keep semantic success, warning and error colors distinct while updating the
  shared light/dark theme tokens, focus states, borders and shadows.
- Keep schema 004, migrations, APIs, renderer output, tokens, URLs, backup
  format and deployment architecture unchanged.

## [0.3.5] - 2026-10-27

- Add React Router browser-history navigation for Dashboard, Node Library,
  stable-ID Node Groups, Subscription list/details and Settings.
- Preserve deep links through refresh, Back/Forward, copied/new-tab URLs and
  unauthenticated login while keeping Subscription Tokens out of admin paths.
- Render explicit resource-specific missing states and a general 404 instead of
  redirecting invalid paths to the Dashboard.
- Preserve the 0.3.3 atomic authentication/business-data bootstrap and the
  dual-domain boundary where only the Admin Host serves SPA routes.
- Skip version 0.3.4 by explicit user versioning decision. Schema 004 and all
  persisted business models remain unchanged.

## [0.3.3] - 2026-10-26

- Gate the protected application on an explicit authentication and business-data
  bootstrap state so the first login cannot render default empty collections.
- Verify the protected session after login, commit nodes, subscriptions, settings
  and groups atomically, and keep cold bootstrap separate from workspace loading.
- Distinguish real empty responses from 401, server, network and aborted-request
  failures; provide bounded network retry and an explicit manual retry state.
- Keep cookie, CSRF, session, schema 004, renderer, Caddy and backup behavior
  unchanged.

## [0.3.2] - 2026-10-26

- Reconcile the generated dx-dy Caddy fragment during native updates so a
  dual-domain installation exposes `/smart/*` and `/client/*` on the
  subscription host after upgrading from an older route allowlist.
- Render from persisted admin/subscription domains and the target release's
  canonical template, validate the complete Caddy configuration, atomically
  replace the managed fragment, reload Caddy and verify both hosts.
- Retain a root-only fragment backup and restore it together with the existing
  runtime/database rollback when validation, reload or health verification
  fails; preserve unrelated content in the main Caddyfile.
- Keep Clash Meta / Mihomo rendering, Legacy Generic output, schema 004 and all
  business data unchanged.

## [0.3.1] - 2026-10-26

- Add a source-evidenced Clash Meta / Mihomo client profile that maps the exact
  MetaCubeXD `clash.meta` subscription User-Agent to the shared Mihomo YAML
  renderer.
- Add an explicit `/client/clash-meta/:token` view without rotating Tokens or
  changing the canonical Generic endpoint.
- Validate VLESS Reality/WS/gRPC/HTTPUpgrade/XHTTP, VMess, Trojan, Shadowsocks,
  Shadowsocks 2022, Hysteria2, TUIC and IPv6 fixtures with official Mihomo.
- Keep schema 004, Node Groups, historical Collections, backups and manager
  update/rollback behavior unchanged.

## [0.3.0] - 2026-10-22

- Remove Legacy Collections from the Node Library, import flow and Node editor;
  Node Groups are now the only user-visible Global Node organization model.
- Stop the new web application from reading or mutating Collection membership,
  and stop cross-group copies from inheriting historical memberships.
- Preserve existing Collection tables, rows and memberships, plus deprecated
  compatibility APIs, schema validation, portable backups, Full Migration
  backups, restore and v0.2.9 rollback compatibility.
- Keep Group ownership, multi-group Subscription selection, Generic/Smart/
  explicit client output and schema 004 unchanged.

## [0.2.9] - 2026-10-22

- Add isolated Node Group ownership, group-scoped duplicate checks, independent
  cross-group copies and multi-group Subscription draft selection.
- Add migration 004; existing nodes migrate to one compatibility Group while
  fresh empty databases retain zero Groups. Legacy Collections remain intact.
- Add separate Smart and explicit client HTTP views backed by three shared
  renderer families, capability diagnostics and private cache controls.
- Preserve existing Generic URLs, token identity and migrated output bytes.
- Wait for persisted Subscription entries before opening editable drafts; failed
  reads require a successful retry instead of treating existing selection as empty.
- Delete a Group and all owned Global Nodes in one transaction, detaching
  Subscription references and normalizing order while preserving other Groups,
  Local Nodes, Subscription identities and Collections. Preview actual impact
  before confirmation and keep Group actions accessible on narrow screens.
- Restore failed schema-changing updates through a separate validated
  old-version database, retain the failed database for diagnosis and stop on
  recovery errors instead of reporting success from health alone.
- Bootstrap the verified v0.2.9 manager before schema migration, preserve the
  public v0.2.8 manager, serialize updates and reconcile interrupted activation
  through a durable update-state record.
- Retain the previous release recorded by a successful update even when old
  release pruning runs in the still-active manager process.
- Bind rollback to the pre-update database's logical SHA-256 so a different but
  structurally valid backup cannot be activated.

## [0.2.8] - 2026-10-16

- Allow deleting Global Library Nodes used by subscriptions. Single and batch
  deletion detach references atomically, normalize saved order and preserve
  subscriptions, tokens, URLs, Local Nodes and unrelated Global Nodes.
- Preview subscription/reference and collection membership impact before
  deletion, with bounded subscription names and cancellation. Recalculate
  impact inside the deletion transaction and report actual removed references.
- No database migration, protocol, renderer or backup format change.

## [0.2.7] - 2026-10-10

- Refined the Subscription index into a compact, aligned four-column list with
  responsive tablet and mobile action layouts.
- Preserved existing Subscription actions and behavior with no API, database,
  migration, renderer, protocol or backup format changes.

## [0.2.6] - 2026-10-10

- Scoped semantic duplicate detection to the Global Node Library or the Local
  Nodes owned by one Subscription. Global and Local entries with equal
  connection semantics can coexist, retain mixed order and both render.
- Kept strict Global/Global, same-Subscription Local/Local and import-batch
  duplicate defenses with source-specific Local import warnings.
- Allowed semantically equivalent Local Nodes in different Subscriptions while
  keeping Global Node Library duplicate behavior unchanged.
- No database migration is required; schema 003 and existing backup formats
  remain current.

## [0.2.5] - 2026-10-10

### Added

- Added Subscription Local Nodes with lossless single/bulk import, isolated CRUD, cross-source semantic duplicate protection and unified Global/Local ordering.
- Added a compact Subscription row list with persisted enabled switches, total node counts and direct copy/QR/manage/delete actions.
- Added a source-audited Shadowrocket named-subscription QR alongside the unchanged generic subscription QR.
- Added migration `003_subscription_local_nodes.sql` with lossless 0.2.4 relationship and position carry-forward.
- Added per-row and atomic batch deletion to the Global Node Library, including referenced-node protection and selection that survives filtering.
- Added real persisted enabled switches to Subscription and Node Library rows with failure rollback and serialized rapid updates.
- Added filtered and cross-search selection to saved Subscription nodes, with mixed Global/Local batch removal and source-specific confirmation.

### Changed

- Replaced the persistent split Subscription editor with a full-width saved-node workspace and secondary Add Node pages.
- Separated Global Node selector drafts from persisted Subscription membership; cancel/back never writes and save is the only commit boundary.
- Made single and batch saved-node removal part of the same ordered draft. One transactional save removes Global relationships, deletes owned Local Nodes and normalizes the mixed order without partial writes.
- Added a shared sticky save/discard action for long Subscription lists and kept node actions visible at tablet widths.
- Successful Global selection and Local single-link import now return directly to the refreshed persisted-node list.
- Portable and Full Migration backups now preserve Local Nodes, mixed order and existing Token continuity through the generic SQLite safety path.

### Security

- Local Node CRUD remains administrator-only; the public Subscription route exposes only rendered output and never CRUD or stored envelopes.
- Client deep links wrap the existing Subscription URL without rotating or logging its Token.

## [0.2.4] - 2026-10-09

### Fixed

- Accept VMess 8-4-4-4-12 hexadecimal credentials used by compatible clients even when their UUID version or variant bits are not RFC-conformant.
- Preserve VMess credential values losslessly across import, rendering, portable backup and Full Migration restore.
- Improve VMess import failures with sanitized field-level credential diagnostics without exposing credential values.

### Compatibility

- VMess credential validation remains limited to exactly 32 hexadecimal digits in the standard hyphenated 8-4-4-4-12 shape; malformed or arbitrary identifiers remain rejected.
- VLESS, TUIC and application UUID validation remains RFC-strict.
- No database migration, backup format, subscription format, runtime dependency or installation layout changed.

## [0.2.3] - 2026-10-09

### Fixed

- Made `dx-dy status` render an inactive systemd service exactly once instead of emitting a duplicate standalone `inactive` line.
- Restored service ownership across the complete data directory after every manager-driven restore, so a Full Migration restore cannot leave root-owned internal snapshots that block a later portable database restore.

### Compatibility

- No database migration, backup format, subscription format, runtime dependency or installation layout changed.
- Portable SQLite and Full Migration backups remain compatible with 0.1.8 through 0.2.2.

## [0.2.2] - 2026-10-09

### Fixed

- Added a Fresh Debian/Ubuntu bootstrap command that installs `curl` and CA certificates when absent before securely downloading the public installer.
- Added the Debian/Ubuntu `libatomic1` runtime dependency required by the bundled Node.js 26.10.0 binary on a minimal Debian 12 host.
- Install Caddy from the supported Debian/Ubuntu repositories instead of depending on the external Cloudsmith package repository during Fresh Install.
- Added a bundled Node and production dependency preflight before the installer commits configuration, manager, systemd or release state.
- Removed the exact dx-dy import from the host Caddyfile during normal uninstall and Full Purge so Caddy never retains a dangling include.
- Made Caddy import installation whitespace-neutral so repeated uninstall/reinstall cycles do not produce formatting warnings.
- Run installer and manager application CLIs from the installed app directory so migration discovery never depends on the invoking root shell's current directory.
- Allow a normal-uninstall reinstall to reuse retained domains, database, administrator credentials and `APP_MASTER_KEY` while still rejecting ambiguous partial installations.

### Compatibility

- No database, subscription, runtime, installation layout or backup format changed.
- Native systemd, Caddy, SQLite, manager delivery and release artifact behavior remain compatible with 0.2.1.

## [0.2.1] - 2026-10-09

### Fixed

- Fixed tag-triggered CI and release provenance validation under GitHub Actions detached HEAD checkouts.
- Release validation now fetches only `origin/master` and no longer attempts to overwrite the checked-out tag ref.

### Compatibility

- No database, subscription, runtime, installation or backup format changed.
- Native installation behavior introduced in 0.1.9 and hardened in 0.2.0 remains unchanged.

## [0.2.0] - 2026-10-09

### Fixed

- Made installer `-h`, `--help` and `--version` pure query paths that run before root, platform, network, package, Caddy, systemd, account, domain and secret setup. Unknown options now fail before installation preflight.
- Made release validation aware of master pushes, pull requests and detached tag checkouts. Direct release tags must match the product version and target the current `origin/master` commit.
- Made the single-file public installer download the manager from the same GitHub Release, verify its manifest SHA-256 and shell syntax, then install it atomically without relying on an adjacent source checkout.

### Compatibility

- Native systemd/Caddy/SQLite deployment, Node 26.10.0, database schemas, backup formats and all business behavior are unchanged. No database migration was added.

## [0.1.9] - 2026-10-08

### Changed

- Native systemd deployment with host Caddy is now the default installation and runtime model.
- Docker, Docker Compose, containerd and GHCR are no longer required for end-user installation, operation or updates.
- GitHub Releases now provide architecture-specific Linux artifacts with a bundled Node.js runtime.

### Added

- Added a hardened `dx-dy.service`, dedicated non-login service account, localhost-only listener and root-owned secret environment.
- Added host Caddy single/dual-domain fragments with validation and configuration rollback.
- Added version-directory updates, atomic `current` symlink switching, WAL-safe pre-update backup and database/symlink rollback.
- Added a guarded Docker 0.1.8 to Native 0.1.9 migration path that preserves the legacy stack.
- Added native artifact layout, dependency, manager, installer and release metadata validation for amd64 and arm64.

### Deprecated

- Docker-based end-user deployment introduced in 0.1.8. Historical files remain only for migration and recovery.

### Compatibility

- Existing SQLite databases, Tokens, subscriptions, Collections, Universal Base64 output, semantic duplicate behavior, portable backups and `.psmbackup` archives remain compatible. No database migration was added.

## [0.1.8] - 2026-10-08

### Added

- Added an owner-neutral one-command Docker installation workflow with interactive single/dual-domain setup, secure administrator initialization and Caddy automatic HTTPS.
- Added the `dx-dy` SSH management menu and non-interactive lifecycle, update, administrator recovery, domain, backup, migration, restore, logs, doctor and uninstall commands.
- Added an application-owned administrator CLI that reads credentials from stdin, uses the existing Argon2id policy and invalidates active sessions.
- Added public GitHub CI, multi-architecture GHCR release infrastructure, release manifests and public release checks.

### Changed

- Public product branding is now dx-dy; public deployment defaults contain only reserved example domains and no instance-specific identity.
- New installations use the dx-dy standard paths while the manager continues to recognize the legacy deployment path.
- Releases from 0.1.8 onward use direct annotated `vX.Y.Z` tags without an RC suffix.

### Security

- Sanitized the complete public Git history before first publication while retaining all functional history and annotated historical tags.
- Password initialization and recovery avoid process arguments; the Web application receives neither host root privileges nor a Docker socket.
- Deployment configuration remains external to Git, and root-managed domain changes validate Caddy candidates before activation.

### Compatibility

- Existing database schema, nodes, Collections, subscriptions, Tokens, Universal Base64 output, semantic duplicate protection, `.psmbackup` files and dual-domain behavior remain compatible.

### Validation

- Made isolated installer and manager fixtures portable to non-root CI runners while retaining root requirements outside the explicitly constrained test path.

## [0.1.7-rc.1] - 2026-10-08

### Fixed

- Prevented semantically identical nodes from being emitted more than once in the same subscription while preserving the first node by subscription position.
- Added final deduplication to canonical Universal Base64, raw output and every legacy format alias through one shared renderer path.
- Prevented newly selected semantic duplicates from being saved to a Subscription with structured 422 validation and no partial write.

### Added

- Added runtime semantic fingerprints derived from current rendered connection semantics: URI fragments are excluded, VMess `ps` is excluded, and all other rendered fields and unknown/private parameters remain significant.
- Added semantic-aware manual, current-result, Shift-range and cross-Collection source selection, with duplicate feedback and deterministic first-visible selection.
- Added historical-conflict indicators plus selected, emitted and suppressed duplicate counts in Subscription management and Preview.

### Safety

- Duplicate detection ignores display names and node IDs; equal names with different connections remain distinct.
- Global Node Library and Collections continue to allow duplicate node records and memberships.
- Existing duplicate `subscription_nodes` relationships are never modified automatically; semantic keys remain transient and require no database migration.
- The staging Subscription containing four selected nodes and two equally named VMess nodes was compared safely; their current connection semantics differ, so the reported device behavior is not confirmed as a semantic-duplicate root cause.

### Validation

- Added protocol, unknown-parameter, ordered-renderer, raw/alias parity, 422 rollback, historical-relation and Collection-boundary regression coverage.
- Added Playwright coverage for equal-name/different-connection selection, different-name/equal-connection blocking, semantic-aware bulk/Shift/cross-source selection, historical warning, 2-to-1 Preview output and 390px/320px containment.

## [0.1.6-rc.1] - 2026-10-08

### Added

- Added a shared Set-based node selection engine with tri-state current-result selection, selected totals, clear controls and searchable selected-node review.
- Added desktop Shift-click range selection over the current visible order and row-click selection across node management workflows.
- Added responsive sticky bulk action controls for desktop and 390px/320px mobile layouts.

### Changed

- Search, protocol, Tag, status and Collection source changes now preserve selections while bulk select/deselect remains scoped to the current filtered results.
- Unified selection behavior across the global Node Library, Collection member view, Collection add dialog and subscription node selector.
- Improved selected-row feedback and allowed non-interactive row areas to toggle selection without removing keyboard-accessible checkboxes.

### Safety

- Disabled nodes already in a target Collection are excluded from selection totals, select-all state and Shift ranges.
- Selection remains transient UI state and adds no database migration or persisted selection metadata.
- Collection selection operations continue to leave `subscription_nodes`, canonical subscription bodies, Tokens and global node records unchanged.

### Validation

- Added unit coverage for visible Set operations, tri-state calculation, filter accumulation, Shift ranges, disabled-node skipping, anchor reset and selected-only ordering.
- Added Playwright coverage for filtered accumulation, indeterminate state, selected review, row and checkbox behavior, Shift range selection, disabled Collection members and 390px/320px bulk controls.

## [0.1.5-rc.1] - 2026-10-08

### Added

- Added searchable, filterable multi-node selection directly inside each Node Collection.
- Added transactional and idempotent bulk membership operations for adding or removing nodes from one or more Collections.
- Added Collection membership chips, single-node quick membership controls, Collection member search and batch removal.

### Changed

- Reworked Node Library navigation to separate the global “All Nodes” master pool from Node Collection management views.
- Reworked the subscription node selector to distinguish the global library from Collection candidate filters and search within the active source.
- Removed per-node membership queries from Node Library loading by returning the complete node-to-Collection mapping in one query.

### Safety

- Collection membership changes never modify `subscription_nodes`, node records, Tokens or canonical subscription bodies.
- Removing a node from a Collection never deletes the global node; deleting a Collection never changes an existing subscription.
- Collection membership remains an administrator organization tool with no automatic subscription behavior.

### Validation

- Added transactional rollback, idempotency, authentication, membership count and canonical-body regression coverage.
- Added desktop/mobile Playwright coverage for empty Collections, searchable multi-add, Collection removal, global bulk actions and cross-source subscription selection.
- Confirmed the existing `002_node_collections.sql` schema fully supports this release; no database migration was added.

## [0.1.4-rc.1] - 2026-10-08

### Added

- Node Collections with ordered many-to-many node membership, node-library navigation and multi-collection import/edit assignment.
- Collection filtering in the Node Library and subscription node selector without making Collections an authorization or automatic-distribution boundary.
- WAL-safe portable SQLite backup, guarded restore and a password-encrypted single-file full instance migration format.
- Version-aware forward migrations, pre-migration snapshots, transactional failure handling and newer-schema startup rejection.
- Separate administrator and subscription domains with subscription-host route isolation and legacy admin-host subscription compatibility.
- Runtime Subscription Domain management with environment bootstrap and database source-of-truth persistence.

### Changed

- Subscription copy links and QR payloads now use the database-backed Subscription Domain through the authenticated backend URL builder.
- The canonical database path is `/data/private-subscription-manager.db`; database and migration restores invalidate active administrator sessions.
- Database migration startup checks now include SQLite integrity and foreign-key validation.

### Security

- Full migration packages protect the SQLite snapshot and `APP_MASTER_KEY` with scrypt-derived AES-256-GCM authenticated encryption; Tokens remain encrypted in SQLite.
- Subscription-only hosts reject the administrator SPA and API, while administrator mutation Origin checks remain bound to `ADMIN_BASE_URL`.
- Loopback access is limited to `/health` so container health checks remain functional in dual-domain mode.
- Database, migration bundle and instance-key artifacts are excluded from Git, Docker context and corresponding-source archives.

### Validation

- Added collection CRUD/ordering/filter/boundary regression coverage, including deletion and membership changes that leave nodes and subscriptions intact.
- Added 0.1.3-to-0.1.4 migration, WAL snapshot, encrypted export/restore, schema guard, failure rollback, session invalidation, Token/body continuity and domain source-of-truth tests.
- Added desktop/mobile Playwright coverage for Collections, cross-collection subscription selection, editable Subscription Domain, immediate copy/QR updates and cleanup.
- Completed an isolated full migration simulation preserving administrator, node envelope/sidecar/Tag, Collection membership, subscription order, settings, Token and canonical body hash.
- Passed 82 unit/integration tests and 5 Playwright workflows before the staging release gate.

## [0.1.3-rc.1] - 2026-10-08

### Changed

- Replaced the subscription-card preview shortcut with a direct delete action; card actions are ordered Copy Subscription → QR Code → Delete Subscription.
- Kept universal subscription preview in the management page and preserved management navigation.
- Shared the deletion action and existing confirmation dialog between cards and management, explicitly naming the profile and explaining immediate link revocation and global-node preservation.
- Added balanced three-column shortcuts, destructive styling and focus restoration after cancellation or deletion.

### Validation

- Added desktop/mobile deletion flows for empty, mixed and disabled profiles, cancellation, immediate list updates, detail preview and shared-node preservation.
- Added API regression checks for empty/disabled deletion and pivot cleanup without global-node deletion.
- Passed 77 unit/integration tests and 4 Playwright workflows, including 1280px, 390px and 320px card layouts.

## [0.1.2-rc.1] - 2026-10-08

### Changed

- Added copy, universal preview and QR quick actions directly to subscription list cards, including empty profiles.
- Reused the same action/dialog component in list cards and the existing management page; canonical URLs are fetched on demand to avoid stale links after rotation.
- Preserved management navigation and added compact responsive button groups with accessible labels and keyboard focus.

### Validation

- Added desktop/mobile Playwright coverage for list actions, empty/mixed profiles, canonical links, dialogs, management navigation and button containment.
- Passed 75 unit/integration tests and all 3 Playwright flows, lint, typecheck and optimized build.
- Shadowrocket device acceptance was confirmed PASS by the user before this UI task; no protocol or subscription format changes were made.

## [0.1.1-rc.1] - 2026-10-08

### Changed

- Consolidated client-specific links into one canonical Universal Base64 subscription URL.
- Legacy Shadowrocket, V2Ray and auto format parameters directly resolve to the identical canonical feed.
- Removed User-Agent/default-setting-dependent rendering from the subscription route.
- Simplified distribution UI to one universal copy/preview/QR entry; raw remains debug API only.
- Added ordered decoded node summaries to authenticated preview.
- Adopted decimal task version increments with carry at ten; product version is 0.1.1.

### Research

- Traced nine upstream subscription implementations, protocol fields, HTTP code, Git history and relevant issues/PRs; evidence is recorded in docs/SUBSCRIPTION_FORMAT.md.
- Standard Base64 URI subscriptions are supported by mature source implementations. Shadowrocket device failure root cause remains unconfirmed; no speculative protocol/HTTP workaround or adapter upgrade was made.

### Validation

- Regression coverage includes byte-identical aliases and UAs, empty/disabled authorization, six mixed protocols, Unicode, current edits, repeated unknown parameters, Reality/Vision/SpiderX and VMess TLS.
- lint, typecheck, 75 unit/integration tests, optimized build and one complete Playwright workflow passed; QR module pixels verify the canonical URL payload.
- Server validation does not certify a physical client; Shadowrocket device acceptance remains pending.
- Stable tag and remote push remain unapproved.

## [0.1.0-rc.3] - 2026-10-08

### Added

- Local release gate, pinned secret scanning, clean checkout verification and isolated Docker build checks.
- Annotated RC history, version/stable/push policies and a release checklist.
- Git-tracked source inventory and deterministic, validated source archives.

### Changed

- Generalized installation examples and repository ignore rules; no product behavior changes.

### Validation

- Product behavior remains based on RC2. Shadowrocket device acceptance remains pending.
- Stable tags and remote publication require explicit user approval.

## [0.1.0-rc.2] - 2026-10-08

### Fixed

- Unified public Shadowrocket responses to a standard Base64 URI feed shared with V2Ray.
- Removed structured `proxies:` output from the public Shadowrocket subscription endpoint.
- Added UA, explicit format priority, subscription envelope and semantic regression coverage.
- Disabled compression for `/s/*` to reduce native-client compatibility differences.
- Preserved Reality/Vision/SpiderX and VMess TLS semantics; made the TCP no-camouflage default explicit in generated links.

### Validation

- Server-side format validation passed; 69 automated tests and one browser E2E passed.
- The existing two-node profile already used Base64 before this fix; the exact device failure was not reproduced on a physical device.
- Device acceptance remains pending.

## [0.1.0-rc.1] - 2026-10-08

### Added

- Single-admin opaque sessions, Argon2id, CSRF and bearer subscription tokens.
- Global node library and subscription profiles with many-to-many pivot ordering.
- URI paste/bulk preview and transactional import, structured editing, reimport and original restore.
- Lossless original/normalized/ordered-sidecar envelope and a pinned Sub-Store adapter.
- Raw, V2Ray and initial Shadowrocket output paths.
- SQLite versioned migrations, backup, React Chinese admin, themes, QR and Docker/Caddy deployment.
- AGPL licensing, third-party provenance and network corresponding-source distribution.

### Validation

- Initial server-side implementation validation passed; 60 automated tests and one browser E2E passed.

### Known Issues

- Shadowrocket device subscription acceptance was not achieved; some Shadowrocket branches returned a structured list rather than a URI subscription.
