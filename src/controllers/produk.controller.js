// src/controllers/produk.controller.js
//
// CRUD Produk — disesuaikan untuk PostgreSQL:
// - Placeholder: $1, $2, $3 (bukan ?)
// - result.rows (bukan rows langsung)
// - INSERT ... RETURNING id  (ganti insertId dari MySQL)
// - ILIKE untuk pencarian case-insensitive (lebih baik dari LIKE di Postgres)

import { query } from '../config/database.js';

// ----------------------------------------
// GET SEMUA PRODUK
// GET /api/produk
// GET /api/produk?search=nasi
// GET /api/produk?stok_menipis=true
// ----------------------------------------
export const getAllProduk = async (req, res) => {
  try {
    const { search, stok_menipis } = req.query;

    let sql = 'SELECT * FROM produk';
    const params = [];
    const conditions = [];

    if (search) {
      // ILIKE = case-insensitive LIKE di PostgreSQL
      // Di MySQL kita pakai LIKE yang defaultnya case-insensitive
      params.push(`%${search}%`);
      conditions.push(`nama ILIKE $${params.length}`);
    }

    if (stok_menipis === 'true') {
      conditions.push('stok <= 10');
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY nama ASC';

    const result = await query(sql, params);

    res.json({
      success: true,
      data: result.rows,
      total: result.rowCount,
    });
  } catch (error) {
    console.error('Error getAllProduk:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// GET DETAIL 1 PRODUK
// GET /api/produk/:id
// ----------------------------------------
export const getProdukById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await query(
      'SELECT * FROM produk WHERE id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan',
      });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error getProdukById:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// TAMBAH PRODUK BARU
// POST /api/produk
// Body: { nama, harga, stok, satuan }
// ----------------------------------------
export const createProduk = async (req, res) => {
  try {
    const { nama, harga, stok, satuan } = req.body;

    if (!nama || harga === undefined || stok === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Nama, harga, dan stok wajib diisi',
      });
    }

    if (isNaN(harga) || Number(harga) < 0) {
      return res.status(400).json({ success: false, message: 'Harga tidak valid' });
    }
    if (isNaN(stok) || Number(stok) < 0) {
      return res.status(400).json({ success: false, message: 'Stok tidak valid' });
    }

    // RETURNING * → langsung kembalikan baris yang baru diinsert
    // Ini pengganti result.insertId dari MySQL
    const result = await query(
      `INSERT INTO produk (nama, harga, stok, satuan)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [nama, harga, stok, satuan || 'pcs']
    );

    res.status(201).json({
      success: true,
      message: 'Produk berhasil ditambahkan',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error createProduk:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// UPDATE PRODUK
// PUT /api/produk/:id
// ----------------------------------------
export const updateProduk = async (req, res) => {
  try {
    const { id } = req.params;
    const { nama, harga, stok, satuan } = req.body;

    // Cek produk ada tidak
    const existing = await query('SELECT * FROM produk WHERE id = $1', [id]);

    if (existing.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan',
      });
    }

    const lama = existing.rows[0];

    // Pakai nilai lama jika field tidak dikirim (partial update)
    const result = await query(
      `UPDATE produk
       SET nama = $1, harga = $2, stok = $3, satuan = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        nama ?? lama.nama,
        harga ?? lama.harga,
        stok ?? lama.stok,
        satuan ?? lama.satuan,
        id,
      ]
    );

    res.json({
      success: true,
      message: 'Produk berhasil diperbarui',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error updateProduk:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// HAPUS PRODUK
// DELETE /api/produk/:id
// ----------------------------------------
export const deleteProduk = async (req, res) => {
  try {
    const { id } = req.params;

    const existing = await query('SELECT * FROM produk WHERE id = $1', [id]);

    if (existing.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Produk tidak ditemukan',
      });
    }

    await query('DELETE FROM produk WHERE id = $1', [id]);

    res.json({
      success: true,
      message: `Produk "${existing.rows[0].nama}" berhasil dihapus`,
    });
  } catch (error) {
    console.error('Error deleteProduk:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};
