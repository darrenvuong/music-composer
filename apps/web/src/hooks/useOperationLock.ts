/**
 * Hook that provides a ref-based lock to prevent concurrent async operations.
 *
 * The lock is synchronous (uses `useRef`), so it closes the race window that
 * would exist with `useState`-based guards.  Typical use: defense-in-depth
 * against rapid double-clicks that trigger expensive async work.
 *
 * @example
 * ```tsx
 * // Basic usage
 * const { withLock } = useOperationLock();
 * const handleSave = () => withLock(async () => { await save(); });
 *
 * // With cooldown to prevent rapid re-triggers
 * const { withLock } = useOperationLock({ cooldownMs: 500 });
 * const handleExport = () => withLock(async () => { await exportPdf(); });
 * ```
 *
 * @param options.cooldownMs - Optional minimum time (ms) between successive
 *   operations. Defaults to 0 (no cooldown). Useful for preventing
 *   double-click issues where the first operation completes very quickly.
 */
import { useRef, useCallback } from 'react';

interface UseOperationLockOptions {
  /** Minimum time (ms) between successive operations. Defaults to 0. */
  cooldownMs?: number;
}

interface UseOperationLockReturn {
  /** Returns `true` when an operation is already in progress. */
  isLocked: () => boolean;
  /**
   * Executes `fn` only when the lock is free and any cooldown has elapsed.
   * While `fn` is running the lock is held; it is released in a `finally`
   * block regardless of success or failure.
   *
   * @returns The value returned by `fn`, or `undefined` if the lock was held
   *   or the cooldown had not elapsed.
   */
  withLock: <T>(fn: () => Promise<T>) => Promise<T | undefined>;
}

export function useOperationLock(
  options: UseOperationLockOptions = {},
): UseOperationLockReturn {
  const { cooldownMs = 0 } = options;

  const lockRef = useRef(false);
  const lastOperationTimeRef = useRef(0);

  const isLocked = useCallback(() => lockRef.current, []);

  const withLock = useCallback(async <T>(fn: () => Promise<T>): Promise<T | undefined> => {
    const now = Date.now();
    if (lockRef.current) return undefined;
    if (cooldownMs > 0 && now - lastOperationTimeRef.current < cooldownMs) {
      return undefined;
    }

    lockRef.current = true;
    lastOperationTimeRef.current = now;
    try {
      return await fn();
    } finally {
      lockRef.current = false;
    }
  }, [cooldownMs]);

  return { isLocked, withLock };
}
