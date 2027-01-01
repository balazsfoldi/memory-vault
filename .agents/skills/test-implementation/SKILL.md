---
name: test-implementation
description: Add automated scenario or regression coverage.
---

# Add automated scenario or regression coverage

Start with scenario ID and expected state. Read relevant local docs/SPEC.md sections and [TESTING_STRATEGY](../../../docs/TESTING_STRATEGY.md) under the root AGENTS.md rules.

1. Choose the lowest layer exercising the actual boundary.
2. Create isolated fictional fixtures, fixed clock and negative control.
3. Demonstrate failure before a fix where feasible and rerun independently and in suite.

Deliver reproducible tests and results. Complete only with evidence for the checks above. Report gaps explicitly. Never mock the authorization boundary under test.
