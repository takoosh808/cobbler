import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const featureName = /^(\d{2})-[a-z0-9]+(-[a-z0-9]+)*$/;
const requiredFeatures = [
  "01-accounts",
  "02-profiles",
  "03-problems",
  "04-applications",
  "05-delivery",
  "06-moderation",
];
const minimumWords = 5;
const linkDefinition = /(?:^|[\r\n])[ \t>*+\-\d.)]*\[(?:\\[\s\S]|[^\\[\]])*\]:/;

function contextProblem(root, name) {
  const file = `context/${name}.md`;
  const path = join(root, "context", `${name}.md`);
  let text;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return `${file} is missing`;
  }
  if (text.includes("<!--")) {
    return `${file} must not contain HTML comments`;
  }
  if (linkDefinition.test(text)) {
    return `${file} must not contain link reference definitions, which render as hidden comments`;
  }
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (!/^# \S/.test(lines[0] ?? "")) {
    return `${file} must start with a "# " heading`;
  }
  const words = lines
    .filter((line) => !line.startsWith("#"))
    .join(" ")
    .split(/\s+/)
    .filter((word) => /[A-Za-z]{2}/.test(word));
  return words.length < minimumWords ? `${file} needs at least ${minimumWords} words of text` : null;
}

function findProblems(root) {
  const features = join(root, "src", "features");
  if (!existsSync(features)) {
    return ["src/features is missing"];
  }
  const problems = [];
  const numbers = new Map();
  const entries = readdirSync(features, { withFileTypes: true }).filter((entry) => entry.name !== ".gitkeep");
  for (const name of requiredFeatures) {
    if (!entries.some((entry) => entry.isDirectory() && entry.name === name)) {
      problems.push(`src/features/${name} is required and missing`);
    }
  }
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      problems.push(`src/features/${entry.name} is not a folder`);
      continue;
    }
    const match = featureName.exec(entry.name);
    if (!match) {
      problems.push(`src/features/${entry.name} must be named NN-name`);
      continue;
    }
    const [, number] = match;
    if (numbers.has(number)) {
      problems.push(`src/features/${entry.name} reuses the number of ${numbers.get(number)}`);
    }
    numbers.set(number, entry.name);
    const problem = contextProblem(root, entry.name);
    if (problem) {
      problems.push(problem);
    }
  }
  if (!existsSync(join(root, "src", "shared"))) {
    problems.push("src/shared is required and missing");
  }
  const shared = contextProblem(root, "shared");
  if (shared) {
    problems.push(shared);
  }
  return problems;
}

const problems = findProblems(process.argv[2] ?? ".");
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Context folder check passed.");
}
