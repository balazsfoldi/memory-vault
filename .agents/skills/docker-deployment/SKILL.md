---
name: docker-deployment
description: Prepare Compose deployment or recovery.
---

# Prepare Compose deployment or recovery

Start with target platform, scope and backup status. Read relevant local docs/SPEC.md sections and [ARCHITECTURE](../../../docs/ARCHITECTURE.md) under the root AGENTS.md rules.

1. Inspect published ports, mounts, secrets and resource budgets with dummy config.
2. Rehearse migration and readiness in isolated volumes, requiring explicit authority before live changes.
3. Check HTTPS, installation, protected media and isolated restore before cutover.

Deliver redacted smoke results and rollback steps. Complete only with evidence for the checks above. Report gaps explicitly. Never remove persistent volumes or downgrade incompatible schemas.
