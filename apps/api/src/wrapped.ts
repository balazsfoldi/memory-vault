import type { FastifyInstance } from "fastify";
import type { open } from "@vault/db";
import type { Entry } from "@vault/contracts";
export function wrapped(
  api: FastifyInstance,
  { db, clock }: ReturnType<typeof open>,
) {
  api.get<{ Params: { year: string }; Querystring: { collection?: string } }>(
    "/wrapped/:year",
    {
      schema: {
        params: {
          type: "object",
          required: ["year"],
          properties: { year: { type: "string", pattern: "^[0-9]{4}$" } },
        },
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: { collection: { type: "string", format: "uuid" } },
        },
      },
    },
    async ({ params, actor, query }) => {
      const year = params.year;
      const current = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Budapest",
      })
        .format(clock())
        .slice(0, 4);
      const rows = db
        .prepare(
          `select m.id,m.eventDate,m.meta,strftime('%G-%V',m.eventDate) week,
 (select count(*) from media p where p.memory=m.id and p.collection=c.id and p.mime like 'image/%') photos,
 (select p.id from media p where p.memory=m.id and p.collection=c.id and p.mime like 'image/%' order by p.id limit 1) photo,
 exists(select 1 from favorites where user=a.user and memory=m.id) starred,
 substr(m.body,1,160) excerpt
 from memories m join readable c on m.collection=c.id join access a on a.collection=c.id
 where a.user=? and m.deleted is null and m.eventDate between ? and ? and (? is null or c.id=?) order by starred desc,m.eventDate desc,m.id`,
        )
        .iterate(
          actor.id,
          year + "-01-01",
          year + "-12-31",
          query.collection ?? null,
          query.collection ?? null,
        );
      const months: number[] = Array(12).fill(0),
        weeks = new Set<string>(),
        people = new Map<string, number>(),
        places = new Map<string, number>();
      const highlights: {
        title: string;
        date: string;
        photo: string | null;
        starred: boolean;
      }[] = [];
      let count = 0,
        photos = 0,
        favorites = 0;
      for (const row of rows) {
        const meta: NonNullable<Entry["meta"]> = JSON.parse(String(row.meta));
        const date = String(row.eventDate),
          month = Number(date.slice(5, 7)) - 1;
        months[month] = months[month]! + 1;
        weeks.add(String(row.week));
        photos += Number(row.photos);
        count++;
        favorites += Number(row.starred);
        for (const person of new Set(meta.people || []))
          people.set(person, (people.get(person) || 0) + 1);
        if (meta.place)
          places.set(meta.place, (places.get(meta.place) || 0) + 1);
        if (highlights.length < 5)
          highlights.push({
            title:
              meta.title || String(row.excerpt) || meta.place || "Képes emlék",
            date,
            photo: row.photo ? String(row.photo) : null,
            starred: !!row.starred,
          });
      }
      const list = (map: Map<string, number>) =>
        [...map].sort(([a], [b]) => a.localeCompare(b, "hu"));
      return {
        year,
        partial: year >= current,
        count,
        photos,
        favorites,
        weeks: weeks.size,
        months,
        people: list(people),
        places: list(places),
        highlights,
      };
    },
  );
}
