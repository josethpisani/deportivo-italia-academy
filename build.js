import { cpSync, existsSync, lstatSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const requiredFiles = [
  "index.html",
  "internal.html",
  "js/public-app.js",
  "api/data.js",
  "js/app.js",
  "js/api.js",
  "js/state.js",
  "js/events.js",
  "css/base.css",
  "css/responsive.css",
  "img/logo-deportivoitalia.png"
];

const missing = requiredFiles.filter(file => !existsSync(file));
if (missing.length) {
  console.error("Build validation failed. Missing files:", missing.join(", "));
  process.exit(1);
}

// Publish only the assets used by the website. Source backups, documents,
// private seed data and local diagnostics must never become public files.
const output = resolve("dist");
if (existsSync(output) && (!lstatSync(output).isDirectory() || lstatSync(output).isSymbolicLink())) {
  throw new Error("The generated dist path must be a regular directory.");
}
rmSync(output, { recursive: true, force: true });
mkdirSync(output);
for (const entry of ["index.html", "internal.html", "css", "js", "img"]) {
  cpSync(resolve(entry), resolve(output, entry), { recursive: true });
}
console.log(`Build validation passed: ${requiredFiles.length} production files found.`);
console.log("Public assets prepared in dist; server functions remain in api.");
