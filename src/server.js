require('dotenv').config();

const http = require('http');
const { Server } = require('socket.io');
const createApp = require('./app');
const logger = require('./config/logger');
const { startCronJobs, stopCronJobs } = require('./jobs');

const PORT = process.env.PORT || 3000;

const app = createApp();
const server = http.createServer(app);

// Optional real-time layer: emits task update events to connected clients.
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || '*' },
});

io.on('connection', (socket) => {
  logger.info('WebSocket client connected', { socketId: socket.id });

  socket.on('disconnect', () => {
    logger.info('WebSocket client disconnected', { socketId: socket.id });
  });
});

// Make io available to routes/services that want to emit events
// (e.g. notificationProcessor could call req.app.get('io').emit(...)).
app.set('io', io);

server.listen(PORT, () => {
  logger.info(`Node service listening on port ${PORT}`);
  startCronJobs();
});

function shutdown(signal) {
  logger.info(`${signal} received, shutting down gracefully`);
  stopCronJobs();

  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force-exit if graceful shutdown hangs.
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

module.exports = server;
