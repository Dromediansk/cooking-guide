import { expect, test } from "@playwright/test";
import { newEmail, offlineReady, onboard, readMail, row, signIn, todoRows } from "./helpers";

test("two people: invite, live check-off, working without a signal", async ({ browser }) => {
  const [first, second] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [mum, dad] = await Promise.all([first.newPage(), second.newPage()]);
  await signIn(mum, newEmail());
  await onboard(mum, "Mama");
  await mum.getByRole("link", { name: "Domácnosť" }).click();
  await mum.getByRole("button", { name: "Pozvať do domácnosti" }).click();
  const link = await mum.getByLabel(/Pozvánka platí do/).inputValue();

  // The invite survives a new account signing in.
  await signIn(dad, newEmail(), new URL(link).pathname);
  await dad.getByRole("button", { name: "Pridať sa" }).click();
  await expect(dad.getByRole("heading", { name: "Povedz nám o sebe" })).toBeVisible();
  await dad.getByLabel("Meno").fill("Tato");
  for (const slot of ["Raňajky", "Snack", "Večera"]) await dad.getByText(slot, { exact: true }).click();
  await dad.getByRole("button", { name: "Uložiť" }).click();
  await expect(dad.getByRole("link", { name: /Tato/ })).toBeVisible();

  await Promise.all([mum.goto("/shopping"), dad.goto("/shopping")]);
  await Promise.all([expect(todoRows(mum).first()).toBeVisible(), expect(todoRows(dad).first()).toBeVisible()]);
  const keys = await todoRows(mum).evaluateAll((items) => items.map((i) => i.getAttribute("data-key")!));
  expect(await todoRows(dad).evaluateAll((items) => items.map((i) => i.getAttribute("data-key")!))).toEqual(keys);
  const [a, b, c, d] = keys as [string, string, string, string];

  // Live, without reloading the page.
  await mum.waitForTimeout(1500);
  await row(mum, a).getByRole("checkbox").click();
  await expect(row(dad, a)).toHaveAttribute("data-status", "bought");

  // No signal: the app can be closed and reopened, and the changes stay.
  await Promise.all([offlineReady(mum), offlineReady(dad)]);
  await first.setOffline(true);
  await row(mum, b).getByRole("checkbox").click();
  await expect(mum.getByTestId("connection")).toContainText("Bez pripojenia");
  await mum.reload();
  await expect(row(mum, a)).toHaveAttribute("data-status", "bought");
  await expect(row(mum, b)).toHaveAttribute("data-status", "bought");
  await row(mum, c).getByRole("checkbox").click();
  await mum.getByLabel("Vlastná položka").fill("Sviečky");
  await mum.getByRole("button", { name: "Pridať položku" }).click();

  // Meanwhile the other person is shopping too.
  await row(dad, d).getByRole("checkbox").click();
  await expect(row(dad, d)).toHaveAttribute("data-status", "bought");
  await expect(row(dad, b)).toHaveAttribute("data-status", "todo");

  await first.setOffline(false);
  for (const page of [mum, dad]) {
    for (const key of [a, b, c, d]) await expect(row(page, key)).toHaveAttribute("data-status", "bought", { timeout: 20_000 });
    await expect(page.getByText("Sviečky")).toBeVisible();
  }
  await expect(mum.getByTestId("connection")).toBeEmpty();
  await Promise.all([first.close(), second.close()]);
});

test("another screen without a signal shows the way to the shopping list", async ({ page, context }) => {
  await signIn(page, newEmail());
  await onboard(page);
  await offlineReady(page);
  // Shopping must be opened once for its data to be stored.
  await page.getByRole("link", { name: "Nákup" }).click();
  await expect(todoRows(page).first()).toBeVisible();
  await context.setOffline(true);
  await page.goto("/household");
  await expect(page.getByRole("heading", { name: "Si bez pripojenia" })).toBeVisible();
  await page.getByRole("link", { name: "Otvoriť nákup" }).click();
  await expect(todoRows(page).first()).toBeVisible();
});

test("the email link works in another browser too, but only once", async ({ page, browser }) => {
  const email = newEmail();
  await page.goto("/sign-in");
  await page.getByLabel("Tvoj e-mail").fill(email);
  await page.getByRole("button", { name: "Poslať prihlasovací odkaz" }).click();
  const { link } = await readMail(email);
  for (const expected of ["Navrhnúť prvý týždeň", "Odkaz už neplatí"]) {
    const context = await browser.newContext();
    const other = await context.newPage();
    await other.goto(link);
    await other.getByRole("button", { name: "Prihlásiť sa" }).click();
    await expect(other.getByText(expected)).toBeVisible();
    await context.close();
  }
});

test("a check-off arrives even if the live connection is late or never works", async ({ page, context }) => {
  await signIn(page, newEmail());
  await onboard(page);
  await page.getByRole("button", { name: "Potvrdiť a nakúpiť" }).click();
  await expect(todoRows(page).first()).toBeVisible();
  const key = (await todoRows(page).first().getAttribute("data-key"))!;
  const late = await context.newPage();
  await late.routeWebSocket(/realtime/, async (ws) => {
    await new Promise((r) => setTimeout(r, 4000));
    ws.connectToServer();
  });
  const never = await context.newPage();
  await never.routeWebSocket(/realtime/, () => {});
  for (const other of [late, never]) {
    await other.goto("/shopping");
    await expect(todoRows(other).first()).toBeVisible();
  }
  await row(page, key).getByRole("checkbox").click();
  await expect(row(late, key)).toHaveAttribute("data-status", "bought", { timeout: 12_000 });
  await expect(row(never, key)).toHaveAttribute("data-status", "bought", { timeout: 25_000 });
});
