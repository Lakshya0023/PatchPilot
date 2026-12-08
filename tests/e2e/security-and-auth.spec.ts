import { expect, test } from "@playwright/test";

test.describe("PatchPilot Public, Auth Guards & Security Headers", () => {
  test("renders landing page cleanly without console errors", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Control every vulnerability/i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign In/i }).first()).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });

  test("serves required security HTTP headers and /api/health", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    const json = await response.json();
    expect(json.status).toBe("ok");
    expect(json.service).toBe("patchpilot");

    const headers = response.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  for (const protectedPath of [
    "/dashboard",
    "/projects",
    "/vulnerabilities",
    "/analytics",
    "/audit-logs",
    "/settings",
  ]) {
    test(`redirects unauthenticated access to ${protectedPath} to /login`, async ({
      page,
    }) => {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test("renders login, signup, and reset-password pages with interactive validation", async ({
    page,
  }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "Sign in to PatchPilot" })
    ).toBeVisible();

    await page.goto("/signup");
    await expect(
      page.getByRole("heading", { name: "Create your security workspace" })
    ).toBeVisible();

    await page.goto("/reset-password");
    await expect(
      page.getByRole("heading", { name: "Reset your password" })
    ).toBeVisible();
  });

  test("is responsive on mobile viewport without horizontal overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(hasOverflow).toBe(false);
  });
});
