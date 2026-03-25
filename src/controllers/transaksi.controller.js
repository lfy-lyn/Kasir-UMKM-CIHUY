// src/controllers/transaksi.controller.js
//
// Bagian paling kompleks — proses kasir dengan database transaction.
//
// Perubahan MySQL → PostgreSQL:
// - pool.getConnection()  →  getClient() dari config/database.js
// - conn.execute()        →  client.query()
// - Placeholder "?"       →  "$1, $2, ..." (harus dihitung per query)
// - result.insertId       →  RETURNING id  (PostgreSQL mengembalikan baris)
// - conn.release()        →  client.release()
// - FOR UPDATE            →  sama persis ✅
// - BEGIN/COMMIT/ROLLBACK →  sama persis ✅

import { query, getClient } from '../config/database.js';

// Helper: buat kode transaksi unik
// Format: TRX-YYYYMMDD-XXXX  →  contoh: TRX-20240315-0042
const buatKodeTransaksi = async (client) => {
  const tanggal = new Date().toISOString().slice(0, 10).replace(/-/g, '');

  // Hitung berapa transaksi hari ini untuk nomor urut
  // Di PostgreSQL: CURRENT_DATE bukan CURDATE()
  const result = await client.query(
    "SELECT COUNT(*) as total FROM transaksi WHERE tanggal::date = CURRENT_DATE"
  );
  const nomorUrut = String(parseInt(result.rows[0].total) + 1).padStart(4, '0');
  return `TRX-${tanggal}-${nomorUrut}`;
};

// ----------------------------------------
// BUAT TRANSAKSI BARU (PROSES KASIR)
// POST /api/transaksi
// ----------------------------------------
// Body:
// {
//   "items": [
//     { "produk_id": 1, "jumlah": 2 },
//     { "produk_id": 3, "jumlah": 1 }
//   ],
//   "uang_bayar": 50000
// }
export const createTransaksi = async (req, res) => {
  // Ambil client dari pool — satu client untuk satu transaksi DB
  const client = await getClient();

  try {
    const { items, uang_bayar } = req.body;

    // --- Validasi input ---
    if (!items || !Array.isArray(items) || items.length === 0) {
      client.release();
      return res.status(400).json({
        success: false,
        message: 'Items transaksi tidak boleh kosong',
      });
    }

    if (!uang_bayar || isNaN(uang_bayar)) {
      client.release();
      return res.status(400).json({ success: false, message: 'Uang bayar tidak valid' });
    }

    // --- Mulai TRANSACTION ---
    // Sama persis dengan MySQL — BEGIN → semua query → COMMIT atau ROLLBACK
    await client.query('BEGIN');

    let totalHarga = 0;
    const itemsDetail = [];

    // --- Validasi & kalkulasi setiap item ---
    for (const item of items) {
      if (!item.produk_id || !item.jumlah || item.jumlah <= 0) {
        await client.query('ROLLBACK');
        client.release();
        return res.status(400).json({
          success: false,
          message: 'Setiap item harus punya produk_id dan jumlah yang valid',
        });
      }

      // FOR UPDATE → lock baris produk agar tidak ada 2 transaksi yang
      // mengurangi stok yang sama secara bersamaan (race condition)
      const produkResult = await client.query(
        'SELECT * FROM produk WHERE id = $1 FOR UPDATE',
        [item.produk_id]
      );

      if (produkResult.rowCount === 0) {
        await client.query('ROLLBACK');
        client.release();
        return res.status(404).json({
          success: false,
          message: `Produk dengan ID ${item.produk_id} tidak ditemukan`,
        });
      }

      const produk = produkResult.rows[0];

      if (produk.stok < item.jumlah) {
        await client.query('ROLLBACK');
        client.release();
        return res.status(400).json({
          success: false,
          message: `Stok "${produk.nama}" tidak cukup. Stok tersedia: ${produk.stok}`,
        });
      }

      const subtotal = parseFloat(produk.harga) * item.jumlah;
      totalHarga += subtotal;

      itemsDetail.push({
        produk_id: produk.id,
        nama_produk: produk.nama,
        harga_satuan: parseFloat(produk.harga),
        jumlah: item.jumlah,
        subtotal,
      });
    }

    // Cek uang bayar cukup
    if (parseFloat(uang_bayar) < totalHarga) {
      await client.query('ROLLBACK');
      client.release();
      return res.status(400).json({
        success: false,
        message: `Uang bayar kurang. Total belanja: Rp ${totalHarga.toLocaleString('id-ID')}`,
      });
    }

    const kembalian = parseFloat(uang_bayar) - totalHarga;
    const kodeTransaksi = await buatKodeTransaksi(client);

    // --- Simpan header transaksi ---
    // RETURNING id → pengganti insertId dari MySQL
    const transaksiResult = await client.query(
      `INSERT INTO transaksi (kode_transaksi, id_user, total_harga, uang_bayar, kembalian)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [kodeTransaksi, req.user.id, totalHarga, uang_bayar, kembalian]
    );

    const transaksiId = transaksiResult.rows[0].id;

    // --- Simpan detail & kurangi stok tiap item ---
    for (const detail of itemsDetail) {
      // Simpan detail
      await client.query(
        `INSERT INTO detail_transaksi
           (id_transaksi, id_produk, nama_produk, harga_satuan, jumlah, subtotal)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [transaksiId, detail.produk_id, detail.nama_produk, detail.harga_satuan, detail.jumlah, detail.subtotal]
      );

      // Kurangi stok produk
      await client.query(
        'UPDATE produk SET stok = stok - $1, updated_at = NOW() WHERE id = $2',
        [detail.jumlah, detail.produk_id]
      );
    }

    // --- Semua berhasil → COMMIT ---
    await client.query('COMMIT');
    client.release();

    res.status(201).json({
      success: true,
      message: 'Transaksi berhasil',
      data: {
        id: transaksiId,
        kode_transaksi: kodeTransaksi,
        total_harga: totalHarga,
        uang_bayar: parseFloat(uang_bayar),
        kembalian,
        items: itemsDetail,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    client.release();
    console.error('Error createTransaksi:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// GET SEMUA TRANSAKSI
// GET /api/transaksi
// GET /api/transaksi?tanggal=2024-03-15
// GET /api/transaksi?bulan=3&tahun=2024
// ----------------------------------------
export const getAllTransaksi = async (req, res) => {
  try {
    const { tanggal, bulan, tahun } = req.query;

    let sql = `
      SELECT t.*, u.nama as kasir_nama
      FROM transaksi t
      JOIN users u ON t.id_user = u.id
    `;
    const params = [];
    const conditions = [];

    if (tanggal) {
      // PostgreSQL: tanggal::date untuk cast ke tipe date
      params.push(tanggal);
      conditions.push(`t.tanggal::date = $${params.length}`);
    } else if (bulan && tahun) {
      // EXTRACT lebih eksplisit dan portable di PostgreSQL
      params.push(bulan);
      conditions.push(`EXTRACT(MONTH FROM t.tanggal) = $${params.length}`);
      params.push(tahun);
      conditions.push(`EXTRACT(YEAR FROM t.tanggal) = $${params.length}`);
    }

    if (conditions.length > 0) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += ' ORDER BY t.tanggal DESC';

    const result = await query(sql, params);

    res.json({
      success: true,
      data: result.rows,
      total: result.rowCount,
    });
  } catch (error) {
    console.error('Error getAllTransaksi:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// GET DETAIL TRANSAKSI (untuk struk)
// GET /api/transaksi/:id
// ----------------------------------------
export const getTransaksiById = async (req, res) => {
  try {
    const { id } = req.params;

    const transaksiResult = await query(
      `SELECT t.*, u.nama as kasir_nama
       FROM transaksi t
       JOIN users u ON t.id_user = u.id
       WHERE t.id = $1`,
      [id]
    );

    if (transaksiResult.rowCount === 0) {
      return res.status(404).json({ success: false, message: 'Transaksi tidak ditemukan' });
    }

    const detailResult = await query(
      'SELECT * FROM detail_transaksi WHERE id_transaksi = $1 ORDER BY id ASC',
      [id]
    );

    res.json({
      success: true,
      data: {
        ...transaksiResult.rows[0],
        items: detailResult.rows,
      },
    });
  } catch (error) {
    console.error('Error getTransaksiById:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};
