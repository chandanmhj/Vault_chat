# VAULTCHAT

Explore a room-based group chat interface that uses WebSockets for live messages without a user account.

Ephemeral, room-based group chat over WebSockets. No accounts. No message history. No persistence. When the server stops, everything is gone.

---

## What's included

```
vaultchat/
├── server.js        → Node.js WebSocket server
├── index.html       → Frontend (open in any browser)
├── package.json     → Node dependencies
├── requirements.txt → Dependency reference
└── README.md        → This file
```

---

## Requirements

- Node.js v16 or higher → https://nodejs.org
- npm (comes with Node.js)
- Tor Expert Bundle (only if hosting on dark web) → https://www.torproject.org/download/tor/

---

## Local setup (same device / same network)

### 1. Install dependencies

```bash
npm install
```

### 2. Start the server

```bash
node server.js
```

You should see the VAULTCHAT banner and:
```
WebSocket server  ->  ws://localhost:3001
```

### 3. Open the frontend

Open `index.html` in your browser directly (double-click or drag into browser).

### 4. Connect

In the login screen:
- **Server host** → `localhost`
- **Server port** → `3001`
- **Display name** → anything (2–20 chars)
- **Room code** → any alphanumeric code (min 3 chars)

Share the same room code with others to put everyone in the same room.

---

## Cross-device usage (same Wi-Fi network)

Find your machine's local IP address:

**Windows:**
```
ipconfig
```
Look for IPv4 Address under your active adapter, e.g. `192.168.1.5`

**Linux / macOS:**
```bash
ip a
# or
ifconfig
```

Start the server as normal. Other devices on the same network open `index.html` and enter your local IP as the host (e.g. `192.168.1.5`) and port `3001`.

---

## Change the port

Set the `PORT` environment variable before starting:

**Windows (Command Prompt):**
```cmd
set PORT=8080
node server.js
```

**Windows (PowerShell):**
```powershell
$env:PORT=8080; node server.js
```

**Linux / macOS:**
```bash
PORT=8080 node server.js
```

---

## Hosting on the dark web (Windows, Tor)

This section covers exposing VaultChat as a Tor hidden service so anyone with Tor Browser can reach it from anywhere in the world using a `.onion` address.

### Step 1 — Download Tor Expert Bundle

Go to: https://www.torproject.org/download/tor/

Download **Tor Expert Bundle** for Windows (not Tor Browser). Extract it to a permanent location, for example:

```
C:\tor\
```

### Step 2 — Start the Node server

```bash
node server.js
```

Keep this terminal open. The server must be running before Tor can forward traffic to it.

### Step 3 — Create the Tor config file

Inside `C:\tor\` create a new file named exactly `torrc` (no extension) with this content:

```
HiddenServiceDir C:\tor\vaultchat_service
HiddenServicePort 80 127.0.0.1:3001
```

`HiddenServiceDir` — folder where Tor stores your .onion keys and hostname  
`HiddenServicePort 80` — Tor listens on port 80 and forwards to your Node server on port 3001

### Step 4 — Start Tor

Open a terminal in `C:\tor\` and run:

```cmd
tor.exe -f torrc
```

The first run takes 30–60 seconds to bootstrap. Wait until you see:

```
Bootstrapped 100% (done): Done
```

### Step 5 — Get your .onion address

Tor auto-creates the folder `C:\tor\vaultchat_service\`. Open the file `hostname` inside it with Notepad:

```
C:\tor\vaultchat_service\hostname
```

It contains your permanent .onion address, something like:

```
x7k3mn9pqr2abcde.onion
```

### Step 6 — Connect via Tor Browser

Users open Tor Browser and navigate to your `.onion` address. The VaultChat login page loads. They enter:

- **Server host** → your `.onion` address (e.g. `x7k3mn9pqr2abcde.onion`)
- **Server port** → `80`
- **Display name** → anything
- **Room code** → shared code

### Keeping it online

Both processes must stay running for the site to be reachable:

| Terminal 1        | Terminal 2          |
|-------------------|---------------------|
| `node server.js`  | `tor.exe -f torrc`  |

If either closes, the `.onion` site goes offline.

For 24/7 uptime use a dedicated machine (e.g. a Raspberry Pi) or a VPS with Tor installed on Linux.

### Backup your .onion identity

Your `.onion` address is generated from a cryptographic keypair stored at:

```
C:\tor\vaultchat_service\hs_ed25519_secret_key
```

Back this file up. If it is lost, your address is gone permanently and Tor will generate a new random one.

---

## Health check

While the server is running, you can verify it is alive at:

```
http://localhost:3001/health
```

Returns JSON with active room count and connected client count.

---

## How it works

```
Browser (Tor Browser)
       |
       |  WebSocket  ws://your.onion:80
       |
  Tor Network (3 encrypted relay hops)
       |
  Your machine  (Tor maps port 80 → localhost:3001)
       |
  Node.js WebSocket server
       |
  Routes messages to all clients in the same room
```

Rooms are identified by code. Anyone who joins with the same code lands in the same room. No room data is written to disk. Everything lives in memory and is erased when the server stops.

---

## Notes

- Messages are not encrypted end-to-end at the application layer. Tor provides transport anonymity, not E2E encryption.
- No message history is stored. Users who join late do not see previous messages.
- Room codes are case-insensitive and alphanumeric only.
- Maximum message length is 500 characters.
- Display names must be 2–20 characters.
