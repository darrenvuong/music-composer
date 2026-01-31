import express from 'express';
import cors from 'cors';
import { exportRouter } from './routes/export';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increase limit for large compositions

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Mount export routes
app.use('/api/export', exportRouter);

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});
