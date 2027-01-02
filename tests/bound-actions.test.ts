import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");

describe("forms posted without JavaScript", () => {
  it("never bind a server action in a client component", () => {
    const client = globSync("{app,src}/**/*.{ts,tsx}", { cwd: root }).filter(
      (file) =>
        readFileSync(path.join(root, file), "utf8").startsWith('"use client"'),
    );
    expect(client.length).toBeGreaterThan(0);
    expect(
      client.filter((file) =>
        readFileSync(path.join(root, file), "utf8").includes(".bind("),
      ),
    ).toEqual([]);
  });
});
