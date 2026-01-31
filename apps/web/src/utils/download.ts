/**
 * Download utilities for triggering browser downloads and streaming with progress.
 */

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
  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`HTTP error ${response.status}`);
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
}
