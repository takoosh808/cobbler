import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { isProtectedPath } from "./lib/protected.mjs";

const folders = ["src", "app", "tests", "supabase"];
const regularModes = new Set(["100644", "100755"]);
const maxBuffer = 64 * 1024 * 1024;

function git(args) {
  return execFileSync("git", args, { maxBuffer });
}

function readEntries(commit) {
  return git(["ls-tree", "-r", "-z", "--full-tree", commit, "--", ...folders])
    .toString("utf8")
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const tab = line.indexOf("\t");
      const [mode, , object] = line.slice(0, tab).split(" ");
      return { mode, object, path: line.slice(tab + 1) };
    });
}

function rejectionFor({ mode, path }) {
  if (!regularModes.has(mode)) {
    return "not a regular file (symlink or submodule)";
  }
  const segments = path.split("/");
  if (segments.length < 2) {
    return "a source folder was replaced by a file";
  }
  if (segments.some((segment) => segment === ".." || segment === "." || segment.toLowerCase() === ".git")) {
    return "unsafe path";
  }
  if (isProtectedPath(path)) {
    return "configuration files are not allowed inside source folders";
  }
  return null;
}

function main() {
  const commit = process.argv[2];
  if (!/^[0-9a-f]{40}$/.test(commit ?? "")) {
    throw new Error("Usage: import-pr-sources.mjs <40 character commit sha>");
  }
  const entries = readEntries(commit);
  const rejected = entries.flatMap((entry) => {
    const reason = rejectionFor(entry);
    return reason ? [`${JSON.stringify(entry.path)}: ${reason}`] : [];
  });
  if (rejected.length > 0) {
    throw new Error(`Refusing to import pull request sources:\n${rejected.join("\n")}`);
  }
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true });
  }
  for (const { object, path } of entries) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, git(["cat-file", "blob", object]), { flag: "wx" });
  }
  console.log(`Imported ${entries.length} files from ${commit}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
