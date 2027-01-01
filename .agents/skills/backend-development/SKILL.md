---
name: backend-development
description: Implement API services or worker transactions.
---

# Implement API services or worker transactions

Start with actor, resource and operation. Read relevant local docs/SPEC.md sections and [ARCHITECTURE](../../../docs/ARCHITECTURE.md) under the root AGENTS.md rules.

1. Trace grants, transaction boundaries and external effects.
2. Check fresh policy and time before writing, defer retryable file effects.
3. Exercise rollback, forbidden writes and duplicate attempts on temporary SQLite.

Deliver service changes with state assertions. Complete only with evidence for the checks above. Report gaps explicitly. Never hold writes across network calls.
