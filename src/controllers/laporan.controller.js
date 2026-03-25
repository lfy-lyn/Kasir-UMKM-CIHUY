// src/controllers/laporan.controller.js
//
// Laporan & Dashboard — disesuaikan untuk PostgreSQL:
// - CURDATE()              →  CURRENT_DATE
// - DATE(kolom)            →  kolom::date
// - MONTH(), YEAR()        →  EXTRACT(MONTH FROM ...), EXTRACT(YEAR FROM ...)
// - Placeholder $1, $2     →  dihitung per query
// - result.rows            →  untuk akses data

import { query } from '../config/database.js';

// ----------------------------------------
// DASHBOARD — ringkasan hari ini
// GET /api/laporan/dashboard
// ----------------------------------------
export const getDashboard = async (req, res) => {
  try {
    // 1. Total pemasukan & jumlah transaksi hari ini
    // COALESCE → jika tidak ada data (NULL), kembalikan 0
    const pemasukanResult = await query(`
      SELECT
        COALESCE(SUM(total_harga), 0) AS total_pemasukan,
        COUNT(*) AS jumlah_transaksi
      FROM transaksi
      WHERE tanggal::date = CURRENT_DATE
    `);

    // 2. Top 5 produk terlaris hari ini
    const terlarisResult = await query(`
      SELECT
        dt.id_produk,
        dt.nama_produk,
        SUM(dt.jumlah) AS total_terjual,
        SUM(dt.subtotal) AS total_pendapatan
      FROM detail_transaksi dt
      JOIN transaksi t ON dt.id_transaksi = t.id
      WHERE t.tanggal::date = CURRENT_DATE
      GROUP BY dt.id_produk, dt.nama_produk
      ORDER BY total_terjual DESC
      LIMIT 5
    `);

    // 3. Produk dengan stok menipis (≤ 10)
    const stokMenipisResult = await query(`
      SELECT id, nama, stok, satuan
      FROM produk
      WHERE stok <= 10
      ORDER BY stok ASC
    `);

    const ringkasan = pemasukanResult.rows[0];

    res.json({
      success: true,
      data: {
        hari_ini: {
          total_pemasukan: parseFloat(ringkasan.total_pemasukan),
          jumlah_transaksi: parseInt(ringkasan.jumlah_transaksi),
        },
        produk_terlaris: terlarisResult.rows,
        stok_menipis: stokMenipisResult.rows,
      },
    });
  } catch (error) {
    console.error('Error getDashboard:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// LAPORAN HARIAN
// GET /api/laporan/harian
// GET /api/laporan/harian?tanggal=2024-03-15
// ----------------------------------------
export const getLaporanHarian = async (req, res) => {
  try {
    const tanggal = req.query.tanggal || new Date().toISOString().slice(0, 10);

    // Ringkasan hari itu
    const ringkasanResult = await query(`
      SELECT
        COALESCE(SUM(total_harga), 0)  AS total_pemasukan,
        COUNT(*)                        AS jumlah_transaksi,
        COALESCE(AVG(total_harga), 0)  AS rata_rata_transaksi
      FROM transaksi
      WHERE tanggal::date = $1
    `, [tanggal]);

    // Daftar semua transaksi hari itu
    const transaksiResult = await query(`
      SELECT t.id, t.kode_transaksi, t.total_harga, t.tanggal, u.nama AS kasir
      FROM transaksi t
      JOIN users u ON t.id_user = u.id
      WHERE t.tanggal::date = $1
      ORDER BY t.tanggal DESC
    `, [tanggal]);

    // Rekap produk yang terjual hari itu
    const produkResult = await query(`
      SELECT
        dt.nama_produk,
        SUM(dt.jumlah)   AS total_terjual,
        SUM(dt.subtotal) AS total_pendapatan
      FROM detail_transaksi dt
      JOIN transaksi t ON dt.id_transaksi = t.id
      WHERE t.tanggal::date = $1
      GROUP BY dt.id_produk, dt.nama_produk
      ORDER BY total_terjual DESC
    `, [tanggal]);

    const ringkasan = ringkasanResult.rows[0];

    res.json({
      success: true,
      data: {
        tanggal,
        ringkasan: {
          total_pemasukan:      parseFloat(ringkasan.total_pemasukan),
          jumlah_transaksi:     parseInt(ringkasan.jumlah_transaksi),
          rata_rata_transaksi:  parseFloat(ringkasan.rata_rata_transaksi),
        },
        transaksi:      transaksiResult.rows,
        produk_terjual: produkResult.rows,
      },
    });
  } catch (error) {
    console.error('Error getLaporanHarian:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// LAPORAN BULANAN
// GET /api/laporan/bulanan
// GET /api/laporan/bulanan?bulan=3&tahun=2024
// ----------------------------------------
export const getLaporanBulanan = async (req, res) => {
  try {
    const bulan = req.query.bulan || new Date().getMonth() + 1;
    const tahun = req.query.tahun || new Date().getFullYear();

    // Ringkasan bulan
    const ringkasanResult = await query(`
      SELECT
        COALESCE(SUM(total_harga), 0)  AS total_pemasukan,
        COUNT(*)                        AS jumlah_transaksi,
        COALESCE(AVG(total_harga), 0)  AS rata_rata_transaksi
      FROM transaksi
      WHERE EXTRACT(MONTH FROM tanggal) = $1
        AND EXTRACT(YEAR FROM tanggal)  = $2
    `, [bulan, tahun]);

    // Rekap per hari dalam bulan tersebut
    const perHariResult = await query(`
      SELECT
        tanggal::date          AS tanggal,
        SUM(total_harga)       AS pemasukan,
        COUNT(*)               AS jumlah_transaksi
      FROM transaksi
      WHERE EXTRACT(MONTH FROM tanggal) = $1
        AND EXTRACT(YEAR FROM tanggal)  = $2
      GROUP BY tanggal::date
      ORDER BY tanggal ASC
    `, [bulan, tahun]);

    // Top 10 produk terlaris bulan ini
    const produkResult = await query(`
      SELECT
        dt.nama_produk,
        SUM(dt.jumlah)   AS total_terjual,
        SUM(dt.subtotal) AS total_pendapatan
      FROM detail_transaksi dt
      JOIN transaksi t ON dt.id_transaksi = t.id
      WHERE EXTRACT(MONTH FROM t.tanggal) = $1
        AND EXTRACT(YEAR FROM t.tanggal)  = $2
      GROUP BY dt.id_produk, dt.nama_produk
      ORDER BY total_terjual DESC
      LIMIT 10
    `, [bulan, tahun]);

    const ringkasan = ringkasanResult.rows[0];

    res.json({
      success: true,
      data: {
        bulan:  parseInt(bulan),
        tahun:  parseInt(tahun),
        ringkasan: {
          total_pemasukan:      parseFloat(ringkasan.total_pemasukan),
          jumlah_transaksi:     parseInt(ringkasan.jumlah_transaksi),
          rata_rata_transaksi:  parseFloat(ringkasan.rata_rata_transaksi),
        },
        per_hari:        perHariResult.rows,
        produk_terlaris: produkResult.rows,
      },
    });
  } catch (error) {
    console.error('Error getLaporanBulanan:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};
