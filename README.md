<<<<<<< HEAD
# Peer-to-peer file sharing (BitTorrent)

This project lets multiple devices share and download files over BitTorrent.

## Web frontend (LAN torrent upload/download)

If you want a browser UI where anyone on the same network can upload and get torrent links:

```bash
npm run web
```

Open in browser:
- Local machine: `http://localhost:5050`
- Other devices on same LAN: `http://<HOST_LAN_IP>:5050`

Start tracker first:

```bash
npm run tracker
```

Then start web app (new terminal):

```bash
set TRACKER_URL=http://<HOST_LAN_IP>:7000/announce
npm run web
```

Open in browser:
- Local machine: `http://localhost:5050`
- Other devices on same LAN: `http://<HOST_LAN_IP>:5050`

Users can upload files from the webpage. Each upload is automatically seeded and shows:
- `magnet:` link
- `.torrent` file link
- direct download fallback

For phones, use a torrent app (Flud, LibreTorrent, 1DM, etc.) to open magnet or `.torrent`.

## 1) Install

```bash
npm install
```

## 2) Start tracker (host machine)

```bash
npm run tracker
```

By default:
- HTTP: `http://0.0.0.0:7000/announce`
- UDP: `udp://0.0.0.0:9000`
- WS: `ws://0.0.0.0:8000`

For other devices, replace `0.0.0.0` with the host machine LAN IP (example `192.168.1.20`).

## 3) Seed a file (uploader)

```bash
npm run seed -- --file "./shared/example.zip" --tracker "http://192.168.1.20:7000/announce"
```

Copy the printed `magnet:` link.

## 4) Download on another device

```bash
npm run download -- --magnet "PASTE_MAGNET_URI_HERE" --tracker "http://192.168.1.20:7000/announce" --out "./downloads"
```

## Notes

- Keep the seeder process running while others download.
- Allow Node.js through firewall on the tracker/seeder machine.
- All devices must be on reachable network (LAN or port-forwarded setup).
=======
# p2p
>>>>>>> d0897fadabeae5b5b8de7821b1d694f2cb0a90cd
