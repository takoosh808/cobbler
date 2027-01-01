export type ImageType = "image/jpeg" | "image/png";

export interface CleanImage {
  readonly contentType: ImageType;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const keptChunks: ReadonlyMap<string, (length: number) => boolean> = new Map([
  ["IHDR", (length: number) => length === 13],
  ["PLTE", (length: number) => length <= 768],
  ["tRNS", (length: number) => length <= 256],
  ["gAMA", (length: number) => length === 4],
  ["cHRM", (length: number) => length === 32],
  ["sRGB", (length: number) => length === 1],
  ["IDAT", () => true],
  ["IEND", (length: number) => length === 0],
]);

const frameMarkers = new Set([0xc0, 0xc1, 0xc2]);
const tableMarkers = new Set([0xc4, 0xdb, 0xdd]);
const startOfScan = 0xda;
const endOfImage = 0xd9;
const adobeMarker = 0xee;
const adobeName = "Adobe";

function byteAt(bytes: Uint8Array, index: number): number {
  return bytes[index] ?? -1;
}

function uint16(bytes: Uint8Array, index: number): number {
  return byteAt(bytes, index) * 0x100 + byteAt(bytes, index + 1);
}

function uint32(bytes: Uint8Array, index: number): number {
  return uint16(bytes, index) * 0x10000 + uint16(bytes, index + 2);
}

function text(bytes: Uint8Array, from: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(from, from + length));
}

function join(parts: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const joined = new Uint8Array(
    parts.reduce((total, part) => total + part.length, 0),
  );
  let at = 0;
  for (const part of parts) {
    joined.set(part, at);
    at += part.length;
  }
  return joined;
}

function cleanPng(bytes: Uint8Array): CleanImage | null {
  const parts = [bytes.subarray(0, pngSignature.length)];
  let at = pngSignature.length;
  let size: { width: number; height: number } | null = null;
  let hasData = false;
  while (at + 12 <= bytes.length) {
    const length = uint32(bytes, at);
    const type = text(bytes, at + 4, 4);
    const end = at + 12 + length;
    const fits = keptChunks.get(type);
    if (end > bytes.length || !/^[A-Za-z]{4}$/.test(type)) {
      return null;
    }
    if ((size === null) !== (type === "IHDR")) {
      return null;
    }
    if (fits) {
      if (!fits(length)) {
        return null;
      }
      parts.push(bytes.subarray(at, end));
    } else if (/^[A-Z]/.test(type)) {
      return null;
    }
    if (type === "IHDR") {
      size = { width: uint32(bytes, at + 8), height: uint32(bytes, at + 12) };
    }
    hasData ||= type === "IDAT";
    if (type === "IEND") {
      return size && hasData
        ? { contentType: "image/png", ...size, bytes: join(parts) }
        : null;
    }
    at = end;
  }
  return null;
}

function endOfScanData(bytes: Uint8Array, from: number): number {
  let at = from;
  while (at < bytes.length) {
    if (byteAt(bytes, at) === 0xff) {
      const next = byteAt(bytes, at + 1);
      if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
        at += 2;
        continue;
      }
      if (next !== 0xff) {
        return at;
      }
    }
    at += 1;
  }
  return at;
}

function cleanJpeg(bytes: Uint8Array): CleanImage | null {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let at = 2;
  let size: { width: number; height: number } | null = null;
  let scanned = false;
  while (byteAt(bytes, at) === 0xff) {
    const marker = byteAt(bytes, at + 1);
    if (marker === 0xff) {
      at += 1;
      continue;
    }
    if (marker === endOfImage) {
      parts.push(bytes.subarray(at, at + 2));
      return size && scanned
        ? { contentType: "image/jpeg", ...size, bytes: join(parts) }
        : null;
    }
    const length = uint16(bytes, at + 2);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) {
      return null;
    }
    const segment = bytes.subarray(at, end);
    if (frameMarkers.has(marker)) {
      if (size || length < 8) {
        return null;
      }
      size = { height: uint16(bytes, at + 5), width: uint16(bytes, at + 7) };
      parts.push(segment);
    } else if (tableMarkers.has(marker)) {
      parts.push(segment);
    } else if (marker === startOfScan) {
      const next = endOfScanData(bytes, end);
      parts.push(bytes.subarray(at, next));
      scanned = true;
      at = next;
      continue;
    } else if (
      marker === adobeMarker &&
      length === 14 &&
      text(bytes, at + 4, adobeName.length) === adobeName
    ) {
      parts.push(segment);
    } else if (!((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe)) {
      return null;
    }
    at = end;
  }
  return null;
}

export function cleanImage(bytes: Uint8Array): CleanImage | null {
  if (pngSignature.every((value, index) => bytes[index] === value)) {
    return cleanPng(bytes);
  }
  return byteAt(bytes, 0) === 0xff && byteAt(bytes, 1) === 0xd8
    ? cleanJpeg(bytes)
    : null;
}
