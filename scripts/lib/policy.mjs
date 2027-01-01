const generatedRootDirectories = new Set(["coverage", ".next", "out", "build"]);

const code = ["ts", "tsx", "mts", "cts"];
const assets = ["png", "jpg", "jpeg", "gif", "webp", "avif", "ico", "woff", "woff2", "svg"];
const sourceExtensions = new Set([...code, ...assets, "css", "json", "sql"]);

const folderExtensions = new Map([
  ["app", sourceExtensions],
  ["src", sourceExtensions],
  ["tests", sourceExtensions],
  ["supabase", new Set([...code, "sql", "json", "toml", "html"])],
  ["tooling", new Set(["mjs", "mts", "ts"])],
  ["scripts", new Set(["mjs", "mts"])],
  ["context", new Set(["md"])],
  ["public", new Set([...assets, "txt", "xml", "json", "webmanifest"])],
  [".github", new Set(["yml", "yaml", "json", "md"])],
  [".claude", new Set(["md", "json"])],
]);

const rootFiles = new Set([
  ".env.example",
  ".gitattributes",
  ".gitignore",
  ".nvmrc",
  "CLAUDE.md",
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "VISION.md",
  "eslint.config.mjs",
  "next.config.ts",
  "package-lock.json",
  "package.json",
  "playwright.config.ts",
  "postcss.config.mjs",
  "proxy.ts",
  "tsconfig.json",
  "vercel.json",
  "vitest.config.mts",
  "vitest.config.ts",
]);

const hiddenNameFolders = new Set(["app", "src", "tests", "supabase", "public"]);
const extraFiles = new Set([".github/CODEOWNERS", "src/context.md"]);

export function isGeneratedPath(path) {
  const segments = path.toLowerCase().split("/");
  if (segments.length > 1 && generatedRootDirectories.has(segments[0])) {
    return true;
  }
  return path.toLowerCase() === "next-env.d.ts" || segments[segments.length - 1].endsWith(".tsbuildinfo");
}

function extensionOf(name) {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1);
}

export function pathProblem(path) {
  if (isGeneratedPath(path)) {
    return "generated output must not be committed";
  }
  const segments = path.split("/");
  if (segments.includes("node_modules")) {
    return "node_modules must not be committed";
  }
  if (segments.length === 1) {
    return rootFiles.has(path) ? null : "file is not on the root allowlist";
  }
  if (extraFiles.has(path)) {
    return null;
  }
  const [folder] = segments;
  const allowed = folderExtensions.get(folder);
  if (!allowed) {
    return "source and assets are not allowed in this folder";
  }
  const name = segments[segments.length - 1];
  if (name === ".gitkeep") {
    return null;
  }
  if (hiddenNameFolders.has(folder) && segments.some((segment) => segment.startsWith(".") && segment !== ".well-known")) {
    return "hidden files are not allowed here";
  }
  return allowed.has(extensionOf(name)) ? null : "file type is not on the allowlist for this folder";
}

function skipQuoted(text, start, quote, escapes) {
  for (let index = start + quote.length; index < text.length; index += 1) {
    if (escapes && text[index] === "\\") {
      index += 1;
    } else if (text.startsWith(quote, index)) {
      return index + quote.length;
    }
  }
  return -1;
}

function sqlHasComment(text) {
  let index = 0;
  while (index < text.length) {
    const rest = text.slice(index, index + 2);
    const char = text[index];
    if (rest === "--" || rest === "/*") {
      return true;
    }
    const afterWord = /[A-Za-z0-9_$]/.test(text[index - 1] ?? "");
    const tag = char === "$" && !afterWord ? /^\$([A-Za-z_][A-Za-z0-9_]*)?\$/.exec(text.slice(index)) : null;
    if (tag) {
      const end = text.indexOf(tag[0], index + tag[0].length);
      const body = text.slice(index + tag[0].length, end < 0 ? text.length : end);
      if (sqlHasComment(body)) {
        return true;
      }
      index = end < 0 ? text.length : end + tag[0].length;
    } else if (char === "'" || char === '"') {
      const escapes = char === "'" && /(^|[^A-Za-z0-9_$])[eE]$/.test(text.slice(Math.max(0, index - 2), index));
      const end = skipQuoted(text, index, char, escapes);
      index = end < 0 ? index + 1 : end;
    } else {
      index += 1;
    }
  }
  return false;
}

function hasUnquoted(text, markers, quotes) {
  let index = 0;
  while (index < text.length) {
    if (markers.some((marker) => text.startsWith(marker, index))) {
      return true;
    }
    const quote = quotes.find((candidate) => text.startsWith(candidate, index));
    if (quote) {
      const end = skipQuoted(text, index, quote, quote.startsWith('"'));
      index = end < 0 ? index + 1 : end;
    } else {
      index += 1;
    }
  }
  return false;
}

const namedEntities = new Map([
  ["colon", ":"],
  ["tab", "\t"],
  ["newline", "\n"],
]);

function decodeEntities(text) {
  return text.replace(/&(?:#x([0-9a-f]+)|#([0-9]+)|([a-z]+));/gi, (match, hex, decimal, name) => {
    if (name) {
      return namedEntities.get(name.toLowerCase()) ?? match;
    }
    const code = Number.parseInt(hex ?? decimal, hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

const activeElement = /<\s*(?:[^\s<>/:]+:)?(?:script|foreignobject|iframe|embed|object|handler|listener)(?![a-z0-9_-])/i;
const eventHandler = /[\s/"'](?:[a-z0-9_-]+:)?on[a-z-]+\s*=/i;
const animatedLink = /attributename\s*=\s*["']?\s*(?:[a-z0-9_-]+:)?(?:href|on)/i;
const scriptLink = /(?:javascript|vbscript|livescript):|data:(?:text\/html|text\/xml|image\/svg|application\/x)/i;

function markupProblem(text) {
  if (/<!--|\/\*/.test(text)) {
    return "markup comments are not allowed";
  }
  if (text.includes("\0") || /encoding\s*=\s*["'](?!utf-8["'])/i.test(text)) {
    return "markup must be UTF-8";
  }
  if (/<!(?:doctype|entity|\[cdata)|<\?(?!xml\s)/i.test(text)) {
    return "markup declarations and processing instructions are not allowed";
  }
  const decoded = decodeEntities(text);
  if (activeElement.test(text) || eventHandler.test(text) || animatedLink.test(decoded)) {
    return "scripts and event handlers are not allowed in markup";
  }
  return scriptLink.test(decoded.replace(/[\s\p{Cc}]/gu, "")) ? "script links are not allowed in markup" : null;
}

function isJson(text) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

const contentChecks = new Map([
  ["sql", (text) => (sqlHasComment(text) ? "SQL comments are not allowed" : null)],
  ["css", (text) => (hasUnquoted(text, ["/*"], ['"', "'"]) ? "CSS comments are not allowed" : null)],
  ["toml", (text) => (hasUnquoted(text, ["#"], ['"""', "'''", '"', "'"]) ? "TOML comments are not allowed" : null)],
  ["svg", markupProblem],
  ["xml", markupProblem],
  ["html", markupProblem],
  ["json", (text) => (isJson(text) ? null : "JSON must be strict, without comments")],
]);

const contentCheckedFolders = new Set(["app", "src", "tests", "supabase", "public"]);

export function contentProblem(path, text) {
  const [folder] = path.split("/");
  if (!path.includes("/") || !contentCheckedFolders.has(folder)) {
    return null;
  }
  const check = contentChecks.get(extensionOf(path));
  return check ? check(text) : null;
}
