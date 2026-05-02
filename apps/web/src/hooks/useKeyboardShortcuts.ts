import { useEffect, useRef } from 'react';
import { undo, redo } from 'music-engine';

interface KeyboardShortcutActions {
  selectedElementId: string | null;
  onPitchShift: (direction: 1 | -1) => void;
  onCopy: () => void;
  onPaste: () => void;
  onDelete: () => void;
}

/**
 * Keyboard shortcuts for the notation editor.
 * Handles undo/redo, copy/paste, arrow key pitch editing, and delete.
 */
export function useKeyboardShortcuts({
  selectedElementId,
  onPitchShift,
  onCopy,
  onPaste,
  onDelete,
}: KeyboardShortcutActions) {
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current = new AbortController();

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept when typing in input/textarea
      const active = document.activeElement;
      const isEditable = active?.tagName === 'INPUT' ||
                         active?.tagName === 'TEXTAREA' ||
                         (active as HTMLElement)?.isContentEditable;
      if (isEditable) return;

      // Undo/redo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      }
      // Copy (Ctrl+C)
      else if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        e.preventDefault();
        onCopy();
      }
      // Paste (Ctrl+V)
      else if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault();
        onPaste();
      }
      // Arrow keys for pitch editing (when element is selected)
      // Shift+Arrow is reserved for octave shift in useKeyboardNoteEntry
      else if (e.key === 'ArrowUp' && !e.shiftKey && selectedElementId) {
        e.preventDefault();
        onPitchShift(1);
      } else if (e.key === 'ArrowDown' && !e.shiftKey && selectedElementId) {
        e.preventDefault();
        onPitchShift(-1);
      }
      // Delete/Backspace to remove selected note
      else if ((e.key === 'Backspace' || e.key === 'Delete') && selectedElementId) {
        e.preventDefault();
        onDelete();
      }
    };

    window.addEventListener('keydown', handleKeyDown, {
      signal: abortRef.current.signal
    });

    return () => {
      abortRef.current?.abort();
    };
  }, [selectedElementId, onPitchShift, onCopy, onPaste, onDelete]);
}
