import { test, expect } from "@playwright/test";
test("Mobile installable shell, capture, reload, logout", async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(80000);
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name });
  await page.getByLabel("E-mail-cím").fill("fiction@example.invalid");
  await page.getByLabel("Jelszó", { exact: true }).fill("synthetic-test-only");
  await button("Belépés").click();
  await button("Új üveg").click();
  await page.getByLabel("Az üveg neve").fill("Téli üveg");
  await button("Üveg létrehozása").click();
  await expect(page.getByRole("heading", { name: "Téli üveg" })).toBeVisible();
  await page.getByText("Megosztás és tagok").click();
  await button("Megtekintő meghívása").click();
  const guest = await browser.newPage();
  await guest.goto(await page.getByLabel("Meghívólink").inputValue());
  await guest.getByLabel("E-mail-cím").fill("viewer@example.invalid");
  await guest.getByLabel("Jelszó", { exact: true }).fill("synthetic-test-only");
  await guest.getByRole("button", { name: "Meghívó elfogadása" }).click();
  await expect(guest.getByRole("heading", { name: "Téli üveg" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "Új emlék" })).toBeDisabled();
  await button("Visszavonás").click();
  await expect(page.getByText("Függő meghívás", { exact: false })).toHaveCount(
    0,
  );
  await guest.reload();
  await expect(guest.getByText("Nincs elérhető közös üveg.")).toBeVisible();
  await guest.close();
  await button("Új emlék").click();
  await page.getByLabel("Mi történt?").fill("Ma kisütött a nap.");
  await page
    .locator("input[name=photos]")
    .setInputFiles("apps/web/dist/icon-192.png");
  await button("Emlék mentése").click();
  await expect(page.getByAltText("Csatolt fénykép")).toBeVisible();
  await expect(page.getByText("Emlék elmentve.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("img", { name: "1 emlék az üvegben" }),
  ).toBeVisible();
  await page.getByLabel("Megjelenés", { exact: true }).click();
  await page.getByLabel("Színmód").selectOption("dark");
  await page.getByLabel("Évszak").selectOption("3");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Megjelenés", { exact: true }).click();
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
  await page.getByText("Éves összefoglaló", { exact: true }).click();
  await button("Évem megmutatása").click();
  await expect(page.locator(".wrapped")).toContainText("1 aktív hét");
  await button("Mutasd egyben").click();
  await expect(page.locator(".wrapped")).toContainText("Ma kisütött");
  await page.getByText("Éves összefoglaló", { exact: true }).click();
  await button("Ma kisütött").click();
  await button("Legyen borítókép").click();
  await expect(page.locator("img.cover")).toBeVisible();
  await button("Ma kisütött").click();
  await expect(page.getByRole("dialog")).toContainText("Ma kisütött");
  await page.getByLabel("Emlék szövege").fill("Sétáltunk az erdőben");
  await button("Módosítás mentése").click();
  await button("Sétáltunk").click();
  page.once("dialog", (d) => d.accept());
  await button("Lomtárba helyezés").click();
  await page.getByRole("button", { name: "Lomtár", exact: true }).click();
  await button("Visszaállítás").click();
  await expect(page.getByText("A lomtár üres.")).toBeVisible();
  await expect(button("Bezárás")).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByPlaceholder("Minden emlék").fill("setaltunk");
  await button("Idővonal és keresés").click();
  await expect(button("Sétáltunk")).toBeVisible();
  await expect(page.locator("mark").first()).toHaveText("Sétáltunk");
  await button("Vissza").click();
  await page.getByText("Adatkezelés", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByText("Olvasható emlékek exportálása ZIP-be").click();
  await (await download).saveAs("test-results/export.zip");
  await page.getByLabel("Felbontás ideje").fill("2099-01-01T10:00");
  page.once("dialog", (d) => d.accept());
  await button("Üveg lezárása").click();
  await expect(page.getByText("Lezárt üveg", { exact: true })).toBeVisible();
  await expect(button("Sétáltunk")).toHaveCount(0);
  await expect(page.locator("img.cover")).toHaveCount(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  expect(
    await page.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (k) =>
            (await (await caches.open(k)).keys()).map((r) => r.url),
          ),
        )
      )
        .flat()
        .filter((url) => url.includes("/api/")),
    ),
  ).toEqual([]);
  await button("Új üveg").click();
  await page.getByLabel("Az üveg neve").fill("Offline próba");
  await button("Üveg létrehozása").click();
  await expect(
    page.getByRole("heading", { name: "Offline próba" }),
  ).toBeVisible();
  if (
    await page.evaluate(
      () =>
        typeof MediaRecorder !== "undefined" &&
        MediaRecorder.isTypeSupported("video/webm"),
    )
  ) {
    const bytes = await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      const stream = canvas.captureStream(10);
      const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
      const result = new Promise<Blob>((resolve) => {
        recorder.ondataavailable = (e) => resolve(e.data);
      });
      recorder.start();
      canvas.getContext("2d")!.fillRect(0, 0, 20, 20);
      await new Promise((resolve) => setTimeout(resolve, 300));
      recorder.stop();
      return Array.from(new Uint8Array(await (await result).arrayBuffer()));
    });
    await button("Új emlék").click();
    await page.getByLabel("Mi történt?").fill("Videópróba");
    await page.locator("input[name=photos]").setInputFiles({
      name: "test.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(bytes),
    });
    await button("Emlék mentése").click();
    await button("Videópróba").click();
    const src = await page.locator("video").getAttribute("src");
    const partial = await page.request.get(src!, {
      headers: { range: "bytes=0-7" },
    });
    expect(partial.status()).toBe(206);
    expect((await partial.body()).length).toBe(8);
    await page.keyboard.press("Escape");
  }
  await context.setOffline(true);
  await expect(page.getByText(/Nincs kapcsolat/)).toBeVisible();
  await button("Új emlék").click();
  await page.getByLabel("Mi történt?").fill("Kapcsolat nélkül mentve");
  await page
    .locator("input[name=photos]")
    .setInputFiles("apps/web/dist/icon-192.png");
  await button("Emlék mentése").click();
  await expect(page.getByText(/A készüléken mentve/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Offline emlék", { exact: true })).toBeVisible();
  await page.getByLabel("Fiók e-mail-címe").fill("fiction@example.invalid");
  await page.getByLabel("Offline szöveg").fill("Újraindítás próba");
  await page.getByRole("button", { name: "Helyi mentés", exact: true }).click();
  await expect(page.getByText(/Helyben mentve/)).toBeVisible();
  await context.setOffline(false);
  await expect(button("Újraindítás próba")).toBeVisible();
  await expect(button("Kapcsolat nélkül mentve")).toBeVisible();
  await button("Szinkronizálás").click();
  await expect(button("Kapcsolat nélkül mentve")).toHaveCount(1);
  await expect(button("Kapcsolat nélkül mentve").locator("img")).toBeVisible();
  await page.getByText("Profilom", { exact: true }).click();
  page.once("dialog", (d) => d.dismiss());
  await button("Böngészős értesítések engedélyezése").click();
  await expect(page.getByText(/Emlékeztető ·/).first()).toBeVisible();
  await page.getByText("Profilom", { exact: true }).click();
  await context.setOffline(true);
  await expect(page.getByText(/Nincs kapcsolat/)).toBeVisible();
  await button("Új emlék").click();
  await page.getByLabel("Mi történt?").fill("Blokkolt helyi próba");
  await button("Emlék mentése").click();
  await expect(page.getByText(/A készüléken mentve/)).toBeVisible();
  const attempts: number[] = [];
  await page.exposeFunction("recordAttempt", (time: number) => {
    attempts.push(time);
  });
  await page.evaluate(() => {
    const codes = [429, 503, 409, 403];
    const original = window.fetch;
    window.fetch = async (input, init) => {
      if (init?.method === "POST" && String(input).endsWith("/memories")) {
        await (
          window as Window &
            typeof globalThis & {
              recordAttempt: (time: number) => Promise<void>;
            }
        ).recordAttempt(Date.now());
        if (codes.length === 1) window.fetch = original;
        return new Response(null, {
          status: codes.shift() ?? 403,
          headers: { "retry-after": "1" },
        });
      }
      return original(input, init);
    };
  });
  await context.setOffline(false);
  await page.getByText(/Helyi mentések \(/).click();
  await expect(page.getByText(/Újrapróbálásra vár 429/)).toBeVisible();
  await expect(page.getByText(/Újrapróbálásra vár 503/)).toBeVisible({
    timeout: 8000,
  });
  expect(attempts[1]! - attempts[0]!).toBeGreaterThanOrEqual(1000);
  await button("Újrapróbálás").click();
  await expect(page.getByText(/Beavatkozás szükséges 409/)).toBeVisible();
  await button("Újrapróbálás").click();
  await expect(page.getByText(/Beavatkozás szükséges 403/)).toBeVisible();
  const warning = page.waitForEvent("dialog").then(async (d) => {
    const message = d.message();
    await d.dismiss();
    return message;
  });
  await button("Kilépés").click();
  expect(await warning).toContain("Feltöltetlen");
  await expect(
    page.getByText("Blokkolt helyi próba", { exact: false }),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await button("Helyi példány törlése").click();
  await expect(page.getByText(/Helyi mentések \(/)).toHaveCount(0);
  await button("Kilépés").click();
  await expect(button("Belépés")).toBeVisible();

  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await expect(page.getByText(/Nincs kapcsolat/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Nincs kapcsolat/)).toBeVisible();
  await expect(page.getByText("Ma kisütött a nap.")).toHaveCount(0);
});
