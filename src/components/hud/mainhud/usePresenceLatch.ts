import { useEffect, useRef, useState } from 'react';

export interface PresenceLatchResult<T> {
  /** Whether the element should remain mounted (true during active OR exiting phase). */
  mounted: boolean;
  /** True while playing the exit animation before unmounting. */
  isExiting: boolean;
  /** Last non-null value latched so exit animations keep rendering valid content. */
  value: T | null;
}

/**
 * Lightweight, weak-machine-safe mount/exit latch.
 * - Zero extra renders while active (even if `activeValue` is a new object per render).
 * - Zero timers while idle or active; schedules a single setTimeout only during the
 *   brief exit animation window before unmounting.
 * - Never unmounts for a frame on the true -> false transition.
 */
export function usePresenceLatch<T>(
  activeValue: T | null,
  exitDurationMs: number,
): PresenceLatchResult<T> {
  const isActive = activeValue !== null;
  const lastValueRef = useRef<T | null>(activeValue);
  if (activeValue !== null) {
    lastValueRef.current = activeValue;
  }

  const [isExiting, setIsExiting] = useState(false);
  const prevActiveRef = useRef(isActive);

  // Immediately keep mounted and enter exit phase on the exact render isActive flips false
  const justDeactivated = !isActive && prevActiveRef.current && lastValueRef.current !== null;

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = isActive;

    if (isActive) {
      setIsExiting(false);
      return;
    }

    if (wasActive && lastValueRef.current !== null) {
      setIsExiting(true);
      const id = window.setTimeout(() => {
        lastValueRef.current = null;
        setIsExiting(false);
      }, exitDurationMs);
      return () => window.clearTimeout(id);
    }
  }, [isActive, exitDurationMs]);

  const exitingNow = (!isActive && isExiting) || justDeactivated;
  const mounted = isActive || (exitingNow && lastValueRef.current !== null);

  return {
    mounted,
    isExiting: exitingNow && lastValueRef.current !== null,
    value: isActive ? activeValue : lastValueRef.current,
  };
}
