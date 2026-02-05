import express from 'express';
import cors from 'cors';
import { exportRouter } from './routes/export';

const app = express();
const PORT = process.env.PORT || 3000;

// CORS configuration
const corsOptions = {
  origin: process.env.NODE_ENV === 'production'
    ? process.env.CORS_ORIGIN || 'https://music-composer.app'
    : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'],
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  exposedHeaders: ['Content-Disposition', 'Content-Length'],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' })); // Increase limit for large compositions

// Request logging middleware
app.use((req, res, next) => {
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

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount export routes
app.use('/api/export', exportRouter);

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});
