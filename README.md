# 🧾 Web Kasir UMKM — Backend API

Backend REST API untuk sistem kasir UMKM.
**Stack:** Express.js + PostgreSQL (Neon Cloud)

---

## 📁 Struktur Proyek

```
kasir-umkm-backend/
├── src/
│   ├── server.js                    ← Entry point
│   ├── routes.js                    ← Semua URL API
│   ├── config/
│   │   └── database.js              ← Koneksi pool ke Neon PostgreSQL
│   ├── controllers/
│   │   ├── auth.controller.js       ← Login, profil
│   │   ├── produk.controller.js     ← CRUD produk
│   │   ├── transaksi.controller.js  ← Proses kasir
│   │   └── laporan.controller.js    ← Dashboard & laporan
│   └── middlewares/
│       └── auth.js                  ← Verifikasi JWT token
├── setup.js                         ← Setup otomatis tabel + data awal
├── .env                             ← Konfigurasi (jangan di-commit!)
├── .env.example                     ← Template konfigurasi
└── package.json
```

---

## 🚀 Cara Setup & Menjalankan

### 1. Buat project di Neon
1. Buka https://neon.tech → login / daftar gratis
2. Klik **New Project**
3. Isi nama project → **Create**
4. Di dashboard, klik **Connection string**
5. Pilih **Node.js** → copy URL-nya

### 2. Isi konfigurasi
```bash
cp .env.example .env
```
Edit `.env`, isi `DATABASE_URL` dengan connection string dari Neon:
```
DATABASE_URL=postgresql://user:pass@ep-xxx.us-east-2.aws.neon.tech/dbname?sslmode=require
```

### 3. Install dependencies
```bash
npm install
```

### 4. Setup database (jalankan SEKALI)
```bash
npm run setup
```
Script ini otomatis membuat semua tabel dan mengisi data awal.

### 5. Jalankan server
```bash
npm run dev
```

---

## 🔑 Autentikasi

Login dulu untuk mendapatkan token:
```http
POST /api/auth/login
Content-Type: application/json

{ "username": "admin", "password": "admin123" }
```

Sertakan token di setiap request:
```http
Authorization: Bearer <token>
```

---

## 📡 Semua Endpoint

### Auth
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| POST | `/api/auth/login` | Login, dapat token |
| GET | `/api/auth/me` | Profil user yang login |

### Produk
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/api/produk` | Semua produk |
| GET | `/api/produk?search=nasi` | Cari produk |
| GET | `/api/produk?stok_menipis=true` | Stok hampir habis |
| GET | `/api/produk/:id` | Detail 1 produk |
| POST | `/api/produk` | Tambah produk |
| PUT | `/api/produk/:id` | Edit produk |
| DELETE | `/api/produk/:id` | Hapus produk |

### Transaksi
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| POST | `/api/transaksi` | Buat transaksi (kasir) |
| GET | `/api/transaksi` | Semua transaksi |
| GET | `/api/transaksi?tanggal=2024-03-15` | Filter per tanggal |
| GET | `/api/transaksi?bulan=3&tahun=2024` | Filter per bulan |
| GET | `/api/transaksi/:id` | Detail + struk |

### Laporan
| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/api/laporan/dashboard` | Ringkasan hari ini |
| GET | `/api/laporan/harian?tanggal=2024-03-15` | Laporan harian |
| GET | `/api/laporan/bulanan?bulan=3&tahun=2024` | Laporan bulanan |

---

## 📋 Contoh Request

### Buat Transaksi
```http
POST /api/transaksi
Authorization: Bearer <token>
Content-Type: application/json

{
  "items": [
    { "produk_id": 1, "jumlah": 2 },
    { "produk_id": 3, "jumlah": 1 }
  ],
  "uang_bayar": 50000
}
```

**Response:**
```json
{
  "success": true,
  "message": "Transaksi berhasil",
  "data": {
    "id": 1,
    "kode_transaksi": "TRX-20240315-0001",
    "total_harga": 35000,
    "uang_bayar": 50000,
    "kembalian": 15000,
    "items": [...]
  }
}
```

---

## 🔄 Perbedaan MySQL → PostgreSQL (untuk referensi belajar)

| MySQL | PostgreSQL |
|-------|------------|
| `?` placeholder | `$1, $2, $3` |
| `AUTO_INCREMENT` | `SERIAL` |
| `CURDATE()` | `CURRENT_DATE` |
| `DATE(kolom)` | `kolom::date` |
| `MONTH(kolom)` | `EXTRACT(MONTH FROM kolom)` |
| `result.insertId` | `RETURNING id` |
| `LIKE` (case-insensitive) | `ILIKE` |
| `pool.execute()` | `pool.query()` |
