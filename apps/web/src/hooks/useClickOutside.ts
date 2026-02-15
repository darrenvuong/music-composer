/**
 * Hook to detect clicks outside a referenced element.
 *
 * Uses an AbortController for clean event listener teardown on unmount.
 * Listens on 'mousedown' so the close fires before any focus changes.
 */
import { useEffect, type RefObject } from 'react';

/**
 * Calls `onClose` whenever a mousedown event occurs outside `ref.current`.
 *
 * @param ref   - React ref attached to the container element.
 * @param onClose - Callback invoked when an outside click is detected.
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
): void {
  useEffect(() => {
    const controller = new AbortController();

    const handleMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleMouseDown, {
      signal: controller.signal,
    });

    return () => controller.abort();
  }, [ref, onClose]);
}
