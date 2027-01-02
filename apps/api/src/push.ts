import * as webpush from "web-push";
import { events } from "./reminders.ts";
import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
type Store = ReturnType<typeof open>;
export function push(api: FastifyInstance, { db, clock }: Store) {
  function keys() {
    const saved = db.prepare("select pub,priv from vapid").get();
    if (saved)
      return { publicKey: String(saved.pub), privateKey: String(saved.priv) };
    const pair = webpush.generateVAPIDKeys();
    db.prepare("insert into vapid values(1,?,?)").run(
      pair.publicKey,
      pair.privateKey,
    );
    return pair;
  }
  api.get("/push/key", async () => ({ key: keys().publicKey }));
  api.post<{
    Body: { endpoint: string; keys: { auth: string; p256dh: string } };
  }>(
    "/push",
    {
      schema: {
        body: {
          type: "object",
          required: ["endpoint", "keys"],
          properties: {
            endpoint: { type: "string", maxLength: 2048, format: "uri" },
            keys: {
              type: "object",
              required: ["auth", "p256dh"],
              properties: {
                auth: { type: "string", pattern: "^[a-zA-Z0-9_-]{22}$" },
                p256dh: { type: "string", pattern: "^[a-zA-Z0-9_-]{87}$" },
              },
            },
          },
        },
      },
    },
    async ({ actor, body }, res) => {
      const u = new URL(body.endpoint);
      if (
        u.protocol !== "https:" ||
        u.port ||
        u.username ||
        u.password ||
        ![
          "fcm.googleapis.com",
          "updates.push.services.mozilla.com",
          "web.push.apple.com",
        ].includes(u.hostname)
      )
        return res.code(422).send();
      db.prepare(
        "insert into subscriptions values(?,?,?) on conflict(endpoint) do update set keys=excluded.keys,user=excluded.user",
      ).run(body.endpoint, actor.id, JSON.stringify(body.keys));
      return { ok: true };
    },
  );
  api.delete<{ Body: { endpoint: string } }>(
    "/push",
    async ({ body, actor }) => {
      db.prepare("delete from subscriptions where endpoint=? and user=?").run(
        body.endpoint,
        actor.id,
      );
      return { ok: true };
    },
  );
  async function tick() {
    for (const row of db
      .prepare(
        "select r.*,s.endpoint,s.keys from personal_rules r join collections c on c.id=r.collection join subscriptions s on s.user=r.user join access a on a.user=r.user and a.collection=r.collection where c.removed is null and c.archived=0 ",
      )
      .all()) {
      for (const occurrence of events(db, row, clock())) {
        if (
          row.seen === occurrence ||
          !db
            .prepare(
              "insert into deliveries(endpoint,collection,occurrence,attempts,retryAt) values(?,?,?,1,?) on conflict(endpoint,collection,occurrence) do update set attempts=attempts+1,retryAt=? where retryAt<=? and attempts<3",
            )
            .run(
              row.endpoint!,
              row.collection!,
              occurrence,
              clock() + 120000,
              clock() + 300000,
              clock(),
            ).changes
        )
          continue;
        try {
          await webpush.sendNotification(
            {
              endpoint: String(row.endpoint),
              keys: JSON.parse(String(row.keys)),
            },
            occurrence.startsWith("anniversary:") ? "anniversary" : "reminder",
            {
              TTL: 3600,
              timeout: 10000,
              vapidDetails: {
                subject: "mailto:admin@memory-vault.invalid",
                ...keys(),
              },
            },
          );
          db.prepare(
            "update deliveries set retryAt=null where endpoint=? and collection=? and occurrence=?",
          ).run(row.endpoint!, row.collection!, occurrence);
        } catch (e) {
          if (
            [404, 410].includes(
              Number((e as { statusCode?: number }).statusCode),
            )
          )
            db.prepare("delete from subscriptions where endpoint=?").run(
              row.endpoint!,
            );
        }
      }
    }
  }
  const timer = setInterval(
    () => void tick().catch(() => console.error("Reminder check failed")),
    60000,
  );
  timer.unref();
  api.addHook("onClose", async () => {
    clearInterval(timer);
  });
}
