import { expect, test } from "@playwright/test";

test("creates, edits, reports, and archives a TB screening", async ({
  page,
}) => {
  const code = `E2E-${Date.now()}`;
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByText("Fast, offline TB risk assessment for field clinics."),
  ).toBeVisible();
  await page.getByRole("button", { name: /Start screening/ }).click();

  await page.getByPlaceholder("PHC-0001").fill(code);
  await page.getByPlaceholder("Years").fill("36");
  await page.getByPlaceholder("Weeks").fill("4");
  await page.getByText("Fever").click();
  await page.getByText("Sputum production").click();
  await page.getByText("HIV positive").click();
  await page.getByText("Diabetes").click();
  await page.getByText("GeneXpert available").click();
  await page
    .getByPlaceholder("Follow-up plan, observations...")
    .fill("E2E screening note");
  await page.getByText("Evaluate TB risk").click();

  await expect(page.getByText("TB detection result")).toBeVisible();
  await expect(page.getByText(code)).toBeVisible();
  await expect(page.getByText("Recommended Checks")).toBeVisible();
  await expect(page.getByText("Infection Control")).toBeVisible();
  await expect(page.getByText("Case Workflow")).toBeVisible();
  await page.getByRole("button", { name: /Refer/ }).click();
  await expect(page.getByText("referred").first()).toBeVisible();

  await page.getByText("Edit").click();
  await expect(
    page.getByRole("heading", { name: "Edit Screening" }),
  ).toBeVisible();
  await page.getByPlaceholder("Years").last().fill("37");
  await page.getByText("Save changes").click();
  await expect(
    page.getByRole("heading", { name: "Screening Result" }),
  ).toBeVisible();
  await expect(page.getByText("37").last()).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: /Open dashboard/ }).click();
  await expect(page.getByText("7-Day Trend")).toBeVisible();
  await expect(page.getByText("High-risk rate")).toBeVisible();
  await expect(page.getByText("Model Evaluation")).toBeVisible();
  await expect(page.getByText("Follow-up Queue")).toBeVisible();

  await page.getByText("Settings", { exact: true }).first().click();
  await page.getByPlaceholder("Primary Healthcare Centre").fill("E2E PHC");
  await page.getByPlaceholder("PHC-001").fill("E2E-PHC");
  await page.getByText("Save settings").click();

  await page.getByText("History", { exact: true }).first().click();
  await page.getByPlaceholder("Search patient, date, or risk").fill(code);
  await expect(page.getByText(code)).toBeVisible();
  await page.getByText(code).click();
  await expect(
    page.getByRole("heading", { name: "Screening Result" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: /Archive/ })
    .last()
    .click();
  await expect(page.getByText("Archive this screening?")).toBeVisible();
  await page.getByRole("button", { name: /Confirm archive/ }).click();
  await page.getByPlaceholder("Search patient, date, or risk").fill(code);
  await expect(
    page.getByText(/No matching records|No screenings yet/),
  ).toBeVisible();
});
