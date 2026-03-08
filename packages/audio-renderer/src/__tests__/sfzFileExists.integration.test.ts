/**
 * Integration test: verify every instrument mapping points to an SFZ file
 * that actually exists on disk.
 *
 * Requires soundfonts to be downloaded first:
 *   cd apps/backend && npx tsx scripts/download-instruments.ts
 */

import * as fs from 'fs';
import * as path from 'path';
import { BACKEND_INSTRUMENT_MAP } from '../instrumentMapping';

// The soundfonts directory lives in apps/backend/soundfonts relative to repo root.
// From this test file: __tests__ -> src -> audio-renderer -> packages -> repo root -> apps/backend/soundfonts
const SOUNDFONTS_DIR = path.resolve(
  __dirname,
  '..', '..', '..', '..', 'apps', 'backend', 'soundfonts'
);

const entries = Object.entries(BACKEND_INSTRUMENT_MAP);

describe('SFZ files exist on disk', () => {
  it('soundfonts directory exists', () => {
    expect(fs.existsSync(SOUNDFONTS_DIR)).toBe(true);
  });

  it.each(entries)(
    '%s → %s',
    (instrumentId, mapping) => {
      const sfzPath = path.join(SOUNDFONTS_DIR, mapping.sfzRelativePath);
      const exists = fs.existsSync(sfzPath);
      if (!exists) {
        throw new Error(
          `SFZ file missing for "${instrumentId}":\n` +
          `  Expected: ${sfzPath}\n` +
          `  Library:  ${mapping.library}\n` +
          `  Hint: run \`cd apps/backend && npx tsx scripts/download-instruments.ts --instrument ${mapping.library}\``
        );
      }
    }
  );
});
