# Memory Vault 1.0.0-rc.1 – kiadásra jelölt verzió

A verzió nyitott üvegeket és a tulajdonos privát archívumát kezeli. A dátum alapja Europe/Budapest. A mentéshez hálózat kell. A lezárt üvegek, fotók, szerkesztés, 30 napos lomtár és ZIP-export elérhető. A titkosított mentéshez külön kulcs és ütemezés kell, lásd a [mentési útmutatót](BACKUP.md). Próbához használj kitalált adatokat.

## Windows és Docker Desktop

Linux-konténerek és az első összeállításhoz internet szükséges. A ZIP-et bontsd ki. Első alkalommal a scripts/setup.cmd is elvégzi a következő két lépést. Kézi indításhoz a projekt gyökeréből futtasd ezeket.

```powershell
docker compose -f infra/compose.yaml up -d --build
docker compose -f infra/compose.yaml exec api node scripts/owner.ts
```

Ha már fut az alkalmazás, csak a második sor kell. A terminálban add meg az e-mail-címet és kétszer a 12–256 karakteres jelszót. Gépelés közben a bevitel rejtve marad. A fiók egyszer hozható létre. A jelszót ne küldd el senkinek.

Nyisd meg a [helyi alkalmazást](http://localhost:4000). A Belépés után válaszd az Új üveg, majd az Új emlék gombot. Ments el egy próbaszöveget, frissítsd az oldalt és nyisd meg a kártyát. A Telepítés gombbal vagy a böngésző menüjéből külön ablakba telepítheted az alkalmazást.

## Üzemeltetés

- Állapot és napló ellenőrzésére használd a `docker compose -f infra/compose.yaml ps` és a `docker compose -f infra/compose.yaml logs --tail 30` parancsot. A /api/v1/health/ready a fiók létrehozásáig 503-at ad.
- Leállításhoz `docker compose -f infra/compose.yaml stop`, folytatáshoz `docker compose -f infra/compose.yaml start`. A szervernek telepített PWA mellett is futnia kell.
- Elfelejtett jelszó esetén `docker compose -f infra/compose.yaml exec api node scripts/owner.ts --reset`. Az eredeti e-mail-cím kell. Minden munkamenet megszűnik.
- Az adatbázis a memory-vault_db Docker-köteten található. Ne töröld a kötetet. Frissítés előtt állítsd le az írásokat, és mentsd a teljes kötetet védett helyre. Korábbi verzióra csak kompatibilis sémával vagy a hozzá tartozó külön mentésből térj vissza. A visszaállítási eljárás még nem minősített.

## Telefon

A localhost a telefonon magára a telefonra mutat. A csomag alapból csak a szervergépen érhető el. Telefonhoz megbízható HTTPS-cím szükséges. A fejlesztői előzetest tartsd privát hálózaton.

Ha már van saját, megbízható HTTPS-proxyd ugyanazon a szerveren, irányítsd a teljes oldalt a 127.0.0.1:4000 címre. A projekt gyökerében PowerShellből állítsd be a tényleges külső címet, záró perjel nélkül. A példacím helykitöltő.

```powershell
$env:APP_ORIGIN='https://vault.example.invalid'
docker compose -f infra/compose.yaml up -d
```

A címet újraindításkor is tartsd meg a helyi infra/.env fájlban. Ettől kezdve a bejelentkezést ezen a HTTPS-címen végezd. iPhone-on Safari → Megosztás → Főképernyőhöz adás. Androidon Chrome → menü → Alkalmazás telepítése. Próbáld ki az indítást és a mentést. Az offline indítás csak a felületet tölti be.

## Fejlesztés Docker nélkül

Node.js 24.22.1 és pnpm 11.25.0 szükséges. A Docker-verziót előtte állítsd le a portütközés elkerülésére. A két futtatási mód külön adatbázist használ.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
pnpm owner
pnpm start
```

Az adatbázis a data/vault.sqlite fájlban van. Az első indítás tranzakcióban alkalmazza a 001.sql migrációt. Újabb, ismeretlen sémával a folyamat leáll. Jelszócsere a pnpm owner --reset paranccsal lehetséges.

Ellenőrzéshez futtasd a pnpm lint, pnpm typecheck és pnpm test parancsokat. Böngészőteszthez build után pnpm exec playwright install chromium --only-shell, majd pnpm e2e. A bejelentkezett tulajdonos az /api/v1/openapi.json útvonalon éri el a generált API-leírást.
