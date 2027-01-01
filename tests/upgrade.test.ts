import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open } from "../packages/db/src/index.ts";
test("Upgrade a populated preview database and reopen without data loss", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upgrade-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "a.db"),
    old = new DatabaseSync(path);
  old.exec(readFileSync("packages/db/migrations/001.sql", "utf8"));
  old.exec(
    "insert into users(id,email,password) values('1','fiction@example.invalid','test');insert into collections(id,owner,title,type) values('2','1','Test','JAR');insert into memories values('3','2','1','Tükör','2021-01-01','2021-01-01','4')",
  );
  old.close();
  for (let i = 0; i < 2; i++) {
    const { db } = open(path);
    try {
      assert.equal(
        db
          .prepare(
            "select body from memories_fts where memories_fts match 'tukor'",
          )
          .get()?.body,
        "Tükör",
      );
      assert.equal(
        db
          .prepare("select strftime('%G-W%V',eventDate) week from memories")
          .get()?.week,
        "2020-W53",
      );
      assert.equal(
        db.prepare("pragma integrity_check").get()?.integrity_check,
        "ok",
      );
      assert.equal(db.prepare("pragma foreign_key_check").get(), undefined);
    } finally {
      db.close();
    }
  }
});
