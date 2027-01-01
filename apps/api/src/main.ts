import { open } from "@vault/db";
import { server } from "./server.ts";
const port = Number(process.env.PORT || 4000);
const origin = process.env.APP_ORIGIN || "http://localhost:" + port;
if (
  new URL(origin).origin !== origin ||
  (!origin.startsWith("https://") && origin !== "http://localhost:" + port)
)
  throw Error("Use an exact HTTPS origin or localhost");
import { purge } from "./files.ts";
const store = open();
const cleanup = () => {
  try {
    purge(store);
  } catch {
    console.error("cleanup failed");
  }
};
cleanup();
setInterval(cleanup, 3600000).unref();
const app = await server(store, origin);
await app.listen({ host: process.env.BIND_HOST || "127.0.0.1", port });
console.log(origin);
