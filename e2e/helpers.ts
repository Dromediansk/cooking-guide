import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

const MAILBOX = "http://127.0.0.1:54524";
export const newEmail = () => `e2e-${randomUUID().slice(0, 8)}@example.test`;

/** Reads the sign-in email from the local mailbox (Mailpit). */
export async function readMail(email: string): Promise<{ link: string; code: string }> {
  let html = "";
  await expect(async () => {
    const found = await (await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    expect(found.messages.length).toBeGreaterThan(0);
    html = (await (await fetch(`${MAILBOX}/api/v1/message/${found.messages[0].ID}`)).json()).HTML;
  }).toPass({ timeout: 15_000 });
  return {
    link: html.match(/href="([^"]+)"/)![1]!.replaceAll("&amp;", "&"),
    code: html.match(/>\s*(\d{6})\s*</)![1]!,
  };
}

export async function signIn(page: Page, email: string, path = "/", how: "link" | "code" = "link") {
  await page.goto(path);
  await page.getByLabel("Tvoj e-mail").fill(email);
  await page.getByRole("button", { name: "Poslať prihlasovací odkaz" }).click();
  await expect(page.getByRole("heading", { name: "Pozri si e-mail" })).toBeVisible();
  const mail = await readMail(email);
  if (how === "code") {
    await page.getByLabel("Kód z e-mailu").fill(mail.code);
    await page.getByRole("button", { name: "Prihlásiť sa kódom" }).click();
  } else {
    await page.goto(mail.link);
    await page.getByRole("button", { name: "Prihlásiť sa" }).click();
  }
}

/** A household with one pescetarian and a 130 g goal. Ends on the proposed week. */
export async function onboard(page: Page, name = "Miška") {
  await expect(page.getByRole("heading", { name: "Pre koho varíme?" })).toBeVisible();
  await page.getByLabel("Tvoje meno").fill(name);
  await page.getByText("Pescetariánska").click();
  await page.getByLabel(/Bielkoviny na deň/).fill("130");
  await page.getByRole("button", { name: "Navrhnúť prvý týždeň" }).click();
  await expect(page).toHaveURL(/\/week/);
  await expect(page.getByTestId("meal").first()).toBeVisible();
}

export const row = (page: Page, key: string) => page.locator(`li[data-key="${key}"]`);
export const todoRows = (page: Page) => page.locator('li[data-status="todo"]');
/** Waits until the offline copy of the shopping list is really stored. */
export const offlineReady = (page: Page) => page.waitForFunction(async () => !!(await caches.match("/shopping")) && !!navigator.serviceWorker.controller);
