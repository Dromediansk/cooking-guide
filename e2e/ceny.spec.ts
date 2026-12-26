import { expect, test } from "@playwright/test";
import { newEmail, onboard, row, signIn, todoRows } from "./helpers";

test("vlastná cena platí iba pre domácnosť a súčet hovorí, koľko cien chýba", async ({ page, browser }) => {
  await signIn(page, newEmail());
  await onboard(page);
  await page.getByRole("button", { name: "Potvrdiť a nakúpiť" }).click();
  await expect(todoRows(page).first()).toBeVisible();
  const key = (await todoRows(page).first().getAttribute("data-key"))!;
  await row(page, key).getByRole("button", { name: /^Podrobnosti/ }).click();
  await page.getByText("Zadať vlastnú cenu").click();
  await page.getByLabel(/^Cena za/).fill("1,29");
  await page.getByRole("button", { name: "Uložiť cenu" }).click();
  await expect(page.getByText("Upraviť vlastnú cenu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row(page, key)).toContainText("zadané ručne");
  await expect(page.getByText(/€ za \d+ z \d+ polož/)).toBeVisible();
  await expect(page.getByText("cena chýba").first()).toBeVisible();
  await expect(page.getByText(/(^|\s)0,00\s€/)).toHaveCount(0);

  const other = await (await browser.newContext()).newPage();
  await signIn(other, newEmail());
  await onboard(other, "Iná");
  await other.goto("/nakup");
  await expect(todoRows(other).first()).toBeVisible();
  await expect(other.getByText("zadané ručne")).toHaveCount(0);
});

for (const [name, answer] of [["pokazené", { status: 500, body: "{}" }], ["vypnuté", { status: 200, contentType: "application/json", body: "[]" }]] as const) {
  test(`keď sú ceny ${name}, nákup funguje bez nich`, async ({ page, context }) => {
    await context.route(/\/rest\/v1\/(price_offers|manual_prices)/, (route) => route.fulfill({ ...answer, headers: { "access-control-allow-origin": "*" } }));
    await signIn(page, newEmail());
    await onboard(page);
    await page.getByRole("button", { name: "Potvrdiť a nakúpiť" }).click();
    await expect(todoRows(page).first()).toBeVisible();
    const key = (await todoRows(page).first().getAttribute("data-key"))!;
    await row(page, key).getByRole("checkbox").click();
    await expect(row(page, key)).toHaveAttribute("data-status", "bought");
    await expect(page.getByText(/€|cena chýba/)).toHaveCount(0);
  });
}
