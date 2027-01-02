import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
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
      if (
        db.prepare("select name from sqlite_master where name='media'").get()
      ) {
        const dir = join(
          dirname(action === "backup" ? source : target),
          "media",
        );
        if (action === "backup")
          db.exec(
            "CREATE TABLE snapshot_files(id TEXT PRIMARY KEY,original BLOB,preview BLOB)",
          );
        else if (existsSync(target)) throw Error("Target already exists");
        const items = db.prepare("select id,sha from media").all();
        if (items.length && action === "restore")
          mkdirSync(dir, { mode: 0o700 });
        for (const { id, sha } of items) {
          if (typeof id !== "string" || !/^([a-f0-9-]{36})$/.test(id))
            throw Error("Invalid media reference");
          const name = join(dir, id);
          const data =
            action === "backup"
              ? {
                  original: readFileSync(name),
                  preview: readFileSync(name + ".webp"),
                }
              : db
                  .prepare(
                    "select original,preview from snapshot_files where id=?",
                  )
                  .get(id);
          if (
            !data ||
            !(data.original instanceof Uint8Array) ||
            !(data.preview instanceof Uint8Array) ||
            createHash("sha256").update(data.original).digest("hex") !== sha
          )
            throw Error("Photo integrity failure");
          if (action === "backup")
            db.prepare("insert into snapshot_files values(?,?,?)").run(
              id,
              data.original,
              data.preview,
            );
          else {
            writeFileSync(name, data.original, { flag: "wx", mode: 0o600 });
            writeFileSync(name + ".webp", data.preview, {
              flag: "wx",
              mode: 0o600,
            });
          }
        }
        if (action === "restore") db.exec("DROP TABLE snapshot_files; VACUUM");
        db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      }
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
  const key = await readFile(
    process.env.BACKUP_KEY_FILE || "/run/secrets/vault-key",
  );
  if (action === "backup") {
    await verifiedBackup(source, target, key);
  } else await transfer(action, source, target, key);
}

export async function verifiedBackup(
  source: string,
  target: string,
  key: Buffer,
) {
  const marker = source + ".verified";
  try {
    const { statfs, writeFile } = await import("node:fs/promises");
    const fs = await statfs(dirname(source));
    const { statSync } = await import("node:fs");
    const db = new DatabaseSync(source, { readOnly: true });
    let bytes = statSync(source).size;
    try {
      if (db.prepare("select name from sqlite_master where name='media'").get())
        for (const row of db.prepare("select id from media").iterate()) {
          const path = join(dirname(source), "media", String(row.id));
          bytes += statSync(path).size + statSync(path + ".webp").size;
        }
    } finally {
      db.close();
    }
    if (fs.bavail * fs.bsize < bytes * 5 + 512 * 1024 ** 2)
      throw Error("Insufficient recovery space");
    await transfer("backup", source, target, key);
    const drill = await mkdtemp(join(dirname(source), ".verify-"));
    try {
      await transfer("restore", target, join(drill, "vault.sqlite"), key);
    } finally {
      await rm(drill, { recursive: true, force: true });
    }
    await writeFile(marker, String(Date.now()), { mode: 0o600 });
  } catch (error) {
    await rm(marker, { force: true });
    throw error;
  }
}
