import { useCallback, useState } from 'react';
import type { Section, ArrangementBlock } from 'types';

interface SectionBlockProps {
  block: ArrangementBlock;
  section: Section;
  x: number;
  width: number;
  height: number;
  isSelected: boolean;
  beatWidth: number;
  onClick: () => void;
  onMove: (newX: number) => void;
  onDelete: () => void;
}

export function SectionBlock({
  block,
  section,
  x,
  width,
  height,
  isSelected,
  beatWidth,
  onClick,
  onMove,
  onDelete,
}: SectionBlockProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [dragX, setDragX] = useState(x);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return; // Left click only
    e.stopPropagation();

    setIsDragging(true);
    const startX = e.clientX;
    const startBlockX = x;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      const newX = Math.max(0, startBlockX + delta);
      // Snap to beat grid
      const snappedX = Math.round(newX / beatWidth) * beatWidth;
      setDragX(snappedX);
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      setIsDragging(false);

      const delta = upEvent.clientX - startX;
      const newX = Math.max(0, startBlockX + delta);
      const snappedX = Math.round(newX / beatWidth) * beatWidth;
      onMove(snappedX);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [x, beatWidth, onMove]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onDelete();
    }
  }, [onDelete]);

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onClick();
  }, [onClick]);

  const displayX = isDragging ? dragX : x;

  // Determine text color based on section background
  const textColor = getContrastTextColor(section.color);

  return (
    <div
      className={`section-block ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      style={{
        left: displayX,
        width,
        height,
        backgroundColor: section.color,
      }}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
      tabIndex={isSelected ? 0 : -1}
      role="button"
      aria-label={`Section: ${section.name}`}
      aria-selected={isSelected}
    >
      <span className="section-name" style={{ color: textColor }}>
        {section.name}
      </span>
      {block.transpose !== undefined && block.transpose !== 0 && (
        <span className="section-transpose">
          {block.transpose > 0 ? '+' : ''}{block.transpose}
        </span>
      )}
    </div>
  );
}

/**
 * Calculate contrasting text color (black or white) based on background.
 */
function getContrastTextColor(hexColor: string): string {
  // Remove # if present
  const hex = hexColor.replace('#', '');
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // Calculate luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return luminance > 0.5 ? '#000000' : '#ffffff';
}
