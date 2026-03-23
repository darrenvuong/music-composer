/**
 * Programmatic reader/writer for audioConfig.ts constants.
 *
 * Reads and modifies numeric constants in audioConfig files by
 * matching `export const NAME = VALUE` patterns. Safe because each
 * constant is a simple numeric literal on its own line.
 */

import * as fs from 'fs';
import * as path from 'path';

export type ConfigTarget = 'frontend' | 'backend';

const CONFIG_PATHS: Record<ConfigTarget, string> = {
  frontend: path.resolve(__dirname, '../../packages/audio-bridge/src/audioConfig.ts'),
  backend: path.resolve(__dirname, '../../packages/audio-renderer/src/audioConfig.ts'),
};

/**
 * Read a numeric constant from an audioConfig file.
 * Returns null if the constant is not found or is not a simple number.
 */
export function readConfigValue(target: ConfigTarget, constantName: string): number | null {
  const filePath = CONFIG_PATHS[target];
  const content = fs.readFileSync(filePath, 'utf-8');

  const pattern = new RegExp(
    `export\\s+const\\s+${escapeRegex(constantName)}\\s*=\\s*([\\d.\\-]+)`
  );
  const match = content.match(pattern);
  if (!match) return null;

  const value = parseFloat(match[1]);
  return isNaN(value) ? null : value;
}

/**
 * Write a numeric constant to an audioConfig file.
 * Returns true if successful, false if the constant was not found.
 */
export function writeConfigValue(
  target: ConfigTarget,
  constantName: string,
  newValue: number,
): boolean {
  const filePath = CONFIG_PATHS[target];
  const content = fs.readFileSync(filePath, 'utf-8');

  // Match the full `export const NAME = VALUE` line, preserving everything else
  const pattern = new RegExp(
    `(export\\s+const\\s+${escapeRegex(constantName)}\\s*=\\s*)[\\d.\\-]+`
  );

  if (!pattern.test(content)) return false;

  // Format the value: use reasonable precision
  const formatted = Number.isInteger(newValue)
    ? newValue.toString()
    : newValue.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');

  const updated = content.replace(pattern, `$1${formatted}`);
  fs.writeFileSync(filePath, updated);

  return true;
}

/**
 * Read all numeric constants from an audioConfig file.
 * Returns a map of constantName → value.
 */
export function readAllConfigValues(target: ConfigTarget): Record<string, number> {
  const filePath = CONFIG_PATHS[target];
  const content = fs.readFileSync(filePath, 'utf-8');

  const pattern = /export\s+const\s+([A-Z_][A-Z0-9_]*)\s*=\s*([\d.\-]+)/g;
  const result: Record<string, number> = {};

  let match;
  while ((match = pattern.exec(content)) !== null) {
    const value = parseFloat(match[2]);
    if (!isNaN(value)) {
      result[match[1]] = value;
    }
  }

  return result;
}

/**
 * Create a snapshot of current config values for rollback.
 */
export function snapshotConfig(target: ConfigTarget): Record<string, number> {
  return readAllConfigValues(target);
}

/**
 * Restore config values from a snapshot.
 * Only restores values that exist in both the snapshot and the current file.
 */
export function restoreConfig(target: ConfigTarget, snapshot: Record<string, number>): void {
  for (const [name, value] of Object.entries(snapshot)) {
    writeConfigValue(target, name, value);
  }
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
