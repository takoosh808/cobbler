import css from "@eslint/css";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import { describe, it } from "vitest";
import rule from "../tooling/eslint/no-comments.mjs";

RuleTester.describe = describe;
RuleTester.it = it;

const forbidden = { messageId: "forbidden" };

new RuleTester({
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
}).run("no-comments", rule, {
  valid: [
    "const a = 1;",
    "#!/usr/bin/env node\nconst a = 1;",
    'const url = "https://example.com/*not*/";',
    "const a = <p>// text</p>;",
  ],
  invalid: [
    {
      code: "#!note\nconst a = 1;",
      options: [{ shebang: "forbid" }],
      errors: [{ messageId: "shebang" }],
    },
    { code: "// note", errors: [forbidden] },
    { code: "const a = 1; /* note */", errors: [forbidden] },
    { code: "/** doc */\nconst a = 1;", errors: [forbidden] },
    { code: "const a = <p>{/* note */}</p>;", errors: [forbidden] },
    { code: '/// <reference types="node" />', errors: [forbidden] },
    { code: "// eslint-disable-next-line\nconst a = 1;", errors: [forbidden] },
  ],
});

new RuleTester({ plugins: { css }, language: "css/css" }).run(
  "no-comments in css",
  rule,
  {
    valid: ["a { color: red; }"],
    invalid: [{ code: "/* note */ a { color: red; }", errors: [forbidden] }],
  },
);
