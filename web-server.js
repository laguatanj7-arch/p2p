const express = require("express");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const WebTorrent = require("webtorrent");

const app = express();
const PORT = process.env.PORT || 5050;
const HOST = process.env.HOST || "0.0.0.0";
const TRACKER_URL = process.env.TRACKER_URL || "http://127.0.0.1:7000/announce";

const uploadDir = path.join(__dirname, "shared_uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const safeName = `${Date.now()}-${file.originalname.replace(/[^\w.\-]/g, "_")}`;
    cb(null, safeName);
  },
});
const upload = multer({ storage });
const client = new WebTorrent();
const seededByName = new Map();
const seededByInfoHash = new Map();

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function htmlLayout(title, body) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    <main class="container">${body}</main>
  </body>
</html>`;
}

function getClientIp(req) {
  const raw = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "unknown";
  const first = String(raw).split(",")[0].trim();
  return first.replace("::ffff:", "");
}

function seedFile(filePath, fileName, uploader = "unknown") {
  return new Promise((resolve, reject) => {
    if (seededByName.has(fileName)) {
      return resolve(seededByName.get(fileName));
    }

    client.seed(
      filePath,
      { announce: [TRACKER_URL] },
      (torrent) => {
        const record = {
          name: fileName,
          size: torrent.length,
          magnetURI: torrent.magnetURI,
          infoHash: torrent.infoHash,
          torrentFile: torrent.torrentFile,
          uploader,
        };
        seededByName.set(fileName, record);
        seededByInfoHash.set(torrent.infoHash, record);
        resolve(record);
      }
    );

    client.once("error", reject);
  });
}

async function seedExistingFiles() {
  const names = fs.readdirSync(uploadDir);
  for (const name of names) {
    const fullPath = path.join(uploadDir, name);
    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) continue;
    try {
      await seedFile(fullPath, name, "existing-file");
    } catch (err) {
      console.error(`Failed to seed ${name}:`, err.message);
    }
  }
}

function listSeededFiles() {
  const rows = [];
  for (const record of seededByName.values()) {
    const fullPath = path.join(uploadDir, record.name);
    if (!fs.existsSync(fullPath)) continue;
    const stat = fs.statSync(fullPath);
    rows.push({
      ...record,
      size: stat.size,
      updatedAt: stat.mtimeMs,
    });
  }
  return rows.sort((a, b) => b.updatedAt - a.updatedAt);
}

app.get("/", (_req, res) => {
  const files = listSeededFiles();
  const fileItems = files
    .map(
      (f) => `<li class="file-row">
  <div class="file-main">
    <strong>${f.name}</strong>
    <small>${formatSize(f.size)} | ${f.infoHash}</small>
    <small>Uploaded by: ${f.uploader}</small>
    <code>${f.magnetURI}</code>
  </div>
  <div class="file-actions">
    <a href="/torrent/${f.infoHash}.torrent">.torrent</a>
    <a href="/download/${encodeURIComponent(f.name)}">Direct</a>
  </div>
</li>`
    )
    .join("");

  const body = `
    <section class="card">
      <h1>LAN Torrent Peer Share</h1>
      <p>Any device on same network can upload and get torrent links.</p>
      <form method="post" action="/upload" enctype="multipart/form-data">
        <label>Your device name (optional)</label>
        <input type="text" name="uploaderName" placeholder="e.g. OPPO-A5 or John-PC" />
        <label>Select file to share</label>
        <input type="file" name="file" required />
        <button type="submit">Upload + Seed</button>
      </form>
      <p class="hint">Tracker: ${TRACKER_URL}</p>
    </section>
    <section class="card">
      <h2>Shared Torrents</h2>
      ${
        files.length
          ? `<ul class="file-list">${fileItems}</ul>`
          : `<p>No files yet. Upload one to start seeding.</p>`
      }
    </section>
  `;

  res.send(htmlLayout("LAN Torrent Peer Share", body));
});

app.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).send("No file uploaded.");
  }
  try {
    const uploaderName = String(req.body.uploaderName || "").trim();
    const uploaderIp = getClientIp(req);
    const uploader = uploaderName ? `${uploaderName} (${uploaderIp})` : uploaderIp;
    await seedFile(req.file.path, req.file.filename, uploader);
    return res.redirect("/");
  } catch (err) {
    return res.status(500).send(`Failed to seed file: ${err.message}`);
  }
});

app.get("/torrent/:infoHash.torrent", (req, res) => {
  const record = seededByInfoHash.get(req.params.infoHash);
  if (!record) return res.status(404).send("Torrent not found.");
  res.setHeader("Content-Type", "application/x-bittorrent");
  res.setHeader("Content-Disposition", `attachment; filename="${record.name}.torrent"`);
  return res.send(record.torrentFile);
});

app.get("/download/:name", (req, res) => {
  const fileName = req.params.name;
  const fullPath = path.join(uploadDir, fileName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).send("File not found.");
  }
  return res.download(fullPath, fileName);
});

client.on("error", (err) => {
  console.error("WebTorrent error:", err.message);
});

seedExistingFiles().then(() => {
  app.listen(PORT, HOST, () => {
    console.log(`Web share server running at http://${HOST}:${PORT}`);
    console.log("Use your LAN IP for other devices.");
    console.log(`Tracker used by torrents: ${TRACKER_URL}`);
    console.log("Start tracker separately using: npm run tracker");
  });
});
