---
name: code-review
description: Review a diff for concrete regressions.
---

# Review a diff for concrete regressions

Start with base revision, diff and intended task. Read relevant local docs/SPEC.md sections and [CONVENTIONS](../../../docs/CONVENTIONS.md) under the root AGENTS.md rules.

1. Trace changed callers, migrations and data exposure.
2. Inspect failure and stale-state paths against acceptance criteria.
3. Reproduce concerns with safe focused checks or label uncertainty.

Deliver severity-ordered findings with locations, impact and remaining gaps. Complete only with evidence for the checks above. Report gaps explicitly. Never edit code during review-only work.
