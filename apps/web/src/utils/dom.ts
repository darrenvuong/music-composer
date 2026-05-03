/**
 * Returns true if the given element accepts keyboard text input
 * (INPUT, TEXTAREA, or any contenteditable host). Use this to skip
 * global keyboard shortcuts when the user is typing into a field.
 */
export function isEditableTarget(target: Element | null): boolean {
  if (!target) return false;
  if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return true;
  return (target as HTMLElement).isContentEditable === true;
}
