'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');

const metricsRouter = require('./routes/metricsRouter');

const app = express();

// ── Security & performance middleware ─────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json());
app.use(morgan('combined'));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'revenue-metrics-service', ts: new Date().toISOString() });
});

// ── Metrics routes ────────────────────────────────────────────────────────────
app.use('/metrics/revenue', metricsRouter);

// ── Root ─────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    service: 'revenue-metrics-service',
    endpoints: [
      'GET /health',
      'GET /metrics/revenue/summary?start=YYYY-MM-DD&end=YYYY-MM-DD',
      'GET /metrics/revenue/breakdown?start=YYYY-MM-DD&end=YYYY-MM-DD&groupBy=day|week',
    ],
  });
});

// ── 404 ───────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'NOT_FOUND', path: req.path });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('[APP] Unhandled error:', err);
  res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
});

module.exports = app;
