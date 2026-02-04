# Phase 8: Instruments & Sound Library - Context

**Gathered:** 2026-02-03
**Status:** Ready for planning

<domain>
## Phase Boundary

Expand the instrument and sound library for web frontend. Add orchestral instruments with high-quality samples, create a sound effects library (cinematic, nature, urban), and build a unified browser UI for selecting instruments and sounds. Backend rendering and custom uploads are separate concerns.

</domain>

<decisions>
## Implementation Decisions

### Frontend Instruments
- Full orchestra coverage: additional strings, woodwinds (oboe, bassoon), brass (french horn, tuba), percussion
- **Dual library support for A/B quality comparison:**
  - VCSL (Versilian VCSL): High quality, CC0 licensed, ~20-50MB per instrument — DEFAULT
  - GM (General MIDI): Smaller files, faster load — for testing/comparison only
- `soundfontLibrary: 'vcsl' | 'gm'` field in InstrumentDefinition determines which smplr class to use
- InstrumentLoader uses `Versilian` class for VCSL, `Soundfont` class for GM
- GM variants accessible via "GM (Test)" toggle in browser UI for quality comparison
- Piano preloaded at startup; all other instruments lazy loaded
- Trigger lazy loading when MIDI/composition is loaded, not when user presses play
- Background non-blocking indicator while instruments load; playback disabled until ready

### Sound Effects Library
- All categories included: Cinematic/Film (helicopter, explosions, vehicles), Nature/Ambient (rain, birds, wind), Urban/Modern (traffic, crowd noise)
- Two placement modes: one-shot at specific beat/measure OR looping ambient layer — user chooses per sound
- Organization: category folders AND tags + search (both browsing styles available)
- CDN lazy-load approach (same pattern as current instruments)
- Web-specific for now: host sounds on dev server, migrate to CDN before launch
- Cache locally after first download for offline use

### Instrument Browser UX
- Click to preview sounds before selection (plays sample note/phrase)
- Organized by family (Strings, Woodwinds, Brass, Percussion) with favorites/recent section at top
- Subtle indicator (small icon) on instruments not yet cached — shows which will need downloading
- Unified browser for instruments AND sound effects — tabbed UI: Instruments | Sound Effects

### Claude's Discretion
- Exact loading progress indicator design
- Specific instrument list within each family
- Sound effect file formats and quality levels
- Search/filter implementation details
- Preview sample selection (which note/phrase plays)

</decisions>

<specifics>
## Specific Ideas

- Same lazy-load + CacheStorage pattern as current instrumentLoader — already works well
- Loading should feel seamless — don't interrupt user workflow with modal loading screens
- Favorites section helps power users access frequently-used instruments quickly

</specifics>

<deferred>
## Deferred Ideas

- Custom sound upload — not discussed, defer to future phase
- Backend high-quality rendering instruments — separate from frontend instruments
- Mobile platform instrument loading — keep web-specific for now

</deferred>

---

*Phase: 08-instruments-sound-library*
*Context gathered: 2026-02-03*
