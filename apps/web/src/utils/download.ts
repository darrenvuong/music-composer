/**
 * Download utilities for triggering browser downloads and streaming with progress.
 */

import { ApiError } from './apiClient';

/**
 * User-friendly error messages for export-specific HTTP status codes.
 */
const errorMessages: Record<number, string> = {
  400: 'Invalid export request. Please try again.',
  401: 'Please sign in to export.',
  403: "You don't have permission to export.",
  404: 'Export service not found.',
  413: 'Composition too large to export.',
  429: 'Too many export requests. Please wait.',
  500: 'Export server error. Please try again later.',
  502: 'Export service unavailable. Please try again.',
  503: 'Export service temporarily unavailable.',
};

/**
 * Triggers a browser download of a Blob with the given filename.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Fetches a URL with progress tracking via the ReadableStream API.
 * Calls onProgress with loaded bytes and total size as the download progresses.
 */
export async function fetchWithProgress(
  url: string,
  options: RequestInit,
  onProgress: (loaded: number, total: number) => void
): Promise<Blob> {
  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      throw new ApiError(
        `HTTP ${response.status}`,
        response.status,
        errorMessages[response.status] || 'Export failed. Please try again.'
      );
    }

    const contentLength = Number(response.headers.get('Content-Length')) || 0;
    const reader = response.body!.getReader();

    let receivedLength = 0;
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      chunks.push(value);
      receivedLength += value.length;
      onProgress(receivedLength, contentLength);
    }

    return new Blob(chunks);
  } catch (error) {
    // Re-throw ApiError as-is
    if (error instanceof ApiError) {
      throw error;
    }
    // Wrap network errors with user-friendly message
    throw new ApiError(
      'Network error',
      0,
      'Connection failed. Check your internet and try again.'
    );
  }
}
