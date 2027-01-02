import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifiedBackup, transfer } from "../scripts/backup.ts";
import { open } from "../packages/db/src/index.ts";
test("T17 encrypted snapshot, failed authentication and isolated restore", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "vault-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const src = join(dir, "a.db"),
    copy = join(dir, "b.db"),
    enc = join(dir, "backup.enc"),
    key = randomBytes(32);
  const { db } = open(src);
  db.exec(
    "insert into users(id,email,password) values('1','fiction@example.invalid','test'); insert into sessions values('abc','1',123)",
  );
  await verifiedBackup(src, enc, key);
  assert(existsSync(src + ".verified"));
  await assert.rejects(verifiedBackup(src, enc, key));
  assert(!existsSync(src + ".verified"));
  db.close();
  await assert.rejects(transfer("restore", enc, copy, randomBytes(32)));
  assert(!existsSync(copy));
  await transfer("restore", enc, copy, key);
  await assert.rejects(transfer("restore", enc, copy, key));
  const restored = open(copy).db;
  assert.equal(restored.prepare("select id from users").get()?.id, "1");
  assert.equal(restored.prepare("select * from sessions").get(), undefined);
  restored.close();
});
