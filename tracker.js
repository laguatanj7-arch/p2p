const minimist = require("minimist");
const Tracker = require("bittorrent-tracker");

const args = minimist(process.argv.slice(2), {
  default: {
    wsPort: 8000,
    udpPort: 9000,
    httpPort: 7000,
    host: "0.0.0.0",
  },
});

const server = new Tracker.Server({
  udp: true,
  ws: true,
  http: true,
});

server.on("error", (err) => {
  console.error("Tracker error:", err.message);
});

server.on("warning", (err) => {
  console.warn("Tracker warning:", err.message);
});

server.on("start", (addr) => {
  console.log("Peer started:", addr);
});

server.on("complete", (addr) => {
  console.log("Download complete reported by:", addr);
});

server.on("update", (addr) => {
  console.log("Peer update:", addr);
});

server.listen(
  args.udpPort,
  args.httpPort,
  args.wsPort,
  args.host,
  () => {
    console.log("Tracker is running.");
    console.log(`HTTP tracker: http://${args.host}:${args.httpPort}/announce`);
    console.log(`UDP tracker: udp://${args.host}:${args.udpPort}`);
    console.log(`WS tracker: ws://${args.host}:${args.wsPort}`);
    console.log("Use your LAN IP (not 0.0.0.0) on other devices.");
  }
);
