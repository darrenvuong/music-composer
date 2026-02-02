# Phase 7.4: Bug Analysis

**Analyzed:** 2026-02-02
**Source:** Codebase analysis of apps/web/src/components/ and apps/web/src/hooks/
**Total Issues:** 29 (14 high, 15 medium)

---

## Summary by Category

| Category | High | Medium | Total |
|----------|------|--------|-------|
| Race Conditions & State | 6 | 0 | 6 |
| User Input Edge Cases | 3 | 3 | 6 |
| Error Handling Gaps | 3 | 4 | 7 |
| Loading State Issues | 2 | 2 | 4 |
| Memory Leaks & Cleanup | 3 | 3 | 6 |
| **TOTAL** | **14** | **12** | **29** |

---

## HIGH SEVERITY BUGS

### 1. Race Condition in Instrument Loading
**File:** `hooks/usePlaybackState.ts:43-55`
**What:** `changeInstrument` callback has race condition with `isInstrumentLoading` check
**Scenario:** User rapidly clicks different instruments while loading
**Impact:** Multiple concurrent instrument load requests, potential state corruption
**Fix:** Add loading lock or queue, disable button during load

### 2. Async State Updates After Unmount
**File:** `hooks/useAudio.ts:179-207`
**What:** `playComposition` callback has no unmount protection
**Scenario:** User starts playback and immediately navigates away
**Impact:** Memory leak warnings, setState on unmounted component
**Fix:** Add abort signal, check mounted state before setState

### 3. Race Condition in Play/Pause/Stop
**File:** `components/NotationEditor.tsx:550-568`
**What:** `handlePlayPause` has no protection against rapid clicks
**Scenario:** User double-clicks play button rapidly
**Impact:** `isPlaying` and `isPaused` out of sync, multiple `playComposition` calls stack up
**Fix:** Add operation lock, disable button during state transition

### 4. Keyboard Shortcuts Fire During Text Input
**File:** `components/creative/PianoKeyboard.tsx:214-237`
**What:** Keyboard listener doesn't check if focused on editable field
**Scenario:** User types in text field - letters 'a', 's', 'd' trigger piano notes
**Impact:** Notes play while typing, unexpected behavior
**Fix:** Check `document.activeElement` is not input/textarea before handling

### 5. Animation Frame Queue Buildup
**File:** `hooks/usePitchDetection.ts:105-211`
**What:** `requestAnimationFrame` can queue multiple times before cancellation
**Scenario:** Multiple state changes trigger `analyzePitch` rapidly
**Impact:** Multiple animation frames running simultaneously, performance degradation
**Fix:** Track frame ID, cancel previous before requesting new

### 6. Global Keyboard Listener Leak
**File:** `components/NotationEditor.tsx:237-263`
**What:** Keyboard event listener never unsubscribed properly
**Scenario:** Component unmounts while user is holding a key
**Impact:** Listener persists, shortcuts still fire after unmount
**Fix:** Return cleanup function from useEffect, track key state

### 7. URL Object Leak in Export Error Path
**File:** `hooks/useExport.ts:84-111`
**What:** If `fetchWithProgress` throws after blob URL created, URL never revoked
**Scenario:** Network error during audio export after blob is created
**Impact:** Each failed export leaks a URL object, memory grows
**Fix:** Track URL, revoke in catch block

### 8. No Loading State During Initialization
**File:** `components/NotationEditor.tsx:725-727`
**What:** Shows "Initializing..." indefinitely if initialization fails
**Scenario:** Large composition file takes long time or hangs
**Impact:** User has no way to know if app is stuck
**Fix:** Add timeout, show error state after threshold

### 9. Track Panel Loading State Inconsistency
**File:** `components/TrackPanel.tsx:36-61`
**What:** `loadingInstruments` Set and `isInstrumentLoading()` can disagree
**Scenario:** Rapid add-track-cancel-add-track clicks
**Impact:** Button stays disabled forever if state update fails
**Fix:** Single source of truth for loading state

### 10. Piano Keyboard Listener Dependency Issue
**File:** `components/creative/PianoKeyboard.tsx:195-253`
**What:** `handleKeyDown` captures many dependencies, complex cleanup
**Scenario:** User resizes window while holding piano key
**Impact:** Old listener remains, multiple handlers fire
**Fix:** Stable callback refs, explicit cleanup

### 11. Duplicate Note Detection Precision
**File:** `components/creative/HummingRecorder.tsx:87-98`
**What:** Duplicate note detection uses exact pitch comparison
**Scenario:** Floating-point precision causes C4 vs C4.000001 to be different
**Impact:** Duplicate callbacks for same note, `lastPitchRef` never cleared
**Fix:** Use pitch comparison with tolerance, clear ref on unmount

### 12. Export Dropdown Outside Click Leak
**File:** `components/ExportDropdown.tsx:35-43`
**What:** Event listener for outside click never cleans up on unmount
**Scenario:** Component unmounts while dropdown is open
**Impact:** Listener fires on unmounted component
**Fix:** Cleanup listener in useEffect return

### 13. MIDI Import Uses alert()
**File:** `components/NotationEditor.tsx:690-723`
**What:** MIDI import error uses `alert()` with `console.error`, no error state
**Scenario:** Invalid MIDI file imported
**Impact:** Poor UX, user sees only "Failed to import" with no details
**Fix:** Use toast notification, set error state

### 14. Microphone Permission Denial No Retry
**File:** `hooks/usePitchDetection.ts:217-267`
**What:** If user denies mic access, no retry mechanism
**Scenario:** User denies microphone, then wants to use humming
**Impact:** Must reload page to try again
**Fix:** Add retry button, clear error state

---

## MEDIUM SEVERITY BUGS

### 15. No Error States for Composition Operations
**File:** `components/NotationEditor.tsx:43-122`
**What:** `setComposition`, `updateTimeSignature`, etc. have no error UI
**Scenario:** Network error during composition save
**Impact:** Silent failures, user doesn't know save failed
**Fix:** Add error state, show toast on failure

### 16. Initialization Error Shows Forever
**File:** `components/NotationEditor.tsx:171-188`
**What:** If `createComposition` throws, shows "Initializing..." forever
**Scenario:** Out of memory during composition creation
**Impact:** User stuck on loading screen
**Fix:** Wrap in try-catch, show error fallback

### 17. Tempo Input No Visual Feedback
**File:** `components/EditingPanel.tsx:265-279`
**What:** No visual feedback when typing out-of-range values
**Scenario:** User types "999" in tempo field - clamped silently
**Impact:** User doesn't realize change was clamped
**Fix:** Show validation feedback, highlight invalid

### 18. BPM Estimate Jumps During Recording
**File:** `hooks/useRhythmTap.ts:74-76`
**What:** BPM calculation can change mid-recording if auto-estimation enabled
**Scenario:** Adding more taps changes estimated BPM, durations recalculate
**Impact:** Durations shift unexpectedly during recording
**Fix:** Lock BPM once recording starts, or use final estimate only

### 19. clearPreview Stale URL Reference
**File:** `hooks/useExport.ts:122-127`
**What:** `clearPreview` might revoke different URL if state changed
**Scenario:** Rapid export attempts with different formats
**Impact:** Previous previews cleared while still needed
**Fix:** Capture URL in closure, track revocation state

### 20. Audio Context Close Can Throw
**File:** `hooks/usePitchDetection.ts:286-289`
**What:** `audioContextRef.current.close()` might throw if already closed
**Scenario:** State changes trigger stop while context is closing
**Impact:** Unhandled rejection
**Fix:** Wrap in try-catch, check state before close

### 21. Fire-and-Forget Promise in playNote
**File:** `hooks/useAudio.ts:72-104`
**What:** `ensureAudioReady().then()` returns promise with no `.catch()`
**Scenario:** Audio initialization fails asynchronously
**Impact:** Error silently swallowed
**Fix:** Add catch block, log or surface error

### 22. Click Handler Bounds Not Checked
**File:** `components/ScoreView.tsx:269-302`
**What:** Click coordinates not bounds-checked safely
**Scenario:** Clicking outside stave area
**Impact:** Could return negative or invalid coordinates
**Fix:** Validate coordinates before processing

### 23. Export Can Be Triggered Twice
**File:** `components/ExportDropdown.tsx:103-118`
**What:** No check prevents concurrent exports
**Scenario:** User double-clicks Export Audio button
**Impact:** Two exports run simultaneously
**Fix:** Disable button when isExporting, add lock

### 24. isExporting Doesn't Account for All Async
**File:** `hooks/useExport.ts:77-111`
**What:** If component unmounts during `fetchWithProgress`, setState called
**Scenario:** User closes dropdown while audio export is rendering
**Impact:** Memory leak warning
**Fix:** Add mounted check or abort signal

### 25. SVG DOM Event Listener Accumulation
**File:** `components/ScoreView.tsx:69-263`
**What:** `innerHTML = ''` clears DOM but not event listeners
**Scenario:** Fast re-renders
**Impact:** Event listener accumulation, performance degradation
**Fix:** Remove listeners before clearing, or use React refs

### 26. No Cleanup of Blob URLs on Unmount
**File:** `hooks/useExport.ts:97-103`
**What:** Object URLs not revoked when component unmounts
**Scenario:** User exports audio, navigates away, returns
**Impact:** URL leaks each session
**Fix:** Add cleanup in useEffect return

---

## FIX PRIORITY

### Must Fix Before Launch (P0)
1. Race condition in play/pause/stop (#3)
2. Async state updates after unmount (#2)
3. Keyboard shortcuts during text input (#4)
4. Global keyboard listener leak (#6)
5. URL object leaks (#7, #26)
6. Export triggered twice (#23)

### Should Fix Before Launch (P1)
7. Instrument loading race condition (#1)
8. Animation frame queue buildup (#5)
9. No loading timeout (#8)
10. Track panel state inconsistency (#9)
11. Microphone retry mechanism (#14)
12. MIDI import error UX (#13)

### Nice to Have (P2)
13-26. Remaining medium severity issues

---

## Recommended Fix Patterns

### Pattern 1: Abort Signal for Async Operations
```typescript
const abortControllerRef = useRef<AbortController | null>(null);

const asyncOperation = useCallback(async () => {
  abortControllerRef.current?.abort();
  abortControllerRef.current = new AbortController();

  try {
    await doSomething({ signal: abortControllerRef.current.signal });
  } catch (e) {
    if (e.name === 'AbortError') return; // Cancelled, ignore
    throw e;
  }
}, []);

useEffect(() => {
  return () => abortControllerRef.current?.abort();
}, []);
```

### Pattern 2: Operation Lock
```typescript
const isOperatingRef = useRef(false);

const handleOperation = useCallback(async () => {
  if (isOperatingRef.current) return;
  isOperatingRef.current = true;

  try {
    await doOperation();
  } finally {
    isOperatingRef.current = false;
  }
}, []);
```

### Pattern 3: Keyboard Focus Check
```typescript
const handleKeyDown = useCallback((e: KeyboardEvent) => {
  const active = document.activeElement;
  if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
    return; // Don't intercept when typing
  }
  // Handle shortcut
}, []);
```

### Pattern 4: URL Object Cleanup
```typescript
const urlRef = useRef<string | null>(null);

const createPreview = (blob: Blob) => {
  if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  urlRef.current = URL.createObjectURL(blob);
  return urlRef.current;
};

useEffect(() => {
  return () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  };
}, []);
```
