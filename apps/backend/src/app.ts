import express, { type Express } from 'express';
import cors from 'cors';
import { exportRouter } from './routes/export';

/**
 * Build the Express app without starting a listener.
 * Exported so tests can mount it under supertest.
 */
export function createApp(): Express {
  const app = express();

  app.use(cors({
    origin: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition', 'Content-Length'],
    credentials: true,
  }));

  app.use(express.json({ limit: '50mb' }));

  app.use((req, _res, next) => {
    if (req.path.startsWith('/api/export')) {
      console.log('[export] Request:', {
        method: req.method,
        path: req.path,
        contentLength: req.headers['content-length'],
        contentType: req.headers['content-type'],
        origin: req.headers['origin'],
      });
    }
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/export', exportRouter);

  return app;
}
