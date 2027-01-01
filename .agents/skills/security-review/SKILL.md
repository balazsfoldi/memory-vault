---
name: security-review
description: Assess access and privacy controls.
---

# Assess access and privacy controls

Start with trust boundary, role matrix and projections. Read relevant local docs/SPEC.md sections and [SECURITY](../../../docs/SECURITY.md) under the root AGENTS.md rules.

1. Trace identity, seal state and revocation through logs and storage.
2. Check server predicates before aggregation, streaming and job download.
3. Verify denied responses and absence of metadata and writes with fictional fixtures.

Deliver prioritized evidence, mitigations and untested boundaries. Complete only with evidence for the checks above. Report gaps explicitly. Never include secrets in findings.
