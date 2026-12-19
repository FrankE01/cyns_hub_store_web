import { test, expect } from "@playwright/test";

test.use({
  baseURL: process.env.PLAYWRIGHT_ADMIN_BASE_URL || "http://admin.localhost:3005",
});

test.describe("Admin Portal & CMS", () => {
  test("login page HTML includes the sign-in form", async ({ page }) => {
    const response = await page.goto("/login");
    expect(response?.ok()).toBeTruthy();
    const html = await response!.text();
    expect(html).toContain("Owner Email Address");
    expect(html).toContain("Sign In to Cyn");
  });

  test("route guard protects the dashboard and redirects to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Sign In to Cyn's Hub Admin/i);
    await expect(page.getByLabel(/owner email address/i)).toBeVisible();
    await expect(page.getByLabel(/^password$/i)).toBeVisible();
  });

  test("storefront /admin is not exposed on the admin host", async ({ page }) => {
    const response = await page.goto("/admin");
    expect(response?.status()).toBe(404);
  });

  test("rejects invalid login credentials with an error message", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/owner email address/i).fill("wrong@cynshub.com");
    await page.getByLabel(/^password$/i).fill("wrongpassword");
    await page.getByRole("button", { name: /sign in/i }).click();

    const errorAlert = page.getByRole("alert").filter({ hasText: /invalid/i });
    await expect(errorAlert).toBeVisible();
    await expect(errorAlert).toContainText(/invalid email or password/i);
  });

  test("logs in with valid credentials and views dashboard KPIs", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel(/owner email address/i).fill("admin@cynshub.com");
    await page.getByLabel(/^password$/i).fill("admin123456");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /store performance & operations/i })).toBeVisible();

    await expect(page.getByText(/revenue collected/i)).toBeVisible();
    await expect(page.getByText(/pending fulfillment/i)).toBeVisible();
    await expect(page.getByText("Active Pre-Orders", { exact: true })).toBeVisible();
  });

  test("navigates to orders & dispatch management", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/owner email address/i).fill("admin@cynshub.com");
    await page.getByLabel(/^password$/i).fill("admin123456");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/orders");
    await expect(page.getByRole("heading", { name: /order management & dispatch/i })).toBeVisible();
    await expect(page.getByText(/ama owusu/i).first()).toBeVisible();
  });
});
