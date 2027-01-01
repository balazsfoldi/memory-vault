---
name: database-migration
description: Migrate schema or indexes safely.
---

# Migrate schema or indexes safely

Start with previous schema and target invariants. Read relevant local docs/SPEC.md sections and [CONVENTIONS](../../../docs/CONVENTIONS.md) under the root AGENTS.md rules.

1. Review locks, data loss and FTS impact.
2. Write ordered SQL and document backup and recovery.
3. Run fresh and populated upgrades checking FK, integrity and indexed rows.

Deliver reviewed migration and recovery evidence. Complete only with evidence for the checks above. Report gaps explicitly. Never edit applied migrations.
