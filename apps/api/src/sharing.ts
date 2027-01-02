import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
import { derive, verify } from "./auth.ts";
import { credentials } from "@vault/contracts";
import { randomBytes, randomUUID, createHash } from "node:crypto";
type Store = ReturnType<typeof open>;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function deny(statusCode = 404): never {
  throw Object.assign(Error(), { statusCode });
}
export function invitations(
  app: FastifyInstance,
  { db, atomic, clock }: Store,
) {
  app.post<{ Body: { email: string; password: string; token: string } }>(
    "/api/v1/invitations/accept",
    {
      config: { rateLimit: { max: 8, timeWindow: 60000 } },
      schema: {
        body: {
          ...credentials,
          required: ["email", "password", "token"],
          properties: {
            ...credentials.properties,
            token: { type: "string", pattern: "^[a-f0-9]{64}$" },
          },
        },
      },
    },
    async ({ body }) => {
      const { email, password, token } = body;
      const find = () =>
        db
          .prepare(
            "select i.* from invites i join collections c on c.id=i.collection where digest=? and expires>? and c.removed is null",
          )
          .get(digest(token), clock());
      if (!find()) deny();
      const old = db.prepare("select * from users where email=?").get(email);
      if (
        old &&
        (old.role !== "GUEST" ||
          !(await verify(password, String(old.password))))
      )
        deny(403);
      const hash = old ? old.password! : await derive(password);
      return atomic(() => {
        const invite = find() ?? deny();
        const id = old ? String(old.id) : randomUUID();
        if (old) {
          if (
            !db
              .prepare(
                "select id from users where id=? and password=? and role='GUEST'",
              )
              .get(id, hash)
          )
            deny(403);
        } else if (
          !db
            .prepare(
              "insert or ignore into users(id,email,password,role) values(?,?,?,'GUEST')",
            )
            .run(id, email, hash).changes
        )
          deny(409);
        if (
          !db
            .prepare("insert or ignore into members values(?,?,?,?)")
            .run(invite.id!, invite.collection!, id, invite.role!).changes
        )
          deny(409);
        db.prepare("delete from invites where id=?").run(invite.id!);
        return { ok: true };
      });
    },
  );
}
export function sharing(api: FastifyInstance, { db, clock }: Store) {
  type P = { Params: { id: string } };
  const path = "/collections/:id/members";
  function check(id: string, user: string) {
    if (
      !db
        .prepare(
          "select id from collections where id=? and owner=? and type='JAR' and removed is null",
        )
        .get(id, user)
    )
      deny();
  }
  api.get<P>(path, async ({ params, actor }) => {
    check(params.id, actor.id);
    return db
      .prepare(
        "select m.id,u.email as label,m.role from members m join users u on u.id=m.user where collection=? union all select id,'Függő meghívás' as label,role from invites where collection=? and expires>?",
      )
      .all(params.id, params.id, clock());
  });
  api.post<P & { Body: { role: string } }>(
    path,
    {
      schema: {
        body: {
          type: "object",
          required: ["role"],
          properties: { role: { enum: ["EDITOR", "VIEWER"] } },
        },
      },
    },
    async ({ params, actor, body }) => {
      check(params.id, actor.id);
      const token = randomBytes(32).toString("hex");
      db.prepare("insert into invites values(?,?,?,?,?)").run(
        randomUUID(),
        params.id,
        body.role,
        digest(token),
        clock() + 172800000,
      );
      return { token };
    },
  );
  api.delete<{ Params: { id: string; target: string } }>(
    path + "/:target",
    async ({ params, actor }) => {
      check(params.id, actor.id);
      if (
        !db
          .prepare("delete from invites where collection=? and id=?")
          .run(params.id, params.target).changes &&
        !db
          .prepare("delete from members where collection=? and id=?")
          .run(params.id, params.target).changes
      )
        deny();
      return { ok: true };
    },
  );
}
