import { expect, test } from "@playwright/test";
import { newEmail, onboard, signIn } from "./helpers";

test("the details of a later meal in the week open, stay open and can be closed", async ({ page }) => {
  await signIn(page, newEmail(), "/", "code");
  await onboard(page);
  const dinner = page.locator('li[data-slot="vecera"]').last();
  const name = (await dinner.getByTestId("jedlo").textContent())!;
  const detail = page.getByRole("dialog", { name });

  const closings = [
    () => page.keyboard.press("Escape"),
    () => detail.getByRole("button", { name: "Zavrieť" }).click(),
    () => page.mouse.click(5, 5),
  ];
  for (const close of closings) {
    await dinner.getByTestId("jedlo").click();
    // The close event arrives late, so checking that the panel appeared for a moment is not enough.
    await page.waitForTimeout(300);
    await expect(detail).toBeVisible();
    await expect(detail.getByText(/g bielkovín/)).toBeVisible();
    await close();
    await expect(detail).toBeHidden();
  }
});
