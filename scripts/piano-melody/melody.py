"""Turn a vocal pitch contour into one voice; no accompaniment or key assumptions.

The evaluator must not feed its reference pitches into this decoder. Confidence
and energy gate silence; a change penalty keeps vibrato from becoming trills.
Times remain in seconds, without speculative tempo/grid quantization.
"""
from dataclasses import dataclass, asdict

import numpy as np
from scipy.ndimage import median_filter
from scipy.signal import find_peaks


@dataclass(frozen=True)
class Note:
    pitch: int
    start: float
    end: float
    velocity: int
    confidence: float

    def json(self):
        return asdict(self)


def runs(values):
    starts = np.r_[0, np.flatnonzero(np.diff(values)) + 1]
    return [(int(s), int(e), values[s])
            for s, e in zip(starts, np.r_[starts[1:], len(values)])] if len(values) else []


def quantize(pitch, confidence, penalty=6.0):
    """Viterbi integer pitches: sustained evidence, not rounded vibrato frames."""
    states = np.arange(max(0, int(np.floor(pitch.min())) - 1),
                       min(127, int(np.ceil(pitch.max())) + 1) + 1)
    emissions = (pitch[:, None] - states[None, :]) ** 2 * confidence[:, None]
    transition = np.full((len(states), len(states)), penalty)
    np.fill_diagonal(transition, 0)
    back = np.zeros(emissions.shape, dtype=np.int16)
    cost = emissions[0]
    for i in range(1, len(pitch)):
        candidates = cost[:, None] + transition
        back[i] = candidates.argmin(axis=0)
        cost = emissions[i] + candidates.min(axis=0)
    path = np.zeros(len(pitch), dtype=np.int16)
    path[-1] = cost.argmin()
    for i in range(len(pitch) - 1, 0, -1):
        path[i-1] = back[i, path[i]]
    return states[path]


def decode(f0, confidence, rms, hop=.01, min_note=.08):
    """Return non-overlapping native-register notes; low confidence stays silent."""
    f0, confidence, rms = [np.asarray(x, dtype=float) for x in (f0, confidence, rms)]
    if not (len(f0) == len(confidence) == len(rms)):
        raise ValueError('Contour arrays must have equal lengths')
    if not len(f0):
        return []
    if hop <= 0 or min_note <= 0:
        raise ValueError('Durations must be positive')
    energy_db = 20 * np.log10(np.maximum(rms, 1e-10))
    floor = max(-55, float(energy_db.max()) - 40)
    conf = median_filter(np.nan_to_num(confidence), size=5, mode='nearest')
    valid = np.isfinite(f0) & (f0 > 0) & (conf >= .35) & (energy_db > floor)
    result = []
    for start, end, voiced in runs(valid.astype(int)):
        if not voiced or (end-start)*hop < min_note or conf[start:end].max() < .65:
            continue
        pitch = 69 + 12*np.log2(f0[start:end]/440)
        pitch = median_filter(pitch, size=5, mode='nearest')
        pitches = quantize(pitch, conf[start:end])
        # Reject short transient excursions; only bridge equal surrounding notes.
        for a, b, value in runs(pitches):
            if (b-a)*hop < min_note and a > 0 and b < len(pitches) and pitches[a-1] == pitches[b]:
                pitches[a:b] = pitches[a-1]
        for a, b, value in runs(pitches):
            left, right = start+a, start+b
            if (right-left)*hop < min_note:
                continue
            # A real energy dip can articulate the same pitch twice. Do not
            # split on pitch wobble or every spectral peak in a sung vowel.
            valleys, _ = find_peaks(-energy_db[left:right], prominence=7,
                                    distance=max(1, round(.12/hop)),
                                    wlen=max(3, round(.25/hop) | 1))
            boundaries = [left]
            for valley in valleys + left:
                if (valley-boundaries[-1])*hop >= .12 and (right-valley)*hop >= .12:
                    boundaries.append(int(valley))
            boundaries.append(right)
            for l, r in zip(boundaries, boundaries[1:]):
                # Restrained dynamics, independent of the accompaniment model.
                relative = float(np.median(energy_db[l:r]) - energy_db.max())
                velocity = int(np.clip(88 + relative*.7, 58, 90))
                result.append(Note(int(value), l*hop, r*hop, velocity,
                                   float(np.median(conf[l:r]))))
    return result


def evaluate(notes, reference_f0, reference_probability, rms, hop=.01):
    """Independent pYIN agreement, not human transcription accuracy."""
    times = np.arange(len(reference_f0))*hop
    f0 = np.asarray(reference_f0)
    reference = 69 + 12*np.log2(np.maximum(f0, 1e-10)/440)
    valid = (np.isfinite(f0) & (f0 > 0) & (np.asarray(reference_probability) >= .8)
             & (np.asarray(rms) > max(10**(-55/20), np.max(rms)*.01)))
    prediction = np.full(len(times), np.nan)
    polyphony = np.zeros(len(times), dtype=int)
    for note in notes:
        mask = (times >= note.start) & (times < note.end)
        prediction[mask] = note.pitch
        polyphony[mask] += 1
    covered = valid & np.isfinite(prediction)
    close = abs(prediction-reference) < .5
    def fraction(mask, denominator):
        return float(mask.sum()/denominator.sum()) if denominator.any() else None
    return {
        'reference': 'pYIN, held out from melody decoding; not annotated ground truth',
        'reference_confident_seconds': round(float(valid.sum()*hop), 3),
        'coverage_of_reference': fraction(covered, valid),
        'pitch_agreement_on_covered_reference': fraction(close & covered, covered),
        'correct_pitch_coverage_of_reference': fraction(close & covered, valid),
        'max_simultaneous_notes': int(polyphony.max(initial=0)),
        'note_count': len(notes),
        'limitations': ['Pitch agreement does not validate repeated-note articulation or musical arrangement quality.']
    }
