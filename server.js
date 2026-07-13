const { WebSocketServer } = require('ws');
const http = require('http');
const fs   = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3001;

const httpServer = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', rooms: rooms.size, clients: wss.clients.size }));
    return;
  }

  const filePath = path.join(__dirname, 'index.html');
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    }
  });
});

const wss = new WebSocketServer({ server: httpServer });

const rooms = new Map();
const meta  = new WeakMap();

function roomCount(room) {
  return rooms.has(room) ? rooms.get(room).size : 0;
}

function broadcast(room, payload, excludeWs = null) {
  if (!rooms.has(room)) return;
  const msg = JSON.stringify(payload);
  rooms.get(room).forEach(client => {
    if (client !== excludeWs && client.readyState === 1) {
      client.send(msg);
    }
  });
}

function broadcastAll(room, payload) {
  broadcast(room, payload, null);
}

function sendOnlineList(room) {
  if (!rooms.has(room)) return;
  const users = [];
  rooms.get(room).forEach(client => {
    const m = meta.get(client);
    if (m) users.push({ id: m.id, name: m.name });
  });
  broadcastAll(room, { type: 'online_list', users });
}

function addToRoom(ws, room) {
  if (!rooms.has(room)) rooms.set(room, new Set());
  rooms.get(room).add(ws);
}

function removeFromRoom(ws) {
  const m = meta.get(ws);
  if (!m) return;
  const { room, name, id } = m;
  if (!rooms.has(room)) return;
  rooms.get(room).delete(ws);
  if (rooms.get(room).size === 0) {
    rooms.delete(room);
  } else {
    broadcast(room, { type: 'leave', id, name });
    sendOnlineList(room);
  }
}

wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  console.log(`[+] Client connected  ${ip}`);

  ws.on('message', (raw) => {
    let data;
    try { data = JSON.parse(raw); } catch { return; }

    switch (data.type) {

      case 'join': {
        const { id, name, room } = data;
        if (!id || !name || !room) return;
        if (name.length < 2 || name.length > 20) return;
        if (!/^[A-Z0-9]{3,20}$/i.test(room)) return;

        const roomUpper = room.toUpperCase();

        meta.set(ws, { id, name, room: roomUpper });
        addToRoom(ws, roomUpper);

        console.log(`[>] ${name} joined room ${roomUpper}  [${roomCount(roomUpper)} online]`);

        ws.send(JSON.stringify({ type: 'joined', room: roomUpper }));
        broadcast(roomUpper, { type: 'join', id, name }, ws);
        sendOnlineList(roomUpper);
        break;
      }

      case 'chat': {
        const m = meta.get(ws);
        if (!m) return;
        const { text } = data;
        if (!text || typeof text !== 'string') return;
        const clean = text.slice(0, 500).trim();
        if (!clean) return;

        const now  = new Date();
        const time = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

        broadcastAll(m.room, { type: 'chat', id: m.id, name: m.name, text: clean, time });
        break;
      }

      case 'typing': {
        const m = meta.get(ws);
        if (!m) return;
        broadcast(m.room, { type: 'typing', id: m.id, name: m.name }, ws);
        break;
      }

      case 'stop_typing': {
        const m = meta.get(ws);
        if (!m) return;
        broadcast(m.room, { type: 'stop_typing', id: m.id }, ws);
        break;
      }
    }
  });

  ws.on('close', () => {
    const m = meta.get(ws);
    if (m) {
      console.log(`[-] ${m.name} disconnected from ${m.room}  [${roomCount(m.room) - 1} remaining]`);
    }
    removeFromRoom(ws);
  });

  ws.on('error', (err) => {
    console.error('[!] WebSocket error:', err.message);
  });
});

httpServer.listen(PORT, () => {
  console.log('');
  console.log('  ██╗   ██╗ █████╗ ██╗   ██╗██╗  ████████╗ ██████╗██╗  ██╗ █████╗ ████████╗');
  console.log('  ██║   ██║██╔══██╗██║   ██║██║  ╚══██╔══╝██╔════╝██║  ██║██╔══██╗╚══██╔══╝');
  console.log('  ██║   ██║███████║██║   ██║██║     ██║   ██║     ███████║███████║   ██║   ');
  console.log('  ╚██╗ ██╔╝██╔══██║██║   ██║██║     ██║   ██║     ██╔══██║██╔══██║   ██║   ');
  console.log('   ╚████╔╝ ██║  ██║╚██████╔╝███████╗██║   ╚██████╗██║  ██║██║  ██║   ██║   ');
  console.log('    ╚═══╝  ╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝    ╚═════╝╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ');
  console.log('');
  console.log(`  HTTP + WebSocket  ->  http://localhost:${PORT}`);
  console.log(`  Health check      ->  http://localhost:${PORT}/health`);
  console.log('');
  console.log('  Serving index.html on every HTTP request.');
  console.log('  Waiting for connections...');
  console.log('');
});