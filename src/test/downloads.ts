import { vi } from 'vitest';

export interface SavedFile {
  name: string;
  blob: Blob | undefined;
}

/**
 * Stands in for the browser's file download and returns the files "saved" so
 * far. jsdom has no `URL.createObjectURL`, so each blob is kept under a made-up
 * address; the anchor click that would start the download records the file.
 */
export function captureDownloads(): SavedFile[] {
  const blobs = new Map<string, Blob>();
  const saved: SavedFile[] = [];
  let count = 0;
  URL.createObjectURL = vi.fn((blob: Blob) => {
    count += 1;
    const url = `blob:love-logs/${count}`;
    blobs.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(this: HTMLAnchorElement) {
    saved.push({ name: this.download, blob: blobs.get(this.href) });
  });
  return saved;
}
