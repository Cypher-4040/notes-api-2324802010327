const express = require('express');
const os = require('os');
const notesRouter = require('./routes/notes');

const app = express();

// Middleware
app.use(express.json());

// Routes
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Xin chào từ đám mây!',
    server: {
      host: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
      architecture: os.arch(),
      cpus: os.cpus().length,
      memoryGB: Number(
        (os.totalmem() / 1024 ** 3).toFixed(1)
      ),
      uptimeSec: Math.round(os.uptime()),
      time: new Date().toISOString()
    }
  });
});

// Notes API
app.use('/api/notes', notesRouter);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'OK',
    message: 'Server is running',
    time: new Date().toISOString()
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found'
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);

  res.status(err.status || 500).json({
    success: false,
    message: err.status && err.status < 500
      ? err.message
      : 'Internal Server Error'
  });
});

module.exports = app;
