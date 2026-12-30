"""Recover original full-song parts; preserve the existing short vocal archive."""
from pathlib import Path
import os,json,time,sys
import numpy as np
import soundfile as sf
import torch
import librosa
from demucs.pretrained import get_model
from demucs.apply import apply_model
ROOT=Path(__file__).resolve().parents[2];LAB=ROOT/'.local/piano-lab'
OUT=LAB/('experiments/full-song/source-audit' if '--all-stems' in sys.argv else 'experiments/full-song/source-parts');OUT.mkdir(parents=True,exist_ok=True)
os.environ['NUMBA_CACHE_DIR']=str(LAB/'models/numba')
torch.set_num_threads(4);torch.manual_seed(0);np.random.seed(0)
torch.hub.set_dir(str(LAB/'models/hub'))
start=time.monotonic()
audio,sr=librosa.load(LAB/'experiments/full-song/original-full.mp3',sr=44100,mono=False)
wave=torch.tensor(audio,dtype=torch.float32)
mono=wave.mean(0);mean,std=mono.mean(),mono.std().clamp_min(1e-8)
model=get_model('htdemucs_6s').eval()
print('Separating entire recording',wave.shape[-1]/sr,'seconds',flush=True)
with torch.inference_mode():
    stems=apply_model(model,((wave-mean)/std)[None],shifts=0,split=True,
                      overlap=.25,device='cpu',progress=True)[0]*std+mean
for name in (model.sources if '--all-stems' in sys.argv else ('piano','bass','vocals')):
    sf.write(OUT/f'{name}.flac',stems[model.sources.index(name)].T.numpy(),sr,subtype='PCM_24')
    print('Saved',name,flush=True)
(OUT/'separation.json').write_text(json.dumps({
    'model':'htdemucs_6s','checkpoint':'5c90dfd2-34c22ccb.th','shifts':0,'overlap':.25,
    'seed':0,'device':'cpu','normalization':'global mono mean/std, restored after separation',
    'duration':wave.shape[-1]/sr,'saved_format':'24-bit FLAC to conserve disk',
    'elapsed_seconds':time.monotonic()-start,
    'hypothesis':'Recover source piano and bass instead of inventing unrelated accompaniment',
    'limits':'Separated sources may contain leakage and missing notes; this is not true studio multitrack audio.'},indent=2))
