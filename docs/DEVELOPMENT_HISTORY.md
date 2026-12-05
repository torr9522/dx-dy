# Development History

This record is derived from the sanitized Git graph, annotated tag objects,
GitHub Releases, `CHANGELOG.md`, source, tests and linked research. A tag proves
a source identity; a Release proves publication; neither proves staging or
production deployment. Unless public evidence is linked, those phases are
`UNKNOWN` and must not be promoted to `PASS`.

## Version And Release Evidence

Dates are annotated tag dates, which match the public Release date where one
exists. Targets are peeled commit IDs. `Published` means a GitHub Release exists;
`tag only` means no GitHub Release was found.

| Version     | Date       | Tag target or implementation commit         | Main change                          | Schema | Public status                         |
| ----------- | ---------- | ------------------------------------------- | ------------------------------------ | ------ | ------------------------------------- |
| v0.1.0-rc.1 | 2026-10-08 | `3e552f09a617e035457e7c2d073f8c8ad1de0de9`  | Core manager                         | 001    | Annotated tag only                    |
| v0.1.0-rc.2 | 2026-10-08 | `f726a0c182d21168f05e7bd98d421bc0326c77d6`  | Base64 URI output                    | 001    | Annotated tag only                    |
| v0.1.0-rc.3 | 2026-10-08 | `48375c7983d6191349d92e93ae616cb5db560dd9`  | Source/release hygiene               | 001    | Annotated tag only                    |
| v0.1.1-rc.1 | 2026-10-08 | `1a319cc18057f02d4fa6c1ebe9202544b69c938f`  | Universal subscription               | 001    | Annotated tag only                    |
| v0.1.2-rc.1 | 2026-10-08 | `d6426c6743b86b9999c4dafdd01e7abba4405c22`  | Subscription quick actions           | 001    | Annotated tag only                    |
| v0.1.3-rc.1 | 2026-10-08 | `58d3db0399852db13e00acded302b565320ec7f3c` | Subscription card UX                 | 001    | Annotated tag only                    |
| v0.1.4-rc.1 | 2026-10-08 | `63c5f8fe472cfdc0b44082f4f3f7cf366f8724b9`  | Collections, backup, domains         | 002    | Annotated tag only                    |
| v0.1.5-rc.1 | 2026-10-08 | `e66804b7161b50bd91db7bc9732007f3caa057c3`  | Collection UX                        | 002    | Annotated tag only                    |
| v0.1.6-rc.1 | 2026-10-08 | `a0555779a74362940a8c84c31869ea255e7b4d03`  | Selection UX                         | 002    | Annotated tag only                    |
| v0.1.7-rc.1 | 2026-10-08 | `7cfa6530e811efa0e8195793dce9ca9fc8105278`  | Semantic duplicate protection        | 002    | Annotated tag only                    |
| v0.1.8      | 2026-10-08 | `abcf9636bdfd5ec083158472810bf5d478fafe08`  | First public release foundation      | 002    | Published                             |
| v0.1.9      | 2026-10-09 | `56d853da2ab48b87164bd3ce04e6505cb6f30dde`  | Native deployment                    | 002    | Published                             |
| v0.2.0      | 2026-10-09 | `19057f450890e33f38855fe9ecfc5beb9626b166`  | Release hygiene                      | 002    | Tag; Release workflow failed          |
| v0.2.1      | 2026-10-09 | `159cc717eb269a588a937a63bee4bc0452a2d550`  | Tag provenance fix                   | 002    | Published                             |
| v0.2.2      | 2026-10-09 | `aa27c092f7df45cf08e63b684bfaadcdd0c77e4c`  | Fresh-host hardening                 | 002    | Published                             |
| v0.2.3      | 2026-10-09 | `1b36843ea2b2fb843e7d1443a48d4fb9b5c0f831`  | Recovery hardening                   | 002    | Published                             |
| v0.2.4      | 2026-10-09 | `910f01b44c29778a4d4fa82c4e2fb0fbd5c391f2`  | VMess credential compatibility       | 002    | Published                             |
| v0.2.5      | 2026-10-10 | `d0c24603c43bba7acb61394586ac36b05cf17a38`  | Local Nodes and Subscription UX      | 003    | Published                             |
| v0.2.6      | 2026-10-10 | `b17adae3575de06eda775007c0d8ca30a3060282`  | Namespace-scoped semantic duplicates | 003    | Published                             |
| v0.2.7      | 2026-10-10 | `d4fcc8d977d9f1419355a35d170a88b3d02c7a43`  | Subscription list UX                 | 003    | Published                             |
| v0.2.8      | 2026-10-16 | `2be305bce78186c2346f845b5c64c3694f06bf7b`  | Atomic Global Node deletion          | 003    | Published                             |
| v0.2.9      | 2026-10-22 | `e6e627d75eaf5c04d1599048af746005e8be0f93`  | Node Groups and client views         | 004    | Published                             |
| v0.3.0      | 2026-10-22 | `feb88bd2b52c6d1dfe5ba99de1a9cfa9c849960e`  | Remove visible Collections UI        | 004    | Published                             |
| v0.3.1      | 2026-10-26 | `8fd7c7b48205ff8e4ea8c5905bc495089d9b0f8c`  | Clash Meta / Mihomo                  | 004    | Published                             |
| v0.3.2      | 2026-10-26 | `4ca4af241f00bd463e51ad1371b54f45b5bb3dd7`  | Dual-domain Caddy reconciliation     | 004    | Published                             |
| v0.3.3      | 2026-10-26 | `7827f1eb1218d7e72c84d1c8588bb0ce9e132031`  | Atomic authenticated bootstrap       | 004    | Development milestone; no tag/Release |
| v0.3.4      | N/A        | N/A                                         | **SKIPPED BY USER DECISION**         | 004    | No tag/Release                        |
| v0.3.5      | 2026-10-27 | `f1fb02161a35030af5283579073a4ef349b13a7e`  | React Router and deep links          | 004    | Published                             |
| v0.3.6      | 2026-11-03 | `05a8cc83f824c05035a93640d584382b3c21f917`  | Light blue theme and advisories      | 004    | Published                             |
| v0.3.7      | 2026-11-03 | `5ed5558602b0dced96928075f8159bf22424a905`  | Caddy main-config discovery          | 004    | Published                             |
| v0.3.8      | 2026-11-03 | `f8906bd10c410cf5c814bd4634c3b82793e30b5f`  | Caddy preservation and rollback      | 004    | Published                             |
| v0.3.9      | 2026-11-08 | `7ae3848d0da2ed3df1545f04b90b3101ca61896b`  | Session-scoped request cache         | 004    | Published                             |
| v0.3.10     | 2026-12-04 | `56a65b9173b7eb64a1727a558c29418be0aff7b6`  | Session and Node Import optimization | 004    | Published, latest                     |

For every row, staging and production status are `UNKNOWN` unless established
by a separate, current operational audit. GitHub Actions do not deploy servers.

## Lifecycle Evidence Ledger

`V` means verifiable from the current public Git graph/tag; `PASS`/`FAIL` is
linked workflow evidence; `U` means `UNKNOWN`; `N/A` means the phase did not
exist. “Push” only proves that the commit/tag is public now, not when an
environment was deployed. “Freeze” means a separately evidenced final
operational freeze, so immutable tags alone do not turn it into PASS.

| Version     | Development | Candidate | Local gate | Staging | Push | Master CI                                                          | Tag CI                                                             | Release                                                                 | Production | Freeze |
| ----------- | ----------- | --------- | ---------- | ------- | ---- | ------------------------------------------------------------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------------- | ---------- | ------ |
| v0.1.0-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.0-rc.2 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.0-rc.3 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.1-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.2-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.3-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.4-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.5-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.6-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.7-rc.1 | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Tag only                                                                | U          | U      |
| v0.1.8      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.1.9      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.0      | V           | U         | U          | U       | V    | U                                                                  | FAIL                                                               | Not published                                                           | U          | U      |
| v0.2.1      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.2      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.3      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.4      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.5      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.6      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.7      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.8      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.2.9      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.0      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.1      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.2      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.3      | V           | U         | U          | U       | V    | U                                                                  | N/A                                                                | None                                                                    | U          | U      |
| v0.3.4      | N/A         | N/A       | N/A        | N/A     | N/A  | N/A                                                                | N/A                                                                | Skipped                                                                 | N/A        | N/A    |
| v0.3.5      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.6      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.7      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.8      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.9      | V           | U         | U          | U       | V    | U                                                                  | U                                                                  | Published                                                               | U          | U      |
| v0.3.10     | V           | U         | U          | U       | V    | [PASS](https://github.com/torr9522/dx-dy/actions/runs/47283072682) | [PASS](https://github.com/torr9522/dx-dy/actions/runs/47283354689) | [Published](https://github.com/torr9522/dx-dy/actions/runs/47283354725) | U          | U      |

## v0.1.0 Through v0.2.5

The early line established the pinned Sub-Store adapter, lossless Node envelope,
single-admin library and ordered subscriptions. v0.1.1 made canonical Base64
output User-Agent independent; v0.1.2-v0.1.3 added quick actions and explicit
profile deletion. v0.1.4 introduced schema 002 Collections, WAL-safe portable
backup, encrypted Full Migration and dual-domain isolation. v0.1.5-v0.1.7 added
Collection/selection UX and semantic duplicate defenses while retaining **NO
AUTO SUBSCRIPTION**.

v0.1.8 created the public dx-dy identity and release gates. v0.1.9 replaced the
end-user container runtime with architecture-specific native releases, bundled
Node, systemd and host Caddy. v0.2.0 hardened installer/tag provenance but its
tag workflow failed because the Actions checkout's tag ref was altered by a
broad tag fetch; v0.2.1 fixed this with a narrow no-tags master fetch and remote
annotated-tag verification. v0.2.2-v0.2.4 hardened minimal-host installation,
uninstall/reinstall recovery, permissions and VMess credential compatibility.

v0.2.5 added schema 003, Subscription-owned Local Nodes and one ordered stream
of Global/Local entries. Selection remained a draft until one transactional
save. Portable and Full Migration backups preserve Local Nodes, ordering and
Token continuity. See `CHANGELOG.md` for the complete release-level summaries.

## v0.2.6 - Semantic Duplicate Namespaces

Commits [`5e23218`](https://github.com/torr9522/dx-dy/commit/5e23218) and
[`51f8792`](https://github.com/torr9522/dx-dy/commit/51f8792) scoped connection
semantic identity to ownership namespaces. Global/Global duplicates remain
blocked in the Global Library; Local/Local duplicates remain blocked within one
Subscription. Equal Local Nodes in different Subscriptions are independent, and
an equal Global and Local entry may coexist and render in saved order. Names
and database IDs never define connection equality. The final release target is
[`b17adae`](https://github.com/torr9522/dx-dy/commit/b17adae3575de06eda775007c0d8ca30a3060282).

## v0.2.7 - Subscription List UX

Commit [`e35bbfa`](https://github.com/torr9522/dx-dy/commit/e35bbfa) changed the
index to a compact aligned desktop list with contained tablet and mobile
actions. APIs, persistence, rendering and backup formats did not change. Final
target: [`d4fcc8d`](https://github.com/torr9522/dx-dy/commit/d4fcc8d977d9f1419355a35d170a88b3d02c7a43).

## v0.2.8 - Atomic Global Node Deletion

Commit [`7553136`](https://github.com/torr9522/dx-dy/commit/7553136) made Global
Node deletion detach Subscription and Collection relationships atomically,
normalize remaining order, and preserve Subscription identities, Tokens, Local
Nodes and unrelated records. UI impact preview is advisory; the transaction
recomputes actual impact. Final target:
[`2be305b`](https://github.com/torr9522/dx-dy/commit/2be305bce78186c2346f845b5c64c3694f06bf7b).

## v0.2.9 - Node Groups, Schema 004 And Client Views

Commit [`82f2017`](https://github.com/torr9522/dx-dy/commit/82f2017) introduced
required Node Group ownership, independent equal nodes across Groups,
cross-Group copy and multi-Group Subscription selection. Migration 004 moves
existing Global Nodes into a compatibility Group without modifying historical
Collections. Group deletion is one transaction that removes owned Global Nodes,
detaches relationships and normalizes remaining order while preserving other
Groups, Local Nodes, Tokens and Subscription identities.

Smart `/smart/:token` and explicit `/client/:profile/:token` views use shared
renderer families; Legacy `/s/:token` remains unchanged and User-Agent
independent. Migration inventory, atomic delete, old-schema recovery, manager
bootstrap and rollback fingerprints are evidenced by commits `093bda9`,
`0519241`, `5804c84`, `073a8d8` and `11d9205`. The final target is
[`e6e627d`](https://github.com/torr9522/dx-dy/commit/e6e627d75eaf5c04d1599048af746005e8be0f93).

## v0.3.0 - Collections Leave The UI

[`feb88bd`](https://github.com/torr9522/dx-dy/commit/feb88bd2b52c6d1dfe5ba99de1a9cfa9c849960e)
removed user-visible Legacy Collections from the current web application.
Tables, data, deprecated compatibility APIs, backups and rollback compatibility
remain. No Collection is converted to a Group, no membership is copied and no
Subscription is changed: **NO AUTO SUBSCRIPTION**.

## v0.3.1 - Clash Meta / Mihomo

[`896e7b5`](https://github.com/torr9522/dx-dy/commit/896e7b5) maps the exact
source-evidenced `clash.meta` User-Agent to a dedicated `clash-meta` profile that
reuses the shared Mihomo renderer. It does not add a second YAML implementation.
Explicit `/client/clash-meta/:token` is supported while Legacy `/s/:token`
remains UA independent. Official Mihomo v1.19.33 validated supported fixtures.
Shadowsocks plugin extras and Hysteria2 bandwidth extras remain documented
lossy boundaries. Evidence:
[Clash Meta / Mihomo Audit](research/v0.3.1/CLASH_META_MIHOMO_AUDIT.md). Final
target: [`8fd7c7b`](https://github.com/torr9522/dx-dy/commit/8fd7c7b48205ff8e4ea8c5905bc495089d9b0f8c).

## v0.3.2 - Dual-domain Caddy Reconciliation

[`4ca4af2`](https://github.com/torr9522/dx-dy/commit/4ca4af241f00bd463e51ad1371b54f45b5bb3dd7)
fixed upgrades where the new Runtime was active but `/smart` and `/client`
remained 404 because the old subscription-host allowlist survived. The Manager
now renders the dx-dy-owned fragment from persisted domains, validates the full
configuration, replaces atomically, reloads gracefully, verifies both hosts and
rolls back fragment/runtime/database together. Unrelated Caddy content is never
rewritten.

## v0.3.3 - Atomic Authenticated Bootstrap

[`7827f1e`](https://github.com/torr9522/dx-dy/commit/7827f1eb1218d7e72c84d1c8588bb0ce9e132031)
fixed a false-empty first login. A login 200 previously mounted the protected
Shell before business resources loaded, so default arrays looked like real
zeroes and failed requests could leave an authenticated shell. The state model
became `BOOTSTRAPPING -> UNAUTHENTICATED -> LOADING_DATA -> READY / ERROR`.
After login, `/auth/me` and all required business resources must succeed before
one atomic commit. Authentication generation prevents aborted or stale work
from committing; 401 exits the Shell, while bounded network retry and manual
retry handle recoverable failures. Playwright covers 50 fresh logins and 20
logout/login cycles with zero false-empty observations. This milestone was not
tagged or published separately.

## v0.3.4 - Skipped

**SKIPPED BY USER DECISION.** There is no source release, tag, Release or
compensating history object for this number.

## v0.3.5 - React Router And Deep Links

[`1ec5d88`](https://github.com/torr9522/dx-dy/commit/1ec5d88) introduced
`BrowserRouter`, `Routes`, `NavLink` and `useNavigate` with stable resource IDs.
The URL, not component state, identifies Dashboard, Node Library, Groups,
Subscriptions and Settings. Refresh, Back/Forward, new tabs and login return-to
preserve navigation; logout restores authentication protection. Subscription
Tokens never enter admin URLs. Final target:
[`f1fb021`](https://github.com/torr9522/dx-dy/commit/f1fb02161a35030af5283579073a4ef349b13a7e).

## v0.3.6 - Light Blue Theme And Security Updates

[`d51bafa`](https://github.com/torr9522/dx-dy/commit/d51bafa) replaced the green
palette with light blue tokens while preserving layout, typography, routing and
business logic across Light, Dark and System modes. Separate advisory fixes
updated qs to 6.16.1 (`dc4757d`) and minimatch to 11.0.1 (`05a8cc8`). Those
dependency fixes are not theme features. The final target followed the complete
formal gate and is
[`05a8cc8`](https://github.com/torr9522/dx-dy/commit/05a8cc83f824c05035a93640d584382b3c21f917).

## v0.3.7 - Caddy Main Configuration Discovery

[`5ed5558`](https://github.com/torr9522/dx-dy/commit/5ed5558602b0dced96928075f8159bf22424a905)
separated the running Caddy main configuration from the dx-dy fragment. The
Manager reads systemd `MainPID`, parses `/proc/<pid>/cmdline`, and preserves the
actual `--config`, `--adapter` and executable. Ambiguous discovery fails closed
before mutation; a custom fragment path is never treated as the main
Caddyfile. Evidence:
[Caddy Config Discovery](research/v0.3.7/CADDY_CONFIG_DISCOVERY.md).

## v0.3.8 - Caddy Hotfix And Rollback Order

[`f8906bd`](https://github.com/torr9522/dx-dy/commit/f8906bd10c410cf5c814bd4634c3b82793e30b5f)
stopped canonical templates from overwriting compatible custom TLS policy,
including global `auto_https off` environments. Compatible customized fragments
are preserved byte-for-byte and Caddy is not reloaded unnecessarily. Rollback
now restores and reloads the old fragment, starts the old Runtime, then performs
internal/public health checks; the previous order checked a deliberately stopped
application. Failure-injection coverage protects the sequence. Evidence:
[Caddy Reconcile and Rollback](research/v0.3.8/CADDY_RECONCILE_ROLLBACK.md).

## v0.3.9 - Session-scoped Resource Coordination

[`bb6e749`](https://github.com/torr9522/dx-dy/commit/bb6e749) added an in-memory
cache, shared in-flight promises, `AbortController`, query keys, revisions and
stale-response protection. A Session generation scopes every protected result;
logout, 401 or Session replacement aborts and clears old work. Successful
mutations precisely update or invalidate affected resources so speed never
trades away consistency. Admin data is not persisted in localStorage,
sessionStorage or IndexedDB. Focused memoization reduces React derivations.
TanStack Query, SWR and Redux were not introduced because the bounded shared
resource layer met the measured need without another state framework. Release
identity and final parallel deep-link loading are in `7c86e1a` and `7ae3848`.

## v0.3.10 - Session And Node Import Optimization

The exact release chain is
[`c78774f`](https://github.com/torr9522/dx-dy/commit/c78774f468096414c49e1bce330256dbbcbd187f),
[`2c80387`](https://github.com/torr9522/dx-dy/commit/2c803872a9fbf91ffbcf04a1279448f3f48ac464),
[`8563619`](https://github.com/torr9522/dx-dy/commit/856361918ddc53d64338882a3c75dbdba2339001)
and final target
[`56a65b9`](https://github.com/torr9522/dx-dy/commit/56a65b9173b7eb64a1727a558c29418be0aff7b6).

Every authenticated request still reads and validates its Session, fixed
`expires_at` and 12-hour Cookie boundary. Only persistent `last_seen_at` touches
are limited to a 60-second interval, with a compare-and-update guard that merges
concurrent touches per Session and keeps different Sessions independent.

Successful single-link import returns the complete authoritative Node. The UI
commits it directly with the new Group count and does not issue unconditional
`GET /nodes` or `GET /node-groups`; failed mutations do not modify cache, and
revision/session guards reject stale responses. Authenticated management APIs
emit only genuinely measured, safe `Server-Timing` stages; public subscriptions,
401 and 403 responses do not expose internal timing.

Schema 004, SQLite WAL, `synchronous=FULL`, business behavior and deployment
architecture remain unchanged, and no dependency was added. React Router,
minimatch and cross-spawn received updates for advisories known at release time.
A sanitized production acceptance observation found low parser/database medians
but severe intermittent storage-tail latency; the overall performance conclusion
is **INCONCLUSIVE**, not a claim that all performance issues are resolved. See
[Incidents and Lessons](INCIDENTS_AND_LESSONS.md#11-production-performance-diagnosis-boundary-v0310).

Public evidence confirms successful v0.3.10 master CI, tag CI and Release
workflow. It does not establish any current production host identity.
