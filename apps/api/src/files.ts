import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
import sharp from "sharp";
import yazl from "yazl";
import { randomUUID, createHash } from "node:crypto";
import { createReadStream, mkdirSync, unlinkSync, existsSync } from "node:fs";
import { writeFile, rm } from "node:fs/promises";
import { join } from "node:path";

const day = 86400000;
type Store = ReturnType<typeof open>;
const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
export function purge({ db, clock, atomic, media }: Store) {
  atomic(() => {
    for (const row of db
      .prepare("select id from collections where removed<=?")
      .all(clock() - 30 * day)) {
      for (const table of ["reminders", "media", "memories"])
        db.prepare("delete from " + table + " where collection=?").run(row.id!);
      db.prepare("delete from collections where id=?").run(row.id!);
    }
    db.prepare("delete from memories where deleted<=?").run(clock() - 30 * day);
    db.prepare("delete from media where memory is null and created<=?").run(
      clock() - day,
    );
  });
  for (const { id } of db.prepare("select id from cleanup").all()) {
    for (const ext of ["", ".webp"]) {
      const path = join(media, String(id) + ext);
      if (existsSync(path)) unlinkSync(path);
    }
    db.prepare("delete from cleanup where id=?").run(id!);
  }
}
export function files(api: FastifyInstance, store: Store) {
  const { db, clock, media } = store;
  const fail = (statusCode: number): never => {
    throw Object.assign(Error(), { statusCode });
  };
  api.get("/storage", async ({ actor }) => {
    if (
      !db
        .prepare("select id from users where id=? and role='OWNER'")
        .get(actor.id)
    )
      return fail(403);
    const { readFile } = await import("node:fs/promises");
    const path = store.db.location();
    const last = path
      ? Number(await readFile(path + ".verified", "utf8").catch(() => "0"))
      : 0;
    const { low, free } = store.storage();
    return {
      low,
      freeMiB: Math.floor(free / 1048576),
      verified:
        last > 0 && last <= Date.now() && Date.now() - last < 36 * 3600000,
    };
  });
  const max = Number(process.env.MAX_PHOTO_BYTES || 26214400);
  if (!Number.isSafeInteger(max) || max < 1)
    throw Error("Invalid MAX_PHOTO_BYTES");
  api.addContentTypeParser(
    ["image/jpeg", "image/webp", "image/png"],
    { parseAs: "buffer", bodyLimit: max },
    (_r, b, done) => done(null, b),
  );
  type Path = { Params: { id: string } };
  api.post<Path & { Body: Buffer }>(
    "/collections/:id/media",
    { bodyLimit: max },
    async ({ actor, params, body, headers }, res) => {
      const writable = () =>
        db
          .prepare(
            "select id from collections where archived=0 and removed is null and (startsAt is null or startsAt<=vault_now()) and id=? and id in (select collection from access where user=? and role!='VIEWER') and (endsAt is null or endsAt>vault_now())",
          )
          .get(params.id, actor.id);
      if (!writable()) return fail(404);
      if (!Buffer.isBuffer(body)) return fail(415);
      const mime = headers["content-type"];
      const image = sharp(body, {
        limitInputPixels: 50000000,
        failOn: "warning",
      });
      const info = await image.metadata().catch(() => fail(415));
      if (
        !["jpeg", "png", "webp"].includes(info.format) ||
        mime !== "image/" + info.format
      )
        return fail(415);
      const thumb = await image
        .rotate()
        .resize(600, 600, { fit: "inside", withoutEnlargement: true })
        .webp()
        .toBuffer()
        .catch(() => fail(415));
      const id = randomUUID(),
        path = join(media, id);
      if (store.storage().free < body.length + thumb.length + 1048576)
        return fail(507);
      try {
        mkdirSync(media, { recursive: true, mode: 0o700 });
        await writeFile(path, body, { flag: "wx", mode: 0o600 });
        await writeFile(path + ".webp", thumb, { flag: "wx", mode: 0o600 });
        if (!writable()) return fail(409);
        db.prepare("insert into media values(?,?,?,null,?,?,?)").run(
          id,
          actor.id,
          params.id,
          mime,
          hash(body),
          clock(),
        );
      } catch (e) {
        await Promise.all(
          [path, path + ".webp"].map((p) => rm(p, { force: true })),
        );
        if ((e as NodeJS.ErrnoException).code === "ENOSPC") return fail(507);
        throw e;
      }
      return res.code(201).send({ id });
    },
  );
  api.delete<Path>("/media/:id", async ({ actor, params }, res) => {
    if (
      !db
        .prepare(
          "delete from media where id=? and uploader=? and memory is null",
        )
        .run(params.id, actor.id).changes
    )
      return fail(404);
    return res.code(204).send();
  });
  for (const suffix of ["thumbnail", "content"])
    api.get<Path>("/media/:id/" + suffix, async ({ actor, params }, res) => {
      const row = db
        .prepare(
          "select p.id,p.mime from media p join memories m on m.id=p.memory join readable c on c.id=m.collection where p.id=? and c.id in (select collection from access where user=?) and p.collection=c.id and m.deleted is null",
        )
        .get(params.id, actor.id);
      if (!row) return fail(404);
      const original = suffix === "content";
      if (original)
        res.header(
          "content-disposition",
          'attachment; filename="' +
            params.id +
            "." +
            String(row.mime).slice(6) +
            '"',
        );
      return res
        .type(original ? String(row.mime) : "image/webp")
        .send(
          createReadStream(join(media, params.id + (original ? "" : ".webp"))),
        );
    });
  api.get("/export.zip", async ({ actor }, res) => {
    const collections = db
      .prepare(
        "select id,title,type,revealAt,startsAt,endsAt,description,color,archived from readable where owner=?",
      )
      .all(actor.id);
    const entries = db
      .prepare(
        "select m.id,m.body,m.eventDate,m.createdAt,m.collection,m.meta from memories m join readable c on c.id=m.collection where m.deleted is null and c.owner=?",
      )
      .all(actor.id)
      .map((m) => ({ ...m, id: m.id, meta: JSON.parse(String(m.meta)) }));
    const photos = db
      .prepare(
        "select p.id,p.mime,p.sha from media p join memories m on m.id=p.memory join readable c on c.id=m.collection where c.owner=? and m.deleted is null and p.collection=c.id",
      )
      .all(actor.id);
    const zip = new yazl.ZipFile();
    const hashes: Record<string, string> = {};
    function add(name: string, data: unknown) {
      const buf = Buffer.from(JSON.stringify(data, null, 2));
      hashes[name] = hash(buf);
      zip.addBuffer(buf, name);
    }
    add("collections.json", collections);
    add("memories.json", entries);
    for (const field of ["people", "tags"])
      add(
        field + ".json",
        entries.map((m) => ({ memoryId: m.id, values: m.meta[field] || [] })),
      );
    for (const p of photos) {
      const name = "media/" + p.id + "." + String(p.mime).slice(6);
      hashes[name] = String(p.sha);
      zip.addFile(join(media, String(p.id)), name, { compress: false });
    }
    add("manifest.json", {
      schemaVersion: 1,
      exportDate: new Date(clock()).toISOString(),
      hashes,
    });
    db.prepare("insert into audit values('export',?,'started')").run(clock());
    zip.on("error", () => res.raw.destroy());
    zip.end();
    return res
      .header("content-disposition", 'attachment; filename="memory-vault.zip"')
      .type("application/zip")
      .send(zip.outputStream);
  });
}
