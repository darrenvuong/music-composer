#!/usr/bin/env tsx
/**
 * Manifest-based backend instrument downloader.
 *
 * Reads instruments.json manifest and downloads instrument archives from
 * Cloudflare R2. Uses SHA256 checksums for cache invalidation — only
 * downloads missing or changed instruments.
 *
 * Usage:
 *   npx tsx scripts/download-instruments.ts [--target-dir ./soundfonts] [--instrument salamander]
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as https from 'https';
import * as path from 'path';
import { execSync } from 'child_process';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface InstrumentEntry {
  id: string;
  name: string;
  description: string;
  archive: string;
  /** Number of split parts (0 = single file, >0 = multi-part) */
  parts: number;
  /** SHA256 of the archive. Empty string = not yet uploaded to R2. */
  sha256: string;
  extractDir: string;
  sizeBytes: number;
}

interface InstrumentManifest {
  version: number;
  baseUrl: string;
  instruments: InstrumentEntry[];
}

// ---------------------------------------------------------------------------
// Argument parsing
// ---------------------------------------------------------------------------

function parseArgs(): { targetDir: string; instrumentId: string | null } {
  const args = process.argv.slice(2);
  let targetDir = './soundfonts';
  let instrumentId: string | null = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--target-dir' && args[i + 1]) {
      targetDir = args[i + 1];
      i++;
    } else if (args[i] === '--instrument' && args[i + 1]) {
      instrumentId = args[i + 1];
      i++;
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log('Usage: download-instruments.ts [options]');
      console.log('');
      console.log('Options:');
      console.log('  --target-dir <dir>     Download directory (default: ./soundfonts)');
      console.log('  --instrument <id>      Download specific instrument (default: all)');
      console.log('  --help, -h             Show this help');
      process.exit(0);
    }
  }

  return { targetDir, instrumentId };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function loadManifest(): InstrumentManifest {
  const manifestPath = path.resolve(__dirname, '..', 'instruments.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }
  const raw = fs.readFileSync(manifestPath, 'utf-8');
  return JSON.parse(raw) as InstrumentManifest;
}

function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function readMarkerChecksum(markerPath: string): string | null {
  try {
    return fs.readFileSync(markerPath, 'utf-8').trim();
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------
// Download with progress
// ---------------------------------------------------------------------------

function downloadFile(url: string, destPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(destPath);

    const request = https.get(url, (response) => {
      // Follow redirects
      if (response.statusCode && response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        file.close();
        fs.unlinkSync(destPath);
        downloadFile(response.headers.location, destPath).then(resolve, reject);
        return;
      }

      if (response.statusCode !== 200) {
        file.close();
        fs.unlinkSync(destPath);
        reject(new Error(`Download failed: HTTP ${response.statusCode} from ${url}`));
        return;
      }

      const totalBytes = parseInt(response.headers['content-length'] || '0', 10);
      let downloadedBytes = 0;
      let lastProgressPct = -1;

      response.on('data', (chunk: Buffer) => {
        downloadedBytes += chunk.length;
        if (totalBytes > 0) {
          const pct = Math.floor((downloadedBytes / totalBytes) * 100);
          if (pct !== lastProgressPct && pct % 5 === 0) {
            lastProgressPct = pct;
            process.stdout.write(`\r  Progress: ${formatBytes(downloadedBytes)} / ${formatBytes(totalBytes)} (${pct}%)`);
          }
        } else {
          process.stdout.write(`\r  Downloaded: ${formatBytes(downloadedBytes)}`);
        }
      });

      response.pipe(file);

      file.on('finish', () => {
        file.close();
        process.stdout.write('\n');
        resolve();
      });
    });

    request.on('error', (err) => {
      file.close();
      try { fs.unlinkSync(destPath); } catch { /* ignore */ }
      reject(new Error(`Network error downloading ${url}: ${err.message}`));
    });

    request.setTimeout(300000, () => {
      request.destroy();
      file.close();
      try { fs.unlinkSync(destPath); } catch { /* ignore */ }
      reject(new Error(`Download timeout for ${url}`));
    });
  });
}

// ---------------------------------------------------------------------------
// Extract tar.gz
// ---------------------------------------------------------------------------

function extractTarGz(archivePath: string, targetDir: string): void {
  fs.mkdirSync(targetDir, { recursive: true });
  execSync(`tar -xzf "${archivePath}" -C "${targetDir}"`, {
    stdio: 'pipe',
    timeout: 300000,
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function downloadInstrument(
  instrument: InstrumentEntry,
  baseUrl: string,
  targetDir: string
): Promise<void> {
  // Skip libraries not yet uploaded to R2
  if (!instrument.sha256) {
    console.log(`  SKIP: ${instrument.name} (not yet uploaded to R2 -- sha256 empty)`);
    return;
  }

  const extractPath = path.join(targetDir, instrument.extractDir);
  const markerPath = path.join(extractPath, '.sha256');

  // Check if already downloaded and verified
  if (fs.existsSync(extractPath)) {
    const existingChecksum = readMarkerChecksum(markerPath);
    if (existingChecksum === instrument.sha256) {
      console.log(`  SKIP: ${instrument.name} (already downloaded, checksum matches)`);
      return;
    }
    console.log(`  UPDATE: ${instrument.name} (checksum mismatch, re-downloading)`);
  } else {
    console.log(`  DOWNLOAD: ${instrument.name}`);
  }

  // Ensure target directory exists
  fs.mkdirSync(targetDir, { recursive: true });

  const archivePath = path.join(targetDir, instrument.archive);

  if (instrument.parts > 0) {
    // Multi-part download: download each part and concatenate
    console.log(`  Downloading ${instrument.parts} parts...`);
    if (instrument.sizeBytes > 0) {
      console.log(`  Total size: ${formatBytes(instrument.sizeBytes)}`);
    }

    const partPaths: string[] = [];
    // split creates parts named: archive.partaa, archive.partab, etc.
    for (let i = 0; i < instrument.parts; i++) {
      const suffix = String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
      const partName = `${instrument.archive}.part${suffix}`;
      const partUrl = `${baseUrl}/${partName}`;
      const partPath = path.join(targetDir, partName);

      console.log(`  Part ${i + 1}/${instrument.parts}: ${partName}`);
      await downloadFile(partUrl, partPath);
      partPaths.push(partPath);
    }

    // Concatenate parts
    console.log('  Concatenating parts...');
    const writeStream = fs.createWriteStream(archivePath);
    for (const partPath of partPaths) {
      const data = fs.readFileSync(partPath);
      writeStream.write(data);
    }
    writeStream.end();
    await new Promise<void>((resolve) => writeStream.on('finish', resolve));

    // Clean up parts
    for (const partPath of partPaths) {
      fs.unlinkSync(partPath);
    }
  } else {
    // Single file download
    const archiveUrl = `${baseUrl}/${instrument.archive}`;
    console.log(`  URL: ${archiveUrl}`);
    if (instrument.sizeBytes > 0) {
      console.log(`  Size: ${formatBytes(instrument.sizeBytes)}`);
    }
    await downloadFile(archiveUrl, archivePath);
  }

  // Verify SHA256
  console.log('  Verifying checksum...');
  const actualSha256 = sha256File(archivePath);
  if (actualSha256 !== instrument.sha256) {
    fs.unlinkSync(archivePath);
    throw new Error(
      `Checksum mismatch for ${instrument.name}!\n` +
      `  Expected: ${instrument.sha256}\n` +
      `  Got:      ${actualSha256}\n` +
      'The archive may be corrupted or tampered with.'
    );
  }
  console.log('  Checksum verified.');

  // Extract
  console.log('  Extracting...');
  extractTarGz(archivePath, targetDir);

  // Verify extract directory exists and is non-empty
  if (!fs.existsSync(extractPath)) {
    throw new Error(`Extraction error: ${extractPath} does not exist after extraction`);
  }
  const contents = fs.readdirSync(extractPath);
  if (contents.length === 0) {
    throw new Error(`Extraction error: ${extractPath} is empty after extraction`);
  }

  // Write SHA256 marker
  fs.writeFileSync(markerPath, instrument.sha256 + '\n', 'utf-8');

  // Clean up archive
  fs.unlinkSync(archivePath);

  console.log(`  Done: ${instrument.name}`);
}

async function main(): Promise<void> {
  const { targetDir, instrumentId } = parseArgs();
  const manifest = loadManifest();

  console.log(`Backend Instrument Downloader (manifest v${manifest.version})`);
  console.log(`Target directory: ${path.resolve(targetDir)}`);
  console.log('');

  // Filter instruments if specific one requested
  let instruments = manifest.instruments;
  if (instrumentId) {
    instruments = instruments.filter((i) => i.id === instrumentId);
    if (instruments.length === 0) {
      const available = manifest.instruments.map((i) => i.id).join(', ');
      throw new Error(
        `Instrument "${instrumentId}" not found in manifest.\n` +
        `Available: ${available}`
      );
    }
  }

  console.log(`Instruments to process: ${instruments.length}`);
  console.log('');

  let downloaded = 0;
  let skipped = 0;
  let failed = 0;

  for (const instrument of instruments) {
    try {
      // Skip libraries not yet uploaded to R2
      if (!instrument.sha256) {
        console.log(`  SKIP: ${instrument.name} (not yet uploaded to R2 -- sha256 empty)`);
        skipped++;
        continue;
      }

      const extractPath = path.join(targetDir, instrument.extractDir);
      const markerPath = path.join(extractPath, '.sha256');
      const existingChecksum = readMarkerChecksum(markerPath);

      if (
        fs.existsSync(extractPath) &&
        existingChecksum === instrument.sha256
      ) {
        console.log(`  SKIP: ${instrument.name} (already downloaded, checksum matches)`);
        skipped++;
      } else {
        await downloadInstrument(instrument, manifest.baseUrl, targetDir);
        downloaded++;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  FAILED: ${instrument.name} - ${message}`);
      failed++;
    }
  }

  console.log('');
  console.log('--- Summary ---');
  console.log(`  Downloaded: ${downloaded}`);
  console.log(`  Skipped:    ${skipped}`);
  if (failed > 0) {
    console.log(`  Failed:     ${failed}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
