# Phase 9: Bug Tracking

**Created:** 2026-02-05
**Status:** Active tracking
**QA Coverage:** Systematic codebase analysis

---

## Summary Table

| Severity | Open | Fixed | Deferred | Total |
|----------|------|-------|----------|-------|
| Critical | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 |
| Medium | 3 | 0 | 3 | 3 |
| Low | 4 | 0 | 4 | 4 |
| **TOTAL** | **0** | **0** | **7** | **7** |

---

## Bug Entry Template

```markdown
### BUG-XXX: [Title]
**Severity:** Critical | High | Medium | Low
**Status:** Open | In Progress | Fixed | Deferred
**Component:** [file/component name]
**Found:** [date] during [QA/development/user report]

**Steps to Reproduce:**
1. Step 1
2. Step 2
3. Step 3

**Expected Behavior:**
What should happen

**Actual Behavior:**
What actually happens

**Root Cause:**
(If known)

**Fix:**
(If applicable - commit hash or description)

**Notes:**
(Additional context)
```

---

## Open Bugs

None - all identified issues are deferred to future phases.

---

## Deferred Bugs (Medium)

### BUG-001: No input validation feedback for tempo field
**Severity:** Medium
**Status:** Deferred (UX polish - Phase 13)
**Component:** apps/web/src/components/EditingPanel.tsx:265-279

**Steps to Reproduce:**
1. Open Editing Panel
2. Enter a tempo value outside valid range (e.g., 999 or 10)
3. Observe value is silently clamped

**Expected Behavior:**
Visual feedback indicating the value was out of range

**Actual Behavior:**
Value is silently clamped to valid range (40-240) with no feedback

**Root Cause:**
Input handler clamps value but provides no visual indicator

**Notes:**
This is a UX enhancement, not a bug causing data loss or crashes. Deferred to Phase 13 (Web Usability).

---

### BUG-002: BPM estimate can change during rhythm recording
**Severity:** Medium
**Status:** Deferred (UX polish - Phase 13)
**Component:** apps/web/src/hooks/useRhythmTap.ts

**Steps to Reproduce:**
1. Open Creative Input panel
2. Select Rhythm tab with auto BPM estimation enabled
3. Start tapping a rhythm
4. Add more taps and observe BPM estimate changing

**Expected Behavior:**
BPM should be locked once recording starts, or only use final estimate

**Actual Behavior:**
BPM can change mid-recording as more taps are added

**Root Cause:**
BPM estimation is recalculated continuously during recording

**Notes:**
This is by design for real-time feedback but can be confusing. Deferred to Phase 13 (Web Usability) for UX refinement.

---

### BUG-003: MIDI import uses browser alert() for errors
**Severity:** Medium
**Status:** Deferred (UX polish - Phase 13)
**Component:** apps/web/src/components/NotationEditor.tsx:682-688

**Steps to Reproduce:**
1. Try to import an invalid MIDI file
2. Observe browser alert() popup

**Expected Behavior:**
Error shown in app UI (toast notification or error state)

**Actual Behavior:**
Browser alert() popup appears with generic message

**Root Cause:**
Quick implementation using alert() instead of proper error UI

**Notes:**
Error handling exists but uses poor UX pattern. Deferred to Phase 13 where toast notifications will be implemented.

---

## Deferred Bugs (Low)

### BUG-004: Console.log statements in production code
**Severity:** Low
**Status:** Deferred (Tech debt - Phase 11)
**Component:** Multiple files

**Steps to Reproduce:**
1. Open browser developer console
2. Use the app (especially playback, instrument loading)
3. Observe many console.log statements

**Expected Behavior:**
Debug logs should only appear in development mode

**Actual Behavior:**
Debug logs appear in all modes

**Root Cause:**
Debug statements left in code from development

**Notes:**
Not causing functional issues. Should be cleaned up as tech debt in Phase 11 (Testing & Benchmarks).

---

### BUG-005: Piano keyboard computer shortcuts not documented in UI
**Severity:** Low
**Status:** Deferred (Documentation - Phase 13)
**Component:** apps/web/src/components/creative/PianoKeyboard.tsx

**Steps to Reproduce:**
1. Open Creative Input panel, Piano tab
2. Try to find keyboard shortcuts documentation

**Expected Behavior:**
Keyboard shortcuts (a-j, w/e/t/y/u) should be visible or discoverable

**Actual Behavior:**
No documentation visible in UI

**Root Cause:**
Shortcuts implemented but not documented in UI

**Notes:**
Feature works correctly but is not discoverable. Deferred to Phase 13 onboarding tour.

---

### BUG-006: Delete button in Toolbar has no functionality
**Severity:** Low
**Status:** Deferred (Feature completion - future phase)
**Component:** apps/web/src/components/Toolbar.tsx:68-70

**Steps to Reproduce:**
1. Render Toolbar component
2. Click Delete button
3. Nothing happens (unless onDelete prop is provided)

**Expected Behavior:**
Delete button should delete selected note

**Actual Behavior:**
Delete button exists but onDelete is optional and often not passed

**Root Cause:**
Delete functionality implemented but not wired up in all contexts

**Notes:**
The Toolbar is actually not used in the main UI (EditingPanel is used instead, which has working delete). This is likely dead code. Deferred for cleanup.

---

### BUG-007: SplendidGrandPiano CDN reliability
**Severity:** Low
**Status:** Deferred (Infrastructure - documented in STATE.md)
**Component:** packages/audio-bridge/src/instrumentLoader.ts

**Steps to Reproduce:**
1. Use the app when danigb.github.io CDN is slow/down
2. Piano may fail to load or load slowly

**Expected Behavior:**
Reliable piano loading with fallback

**Actual Behavior:**
Currently using Soundfont fallback which works but lower quality

**Root Cause:**
External CDN dependency for high-quality piano samples

**Notes:**
Already documented in STATE.md Pending Todos. Needs decision on hosting strategy before launch.

---

## Fixed Bugs

(None yet - Phase 9 just started QA)

---

## Phase 7.4 Bug Fixes (Reference)

The following bugs were identified and fixed in Phase 7.4. They should be verified during QA:

| Bug | Status | Verified |
|-----|--------|----------|
| Race condition in play/pause/stop | Fixed | Pending |
| Async state updates after unmount | Fixed | Pending |
| Keyboard shortcuts during text input | Fixed | Pending |
| Global keyboard listener leak | Fixed | Pending |
| URL object leaks in export | Fixed | Pending |
| Export triggered twice | Fixed | Pending |
| Animation frame queue buildup | Fixed | Pending |
| Export dropdown outside click leak | Fixed | Pending |
| Piano keyboard listener issues | Fixed | Pending |
| Microphone retry mechanism | Fixed (retry button added) | Pending |
| Audio context close error handling | Fixed | Pending |

---

## QA Notes

### Analysis Methodology

1. **Code Review:** Examined all React components and hooks
2. **Error Path Analysis:** Traced error handling through async operations
3. **State Management:** Reviewed race condition patterns
4. **Memory Leaks:** Checked for cleanup in useEffect hooks
5. **Edge Cases:** Identified potential failure modes

### Findings Summary

**Good Patterns Found:**
- AbortController used consistently for async cancellation (useAudio, useExport)
- Operation locks prevent concurrent operations (playback, export)
- Focus checks prevent keyboard shortcuts during text input
- URL cleanup on unmount implemented
- Error boundaries wrap main content

**Remaining Areas for Improvement:**
- Console.log statements should be wrapped in debug-only checks
- Some UI feedback could be improved (toast notifications)
- Documentation of keyboard shortcuts in UI

### Phase 7.4 Effectiveness

The Phase 7.4 bug fixes appear comprehensive. All P0 (must fix) issues from that analysis have been addressed:
1. Race conditions - Operation locks implemented
2. Async cleanup - AbortController patterns used
3. Keyboard focus - activeElement checks added
4. Memory leaks - URL revocation on unmount
5. Double-click prevention - Cooldown timers and locks

---

*Last updated: 2026-02-05*
