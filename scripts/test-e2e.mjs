import { execFileSync, spawnSync } from "node:child_process";

const status = JSON.parse(
  execFileSync("node_modules/.bin/supabase", ["status", "--output", "json"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }),
);

const { status: exitCode } = spawnSync("node_modules/.bin/playwright", ["test", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: {
    ...process.env,
    SUPABASE_URL: status.API_URL,
    SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
        SUPABASE_SECRET_KEY: status.SECRET_KEY,
    TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
    TEST_MAIL_URL: status.MAILPIT_URL ?? status.INBUCKET_URL,
  },
});

process.exitCode = exitCode ?? 1;
