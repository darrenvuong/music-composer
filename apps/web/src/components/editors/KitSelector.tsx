import { getAllDrumKits } from 'music-engine';

interface KitSelectorProps {
  currentKitId: string;
  onKitChange: (kitId: string) => void;
}

export function KitSelector({ currentKitId, onKitChange }: KitSelectorProps) {
  const kits = getAllDrumKits();

  return (
    <select
      value={currentKitId}
      onChange={(e) => onKitChange(e.target.value)}
      className="kit-selector"
    >
      {kits.map((kit) => (
        <option key={kit.id} value={kit.id}>
          {kit.name}
        </option>
      ))}
    </select>
  );
}
