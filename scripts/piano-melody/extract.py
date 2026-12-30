"""Local prototype: song -> isolated vocal -> single-voice piano melody.

Install requirements.txt into a Python 3.11 environment, then:
  python scripts/piano-melody/extract.py song.mp3 --start 53 --duration 30

Outputs live in .local/piano-lab/output by default. This is an offline experiment,
not an application API. Requires ffmpeg; piano audio rendering uses fluidsynth.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time

import numpy as np
import soundfile as sf
import torch
import torchaudio

from melody import decode


def command(*args):
    subprocess.run([str(x) for x in args], check=True)


def write_midi(notes, target, transpose):
    import pretty_midi
    midi = pretty_midi.PrettyMIDI(initial_tempo=120, resolution=960)
    instrument = pretty_midi.Instrument(0, name='Vocal melody on piano')
    for note in notes:
        pitch = note.pitch + transpose
        if not 0 <= pitch <= 127:
            raise ValueError('Transposed melody exceeds MIDI pitch range')
        instrument.notes.append(pretty_midi.Note(note.velocity, pitch, note.start, note.end))
    midi.instruments.append(instrument)
    midi.write(str(target))


def render(output, soundfont, duration):
    command('fluidsynth', '-ni', '-g', '.6', '-o', 'synth.chorus.active=0',
            '-o', 'synth.reverb.active=0', '-F', output/'melody.wav', '-r', '44100',
            soundfont, output/'melody.mid')
    for name in ['melody', 'source', 'vocals']:
        command('ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
                '-i', output/f'{name}.wav', '-af', 'apad', '-t', duration,
                '-codec:a', 'libmp3lame', '-q:a', '2', output/f'{name}.mp3')


def preview(output, notes, duration, transpose):
    # Piano roll uses the singer's register so contour and MIDI can be compared.
    lowest = min((n.pitch for n in notes), default=48)-2
    highest = max((n.pitch for n in notes), default=72)+2
    def y(pitch):
        return 250-(pitch-lowest)/(highest-lowest)*220
    rectangles = ''.join(
        f'<rect x="{n.start/duration*1000:.2f}" y="{y(n.pitch)-3:.2f}" '
        f'width="{(n.end-n.start)/duration*1000:.2f}" height="6" rx="2" fill="#45d7ae">'
        f'<title>MIDI {n.pitch+transpose}, {n.start:.2f}–{n.end:.2f}s</title></rect>'
        for n in notes)
    html = '''<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Piano melody prototype</title><style>
body{font:17px/1.6 system-ui;background:#111923;color:#edf3fa;max-width:1000px;margin:60px auto;padding:24px}
h1{font-size:36px;line-height:1.2}p{color:#b6c4d5}button,a{font:inherit;color:#edf3fa;background:#253448;border:1px solid #506176;border-radius:9px;padding:10px 16px;cursor:pointer;text-decoration:none}button.active{background:#246f60}nav{display:flex;gap:10px;flex-wrap:wrap}audio{width:100%;margin:25px 0}svg{width:100%;background:#182433;border-radius:12px}small{color:#9db0c5}
</style><h1>One clear melody</h1><p>The singer’s tune, extracted separately and played on piano. This is the melody stage; piano accompaniment is not included yet.</p>
<nav><button class="active" data-src="melody.mp3">Piano melody</button><button data-src="vocals.mp3">Isolated singing</button><button data-src="source.mp3">Original song</button></nav>
<audio controls src="melody.mp3" preload="metadata"></audio>
<svg viewBox="0 0 1000 280" role="img" aria-label="Extracted melody piano roll">RECTANGLES<line id="cursor" x1="0" x2="0" y1="0" y2="280" stroke="#fff" opacity=".7"/></svg>
<p><a href="melody.mid" download>Download piano MIDI</a> <a href="melody.mp3" download>Download piano audio</a></p>
<small>30-second study. Timing follows the singing; it has not been quantized for printed notation. Pitch tracking can miss soft articulation and ornamentation.</small>
<script>const player=document.querySelector('audio');document.querySelectorAll('button').forEach(b=>b.onclick=()=>{const time=player.currentTime,playing=!player.paused;player.pause();player.src=b.dataset.src;document.querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));player.onloadedmetadata=()=>{player.currentTime=Math.min(time,player.duration||0);if(playing)player.play().catch(()=>{});};player.load();});player.ontimeupdate=()=>{const x=player.currentTime/DURATION*1000;document.querySelector('#cursor').setAttribute('x1',x);document.querySelector('#cursor').setAttribute('x2',x);};</script></html>'''
    html = html.replace('RECTANGLES', rectangles).replace('DURATION', str(duration))
    html = html.replace('30-second study', f'{duration:g}-second study')
    (output/'index.html').write_text(html)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--start', type=float, default=0)
    parser.add_argument('--duration', type=float, default=30)
    parser.add_argument('--output', type=Path, default=Path('.local/piano-lab/output'))
    parser.add_argument('--models', type=Path, default=Path('.local/piano-lab/models'))
    parser.add_argument('--transpose', type=int, default=12,
                        help='Piano register relative to singer; defaults to one octave up')
    parser.add_argument('--soundfont', type=Path)
    args = parser.parse_args()
    if args.duration <= 0 or args.start < 0:
        parser.error('duration must be positive and start must be nonnegative')
    output = args.output.resolve(); output.mkdir(parents=True, exist_ok=True)
    os.environ['NUMBA_CACHE_DIR'] = str(args.models.resolve()/'numba')
    torch.hub.set_dir(str(args.models.resolve()/'hub'))
    torch.set_num_threads(4)
    torch.manual_seed(0)
    np.random.seed(0)
    started = time.monotonic()
    import pretty_midi
    import torchcrepe
    from demucs.apply import apply_model
    from demucs.pretrained import get_model

    command('ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-ss', args.start,
            '-i', args.input.resolve(), '-t', args.duration, '-ar', '44100', '-ac', '2',
            '-c:a', 'pcm_f32le', output/'source.wav')
    source, sr = sf.read(output/'source.wav', always_2d=True)
    actual_duration = len(source)/sr
    if actual_duration < .1:
        raise ValueError('The requested excerpt contains no audio')
    signature = hashlib.sha256((output/'source.wav').read_bytes()).hexdigest()
    cache_key = {'audio_sha256': signature, 'demucs': 'htdemucs', 'shifts': 0,
                 'crepe': 'full', 'fmin': 65, 'fmax': 900, 'hop': .01}
    cache_file = output/'cache.json'
    cached = json.loads(cache_file.read_text()) == cache_key if cache_file.exists() else False
    if not cached or not (output/'vocals.wav').exists():
        print('Separating vocals from instruments...', flush=True)
        model = get_model('htdemucs').eval()
        mix = torch.tensor(source.T, dtype=torch.float32)
        reference = mix.mean(0); mean = reference.mean(); std = reference.std().clamp_min(1e-8)
        with torch.no_grad():
            stems = apply_model(model, ((mix-mean)/std)[None], shifts=0, split=True,
                                overlap=.25, device='cpu', progress=False)[0]*std+mean
        for index, name in enumerate(model.sources):
            sf.write(output/f'{name}.wav', stems[index].T.numpy(), sr, subtype='FLOAT')
        # Each stage caches only completed data. A failed run cannot bless stale contours.
        cached = False
    if not cached or not (output/'contour.npz').exists():
        print('Extracting vocal pitch...', flush=True)
        vocals, sr = sf.read(output/'vocals.wav', always_2d=True)
        x = torchaudio.functional.resample(torch.tensor(vocals.mean(1), dtype=torch.float32), sr, 16000)
        with torch.no_grad():
            f0, confidence = torchcrepe.predict(x[None], 16000, 160, 65, 900,
                                              model='full', batch_size=256, device='cpu',
                                              return_periodicity=True, pad=True)
        times = np.arange(f0.shape[1])*.01
        wave = x.numpy()
        rms = np.array([np.sqrt(np.mean(wave[max(0, int(t*16000)-320):
                                             min(len(wave), int(t*16000)+320)]**2))
                        for t in times])
        np.savez(output/'contour.npz', f0=f0[0].numpy(), confidence=confidence[0].numpy(), rms=rms)
        cache_file.write_text(json.dumps(cache_key, indent=2))
    contour = np.load(output/'contour.npz')
    notes = decode(contour['f0'], contour['confidence'], contour['rms'])
    notes = [type(n)(n.pitch, n.start, min(n.end, actual_duration), n.velocity, n.confidence)
             for n in notes if n.start < actual_duration]
    write_midi(notes, output/'melody.mid', args.transpose)
    write_midi(notes, output/'melody-vocal-register.mid', 0)
    (output/'notes.json').write_text(json.dumps([n.json() for n in notes], indent=2))
    soundfont = args.soundfont or Path(pretty_midi.__file__).parent/'TimGM6mb.sf2'
    render(output, soundfont, actual_duration)
    preview(output, notes, actual_duration, args.transpose)
    manifest = {'input': str(args.input.resolve()), 'source_start_seconds': args.start,
                'duration_seconds': actual_duration, 'transpose': args.transpose,
                'notes': len(notes), 'elapsed_seconds': round(time.monotonic()-started, 2),
                'stage': 'vocal melody only, no generated accompaniment', **cache_key}
    (output/'manifest.json').write_text(json.dumps(manifest, indent=2))
    print(json.dumps(manifest, indent=2), flush=True)


if __name__ == '__main__':
    main()
