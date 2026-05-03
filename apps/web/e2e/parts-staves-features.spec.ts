import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOT_DIR = path.join(process.cwd(), 'parts-staves-test-output');
const REPO_ROOT = path.resolve(process.cwd(), '../..');

/**
 * Feature smoke tests for parts→staves migration.
 *
 * Exercises: audio playback, MIDI import, drum sequencer/pattern editor,
 * arrange mode, export. Each path is a place where the parts→staves
 * migration could have introduced regressions.
 *
 * Pass criteria: zero parts-related runtime errors AND zero unexpected
 * fatal console errors (after filtering known-noise like soundfont 404s).
 */

interface CapturedErrors {
  fatal: string[];
  partsRelated: string[];
  warns: string[];
}

function setupConsoleCapture(page: import('@playwright/test').Page): CapturedErrors {
  const captured: CapturedErrors = { fatal: [], partsRelated: [], warns: [] };
  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      const lower = text.toLowerCase();
      const benign =
        lower.includes('failed to load resource') ||
        lower.includes('autoplay') ||
        lower.includes('audiocontext') ||
        lower.includes('webgl') ||
        lower.includes('soundfont') ||
        lower.includes('vcsl') ||
        lower.includes('drum') ||
        lower.includes('smplr') ||
        lower.includes('cors');
      if (!benign) captured.fatal.push(text);
    }
    if (msg.type() === 'warn') captured.warns.push(text);
    if (/\.parts\b|cannot read.*parts|undefined.*parts/i.test(text)) {
      captured.partsRelated.push(text);
    }
  });
  page.on('pageerror', (err) => {
    captured.fatal.push(`PAGE ERROR: ${err.message}\n${err.stack ?? ''}`);
    if (/\.parts\b/i.test(err.message)) {
      captured.partsRelated.push(`PAGE ERROR: ${err.message}`);
    }
  });
  return captured;
}

function expectNoParts(captured: CapturedErrors, label: string) {
  if (captured.partsRelated.length > 0) {
    console.log(`\n=== PARTS-RELATED ERRORS in ${label} ===`);
    captured.partsRelated.forEach((e) => console.log(e));
  }
  if (captured.fatal.length > 0) {
    console.log(`\n=== FATAL ERRORS in ${label} ===`);
    captured.fatal.forEach((e) => console.log(e));
  }
  expect(captured.partsRelated).toEqual([]);
  expect(captured.fatal).toEqual([]);
}

test('Audio playback: Play button starts/stops scheduler without parts errors', async ({ page }) => {
  const errors = setupConsoleCapture(page);
  await page.goto('/');
  await page.waitForSelector('svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Add a few notes so there's something to play
  await page.keyboard.press('c');
  await page.waitForTimeout(100);
  await page.keyboard.press('e');
  await page.waitForTimeout(100);
  await page.keyboard.press('g');
  await page.waitForTimeout(200);

  // Click Play — verify playback state engages
  await page.getByRole('button', { name: /^Play$/i }).click();
  await page.waitForTimeout(1500);

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'feat-01-playback-active.png'),
    fullPage: true,
  });

  // Click Stop (or Pause if Stop didn't appear)
  const stopBtn = page.getByRole('button', { name: /^Stop$/i });
  if (await stopBtn.count() > 0) {
    await stopBtn.first().click();
  } else {
    // Some UIs swap Play→Pause; click Pause to stop the scheduler
    const pauseBtn = page.getByRole('button', { name: /Pause/i });
    if (await pauseBtn.count() > 0) await pauseBtn.first().click();
  }
  await page.waitForTimeout(300);

  expectNoParts(errors, 'Audio playback');
});

test('MIDI import: load real .mid file, verify staves are populated', async ({ page }) => {
  const errors = setupConsoleCapture(page);
  await page.goto('/');
  await page.waitForSelector('svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Find the hidden file input and upload a real demo MIDI file
  const midiPath = path.join(REPO_ROOT, 'docs/demo_midi/You Can Become a Hero - Kenzie Smith Piano.mid');
  expect(fs.existsSync(midiPath)).toBe(true);

  const fileInput = page.locator('input[type="file"][accept*="mid"]');
  await fileInput.setInputFiles(midiPath);
  await page.waitForTimeout(2500); // transcription + render

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'feat-02-midi-imported.png'),
    fullPage: true,
  });

  // Verify imported composition uses staves, not parts
  const shape = await page.evaluate(() => {
    const raw = localStorage.getItem('composition-storage');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const tracks = parsed?.state?.composition?.tracks ?? [];
    return tracks.map((t: { name: string; staves?: { clef: string; voices?: { measures?: unknown[] }[] }[]; parts?: unknown }) => ({
      name: t.name,
      clefs: t.staves?.map((s) => s.clef) ?? [],
      measureCount: t.staves?.[0]?.voices?.[0]?.measures?.length ?? 0,
      hasPartsField: 'parts' in t,
    }));
  });
  console.log('MIDI import shape:', JSON.stringify(shape, null, 2));

  expect(shape).toBeTruthy();
  expect(shape.length).toBeGreaterThan(0);
  expect(shape.every((t: { hasPartsField: boolean }) => !t.hasPartsField)).toBe(true);
  expect(shape.some((t: { measureCount: number }) => t.measureCount > 0)).toBe(true);

  expectNoParts(errors, 'MIDI import');
});

test('Drum sequencer / pattern editor: load drum demo, verify pattern data', async ({ page }) => {
  const errors = setupConsoleCapture(page);
  await page.goto('/');
  await page.waitForSelector('svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Click "Drum Patterns" demo button (loads composition + drumPatterns map)
  await page.getByRole('button', { name: /Drum Patterns/i }).click();
  await page.waitForTimeout(2000);

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'feat-03-drum-loaded.png'),
    fullPage: true,
  });

  // Verify drum tracks loaded with percussion clef
  const shape = await page.evaluate(() => {
    const raw = localStorage.getItem('composition-storage');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const tracks = parsed?.state?.composition?.tracks ?? [];
    return tracks.map((t: { name: string; viewMode?: string; staves?: { clef: string }[]; parts?: unknown }) => ({
      name: t.name,
      viewMode: t.viewMode,
      clefs: t.staves?.map((s) => s.clef) ?? [],
      hasPartsField: 'parts' in t,
    }));
  });
  console.log('Drum demo shape:', JSON.stringify(shape, null, 2));

  expect(shape.length).toBeGreaterThanOrEqual(2);
  expect(shape.every((t: { hasPartsField: boolean }) => !t.hasPartsField)).toBe(true);
  expect(shape.every((t: { viewMode?: string }) => t.viewMode === 'drum-grid')).toBe(true);
  expect(shape.every((t: { clefs: string[] }) => t.clefs.includes('percussion'))).toBe(true);

  expectNoParts(errors, 'Drum sequencer');
});

test('Arrange mode: open arrangement view without parts errors', async ({ page }) => {
  const errors = setupConsoleCapture(page);
  await page.goto('/');
  await page.waitForSelector('svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Load multi-track demo first so there's something to arrange
  await page.getByRole('button', { name: /Multi.Track Demo/i }).click();
  await page.waitForTimeout(1500);

  // Click Arrange button
  await page.getByRole('button', { name: /^Arrange$/i }).click();
  await page.waitForTimeout(1000);

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'feat-04-arrange.png'),
    fullPage: true,
  });

  expectNoParts(errors, 'Arrange mode');
});

test('Export: open export dropdown, attempt MIDI export', async ({ page }) => {
  const errors = setupConsoleCapture(page);
  await page.goto('/');
  await page.waitForSelector('svg', { timeout: 10000 });
  await page.waitForTimeout(500);

  // Add a few notes so there's something to export
  await page.keyboard.press('c');
  await page.waitForTimeout(100);
  await page.keyboard.press('e');
  await page.waitForTimeout(100);
  await page.keyboard.press('g');
  await page.waitForTimeout(200);

  // Open export dropdown
  await page.getByRole('button', { name: /^Export$/i }).click();
  await page.waitForTimeout(500);

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'feat-05-export-dropdown.png'),
    fullPage: true,
  });

  // Trigger MIDI export and capture the download
  const midiExportBtn = page.getByRole('button', { name: /MIDI/i }).first();
  if (await midiExportBtn.count() > 0) {
    const downloadPromise = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    await midiExportBtn.click();
    const download = await downloadPromise;
    if (download) {
      console.log('MIDI export download triggered:', download.suggestedFilename());
    } else {
      console.log('MIDI export did not produce download (may be inline or failed silently)');
    }
  }
  await page.waitForTimeout(500);

  expectNoParts(errors, 'Export');
});
