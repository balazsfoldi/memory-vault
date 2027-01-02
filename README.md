# Memory Vault
A private, self-hosted digital memory archive and happiness jar for preserving life's meaningful moments.

## Status

Version 2.0.0 supports an owner and invited viewers and editors. Keep a private archive, share timed jars, attach photos and videos, explore favorites and annual stories, and import or export readable memories. The offline shell excludes private responses. Pending offline submissions live in account-scoped IndexedDB until synchronization. Do not clear browser data with pending submissions.

## Rövid útmutató

- A fejléc ◐ gombjánál állítható be a színmód és az évszak. Az üveg színe és borítóképe gyűjteményenként választható.
- A Megosztás és tagok panelen létrehozott linket a vendég kijelentkezve nyissa meg. A link 48 óráig, egy alkalommal használható. A megosztáshoz a vendégnek is el kell érnie a szervert.
- Az Éves összefoglaló az esemény dátuma szerint számol. A kedvenceket a részleteknél jelölheted meg. A térkép csak külön kérésre tölt be külső csempéket.
- Kapcsolat nélkül a már megnyitott üvegbe menthetsz. Várd meg a szinkronizálást a böngésző adatainak törlése előtt.
- A ZIP-import az olvasható emlékek másolatait egyetlen új privát üvegbe helyezi. A tömörített és kibontott méret is legfeljebb 64 MiB. Teljes helyreállításhoz a titkosított mentést használd.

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
