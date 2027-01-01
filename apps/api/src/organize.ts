import { linkSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { params } from "@vault/contracts";
import type { open } from "@vault/db";

export function organize(
  api: FastifyInstance,
  { db, atomic, media, clock, allowed }: ReturnType<typeof open>,
) {
  type Path = { Params: { id: string } };
  const fail = (statusCode: number): never => {
    throw Object.assign(Error(), { statusCode });
  };
  api.get<Path>(
    "/collections/:id/catalog",
    { schema: { params } },
    async ({ actor, params }) => {
      if (!allowed(actor.id, params.id)) return fail(404);
      const values = (key: string) =>
        db
          .prepare(
            "select distinct j.value as name from memories m,json_each(m.meta,?) j where m.collection=? and m.deleted is null order by name",
          )
          .all("$." + key, params.id)
          .map((r) => r.name);
      return { people: values("people"), tags: values("tags") };
    },
  );
  api.patch<
    Path & { Body: { title: string; description: string; color: string } }
  >(
    "/collections/:id",
    {
      schema: {
        params,
        body: {
          type: "object",
          required: ["title", "description", "color"],
          additionalProperties: false,
          properties: {
            title: {
              type: "string",
              minLength: 1,
              maxLength: 80,
              pattern: "\\S",
            },
            description: { type: "string", maxLength: 1000 },
            color: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
          },
        },
      },
    },
    async ({ actor, params, body }) => {
      if (
        !db
          .prepare(
            "update collections set title=?,description=?,color=? where id=? and owner=? and removed is null and archived=0",
          )
          .run(
            body.title.trim(),
            body.description,
            body.color,
            params.id,
            actor.id,
          ).changes
      )
        return fail(404);
      return { ok: true };
    },
  );
  api.post<Path>(
    "/media/:id/cover",
    { schema: { params } },
    async ({ actor, params }) => {
      const row = db
        .prepare(
          "select c.id from media p join memories m on m.id=p.memory join readable c on m.collection=c.id where p.id=? and p.collection=c.id and c.owner=? and c.archived=0 and m.deleted is null",
        )
        .get(params.id, actor.id);
      if (!row) return fail(404);
      db.prepare("update collections set cover=? where id=?").run(
        params.id,
        String(row.id),
      );
      return { ok: true };
    },
  );
  api.post<Path & { Body: { destination: string; id: string } }>(
    "/memories/:id/copy",
    {
      schema: {
        params,
        body: {
          type: "object",
          required: ["destination", "id"],
          properties: {
            destination: { type: "string", format: "uuid" },
            id: { type: "string", format: "uuid" },
          },
        },
      },
    },
    async ({ actor, params, body }, res) => {
      const paths: string[] = [];
      try {
        atomic(() => {
          const source = db
            .prepare(
              "select m.* from memories m join readable c on c.id=m.collection where m.id=? and c.owner=? and m.deleted is null",
            )
            .get(params.id, actor.id);
          if (
            !source ||
            !db
              .prepare(
                "select id from collections where id=? and owner=? and removed is null and archived=0 and (startsAt is null or startsAt<=vault_now()) and (endsAt is null or endsAt>vault_now())",
              )
              .get(body.destination, actor.id)
          )
            return fail(404);
          if (
            source.collection === body.destination ||
            db.prepare("select id from memories where id=?").get(body.id)
          )
            return fail(409);
          const photos = db
            .prepare("select * from media where memory=? and collection=?")
            .all(params.id, String(source.collection));
          const meta = JSON.parse(String(source.meta));
          const copies = photos.map((p) => ({
            id: p.id,
            sha: p.sha,
            mime: p.mime,
            newId: randomUUID(),
          }));
          meta.mediaIds = copies.map((p) => p.newId);
          db.prepare(
            "insert into memories(id,collection,author,body,eventDate,createdAt,idem,meta) values(?,?,?,?,?,?,?,?)",
          ).run(
            body.id,
            body.destination,
            actor.id,
            String(source.body),
            String(source.eventDate),
            new Date(clock()).toISOString(),
            randomUUID(),
            JSON.stringify(meta),
          );
          for (const p of copies) {
            for (const ext of ["", ".webp"]) {
              const path = join(media, p.newId + ext);
              linkSync(join(media, String(p.id) + ext), path);
              paths.push(path);
            }
            db.prepare("insert into media values(?,?,?,?,?,?,?)").run(
              p.newId,
              actor.id,
              body.destination,
              body.id,
              String(p.mime),
              String(p.sha),
              clock(),
            );
          }
        });
      } catch (error) {
        for (const path of paths) unlinkSync(path);
        throw error;
      }
      return res.code(201).send({ id: body.id });
    },
  );
}
