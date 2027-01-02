import { events } from "../apps/api/src/reminders.ts";
import { transfer } from "../scripts/backup.ts";
import { purge } from "../apps/api/src/files.ts";
import { readFileSync } from "node:fs";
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
  await t.test(
    "T03 viewer and editor access, single-use invitations and revocation",
    async () => {
      const path = "/collections/" + jar.json().id + "/members";
      const address = "guest@example.invalid";
      const accept = (token: string) =>
        app.inject({
          method: "POST",
          url: prefix + "/invitations/accept",
          headers: { origin },
          payload: { email: address, password, token },
        });
      const expired = (await post(path, { role: "VIEWER" })).json().token;
      now += 172800001;
      assert.equal((await accept(expired)).statusCode, 404);
      now -= 172800001;
      for (const role of ["VIEWER", "EDITOR"]) {
        const invite = await post(path, { role });
        assert.equal(invite.statusCode, 200);
        const token = invite.json().token;
        assert.deepEqual(
          (await Promise.all([accept(token), accept(token)]))
            .map((r) => r.statusCode)
            .sort(),
          [200, 404],
          "T07 concurrent acceptance",
        );
        const auth = await app.inject({
          method: "POST",
          url: prefix + "/auth/login",
          headers: { origin },
          payload: { email: address, password },
        });
        assert.equal(auth.statusCode, 200, role + " guest login");
        const guest = {
          ...headers,
          cookie: String(auth.headers["set-cookie"]).split(";")[0]!,
          "x-csrf-token": auth.json().csrf,
        };
        const read = (route: string) =>
          app.inject({ url: prefix + route, headers: guest });
        assert.equal((await read("/collections")).json().length, 1);
        assert.equal((await read("/export.zip")).statusCode, 403);
        assert.equal((await read("/storage")).statusCode, 403);
        assert.equal((await read(url)).json().items.length, 1);
        const id = randomUUID();
        const write = await app.inject({
          method: "POST",
          url: prefix + url,
          headers: guest,
          payload: { ...draft, id },
        });
        assert.equal(write.statusCode, role === "EDITOR" ? 201 : 403);
        assert.equal(
          !!store.db.prepare("select id from memories where id=?").get(id),
          role === "EDITOR",
        );
        const member = (await get(path))
          .json()
          .find((m: { label: string }) => m.label === address);
        const base = path + "/" + member.id;
        const rule = "/reminders/" + jar.json().id;
        assert.equal(
          (
            await app.inject({
              method: "POST",
              url: prefix + rule,
              headers: guest,
              payload: {
                frequency: "daily",
                day: 1,
                time: "08:00",
                zone: "Europe/Budapest",
              },
            })
          ).statusCode,
          200,
        );
        assert.equal((await read("/reminders")).json().length, 1);
        assert.equal((await get("/reminders")).json().length, 0);
        assert.equal(
          (await post(base + "/role", { role: "VIEWER" })).statusCode,
          200,
        );
        assert.equal((await read("/collections")).json()[0].role, "VIEWER");
        if (role === "EDITOR") {
          const reset = (await post(base + "/reset", {})).json().token;
          const use = () =>
            app.inject({
              method: "POST",
              url: prefix + "/auth/reset",
              headers: { origin },
              payload: { email: address, password: randomUUID(), token: reset },
            });
          assert.equal((await use()).statusCode, 200);
          assert.equal((await use()).statusCode, 404);
          assert.equal((await read("/auth/me")).statusCode, 401);
        }
        assert.equal(
          (
            await app.inject({
              method: "DELETE",
              url: prefix + path + "/" + member.id,
              headers,
            })
          ).statusCode,
          200,
        );
        const denied = role === "EDITOR" ? 401 : 404;
        assert.equal((await read(url)).statusCode, denied);
        assert.equal((await read("/memories/" + draft.id)).statusCode, denied);
        store.db.prepare("delete from memories where id=?").run(id);
      }
    },
  );
  assert.equal(
    (await post("/memories/" + draft.id + "/favorite", { value: true }))
      .statusCode,
    200,
  );
  assert.equal((await get("/timeline?mode=favorites")).json().items.length, 1);
  assert.equal(
    (await get("/timeline?tag=" + encodeURIComponent("ég"))).json().items
      .length,
    1,
  );
  assert.equal((await get("/timeline?mode=random")).json().items.length, 1);
  const opts = {
    frequency: "daily",
    day: 1,
    time: "00:00",
    zone: "Europe/Budapest",
    anniversary: 1,
    skipFilled: 1,
    collection: jar.json().id,
    user: store.db.prepare("select id from users where role='OWNER'").get()!.id,
  };
  assert.deepEqual(events(store.db, opts, Date.parse("2020-02-29T12:00Z")), []);
  assert.deepEqual(events(store.db, opts, Date.parse("2024-02-29T12:00Z")), [
    "anniversary:2024-2-29",
    "2024-2-29",
  ]);
  assert.deepEqual(events(store.db, opts, Date.parse("2025-02-28T12:00Z")), [
    "2025-2-28",
  ]);
  const stats = "/wrapped/2020?collection=" + jar.json().id;
  const year = (await get(stats)).json();
  assert.equal(year.count, 1);
  assert.equal(year.months[1], 1);
  assert.equal(year.favorites, 1);
  assert.equal(year.weeks, 1);
  assert.deepEqual((await get(stats)).json(), year);
  assert.equal(
    (await get("/suggest?field=tags&q=" + encodeURIComponent("ég"))).json()[0]
      .n,
    1,
  );
  assert.equal((await get("/search?q=arviz")).json().total, 1);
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
  const secret = {
    ...draft,
    meta: { tags: ["titkos"] },
    id: randomUUID(),
    body: "titkos",
  };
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
  assert.deepEqual((await get("/suggest?field=tags&q=titkos")).json(), []);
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
  const photo = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64",
  );
  const jarPath = "/collections/" + jar.json().id;
  const upload = (payload: Buffer) =>
    app.inject({
      method: "POST",
      url: prefix + jarPath + "/media",
      headers: { ...headers, "content-type": "image/png" },
      payload,
    });
  assert.equal((await upload(Buffer.from("invalid"))).statusCode, 415);
  const storage = store.storage;
  store.storage = () => ({ low: true, free: 0 });
  assert.equal((await get("/storage")).json().low, true);
  assert.equal((await upload(photo)).statusCode, 507);
  assert.equal(store.db.prepare("select count(*) n from media").get()?.n, 0);
  store.storage = storage;
  const staged = await upload(photo);
  assert.equal(staged.statusCode, 201);
  const pid = staged.json().id;
  const bytes = "/media/" + pid + "/content";
  assert.equal((await get(bytes)).statusCode, 404);
  const photoId = randomUUID();
  const result = await app.inject({
    method: "POST",
    url: prefix + url,
    headers: { ...headers, "idempotency-key": photoId },
    payload: {
      id: photoId,
      body: "",
      eventDate: draft.eventDate,
      meta: { mediaIds: [pid] },
    },
  });
  assert.equal(result.statusCode, 201);
  assert.deepEqual((await get(bytes)).rawPayload, photo);
  assert.equal((await post("/media/" + pid + "/cover", {})).statusCode, 200);
  const selected = async () =>
    (await get("/collections"))
      .json()
      .find((j: { id: string }) => j.id === jar.json().id);
  assert.equal((await selected()).cover, pid);
  assert.equal((await get("/timeline?mode=photos")).json().total, 1);
  assert.equal((await get("/timeline?mode=videos")).json().total, 0);
  const target = (await post("/collections", { title: "Másolat" })).json().id;
  const copy = () =>
    post("/memories/" + photoId + "/copy", {
      destination: target,
      id: randomUUID(),
    });
  assert.deepEqual(
    (await get("/collections/" + target + "/catalog")).json().tags,
    [],
  );
  const copied = await copy();
  assert.equal(copied.statusCode, 201);
  const newPhoto = (await get("/memories/" + copied.json().id)).json().meta
    .mediaIds[0];
  assert.notEqual(newPhoto, pid);
  assert(
    (await get("/export.zip")).rawPayload.includes(
      Buffer.from("media/" + pid + ".png"),
    ),
  );
  assert.equal(
    (await post(jarPath + "/seal", { confirm: true, revealAt: now + 1000 }))
      .statusCode,
    200,
  );
  assert.equal((await selected()).cover, null);
  assert.deepEqual(events(store.db, opts, Date.parse("2024-02-29T12:00Z")), [
    "2024-2-29",
  ]);
  assert.deepEqual(
    (await get("/suggest?field=tags&q=" + encodeURIComponent("ég"))).json(),
    [],
  );
  assert.deepEqual((await get(jarPath + "/weeks")).json(), []);
  assert.equal((await get(stats)).json().count, 0);
  assert.equal((await get("/timeline?mode=favorites")).json().items.length, 0);
  assert.equal((await copy()).statusCode, 404);
  assert.equal((await get(jarPath + "/catalog")).statusCode, 404);
  assert.equal((await get(bytes)).statusCode, 404);
  assert.equal((await get("/media/" + pid + "/thumbnail")).statusCode, 404);
  assert(
    !(await get("/export.zip")).rawPayload.includes(
      Buffer.from("media/" + pid + ".png"),
    ),
  );
  const key = Buffer.alloc(32, 5),
    archive = join(tmp, "vault.enc");
  await transfer("backup", path, archive, key);
  await transfer("restore", archive, join(tmp, "recovery", "db.sqlite"), key);
  assert.deepEqual(readFileSync(join(tmp, "recovery", "media", pid)), photo);
  now += 1100;
  assert.equal(
    (
      await app.inject({
        method: "DELETE",
        url: prefix + "/memories/" + photoId,
        headers,
        payload: { version: 1 },
      })
    ).statusCode,
    200,
  );
  now += 30 * 86400000;
  purge(store);
  assert.deepEqual(
    (await get("/media/" + newPhoto + "/content")).rawPayload,
    photo,
  );
  assert.equal(
    store.db.prepare("select id from media where id=?").get(pid),
    undefined,
  );
  assert.equal(
    (await post(jarPath + "/archive", { confirm: true })).statusCode,
    200,
  );
  assert.equal(
    (await post(jarPath + "/delete", { confirm: true })).statusCode,
    200,
  );
  assert.equal((await get(url)).statusCode, 404);
  assert.equal(
    (await post(jarPath + "/restore", { confirm: true })).statusCode,
    200,
  );
  await t.test("ZIP preview, integrity and private copy", async () => {
    const archive = (await get("/export.zip")).rawPayload;
    const submit = (payload: Buffer, suffix = "") =>
      app.inject({
        method: "POST",
        url: prefix + "/import" + suffix,
        headers: { ...headers, "content-type": "application/zip" },
        payload,
      });
    assert.equal((await submit(Buffer.from("invalid"))).statusCode, 422);
    const traversal = Buffer.from(archive);
    const original = Buffer.from("collections.json");
    const replacement = Buffer.from("../lections.json");
    assert.equal(original.length, replacement.length);
    for (
      let pos = traversal.indexOf(original);
      pos >= 0;
      pos = traversal.indexOf(original, pos + 1)
    )
      replacement.copy(traversal, pos);
    const before = store.db
      .prepare("select count(*) n from collections")
      .get()?.n;
    assert.equal((await submit(traversal)).statusCode, 422, "T16 traversal");
    assert.equal(
      store.db.prepare("select count(*) n from collections").get()?.n,
      before,
    );
    const dry = await submit(archive);
    assert.equal(dry.statusCode, 200);
    assert(dry.json().media >= 1);
    assert.equal((await submit(archive, "?commit=no")).statusCode, 422);
    const restored = await submit(archive, "?commit=" + dry.json().digest);
    assert.equal(restored.statusCode, 200);
    assert.equal(
      (
        await get("/collections/" + restored.json().collection + "/memories")
      ).json().items.length,
      dry.json().count,
    );
  });
  assert.equal((await get("/push/key")).json().key.length, 87);
  const rotated = await post("/auth/login", { email, password });
  assert.equal(rotated.statusCode, 200);
  assert.equal((await get(url)).statusCode, 401);
  headers.cookie = String(rotated.headers["set-cookie"]).split(";")[0]!;
  assert.equal((await get(url)).statusCode, 200);
  await owner(store, email, randomUUID(), true);
  assert.equal((await get(url)).statusCode, 401);
});
