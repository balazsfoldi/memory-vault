import { open } from "@vault/db";
import { server } from "./server.ts";
const port = Number(process.env.PORT || 4000);
const origin = process.env.APP_ORIGIN || "http://localhost:" + port;
if (
  new URL(origin).origin !== origin ||
  (!origin.startsWith("https://") && origin !== "http://localhost:" + port)
)
  throw Error("Use an exact HTTPS origin or localhost");
const app = await server(open(), origin);
await app.listen({ host: process.env.BIND_HOST || "127.0.0.1", port });
console.log(origin);
