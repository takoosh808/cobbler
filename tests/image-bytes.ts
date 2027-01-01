const ascii = (text: string) => [...Buffer.from(text, "latin1")];

const segment = (marker: number, data: readonly number[]) => [
  0xff,
  marker,
  (data.length + 2) >> 8,
  (data.length + 2) & 0xff,
  ...data,
];

const chunk = (type: string, data: readonly number[]) => [
  0,
  0,
  data.length >> 8,
  data.length & 0xff,
  ...ascii(type),
  ...data,
  0,
  0,
  0,
  0,
];

export const place = "GPS 47.6062 N 122.3321 W";

const frame = (width: number) =>
  segment(0xc0, [8, 0, 2, width >> 8, width & 0xff, 1, 1, 0x11, 0]);

const scan = [
  ...segment(0xda, [1, 1, 0, 0, 63, 0]),
  0x12,
  0xff,
  0x00,
  0xff,
  0xd0,
  0x34,
];

export function jpeg({ width = 3, extra = true } = {}): Uint8Array {
  const metadata = extra
    ? [
        ...segment(0xe1, ascii(`Exif\0\0${place}`)),
        ...segment(0xe1, ascii(`http://ns.adobe.com/xap/1.0/\0${place}`)),
        ...segment(0xed, ascii(`Photoshop 3.0\0${place}`)),
        ...segment(0xfe, ascii(place)),
      ]
    : [];
  return new Uint8Array([
    0xff,
    0xd8,
    ...metadata,
    ...segment(0xdb, [0, 1]),
    ...frame(width),
    ...scan,
    0xff,
    0xd9,
    ...(extra ? ascii(place) : []),
  ]);
}

export function png({ extra = true } = {}): Uint8Array {
  const metadata = extra
    ? [
        ...chunk("eXIf", ascii(place)),
        ...chunk("tEXt", ascii(`Location\0${place}`)),
        ...chunk("iTXt", ascii(`XML:com.adobe.xmp\0${place}`)),
      ]
    : [];
  return new Uint8Array([
    0x89,
    ...ascii("PNG\r\n"),
    0x1a,
    0x0a,
    ...chunk("IHDR", [0, 0, 0, 3, 0, 0, 0, 2, 8, 2, 0, 0, 0]),
    ...metadata,
    ...chunk("IDAT", [1, 2, 3]),
    ...chunk("IEND", []),
    ...(extra ? ascii(place) : []),
  ]);
}
