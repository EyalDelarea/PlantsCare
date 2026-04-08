import { expect, test } from "@playwright/test";

test.describe("seeded app smoke", () => {
  test.beforeEach(async ({ page }) => {
    const username = process.env.SEED_USERNAME ?? "admin";
    const password = process.env.SEED_PASSWORD ?? "balcony123";
    await page.goto("/login");
    await page.locator('input[type="text"]').fill(username);
    await page.locator('input[type="password"]').fill(password);
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/dashboard$/);
  });

  test("redirects root to dashboard", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "גינת המרפסת" })).toBeVisible();
  });

  test("renders the seeded plant detail page", async ({ page }) => {
    await page.goto("/plants/white-chrysanthemum");

    await expect(page.getByRole("heading", { name: "חרצית לבנה" })).toBeVisible();
    await expect(page.getByText("כרטיס בריאות AI")).toBeVisible();
    await expect(page.getByText("היסטוריית צילום")).toBeVisible();
  });

  test("renders the new log flow for the seeded plant", async ({ page }) => {
    await page.goto("/logs/new?planter=1&plant=white-chrysanthemum");

    await expect(page.getByRole("heading", { name: "בדיקה חדשה לצמח" })).toBeVisible();
    await expect(page.getByText("1. תאריך הבדיקה")).toBeVisible();
    await expect(page.getByText("4. הערות ואירועים")).toBeVisible();
    await expect(page.getByText("5. צלם עכשיו")).toBeVisible();
    await expect(page.getByText("6. סקירה ראשונית")).toBeVisible();
  });
});
