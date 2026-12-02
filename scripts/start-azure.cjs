"use strict";

const fs = require("fs");
const http = require("http");
const path = require("path");

const distDir = path.resolve(__dirname, "..", "dist");
const indexFile = path.join(distDir, "index.html");
const port = normalizePort(process.env.PORT || process.env.WEBSITES_PORT || "8080");
const host = "0.0.0.0";

const MIME = {
  ".css": "text/css; charset=utf-8",
  ".eot": "application/vnd.ms-fontobject",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};

function normalizePort(value) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    console.error("PORT must be a valid TCP port. Received: " + value);
    process.exit(1);
  }
  return parsed;
}

function contentType(filePath) {
  return MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream";
}

function resolveRequestPath(url) {
  let pathname;
  try {
    pathname = decodeURIComponent((url || "/").split("?")[0]);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;

  const relative = pathname.replace(/^[/\\]+/, "").replace(/\\/g, "/");
  const full = path.resolve(distDir, relative);
  const rootPrefix = distDir.endsWith(path.sep) ? distDir : distDir + path.sep;
  if (full !== distDir && !full.startsWith(rootPrefix)) return null;
  return { full, pathname };
}

function sendFile(res, filePath, method) {
  const type = contentType(filePath);
  const headers = {
    "Cache-Control": path.extname(filePath).toLowerCase() === ".html" ? "no-cache" : "public, max-age=3600",
    "Content-Type": type,
    "X-Content-Type-Options": "nosniff",
  };

  if (method === "HEAD") {
    res.writeHead(200, headers);
    res.end();
    return;
  }

  const stream = fs.createReadStream(filePath);
  stream.on("error", () => {
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Failed to read file.");
  });
  res.writeHead(200, headers);
  stream.pipe(res);
}

if (!fs.existsSync(indexFile)) {
  console.error("The Azure server build is missing. Run npm run build before starting.");
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method not allowed.");
    return;
  }

  const resolved = resolveRequestPath(req.url);
  if (!resolved) {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad request.");
    return;
  }

  fs.stat(resolved.full, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(res, resolved.full, method);
      return;
    }

    if (!err && stat.isDirectory()) {
      const nestedIndex = path.join(resolved.full, "index.html");
      if (fs.existsSync(nestedIndex)) {
        sendFile(res, nestedIndex, method);
        return;
      }
    }

    const extension = path.extname(resolved.pathname);
    if (extension && extension !== ".html") {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found.");
      return;
    }

    sendFile(res, indexFile, method);
  });
});

server.listen(port, host, () => {
  console.log("GFA Health HMS listening on http://" + host + ":" + port);
});
