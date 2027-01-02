import { argon2, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { open } from "@vault/db";
export function derive(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  return new Promise<string>((resolve, reject) =>
    argon2(
      "argon2id",
      {
        message: password,
        nonce: Buffer.from(salt, "hex"),
        memory: 65536,
        passes: 3,
        parallelism: 1,
        tagLength: 32,
      },
      (err, b) => (err ? reject(err) : resolve(salt + ":" + b.toString("hex"))),
    ),
  );
}
export async function verify(password: string, encoded: string) {
  return timingSafeEqual(
    Buffer.from(await derive(password, encoded.split(":")[0])),
    Buffer.from(encoded),
  );
}
export async function owner(
  store: ReturnType<typeof open>,
  email: string,
  password: string,
  reset = false,
) {
  if (
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    email.length > 254 ||
    [...password].length < 12 ||
    password.length > 256
  )
    throw Error("Érvényes e-mail és 12–256 karakteres jelszó szükséges.");
  const hash = await derive(password);
  const { db, atomic } = store;
  atomic(() => {
    if (reset) {
      if (
        !db
          .prepare("update users set password=? where email=? and role='OWNER'")
          .run(hash, email).changes
      )
        throw Error("Nincs ilyen tulajdonos.");
      db.exec("delete from sessions");
    } else {
      if (db.prepare("select id from users").get())
        throw Error("Már van tulajdonos.");
      const id = randomUUID();
      db.prepare("insert into users(id,email,password) values(?,?,?)").run(
        id,
        email,
        hash,
      );
      db.prepare(
        "insert into collections(id,owner,title,type) values(?,?,?,'ARCHIVE')",
      ).run(randomUUID(), id, "Privát archívum");
    }
    db.prepare("insert into audit values(?,?,'ok')").run(
      reset ? "reset" : "bootstrap",
      Date.now(),
    );
  });
}
