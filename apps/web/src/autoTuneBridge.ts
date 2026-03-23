/**
 * Automation bridge for Playwright-based audio tuning.
 *
 * Exposes window.__autoTune with methods to import MIDI files and export
 * stems programmatically. Only loaded in dev mode.
 */

import { transcribeMidi, toComposition } from 'midi-transcriber';
import { exportAllStems } from 'audio-bridge';
import { useCompositionStore } from 'music-engine';

interface AutoTuneBridge {
  importMidi: (base64: string, filename: string) => { title: string; tracks: number };
  exportAllStems: () => Promise<Array<{ trackName: string; data: string }>>;
  getComposition: () => unknown | null;
}

declare global {
  interface Window {
    __autoTune?: AutoTuneBridge;
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function arrayBufferToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

window.__autoTune = {
  importMidi(base64: string, filename: string) {
    const buffer = base64ToArrayBuffer(base64);
    const result = transcribeMidi(buffer);
    const name = filename.replace(/\.mid$/i, '').replace(/\.midi$/i, '');
    const composition = toComposition(result, name);
    useCompositionStore.getState().setComposition(composition);
    return { title: composition.title, tracks: composition.tracks.length };
  },

  async exportAllStems() {
    const composition = useCompositionStore.getState().composition;
    if (!composition) throw new Error('No composition loaded');

    const stems = await exportAllStems(composition, {
      format: 'wav',
      onProgress: (trackId, progress) => {
        const track = composition.tracks.find(t => t.id === trackId);
        console.log(`[auto-tune] ${track?.name || trackId}: ${progress.toFixed(0)}%`);
      },
    });

    const results: Array<{ trackName: string; data: string }> = [];
    for (const stem of stems) {
      const data = await arrayBufferToBase64(stem.blob);
      results.push({ trackName: stem.trackName, data });
    }
    return results;
  },

  getComposition() {
    return useCompositionStore.getState().composition;
  },
};

console.log('[auto-tune] Bridge loaded — window.__autoTune available');
