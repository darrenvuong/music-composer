/**
 * Track utility functions.
 * Pure functions for working with tracks, decoupled from state management.
 */
import type { Track } from 'types';

/**
 * Get active tracks based on mute/solo state.
 * If any track is soloed, only soloed (non-muted) tracks play.
 * Otherwise, all non-muted tracks play.
 */
export function getActiveTracks(tracks: Track[]): Track[] {
  const soloedTracks = tracks.filter(t => t.solo);
  if (soloedTracks.length > 0) {
    // Only soloed tracks that aren't muted
    return soloedTracks.filter(t => !t.muted);
  }
  // All non-muted tracks
  return tracks.filter(t => !t.muted);
}

/**
 * Get IDs of active tracks.
 */
export function getActiveTrackIds(tracks: Track[]): Set<string> {
  return new Set(getActiveTracks(tracks).map(t => t.id));
}

/**
 * Apply track volume to note velocity.
 * Volume is 0-1, velocity is 0-127.
 * Result is clamped to valid MIDI velocity range (1-127).
 */
export function applyTrackVolume(velocity: number, trackVolume: number): number {
  const adjusted = Math.round(velocity * trackVolume);
  return Math.max(1, Math.min(127, adjusted));
}

/**
 * Build a map of track IDs to their volume values.
 */
export function buildTrackVolumeMap(tracks: Track[]): Map<string, number> {
  const volumeMap = new Map<string, number>();
  for (const track of tracks) {
    volumeMap.set(track.id, track.volume ?? 1);
  }
  return volumeMap;
}

/**
 * Build a map of track IDs to their instrument IDs.
 */
export function buildTrackInstrumentMap(tracks: Track[]): Record<string, string> {
  const instrumentMap: Record<string, string> = {};
  for (const track of tracks) {
    instrumentMap[track.id] = track.instrumentId ?? 'piano';
  }
  return instrumentMap;
}

/**
 * Get unique instrument IDs from tracks.
 */
export function getUniqueInstrumentIds(tracks: Track[]): string[] {
  return [...new Set(tracks.map(t => t.instrumentId ?? 'piano'))];
}
