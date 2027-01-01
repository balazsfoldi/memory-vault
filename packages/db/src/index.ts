import { statfsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { QueryBuilder } from "drizzle-orm/sqlite-core";
import { and, eq } from "drizzle-orm";

const collections = sqliteTable("readable", {
  id: text().primaryKey(),
  owner: text().notNull(),
  type: text().notNull(),
  title: text().notNull(),
  mode: text("lock_mode").notNull(),
});
export function open(
  file = process.env.DATABASE_PATH || "data/vault.sqlite",
  clock = Date.now,
) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.function("vault_now", clock);
  db.exec(
    "PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;",
  );
  function atomic<T>(fn: () => T) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      db.exec("COMMIT");
      return result;
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  atomic(() => {
    const version = db.prepare("pragma user_version").get()?.user_version;
    if (version === 0)
      db.exec(
        readFileSync(new URL("../migrations/001.sql", import.meta.url), "utf8"),
      );
    if (version === 0 || version === 1)
      db.exec(
        readFileSync(new URL("../migrations/002.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 3)
      db.exec(
        readFileSync(new URL("../migrations/003.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 4)
      db.exec(
        readFileSync(new URL("../migrations/004.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 5)
      db.exec(
        readFileSync(new URL("../migrations/005.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 6)
      db.exec(
        readFileSync(new URL("../migrations/006.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 7)
      db.exec(
        readFileSync(new URL("../migrations/007.sql", import.meta.url), "utf8"),
      );
    if (Number(version) < 8)
      db.exec(
        readFileSync(new URL("../migrations/008.sql", import.meta.url), "utf8"),
      );
    else if (version !== 8) throw Error("Unsupported DB version");
  });
  const orm = new QueryBuilder();
  const allowed = (user: string, id: string) => {
    const q = orm
      .select()
      .from(collections)
      .where(
        and(
          eq(collections.owner, user),
          eq(collections.id, id),
          eq(collections.mode, "OPEN"),
        ),
      )
      .toSQL();
    return db.prepare(q.sql).get(...q.params.map(String));
  };
  const storage = () => {
    const { bavail, bsize, blocks } = statfsSync(dirname(file));
    return { free: bavail * bsize, low: blocks > 0 && bavail / blocks <= 0.2 };
  };
  return {
    db,
    atomic,
    allowed,
    clock,
    storage,
    media: dirname(file) + "/media",
  };
}
