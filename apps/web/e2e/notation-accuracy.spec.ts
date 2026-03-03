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
  { name: 'Feature Test', label: 'Feature Test' },
  { name: 'Happy Birthday', label: 'Happy Birthday' },
  { name: 'Interstellar', label: 'Interstellar - Main Theme' },
  { name: 'Hero Academia', label: 'You Can Become a Hero' },
  { name: 'Lilium', label: 'Lilium' },
  { name: 'Loneliness', label: 'Loneliness' },
  { name: 'Vogel im Kafig', label: 'Vogel im Käfig' },
];

test.describe('Notation Rendering Accuracy', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    // Wait for the demo song dropdown to load
    await page.waitForSelector('select[title="Load a demo song"]', { timeout: 30000 });
  });

  // Test each demo composition for visual regression in notation rendering
  for (const demo of DEMOS) {
    test(`${demo.name} notation renders accurately`, async ({ page }) => {
      // Select the demo from the dropdown
      await page.selectOption('select', { label: demo.label });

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
    await page.selectOption('select', { label: 'Feature Test' });
    await page.waitForSelector('svg', { timeout: 5000 });
    await page.waitForTimeout(1000);

    // Screenshot the score SVG which should show key signature elements
    const svgScore = page.locator('svg').first();
    await expect(svgScore).toHaveScreenshot('key-signature-rendering.png', {
      animations: 'disabled',
    });
  });

  test('multi-track score renders with correct clefs', async ({ page }) => {
    // Load Interstellar demo which has multiple tracks/staves
    await page.selectOption('select', { label: 'Interstellar - Main Theme' });
    await page.waitForSelector('svg', { timeout: 5000 });
    // Multi-track compositions need more rendering time
    await page.waitForTimeout(1500);

    const svgScore = page.locator('svg').first();
    await expect(svgScore).toHaveScreenshot('multi-track-clefs.png', {
      animations: 'disabled',
    });
  });
});
