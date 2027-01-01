# Memory Vault
A private, self-hosted digital memory archive and happiness jar for preserving life's meaningful moments.

## Status

First installable preview (0.1.0). A single owner can capture dated text in an open jar or private archive and read it again after restarting. Installation caches the shell only. Keep irreplaceable originals elsewhere until backup and restore are verified.

## Első indítás

A [telepítési útmutató](docs/runbooks/INSTALL.md) tartalmazza a Windows, Docker, helyi Node.js és telefonos telepítés lépéseit. Windows alatt indítsd el a Docker Desktopot, majd futtasd egyszer a [setup.cmd](scripts/setup.cmd) fájlt a kicsomagolt projektben.

If Compose is already running, initialize the owner interactively with `docker compose -f infra/compose.yaml exec api node scripts/owner.ts`. Open http://localhost:4000 on this computer.

The authoritative Hungarian specification v1.0 belongs at `docs/SPEC.md`. It contains private examples and is intentionally ignored. On another checkout obtain an authorized local copy from the owner before implementing requirements. Keep a separate protected copy outside this checkout.

## Start here

- [Architecture](docs/ARCHITECTURE.md) and [decisions](docs/decisions/)
- [Development plan](docs/DEVELOPMENT_PLAN.md), [progress](docs/PROGRESS.md) and [open questions](docs/OPEN_QUESTIONS.md)
- [Traceability](docs/REQUIREMENTS_MATRIX.md), [testing](docs/TESTING_STRATEGY.md) and [security](docs/SECURITY.md)
- [Contributing](CONTRIBUTING.md), [engineering conventions](docs/CONVENTIONS.md) and [agent instructions](AGENTS.md)
