/**
 * KitSelector Component
 *
 * A dropdown selector for choosing drum kits in the DrumSequencer.
 * Displays all available kits from the music-engine registry.
 *
 * Usage:
 * ```tsx
 * <KitSelector
 *   currentKitId={pattern.kitId}
 *   onKitChange={(kitId) => updatePattern({ ...pattern, kitId })}
 * />
 * ```
 */

import { getAllDrumKits } from 'music-engine';

/**
 * Props for the KitSelector component.
 */
interface KitSelectorProps {
  /** ID of the currently selected drum kit */
  currentKitId: string;
  /** Callback fired when user selects a different kit */
  onKitChange: (kitId: string) => void;
}

/**
 * Dropdown selector for drum kits.
 * Shows kit name for each available kit (acoustic, electronic, etc.)
 */
export function KitSelector({ currentKitId, onKitChange }: KitSelectorProps) {
  const kits = getAllDrumKits();

  return (
    <select
      value={currentKitId}
      onChange={(e) => onKitChange(e.target.value)}
      className="kit-selector"
      aria-label="Select drum kit"
    >
      {kits.map((kit) => (
        <option key={kit.id} value={kit.id}>
          {kit.name}
        </option>
      ))}
    </select>
  );
}
