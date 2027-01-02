import { test, expect } from "@playwright/test";
test("NFR-01/06 small screen, keyboard access and accessible control names", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Belépés" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveCount(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  expect(
    await page.evaluate(
      () =>
        Array.from(
          document.querySelectorAll("input,button,select,textarea"),
        ).filter(
          (e) =>
            e.getClientRects().length &&
            !e.closest("label") &&
            !e.textContent?.trim() &&
            !e.getAttribute("aria-label") &&
            !e.getAttribute("aria-labelledby"),
        ).length,
    ),
  ).toBe(0);
});
test("NFR-03 mobile shell p75", async ({ browser, browserName }) => {
  test.skip(
    browserName !== "chromium",
    "CDP network emulation is Chromium-specific",
  );
  test.setTimeout(90000);
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      serviceWorkers: "block",
    });
    const session = await page.context().newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 80,
      downloadThroughput: 500000,
      uploadThroughput: 200000,
    });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Belépés" })).toBeVisible();
    times.push(await page.evaluate(() => performance.now()));
    await page.close();
  }
  const p75 = times.sort((a, b) => a - b)[3]!;
  console.log("Cold mobile 4 Mbps, 80ms, p75", p75);
  expect(p75).toBeLessThan(2500);
});
