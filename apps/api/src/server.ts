import { invitations, sharing } from "./sharing.ts";
import { imports } from "./import.ts";
import { push } from "./push.ts";
import { wrapped } from "./wrapped.ts";
import Fastify from "fastify";
import rate from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import serve from "@fastify/static";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { open } from "@vault/db";
import {
  credentials,
  collection,
  entry,
  jar,
  params,
  receipt,
  memory,
  today,
  type Entry,
} from "@vault/contracts";
import { files } from "./files.ts";
import { reminders } from "./reminders.ts";
import { organize } from "./organize.ts";
function project(row: Record<string, unknown>) {
  return { ...row, meta: JSON.parse(String(row.meta)) };
}
function validateEntry(body: Pick<Entry, "meta" | "body">) {
  if (
    !body.body.trim() &&
    !body.meta?.title?.trim() &&
    !body.meta?.mediaIds?.length
  )
    fail(400);
  if ((body.meta?.lat === undefined) !== (body.meta?.lon === undefined))
    fail(400);
}
type Login = { email: string; password: string };
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const fail = (statusCode: number) => {
  throw Object.assign(Error(), { statusCode });
};
import { verify, derive } from "./auth.ts";
export async function server(
  store: ReturnType<typeof open>,
  origin: string,
  web = true,
) {
  const { db, atomic, allowed } = store;
  const app = Fastify({
    bodyLimit: 128000,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  const secure = origin.startsWith("https:");
  const cookie = (s: string) =>
    "mv=" +
    s +
    "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
    (s ? 43200 : 0) +
    (secure ? "; Secure" : "");
  const fallback = await derive(randomBytes(24).toString("hex"));
  const prefix = "/api/v1";
  app.addHook("onRequest", async (req, res) => {
    res
      .header("X-Content-Type-Options", "nosniff")
      .header("Referrer-Policy", "no-referrer")
      .header(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; media-src 'self' blob:; img-src 'self' data: https://tile.openstreetmap.org",
      );
    if (req.url.startsWith("/api/")) res.header("cache-control", "no-store");
    if (
      req.method !== "GET" &&
      req.method !== "HEAD" &&
      req.headers.origin !== origin
    )
      fail(403);
  });
  app.setErrorHandler((err, req, res) => {
    const status = (err as { statusCode?: number }).statusCode || 500;
    res
      .code(status)
      .type("application/problem+json")
      .send({
        type: "about:blank",
        title: "Request failed",
        code: "HTTP_" + status,
        status,
        requestId: req.id,
      });
  });
  await app.register(swagger, {
    openapi: { info: { title: "Memory Vault", version: "2.5.0" } },
  });
  await app.register(rate, { global: false });
  invitations(app, store);
  app.get(prefix + "/health/live", async () => ({ ok: true }));
  app.get(prefix + "/health/ready", async (_, res) =>
    db.prepare("select 1 from users limit 1").get()
      ? { ok: true }
      : res.code(503).send({ ok: false }),
  );
  app.post<{ Body: Login }>(
    prefix + "/auth/login",
    {
      schema: { body: credentials },
      config: { rateLimit: { max: 8, timeWindow: 60000 } },
    },
    async (req, res) => {
      const user = db
        .prepare("select id,password from users where email=?")
        .get(req.body.email.toLowerCase());
      const ok = await verify(
        req.body.password,
        String(user?.password || fallback),
      );
      if (!ok || !user) {
        db.prepare("insert into audit values('login',?,'denied')").run(
          Date.now(),
        );
        return fail(401);
      }
      const token = randomBytes(32).toString("hex");
      atomic(() => {
        db.prepare("delete from sessions where expires<=?").run(Date.now());
        const previous = req.headers.cookie?.match(
          /(?:^|; *)mv=([a-f0-9]{64})(?:;|$)/,
        )?.[1];
        if (previous)
          db.prepare("delete from sessions where hash=?").run(sha(previous));
        if (
          !db
            .prepare(
              "insert into sessions select ?,id,? from users where id=? and password=?",
            )
            .run(
              sha(token),
              Date.now() + 43200000,
              String(user.id),
              String(user.password),
            ).changes
        )
          fail(401);
        db.prepare("insert into audit values('login',?,'ok')").run(Date.now());
      });
      res.header("set-cookie", cookie(token));
      return { csrf: sha("csrf" + token) };
    },
  );
  app.register(
    async (api) => {
      // Bound bytes in flight even on hosts without cgroup memory limits.
      let activeTransfer = false;
      api.addHook("onRequest", async (req, res) => {
        if (
          req.method !== "POST" ||
          ![
            "/api/v1/import",
            "/api/v1/collections/:id/media",
            "/api/v1/media/:id/poster",
          ].includes(req.routeOptions.url || "")
        )
          return;
        const token = req.headers.cookie?.match(
          /(?:^|; *)mv=([a-f0-9]{64})(?:;|$)/,
        )?.[1];
        if (
          !token ||
          !db
            .prepare("select 1 from sessions where hash=? and expires>?")
            .get(sha(token), Date.now())
        )
          return fail(401);
        if (req.headers["x-csrf-token"] !== sha("csrf" + token))
          return fail(403);
        if (activeTransfer) {
          res.header("retry-after", "3");
          return fail(429);
        }
        activeTransfer = true;
        res.raw.once("close", () => {
          activeTransfer = false;
        });
      });
      api.addHook("preHandler", async (req) => {
        const token =
          req.headers.cookie?.match(/(?:^|; *)mv=([a-f0-9]{64})(?:;|$)/)?.[1] ||
          "";
        const row = db
          .prepare(
            "select user,email,role from sessions join users on users.id=sessions.user where hash=? and expires>?",
          )
          .get(sha(token), Date.now());
        if (!row) return fail(401);
        const csrf = sha("csrf" + token);
        if (
          req.method !== "GET" &&
          req.method !== "HEAD" &&
          req.headers["x-csrf-token"] !== csrf
        )
          fail(403);
        if (row.role === "GUEST") {
          const route = req.routeOptions.url;
          if (
            route === prefix + "/export.zip" ||
            (route === prefix + "/collections" && req.method === "POST")
          )
            fail(403);
          if (
            req.method === "POST" &&
            (route === prefix + "/collections/:id/memories" ||
              route === prefix + "/collections/:id/media")
          ) {
            const id = (req.params as { id: string }).id;
            if (
              db
                .prepare(
                  "select role from members where collection=? and user=?",
                )
                .get(id, row.user!)?.role === "VIEWER"
            )
              fail(403);
          }
        }
        req.actor = {
          id: String(row.user),
          email: String(row.email),
          csrf,
          hash: sha(token),
        };
      });
      sharing(api, store);
      api.post<{ Body: { current: string; password: string } }>(
        "/auth/password",
        {
          schema: {
            body: {
              type: "object",
              required: ["current", "password"],
              properties: {
                current: credentials.properties.password,
                password: credentials.properties.password,
              },
            },
          },
          config: { rateLimit: { max: 5, timeWindow: 60000 } },
        },
        async ({ actor, body }, res) => {
          const previous = String(
            db.prepare("select password from users where id=?").get(actor.id)
              ?.password,
          );
          if (!(await verify(body.current, previous))) return fail(403);
          const next = await derive(body.password);
          atomic(() => {
            if (
              !db
                .prepare(
                  "update users set password=? where id=? and password=?",
                )
                .run(next, actor.id, previous).changes
            )
              fail(409);
            db.prepare("delete from sessions where user=?").run(actor.id);
            db.prepare("insert into audit values('password',?,'ok')").run(
              Date.now(),
            );
          });
          return res.header("set-cookie", cookie("")).code(204).send();
        },
      );
      api.post("/auth/revoke", async ({ actor }) => ({
        revoked: db
          .prepare("delete from sessions where user=? and hash<>?")
          .run(actor.id, actor.hash).changes,
      }));
      api.get("/collections/trash", async ({ actor }) =>
        db
          .prepare(
            "select id,title from collections where owner=? and removed is not null",
          )
          .all(actor.id),
      );
      for (const op of ["archive", "delete", "restore"]) {
        api.post<{ Params: { id: string }; Body: { confirm?: boolean } }>(
          "/collections/:id/" + op,
          { schema: { params } },
          async ({ params, actor, body }) => {
            if (body?.confirm !== true) return fail(400);
            const stmt = op === "archive" ? "archived=1" : "removed=?";
            if (
              !db
                .prepare(
                  "update collections set " +
                    stmt +
                    " where owner=? and id=? and type='JAR' and removed is " +
                    (op === "restore" ? "not null" : "null"),
                )
                .run(
                  ...(op === "archive"
                    ? []
                    : [op === "delete" ? store.clock() : null]),
                  actor.id,
                  params.id,
                ).changes
            )
              return fail(404);
            return { ok: true };
          },
        );
      }
      api.get<{ Params: { id: string } }>(
        "/collections/:id/draft",
        { schema: { params } },
        async ({ actor, params }) =>
          db
            .prepare(
              "select body from drafts join collections c on c.id=drafts.collection where c.owner=? and c.id=? and c.removed is null",
            )
            .get(actor.id, params.id) || { body: "" },
      );
      api.post<{ Params: { id: string }; Body: { body: string } }>(
        "/collections/:id/draft",
        {
          schema: {
            params,
            body: {
              type: "object",
              required: ["body"],
              properties: { body: entry.properties.body },
            },
          },
        },
        async ({ actor, params, body }) => {
          if (
            !db
              .prepare(
                "select id from collections where owner=? and id=? and removed is null and archived=0",
              )
              .get(actor.id, params.id)
          )
            return fail(404);
          db.prepare("insert or replace into drafts values(?,?)").run(
            params.id,
            body.body,
          );
          return { ok: true };
        },
      );
      api.get("/auth/me", async ({ actor }) => ({
        email: actor.email,
        name: db
          .prepare("select display_name from users where id=?")
          .get(actor.id)?.display_name,
        role: db.prepare("select role from users where id=?").get(actor.id)
          ?.role,
        csrf: actor.csrf,
      }));
      api.post("/auth/logout", async ({ actor }, res) => {
        db.prepare("delete from sessions where hash=?").run(actor.hash);
        db.prepare("insert into audit values('logout',?,'ok')").run(Date.now());
        res.header("set-cookie", cookie("")).code(204).send();
      });
      wrapped(api, store);
      files(api, store);
      imports(api, store);
      organize(api, store);
      reminders(api, store);
      push(api, store);
      api.post<{
        Params: { id: string };
        Body: { revealAt: number; confirm: boolean };
      }>(
        "/collections/:id/seal",
        {
          schema: {
            params,
            body: {
              type: "object",
              required: ["confirm", "revealAt"],
              properties: {
                confirm: { const: true },
                revealAt: { type: "integer", maximum: 8640000000000000 },
              },
            },
          },
        },
        async ({ params, actor, body }) =>
          atomic(() => {
            if (body.revealAt <= store.clock()) return fail(422);
            if (
              !db
                .prepare(
                  "update collections set revealAt=?,endsAt=coalesce(endsAt,?) where owner=? and id=? and type='JAR' and archived=0 and removed is null and revealAt is null and (endsAt is null or endsAt<=?)",
                )
                .run(
                  body.revealAt,
                  body.revealAt,
                  actor.id,
                  params.id,
                  body.revealAt,
                ).changes
            )
              return fail(409);
            return { ok: true };
          }),
      );
      api.get("/openapi.json", async () => app.swagger());
      api.post<{
        Body: {
          title: string;
          startsAt?: number;
          revealAt?: number;
          endsAt?: number;
        };
      }>(
        "/collections",
        { schema: { body: jar, response: { 201: collection } } },
        async ({ actor, body }, res) => {
          const id = randomUUID();
          const end = body.endsAt ?? body.revealAt;
          if (
            body.startsAt !== undefined &&
            end !== undefined &&
            body.startsAt >= end
          )
            return fail(422);
          if (
            (end !== undefined && end <= store.clock()) ||
            (body.revealAt !== undefined &&
              (body.revealAt < (end ?? 0) || body.revealAt > 8640000000000000))
          )
            return fail(422);
          db.prepare(
            "insert into collections(id,owner,title,type,startsAt,revealAt,endsAt) values(?,?,?,'JAR',?,?,?)",
          ).run(
            id,
            actor.id,
            body.title.trim(),
            body.startsAt ?? null,
            body.revealAt ?? null,
            end ?? null,
          );
          return res
            .code(201)
            .send({ id, title: body.title.trim(), type: "JAR", total: 0 });
        },
      );
      api.get<{ Querystring: { before?: string } }>(
        "/collections",
        async ({ actor, query }) => {
          const before = query.before;
          if (
            before !== undefined &&
            (typeof before !== "string" || before.length !== 36)
          )
            return fail(400);
          return db
            .prepare(
              "select (select role from access where collection=c.id and user=?) role,id,title,type,archived,revealAt,color,description,(select p.id from media p join memories m on p.memory=m.id join readable r on r.id=m.collection where r.id=c.id and p.id=c.cover and m.deleted is null) as cover,coalesce(revealAt>vault_now(),0) locked,(archived or coalesce(startsAt>vault_now(),0) or coalesce(endsAt<=vault_now(),0)) closed,(select count(*) from memories m where m.collection=c.id and m.deleted is null) total from collections c where removed is null and id in (select collection from access where user=?) and lock_mode='OPEN' and (? is null or c.rowid<(select rowid from collections where id=? and id in (select collection from access where user=?) and lock_mode='OPEN')) order by rowid desc limit 30",
            )
            .all(actor.id, actor.id, before ?? null, before ?? null, actor.id);
        },
      );
      api.post<{ Params: { id: string }; Body: { value: boolean } }>(
        "/memories/:id/favorite",
        {
          schema: {
            params,
            body: {
              type: "object",
              required: ["value"],
              properties: { value: { type: "boolean" } },
            },
          },
        },
        async ({ params, actor, body }) => {
          if (
            !db
              .prepare(
                "select m.id from memories m join readable c on c.id=m.collection join access a on c.id=a.collection where m.deleted is null and a.user=? and m.id=?",
              )
              .get(actor.id, params.id)
          )
            return fail(404);
          db.prepare(
            body.value
              ? "insert or ignore into favorites values(?,?)"
              : "delete from favorites where user=? and memory=?",
          ).run(actor.id, params.id);
          return { favorite: body.value };
        },
      );
      api.get<{ Querystring: { field: string; q: string } }>(
        "/suggest",
        {
          schema: {
            querystring: {
              type: "object",
              required: ["field", "q"],
              properties: {
                field: { enum: ["title", "people", "tags", "place"] },
                q: { type: "string", minLength: 1, maxLength: 80 },
              },
            },
          },
        },
        async ({ actor, query }) =>
          db
            .prepare(
              "select j.value label,count(distinct m.id) n from memories m join readable c on c.id=m.collection join access a on a.collection=c.id join json_each(m.meta,?) j where a.user=? and m.deleted is null and j.type='text' and instr(lower(j.value),lower(?))>0 group by j.value order by n desc,j.value limit 15",
            )
            .all("$." + query.field, actor.id, query.q),
      );
      for (const route of ["/timeline", "/search"]) {
        api.get<{
          Querystring: {
            person?: string;
            tag?: string;
            place?: string;
            mode?: string;
            q?: string;
            before?: string;
            collection?: string;
            from?: string;
            to?: string;
          };
        }>(
          route,
          {
            schema: {
              querystring: {
                type: "object",
                additionalProperties: false,
                properties: {
                  person: { type: "string", maxLength: 100 },
                  tag: { type: "string", maxLength: 100 },
                  place: { type: "string", maxLength: 200 },
                  mode: {
                    type: "string",
                    enum: [
                      "favorites",
                      "anniversary",
                      "random",
                      "map",
                      "photos",
                      "videos",
                      "music",
                    ],
                  },
                  q: { type: "string", maxLength: 120 },
                  collection: { type: "string", format: "uuid" },
                  from: { type: "string", format: "date" },
                  to: { type: "string", format: "date" },
                  before: { type: "string", maxLength: 60 },
                },
              },
            },
          },
          async ({ actor, query }) => {
            const [day, id] = (query.before || "9999-12-31:z").split(":");
            if (!day || !id) return fail(400);
            const words = query.q?.match(/[\p{L}\p{N}]+/gu);
            if (query.q && !words) return { items: [], next: null };
            const args = [
              actor.id,
              day,
              id,
              query.from || "0000",
              query.to || "9999-12-31",
            ];
            let where =
              "c.id in (select collection from access where user=?) and c.lock_mode='OPEN' and m.deleted is null and (m.eventDate,m.id)<(?,?) and m.eventDate between ? and ?";
            if (query.collection) {
              where += " and m.collection=?";
              args.push(query.collection);
            }
            if (query.mode === "favorites") {
              where +=
                " and exists(select 1 from favorites where user=? and memory=m.id)";
              args.push(actor.id);
            }
            if (query.mode === "anniversary") {
              const ref = new Intl.DateTimeFormat("sv-SE", {
                timeZone: "Europe/Budapest",
              }).format(store.clock());
              where += " and substr(m.eventDate,6)=? and m.eventDate<?";
              args.push(ref.slice(5), ref);
            }
            if (query.mode === "map")
              where +=
                " and json_extract(m.meta,'$.lat') is not null and json_extract(m.meta,'$.lon') is not null";
            if (query.mode === "photos")
              where +=
                " and exists(select 1 from media p where p.memory=m.id and p.mime like 'image/%')";
            if (query.mode === "videos")
              where +=
                " and exists(select 1 from media p where p.memory=m.id and p.mime like 'video/%')";
            if (query.mode === "music")
              where +=
                " and (length(json_extract(m.meta,'$.song'))>0 or json_array_length(m.meta,'$.music')>0)";
            for (const [key, value] of [
              ["people", query.person],
              ["tags", query.tag],
            ] as const)
              if (value) {
                where +=
                  " and exists(select 1 from json_each(m.meta,?) j where j.value=? collate nocase)";
                args.push("$." + key, value);
              }
            if (query.place) {
              where +=
                " and instr(lower(json_extract(m.meta,'$.place')),lower(?))>0";
              args.push(query.place);
            }
            if (words) {
              where +=
                " and m.rowid in (select rowid from memories_fts where memories_fts match ?)";
              args.push(words.map((w) => '"' + w + '"*').join(" AND "));
            }
            const rows = db
              .prepare(
                "select exists(select 1 from favorites where memory=m.id and user=?) favorite,m.author=? mine,coalesce((select nullif(display_name,'') from users where id=m.author),case when m.author=c.owner then 'Tulajdonos' else 'Vendég '||substr(m.author,1,6) end) authorLabel,m.id,m.collection,m.meta,m.body,m.eventDate,m.createdAt,m.version,c.title as source from memories m join readable c on c.id=m.collection where " +
                  where +
                  (query.mode === "random"
                    ? " order by random() limit 1"
                    : " order by m.eventDate desc,m.id desc limit 31"),
              )
              .all(actor.id, actor.id, ...args);
            const total = db
              .prepare(
                "select count(*) n from memories m join readable c on c.id=m.collection where " +
                  where,
              )
              .get(actor.id, "9999-12-31", "z", ...args.slice(3))?.n;
            const last = rows[29];
            return {
              total: query.mode === "random" ? rows.length : total,
              items: rows.slice(0, 30).map(project),
              next:
                rows.length > 30 && last
                  ? last.eventDate + ":" + last.id
                  : null,
            };
          },
        );
      }
      api.get<{ Params: { id: string } }>(
        "/collections/:id/weeks",
        { schema: { params } },
        async ({ params, actor }) => {
          if (
            !db
              .prepare(
                "select id from collections where removed is null and id=? and id in (select collection from access where user=?)",
              )
              .get(params.id, actor.id)
          )
            return fail(404);
          if (!allowed(actor.id, params.id)) return [];
          return db
            .prepare(
              "select distinct strftime('%G-W%V',eventDate) week from memories where collection=? and deleted is null order by week desc",
            )
            .all(params.id);
        },
      );
      api.get<{ Params: { id: string } }>(
        "/collections/:id/reveal",
        { schema: { params } },
        async ({ params, actor }) => {
          if (!allowed(actor.id, params.id)) return fail(404);
          const next = db
            .prepare(
              "select m.id,m.collection,m.body,m.eventDate,m.createdAt,m.version,m.meta from memories m where m.collection=? and m.deleted is null and not exists(select 1 from revealed r where r.user=? and r.memory=m.id) order by m.eventDate,m.id limit 1",
            )
            .get(params.id, actor.id);
          return { next: next ? project(next) : null };
        },
      );
      api.post<{ Params: { id: string; memoryId: string } }>(
        "/collections/:id/reveal/:memoryId",
        async ({ params, actor }) => {
          if (
            !allowed(actor.id, params.id) ||
            !db
              .prepare(
                "select id from memories where collection=? and id=? and deleted is null",
              )
              .get(params.id, params.memoryId)
          )
            return fail(404);
          db.prepare("insert or ignore into revealed values(?,?)").run(
            actor.id,
            params.memoryId,
          );
          return { ok: true };
        },
      );
      type Path = { Params: { id: string } };
      api.get<Path>(
        "/collections/:id",
        { schema: { params } },
        async ({ actor, params }) => {
          const c = allowed(actor.id, params.id);
          return c ? { id: c.id, title: c.title, type: c.type } : fail(404);
        },
      );
      api.get<Path & { Querystring: { before?: string } }>(
        "/collections/:id/memories",
        { schema: { params } },
        async ({ actor, params, query }) => {
          if (!allowed(actor.id, params.id)) {
            if (
              !db
                .prepare(
                  "select id from collections where removed is null and id=? and id in (select collection from access where user=?)",
                )
                .get(params.id, actor.id)
            )
              return fail(404);
            return { items: [], next: null };
          }
          const cursor = query.before || "9999-12-31:z";
          if (typeof cursor !== "string" || cursor.length > 60)
            return fail(400);
          const [date, id] = cursor.split(":");
          if (!date || !id) return fail(400);
          const rows = db
            .prepare(
              "select exists(select 1 from favorites where memory=memories.id and user=?) favorite,author=? mine,coalesce((select nullif(display_name,'') from users where id=memories.author),case when author=(select owner from collections where id=memories.collection) then 'Tulajdonos' else 'Vendég '||substr(author,1,6) end) authorLabel,id,collection,meta,body,eventDate,createdAt,version from memories where deleted is null and collection=? and (eventDate,id)<(?,?) order by eventDate desc,id desc limit 31",
            )
            .all(actor.id, actor.id, params.id, date, id);
          const last = rows[29];
          return {
            items: rows.slice(0, 30).map(project),
            next:
              rows.length > 30 && last ? last.eventDate + ":" + last.id : null,
          };
        },
      );
      api.get<Path>(
        "/memories/:id",
        { schema: { params, response: { 200: memory } } },
        async ({ actor, params }) => {
          const row = db
            .prepare(
              "select m.id,m.collection,m.meta,m.body,m.eventDate,m.createdAt,m.version from memories m join readable c on m.collection=c.id where c.id in (select collection from access where user=?) and c.lock_mode='OPEN' and m.deleted is null and m.id=?",
            )
            .get(actor.id, params.id);
          return row ? project(row) : fail(404);
        },
      );
      api.get("/trash", async ({ actor }) =>
        db
          .prepare(
            "select m.id,m.collection,m.meta,m.body,m.eventDate,m.createdAt,m.version from memories m join readable c on m.collection=c.id where c.owner=? and c.lock_mode='OPEN' and m.deleted is not null order by m.deleted desc",
          )
          .all(actor.id)
          .map(project),
      );
      for (const method of ["PATCH", "DELETE", "POST"] as const) {
        const edit = method === "PATCH",
          restore = method === "POST";
        api.route<
          Path & {
            Body: { version: number } & Pick<
              Entry,
              "body" | "eventDate" | "meta"
            >;
          }
        >({
          method,
          url: "/memories/:id" + (restore ? "/restore" : ""),
          schema: {
            params,
            body: {
              type: "object",
              additionalProperties: false,
              required: edit ? ["version", "body", "eventDate"] : ["version"],
              properties: {
                version: { type: "integer", minimum: 1 },
                ...(edit
                  ? {
                      body: entry.properties.body,
                      meta: entry.properties.meta,
                      eventDate: entry.properties.eventDate,
                    }
                  : {}),
              },
            },
          },
          handler: async ({ params, actor, body }) =>
            atomic(() => {
              const row = db
                .prepare(
                  "select collection,version,deleted,meta from memories where id=? and (author=? or (? and collection in(select id from collections where owner=?))) and collection in (select collection from access where user=? and role!='VIEWER')",
                )
                .get(params.id, actor.id, edit ? 0 : 1, actor.id, actor.id);
              if (
                !row ||
                !allowed(actor.id, String(row.collection)) ||
                db
                  .prepare("select archived from collections where id=?")
                  .get(String(row.collection))?.archived
              )
                return fail(404);
              if (
                row.version !== body.version ||
                restore !== (row.deleted !== null)
              )
                return fail(409);
              if (edit) {
                if (
                  body.meta &&
                  JSON.stringify(body.meta.mediaIds || []) !==
                    JSON.stringify(JSON.parse(String(row.meta)).mediaIds || [])
                )
                  return fail(409);
                validateEntry(body);
                if (body.eventDate > today()) return fail(422);
                db.prepare(
                  "update memories set body=?,meta=coalesce(?,meta),eventDate=?,version=version+1 where id=?",
                ).run(
                  body.body,
                  body.meta ? JSON.stringify(body.meta) : null,
                  body.eventDate,
                  params.id,
                );
              } else {
                db.prepare(
                  "update memories set deleted=?,version=version+1 where id=?",
                ).run(restore ? null : store.clock(), params.id);
                db.prepare("insert into audit values(?,?,'ok')").run(
                  restore ? "restore" : "delete",
                  Date.now(),
                );
              }
              return { version: body.version + 1 };
            }),
        });
      }
      api.post<Path & { Body: Entry }>(
        "/collections/:id/memories",
        { schema: { params, body: entry, response: { 201: receipt } } },
        async ({ actor, params, headers, body }, res) => {
          const key = headers["idempotency-key"];
          if (typeof key !== "string" || !key || key.length > 128)
            return fail(400);
          const result = atomic(() => {
            const destination = db
              .prepare(
                "select endsAt from collections where removed is null and archived=0 and (startsAt is null or startsAt<=vault_now()) and id=? and id in (select collection from access where user=? and role!='VIEWER') and lock_mode='OPEN'",
              )
              .get(params.id, actor.id);
            if (!destination) return fail(404);
            validateEntry(body);
            if (body.eventDate > today()) return fail(422);
            const prior = db
              .prepare("select * from memories where author=? and idem=?")
              .get(actor.id, key);
            if (
              prior &&
              (prior.collection !== params.id ||
                prior.body !== body.body ||
                prior.meta !== JSON.stringify(body.meta || {}) ||
                prior.id !== body.id ||
                prior.eventDate !== body.eventDate)
            )
              return fail(409);
            const createdAt = prior?.createdAt || new Date().toISOString();
            if (!prior) {
              if (
                destination.endsAt !== null &&
                Number(destination.endsAt) <= store.clock()
              )
                return fail(409);
              if (db.prepare("select id from memories where id=?").get(body.id))
                return fail(409);
              db.prepare(
                "insert into memories(id,collection,author,body,eventDate,createdAt,idem,meta) values(?,?,?,?,?,?,?,?)",
              ).run(
                body.id,
                params.id,
                actor.id,
                body.body,
                body.eventDate,
                createdAt,
                key,
                JSON.stringify(body.meta || {}),
              );
              for (const id of body.meta?.mediaIds || []) {
                if (
                  !db
                    .prepare(
                      "update media set memory=? where id=? and collection=? and uploader=? and memory is null",
                    )
                    .run(body.id, id, params.id, actor.id).changes
                )
                  return fail(409);
              }
            }
            db.prepare("delete from drafts where collection=? and body=?").run(
              params.id,
              body.body,
            );
            return { id: body.id, createdAt, status: "saved", version: 1 };
          });
          return res.code(201).send(result);
        },
      );
    },
    { prefix },
  );
  if (web)
    await app.register(serve, {
      root: fileURLToPath(new URL("../../web/dist/", import.meta.url)),
    });
  return app;
}
declare module "fastify" {
  interface FastifyRequest {
    actor: { id: string; email: string; csrf: string; hash: string };
  }
}
