const path = require("path");
const minimist = require("minimist");
const WebTorrent = require("webtorrent");

const args = minimist(process.argv.slice(2), {
  string: ["magnet", "out", "tracker"],
  default: {
    magnet: "",
    out: "./downloads",
    tracker: "http://127.0.0.1:7000/announce",
  },
});

if (!args.magnet) {
  console.error("Missing --magnet URI.");
  console.error('Example: npm run download -- --magnet "magnet:?xt=urn:btih:..."');
  process.exit(1);
}

const outputDir = path.resolve(args.out);
const client = new WebTorrent();

const torrent = client.add(args.magnet, {
  path: outputDir,
  announce: [args.tracker],
});

torrent.on("download", () => {
  const progress = (torrent.progress * 100).toFixed(2);
  process.stdout.write(
    `\rProgress: ${progress}% | Peers: ${torrent.numPeers} | Speed: ${(
      torrent.downloadSpeed / 1024
    ).toFixed(1)} KB/s`
  );
});

torrent.on("done", () => {
  console.log("\nDownload complete.");
  console.log("Saved to:", outputDir);
  torrent.files.forEach((file) => {
    console.log(" -", file.path);
  });
  client.destroy();
});

client.on("error", (err) => {
  console.error("Client error:", err.message);
});
