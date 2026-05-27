const fs = require("fs");
const path = require("path");
const minimist = require("minimist");
const WebTorrent = require("webtorrent");

const args = minimist(process.argv.slice(2), {
  string: ["file", "tracker"],
  default: {
    file: "",
    tracker: "http://127.0.0.1:7000/announce",
  },
});

if (!args.file) {
  console.error("Missing --file path.");
  console.error('Example: npm run seed -- --file "./shared/movie.mp4"');
  process.exit(1);
}

const filePath = path.resolve(args.file);
if (!fs.existsSync(filePath)) {
  console.error("File does not exist:", filePath);
  process.exit(1);
}

const client = new WebTorrent();

client.seed(
  filePath,
  {
    announce: [args.tracker],
  },
  (torrent) => {
    console.log("Seeding started.");
    console.log("File:", filePath);
    console.log("Torrent name:", torrent.name);
    console.log("Magnet URI:");
    console.log(torrent.magnetURI);
    console.log("Keep this process running so others can download.");
  }
);

client.on("error", (err) => {
  console.error("Client error:", err.message);
});
