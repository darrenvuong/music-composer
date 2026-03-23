/**
 * Audio preview component with play/pause, seekable progress bar,
 * time display, and download button.
 */

import { useRef, useState, useCallback, type MouseEvent } from 'react';
import './AudioPreview.css';

interface AudioPreviewProps {
  src: string;
  onDownload: () => void;
  format: string;
}

export function AudioPreview({ src, onDownload, format }: AudioPreviewProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const seekBarRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);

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
    if (!isFinite(seconds) || isNaN(seconds)) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const seekToPosition = useCallback((clientX: number) => {
    if (!seekBarRef.current || !audioRef.current || duration === 0) return;
    const rect = seekBarRef.current.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const newTime = fraction * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  }, [duration]);

  const handleSeekMouseDown = (e: MouseEvent) => {
    setIsSeeking(true);
    seekToPosition(e.clientX);

    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      seekToPosition(moveEvent.clientX);
    };
    const handleMouseUp = () => {
      setIsSeeking(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="audio-preview">
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={(e) => {
          if (!isSeeking) setCurrentTime(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (isFinite(d)) {
            setDuration(d);
          } else {
            // Chrome bug: MediaRecorder WebM blobs report Infinity duration.
            // Seeking to a large value forces the browser to resolve it.
            const audio = e.currentTarget;
            audio.currentTime = 1e10;
            audio.addEventListener('timeupdate', function resolve() {
              audio.removeEventListener('timeupdate', resolve);
              setDuration(audio.duration);
              audio.currentTime = 0;
            });
          }
        }}
        onEnded={() => setIsPlaying(false)}
      />

      <div
        ref={seekBarRef}
        className="audio-preview-seekbar"
        onMouseDown={handleSeekMouseDown}
        role="slider"
        aria-label="Seek audio position"
        aria-valuemin={0}
        aria-valuemax={Math.floor(duration)}
        aria-valuenow={Math.floor(currentTime)}
        aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (!audioRef.current || duration === 0) return;
          const step = e.shiftKey ? 10 : 5;
          if (e.key === 'ArrowRight') {
            const t = Math.min(duration, currentTime + step);
            audioRef.current.currentTime = t;
            setCurrentTime(t);
          } else if (e.key === 'ArrowLeft') {
            const t = Math.max(0, currentTime - step);
            audioRef.current.currentTime = t;
            setCurrentTime(t);
          }
        }}
      >
        <div className="audio-preview-seekbar-track">
          <div
            className="audio-preview-seekbar-fill"
            style={{ width: `${progress}%` }}
          />
          <div
            className="audio-preview-seekbar-thumb"
            style={{ left: `${progress}%` }}
          />
        </div>
      </div>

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
