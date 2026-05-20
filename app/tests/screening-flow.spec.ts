import { expect, test } from "@playwright/test";

test("creates, edits, reports, and archives a TB screening", async ({ page }) => {
  const code = `E2E-${Date.now()}`;

  await page.goto("/");

  await page.getByPlaceholder("PHC-0001").fill(code);
  await page.getByPlaceholder("Years").fill("36");
  await page.getByPlaceholder("Weeks").fill("4");
  await page.getByText("Fever").click();
  await page.getByText("HIV positive").click();
  await page.getByPlaceholder("Follow-up plan, observations...").fill("E2E screening note");
  await page.getByText("Evaluate TB risk").click();

  await expect(page.getByText("Decision support result")).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText("Recommended Checks")).toBeVisible();

  await page.getByText("Edit").click();
  await expect(page.getByRole("heading", { name: "Edit Screening" })).toBeVisible();
  await page.getByPlaceholder("Years").last().fill("37");
  await page.getByText("Save changes").click();
  await expect(page.getByRole("heading", { name: "Screening Result" })).toBeVisible();
  await expect(page.getByText("37").last()).toBeVisible();

  await page.goto("/");
  await page.getByText("Reports").first().click();
  await expect(page.getByText("7-Day Trend")).toBeVisible();
  await expect(page.getByText("High-risk rate")).toBeVisible();

  await page.getByText("History").first().click();
  await page.getByPlaceholder("Search patient, date, or risk").fill(code);
  await expect(page.getByText(code)).toBeVisible();
  await page.getByText(code).click();

  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("removes the record from active history");
    await dialog.accept();
  });
  await page.getByText("Archive").click();

  await page.getByPlaceholder("Search patient, date, or risk").fill(code);
  await expect(page.getByText("No matching records")).toBeVisible();
});
