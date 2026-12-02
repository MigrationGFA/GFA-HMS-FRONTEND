"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const indexFile = path.join(root, "dist", "index.html");
const viteBin = path.join(root, "node_modules", "vite", "bin", "vite.js");

if (process.env.GITHUB_ACTIONS === "true") {
  console.log("Skipping postinstall build on GitHub Actions. The workflow runs npm run build.");
  process.exit(0);
}

if (fs.existsSync(indexFile)) {
  console.log("dist/index.html already exists. Skipping postinstall build.");
  process.exit(0);
}

if (!fs.existsSync(viteBin)) {
  console.error("vite is not installed, so the production build cannot run. Run npm install, then npm run build.");
  process.exit(1);
}

const result = spawnSync(process.execPath, [viteBin, "build"], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

process.exit(result.status === null ? 1 : result.status);
