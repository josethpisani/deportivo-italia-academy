import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

test("the publish directory contains only public assets and keeps their original paths", () => {
  execFileSync(process.execPath, ["build.js"]);
  assert.deepEqual(readdirSync("dist").sort(), ["css", "img", "index.html", "internal.html", "js"]);
  assert.ok(!existsSync("dist/data/athletes.json"));
  assert.ok(!existsSync("dist/.env.local"));
  assert.ok(!existsSync("dist/README.md"));
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
  for (const dir of ["css", "js", "img"]) for (const file of walk(dir)) {
    assert.deepEqual(readFileSync(join("dist", file)), readFileSync(file), file);
  }
  assert.deepEqual(readFileSync("dist/index.html"), readFileSync("index.html"));
  assert.equal(JSON.parse(readFileSync("vercel.json", "utf8")).outputDirectory, "dist");
});
