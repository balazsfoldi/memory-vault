import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
type Rule = { frequency: string; day: number; time: string; zone: string };
export function due(rule: Rule, now: number) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: rule.zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (key: string) => parts.find((p) => p.type === key)!.value;
  const day = Number(part("day")),
    month = Number(part("month")),
    year = Number(part("year"));
  if (part("hour") + ":" + part("minute") < rule.time) return null;
  if (
    rule.frequency === "weekly" &&
    (new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7) !== rule.day
  )
    return null;
  if (
    rule.frequency === "monthly" &&
    Math.min(rule.day, new Date(Date.UTC(year, month, 0)).getUTCDate()) !== day
  )
    return null;
  return year + "-" + month + "-" + day;
}
export function reminders(
  api: FastifyInstance,
  { db, clock }: ReturnType<typeof open>,
) {
  type Path = { Params: { id: string } };
  const owns = (actor: string, id: string) =>
    db
      .prepare(
        "select id from collections where id=? and removed is null and id in (select collection from access where user=?)",
      )
      .get(id, actor);
  api.get("/reminders", async ({ actor }) => {
    const rules = db
      .prepare(
        "select r.*,c.title,c.endsAt from personal_rules r join collections c on c.id=r.collection where c.removed is null and c.archived=0 and r.user=? and exists(select 1 from access a where a.collection=c.id and a.user=r.user)",
      )
      .all(actor.id);
    return rules.map((row) => ({
      ...row,
      occurrence:
        row.endsAt !== null && Number(row.endsAt) <= clock()
          ? null
          : due(
              {
                frequency: String(row.frequency),
                zone: String(row.zone),
                time: String(row.time),
                day: Number(row.day),
              },
              clock(),
            ),
    }));
  });
  api.post<Path & { Body: Rule }>(
    "/reminders/:id",
    {
      schema: {
        body: {
          type: "object",
          additionalProperties: false,
          required: ["frequency", "day", "time", "zone"],
          properties: {
            frequency: { enum: ["daily", "weekly", "monthly"] },
            day: { type: "integer", minimum: 1, maximum: 31 },
            time: {
              type: "string",
              pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$",
            },
            zone: { type: "string", maxLength: 100 },
          },
        },
      },
    },
    async ({ actor, params, body }, res) => {
      if (!owns(actor.id, params.id)) return res.code(404).send();
      if (body.frequency === "weekly" && body.day > 7)
        return res.code(422).send();
      try {
        due(body, clock());
      } catch {
        return res.code(422).send();
      }
      db.prepare(
        "insert into personal_rules(collection,user,frequency,day,time,zone) values(?,?,?,?,?,?) on conflict(collection,user) do update set frequency=excluded.frequency,day=excluded.day,time=excluded.time,zone=excluded.zone",
      ).run(
        params.id,
        actor.id,
        body.frequency,
        body.day,
        body.time,
        body.zone,
      );
      return { ok: true };
    },
  );
  api.post<Path>("/reminders/:id/seen", async ({ actor, params }, res) => {
    if (!owns(actor.id, params.id)) return res.code(404).send();
    const row = db
      .prepare("select * from personal_rules where collection=? and user=?")
      .get(params.id, actor.id);
    if (row) {
      const key = due(
        {
          frequency: String(row.frequency),
          zone: String(row.zone),
          time: String(row.time),
          day: Number(row.day),
        },
        clock(),
      );
      if (key)
        db.prepare(
          "update personal_rules set seen=? where user=? and collection=?",
        ).run(key, actor.id, params.id);
    }
    return { ok: true };
  });
  api.delete<Path>("/reminders/:id", async ({ actor, params }, res) => {
    if (!owns(actor.id, params.id)) return res.code(404).send();
    db.prepare("delete from personal_rules where collection=? and user=?").run(
      params.id,
      actor.id,
    );
    return { ok: true };
  });
}
