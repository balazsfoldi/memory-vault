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
  { title: T.String({ minLength: 1, maxLength: 80, pattern: "\\S" }) },
  { additionalProperties: false },
);
export const entry = T.Object(
  {
    id: uuid,
    body: T.String({ minLength: 1, maxLength: 20000, pattern: "\\S" }),
    eventDate: T.String({ format: "date" }),
  },
  { additionalProperties: false },
);
export const params = T.Object({ id: uuid });
export const collection = T.Object({
  id: uuid,
  title: T.String(),
  type: T.Union([T.Literal("ARCHIVE"), T.Literal("JAR")]),
  total: T.Integer(),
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
export type Memory = Static<typeof memory> & { source?: string };
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" }).format(
    new Date(),
  );
