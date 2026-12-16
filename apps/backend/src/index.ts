import './config'; // must be first: loads .env before db/index.ts reads DATABASE_URL

import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import router from './routes/index';
import { errorHandler } from './middleware/errorHandler';
import { requestContext } from './middleware/requestContext';
import { getReadinessSnapshot } from './services/health';

const app = express();
const port = process.env.PORT || 3000;
const webRoot = process.env.WEB_DIST_DIR ? path.resolve(process.env.WEB_DIST_DIR) : null;
const webIndex = webRoot ? path.join(webRoot, 'index.html') : null;

if (webIndex && !existsSync(webIndex)) {
  throw new Error('WEB_DIST_DIR is set but index.html is missing. Build the frontend first.');
}

// Request id + latency on every access log line; no headers (tokens) logged,
// and location query values (near-me searches) are masked.
morgan.token('rid', (req) => (req as express.Request).id);
morgan.token('safe-url', (req) =>
  ((req as express.Request).originalUrl ?? req.url ?? '').replace(/([?&](?:lat|lng)=)[^&]*/gi, '$1***')
);

app.use(requestContext);
const apiHeaders = helmet();
app.use(webRoot ? ['/api', '/health'] : '/', apiHeaders);
app.use(cors());
app.use(morgan(':method :safe-url :status :res[content-length] - :response-time ms rid=:rid'));
app.use(express.json({ limit: '10mb' })); // base64 audio for /api/translation can exceed the default 100kb

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    ts: new Date().toISOString()
  });
});

// Readiness check: probes database and cache without exposing connection strings.
app.get('/health/ready', async (_req, res) => {
  const snapshot = await getReadinessSnapshot();
  res.status(snapshot.status === 'ok' ? 200 : 503).json(snapshot);
});

// API routes
app.use('/api', router);

if (webRoot && webIndex) {
  // Expo web loads Clerk, third-party media and map resources in the browser.
  const webHeaders = helmet({
    contentSecurityPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  });
  app.use(webHeaders, express.static(webRoot));
  app.get('*', (req, res, next) => {
    if (/^\/(?:api|health|assets|_expo)(?:\/|$)/i.test(req.path) || path.extname(req.path) || !req.accepts('html')) {
      return next();
    }
    res.sendFile(webIndex);
  });
}

// 404 catch-all
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use(errorHandler);

app.listen(port, () => {
  console.log(`Backend server is running on port ${port}`);
});
