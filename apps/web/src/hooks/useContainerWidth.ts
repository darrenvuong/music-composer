import { useRef, useState, useEffect } from 'react';
import { SCORE_MIN_WIDTH } from '../constants/layout';

/**
 * Hook to track the width of a container element using ResizeObserver.
 * Returns a ref to attach to the container and the current width.
 */
export function useContainerWidth(defaultWidth = SCORE_MIN_WIDTH): {
  containerRef: React.RefObject<HTMLDivElement | null>;
  width: number;
} {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(defaultWidth);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateWidth = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0) {
        setWidth(rect.width);
      }
    };

    // Initial measurement
    updateWidth();

    // Use ResizeObserver for accurate measurements on resize
    const resizeObserver = new ResizeObserver(updateWidth);
    resizeObserver.observe(element);

    return () => resizeObserver.disconnect();
  }, []);

  return { containerRef, width };
}
