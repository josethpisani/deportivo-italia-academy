// Local-only, disposable preview. All writes go to in-memory fixture data.
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve, sep, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { testDatabase } from "./helpers/database.js";

const fixture = await testDatabase();
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
const root = resolve("dist");
const headers = JSON.parse(readFileSync("vercel.json", "utf8")).headers[0].headers;
const baseline = new Map();
const changed = execFileSync("git", ["diff", "--name-only", "f6cf2a2", "--", "js", "css", "index.html"], { encoding: "utf8" }).trim().split(/\r?\n/).filter(Boolean);
for (const file of changed) baseline.set("/" + file.replaceAll("\\", "/"), execFileSync("git", ["show", `f6cf2a2:${file.replaceAll("\\", "/")}`]));

function server(isBaseline) {
  return createServer(async (req, res) => {
    for (const { key, value } of headers) res.setHeader(key, value);
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/data") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks);
      req.query = Object.fromEntries(url.searchParams);
      req.body = req.headers["content-type"]?.includes("application/json") && raw.length ? JSON.parse(raw) : raw;
      res.status = code => { res.statusCode = code; return res; };
      res.json = body => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(body)); };
      res.send = body => res.end(body);
      return fixture.handler(req, res);
    }
    let path = resolve(root, "." + decodeURIComponent(url.pathname));
    if (!path.startsWith(root + sep) && path !== root) { res.statusCode = 404; return res.end(); }
    if (!extname(path)) path = resolve(root, "index.html");
    if (!existsSync(path) || !statSync(path).isFile()) { res.statusCode = 404; return res.end(); }
    res.setHeader("Content-Type", mime[extname(path).toLowerCase()] || "application/octet-stream");
    res.end(isBaseline && baseline.has(url.pathname) ? baseline.get(url.pathname) : readFileSync(path));
  });
}
const current = server(false).listen(4187, "127.0.0.1");
const previous = server(true).listen(4188, "127.0.0.1");
console.log("Isolated preview ready: http://127.0.0.1:4187 (current), :4188 (baseline)");
process.on("SIGINT", async () => { current.close(); previous.close(); await fixture.db.close(); process.exit(0); });
