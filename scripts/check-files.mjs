import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { contentProblem, pathProblem } from "./lib/policy.mjs";

const regularModes = new Set(["100644", "100755"]);
const maxBuffer = 64 * 1024 * 1024;

function git(args) {
  return execFileSync("git", args, { maxBuffer });
}

function split(output) {
  return output.toString("utf8").split("\0").filter(Boolean);
}

function commitEntries(commit) {
  return split(git(["ls-tree", "-r", "-z", "--full-tree", commit])).map((line) => {
    const tab = line.indexOf("\t");
    const [mode, , object] = line.slice(0, tab).split(" ");
    return {
      path: line.slice(tab + 1),
      regular: regularModes.has(mode),
      read: () => git(["cat-file", "blob", object]).toString("utf8"),
    };
  });
}

function workingEntries() {
  return split(git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"])).flatMap((path) => {
    const stats = lstatSync(path, { throwIfNoEntry: false });
    return stats ? [{ path, regular: stats.isFile(), read: () => readFileSync(path, "utf8") }] : [];
  });
}

function problemFor({ path, regular, read }) {
  if (!regular) {
    return "not a regular file (symlink or submodule)";
  }
  return pathProblem(path) ?? contentProblem(path, read());
}

function main() {
  const commit = process.argv[2];
  if (commit !== undefined && !/^[0-9a-f]{40}$/.test(commit)) {
    throw new Error("Usage: check-files.mjs [40 character commit sha]");
  }
  const entries = commit ? commitEntries(commit) : workingEntries();
  const problems = entries.flatMap((entry) => {
    const problem = problemFor(entry);
    return problem ? [`${JSON.stringify(entry.path)}: ${problem}`] : [];
  });
  if (problems.length > 0) {
    throw new Error(problems.join("\n"));
  }
  console.log(`File policy check passed for ${entries.length} files.`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
