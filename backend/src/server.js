import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from '../db/database.js';
import '../db/models.js';

import authRoutes from './routes/auth.routes.js';
import requestRoutes from './routes/requests.routes.js';
import auditRoutes from './routes/audit.routes.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// 1. Securitate de bază (pachet SEC): CORS restrictiv și hedere HTTP sigure
app.use(
  cors({
    origin: FRONTEND_URL,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

app.use(express.json({ limit: '5mb' }));

// 2. Rutele API
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/audit', auditRoutes);

// 3. În mod producție, backend-ul servește direct build-ul React (frontend/dist)
const frontendDistPath = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendDistPath));

// 4. Tratare centralizată a erorilor (nu expune stack trace în răspunsuri - SEC)
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Eroare internă a serverului.' : err.message,
  });
});

// Pornire server după inițializarea bazei de date
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Serverul API rulează pe http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Eroare la inițializarea bazei de date:', err);
    process.exit(1);
  });