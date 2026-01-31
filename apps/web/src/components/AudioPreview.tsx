/**
 * Audio preview component with play/pause, time display, and download button.
 */

import { useRef, useState } from 'react';
import './AudioPreview.css';

interface AudioPreviewProps {
  src: string;
  onDownload: () => void;
  format: 'mp3' | 'wav';
}

export function AudioPreview({ src, onDownload, format }: AudioPreviewProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
      } else {
        audioRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="audio-preview">
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onEnded={() => setIsPlaying(false)}
      />

      <div className="audio-preview-controls">
        <button onClick={togglePlay} className="audio-preview-play-btn">
          {isPlaying ? '\u23F8' : '\u25B6'}
        </button>
        <span className="audio-preview-time">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        <button onClick={onDownload} className="audio-preview-download-btn">
          Download {format.toUpperCase()}
        </button>
      </div>
    </div>
  );
}

export default AudioPreview;
