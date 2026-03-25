// src/config/database.js
//
// Koneksi ke PostgreSQL menggunakan library "pg" (node-postgres).
//
// Perbedaan dari mysql2:
// - Kita cukup pakai 1 DATABASE_URL (bukan host/user/password terpisah)
// - Neon PostgreSQL butuh SSL → sudah include di connection string (?sslmode=require)
// - Pool tetap sama konsepnya: sekumpulan koneksi siap pakai
//
// Kenapa Pool?
// Setiap HTTP request butuh koneksi ke DB. Kalau buka-tutup koneksi tiap request
// itu lambat dan boros resource. Pool menyiapkan beberapa koneksi di awal,
// lalu meminjamkan ke request yang butuh, dikembalikan setelah selesai.

import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false, // diperlukan untuk Neon cloud
  },
  max: 10,              // maksimal 10 koneksi bersamaan
  idleTimeoutMillis: 30000,   // tutup koneksi idle setelah 30 detik
  connectionTimeoutMillis: 5000, // timeout kalau tidak bisa konek dalam 5 detik
});

// Fungsi helper untuk query — ini PENGGANTI pool.execute() dari mysql2
// Di pg, kita pakai pool.query(text, params)
// Placeholder bukan "?" tapi "$1, $2, $3" dst.
export const query = (text, params) => pool.query(text, params);

// Untuk transaksi DB yang butuh satu koneksi yang sama (BEGIN/COMMIT/ROLLBACK)
export const getClient = () => pool.connect();

// Test koneksi saat server start
export const testConnection = async () => {
  try {
    const result = await pool.query('SELECT NOW() as waktu');
    console.log(`✅ Database Neon terhubung! Waktu server: ${result.rows[0].waktu}`);
  } catch (error) {
    console.error('❌ Gagal terhubung ke database Neon:', error.message);
    process.exit(1);
  }
};

export default pool;
