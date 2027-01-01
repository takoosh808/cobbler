import { describe, expect, it } from "vitest";
import { cleanImage } from "../src/features/08-page-images/bytes";
import { jpeg, place, png } from "./image-bytes";

const text = (bytes: Uint8Array | undefined) =>
  Buffer.from(bytes ?? []).toString("latin1");

describe("image bytes", () => {
  it.each([
    ["image/jpeg", jpeg(), jpeg({ extra: false })],
    ["image/png", png(), png({ extra: false })],
  ])("removes metadata from %s and keeps the picture", (type, dirty, clean) => {
    expect(text(dirty)).toContain(place);
    const result = cleanImage(dirty);
    expect(result).toMatchObject({ contentType: type, width: 3, height: 2 });
    expect(text(result?.bytes)).toBe(text(clean));
  });

  it("refuses other types and files that are not complete", () => {
    for (const bytes of [
      new Uint8Array(),
      Buffer.from("GIF89a\u0001\u0000"),
      Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      Buffer.from("RIFF\0\0\0\0WEBPVP8 "),
      jpeg().subarray(0, 40),
      png().subarray(0, 40),
      new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
    ]) {
      expect(cleanImage(bytes)).toBeNull();
    }
  });
});
