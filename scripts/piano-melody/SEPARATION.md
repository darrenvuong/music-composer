# Vocal / Music Separation

How this repo splits a mixed song into an isolated vocal track and an
instrumental track. This is an offline Python experiment under
`scripts/piano-melody/`, not part of the web app or backend.

## What it does

Given any audio file ffmpeg can decode, the pipeline produces time-aligned
stems at 44.1 kHz stereo float32 WAV:

| Model          | Stems written                                                     |
|----------------|-------------------------------------------------------------------|
| `htdemucs`     | `vocals`, `drums`, `bass`, `other`                                |
| `htdemucs_6s`  | `vocals`, `drums`, `bass`, `other`, `piano`, `guitar`             |

`separate.py` additionally writes `instrumental.wav`, the sum of every
non-vocal stem. `vocals + instrumental` reconstructs the source mix to within
a few percent of full scale.

## How it works

The separation model is [Demucs](https://github.com/facebookresearch/demucs)
4.0.1 from Meta, using the pretrained Hybrid Transformer Demucs weights.
Nothing is trained or fine-tuned here. The exact procedure, identical in
`separate.py`, `extract.py` and `separate_full_song.py`:

1. **Decode.** ffmpeg cuts the requested excerpt and converts it to stereo,
   44,100 Hz, 32-bit float PCM (`source.wav`).
2. **Normalise.** Compute the mean and standard deviation of the mono average
   of the two channels. Subtract the mean and divide by the standard deviation
   on both channels, using the same two scalars.
3. **Separate.** Load `demucs.pretrained.get_model(<model>).eval()` and call
   `demucs.apply.apply_model` with `shifts=0`, `split=True`, `overlap=0.25`,
   `device='cpu'`. `split=True` processes the audio in overlapping chunks so
   long songs fit in memory. Torch uses 4 threads; torch and NumPy seeds are 0
   so runs are repeatable.
4. **Restore scale.** Multiply every output stem by the standard deviation and
   add the mean back.
5. **Write stems.** Save each model source as float32 WAV. No EQ, pitch
   shifting or manual editing is applied.

Weights download on first use from `dl.fbaipublicfiles.com` into
`.local/piano-lab/models/hub/checkpoints/` (Git-ignored). Checkpoints used:

| Model         | Checkpoint file         |
|---------------|-------------------------|
| `htdemucs`    | `955717e8-8726e21a.th`  |
| `htdemucs_6s` | `5c90dfd2-34c22ccb.th`  |

## Files

| File                     | Purpose                                                                                                   |
|--------------------------|-----------------------------------------------------------------------------------------------------------|
| `separate.py`            | Separation only. Any input, any model, writes all stems plus `instrumental.wav` and `separation.json`.    |
| `extract.py`             | Original experiment runner: separation with `htdemucs`, then vocal pitch tracking (torchcrepe) and a piano melody MIDI. Needs `melody.py` and fluidsynth. |
| `melody.py`              | Pitch contour to note decoding used by `extract.py`. Not involved in separation.                          |
| `separate_full_song.py`  | Runs `htdemucs_6s` over a whole song at a fixed path and saves 24-bit FLAC stems.                         |
| `requirements.txt`       | Pinned Python dependencies (Python 3.11).                                                                 |
| `VOCAL-SEPARATION.txt`   | Provenance of the preserved Jay Chou result: source, timing, versions, local asset paths.                 |

## Running it

Requirements: Python 3.11, ffmpeg on PATH, and the pinned packages:

```bash
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r scripts/piano-melody/requirements.txt
```

Separate a whole song into vocals and instrumental:

```bash
python scripts/piano-melody/separate.py path/to/song.mp3 \
  --output .local/piano-lab/separated/song
```

Separate a 30-second excerpt starting at 0:53 with the 6-stem model:

```bash
python scripts/piano-melody/separate.py path/to/song.mp3 \
  --start 53 --duration 30 --model htdemucs_6s \
  --output .local/piano-lab/separated/song-excerpt
```

Options: `--device cuda` or `--device mps` if a GPU is available. `--models`
changes where weights are cached. A 30 s clip takes about 10 s on an Apple
Silicon CPU; a full song takes a few minutes.

Keep outputs under `.local/piano-lab/`, which is Git-ignored. Stems and model
weights are large and must not be committed.

## The Jay Chou reference result

The run that validated this approach used Jay Chou's "Step Aside" (擱淺),
seconds 53 to 83 of the music video, with `htdemucs`. The isolated vocal was
judged accurate and preserved locally at
`.local/piano-lab/preserved/jay-chou-vocals-mv-53s-83s/` with SHA-256 hashes
in `provenance.json`. Re-running `separate.py` on that excerpt's `source.wav`
reproduces `vocals.wav` byte for byte on the same machine. Full details are in
`VOCAL-SEPARATION.txt`.

## Quality notes

- The vocal stem is a model estimate. Expect faint reverb tails and backing
  vocal bleed, especially in dense choruses.
- The instrumental has small artifacts where the lead vocal sat.
- `piano` and `guitar` from `htdemucs_6s` are noticeably weaker than
  `vocals`, `drums` and `bass`, with leakage and missing notes.
- `shifts=0` is the fastest setting. Demucs supports `shifts=N` for
  test-time augmentation that averages N randomly shifted passes; it improves
  quality slightly at N times the cost and was not used for the preserved result.
