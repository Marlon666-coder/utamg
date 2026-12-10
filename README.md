# CV. METHA — Sistem Manajemen Penagihan

Fondasi keuangan untuk aplikasi penagihan CV. METHA, dibangun sesuai
**Spesifikasi Kebutuhan Aplikasi** (21 menu, 27 tabel).

Sudah dikerjakan: **Tahap 1, 2, dan 6 (bagian 20 spesifikasi)** — fondasi
database, sistem hak akses + kata sandi Argon2id, layanan faktur dengan
penomoran transaksional anti-ganda, dan **lapisan HTTP/API dengan login,
sesi, CSRF, serta guard hak akses**. Bagian paling kritis dan paling mudah
salah. Semua logika **sudah terbukti benar lewat 57 test** yang mereplikasi
angka contoh dokumen, membuktikan jaminan konkurensi, dan menguji API end-to-end.

## Mengapa Node.js + TypeScript (bukan PHP/Laravel)?

Spesifikasi (bagian 19) merekomendasikan PHP/Laravel, tetapi menyatakan itu
**bukan keharusan** — boleh Node.js atau teknologi lain. Lingkungan kerja ini
tidak memiliki PHP/Composer, sehingga kode Laravel hanya bisa ditulis tanpa bisa
dijalankan/diuji. Dengan Node.js + TypeScript, setiap aturan keuangan bisa
**diuji dan dibuktikan** di sini. Logika domain ini murni (tanpa framework),
jadi mudah dipindah ke platform lain bila dibutuhkan.

## Prinsip desain yang dijaga ketat

Dari pesan penting di akhir spesifikasi:

1. **Uang tidak pakai FLOAT.** Semua nilai uang adalah `bigint` dalam satuan
   rupiah penuh (`src/domain/money.ts`), penjumlahan selalu eksak. Di database,
   kolom uang bertipe `NUMERIC(18,2)`.
2. **Saldo piutang tidak disimpan sebagai angka bebas diedit.** Saldo selalu
   **dihitung dari transaksi** (faktur + alokasi pembayaran + saldo awal).
   Lihat `src/domain/receivables.ts`.
3. **Nomor dokumen tidak boleh ganda** dan nomor faktur yang sudah terbit tidak
   dipakai ulang meski dibatalkan (`src/domain/document-number.ts`).

## Struktur proyek

```
src/domain/              Logika bisnis murni (tanpa framework/DB)
  money.ts               Tipe uang bigint-rupiah, persen, format
  terbilang.ts           Angka -> kata Bahasa Indonesia (faktur & kwitansi)
  document-number.ts     Penomoran INV/METHA/2026/12/00001, anti-ganda
  billing-types.ts       Tipe: Kewajiban, Pembayaran, Alokasi, StatusFaktur
  invoice-calc.ts        Perhitungan total faktur (subtotal/diskon/pajak)
  receivables.ts         Mesin piutang, status faktur otomatis, umur piutang
  payment-allocation.ts  Alokasi pembayaran (1 bayar utk banyak faktur, cicilan)
  rbac.ts                Hak akses 4 peran (bagian 15)
  password.ts            Hash kata sandi Argon2id (bagian 17)
  __tests__/             Unit test logika domain

src/data/                Lapisan data (port + implementasi)
  ports.ts               Antarmuka Database/UnitOfWork/Sequence
  memory.ts              Implementasi in-memory untuk pengujian
  postgres.ts            Implementasi PostgreSQL (atomik, transaksi + lock)

src/services/            Orkestrasi antara domain dan data
  numbering-service.ts   Penomoran dokumen transaksional
  invoice-service.ts     Siklus hidup faktur: draf -> terbit -> batal
  auth-service.ts        Autentikasi (Argon2id) + otorisasi (RBAC)
  __tests__/             Test layanan: RBAC, password, konkurensi penomoran

src/http/                Lapisan HTTP (Express)
  app.ts                 Rute API: login, logout, /me, draf & terbit faktur
  security.ts            Cookie bertanda tangan, CSRF, header keamanan
  __tests__/             Test API end-to-end (login, CSRF, RBAC)

src/server.ts            Titik masuk produksi (merangkai PostgreSQL)

db/
  schema.sql             27 tabel PostgreSQL (bagian 18), uang = NUMERIC
  seed.sql               Data awal: perusahaan, peran, izin, admin
  validate_schema.py     Validasi struktur skema & seed
```

Total: **57 test lulus**, termasuk uji 50 penerbitan faktur bersamaan
menghasilkan 50 nomor unik (tanpa duplikat) dan uji API end-to-end.

## Endpoint API yang tersedia

| Metode | Rute | Izin | Keterangan |
|--------|------|------|------------|
| POST | `/api/auth/login` | — | Masuk, mengembalikan token CSRF |
| POST | `/api/auth/logout` | login | Keluar |
| GET | `/api/me` | login | Profil & izin pengguna |
| POST | `/api/invoices/draft` | `invoice.draft` | Buat draf faktur (hitung di server) |
| POST | `/api/invoices/issue` | `invoice.issue` | Terbitkan faktur (dapat nomor) |
| GET | `/api/health` | — | Cek kesehatan |

Metode yang mengubah data wajib menyertakan header `x-csrf-token`.

## Menjalankan server (produksi)

```bash
npm i pg                       # driver PostgreSQL (dependensi produksi)
export DATABASE_URL=postgres://user:pass@host:5432/metha
export SESSION_SECRET=rahasia-panjang-minimal-16-karakter
npm run build && npm start
```

## Angka spesifikasi yang sudah dibuktikan lewat test

- Tabel piutang (bagian 7): INV 10jt/20jt/15jt → **TOTAL 45jt / 15jt / 30jt**
- Ringkasan faktur terbaru (bagian 7): saldo sebelumnya 30jt + faktur baru 5jt
  → total kewajiban 35jt, pembayaran 2jt → **TOTAL SISA UTANG 33jt**
- Cicilan (bagian 9): faktur 45jt → 35jt → 20jt → 0 → **LUNAS**
- Status faktur otomatis: draf/belum lunas/dibayar sebagian/lunas/lewat tempo/batal
- Umur piutang (bagian 11): kategori 1–30 / 31–60 / 61–90 / >90 hari
- Penomoran (bagian 5): format & anti-pakai-ulang untuk 6 jenis dokumen

## Menjalankan

```bash
npm install
npm test        # 33 test, semua lulus
npm run typecheck
python3 db/validate_schema.py   # memuat & memvalidasi 27 tabel
```

## Peta jalan berikutnya (mengikuti tahapan bagian 20)

Sudah selesai: Tahap 1 (struktur database), Tahap 2 (hak akses + kata sandi),
Tahap 6 (faktur & nomor otomatis — inti logikanya).

Belum dikerjakan:

- Lapisan HTTP/API (Express) + sesi login yang memakai `password.ts` & `rbac.ts`
- Repository PostgreSQL untuk pelanggan, barang/jasa, pembayaran (pola `postgres.ts`)
- Tahap 7–8: Endpoint pembayaran & saldo awal (logika domain sudah siap di `receivables.ts`)
- Tahap 9–10: Keluaran PDF faktur & kwitansi (desain biru navy/emas, bagian 6)
- Tahap 11: Dasbor & laporan (bagian 2, 13)
- Lanjutan: penagihan berkala, notifikasi WhatsApp/email, portal pelanggan
