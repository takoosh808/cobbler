import path from "node:path";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: path.join(root, "eslint.config.mjs"),
});

async function ruleIds(code: string, file = "src/shared/index.ts") {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(root, file),
  });
  return result?.messages.map((message) => message.ruleId) ?? [];
}

beforeAll(async () => {
  await ruleIds("export const a = 1;");
}, 60_000);

const boundary = "local/import-boundary";

describe("import boundary", () => {
  it.each([
    'import "../../lib/x";',
    'import a from "../../coverage/x"; export { a };',
    'export * from "../../.next/x";',
    'export { a } from "../../next-env.d";',
    'export const a = import("../../lib/x");',
    "export const a = (name: string) => import(name);",
    'export const a: unknown = require("../../lib/x");',
    "export const a = require;",
    'import a = require("../../lib/x"); export { a };',
    'export type A = import("../../lib/x").A;',
    'export const a = new URL("../../lib/x.js", import.meta.url);',
    'import "react/../../lib/x";',
    'import "/lib/x";',
    'import "data:text/javascript,0";',
    'import "https://example.com/x.js";',
    'import "../../tooling/eslint/index.mjs";',
  ])("rejects %s", async (code) => {
    expect(await ruleIds(code)).toContain(boundary);
  });

  it.each([
    'import "../features/05-delivery";',
    'import "react";',
    'import "../../node_modules/react";',
  ])("allows %s", async (code) => {
    expect(await ruleIds(code)).not.toContain(boundary);
  });

  it("rejects stylesheets escaping the source folders", async () => {
    const ids = await ruleIds('@import "../lib/x.css";', "app/probe.css");
    expect(ids).toContain(boundary);
  });
});

describe("declaration files", () => {
  it.each(["src/shared/a.d.css.ts", "app/a.d.json.ts", "tests/a.d.x.y.ts"])(
    "rejects %s",
    async (file) => {
      const config: unknown = await eslint.calculateConfigForFile(
        path.join(root, file),
      );
      expect(config).toHaveProperty(["rules", "local/typescript-only"]);
    },
  );
});

describe("root proxy", () => {
  it("gets the strict source rules", async () => {
    const config: unknown = await eslint.calculateConfigForFile(
      path.join(root, "proxy.ts"),
    );
    expect(config).toHaveProperty(["rules", "local/import-boundary"]);
    expect(config).not.toHaveProperty(["rules", "local/outside-source"]);
  });
});

describe("banned constructs", () => {
  it.each([
    ["#!hidden note\nexport const a = 1;", "local/no-comments"],
    [
      "export const a: any = 1;",
      "@typescript-eslint/no-explicit-any",
    ],
    [
      "export const a = (b: unknown) => b as string;",
      "@typescript-eslint/consistent-type-assertions",
    ],
    [
      "export const a = (b: unknown) => <string>b;",
      "@typescript-eslint/consistent-type-assertions",
    ],
    [
      "export const a = (b?: string) => b!;",
      "@typescript-eslint/no-non-null-assertion",
    ],
    ["export class A { b!: string; }", "no-restricted-syntax"],
    ["export class A { accessor c!: string; }", "no-restricted-syntax"],
    [
      'export const a = (b: unknown): b is string => typeof b === "string";',
      "no-restricted-syntax",
    ],
    [
      "export function a(b: unknown): asserts b {}",
      "no-restricted-syntax",
    ],
    ["declare global { interface X { y: 1 } }", "no-restricted-syntax"],
    ["interface Body { y: 1 } export type A = Body;", "no-restricted-syntax"],
    [
      "export function a(b: unknown): string; export function a(b: unknown) { return b; }",
      "no-restricted-syntax",
    ],
    [
      "export class A { b(c: unknown): string; b(c: unknown) { return c; } }",
      "no-restricted-syntax",
    ],
    [
      "export class A { constructor(b: string); constructor(b: unknown) {} }",
      "no-restricted-syntax",
    ],
    ["declare const a: string; export const b = a;", "no-restricted-syntax"],
    ["declare let a: string; export const b = a;", "no-restricted-syntax"],
    [
      "declare function a(): string; export const b = a;",
      "no-restricted-syntax",
    ],
    ["declare class A {} export const b = A;", "no-restricted-syntax"],
    ["declare enum A { b } export const c = A;", "no-restricted-syntax"],
    ["export class A { declare b: string; }", "no-restricted-syntax"],
    ["interface Array<T> { b: T }", "local/require-module"],
    ["const a = 1;", "local/require-module"],
  ])("rejects %s", async (code, ruleId) => {
    expect(await ruleIds(code)).toContain(ruleId);
  });

  it("allows const assertions", async () => {
    expect(await ruleIds("export const a = [1] as const;")).toEqual([]);
  });
});

describe("supabase sources", () => {
  it("get the same strict rules as src", async () => {
    const config: unknown = await eslint.calculateConfigForFile(
      path.join(root, "supabase/functions/a.ts"),
    );

    for (const rule of [
      "local/import-boundary",
      "local/require-module",
      "@typescript-eslint/no-unsafe-assignment",
    ]) {
      expect(config).toHaveProperty(["rules", rule]);
    }
    expect(config).not.toHaveProperty(["rules", "local/outside-source"]);
  });
});
