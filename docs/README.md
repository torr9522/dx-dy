# dx-dy Project Knowledge Index

For a new developer or AI with no prior context, read:

1. [Agent Development Guide](../AGENTS.md) - non-negotiable product, privacy and release rules
2. [AI Handoff](AI_HANDOFF.md) - executable no-context starting procedure
3. this index
4. [Current Baseline](CURRENT_BASELINE.md) - the one current public identity
5. [Architecture](ARCHITECTURE.md) - runtime, layers and data model
6. [Capability Tree](CAPABILITY_TREE.md) - feature-to-source/test map
7. [Development History](DEVELOPMENT_HISTORY.md) - version evolution and evidence
8. [Incidents and Lessons](INCIDENTS_AND_LESSONS.md) - failures, causes and regression rules
9. [Design Decisions](DESIGN_DECISIONS.md) - accepted long-term boundaries
10. [Development Process](DEVELOPMENT_PROCESS.md) - change workflow
11. [Testing and Release](TESTING_AND_RELEASE.md) - gates and publication policy

## Reference Documents

- [Protocol Compatibility](PROTOCOL_COMPATIBILITY.md) defines the parser and renderer contract.
- [Subscription Format Research](SUBSCRIPTION_FORMAT.md) records external format evidence.
- [Clash Meta / Mihomo Audit](research/v0.3.1/CLASH_META_MIHOMO_AUDIT.md) records upstream UA and parser evidence.
- [Database and Migration](DATABASE_AND_MIGRATION.md) defines schema and migration safety.
- [Backup and Recovery](BACKUP_AND_RECOVERY.md) defines portable and Full Migration backups.
- [Installation and Operations](INSTALLATION_AND_OPERATIONS.md) covers installer and manager behavior.
- [Security Model](SECURITY_MODEL.md) defines threats, secrets and trust boundaries.
- [Known Limitations](KNOWN_LIMITATIONS.md) records deliberate constraints.
- [Release Process](RELEASE_PROCESS.md) and [Release Checklist](RELEASE_CHECKLIST.md) define executable release policy.

Document responsibilities do not overlap: `CHANGELOG.md` is a concise release
summary; Current Baseline is the current identity; Development History explains
evolution; Incidents records failures and prevention; Design Decisions records
durable boundaries; AI Handoff tells a new agent where to begin. Planned
behavior must be marked as unimplemented and is not a product promise.
