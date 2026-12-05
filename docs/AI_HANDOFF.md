# AI Handoff

Use this procedure when taking over dx-dy without prior chat or operator
context. Repository evidence and current external state outrank old reports.

## 1. Understand The Project

Read [AGENTS.md](../AGENTS.md), [Documentation Index](README.md) and
[Current Baseline](CURRENT_BASELINE.md). Preserve the single-administrator
scope, data invariants, privacy rules and immutable public history.

## 2. Establish The Real State

Before planning a change, inspect `git remote -v`, branches, `git status`, the
commit graph, annotated tags and peeled targets. Cross-check `package.json`,
`CHANGELOG.md`, migrations, GitHub CI and the GitHub Release. Do not trust a SHA,
version, deployment statement or test result solely because it appears in an
old conversation. Generated `release-manifest.json` and `RELEASE.json` are
Release artifacts, not tracked source files.

## 3. Learn The Technical Boundaries

Read [Architecture](ARCHITECTURE.md), [Capability Tree](CAPABILITY_TREE.md),
[Design Decisions](DESIGN_DECISIONS.md),
[Development History](DEVELOPMENT_HISTORY.md) and
[Incidents and Lessons](INCIDENTS_AND_LESSONS.md). Follow links to the actual
source, tests and research before changing behavior.

## 4. Start From Evidence For The Task

- Feature work: locate both implementation and regression tests first.
- Protocol work: inspect the pinned Sub-Store source and mature upstream evidence.
- Database work: inspect current schema, immutable migrations and restore rules.
- Deployment work: verify the target host and strict SSH host key before mutation.
- Performance work: collect application, browser and system measurements; do not guess.
- Security work: verify the official advisory and the dependency's actual path.

Production deployment always requires separate explicit authorization. A
GitHub Release does not prove a production version.

## 5. Execute The Standard Flow

Confirm requirements, audit source, research mature solutions, make the
smallest coherent change, add focused regression coverage, then run applicable
lint, typecheck, unit/integration, build, Playwright, native amd64/arm64,
security, source and staging gates. Complete the formal gate before commit,
CI, annotated tag and Release. Never weaken assertions to publish.

## 6. Leave The Repository Self-Consistent

Update `CHANGELOG.md` for release-visible change. Update Design Decisions for a
durable boundary, Incidents and Lessons for a significant failure, Current
Baseline for a public release change, and Capability Tree for a feature map
change. Refresh the source inventory through the project script. Keep code,
tests, docs, tags and Release identity consistent, and explicitly mark unknown
staging or production state as `UNKNOWN` rather than inferring success.
