# Memory Vault
A private, self-hosted digital memory archive and happiness jar for preserving life's meaningful moments.

## Status

Version 1.0.0. Review [target-device checks](docs/RELEASE.md) before upgrading. A single owner can keep a private archive, collect photos and notes in timed jars, browse a searchable timeline, set in-app reminders and export readable memories. Installation caches the shell only.

Read the [release checklist](docs/RELEASE.md), [Pi upgrade instructions](docs/runbooks/PI.md) and [backup procedures](docs/runbooks/BACKUP.md) before upgrading. Keep originals separately until your own restore drill passes.

## Első indítás

A [telepítési útmutató](docs/runbooks/INSTALL.md) tartalmazza a Windows, Docker, helyi Node.js és telefonos telepítés lépéseit. Windows alatt indítsd el a Docker Desktopot, majd futtasd egyszer a [setup.cmd](scripts/setup.cmd) fájlt a kicsomagolt projektben.

If Compose is already running, initialize the owner interactively with `docker compose -f infra/compose.yaml exec api node scripts/owner.ts`. Open http://localhost:4000 on this computer.

The authoritative Hungarian specification v1.0 belongs at `docs/SPEC.md`. It contains private examples and is intentionally ignored. On another checkout obtain an authorized local copy from the owner before implementing requirements. Keep a separate protected copy outside this checkout.

## Start here

- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/decisions/)
- [Development plan](docs/DEVELOPMENT_PLAN.md), [progress](docs/PROGRESS.md) and [open questions](docs/OPEN_QUESTIONS.md)
- [Traceability](docs/REQUIREMENTS_MATRIX.md), [testing](docs/TESTING_STRATEGY.md) and [security](docs/SECURITY.md)
- [Contributing](CONTRIBUTING.md), [engineering conventions](docs/CONVENTIONS.md) and [agent instructions](AGENTS.md)
