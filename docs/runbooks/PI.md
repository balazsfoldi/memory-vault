# Raspberry Pi 5 · Memory Vault 2.5.0

ARM64 Raspberry Pi OS, futó Docker, Compose 2.24.4 vagy újabb, bash, curl és internetkapcsolat szükséges. A telepítő a Docker parancsot a jelenlegi felhasználóval futtatja. A Pi IP-címét érdemes lefoglalni a router DHCP-beállításaiban. A csomag külön, memory-vault-pi nevű projektet használ. A PC-n lévő fiókot és adatokat nem másolja át.

## Első indítás

A memory-vault-2.5.0.tar.gz fájlt másold a Pi felhasználói könyvtárába. A Pi termináljában futtasd:

```bash
mkdir -p ~/memory-vault && tar -xzf ~/memory-vault-2.5.0.tar.gz -C ~/memory-vault && cd ~/memory-vault && bash scripts/pi.sh
```

A telepítő helyben fordítja a képeket. Add meg a tulajdonos e-mail-címét és kétszer a 12–256 karakteres jelszót. A bevitel rejtett. A Docker-kötetek a Docker adattárán vannak. Ellenőrizd az SSD-t a kiírt útvonalon a findmnt -T paranccsal. Az automatikus induláshoz a Docker szolgáltatásnak is indulnia kell a rendszerrel.

## HTTPS és VPN

Az alapcím https://192.168.1.100:8443. A 8443-as TCP portnak szabadnak kell lennie. Másik porthoz minden parancs előtt állítsd be például az export VAULT_PORT=9443 változót. Csak a megadott LAN-címen figyel. A helyi hálózat és az arra útvonalat kapó VPN-kliensek elérhetik. A routeren ne állíts be porttovábbítást. Ha az otthoni Wi-Fi-n működik, de mobilneten VPN mellett nem, ellenőrizd a VPN útvonalát a 192.168.1.100 címre és a tűzfalat.

A Caddy helyi hitelesítésszolgáltatót használ. A ~/memory-vault-root.crt nyilvános tanúsítványt hitelesített csatornán másold a telefonodra. Ellenőrizd a fájl SHA-256 összegét a telepítő kimenetével. Csak a saját szervered tanúsítványában bízz meg. A rendszer szintű bizalom más címekre is kiterjedhet. A privát kulcs a Caddy kötetén maradjon. Tanúsítványhibánál ne add meg a jelszavad.

iPhone-on telepítsd a profilt és engedélyezd a tanúsítvány teljes megbízhatóságát. Androidon a biztonsági beállítások között a CA-tanúsítvány telepítését keresd. Felügyelt telefonon ez korlátozott lehet. Ha a cím figyelmeztetés nélkül megnyílik, Safari alatt a Megosztás → Főképernyőhöz adás, Chrome alatt a Telepítés menüpontot válaszd. Ellenőrizd próbaadattal a mentést, majd mobilnetről a VPN-en keresztüli visszaolvasást.

## Üzemeltetés és frissítés

A ~/memory-vault mappából a bash scripts/pi.sh status, stop, start és reset műveletek használhatók. Frissítéshez tartsd meg a régi csomagot, és készíts külön védett mentést is. Az új csomagot üres könyvtárba bontsd, és onnan futtasd a bash scripts/pi.sh update parancsot. A régi API fusson. A szkript az új build után röviden leállítja az írásokat, majd a teljes adatbázis-könyvtárat helyi másolatba menti. Ez a másolat titkosítatlan és nem véd SSD-hiba ellen.

Hibánál ellenőrizd a konténerek állapotát és naplóit. Ne töröld a köteteket. Csak egyező adatbázissémával indítsd a régi csomagot. Eltérő séma esetén elkülönített visszaállítás szükséges. Automatikus katasztrófa-helyreállítás nincs. A [titkosított mentést](BACKUP.md) külön kell beállítani. Pótolhatatlan emlékekhez továbbra is legyen külön mentés.

## Ütemezett mentés verzióváltáskor

Ha a cron a ~/memory-vault-current/scripts/daily.sh parancsot futtatja, a sikeres állapotellenőrzés után a memory-vault-current szimbolikus linket az új verzió könyvtárára kell átállítani. Ellenőrizd a jogosultságokat és futtasd le a mentést. Az operációs rendszer időzónája szerint 03:00-kor induló mentések külön könyvtárba kerülnek. A kulcsot és a mentést külön adathordozón is védd. A helyi beállítás nem töröl automatikusan korábbi mentést.
