/**
 * Record the frontend audio output during real playback.
 *
 * Taps into the live audio graph via MediaStreamDestination + MediaRecorder
 * and captures the exact output as a file. Pairs with playComposition() —
 * the caller starts recording, triggers playback, and recording stops
 * automatically when playback completes.
 */

import { RECORD_REVERB_TAIL_MS } from './audioConfig';

export interface RecordingSession {
  /** Call when playback is complete. Waits for reverb tail then stops. */
  stop: () => Promise<Blob>;
  /** Abort recording without producing output. */
  abort: () => void;
}

/**
 * Start recording from the master output node.
 * Returns a session object — call session.stop() after playback ends
 * to get the recorded audio blob.
 */
export function startRecording(masterOutput: GainNode): RecordingSession {
  const audioContext = masterOutput.context as AudioContext;
  const streamDest = audioContext.createMediaStreamDestination();
  masterOutput.connect(streamDest);

  const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
    ? 'audio/webm;codecs=opus'
    : 'audio/webm';
  const recorder = new MediaRecorder(streamDest.stream, { mimeType });
  const chunks: Blob[] = [];
  let aborted = false;

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.start(100); // collect chunks every 100ms

  return {
    stop: () => new Promise<Blob>((resolve) => {
      if (aborted) {
        resolve(new Blob([], { type: mimeType }));
        return;
      }

      // Wait for reverb tail before stopping
      setTimeout(() => {
        recorder.onstop = () => {
          masterOutput.disconnect(streamDest);
          resolve(new Blob(chunks, { type: mimeType }));
        };
        if (recorder.state !== 'inactive') {
          recorder.stop();
        } else {
          masterOutput.disconnect(streamDest);
          resolve(new Blob(chunks, { type: mimeType }));
        }
      }, RECORD_REVERB_TAIL_MS);
    }),

    abort: () => {
      aborted = true;
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      masterOutput.disconnect(streamDest);
    },
  };
}
