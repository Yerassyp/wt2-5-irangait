import app from './app.js';
import pool from './db/pool.js';

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});

let isShuttingDown = false;

function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`\nReceived ${signal}. Closing HTTP server and PostgreSQL pool...`);

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error('Error closing HTTP server:', serverErr);
      process.exitCode = 1;
    }

    try {
      await pool.end();
      console.log('PostgreSQL pool closed cleanly.');
    } catch (poolErr) {
      console.error('Error closing PostgreSQL pool:', poolErr);
      process.exitCode = 1;
    }
  });

  // Release idle keep-alive sockets so Ctrl+C / SIGTERM exits promptly
  server.closeIdleConnections?.();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
