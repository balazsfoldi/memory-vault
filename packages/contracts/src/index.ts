import { Type as T, type Static } from "@sinclair/typebox";
const uuid = T.String({ format: "uuid" });
export const credentials = T.Object(
  {
    email: T.String({ format: "email", maxLength: 254 }),
    password: T.String({ minLength: 12, maxLength: 256 }),
  },
  { additionalProperties: false },
);
export const jar = T.Object(
  {
    startsAt: T.Optional(T.Integer()),
    revealAt: T.Optional(T.Integer()),
    endsAt: T.Optional(T.Integer()),
    title: T.String({ minLength: 1, maxLength: 80, pattern: "\\S" }),
  },
  { additionalProperties: false },
);
const field = T.Optional(T.String({ maxLength: 200 }));
const names = T.Optional(
  T.Array(T.String({ minLength: 1, maxLength: 100 }), {
    maxItems: 100,
    uniqueItems: true,
  }),
);
const meta = T.Object(
  {
    mediaIds: T.Optional(T.Array(uuid, { uniqueItems: true, maxItems: 20 })),
    title: T.Optional(T.String({ maxLength: 120 })),
    people: names,
    tags: names,
    place: field,
    accuracy: T.Optional(T.Number({ minimum: 0 })),
    eventTime: T.Optional(
      T.String({ pattern: "^([01][0-9]|2[0-3]):[0-5][0-9]$" }),
    ),
    lat: T.Optional(T.Number({ minimum: -90, maximum: 90 })),
    lon: T.Optional(T.Number({ minimum: -180, maximum: 180 })),
    music: T.Optional(
      T.Array(
        T.Object(
          {
            artist: field,
            song: field,
            url: T.Optional(
              T.String({
                format: "uri",
                pattern: "^https://",
                maxLength: 2000,
              }),
            ),
          },
          { additionalProperties: false },
        ),
        { maxItems: 20 },
      ),
    ),
    artist: field,
    song: field,
    url: T.Optional(
      T.String({ format: "uri", pattern: "^https://", maxLength: 2000 }),
    ),
  },
  { additionalProperties: false },
);
export const entry = T.Object(
  {
    id: uuid,
    body: T.String({ maxLength: 20000 }),
    meta: T.Optional(meta),
    eventDate: T.String({ format: "date" }),
  },
  { additionalProperties: false },
);
export const params = T.Object({ id: uuid });
export const collection = T.Object({
  id: uuid,
  title: T.String(),
  type: T.Union([T.Literal("ARCHIVE"), T.Literal("JAR")]),
  role: T.Optional(T.String()),
  total: T.Integer(),
  cover: T.Optional(T.Union([uuid, T.Null()])),
  color: T.Optional(T.String()),
  description: T.Optional(T.String()),
  archived: T.Optional(T.Integer()),
  revealAt: T.Optional(T.Union([T.Integer(), T.Null()])),
  locked: T.Optional(T.Integer()),
  closed: T.Optional(T.Integer()),
});
export const receipt = T.Object({
  id: uuid,
  createdAt: T.String(),
  version: T.Integer(),
  status: T.String(),
});
export const memory = T.Object({
  ...entry.properties,
  createdAt: T.String(),
  version: T.Integer(),
});
export type Entry = Static<typeof entry>;
export type Collection = Static<typeof collection>;
export type Memory = Static<typeof memory> & {
  favorite?: number;
  mine?: number;
  authorLabel?: string;
  source?: string;
  collection?: string;
};
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" }).format(
    new Date(),
  );
