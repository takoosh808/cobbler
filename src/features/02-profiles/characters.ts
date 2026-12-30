export const invisibleRanges: readonly (readonly [number, number])[] = [
  [0x0, 0x0],
  [0x1, 0x1f],
  [0x7f, 0x9f],
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x600, 0x605],
  [0x61c, 0x61c],
  [0x6dd, 0x6dd],
  [0x70f, 0x70f],
  [0x890, 0x891],
  [0x8e2, 0x8e2],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x206f],
  [0x2800, 0x2800],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0xfff0, 0xfffb],
  [0x110bd, 0x110bd],
  [0x110cd, 0x110cd],
  [0x13430, 0x1343f],
  [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a],
  [0xe0000, 0xe0fff],
  [0xd800, 0xdfff],
  [0xe000, 0xf8ff],
  [0xfffc, 0xfffc],
  [0x16fe4, 0x16fe4],
  [0x1d159, 0x1d159],
  [0xf0000, 0xffffd],
  [0x100000, 0x10fffd],
];

const layout: ReadonlySet<number> = new Set([0x9, 0xa, 0xd]);

function isInvisible(codePoint: number): boolean {
  return invisibleRanges.some(
    ([first, last]) => codePoint >= first && codePoint <= last,
  );
}

export function hasInvisible(value: string): boolean {
  return Array.from(value).some((character) =>
    isInvisible(character.codePointAt(0) ?? 0),
  );
}

export function hasInvisibleBeyondLayout(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return !layout.has(codePoint) && isInvisible(codePoint);
  });
}

const visibleBase = /[^\p{M}\p{Zs}]/u;

export function hasVisibleBase(value: string): boolean {
  return visibleBase.test(value);
}

export const hiddenCharacterRule =
  "Hidden characters, such as zero-width spaces, text direction controls and control characters, are not allowed.";

const attachedJoiner = /(\S)(?:\uFE0F?[\u200C\u200D]|\uFE0F)/gu;

export function withoutJoiners(value: string): string {
  return value.replace(attachedJoiner, (match: string, base: string) =>
    isInvisible(base.codePointAt(0) ?? 0) ? match : base,
  );
}
