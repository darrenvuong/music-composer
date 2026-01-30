import { test, expect } from '@playwright/test';

// Demo songs with their button text for identification
const DEMOS = [
  { name: 'feature-test', buttonText: 'Feature Test' },
  { name: 'happy-birthday', buttonText: 'Happy Birthday' },
  { name: 'interstellar', buttonText: 'Interstellar' },
  { name: 'hero-academia', buttonText: 'Hero Academia' },
  { name: 'lilium', buttonText: 'Lilium' },
  { name: 'loneliness', buttonText: 'Loneliness' },
  { name: 'vogel-im-kafig', buttonText: 'Vogel im Käfig' },
];

test.describe('Demo Song Screenshots', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the app to fully load
    await page.waitForSelector('button:has-text("Feature Test")');
  });

  for (const demo of DEMOS) {
    test(`renders ${demo.name} correctly`, async ({ page }) => {
      // Click the demo button
      await page.click(`button:has-text("${demo.buttonText}")`);

      // Wait for the score to render (SVG elements appear)
      await page.waitForSelector('svg', { timeout: 5000 });

      // Give VexFlow time to fully render
      await page.waitForTimeout(500);

      // Find the SVG element containing the score (VexFlow renders to SVG)
      const svgScore = page.locator('svg').first();

      // Take a full screenshot of the entire SVG score element
      // This captures the complete notation regardless of viewport size
      await expect(svgScore).toHaveScreenshot(`${demo.name}.png`, {
        animations: 'disabled',
      });
    });
  }
});

test.describe('Empty State', () => {
  test('renders empty composition correctly', async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('button:has-text("Feature Test")');

    // Screenshot the initial empty state (full page since no score yet)
    await expect(page).toHaveScreenshot('empty-state.png', {
      animations: 'disabled',
      fullPage: true,
    });
  });
});
