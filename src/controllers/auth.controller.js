// src/controllers/auth.controller.js
//
// Perubahan dari MySQL → PostgreSQL:
// - pool.execute(sql, [params])  →  query(sql, [params])  (dari config/database.js)
// - Placeholder "?"              →  "$1", "$2", dst.
// - result.rows[0]               →  rows[0]  (pg langsung pakai .rows)

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/database.js';

// ----------------------------------------
// LOGIN
// POST /api/auth/login
// ----------------------------------------
export const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username dan password wajib diisi',
      });
    }

    // Di PostgreSQL: placeholder pakai $1, bukan ?
    const result = await query(
      'SELECT * FROM users WHERE username = $1',
      [username]
    );

    // pg mengembalikan { rows: [...], rowCount: N }
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah',
      });
    }

    const passwordCocok = await bcrypt.compare(password, user.password);

    if (!passwordCocok) {
      return res.status(401).json({
        success: false,
        message: 'Username atau password salah',
      });
    }

    // Buat JWT token
    const token = jwt.sign(
      { id: user.id, username: user.username, nama: user.nama },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      message: 'Login berhasil',
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          nama: user.nama,
        },
      },
    });
  } catch (error) {
    console.error('Error login:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};

// ----------------------------------------
// GET PROFIL USER YANG SEDANG LOGIN
// GET /api/auth/me
// ----------------------------------------
export const getMe = async (req, res) => {
  try {
    const result = await query(
      'SELECT id, username, nama, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error getMe:', error);
    res.status(500).json({ success: false, message: 'Terjadi kesalahan server' });
  }
};
