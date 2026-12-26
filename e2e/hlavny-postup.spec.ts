import { expect, test } from "@playwright/test";
import { newEmail, onboard, row, signIn, todoRows } from "./helpers";

test("od prihlásenia po nákupný zoznam", async ({ page }) => {
  const started = Date.now();
  await signIn(page, newEmail());
  await onboard(page);
  await expect(page.getByTestId("jedlo")).toHaveCount(28);

  // Výmena jedným ťuknutím zmení práve jedno jedlo.
  const before = await page.getByTestId("jedlo").allTextContents();
  await page.getByRole("button", { name: /^Vymeniť obed/ }).first().click();
  await expect.poll(async () => (await page.getByTestId("jedlo").allTextContents()).filter((t, i) => t !== before[i]).length).toBe(1);

  // Zamknuté jedlo prežije nový návrh.
  const lunch = page.locator('li[data-slot="obed"]').first();
  const locked = await lunch.getByTestId("jedlo").textContent();
  await lunch.getByRole("button", { name: /^Zamknúť/ }).click();
  await expect(lunch.getByRole("button", { name: /^Zamknúť/ })).toHaveAttribute("aria-pressed", "true");
  const beforeAll = await page.getByTestId("jedlo").allTextContents();
  await page.getByRole("button", { name: "Nový návrh" }).click();
  await expect.poll(async () => (await page.getByTestId("jedlo").allTextContents()).join()).not.toBe(beforeAll.join());
  await expect(lunch.getByTestId("jedlo")).toHaveText(locked!);

  // Jednorazovo vonku.
  await page.locator('li[data-slot="vecera"]').first().getByRole("button").first().click();
  await page.getByRole("button", { name: "Tentoraz jeme vonku" }).click();
  await expect(page.locator('li[data-slot="vecera"]').first()).toContainText("Jeme vonku");

  await page.getByRole("button", { name: "Potvrdiť a nakúpiť" }).click();
  await expect(page).toHaveURL(/\/nakup/);
  await expect(todoRows(page).first()).toBeVisible();
  expect(Date.now() - started, "automaticky prejdené pod minútu").toBeLessThan(60_000);

  // Odškrtnutie, vlastná položka, máme doma.
  const key = (await todoRows(page).first().getAttribute("data-key"))!;
  await row(page, key).getByRole("checkbox").click();
  await expect(row(page, key)).toHaveAttribute("data-status", "bought");
  await page.getByLabel("Vlastná položka").fill("Toaletný papier");
  await page.getByRole("button", { name: "Pridať položku" }).click();
  await expect(page.getByText("Toaletný papier")).toBeVisible();
  await page.getByRole("button", { name: "Čo máme doma" }).click();
  await row(page, "olej").getByRole("checkbox").click();
  await expect(row(page, "olej")).toHaveAttribute("data-status", "atHome");
  // Zápis na disk trvá pár milisekúnd, človek appku rýchlejšie nezavrie.
  await page.waitForTimeout(100);
  await page.reload();
  await expect(row(page, key)).toHaveAttribute("data-status", "bought");
  await expect(row(page, "olej")).toHaveAttribute("data-status", "atHome");
  await expect(page.getByText("Toaletný papier")).toBeVisible();

  // Dnes: najviac 3 kroky a bielkoviny.
  await page.getByRole("link", { name: "Dnes" }).click();
  const meals = page.locator("details");
  await expect(meals.first()).toBeVisible();
  for (const meal of await meals.all()) {
    if (!(await meal.evaluate((d: HTMLDetailsElement) => d.open))) await meal.locator("summary").click();
    await expect(meal.getByText(/g bielkovín/)).toBeVisible();
    // Fotka sa naozaj načíta a má uvedenú licenciu.
    const photo = meal.locator("figure img");
    await photo.scrollIntoViewIfNeeded();
    await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await expect(meal.locator("figcaption")).toContainText(/Ilustračná fotka.*(CC|Public domain)/);
    expect(await meal.locator("ol li").count()).toBeLessThanOrEqual(3);
  }
});

test("prihlásenie kódom, nová alergia hneď zmení plán", async ({ page }) => {
  await signIn(page, newEmail(), "/", "code");
  await onboard(page, "Zuzka");
  const before = await page.getByTestId("jedlo").allTextContents();
  await page.getByRole("link", { name: "Domácnosť" }).click();
  await page.getByRole("link", { name: /Zuzka/ }).click();
  await page.locator("summary", { hasText: "Alergie" }).click();
  await page.getByText("Mlieko", { exact: true }).click();
  await page.getByRole("button", { name: "Uložiť" }).click();
  await expect(page.getByText("alergia: mlieko")).toBeVisible();

  await page.getByRole("link", { name: "Týždeň" }).click();
  await expect(page.getByTestId("jedlo").first()).toBeVisible();
  const after = await page.getByTestId("jedlo").allTextContents();
  expect(after).not.toEqual(before);
  expect(after.join()).not.toMatch(/skyr|cottage|tvaroh|eidam|mozzarell|parmez|ricott|jogurt|quesadill|maslom|puding/i);
  // Nevyhnutné zmeny áno, zvyšok týždňa ostal.
  expect(after.filter((m, i) => m === before[i]).length).toBeGreaterThan(0);

  // Rozvrh: víkendové obedy sú voľné.
  await page.goto("/domacnost/rozvrh");
  await page.getByRole("radio", { name: "Jeme vonku" }).click();
  await page.getByRole("button", { name: "sobota, obed" }).click();
  await page.getByRole("button", { name: "nedeľa, obed" }).click();
  await page.getByRole("button", { name: "Uložiť rozvrh" }).click();
  await expect(page.getByText("2 jedlá sú voľné")).toBeVisible();
  await page.getByRole("link", { name: "Týždeň" }).click();
  await expect(page.locator('li[data-slot="obed"]', { hasText: "Jeme vonku" })).toHaveCount(2);
});
