// setup.js
//
// Jalankan sekali untuk setup semua tabel di Neon PostgreSQL.
// Perintah: node setup.js  (atau: npm run setup)
//
// ⚠️  Pastikan DATABASE_URL di .env sudah diisi dengan connection string Neon!

import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Client } = pg;

// Pakai Client tunggal (bukan Pool) untuk setup — lebih simpel
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

console.log('');
console.log('🔧 ==============================');
console.log('   Setup Database Kasir UMKM');
console.log('   PostgreSQL — Neon Cloud');
console.log('🔧 ==============================');

try {
  await client.connect();
  console.log('\n✅ Terhubung ke Neon PostgreSQL');

  // ============================================================
  // STEP 1 — Buat Tabel
  // ============================================================
  // Di PostgreSQL:
  // - Tidak ada "CREATE DATABASE" dalam satu koneksi (DB sudah dibuat di Neon dashboard)
  // - AUTO_INCREMENT → SERIAL (atau GENERATED ALWAYS AS IDENTITY)
  // - DATETIME → TIMESTAMP WITH TIME ZONE (lebih aman untuk timezone)
  // - Tidak ada backtick, tapi bisa pakai kutip ganda untuk nama yang case-sensitive
  // ============================================================

  console.log('\n🗂️  [1/3] Membuat tabel...');

  // Tabel: users
  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id          SERIAL PRIMARY KEY,
      username    VARCHAR(50) NOT NULL UNIQUE,
      password    VARCHAR(255) NOT NULL,
      nama        VARCHAR(100) NOT NULL,
      created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  console.log('   ✅ Tabel users');

  // Tabel: produk
  await client.query(`
    CREATE TABLE IF NOT EXISTS produk (
      id          SERIAL PRIMARY KEY,
      nama        VARCHAR(150) NOT NULL,
      harga       DECIMAL(12, 2) NOT NULL,
      stok        INTEGER NOT NULL DEFAULT 0,
      satuan      VARCHAR(30) NOT NULL DEFAULT 'pcs',
      created_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at  TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  console.log('   ✅ Tabel produk');

  // Tabel: transaksi
  // Sesuai ERD: id_user (FK ke users), kolom tanggal
  await client.query(`
    CREATE TABLE IF NOT EXISTS transaksi (
      id              SERIAL PRIMARY KEY,
      kode_transaksi  VARCHAR(20) NOT NULL UNIQUE,
      id_user         INTEGER NOT NULL REFERENCES users(id),
      total_harga     DECIMAL(12, 2) NOT NULL,
      uang_bayar      DECIMAL(12, 2) NOT NULL,
      kembalian       DECIMAL(12, 2) NOT NULL,
      tanggal         TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  console.log('   ✅ Tabel transaksi');

  // Tabel: detail_transaksi
  // Sesuai ERD: id_transaksi, id_produk, jumlah DECIMAL
  await client.query(`
    CREATE TABLE IF NOT EXISTS detail_transaksi (
      id              SERIAL PRIMARY KEY,
      id_transaksi    INTEGER NOT NULL REFERENCES transaksi(id),
      id_produk       INTEGER NOT NULL REFERENCES produk(id),
      nama_produk     VARCHAR(150) NOT NULL,
      harga_satuan    DECIMAL(12, 2) NOT NULL,
      jumlah          DECIMAL(10, 2) NOT NULL,
      subtotal        DECIMAL(12, 2) NOT NULL
    )
  `);
  console.log('   ✅ Tabel detail_transaksi');

  // ============================================================
  // STEP 2 — Seed Data Awal
  // ============================================================
  console.log('\n🌱 [2/3] Mengisi data awal...');

  // Cek user admin sudah ada belum
  const userCheck = await client.query(
    'SELECT id FROM users WHERE username = $1',
    ['admin']
  );

  if (userCheck.rows.length === 0) {
    // Password: admin123 (bcrypt hash, rounds 10)
    await client.query(`
      INSERT INTO users (username, password, nama)
      VALUES ($1, $2, $3)
    `, [
      'admin',
      '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
      'Administrator'
    ]);
    console.log('   ✅ User admin dibuat  (username: admin | password: admin123)');
  } else {
    console.log('   ⏭️  User admin sudah ada, dilewati');
  }

  // Cek produk sudah ada belum
  const produkCheck = await client.query('SELECT COUNT(*) as total FROM produk');

  if (parseInt(produkCheck.rows[0].total) === 0) {
    await client.query(`
      INSERT INTO produk (nama, harga, stok, satuan) VALUES
      ('Nasi Goreng',   15000, 100, 'porsi'),
      ('Mie Ayam',      12000,  80, 'porsi'),
      ('Es Teh Manis',   5000, 200, 'gelas'),
      ('Air Mineral',    3000, 150, 'botol'),
      ('Gorengan',       2000,  50, 'pcs')
    `);
    console.log('   ✅ 5 produk contoh ditambahkan');
  } else {
    console.log('   ⏭️  Produk sudah ada, dilewati');
  }

  // ============================================================
  // STEP 3 — Verifikasi
  // ============================================================
  console.log('\n🔍 [3/3] Verifikasi...');

  const tables = await client.query(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public'
    ORDER BY table_name
  `);
  const namaTable = tables.rows.map(r => r.table_name).join(', ');
  console.log(`   ✅ Tabel aktif: ${namaTable}`);

  const userCount = await client.query('SELECT COUNT(*) FROM users');
  const produkCount = await client.query('SELECT COUNT(*) FROM produk');
  console.log(`   ✅ Users: ${userCount.rows[0].count} | Produk: ${produkCount.rows[0].count}`);

  // ============================================================
  console.log('');
  console.log('🎉 ==============================');
  console.log('   Setup selesai! Siap dipakai.');
  console.log('🎉 ==============================');
  console.log('');
  console.log('▶️  Jalankan server: npm run dev');
  console.log('');
  console.log('🔑 Login default:');
  console.log('   username : admin');
  console.log('   password : admin123');
  console.log('');

} catch (error) {
  console.error('\n❌ Setup gagal:', error.message);
  console.error('');
  console.error('Kemungkinan penyebab:');
  console.error('  - DATABASE_URL di .env belum diisi / salah');
  console.error('  - Koneksi internet tidak stabil');
  console.error('  - Project Neon belum aktif (cek dashboard neon.tech)');
  console.error('');
  process.exit(1);
} finally {
  await client.end();
}
