import { execFileSync, spawnSync } from "node:child_process";

const status = JSON.parse(
  execFileSync("node_modules/.bin/supabase", ["status", "--output", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
);

const { status: exitCode } = spawnSync("node_modules/.bin/vitest", ["run", "--dir", "tests/db"], {
  stdio: "inherit",
  env: {
    ...process.env,
    TEST_SUPABASE_URL: status.API_URL,
    TEST_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    TEST_SUPABASE_SECRET_KEY: status.SECRET_KEY,
  },
});

process.exitCode = exitCode ?? 1;
