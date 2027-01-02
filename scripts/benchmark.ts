// Run from the repository root in an isolated container with no persistent volumes.
import { open } from "../packages/db/src/index.ts";
import { server } from "../apps/api/src/server.ts";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "vault-bench-"));
const store = open(join(dir, "test.sqlite"));
const app = await server(store, "https://example.invalid", false);
try {
  const { db } = store;
  const collection = randomUUID(),
    owner = randomUUID();
  const sessions: string[] = [];
  store.atomic(() => {
    for (let i = 0; i < 5; i++) {
      const id = i ? randomUUID() : owner,
        token = randomBytes(32).toString("hex");
      db.prepare(
        "insert into users(id,email,password,role) values(?,?,?,?)",
      ).run(
        id,
        "bench" + i + "@example.invalid",
        "unused",
        i ? "GUEST" : "OWNER",
      );
      if (i === 0)
        db.prepare(
          "insert into collections(id,title,owner,type) values(?,?,?,'JAR')",
        ).run(collection, "Benchmark", owner);
      else
        db.prepare("insert into members values(?,?,?,'VIEWER')").run(
          randomUUID(),
          collection,
          id,
        );
      db.prepare("insert into sessions values(?,?,?)").run(
        createHash("sha256").update(token).digest("hex"),
        id,
        Date.now() + 600000,
      );
      sessions.push(token);
    }
    const insert = db.prepare(
      "insert into memories(id,collection,author,body,eventDate,createdAt,idem) values(?,?,?,?,?,?,?)",
    );
    for (let i = 0; i < 10000; i++)
      insert.run(
        randomUUID(),
        collection,
        owner,
        "Synthetic text ".repeat(20),
        "2024-02-29",
        new Date().toISOString(),
        String(i),
      );
  });
  const measurements: number[] = [];
  await Promise.all(
    sessions.map(async (token) => {
      for (let i = 0; i < 25; i++) {
        const start = performance.now();
        const result = await app.inject({
          url: "/api/v1/collections/" + collection + "/memories",
          headers: { cookie: "mv=" + token },
        });
        if (result.statusCode !== 200 || result.json().items.length !== 30)
          throw Error("Invalid response");
        measurements.push(performance.now() - start);
      }
    }),
  );
  const p95 = measurements.sort((a, b) => a - b)[
    Math.ceil(0.95 * measurements.length) - 1
  ]!;
  console.log({ p95, requests: measurements.length });
  if (p95 >= 500) throw Error("NFR-02 exceeded");
} finally {
  await app.close();
  store.db.close();
  rmSync(dir, { recursive: true, force: true });
}
