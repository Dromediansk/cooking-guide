import { expect, test } from "@playwright/test";
import { newEmail, offlineReady, onboard, readMail, row, signIn, todoRows } from "./helpers";

test("dvaja ľudia: pozvánka, odškrtnutie naživo, práca bez signálu", async ({ browser }) => {
  const [first, second] = await Promise.all([browser.newContext(), browser.newContext()]);
  const [mama, tato] = await Promise.all([first.newPage(), second.newPage()]);
  await signIn(mama, newEmail());
  await onboard(mama, "Mama");
  await mama.getByRole("link", { name: "Domácnosť" }).click();
  await mama.getByRole("button", { name: "Pozvať do domácnosti" }).click();
  const link = await mama.getByLabel(/Pozvánka platí do/).inputValue();

  // Pozvánka prežije prihlásenie nového účtu.
  await signIn(tato, newEmail(), new URL(link).pathname);
  await tato.getByRole("button", { name: "Pridať sa" }).click();
  await expect(tato.getByRole("heading", { name: "Povedz nám o sebe" })).toBeVisible();
  await tato.getByLabel("Meno").fill("Tato");
  for (const slot of ["Raňajky", "Snack", "Večera"]) await tato.getByText(slot, { exact: true }).click();
  await tato.getByRole("button", { name: "Uložiť" }).click();
  await expect(tato.getByRole("link", { name: /Tato/ })).toBeVisible();

  await Promise.all([mama.goto("/nakup"), tato.goto("/nakup")]);
  await Promise.all([expect(todoRows(mama).first()).toBeVisible(), expect(todoRows(tato).first()).toBeVisible()]);
  const keys = await todoRows(mama).evaluateAll((items) => items.map((i) => i.getAttribute("data-key")!));
  expect(await todoRows(tato).evaluateAll((items) => items.map((i) => i.getAttribute("data-key")!))).toEqual(keys);
  const [a, b, c, d] = keys as [string, string, string, string];

  // Naživo, bez obnovenia stránky.
  await mama.waitForTimeout(1500);
  await row(mama, a).getByRole("checkbox").click();
  await expect(row(tato, a)).toHaveAttribute("data-status", "bought");

  // Bez signálu: appka sa dá zavrieť aj znova otvoriť a zmeny ostanú.
  await Promise.all([offlineReady(mama), offlineReady(tato)]);
  await first.setOffline(true);
  await row(mama, b).getByRole("checkbox").click();
  await expect(mama.getByTestId("pripojenie")).toContainText("Bez pripojenia");
  await mama.reload();
  await expect(row(mama, a)).toHaveAttribute("data-status", "bought");
  await expect(row(mama, b)).toHaveAttribute("data-status", "bought");
  await row(mama, c).getByRole("checkbox").click();
  await mama.getByLabel("Vlastná položka").fill("Sviečky");
  await mama.getByRole("button", { name: "Pridať položku" }).click();

  // Medzitým nakupuje aj druhý.
  await row(tato, d).getByRole("checkbox").click();
  await expect(row(tato, d)).toHaveAttribute("data-status", "bought");
  await expect(row(tato, b)).toHaveAttribute("data-status", "todo");

  await first.setOffline(false);
  for (const page of [mama, tato]) {
    for (const key of [a, b, c, d]) await expect(row(page, key)).toHaveAttribute("data-status", "bought", { timeout: 20_000 });
    await expect(page.getByText("Sviečky")).toBeVisible();
  }
  await expect(mama.getByTestId("pripojenie")).toBeEmpty();
  await Promise.all([first.close(), second.close()]);
});

test("iná obrazovka bez signálu ukáže cestu na nákup", async ({ page, context }) => {
  await signIn(page, newEmail());
  await onboard(page);
  await offlineReady(page);
  // Nákup treba raz otvoriť, aby sa uložili dáta.
  await page.getByRole("link", { name: "Nákup" }).click();
  await expect(todoRows(page).first()).toBeVisible();
  await context.setOffline(true);
  await page.goto("/domacnost");
  await expect(page.getByRole("heading", { name: "Si bez pripojenia" })).toBeVisible();
  await page.getByRole("link", { name: "Otvoriť nákup" }).click();
  await expect(todoRows(page).first()).toBeVisible();
});

test("odkaz z e-mailu funguje aj v inom prehliadači, ale iba raz", async ({ page, browser }) => {
  const email = newEmail();
  await page.goto("/prihlasenie");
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

test("odškrtnutie dorazí, aj keď živé spojenie mešká alebo vôbec nejde", async ({ page, context }) => {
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
    await other.goto("/nakup");
    await expect(todoRows(other).first()).toBeVisible();
  }
  await row(page, key).getByRole("checkbox").click();
  await expect(row(late, key)).toHaveAttribute("data-status", "bought", { timeout: 12_000 });
  await expect(row(never, key)).toHaveAttribute("data-status", "bought", { timeout: 25_000 });
});
