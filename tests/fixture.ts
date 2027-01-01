import { server } from "../apps/api/src/server.ts";
import { owner } from "../apps/api/src/auth.ts";
import { open } from "../packages/db/src/index.ts";
const store = open(":memory:");
await owner(store, "fiction@example.invalid", "synthetic-test-only");
const app = await server(store, "http://127.0.0.1:4297");
await app.listen({ port: 4297, host: "127.0.0.1" });
