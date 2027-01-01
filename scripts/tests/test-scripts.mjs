import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { findViolations } from "../check-protected-paths.mjs";

const scripts = join(dirname(fileURLToPath(import.meta.url)), "..");
const features = ["01-accounts", "02-profiles", "03-problems", "04-applications", "05-delivery", "06-moderation"];

function run(script, cwd, ...args) {
  return spawnSync(process.execPath, [join(scripts, script), ...args], { cwd, encoding: "utf8" });
}

function write(root, path, text) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function temporary(t) {
  const root = mkdtempSync(join(tmpdir(), "cobbler-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function repository(t) {
  const root = temporary(t);
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "test@example.com");
  git("config", "user.name", "test");
  git("config", "commit.gpgsign", "false");
  const commit = () => {
    git("add", "-A", "-f");
    git("commit", "-qm", "change", "--allow-empty");
    return git("rev-parse", "HEAD");
  };
  return { root, git, commit };
}

function contextTree(t) {
  const root = temporary(t);
  for (const name of [...features.map((feature) => `features/${feature}`), "shared"]) {
    write(root, `src/${name}/index.ts`, "export {};\n");
  }
  for (const name of [...features, "shared"]) {
    write(root, `context/${name}.md`, `# ${name}\n\nThis area does one clear thing.\n`);
  }
  return root;
}

test("context check passes on a complete tree", (t) => {
  assert.equal(run("check-context.mjs", contextTree(t)).status, 0);
});

test("context check fails on deletion, stubs and bad names", (t) => {
  const changes = [
    (root) => rmSync(join(root, "src/features/06-moderation"), { recursive: true }),
    (root) => rmSync(join(root, "src/shared"), { recursive: true }),
    (root) => rmSync(join(root, "context/shared.md")),
    (root) => write(root, "context/01-accounts.md", "x\n"),
    (root) => write(root, "context/01-accounts.md", "# 01-accounts\n"),
    (root) => write(root, "context/01-accounts.md", "No heading but plenty of real words here.\n"),
    (root) => write(root, "src/features/bad/index.ts", ""),
    ...[
      "[//]: # (hidden)",
      "[comment]: <> (hidden)",
      '  [x]: # "hidden"',
      "> [//]: # hidden",
      "- [//]: # hidden",
      "[a\\]b]: # hidden",
      "[\n//\n]: # hidden",
    ].map((line) => (root) => write(root, "context/shared.md", `# shared\n\nThis area does one clear thing.\n\n${line}\n`)),
    (root) => write(root, "src/features/01-again/index.ts", ""),
  ];
  for (const change of changes) {
    const root = contextTree(t);
    change(root);
    assert.equal(run("check-context.mjs", root).status, 1, String(change));
  }
});

test("file check covers the working tree and commits", (t) => {
  const { root, commit } = repository(t);
  write(root, "src/a.ts", "export const a = 1;\n");
  const good = commit();
  assert.equal(run("check-files.mjs", root).status, 0);
  assert.equal(run("check-files.mjs", root, good).status, 0);
  write(root, ".gitignore", "coverage/\n");
  write(root, "coverage/a.ts", "export {};\n");
  const forced = commit();
  assert.match(run("check-files.mjs", root).stderr, /coverage/);
  assert.match(run("check-files.mjs", root, forced).stderr, /coverage/);
});

function linkFixture(t) {
  const { root, git, commit } = repository(t);
  mkdirSync(join(root, "src"));
  const link = join(root, "src/a.ts");
  if (process.platform !== "win32") {
    symlinkSync("/etc/hostname", link);
    return { root, head: commit() };
  }
  const target = temporary(t);
  symlinkSync(target, link, "junction");
  const blob = execFileSync("git", ["hash-object", "-w", "--stdin"], {
    cwd: root,
    input: target,
    encoding: "utf8",
  }).trim();
  git("update-index", "--add", "--cacheinfo", "120000", blob, "src/a.ts");
  git("commit", "-qm", "add link");
  return { root, head: git("rev-parse", "HEAD") };
}

test("file check rejects symlinks", (t) => {
  const { root, head } = linkFixture(t);
  assert.match(run("check-files.mjs", root).stderr, /symlink/);
  assert.match(run("check-files.mjs", root, head).stderr, /symlink/);
});

test("import copies sources only and replaces stale files", (t) => {
  const { root, git, commit } = repository(t);
  write(root, "src/old.ts", "export {};\n");
  const base = commit();
  rmSync(join(root, "src/old.ts"));
  write(root, "src/new.ts", "export {};\n");
  write(root, "scripts/evil.mjs", "export {};\n");
  const head = commit();
  git("checkout", "-q", base);
  assert.equal(run("import-pr-sources.mjs", root, head).status, 0);
  assert.equal(existsSync(join(root, "src/new.ts")), true);
  assert.equal(existsSync(join(root, "src/old.ts")), false);
  assert.equal(existsSync(join(root, "scripts/evil.mjs")), false);
});

test("import rejects links, nested configuration and bad arguments", (t) => {
  const link = linkFixture(t);
  assert.match(run("import-pr-sources.mjs", link.root, link.head).stderr, /symlink/);
  const changes = [
    (root) => write(root, "src/tsconfig.json", "{}"),
    (root) => write(root, "src/eslint.config.mjs", "export default [];\n"),
  ];
  for (const change of changes) {
    const { root, commit } = repository(t);
    mkdirSync(join(root, "src"));
    change(root);
    assert.equal(run("import-pr-sources.mjs", root, commit()).status, 1, String(change));
  }
  assert.equal(run("import-pr-sources.mjs", temporary(t), "HEAD;rm").status, 1);
});

function api(files, pull = {}) {
  return async (path) => {
    const page = /page=(\d+)$/.exec(path);
    if (!page) {
      return { head: { sha: "a" }, changed_files: files.length, ...pull };
    }
    return files.slice((Number(page[1]) - 1) * 100, Number(page[1]) * 100);
  };
}

const violations = (get) => findViolations({ get, pullNumber: 1, headSha: "a" });
const clean = Array.from({ length: 250 }, (_, index) => ({ filename: `src/f${index}.ts` }));

test("protected path check reads every page and rename source", async () => {
  assert.deepEqual(await violations(api(clean)), []);
  assert.deepEqual(await violations(api([...clean, { filename: "package.json" }])), ["package.json"]);
  const renamed = [{ filename: "src/x.ts", previous_filename: "scripts/x.mjs" }];
  assert.deepEqual(await violations(api(renamed)), ["scripts/x.mjs"]);
});

test("protected path check flags added generated files but allows removal", async () => {
  assert.deepEqual(await violations(api([{ filename: "coverage/a.ts", status: "added" }])), ["coverage/a.ts"]);
  assert.deepEqual(await violations(api([{ filename: "coverage/a.ts", status: "removed" }])), []);
});

test("protected path check fails closed", async () => {
  await assert.rejects(violations(api(clean, { head: { sha: "b" } })), /head moved/);
  await assert.rejects(violations(api(clean, { changed_files: 4000 })), /Too many/);
  await assert.rejects(violations(api(clean, { changed_files: 251 })), /expected/);
});
