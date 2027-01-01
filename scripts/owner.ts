import { open } from "../packages/db/src/index.ts";
import { owner } from "../apps/api/src/auth.ts";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
const cli = createInterface({
  input: process.stdin,
  output: new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  }),
  terminal: true,
});
try {
  if (!process.stdin.isTTY) throw Error("Interaktív terminál szükséges.");
  process.stdout.write("E-mail: ");
  const email = (await cli.question("")).trim().toLowerCase();
  process.stdout.write("\nJelszó (12–256 karakter): ");
  const password = await cli.question("");
  process.stdout.write("\nJelszó újra: ");
  if ((await cli.question("")) !== password) throw Error("A két jelszó eltér.");
  const store = open();
  await owner(store, email, password, process.argv.includes("--reset"));
  store.db.close();
  console.log("\nA tulajdonosi fiók kész.");
} finally {
  cli.close();
}
