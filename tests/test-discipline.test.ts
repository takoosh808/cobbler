import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const eslint = new ESLint({
  cwd: root,
  overrideConfigFile: path.join(root, "eslint.config.mjs"),
  overrideConfig: {
    languageOptions: {
      parserOptions: { project: false, projectService: false },
    },
  },
  ruleFilter: ({ ruleId }) =>
    ruleId === "local/test-discipline" || ruleId === "max-lines",
});

async function ruleIds(code: string, file = "tests/delivery.test.ts") {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(root, file),
  });
  return result?.messages.map((message) => message.ruleId) ?? [];
}

const header = 'import { describe, it, test } from "vitest";\nexport {};\n';
const discipline = "local/test-discipline";

describe("test discipline", { timeout: 60_000 }, () => {
  it.each([
    'it("a", () => 1); it("a", () => 2);',
    'describe("a", () => { test("b", () => 1); test("b", () => 2); });',
    'it.only("a", () => 1);',
    'describe.skip("a", () => 1);',
    'it.todo("a");',
    'test.fixme("a", () => 1);',
    'it.skipIf(true)("a", () => 1);',
    'it("a", { skip: true }, () => 1);',
    'xit("a", () => 1);',
    "setTimeout(() => 1, 5);",
    "globalThis.setTimeout(() => 1, 5);",
    "export const a = (p: { waitForTimeout: (n: number) => void }) => { p.waitForTimeout(1); };",
    'import { setTimeout as wait } from "node:timers/promises"; export { wait };',
  ])("rejects %s", async (code) => {
    expect(await ruleIds(header + code)).toContain(discipline);
  });

  it("allows the same title in separate groups", async () => {
    const code =
      'describe("a", () => { it("c", () => 1); }); describe("b", () => { it("c", () => 1); });';
    expect(await ruleIds(header + code)).not.toContain(discipline);
  });

  it("limits the length of test files only", async () => {
    const long = "export const a = 1;\n".repeat(201);
    expect(await ruleIds(long)).toContain("max-lines");
    expect(await ruleIds(long, "src/shared/index.ts")).not.toContain(
      "max-lines",
    );
  });
});
