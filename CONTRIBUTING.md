# Contribution workflow

1. Read the relevant local specification sections and applicable AGENTS.md files.
2. Select an approved task in the [plan](docs/DEVELOPMENT_PLAN.md). Check prerequisite evidence in [progress](docs/PROGRESS.md).
3. Inspect existing callers, data flows and tests against the requirement.
4. Identify affected components, disclosure risks, compatibility and recovery needs.
5. Write a short implementation and verification plan. Record unresolved product decisions.
6. Implement the smallest complete change within the approved scope.
7. Add or update automated tests for success, failure and regression paths.
8. Execute applicable [quality gates](docs/TESTING_STRATEGY.md). Record failures and unavailable checks.
9. Review the diff, staged paths and git diff --check. Check untracked files separately for sensitive material.
10. Update affected documentation, contracts, requirement mapping and progress with evidence.
11. Report the task ID, changes, results, limitations and remaining work.

Keep changes independently reviewable. Follow [conventions](docs/CONVENTIONS.md) and [security](docs/SECURITY.md). Use fictional data even in screenshots and review descriptions.
