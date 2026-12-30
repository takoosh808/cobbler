const protectedDirectories = new Set([".github", ".claude", "node_modules"]);
const protectedRootDirectories = new Set(["scripts", "tooling"]);
const protectedRootFiles = new Set(["vision.md", ".nvmrc", ".gitmodules", "proxy.ts"]);
const protectedBasenames = [
  /^eslint\.config\./,
  /^\.eslintrc/,
  /^\.eslintignore$/,
  /^tsconfig.*\.json$/,
  /^jsconfig.*\.json$/,
  /^package\.json$/,
  /^package-lock\.json$/,
  /^npm-shrinkwrap\.json$/,
  /^\.npmrc$/,
  /^\.gitattributes$/,
  /^claude(\.local)?\.md$/,
  /^agents\.md$/,
  /^\.babelrc(\..+)?$/,
  /^babel\.config\./,
  /^\.postcssrc(\..+)?$/,
  /^postcss\.config\./,
  /^vitest\.(config|workspace)\./,
  /^vercel\.json$/,
];
const rootConfig = /^[^/]+\.config\.[cm]?[jt]s$/;

export function isProtectedPath(path) {
  const lower = path.toLowerCase();
  const segments = lower.split("/");
  const basename = segments[segments.length - 1];
  if (segments.some((segment) => protectedDirectories.has(segment))) {
    return true;
  }
  if (protectedRootDirectories.has(segments[0])) {
    return true;
  }
  if (protectedRootFiles.has(lower) || rootConfig.test(lower)) {
    return true;
  }
  return protectedBasenames.some((pattern) => pattern.test(basename));
}
