import assert from "node:assert/strict";
import { test } from "node:test";
import { contentProblem, isGeneratedPath, pathProblem } from "../lib/policy.mjs";
import { isProtectedPath } from "../lib/protected.mjs";

test("allows only the source index as Markdown under src", () => {
  assert.equal(pathProblem("src/context.md"), null);
  assert.ok(pathProblem("src/notes.md"));
  assert.ok(pathProblem("src/features/context.md"));
  assert.ok(pathProblem("app/context.md"));
});

test("protects guardrail and build configuration", () => {
  const paths = [
    ".github/workflows/ci.yml",
    "scripts/tests/test-policy.mjs",
    "tooling/eslint/index.mjs",
    "src/eslint.config.js",
    "tests/tsconfig.json",
    "package.json",
    "next.config.ts",
    "proxy.ts",
    ".babelrc",
    ".babelrc.json",
    "babel.config.json",
    ".postcssrc",
    ".postcssrc.yml",
    "src/postcss.config.cjs",
    "vitest.workspace.ts",
    "vercel.json",
    "CLAUDE.md",
    "vision.md",
    "src/node_modules/x/index.js",
  ];
  for (const path of paths) {
    assert.equal(isProtectedPath(path), true, path);
  }
});

test("leaves product code unprotected", () => {
  for (const path of ["app/page.tsx", "src/shared/index.ts", "tests/a.test.ts", "context/shared.md", "README.md"]) {
    assert.equal(isProtectedPath(path), false, path);
  }
});

test("detects generated output only where it is generated", () => {
  for (const path of ["coverage/a.ts", ".next/a.js", "out/a.js", "build/a.js", "next-env.d.ts", "a.tsbuildinfo"]) {
    assert.equal(isGeneratedPath(path), true, path);
    assert.ok(pathProblem(path), path);
  }
  assert.equal(isGeneratedPath("src/features/05-delivery/build/a.ts"), false);
});

test("accepts allowed files", () => {
  const paths = [
    "app/layout.tsx",
    "app/globals.css",
    "app/favicon.ico",
    "src/features/01-accounts/index.ts",
    "supabase/migrations/1_init.sql",
    "tooling/eslint/no-comments.d.mts",
    "public/logo.svg",
    "context/shared.md",
    ".github/CODEOWNERS",
    "next.config.ts",
    "README.md",
  ];
  for (const path of paths) {
    assert.equal(pathProblem(path), null, path);
  }
});

test("rejects unlinted file types and stray source", () => {
  const paths = [
    "src/a.sh",
    "src/a.scss",
    "app/a.mdx",
    "src/a.jsonc",
    "tests/a.js",
    "src/a.TS",
    "src/.hidden/a.ts",
    "lib/x.js",
    "lib/x.d.ts",
    "helper.js",
    "public/sw.js",
    "src/node_modules/x/index.js",
  ];
  for (const path of paths) {
    assert.ok(pathProblem(path), path);
  }
});

test("finds comments in SQL, including function bodies", () => {
  const commented = [
    "-- why\nselect 1;",
    "select 1; /* why */",
    "create function f() returns int as $$\n-- why\nselect 1\n$$ language sql;",
    "select $$'$$; -- why",
    "select $a$ $b$ $a$; -- why",
    "select E'it\\'s'; -- why",
  ];
  for (const text of commented) {
    assert.ok(contentProblem("supabase/a.sql", text), text);
  }
  const clean = ["select '--not', '/*not*/', \"a--b\", 'it''s';", "select 5 - -1;", "select $$plain$$;"];
  for (const text of clean) {
    assert.equal(contentProblem("supabase/a.sql", text), null, text);
  }
});

test("rejects active content in SVG and XML", () => {
  const active = [
    "<svg><script>a()</script></svg>",
    "<svg><svg:script>a()</svg:script></svg>",
    '<svg onload="a()"></svg>',
    "<svg><a x='1'onclick = 'a()'/></svg>",
    "<svg/onload=a()>",
    '<svg><a href="javascript:a()"/></svg>',
    '<svg><a xlink:href="JavaScript:a()"/></svg>',
    '<svg><a href="&#106;ava&#x73;cript&colon;a()"/></svg>',
    '<svg><a href="java&#9;script:a()"/></svg>',
    '<svg><a href="data:text/html,x"/></svg>',
    '<svg><set attributeName="href" to="x"/></svg>',
    '<svg><animate attributeName="xlink:href" values="x"/></svg>',
    "<svg><foreignObject/></svg>",
    '<!DOCTYPE svg [<!ENTITY a "x">]><svg/>',
    '<?xml-stylesheet href="x.xsl"?><svg/>',
    '<?xml version="1.0" encoding="UTF-7"?><svg/>',
    "<\0s\0v\0g\0>\0",
  ];
  for (const text of active) {
    assert.ok(contentProblem("public/a.svg", text), text);
    assert.ok(contentProblem("public/a.xml", text), text);
  }
  const clean =
    '<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><a href="https://example.com/on"><path d="M0 0h1v1z" stroke-linejoin="round"/></a><text>one &amp; only</text></svg>';
  assert.equal(contentProblem("public/a.svg", clean), null);
});

test("allows only clean email templates as HTML, and only in supabase", () => {
  const path = "supabase/templates/a.html";
  assert.equal(pathProblem(path), null);
  assert.equal(contentProblem(path, '<a href="{{ .SiteURL }}/auth/confirm">x</a>'), null);
  assert.ok(contentProblem(path, "<script>a()</script>"));
  assert.ok(contentProblem(path, "<!-- why --><p>x</p>"));
  assert.ok(pathProblem("src/a.html"));
  assert.ok(pathProblem("public/a.html"));
});

test("finds comments in other checked formats", () => {
  assert.ok(contentProblem("app/a.css", "a { color: red; /* why */ }"));
  assert.equal(contentProblem("app/a.css", 'a::after { content: "/*"; }'), null);
  assert.ok(contentProblem("supabase/config.toml", "a = 1 # why"));
  assert.equal(contentProblem("supabase/config.toml", 'a = "#1"'), null);
  assert.ok(contentProblem("public/a.svg", "<svg><!-- why --></svg>"));
  assert.ok(contentProblem("src/a.json", '{"a":1 // why\n}'));
  assert.equal(contentProblem("src/a.json", '{"a":"//"}'), null);
});
