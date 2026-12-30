"""Separate a song into vocal and instrumental stems with Demucs.

Python 3.11 with requirements.txt installed and ffmpeg on PATH, run from the
repository root:

  python scripts/piano-melody/separate.py song.mp3 --output .local/piano-lab/separated/song
  python scripts/piano-melody/separate.py song.mp3 --start 53 --duration 30 --model htdemucs_6s

Writes one float32 WAV per Demucs source (vocals, drums, bass, other; plus
piano and guitar for htdemucs_6s), instrumental.wav (the sum of every
non-vocal stem) and separation.json describing the run. This is the same
procedure as the separation stage of extract.py, without the later melody
extraction. Outputs belong under .local/piano-lab/, which is Git-ignored.
"""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time

import numpy as np
import soundfile as sf
import torch


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('input', type=Path)
    parser.add_argument('--start', type=float, default=0, help='Seconds into the input to begin')
    parser.add_argument('--duration', type=float, help='Seconds to process; default is the rest of the file')
    parser.add_argument('--output', type=Path, default=Path('.local/piano-lab/separated'))
    parser.add_argument('--models', type=Path, default=Path('.local/piano-lab/models'),
                        help='Cache directory for downloaded Demucs weights')
    parser.add_argument('--model', default='htdemucs', choices=['htdemucs', 'htdemucs_6s'])
    parser.add_argument('--device', default='cpu')
    args = parser.parse_args()

    output = args.output
    output.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault('NUMBA_CACHE_DIR', str(args.models.resolve()/'numba'))
    torch.hub.set_dir(str(args.models.resolve()/'hub'))
    torch.set_num_threads(4)
    torch.manual_seed(0)
    np.random.seed(0)
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    # 1. Decode the excerpt to stereo 44.1 kHz float32 PCM.
    ffmpeg = ['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', str(args.start),
              '-i', str(args.input.resolve())]
    if args.duration:
        ffmpeg += ['-t', str(args.duration)]
    ffmpeg += ['-ar', '44100', '-ac', '2', '-c:a', 'pcm_f32le', str(output/'source.wav')]
    subprocess.run(ffmpeg, check=True)
    source, sr = sf.read(output/'source.wav', always_2d=True)
    if len(source)/sr < .1:
        raise ValueError('The requested excerpt contains no audio')

    # 2. Normalise both channels by the mono mix's mean and standard deviation.
    mix = torch.tensor(source.T, dtype=torch.float32)
    reference = mix.mean(0)
    mean = reference.mean()
    std = reference.std().clamp_min(1e-8)

    # 3. Run Demucs and 4. restore the original scale.
    model = get_model(args.model).eval()
    print(f'Separating {len(source)/sr:.1f} s with {args.model} on {args.device}...', flush=True)
    started = time.monotonic()
    with torch.inference_mode():
        stems = apply_model(model, ((mix-mean)/std)[None], shifts=0, split=True,
                            overlap=.25, device=args.device, progress=True)[0]*std+mean

    # 5. Write every stem plus the non-vocal sum.
    for index, name in enumerate(model.sources):
        sf.write(output/f'{name}.wav', stems[index].T.numpy(), sr, subtype='FLOAT')
    instrumental = sum(stems[i] for i, name in enumerate(model.sources) if name != 'vocals')
    sf.write(output/'instrumental.wav', instrumental.T.numpy(), sr, subtype='FLOAT')
    (output/'separation.json').write_text(json.dumps({
        'input': str(args.input), 'start': args.start, 'duration': len(source)/sr,
        'model': args.model, 'sources': list(model.sources), 'shifts': 0, 'overlap': .25,
        'seed': 0, 'device': args.device, 'sample_rate': sr,
        'normalization': 'global mono mean/std, restored after separation',
        'instrumental': 'sum of all non-vocal stems',
        'elapsed_seconds': round(time.monotonic()-started, 1)}, indent=2))
    print('Wrote', ', '.join(f'{s}.wav' for s in model.sources), 'and instrumental.wav to', output)


if __name__ == '__main__':
    main()
