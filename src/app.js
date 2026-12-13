const express = require('express');
const os = require('os');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const { register, metricsMiddleware } = require('./metrics');
const authRouter = require('./routes/auth');
const notesRouter = require('./routes/notes');

mongoose.set('sanitizeFilter', true);

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(metricsMiddleware);
app.use(express.json({ limit: '100kb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
  }
});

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

app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? 'ok' : 'degraded',
    db: dbUp ? 'up' : 'down',
    uptimeSec: Math.round(process.uptime()),
    version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'local'
  });
});

if (process.env.ENABLE_METRICS === 'true') {
  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });
}

app.use('/auth', authLimiter, authRouter);
app.use('/notes', notesRouter);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found'
  });
});

app.use((err, req, res, next) => {
  console.error(err);

  if (err instanceof require('multer').MulterError) {
    return res.status(400).json({
      success: false,
      message: 'Lỗi upload file: ' + err.message
    });
  }

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    success: false,
    message: status < 500
      ? err.message
      : 'Internal Server Error'
  });
});

module.exports = app;
