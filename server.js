// Stumble Coral — tiny web server for Render.
// Serves the website and receives Content Creator applications.
// No dependencies: needs only Node 18+ (Render uses a newer one).
//
// Environment variable (set it in Render, never in this file):
//   DISCORD_WEBHOOK_URL  - a Discord channel webhook; applications are posted there.
// If it is not set, applications are written to the Render logs instead.

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const WEBHOOK = process.env.DISCORD_WEBHOOK_URL || "";

const read = (f) => fs.readFileSync(path.join(__dirname, f));
const PAGES = {
  "/": read("index.html"),
  "/index.html": read("index.html"),
  "/apply": read("apply.html"),
  "/apply.html": read("apply.html"),
};

// ---- very small rate limit: 5 applications per hour per visitor ------------
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= 5) { hits.set(ip, recent); return true; }
  recent.push(now);
  hits.set(ip, recent);
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, list] of hits) {
    if (!list.some((t) => now - t < 3600e3)) hits.delete(ip);
  }
}, 600e3).unref();

function send(res, code, body, type) {
  res.writeHead(code, {
    "Content-Type": type || "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function readBody(req, limit = 10 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) { reject(new Error("too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const clean = (v, max) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);

async function handleApply(req, res) {
  const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (limited(ip)) return send(res, 429, { ok: false, error: "Too many applications. Try again later." });

  let data;
  try { data = JSON.parse(await readBody(req)); }
  catch { return send(res, 400, { ok: false, error: "Bad request." }); }

  // Hidden field that real people never fill in: pretend success to bots.
  if (data.website) return send(res, 200, { ok: true });

  const name = clean(data.name, 60);
  const discord = clean(data.discord, 60);
  const channel = clean(data.channel, 200);
  const about = clean(data.about, 1000);
  if (!discord || !about) {
    return send(res, 400, { ok: false, error: "Please fill in your Discord username and tell us about yourself." });
  }

  const fields = [
    { name: "Discord", value: discord, inline: true },
    { name: "Name", value: name || "—", inline: true },
    { name: "Channel / content link", value: channel || "—" },
    { name: "About them", value: about },
  ];

  if (!WEBHOOK) {
    console.log("NEW APPLICATION (no webhook set):", JSON.stringify({ name, discord, channel, about }));
    return send(res, 200, { ok: true });
  }

  try {
    const r = await fetch(WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Stumble Coral",
        allowed_mentions: { parse: [] }, // never ping anyone from user text
        embeds: [{ title: "New Content Creator application", color: 0x5fe8c0, fields }],
      }),
    });
    if (!r.ok) throw new Error("Discord answered " + r.status);
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error("Webhook failed:", e.message);
    console.log("APPLICATION (webhook failed):", JSON.stringify({ name, discord, channel, about }));
    return send(res, 502, { ok: false, error: "Could not send your application. Please try again soon." });
  }
}

http
  .createServer(async (req, res) => {
    const url = (req.url || "/").split("?")[0];
    if (req.method === "POST" && url === "/api/apply") return handleApply(req, res);
    if (req.method === "GET" || req.method === "HEAD") {
      if (url === "/healthz") return send(res, 200, "ok", "text/plain");
      if (PAGES[url]) return send(res, 200, PAGES[url], "text/html; charset=utf-8");
      return send(res, 404, "Not found", "text/plain");
    }
    return send(res, 405, "Method not allowed", "text/plain");
  })
  .listen(PORT, () => console.log("Stumble Coral listening on " + PORT + (WEBHOOK ? " (Discord webhook on)" : " (no webhook: logging only)")));
