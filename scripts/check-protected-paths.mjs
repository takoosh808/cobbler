import { pathToFileURL } from "node:url";
import { isGeneratedPath } from "./lib/policy.mjs";
import { isProtectedPath } from "./lib/protected.mjs";

const perPage = 100;
const apiFileLimit = 3000;

export async function findViolations({ get, pullNumber, headSha }) {
  const pull = await get(`/pulls/${pullNumber}`);
  if (pull.head.sha !== headSha) {
    throw new Error("The pull request head moved during the check. Run it again.");
  }
  if (pull.changed_files > apiFileLimit) {
    throw new Error(`Too many changed files to verify: ${pull.changed_files}`);
  }
  const files = [];
  for (let page = 1; ; page += 1) {
    const batch = await get(`/pulls/${pullNumber}/files?per_page=${perPage}&page=${page}`);
    files.push(...batch);
    if (batch.length < perPage) {
      break;
    }
  }
  if (files.length !== pull.changed_files) {
    throw new Error(`Listed ${files.length} files but expected ${pull.changed_files}`);
  }
  const paths = files.flatMap((file) =>
    file.previous_filename ? [file.filename, file.previous_filename] : [file.filename],
  );
  const generated = files
    .filter((file) => file.status !== "removed" && isGeneratedPath(file.filename))
    .map((file) => file.filename);
  return [...new Set([...paths.filter(isProtectedPath), ...generated])].sort();
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing environment variable ${name}`);
  }
  return value;
}

async function main() {
  const token = requireEnv("GITHUB_TOKEN");
  const base = `${process.env.GITHUB_API_URL ?? "https://api.github.com"}/repos/${requireEnv("GITHUB_REPOSITORY")}`;
  const get = async (path) => {
    const response = await fetch(`${base}${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    });
    if (!response.ok) {
      throw new Error(`GitHub API ${response.status} for ${path}`);
    }
    return response.json();
  };
  const violations = await findViolations({
    get,
    pullNumber: requireEnv("PR_NUMBER"),
    headSha: requireEnv("HEAD_SHA"),
  });
  if (violations.length > 0) {
    console.error("This pull request changes protected files or commits generated output. Only the repository owner may change protected files:");
    for (const path of violations) {
      console.error(JSON.stringify(path));
    }
    process.exitCode = 1;
    return;
  }
  console.log("No protected or generated files changed.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
