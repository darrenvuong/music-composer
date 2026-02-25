#!/usr/bin/env tsx
/**
 * Verify all backend instrument archives are accessible on R2.
 *
 * Does HTTP HEAD requests only (no downloads). Checks:
 * - Every archive (single-file or each split part) returns HTTP 200
 * - Content-Length matches expected sizeBytes (single-file only)
 * - instruments.json has no empty sha256 values
 *
 * Usage:
 *   npx tsx scripts/verify-r2-instruments.ts
 */

import * as https from 'https';
import * as path from 'path';
import * as fs from 'fs';

interface InstrumentEntry {
  id: string;
  name: string;
  archive: string;
  parts: number;
  sha256: string;
  sizeBytes: number;
}

interface InstrumentManifest {
  version: number;
  baseUrl: string;
  instruments: InstrumentEntry[];
}

function loadManifest(): InstrumentManifest {
  const manifestPath = path.resolve(__dirname, '..', 'instruments.json');
  return JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
}

function headRequest(url: string): Promise<{ status: number; contentLength: number }> {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'HEAD' }, (res) => {
      resolve({
        status: res.statusCode ?? 0,
        contentLength: parseInt(res.headers['content-length'] || '0', 10),
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('Timeout'));
    });
    req.end();
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${(bytes / 1073741824).toFixed(2)} GB`;
}

async function main() {
  const manifest = loadManifest();
  console.log(`Verifying ${manifest.instruments.length} instruments on R2...`);
  console.log(`Base URL: ${manifest.baseUrl}`);
  console.log('');

  let passed = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const inst of manifest.instruments) {
    // Check manifest completeness
    if (!inst.sha256) {
      console.log(`  FAIL  ${inst.id} — missing sha256 in manifest`);
      errors.push(`${inst.id}: missing sha256`);
      failed++;
      continue;
    }

    if (inst.parts > 0) {
      // Multi-part: check each part
      let allPartsOk = true;
      let totalSize = 0;

      for (let i = 0; i < inst.parts; i++) {
        const suffix = String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26));
        const partName = `${inst.archive}.part${suffix}`;
        const url = `${manifest.baseUrl}/${partName}`;

        try {
          const { status, contentLength } = await headRequest(url);
          if (status !== 200) {
            allPartsOk = false;
            errors.push(`${inst.id}: part ${partName} returned HTTP ${status}`);
          }
          totalSize += contentLength;
        } catch (err) {
          allPartsOk = false;
          errors.push(`${inst.id}: part ${partName} — ${err instanceof Error ? err.message : err}`);
        }
      }

      if (allPartsOk) {
        const sizeMatch = Math.abs(totalSize - inst.sizeBytes) < 1024;
        const sizeNote = sizeMatch ? '' : ` (size mismatch: got ${formatBytes(totalSize)}, expected ${formatBytes(inst.sizeBytes)})`;
        console.log(`  OK    ${inst.id} — ${inst.parts} parts, ${formatBytes(totalSize)}${sizeNote}`);
        passed++;
      } else {
        console.log(`  FAIL  ${inst.id} — some parts inaccessible`);
        failed++;
      }
    } else {
      // Single file
      const url = `${manifest.baseUrl}/${inst.archive}`;
      try {
        const { status, contentLength } = await headRequest(url);
        if (status === 200) {
          const sizeMatch = contentLength === inst.sizeBytes;
          const sizeNote = sizeMatch ? '' : ` (size mismatch: got ${formatBytes(contentLength)}, expected ${formatBytes(inst.sizeBytes)})`;
          console.log(`  OK    ${inst.id} — ${formatBytes(contentLength)}${sizeNote}`);
          passed++;
        } else {
          console.log(`  FAIL  ${inst.id} — HTTP ${status}`);
          errors.push(`${inst.id}: HTTP ${status}`);
          failed++;
        }
      } catch (err) {
        console.log(`  FAIL  ${inst.id} — ${err instanceof Error ? err.message : err}`);
        errors.push(`${inst.id}: ${err instanceof Error ? err.message : err}`);
        failed++;
      }
    }
  }

  console.log('');
  console.log(`--- Results ---`);
  console.log(`  Passed: ${passed}/${manifest.instruments.length}`);
  if (failed > 0) {
    console.log(`  Failed: ${failed}`);
    console.log('');
    console.log('Errors:');
    errors.forEach((e) => console.log(`  - ${e}`));
    process.exit(1);
  } else {
    console.log('  All instruments accessible on R2.');
  }
}

main().catch((err) => {
  console.error('Fatal:', err instanceof Error ? err.message : err);
  process.exit(1);
});
