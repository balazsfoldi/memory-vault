import yauzl from "yauzl";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { entry, today, type Entry } from "@vault/contracts";
import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
import { preview } from "./files.ts";
const limit = 64 * 1024 * 1024;
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
function invalid(): never {
  throw Object.assign(Error(), { statusCode: 422 });
}
function readZip(data: Buffer) {
  return new Promise<Map<string, Buffer>>((resolve, reject) => {
    yauzl.fromBuffer(
      data,
      { lazyEntries: true, strictFileNames: true },
      (error, zip) => {
        if (error || !zip) return reject(Error());
        const files = new Map<string, Buffer>();
        let size = 0;
        zip.on("error", reject);
        zip.on("end", () => resolve(files));
        zip.on("entry", (item) => {
          const name = item.fileName;
          if (
            !/^(?:(?:collections|people|tags|memories|manifest)\.json|media\/[a-f0-9-]{36}\.(?:webm|mp4|jpeg|png|webp))$/.test(
              name,
            ) ||
            files.has(name) ||
            files.size >= 2000 ||
            item.isEncrypted() ||
            item.uncompressedSize > limit - size ||
            ((item.externalFileAttributes >>> 16) & 0xf000) === 0xa000
          )
            return reject(Error());
          zip.openReadStream(item, (err, stream) => {
            if (err || !stream) return reject(Error());
            const chunks: Buffer[] = [];
            stream.on("data", (chunk: Buffer) => {
              size += chunk.length;
              if (size > limit) {
                stream.destroy();
                reject(Error());
                return;
              }
              chunks.push(chunk);
            });
            stream.on("error", reject);
            stream.on("end", () => {
              files.set(name, Buffer.concat(chunks));
              zip.readEntry();
            });
          });
        });
        zip.readEntry();
      },
    );
  });
}
export function imports(
  api: FastifyInstance,
  { db, atomic, media, storage, clock }: ReturnType<typeof open>,
) {
  api.addContentTypeParser(
    "application/zip",
    { parseAs: "buffer", bodyLimit: limit },
    (_r, b, done) => done(null, b),
  );
  api.post<{ Body: Buffer; Querystring: { commit?: string } }>(
    "/import",
    { bodyLimit: limit },
    async (req) => {
      const user = req.actor.id;
      if (
        !db
          .prepare("select id from users where id=? and role='OWNER'")
          .get(user)
      )
        throw Object.assign(Error(), { statusCode: 403 });
      const written: string[] = [];
      try {
        const files = await readZip(req.body);
        const json = (file: string) =>
          JSON.parse(files.get(file + ".json")!.toString());
        const manifest = json("manifest");
        if (
          manifest.schemaVersion !== 1 ||
          Object.keys(manifest.hashes).length !== files.size - 1
        )
          invalid();
        for (const [name, bytes] of files)
          if (name !== "manifest.json" && hash(bytes) !== manifest.hashes[name])
            invalid();
        const all = json("memories");
        if (!Array.isArray(all) || all.length > 10000 || !all.length) invalid();
        const valid = req.compileValidationSchema(entry);
        const mediaFiles = [...files.keys()].filter((k) =>
          k.startsWith("media/"),
        );
        const seen = new Set<string>();
        const records: Entry[] = [];
        const attachments: {
          id: string;
          memory: string;
          mime: string;
          data: Buffer;
          thumb: Buffer;
        }[] = [];
        for (const raw of all) {
          const item: Entry = {
            id: raw.id,
            body: raw.body,
            eventDate: raw.eventDate,
            meta: raw.meta,
          };
          if (
            !valid(item) ||
            item.eventDate > today() ||
            seen.has(item.id) ||
            (!item.body.trim() &&
              !item.meta?.title &&
              !item.meta?.mediaIds?.length)
          )
            invalid();
          seen.add(item.id);
          item.id = randomUUID();
          const ids: string[] = [];
          for (const old of item.meta?.mediaIds || []) {
            const name =
              mediaFiles.find((k) => k.startsWith("media/" + old + ".")) ??
              invalid();
            const data = files.get(name) ?? invalid();
            files.delete(name);
            const ext = name.split(".")[1]!;
            const mime =
              (["webm", "mp4"].includes(ext) ? "video/" : "image/") + ext;
            const id = randomUUID();
            ids.push(id);
            attachments.push({
              id,
              memory: item.id,
              data,
              mime,
              thumb: await preview(data, mime),
            });
          }
          if (item.meta) item.meta.mediaIds = ids;
          records.push(item);
        }
        if (attachments.length !== mediaFiles.length) invalid();
        const summary = {
          count: records.length,
          media: attachments.length,
          digest: hash(req.body),
        };
        if (!req.query.commit) return summary;
        if (summary.digest !== req.query.commit) invalid();
        if (storage().free < limit * 2)
          throw Object.assign(Error(), { statusCode: 507 });
        await mkdir(media, { recursive: true, mode: 0o700 });
        for (const a of attachments)
          for (const [file, data] of [
            [a.id, a.data],
            [a.id + ".webp", a.thumb],
          ] as const) {
            const path = join(media, file);
            await writeFile(path, data, { flag: "wx", mode: 0o600 });
            written.push(path);
          }
        const collection = randomUUID();
        atomic(() => {
          db.prepare(
            "insert into collections(id,title,owner,type) values(?,?,?,'JAR')",
          ).run(collection, "Import · " + today(), user);
          for (const m of records)
            db.prepare(
              "insert into memories(id,collection,author,body,eventDate,createdAt,idem,meta) values(?,?,?,?,?,?,?,?)",
            ).run(
              m.id,
              collection,
              user,
              m.body,
              m.eventDate,
              new Date(clock()).toISOString(),
              m.id,
              JSON.stringify(m.meta || {}),
            );
          for (const a of attachments)
            db.prepare("insert into media values(?,?,?,?,?,?,?)").run(
              a.id,
              user,
              collection,
              a.memory,
              a.mime,
              hash(a.data),
              clock(),
            );
        });
        return { ...summary, collection };
      } catch (e) {
        await Promise.all(written.map((p) => rm(p, { force: true })));
        if ((e as { statusCode?: number }).statusCode === 507) throw e;
        invalid();
      }
    },
  );
}
