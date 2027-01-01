# Memory Vault agent instructions

Build a private self-hosted archive around the Happiness Jar. Preserve data, privacy and portability. Initialization authorizes documentation and empty workspace configuration only. Wait for implementation approval before scaffolding, installing packages or building features.

## Authority

Read local docs/SPEC.md first, then accepted ADRs in docs/decisions, docs/ARCHITECTURE.md, docs/SECURITY.md and docs/CONVENTIONS.md. Follow docs/DEVELOPMENT_PLAN.md and docs/PROGRESS.md for sequencing. Skills under .agents/skills and scoped AGENTS.md supplement these rules. Read the scopes covering every changed path.

If the private spec is missing, request authorized access for dependent work. Never publish its examples. Record conflicts in docs/OPEN_QUESTIONS.md with affected IDs and options. Pause only the affected decision. Never rewrite the spec without approval. Document justification for every new dependency, architecture or scope change. Request approval before significant changes, external services, destructive migrations or changes to privacy and preservation. Use an ADR for architecture changes.

## Execution

Follow the eleven steps in [CONTRIBUTING.md](CONTRIBUTING.md). Use strict TypeScript and the naming and Conventional Commit rules in [conventions](docs/CONVENTIONS.md). Keep browser imports limited to browser-safe code. Enforce access on the server before reading or writing. Never bypass policy, suppress failing checks or substitute fabricated results. Never commit credentials, real memories, uploads, production databases or backups. No automatic commits, pushes, publication or deployment.

## Definition of Done

Verify each criterion with evidence against [testing strategy](docs/TESTING_STRATEGY.md). Check error paths, private logs, mobile UX, migrations, recovery and OpenAPI where affected. Resolve critical security issues. Review the diff and synchronize matrix, documentation and progress. Unrun required checks leave the task open. Record blockers and remaining work honestly.
