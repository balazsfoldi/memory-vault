import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { open } from "../packages/db/src/index.ts";
import { owner } from "../apps/api/src/auth.ts";
import { server } from "../apps/api/src/server.ts";
test("Owner, permissions, replay T09, reload and recovery", async (t) => {
  const tmp = mkdtempSync(join(tmpdir(), "vault-test-"));
  const path = join(tmp, "test.sqlite");
  let now = Date.now();
  const store = open(path, () => now);
  assert.equal(
    store.db.prepare("pragma journal_mode").get()?.journal_mode,
    "wal",
  );
  assert.equal(store.db.prepare("pragma foreign_keys").get()?.foreign_keys, 1);
  const origin = "https://test.invalid";
  const app = await server(store, origin, false);
  t.after(async () => {
    await app.close();
    store.db.close();
    rmSync(tmp, { recursive: true, force: true });
  });
  const email = "owner@example.invalid",
    password = randomUUID();
  const outcomes = await Promise.allSettled([
    owner(store, email, password),
    owner(store, email, password),
  ]);
  assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
  const prefix = "/api/v1";
  const login = await app.inject({
    method: "POST",
    url: prefix + "/auth/login",
    headers: { origin },
    payload: { email, password },
  });
  assert.equal(login.statusCode, 200);
  const cookie = String(login.headers["set-cookie"]).split(";")[0]!;
  assert.match(String(login.headers["set-cookie"]), /Secure/);
  const headers = {
    cookie,
    origin,
    "x-csrf-token": login.json().csrf,
    "idempotency-key": randomUUID(),
  };
  const get = (url: string) => app.inject({ url: prefix + url, headers });
  const post = (url: string, payload: object) =>
    app.inject({ method: "POST", url: prefix + url, headers, payload });
  assert.equal((await get("/collections")).json().length, 1);
  assert.equal((await get("/openapi.json")).statusCode, 200);
  assert.equal(
    (
      await app.inject({
        method: "POST",
        url: prefix + "/collections",
        headers: { cookie, origin },
        payload: { title: "a" },
      })
    ).statusCode,
    403,
  );
  const jar = await post("/collections", { title: "Üveg" });
  assert.equal(jar.statusCode, 201);
  const url = "/collections/" + jar.json().id + "/memories";
  const draft = {
    id: randomUUID(),
    body: "Árvíztűrő",
    meta: { title: "Tükör", tags: ["ég"] },
    eventDate: "2020-02-29",
  };
  assert.equal(
    (await post("/collections/" + randomUUID() + "/memories", draft))
      .statusCode,
    404,
  );
  assert.equal(
    (await post(url, { ...draft, meta: {}, body: " " })).statusCode,
    400,
  );
  assert.equal(
    (await post(url, { ...draft, eventDate: "2999-01-01" })).statusCode,
    422,
  );
  const saved = await post(url, draft);
  assert.equal(saved.statusCode, 201);
  assert.deepEqual(saved.json(), (await post(url, draft)).json());
  assert.equal((await post(url, { ...draft, body: "más" })).statusCode, 409);
  assert.equal((await get(url)).json().items.length, 1);
  const detail = await get("/memories/" + draft.id);
  assert.equal(detail.json().body, draft.body);
  assert.equal(detail.headers["cache-control"], "no-store");
  assert.equal((await get("/search?q=arviz")).json().items.length, 1);
  assert.equal((await get("/timeline?from=2021-01-01")).json().items.length, 0);
  assert.equal(
    (await get("/search?q=tukor")).json().items[0].meta.tags[0],
    "ég",
  );
  assert.equal(
    (await post(url, { ...draft, meta: { url: "http://example.invalid" } }))
      .statusCode,
    400,
  );
  const again = open(path);
  assert.equal(
    again.db.prepare("select id from collections where type='ARCHIVE'").all()
      .length,
    1,
  );
  assert.equal(
    again.db
      .prepare(
        "select * from memories_fts where memories_fts match 'arvizturo'",
      )
      .all().length,
    1,
  );
  again.db.close();
  const endpoint = prefix + "/memories/" + draft.id;
  const edit = () =>
    app.inject({
      method: "PATCH",
      url: endpoint,
      headers,
      payload: { version: 1, body: "edited", eventDate: draft.eventDate },
    });
  assert.deepEqual(
    (await Promise.all([edit(), edit()])).map((r) => r.statusCode).sort(),
    [200, 409],
  );
  assert.equal(
    (
      await app.inject({
        method: "DELETE",
        url: endpoint,
        headers,
        payload: { version: 2 },
      })
    ).statusCode,
    200,
  );
  assert.equal((await get(url)).json().items.length, 0);
  assert.equal((await get("/search?q=edited")).json().items.length, 0);
  assert.equal((await get("/trash")).json().length, 1);
  assert.equal(
    store.db
      .prepare(
        "select rowid from memories_fts where memories_fts match 'edited'",
      )
      .all().length,
    0,
  );
  assert.equal(
    (await post("/memories/" + draft.id + "/restore", { version: 3 }))
      .statusCode,
    200,
  );
  assert.equal((await get(url)).json().items[0].body, "edited");
  const boundary = now + 1000;
  const locked = (
    await post("/collections", { title: "Zárt", revealAt: boundary })
  ).json();
  const dest = "/collections/" + locked.id + "/memories";
  const secret = { ...draft, id: randomUUID(), body: "titkos" };
  const write = () =>
    app.inject({
      method: "POST",
      url: prefix + dest,
      headers: { ...headers, "idempotency-key": randomUUID() },
      payload: { ...secret, id: randomUUID() },
    });
  const receipt = await write();
  assert.equal(receipt.statusCode, 201);
  assert(!receipt.body.includes("titkos"));
  now = boundary - 1;
  assert.equal((await get("/memories/" + receipt.json().id)).statusCode, 404);
  for (const route of [dest, "/timeline", "/search?q=titkos", "/trash"])
    assert(!(await get(route)).body.includes("titkos"));
  const reveal = "/collections/" + locked.id + "/reveal";
  assert.equal((await get(reveal)).statusCode, 404);
  now = boundary;
  assert.equal((await get(reveal)).json().next.id, receipt.json().id);
  assert.equal(
    (await post(reveal + "/" + receipt.json().id, {})).statusCode,
    200,
  );
  assert.equal((await get(reveal)).json().next, null);
  assert.equal(
    (await get("/memories/" + receipt.json().id)).json().body,
    "titkos",
  );
  assert.equal((await write()).statusCode, 409);
  const rotated = await post("/auth/login", { email, password });
  assert.equal(rotated.statusCode, 200);
  assert.equal((await get(url)).statusCode, 401);
  headers.cookie = String(rotated.headers["set-cookie"]).split(";")[0]!;
  assert.equal((await get(url)).statusCode, 200);
  await owner(store, email, randomUUID(), true);
  assert.equal((await get(url)).statusCode, 401);
});
