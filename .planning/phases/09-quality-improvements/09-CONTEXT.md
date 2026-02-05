# Phase 9: Quality Improvements - Context

**Gathered:** 2026-02-05
**Status:** Ready for planning

<domain>
## Phase Boundary

Polish existing features for professional-grade quality and reliability. Fix known bugs, improve audio quality, reduce latency, and ensure all features work correctly through systematic QA.

</domain>

<decisions>
## Implementation Decisions

### Bug Prioritization
- Humming pitch detection: **Must fix** — core creative feature, unusable if pitches are wrong
- PDF export font errors: **Must fix** — key feature for sharing sheet music
- MP3 export CORS/backend: **Must fix** — audio export is core value
- Systematic QA pass: **Yes, thorough** — test every feature, not just known issues

### Latency Targets
- Focus on **per-note latency** (delay between tap and sound after instrument loaded)
- Humming latency: Fix accuracy first, then evaluate if latency is an issue
- Playback start latency: Research what can be done and what the cost/effort is
- Priority: **Medium** — fix bugs first, then improve latency if effort is reasonable

### Export Quality Standards
- Target: **Studio quality** — professional-grade output suitable for release
- Normalization: **No** — preserve dynamics, don't level volumes
- Audio artifacts: **Proactive approach** — audit for potential issues (note scheduling gaps, improper release, buffer underruns, clipping) even if not currently observed
- PDF quality: Fix font errors AND verify layout (margins, spacing, page breaks)

### Testing Approach
- Coverage: **Every feature** — systematic QA pass, not just core flows
- MIDI testing: **Find complex real-world MIDIs** — download challenging multi-instrument files to stress test
- Regression tests: **Add tests for bugs found** — each fix gets a test to prevent recurrence
- Documentation: **Structured bug list** — create BUGS.md with severity, steps to reproduce

### Audio Quality Enhancements
- **Velocity curves**: Add non-linear velocity mapping (logarithmic/exponential) for more musical dynamics — currently linear on both frontend and backend
- **Backend reverb**: Add reverb processing to exported audio — frontend has reverb but backend exports sound "dry"
- (Sustain pedal CC64 already implemented on both frontend and backend)

### Sound Library Quality
- **Investigate GM soundfont alternatives**: GM (MusyngKite) sounds noticeably worse than VCSL
- Options to explore: better GM libraries, VCSL equivalents for current GM instruments, other smplr sample sources, or relegating GM to testing-only

### Claude's Discretion
- Specific latency optimization techniques
- Which audio artifact checks to prioritize
- Order of bug fixes within the phase
- Specific MIDI test files to use

</decisions>

<specifics>
## Specific Ideas

- Velocity curves should make dynamics feel more natural — real instruments respond non-linearly to input velocity
- Exported audio should sound as good as live playback (currently frontend has reverb, backend doesn't)
- QA findings should be documented in a structured format for tracking

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 09-quality-improvements*
*Context gathered: 2026-02-05*
