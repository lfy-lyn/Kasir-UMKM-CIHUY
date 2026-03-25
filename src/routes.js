// src/routes.js
//
// Peta semua endpoint API.
// Struktur: METHOD /path → [middleware?] → controller
//
// Semua route di bawah /auth/login memerlukan token JWT (authMiddleware).

import { Router } from 'express';
import authMiddleware from './middlewares/auth.js';

import { login, getMe } from './controllers/auth.controller.js';
import {
  getAllProduk,
  getProdukById,
  createProduk,
  updateProduk,
  deleteProduk,
} from './controllers/produk.controller.js';
import {
  createTransaksi,
  getAllTransaksi,
  getTransaksiById,
} from './controllers/transaksi.controller.js';
import {
  getDashboard,
  getLaporanHarian,
  getLaporanBulanan,
} from './controllers/laporan.controller.js';

const router = Router();

// ============================================
// AUTH — tidak butuh token
// ============================================
router.post('/auth/login', login);

// ============================================
// AUTH — butuh token
// ============================================
router.get('/auth/me', authMiddleware, getMe);

// ============================================
// PRODUK — semua butuh token
// ============================================
router.get   ('/produk',     authMiddleware, getAllProduk);
router.get   ('/produk/:id', authMiddleware, getProdukById);
router.post  ('/produk',     authMiddleware, createProduk);
router.put   ('/produk/:id', authMiddleware, updateProduk);
router.delete('/produk/:id', authMiddleware, deleteProduk);

// ============================================
// TRANSAKSI — semua butuh token
// ============================================
router.get  ('/transaksi',     authMiddleware, getAllTransaksi);
router.get  ('/transaksi/:id', authMiddleware, getTransaksiById);
router.post ('/transaksi',     authMiddleware, createTransaksi);

// ============================================
// LAPORAN — semua butuh token
// ============================================
router.get('/laporan/dashboard', authMiddleware, getDashboard);
router.get('/laporan/harian',    authMiddleware, getLaporanHarian);
router.get('/laporan/bulanan',   authMiddleware, getLaporanBulanan);

export default router;
