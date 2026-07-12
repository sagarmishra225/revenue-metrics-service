'use strict';

require('dotenv').config();

const app = require('./src/app');

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`[revenue-metrics-service] Listening on port ${PORT}`);
  console.log(`  Health:    http://localhost:${PORT}/health`);
  console.log(`  Summary:   http://localhost:${PORT}/metrics/revenue/summary?start=2024-01-01&end=2024-12-31`);
  console.log(`  Breakdown: http://localhost:${PORT}/metrics/revenue/breakdown?start=2024-01-01&end=2024-12-31&groupBy=week`);
});
