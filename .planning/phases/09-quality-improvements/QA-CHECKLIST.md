# QA Checklist - Phase 9: Quality Improvements

**Date:** 2026-02-05
**Tester:** Claude
**Version:** Post-Phase 8.1

## Instructions

Test each feature systematically. Mark with:
- [x] Pass - Feature works as expected
- [!] Issue - Feature has problem (document in BUGS.md)
- [-] N/A - Not applicable or blocked
- [ ] Not tested yet

---

## 1. Notation Editing

### 1.1 Note Input
- [ ] Click on staff adds note at clicked pitch
- [ ] Note appears at correct pitch (matches clicked line/space)
- [ ] Note sounds on click (audio feedback)
- [ ] Note uses selected duration
- [ ] Note uses selected instrument sound

### 1.2 Rest Input
- [ ] Toggle to Rest mode works
- [ ] Click on staff adds rest
- [ ] Rest uses selected duration
- [ ] No sound plays for rest (correct behavior)
- [ ] Rest displays at correct position on staff

### 1.3 Duration Selection
- [ ] Whole note (1) selectable
- [ ] Half note (2) selectable
- [ ] Quarter note (4) selectable
- [ ] Eighth note (8) selectable
- [ ] Sixteenth note (16) selectable
- [ ] Duration visually indicated as selected
- [ ] Duration applies to next note added

### 1.4 Dotted Notes
- [ ] Dot toggle button works
- [ ] Dotted duration calculates correctly (1.5x)
- [ ] Dotted note renders with dot
- [ ] Dotted rest renders with dot

### 1.5 Chords
- [ ] Single note mode (default)
- [ ] Major chord generates correct pitches
- [ ] Minor chord generates correct pitches
- [ ] Dominant 7th chord generates correct pitches
- [ ] Chord notes play simultaneously

### 1.6 Note Selection
- [ ] Click on existing note selects it
- [ ] Selected note visually highlighted
- [ ] Click again deselects
- [ ] Click different note changes selection

### 1.7 Pitch Editing
- [ ] Arrow Up shifts selected note up one step
- [ ] Arrow Down shifts selected note down one step
- [ ] Pitch shift plays audio feedback
- [ ] Works for notes
- [ ] Works for chords (all notes shift)

---

## 2. Time & Key Signatures

### 2.1 Time Signature
- [ ] 4/4 time signature selectable
- [ ] 3/4 time signature selectable
- [ ] 2/4 time signature selectable
- [ ] 6/8 time signature selectable
- [ ] 2/2 time signature selectable
- [ ] 3/8 time signature selectable
- [ ] Time signature displays on first measure
- [ ] Measure divisions follow time signature

### 2.2 Key Signature
- [ ] C major (no sharps/flats) selectable
- [ ] G major (1 sharp) selectable
- [ ] D major (2 sharps) selectable
- [ ] F major (1 flat) selectable
- [ ] Bb major (2 flats) selectable
- [ ] Key signature displays on first measure
- [ ] Accidentals apply to notes correctly

---

## 3. Articulations & Dynamics

### 3.1 Articulations (requires note selection)
- [ ] Staccato toggleable
- [ ] Staccatissimo toggleable
- [ ] Accent toggleable
- [ ] Tenuto toggleable
- [ ] Marcato toggleable
- [ ] Fermata toggleable
- [ ] Articulation renders on note
- [ ] Multiple articulations can stack
- [ ] Articulation affects playback (duration/velocity)

### 3.2 Point Dynamics (requires note selection)
- [ ] ppp selectable
- [ ] pp selectable
- [ ] p selectable
- [ ] mp selectable
- [ ] mf selectable
- [ ] f selectable
- [ ] ff selectable
- [ ] fff selectable
- [ ] Dynamic renders below staff
- [ ] Dynamic affects playback velocity

### 3.3 Hairpins
- [ ] Crescendo start (select note first)
- [ ] Crescendo end (select later note)
- [ ] Diminuendo start (select note first)
- [ ] Diminuendo end (select later note)
- [ ] Cancel hairpin works
- [ ] Hairpin renders correctly
- [ ] Hairpin affects playback velocity

---

## 4. Audio Playback

### 4.1 Basic Playback
- [ ] Play button starts playback
- [ ] Notes play in sequence
- [ ] Pause button pauses playback
- [ ] Resume continues from paused position
- [ ] Stop button stops and returns to beginning
- [ ] Cursor moves in sync with audio

### 4.2 Tempo Control
- [ ] Tempo slider/input changes BPM
- [ ] Playback speed reflects tempo change
- [ ] Valid range 40-240 BPM
- [ ] Invalid values rejected

### 4.3 Metronome
- [ ] Metronome toggle works
- [ ] Click heard on each beat
- [ ] Accent on beat 1
- [ ] Metronome follows tempo

### 4.4 Instrument Selection
- [ ] Piano available
- [ ] Electric Piano available
- [ ] Organ available
- [ ] Strings available
- [ ] Synth available
- [ ] Instrument change updates playback sound
- [ ] Loading indicator while instrument loads

---

## 5. Multi-Track

### 5.1 Track Management
- [ ] Track panel opens/closes
- [ ] Add new track
- [ ] Remove track
- [ ] Rename track
- [ ] Reorder tracks

### 5.2 Track Selection
- [ ] Click track to select
- [ ] Selected track visually indicated
- [ ] Note input goes to selected track
- [ ] Track selection persists during editing

### 5.3 Track Instrument Assignment
- [ ] Instrument picker opens
- [ ] Select instrument for track
- [ ] Track uses assigned instrument in playback
- [ ] Preview instrument before selecting

### 5.4 Track Playback Controls
- [ ] Mute track
- [ ] Solo track
- [ ] Volume control
- [ ] Pan control
- [ ] All tracks play together (when not muted/soloed)

### 5.5 Multi-Track Rendering
- [ ] Multiple staves render vertically
- [ ] Track names display
- [ ] Correct clefs per track
- [ ] Track selection highlight visible

---

## 6. Creative Input (Piano Keyboard)

### 6.1 Virtual Piano
- [ ] Creative Input panel opens
- [ ] Piano tab visible
- [ ] Keys clickable
- [ ] Key click plays sound
- [ ] Key click adds note to composition
- [ ] Note uses selected duration

### 6.2 Keyboard Shortcuts
- [ ] Computer keyboard shortcuts work (a-j, w/e/t/y/u)
- [ ] Keys only active when not in text input
- [ ] Multiple keys don't cause issues

---

## 7. Creative Input (Humming)

### 7.1 Recording
- [ ] Humming tab visible
- [ ] Record button works
- [ ] Microphone permission requested
- [ ] Recording indicator visible
- [ ] Stop recording works
- [ ] Recording transitions to review

### 7.2 Pitch Detection
- [ ] Pitches detected during humming
- [ ] Detected pitches are reasonably accurate
- [ ] Quality indicator shows signal quality
- [ ] Low quality warning when appropriate

### 7.3 Humming Review
- [ ] Review screen shows detected notes
- [ ] Notes can be edited (pitch up/down)
- [ ] Duration can be adjusted
- [ ] Accept adds notes to composition
- [ ] Cancel returns to recording

---

## 8. Creative Input (Rhythm Tapper)

### 8.1 Tapping
- [ ] Rhythm tab visible
- [ ] Tap button/area works
- [ ] Space key works for tapping
- [ ] Taps recorded accurately
- [ ] Visual feedback on tap

### 8.2 BPM Detection
- [ ] BPM estimated from taps
- [ ] BPM display updates
- [ ] Manual BPM adjustment available

### 8.3 Duration Output
- [ ] Tapped rhythm converts to durations
- [ ] Durations quantized appropriately
- [ ] Apply sets selected duration

---

## 9. Export

### 9.1 MIDI Export
- [ ] Export MIDI button works
- [ ] MIDI file downloads
- [ ] Downloaded file has .mid extension
- [ ] File opens in external DAW/player
- [ ] Notes in file match composition

### 9.2 PDF Export
- [ ] Export PDF button works
- [ ] PDF file downloads
- [ ] Downloaded file has .pdf extension
- [ ] PDF opens correctly
- [ ] Notation renders properly in PDF
- [ ] Fonts display correctly (no errors)

### 9.3 Audio Export (MP3)
- [ ] MP3 format selectable
- [ ] Quality options (Standard/High/Studio)
- [ ] Export Audio button works
- [ ] Progress indicator shows
- [ ] Preview plays after render
- [ ] Download button works
- [ ] Downloaded file plays correctly

### 9.4 Audio Export (WAV)
- [ ] WAV format selectable
- [ ] Export Audio button works
- [ ] Progress indicator shows
- [ ] Preview plays after render
- [ ] Download button works
- [ ] Downloaded file plays correctly

### 9.5 Export Health
- [ ] Backend connectivity check
- [ ] Error message on backend failure
- [ ] Graceful degradation

---

## 10. MIDI Import

### 10.1 Basic Import
- [ ] Import MIDI button visible
- [ ] File picker opens
- [ ] .mid/.midi files accepted
- [ ] Import processes file
- [ ] Composition loads from MIDI

### 10.2 Transcription Accuracy
- [ ] Notes transcribed correctly
- [ ] Tempo extracted
- [ ] Time signature extracted
- [ ] Key signature detected
- [ ] Dynamics derived from velocity
- [ ] Ties detected
- [ ] Tuplets detected (if present)

### 10.3 Complex MIDI
- [ ] Multi-track MIDI imports
- [ ] Long compositions import
- [ ] Complex rhythms import
- [ ] Warnings displayed for issues

---

## 11. Undo/Redo

### 11.1 Undo
- [ ] Undo button works
- [ ] Ctrl+Z keyboard shortcut works
- [ ] Undo reverts last action
- [ ] Multiple undos work
- [ ] Undo disabled when nothing to undo

### 11.2 Redo
- [ ] Redo button works
- [ ] Ctrl+Y keyboard shortcut works
- [ ] Ctrl+Shift+Z keyboard shortcut works
- [ ] Redo restores undone action
- [ ] Multiple redos work
- [ ] Redo disabled when nothing to redo

---

## 12. Persistence

### 12.1 Local Storage
- [ ] Composition saved to local storage
- [ ] Composition restored on page reload
- [ ] Settings preserved (tempo, key, time sig)
- [ ] Track configuration preserved

---

## 13. Demo Songs

### 13.1 Demo Loading
- [ ] Demo songs dropdown visible
- [ ] Select demo loads composition
- [ ] Demo plays correctly
- [ ] Demo displays correctly

### 13.2 Multi-Track Demo
- [ ] Multi-Track Demo button visible
- [ ] Demo loads with multiple tracks
- [ ] Both tracks play together

### 13.3 New Instruments Demo
- [ ] New Instruments Demo button visible
- [ ] Demo loads all new instruments
- [ ] All instruments play correctly

---

## 14. UI/UX

### 14.1 Layout
- [ ] Score container fills available space
- [ ] Panels don't overlap score
- [ ] Scroll works for long compositions
- [ ] Responsive to window resize

### 14.2 Loading States
- [ ] Initializing message shows briefly
- [ ] Instrument loading indicator
- [ ] Export progress indicator

### 14.3 Error Handling
- [ ] Error boundary catches crashes
- [ ] Error message displayed
- [ ] Try again option available
- [ ] Reload page option available

### 14.4 Debug Panel
- [ ] Debug panel toggleable
- [ ] Shows model/rendered/played counts
- [ ] Counts sync after playback

---

## 15. Edge Cases

### 15.1 Empty Composition
- [ ] Empty composition plays (no crash)
- [ ] Empty composition exports
- [ ] Add first note works

### 15.2 Long Composition
- [ ] Many measures render
- [ ] Scroll performance acceptable
- [ ] Playback performance acceptable

### 15.3 Rapid Input
- [ ] Rapid note clicks don't crash
- [ ] Rapid play/pause/stop stable
- [ ] Rapid export clicks handled

### 15.4 Browser Compatibility
- [ ] Works in Chrome
- [ ] Works in Firefox
- [ ] Works in Safari

---

## Summary

| Category | Total | Passed | Issues | N/A |
|----------|-------|--------|--------|-----|
| Notation Editing | 28 | | | |
| Signatures | 14 | | | |
| Articulations & Dynamics | 24 | | | |
| Audio Playback | 18 | | | |
| Multi-Track | 19 | | | |
| Creative Piano | 8 | | | |
| Creative Humming | 13 | | | |
| Creative Rhythm | 9 | | | |
| Export | 21 | | | |
| MIDI Import | 13 | | | |
| Undo/Redo | 10 | | | |
| Persistence | 4 | | | |
| Demo Songs | 7 | | | |
| UI/UX | 14 | | | |
| Edge Cases | 10 | | | |
| **TOTAL** | **212** | | | |

---

*Checklist created: 2026-02-05*
*Last updated: 2026-02-05*
