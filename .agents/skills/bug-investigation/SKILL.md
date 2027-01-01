---
name: bug-investigation
description: Diagnose a reported failure.
---

# Diagnose a reported failure

Start with sanitized symptom and expected behavior. Read relevant local docs/SPEC.md sections and [TESTING_STRATEGY](../../../docs/TESTING_STRATEGY.md) under the root AGENTS.md rules.

1. Reduce to a fictional reproduction with fixed clock and identity.
2. Compare last good behavior and test one hypothesis at a time.
3. Repeat reproduction and run a regression if a fix is authorized.

Deliver root cause or narrowed hypotheses and reproduction steps. Complete only with evidence for the checks above. Report gaps explicitly. Never mask intermittent failures with retries.
