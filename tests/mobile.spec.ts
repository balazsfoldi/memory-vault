import { test, expect } from "@playwright/test";
test("Mobile installable shell, capture, reload, logout", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name });
  await page.getByLabel("E-mail-cím").fill("fiction@example.invalid");
  await page.getByLabel("Jelszó", { exact: true }).fill("synthetic-test-only");
  await button("Belépés").click();
  await button("Új üveg").click();
  await page.getByLabel("Az üveg neve").fill("Téli üveg");
  await button("Üveg létrehozása").click();
  await expect(page.getByRole("heading", { name: "Téli üveg" })).toBeVisible();
  await button("Új emlék").click();
  await page.getByLabel("Mi történt?").fill("Ma kisütött a nap.");
  await button("Emlék mentése").click();
  await expect(page.getByText("Emlék elmentve.")).toBeVisible();
  await page.reload();
  await button("Ma kisütött").click();
  await expect(page.getByRole("dialog")).toContainText("Ma kisütött");
  await page.keyboard.press("Escape");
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
  await button("Kilépés").click();
  await expect(button("Belépés")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/Nincs kapcsolat/)).toBeVisible();
  await expect(page.getByText("Ma kisütött a nap.")).toHaveCount(0);
});
