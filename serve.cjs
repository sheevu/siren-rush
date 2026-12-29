const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const ROOT = __dirname;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

const ASSETS_DIR = path.join(ROOT, "assets") + path.sep;

http
  .createServer((req, res) => {
    let cleanUrl;
    try {
      cleanUrl = decodeURIComponent((req.url || "/").split("?")[0]);
    } catch {
      res.writeHead(400).end("Bad request");
      return;
    }
    if (cleanUrl === "/favicon.ico") {
      res.writeHead(204).end();
      return;
    }
    if (cleanUrl === "/" || cleanUrl === "/index.html") {
      res.writeHead(200, {
        "Content-Type": MIME[".html"],
        "Cache-Control": "no-store",
      });
      res.end(fs.readFileSync(path.join(ROOT, "index.html")));
      return;
    }
    if (cleanUrl.startsWith("/assets/")) {
      const safePath = path.normalize(cleanUrl).replace(/^(\.\.[/\\])+/, "");
      const fullPath = path.join(ROOT, safePath);
      if (
        fullPath.startsWith(ASSETS_DIR) &&
        fs.existsSync(fullPath) &&
        fs.statSync(fullPath).isFile()
      ) {
        const ext = path.extname(fullPath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME[ext] || "application/octet-stream",
          "Cache-Control": "public, max-age=3600",
        });
        fs.createReadStream(fullPath).pipe(res);
        return;
      }
    }
    res.writeHead(404).end("Not found");
  })
  .on("error", (err) => {
    console.error("Server error:", err.message);
    process.exit(1);
  })
  .listen(Number(process.env.PORT) || 8089, "127.0.0.1", () => console.log("http://127.0.0.1:" + (Number(process.env.PORT) || 8089) + "/"));
