import 'dotenv/config';
import { createApp } from './app.js';
import { createRealtimeHub } from './realtime.js';

const port = process.env.PORT || 3000;
const realtime = createRealtimeHub();
const app = createApp({ realtime });

const server = app.listen(port, () => {
  console.log(`Contact-Flow API listening on http://localhost:${port}`);
});

realtime.attachToServer(server, {
  getJwtSecret: () => process.env.JWT_SECRET,
});

function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully…`);
  server.close(async () => {
    try {
      const { prisma } = await import('./db.js');
      await prisma.$disconnect();
    } catch {
      // Ignore if database client was never initialized
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
