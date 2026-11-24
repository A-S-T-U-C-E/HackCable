import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const lintBin = require.resolve("lint");
const biomeBin = join(dirname(require.resolve("@biomejs/biome/package.json")), "bin", "biome");
const forwarded = new Set([
    "check",
    "ci",
    "hooks",
    "init",
    "bootstrap",
    "doctor",
    "setup",
    "config",
    "install",
    "machine",
    "explain",
    "auth",
    "format",
    "ai",
    "help",
]);

const extra = process.argv.slice(2);
const result = extra.length > 0 && forwarded.has(extra[0])
    ? spawnSync(process.execPath, [lintBin, ...extra], { stdio: "inherit" })
    : spawnSync(process.execPath, [biomeBin, "lint", ...extra], { stdio: "inherit" });
process.exit(result.status ?? 1);
