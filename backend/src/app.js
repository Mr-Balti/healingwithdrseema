import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { isAllowedOrigin } from './config/cors.js';
import { ensureDb } from './config/db.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { sanitizeInput, csrfGuard, noStore, gzipJson } from './middleware/security.js';
import { globalLimiter } from './middleware/rateLimiters.js';
import { serveUpload } from './middleware/uploadMiddleware.js';
import authRoutes from './routes/authRoutes.js';
import therapistRoutes from './routes/therapistRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingRoutes from './routes/settingRoutes.js';
import internalRoutes from './routes/internalRoutes.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1); // behind Vercel / Render reverse proxy

// ── Security headers (this is a JSON API: lock everything down) ──────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  referrerPolicy: { policy: 'no-referrer' },
}));

// ── Compression (smaller payloads = faster on mobile networks) ───────────────
app.use(gzipJson);

// ── CORS ──────────────────────────────────────────────────────────────────────
const corsOptions = {
  origin(origin, callback) {
    // No Origin header = same-origin / server-to-server / curl. CSRF is handled separately.
    if (!origin) return callback(null, true);
    if (isAllowedOrigin(origin)) return callback(null, true);
    console.warn(`[cors] Blocked origin: ${origin}`);
    return callback(null, false); // no CORS headers → browser blocks it (no 500 error)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Booking-Key'],
  maxAge: 600,
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// ── Uploaded files (whitelisted image types only, hardened headers) ──────────
app.get('/uploads/:name', serveUpload);

// ── Body parsers + input hardening ───────────────────────────────────────────
// Admin image uploads (logo/photos) travel inside settings as compressed
// data URLs, so that one route gets a larger body limit.
app.use('/api/settings', express.json({ limit: '10mb' }));
app.use(express.json({ limit: '50kb' }));
app.use(cookieParser());
app.use(sanitizeInput);

// ── Rate limiting ─────────────────────────────────────────────────────────────
app.use('/api', globalLimiter);

// ── Health check (no DB wait, no secrets) ────────────────────────────────────
app.get('/api/health', noStore, (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

app.get('/', (_req, res) => {
  res.status(200).send('Healing With Seema Therapy API is live!');
});

// ── API routes ────────────────────────────────────────────────────────────────
app.use('/api', ensureDb, csrfGuard);
app.use('/api/internal',      internalRoutes);
app.use('/api/auth',          noStore, authRoutes);
app.use('/api/therapists',    therapistRoutes);
app.use('/api/appointments',  noStore, appointmentRoutes);
app.use('/api/payments',      noStore, paymentRoutes);
app.use('/api/admin',         noStore, adminRoutes);
app.use('/api/support',       noStore, supportRoutes);
app.use('/api/notifications', noStore, notificationRoutes);
app.use('/api/settings',      settingRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
