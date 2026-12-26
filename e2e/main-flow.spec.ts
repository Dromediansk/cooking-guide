import { expect, test } from "@playwright/test";
import { newEmail, onboard, row, signIn, todoRows } from "./helpers";

test("from sign-in to the shopping list", async ({ page }) => {
  const started = Date.now();
  await signIn(page, newEmail());
  await onboard(page);
  await expect(page.getByTestId("meal")).toHaveCount(28);

  // A one-tap swap changes exactly one meal.
  const before = await page.getByTestId("meal").allTextContents();
  await page.getByRole("button", { name: /^Vymeniť obed/ }).first().click();
  await expect.poll(async () => (await page.getByTestId("meal").allTextContents()).filter((t, i) => t !== before[i]).length).toBe(1);

  // A locked meal survives a new proposal.
  const lunch = page.locator('li[data-slot="obed"]').first();
  const locked = await lunch.getByTestId("meal").textContent();
  await lunch.getByRole("button", { name: /^Zamknúť/ }).click();
  await expect(lunch.getByRole("button", { name: /^Zamknúť/ })).toHaveAttribute("aria-pressed", "true");
  const beforeAll = await page.getByTestId("meal").allTextContents();
  await page.getByRole("button", { name: "Nový návrh" }).click();
  await expect.poll(async () => (await page.getByTestId("meal").allTextContents()).join()).not.toBe(beforeAll.join());
  await expect(lunch.getByTestId("meal")).toHaveText(locked!);

  // Eating out just this once.
  await page.locator('li[data-slot="vecera"]').first().getByRole("button").first().click();
  await page.getByRole("button", { name: "Tentoraz jeme vonku" }).click();
  await expect(page.locator('li[data-slot="vecera"]').first()).toContainText("Jeme vonku");

  await page.getByRole("button", { name: "Potvrdiť a nakúpiť" }).click();
  await expect(page).toHaveURL(/\/shopping/);
  await expect(todoRows(page).first()).toBeVisible();
  expect(Date.now() - started, "automated run finishes in under a minute").toBeLessThan(60_000);

  // Checking off, a custom item, already at home.
  const key = (await todoRows(page).first().getAttribute("data-key"))!;
  await row(page, key).getByRole("checkbox").click();
  await expect(row(page, key)).toHaveAttribute("data-status", "bought");
  await page.getByLabel("Vlastná položka").fill("Toaletný papier");
  await page.getByRole("button", { name: "Pridať položku" }).click();
  await expect(page.getByText("Toaletný papier")).toBeVisible();
  await page.getByRole("button", { name: "Čo máme doma" }).click();
  await row(page, "olej").getByRole("checkbox").click();
  await expect(row(page, "olej")).toHaveAttribute("data-status", "atHome");
  // Writing to disk takes a few milliseconds; nobody closes the app faster than that.
  await page.waitForTimeout(100);
  await page.reload();
  await expect(row(page, key)).toHaveAttribute("data-status", "bought");
  await expect(row(page, "olej")).toHaveAttribute("data-status", "atHome");
  await expect(page.getByText("Toaletný papier")).toBeVisible();

  // Today: at most 3 steps, and protein.
  await page.getByRole("link", { name: "Dnes" }).click();
  const meals = page.locator("details");
  await expect(meals.first()).toBeVisible();
  for (const meal of await meals.all()) {
    if (!(await meal.evaluate((d: HTMLDetailsElement) => d.open))) await meal.locator("summary").click();
    await expect(meal.getByText(/g bielkovín/)).toBeVisible();
    // The photo really loads and states its licence.
    const photo = meal.locator("figure img");
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(meal.locator("figcaption")).toContainText(/Ilustračná fotka.*(CC|Public domain)/);
    expect(await meal.locator("ol li").count()).toBeLessThanOrEqual(3);
  }
});

test("sign-in with a code, a new allergy changes the plan at once", async ({ page }) => {
  await signIn(page, newEmail(), "/", "code");
  await onboard(page, "Zuzka");
  const before = await page.getByTestId("meal").allTextContents();
  await page.getByRole("link", { name: "Domácnosť" }).click();
  await page.getByRole("link", { name: /Zuzka/ }).click();
  await page.locator("summary", { hasText: "Alergie" }).click();
  await page.getByText("Mlieko", { exact: true }).click();
  await page.getByRole("button", { name: "Uložiť" }).click();
  await expect(page.getByText("alergia: mlieko")).toBeVisible();

  await page.getByRole("link", { name: "Týždeň" }).click();
  await expect(page.getByTestId("meal").first()).toBeVisible();
  const after = await page.getByTestId("meal").allTextContents();
  expect(after).not.toEqual(before);
  expect(after.join()).not.toMatch(/skyr|cottage|tvaroh|eidam|mozzarell|parmez|ricott|jogurt|quesadill|maslom|puding/i);
  // Necessary changes yes, but the rest of the week stayed.
  expect(after.filter((m, i) => m === before[i]).length).toBeGreaterThan(0);

  // Schedule: weekend lunches are free.
  await page.goto("/household/schedule");
  await page.getByRole("radio", { name: "Jeme vonku" }).click();
  await page.getByRole("button", { name: "sobota, obed" }).click();
  await page.getByRole("button", { name: "nedeľa, obed" }).click();
  await page.getByRole("button", { name: "Uložiť rozvrh" }).click();
  await expect(page.getByText("2 jedlá sú voľné")).toBeVisible();
  await page.getByRole("link", { name: "Týždeň" }).click();
  await expect(page.locator('li[data-slot="obed"]', { hasText: "Jeme vonku" })).toHaveCount(2);
});

test("old Slovak addresses lead to the new ones and keep their parameters", async ({ request }) => {
  for (const [from, to] of [
    ["/nakup?plan=1", "/shopping?plan=1"],
    ["/domacnost/clen/novy?me=1", "/household/member/new?me=1"],
    ["/pozvanka/abc", "/invite/abc"],
    ["/auth/potvrdit?next=%2Fdnes&token_hash=x", "/auth/confirm?next=%2Fdnes&token_hash=x"],
  ] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(308);
    expect(response.headers().location, from).toBe(to);
  }
});
