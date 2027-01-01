import css from "@eslint/css";
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";
import local from "./tooling/eslint/index.mjs";

const scripts = "**/*.{js,jsx,mjs,cjs}";
const typed = "**/*.{ts,tsx,mts,cts}";
const folders = "{app,src,tests,supabase}";
const sources = `${folders}/**/*`;
const rootSources = "proxy.ts";

const definiteAssignment = {
  selector:
    ":matches(PropertyDefinition, AccessorProperty, VariableDeclarator)[definite=true]",
  message: "Definite assignment assertions are not allowed.",
};

export default defineConfig(
  globalIgnores([
    ".next/**",
    "coverage/**",
    "next-env.d.ts",
    `!${folders}/**/node_modules/`,
  ]),
  {
    linterOptions: {
      noInlineConfig: true,
      reportUnusedDisableDirectives: "error",
    },
  },
  {
    files: [scripts, typed],
    extends: [js.configs.recommended],
    plugins: { local },
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: { "local/no-comments": "error" },
  },
  {
    files: [typed],
    extends: [tseslint.configs.strictTypeChecked],
    plugins: { "react-hooks": reactHooks, "@next/next": next },
    languageOptions: {
      parserOptions: {
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...next.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-check": true,
          "ts-expect-error": true,
          "ts-ignore": true,
          "ts-nocheck": true,
        },
      ],
      "no-restricted-syntax": ["error", definiteAssignment],
    },
  },
  {
    files: ["src/shared/database.types.ts"],
    rules: { "@typescript-eslint/no-redundant-type-constituents": "off" },
  },
  {
    files: [`${sources}.{js,jsx,mjs,cjs,ts,tsx,mts,cts}`, rootSources],
    plugins: { local },
    rules: {
      "local/no-comments": ["error", { shebang: "forbid" }],
      "local/import-boundary": "error",
      "local/require-module": "error",
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-restricted-syntax": [
        "error",
        definiteAssignment,
        {
          selector:
            "ExpressionStatement > AwaitExpression > CallExpression[callee.object.property.name='auth'][callee.property.name=/^(signUp|signInWithPassword|updateUser|verifyOtp|resetPasswordForEmail)$/]",
          message: "Check the returned auth error before relying on the session or account change.",
        },
        {
          selector:
            "ExpressionStatement > AwaitExpression > CallExpression[callee.object.object.property.name='auth'][callee.object.property.name='admin'][callee.property.name='createUser']",
          message: "Check the returned error before relying on the created account.",
        },
        {
          selector: "TSTypePredicate",
          message:
            "Type predicates are unchecked assertions. Validate with a schema.",
        },
        {
          selector: "TSModuleDeclaration",
          message: "Ambient and module augmentations are not allowed.",
        },
        {
          selector:
            "TSDeclareFunction, MethodDefinition > TSEmptyBodyFunctionExpression",
          message:
            "Overloads and ambient functions are unchecked. Use a union or generic.",
        },
        {
          selector:
            ":matches(VariableDeclaration, ClassDeclaration, TSEnumDeclaration, PropertyDefinition, AccessorProperty)[declare=true]",
          message: "Ambient declarations are not checked against any value.",
        },
        {
          selector:
            "TSInterfaceDeclaration[id.name=/^(Body|JSON|Request|Response)$/]",
          message: "Redeclaring built-in data types is not allowed.",
        },
      ],
    },
  },
  {
    files: [`${sources}.d.{ts,mts,cts}`, `${sources}.d.*.ts`],
    plugins: { local },
    rules: { "local/typescript-only": "error" },
  },
  {
    files: [scripts, typed],
    ignores: [
      "{app,src,tests,supabase,tooling,scripts,.claude,.github}/**",
      "*.config.{ts,mjs}",
      rootSources,
    ],
    plugins: { local },
    rules: { "local/outside-source": "error" },
  },
  {
    files: [`${sources}.{js,jsx,mjs,cjs}`],
    plugins: { local },
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    rules: { "local/typescript-only": "error" },
  },
  {
    files: ["tests/**/*.{ts,tsx,mts,cts}", "scripts/tests/**/*.mjs"],
    plugins: { local },
    rules: {
      "local/test-discipline": "error",
      "max-lines": ["error", { max: 200 }],
    },
  },
  {
    files: ["**/*.css"],
    plugins: { css, local },
    language: "css/css",
    rules: { "local/no-comments": "error" },
  },
  {
    files: [`${sources}.css`],
    plugins: { css, local },
    language: "css/css",
    rules: { "local/import-boundary": "error" },
  },
);
