import { WebSocketServer } from 'ws';
import { parseCookies, SESSION_COOKIE_NAME, verifySessionToken } from './auth.js';

export function createRealtimeHub() {
  const clientsByUser = new Map();

  function addClient(userId, socket) {
    let set = clientsByUser.get(userId);
    if (!set) {
      set = new Set();
      clientsByUser.set(userId, set);
    }
    set.add(socket);

    socket.on('close', () => {
      const current = clientsByUser.get(userId);
      if (!current) return;
      current.delete(socket);
      if (current.size === 0) clientsByUser.delete(userId);
    });
  }

  function broadcastToUser(userId, event) {
    const sockets = clientsByUser.get(userId);
    if (!sockets || sockets.size === 0) return 0;

    const payload = JSON.stringify(event);
    let sent = 0;
    for (const socket of sockets) {
      if (socket.readyState === 1) {
        socket.send(payload);
        sent += 1;
      }
    }
    return sent;
  }

  function attachToServer(httpServer, { getJwtSecret } = {}) {
    const wss = new WebSocketServer({ noServer: true });

    httpServer.on('upgrade', (request, socket, head) => {
      try {
        const url = new URL(request.url || '/', 'http://localhost');
        if (url.pathname !== '/ws') {
          socket.destroy();
          return;
        }

        const cookies = parseCookies(request.headers.cookie);
        const token = cookies[SESSION_COOKIE_NAME];
        const secret = getJwtSecret ? getJwtSecret() : process.env.JWT_SECRET;
        const payload = token && secret ? verifySessionToken(token, secret) : null;
        if (!payload?.sub) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        wss.handleUpgrade(request, socket, head, (ws) => {
          addClient(payload.sub, ws);
          ws.send(JSON.stringify({ type: 'connected', userId: payload.sub }));
        });
      } catch {
        socket.destroy();
      }
    });

    return wss;
  }

  return {
    attachToServer,
    broadcastToUser,
    getConnectionCount: (userId) => clientsByUser.get(userId)?.size ?? 0,
  };
}
