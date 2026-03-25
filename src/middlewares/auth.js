// src/middlewares/auth.js
//
// Middleware JWT — tidak berubah dari versi MySQL.
// Tugasnya: cek token di header setiap request sebelum masuk ke controller.
//
// Alur:
//   Request masuk
//     → cek header Authorization: Bearer <token>
//     → verifikasi token dengan JWT_SECRET
//     → simpan data user ke req.user
//     → lanjut ke controller (next())

import jwt from 'jsonwebtoken';

const authMiddleware = (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];

    if (!authHeader) {
      return res.status(401).json({
        success: false,
        message: 'Token tidak ditemukan. Silakan login terlebih dahulu.',
      });
    }

    // Format: "Bearer eyJhbGci..."
    const token = authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Format token tidak valid. Gunakan: Bearer <token>',
      });
    }

    // Verifikasi token — lempar error jika invalid atau expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Simpan payload ke req.user agar bisa diakses controller
    req.user = decoded;

    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Token sudah kadaluarsa. Silakan login ulang.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Token tidak valid.',
    });
  }
};

export default authMiddleware;
