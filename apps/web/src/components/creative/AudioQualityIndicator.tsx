import type { AudioQualityRating } from 'creative-input';
import './AudioQualityIndicator.css';

interface AudioQualityIndicatorProps {
  /** Quality level */
  quality: AudioQualityRating;
  /** Optional message to display */
  message?: string;
  /** Whether to show the message (default true) */
  showMessage?: boolean;
  /** Size of the indicator (default 'medium') */
  size?: 'small' | 'medium' | 'large';
}

/**
 * Visual indicator for audio quality level.
 * Shows a colored dot with optional message.
 */
export function AudioQualityIndicator({
  quality,
  message,
  showMessage = true,
  size = 'medium',
}: AudioQualityIndicatorProps) {
  return (
    <div className={`quality-indicator quality-${quality} size-${size}`}>
      <div className="quality-dot" />
      {showMessage && message && (
        <span className="quality-message">{message}</span>
      )}
    </div>
  );
}
