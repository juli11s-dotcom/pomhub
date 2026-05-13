const http = require("http");
const fs = require("fs");
const path = require("path");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.RENDER ? "0.0.0.0" : "127.0.0.1";
const rooms = {};
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".yaml": "text/yaml; charset=utf-8",
};

http.createServer((req, res) => {
  if (req.url.startsWith("/api/rooms")) {
    handleApi(req, res);
    return;
  }

  const requestPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const filePath = path.normalize(path.join(root, requestPath));

  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    res.writeHead(200, { "Content-Type": types[path.extname(filePath)] || "text/plain; charset=utf-8" });
    res.end(data);
  });
}).listen(port, host, () => {
  console.log(`Spielesammlung laeuft auf http://${host}:${port}`);
});

function handleApi(req, res) {
  const parts = req.url.split("?")[0].split("/").filter(Boolean);
  const code = parts[2]?.toUpperCase();

  if (req.method === "GET" && code) {
    sendJson(res, rooms[code] || null, rooms[code] ? 200 : 404);
    return;
  }

  if (req.method === "POST" && code) {
    readJson(req, (error, body) => {
      if (error || !body || body.code?.toUpperCase() !== code) {
        sendJson(res, { error: "Invalid room payload" }, 400);
        return;
      }

      rooms[code] = body;
      sendJson(res, { ok: true, room: rooms[code] });
    });
    return;
  }

  sendJson(res, { error: "Not found" }, 404);
}

function readJson(req, callback) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
    if (body.length > 2_000_000) req.destroy();
  });
  req.on("end", () => {
    try {
      callback(null, JSON.parse(body || "{}"));
    } catch (error) {
      callback(error);
    }
  });
}

function sendJson(res, payload, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload));
}
