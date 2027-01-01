import { backup, DatabaseSync } from "node:sqlite";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { mkdtemp, rm, readFile, open, link, mkdir } from "node:fs/promises";
import { createReadStream, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { dirname, join } from "node:path";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export async function transfer(
  action: "backup" | "restore",
  source: string,
  target: string,
  key: Buffer,
) {
  if (key.length !== 32) throw Error("Expected 32 byte backup key");
  await mkdir(dirname(target), { recursive: true, mode: 0o700 });
  const tmp = await mkdtemp(join(dirname(target), ".vault-"));
  const local =
    action === "backup"
      ? await mkdtemp(join(dirname(source), ".snapshot-"))
      : tmp;
  const plain = join(local, "snapshot.sqlite"),
    sealed = join(tmp, "snapshot.enc");
  function check() {
    const db = new DatabaseSync(plain);
    try {
      if (
        db.prepare("pragma integrity_check").get()?.integrity_check !== "ok" ||
        db.prepare("pragma foreign_key_check").get()
      )
        throw Error("Invalid snapshot");
      db.prepare("select id from users").all();
      if (action === "restore")
        db.exec("DELETE FROM sessions; PRAGMA wal_checkpoint(TRUNCATE)");
    } finally {
      db.close();
    }
  }
  try {
    if (action === "backup") {
      const db = new DatabaseSync(source, { readOnly: true });
      try {
        await backup(db, plain);
      } finally {
        db.close();
      }
      check();
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", key, iv);
      await pipeline(
        createReadStream(plain),
        cipher,
        createWriteStream(sealed, { mode: 0o600 }),
      );
      const fd = await open(sealed, "a");
      try {
        await fd.writeFile(Buffer.concat([iv, cipher.getAuthTag()]));
        await fd.sync();
      } finally {
        await fd.close();
      }
      await link(sealed, target);
    } else {
      const fd = await open(source, "r");
      const end = (await fd.stat()).size - 29;
      const trailer = Buffer.alloc(28);
      try {
        if (
          end < 0 ||
          (await fd.read(trailer, 0, 28, end + 1)).bytesRead !== 28
        )
          throw Error("Incomplete backup");
      } finally {
        await fd.close();
      }
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        trailer.subarray(0, 12),
      );
      decipher.setAuthTag(trailer.subarray(12));
      await pipeline(
        createReadStream(source, { end }),
        decipher,
        createWriteStream(plain, { mode: 0o600 }),
      );
      check();
      await link(plain, target);
    }
  } finally {
    if (local !== tmp) await rm(local, { recursive: true, force: true });
    await rm(tmp, { recursive: true, force: true });
  }
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [, , action, source, target] = process.argv;
  if (!source || !target || (action !== "backup" && action !== "restore"))
    throw Error("backup|restore SOURCE NEW_TARGET");
  await transfer(
    action,
    source,
    target,
    await readFile(process.env.BACKUP_KEY_FILE || "/run/secrets/vault-key"),
  );
}
