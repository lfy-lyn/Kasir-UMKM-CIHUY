// src/server.js
//
// Entry point — setup Express, middleware global, routes, lalu nyalakan server.

import express from 'express';
import dotenv from 'dotenv';
import { testConnection } from './config/database.js';
import router from './routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// MIDDLEWARE GLOBAL
// ============================================

// Parse body JSON → wajib ada agar req.body tidak undefined
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logger sederhana — catat setiap request yang masuk
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// ============================================
// ROUTES
// ============================================
app.use('/api', router);

// Health check — cek server hidup
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: '🧾 API Web Kasir UMKM berjalan!',
    database: 'Neon PostgreSQL',
    version: '1.0.0',
  });
});

// ============================================
// ERROR HANDLER GLOBAL
// Middleware 4 parameter → otomatis tangkap error dari controller
// ============================================
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan internal server',
  });
});

// ============================================
// START SERVER
// ============================================
const startServer = async () => {
  await testConnection(); // pastikan DB konek sebelum buka port

  app.listen(PORT, () => {
    console.log('');
    console.log('🧾 ==============================');
    console.log(`🚀 Server berjalan di port ${PORT}`);
    console.log(`📡 URL: http://localhost:${PORT}`);
    console.log(`🗄️  Database: Neon PostgreSQL`);
    console.log('🧾 ==============================');
    console.log('');
  });
};

startServer();
