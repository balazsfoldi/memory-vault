---
name: api-design
description: Design versioned REST contracts.
---

# Design versioned REST contracts

Start with route, roles and consumers. Read relevant local docs/SPEC.md sections and [ARCHITECTURE](../../../docs/ARCHITECTURE.md) under the root AGENTS.md rules.

1. Compare §7 with required operation and record gaps.
2. Define limits, response allowlists, errors and replay rules.
3. Check OpenAPI and test valid, invalid and restricted variants.

Deliver browser-safe schemas and compatibility notes. Complete only with evidence for the checks above. Report gaps explicitly. Never serialize raw database models.
