import { test, expect } from "@playwright/test";

test.describe("Student OS Master Verification", () => {
  test("desktop dashboard loads cleanly with no runtime errors or overflow", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("header")).toBeVisible();
    await page.waitForTimeout(800);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow, "desktop horizontal overflow").toBe(false);
    expect(errors, `page errors: ${errors.join("; ")}`).toEqual([]);

    await page.screenshot({ path: "test-results/audit/desktop-dashboard.png", fullPage: false });
  });

  test("no-login username modal opens and saves username locally", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const openBtn = page.locator(".studio-login-btn");
    await openBtn.click();
    await expect(page.getByRole("dialog")).toBeVisible();

    const input = page.locator("#student-username");
    await input.fill("audit_student");
    await page.getByRole("button", { name: "Save username" }).click();

    await expect(openBtn).toContainText("@audit_student");
  });

  test("Focus Mode starts and pauses 25:00 timer cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.locator(".studio-tool-pill", { hasText: "Focus Mode" }).first().click();
    await expect(page.getByRole("heading", { name: /Make space to focus/i })).toBeVisible();

    const startBtn = page.getByRole("button", { name: /Start focus/i }).first();
    await startBtn.click();
    await page.waitForTimeout(1200);

    await expect(page.getByText(/session ID and positive duration/i)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Pause/i }).first()).toBeVisible();
    await page.getByRole("button", { name: /Pause/i }).first().click();
  });

  test("student sections have shareable routes and browser back restores the previous page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/focus-mode", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: /Make space to focus/i })).toBeVisible();

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.getByRole("navigation", { name: "Quick navigation" })
      .getByRole("button", { name: "Focus Mode" }).click();
    await expect(page).toHaveURL(/\/focus-mode$/);
    await expect(page.getByRole("heading", { name: /Make space to focus/i })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: /Good morning/i })).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL(/\/focus-mode$/);
    await expect(page.getByRole("heading", { name: /Make space to focus/i })).toBeVisible();
  });

  test("mobile viewports (360px and 390px) have no horizontal overflow", async ({ page }) => {
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(600);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `mobile ${width}px overflow`).toBe(false);

      if (width === 390) {
        await page.screenshot({ path: "test-results/audit/mobile-390-dashboard.png", fullPage: false });
      }
    }
  });

  test("mobile focus clock labels do not overlap at narrow widths", async ({ page }) => {
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.getByRole("navigation", { name: "Quick navigation" })
        .getByRole("button", { name: "Focus Mode" }).click();

      const clockLayout = await page.locator(".focus-ring").evaluate((ring) => {
        const ringBounds = ring.getBoundingClientRect();
        const controlsHeading = document.querySelector(".focus-controls > .section-kicker");
        const labels = Array.from(ring.querySelectorAll(".focus-inner > *"))
          .map((label) => label.getBoundingClientRect());
        return {
          insideRing: labels.every((label) =>
            label.left >= ringBounds.left &&
            label.right <= ringBounds.right &&
            label.top >= ringBounds.top &&
            label.bottom <= ringBounds.bottom
          ),
          noOverlap: labels.every((label, index) =>
            index === 0 || labels[index - 1].bottom <= label.top
          ),
          gapToControlsHeading: controlsHeading
            ? controlsHeading.getBoundingClientRect().top - ringBounds.bottom
            : Number.NEGATIVE_INFINITY,
        };
      });

      expect(clockLayout.insideRing, `focus clock content fits at ${width}px`).toBe(true);
      expect(clockLayout.noOverlap, `focus clock labels are separated at ${width}px`).toBe(true);
      expect(clockLayout.gapToControlsHeading, `timer ring is separated from controls at ${width}px`).toBeGreaterThanOrEqual(12);
    }
  });

  test("Notes Editor creates a note, inserts Markdown snippet, and updates word count", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.locator(".studio-tool-pill", { hasText: "Notes Editor" }).first().click();
    await page.getByRole("button", { name: "+ New note" }).click();
    await page.getByRole("button", { name: "H2" }).click();
    await page.getByRole("button", { name: "• List" }).click();

    await expect(page.locator(".notes-word-meta")).toContainText("5 words");
    await expect(page.getByRole("button", { name: "Export .md" })).toBeVisible();
  });

  test("topbar logo never overlaps nav at 1024px, 1150px, or 1280px", async ({ page }) => {
    for (const width of [1024, 1150, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(300);

      const overlaps = await page.evaluate(() => {
        const brand = document.querySelector(".studio-brand")?.getBoundingClientRect();
        const nav = document.querySelector(".studio-nav");
        if (!brand || !nav) return false;
        const style = window.getComputedStyle(nav);
        if (style.display === "none") return false;
        const navRect = nav.getBoundingClientRect();
        return brand.right > navRect.left + 1;
      });
      expect(overlaps, `topbar overlap at ${width}px`).toBe(false);

      if (width === 1150) {
        await page.screenshot({ path: "test-results/audit/topbar-1150.png", clip: { x: 0, y: 0, width: 1150, height: 130 } });
      }
    }
  });
});
