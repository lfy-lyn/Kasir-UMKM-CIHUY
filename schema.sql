-- ============================================
-- DATABASE SCHEMA — Web Kasir UMKM
-- ============================================
-- Jalankan file ini di MySQL untuk membuat semua tabel
-- Perintah: mysql -u root -p < schema.sql
-- Atau copy-paste di MySQL Workbench / phpMyAdmin
-- ============================================

CREATE DATABASE IF NOT EXISTS kasir_umkm
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kasir_umkm;

-- ----------------------------------------
-- Tabel: users
-- Menyimpan data pengguna/kasir
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  username    VARCHAR(50) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,          -- disimpan dalam bentuk hash (bcrypt)
  nama        VARCHAR(100) NOT NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ----------------------------------------
-- Tabel: produk
-- Menyimpan daftar produk yang dijual
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS produk (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  nama        VARCHAR(150) NOT NULL,
  harga       DECIMAL(12, 2) NOT NULL,        -- DECIMAL lebih aman untuk uang
  stok        INT NOT NULL DEFAULT 0,
  satuan      VARCHAR(30) NOT NULL DEFAULT 'pcs',  -- pcs, kg, liter, dll
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ----------------------------------------
-- Tabel: transaksi
-- Header/kepala dari setiap transaksi
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS transaksi (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  kode_transaksi  VARCHAR(20) NOT NULL UNIQUE,  -- contoh: TRX-20240101-001
  user_id         INT NOT NULL,
  total_harga     DECIMAL(12, 2) NOT NULL,
  uang_bayar      DECIMAL(12, 2) NOT NULL,
  kembalian       DECIMAL(12, 2) NOT NULL,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  -- Relasi ke tabel users
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- ----------------------------------------
-- Tabel: detail_transaksi
-- Item/baris dari setiap transaksi
-- Satu transaksi bisa punya banyak detail
-- ----------------------------------------
CREATE TABLE IF NOT EXISTS detail_transaksi (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  transaksi_id    INT NOT NULL,
  produk_id       INT NOT NULL,
  nama_produk     VARCHAR(150) NOT NULL,   -- snapshot nama saat transaksi
  harga_satuan    DECIMAL(12, 2) NOT NULL, -- snapshot harga saat transaksi
  jumlah          INT NOT NULL,
  subtotal        DECIMAL(12, 2) NOT NULL,

  -- Relasi ke tabel lain
  FOREIGN KEY (transaksi_id) REFERENCES transaksi(id),
  FOREIGN KEY (produk_id) REFERENCES produk(id)
);

-- ----------------------------------------
-- Data awal: user admin default
-- Password: admin123 (sudah di-hash dengan bcrypt)
-- ----------------------------------------
INSERT INTO users (username, password, nama) VALUES
  ('admin', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'Administrator');

-- ----------------------------------------
-- Data awal: beberapa produk contoh
-- ----------------------------------------
INSERT INTO produk (nama, harga, stok, satuan) VALUES
  ('Nasi Goreng', 15000, 100, 'porsi'),
  ('Mie Ayam', 12000, 80, 'porsi'),
  ('Es Teh', 5000, 200, 'gelas'),
  ('Air Mineral', 3000, 150, 'botol'),
  ('Gorengan', 2000, 50, 'pcs');
