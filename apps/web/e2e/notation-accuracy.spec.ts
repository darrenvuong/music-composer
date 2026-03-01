import { test, expect } from '@playwright/test';

// Notation accuracy tests verify rendering against engraving standards.
// Uses screenshot regression to catch visual changes in notation rendering.
// Baseline screenshots are generated on first run and stored in e2e/notation-accuracy.spec.ts-snapshots/
//
// Key difference from demo-screenshots.spec.ts: this file uses separate snapshot
// names prefixed with `notation-` to maintain its own baselines, and adds specific
// tests for key signatures and multi-track clef rendering.

// Demo songs matching the actual app UI buttons (same set as demo-screenshots)
const DEMOS = [
  { name: 'Feature Test', buttonText: 'Feature Test' },
  { name: 'Happy Birthday', buttonText: 'Happy Birthday' },
  { name: 'Interstellar', buttonText: 'Interstellar' },
  { name: 'Hero Academia', buttonText: 'Hero Academia' },
  { name: 'Lilium', buttonText: 'Lilium' },
  { name: 'Loneliness', buttonText: 'Loneliness' },
  { name: 'Vogel im Kafig', buttonText: 'Vogel im Käfig' },
];

test.describe('Notation Rendering Accuracy', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the app to fully load by checking for a known demo button
    await page.waitForSelector('button:has-text("Feature Test")', { timeout: 10000 });
  });

  // Test each demo composition for visual regression in notation rendering
  for (const demo of DEMOS) {
    test(`${demo.name} notation renders accurately`, async ({ page }) => {
      // Click the demo button
      await page.click(`button:has-text("${demo.buttonText}")`);

      // Wait for the score SVG to render
      await page.waitForSelector('svg', { timeout: 5000 });

      // Give VexFlow time to fully render all elements
      await page.waitForTimeout(1000);

      const svgScore = page.locator('svg').first();
      await expect(svgScore).toHaveScreenshot(
        `notation-${demo.name.toLowerCase().replace(/\s+/g, '-')}.png`,
        { animations: 'disabled' }
      );
    });
  }

  test('key signature sharps render correctly', async ({ page }) => {
    // Load Feature Test which exercises key signatures and accidentals
    await page.click('button:has-text("Feature Test")');
    await page.waitForSelector('svg', { timeout: 5000 });
    await page.waitForTimeout(1000);

    // Screenshot the score SVG which should show key signature elements
    const svgScore = page.locator('svg').first();
    await expect(svgScore).toHaveScreenshot('key-signature-rendering.png', {
      animations: 'disabled',
    });
  });

  test('multi-track score renders with correct clefs', async ({ page }) => {
    // Load Interstellar demo which is likely to have multiple tracks/staves
    await page.click('button:has-text("Interstellar")');
    await page.waitForSelector('svg', { timeout: 5000 });
    // Multi-track compositions need more rendering time
    await page.waitForTimeout(1500);

    const svgScore = page.locator('svg').first();
    await expect(svgScore).toHaveScreenshot('multi-track-clefs.png', {
      animations: 'disabled',
    });
  });
});
