-- =============================================================================
-- Seed awal CV. METHA (PostgreSQL). Jalankan setelah schema.sql.
-- Catatan: password_hash di bawah adalah PLACEHOLDER. Aplikasi WAJIB mengisi
-- hash Argon2id yang sebenarnya (lihat src/domain/password.ts) — jangan
-- memakai placeholder ini di produksi.
-- =============================================================================

INSERT INTO companies (nama, kode, zona_waktu, mata_uang)
VALUES ('CV. METHA', 'METHA', 'Asia/Makassar', 'IDR');

-- Peran bawaan (bagian 15).
INSERT INTO roles (company_id, nama, keterangan) VALUES
  (1, 'Administrator', 'Akses penuh'),
  (1, 'Direktur',      'Pimpinan perusahaan'),
  (1, 'Keuangan',      'Pencatatan keuangan'),
  (1, 'Operator',      'Operasional dasar');

-- Izin (kode harus sama dengan src/domain/rbac.ts).
INSERT INTO permissions (kode, label) VALUES
  ('dashboard.view',        'Melihat dasbor'),
  ('customer.create',       'Menambah pelanggan'),
  ('invoice.draft',         'Membuat draf faktur'),
  ('invoice.issue',         'Menerbitkan faktur'),
  ('payment.record',        'Mencatat pembayaran'),
  ('transaction.cancel',    'Membatalkan transaksi'),
  ('cost.view',             'Melihat harga modal'),
  ('report.financial.view', 'Melihat laporan keuangan'),
  ('user.manage',           'Mengatur pengguna'),
  ('backup.manage',         'Cadangan database'),
  ('settings.manage',       'Mengubah pengaturan');

-- Matriks hak akses awal (persis tabel bagian 15).
-- Administrator: semua izin.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.company_id = 1 AND r.nama = 'Administrator';

-- Direktur: semua kecuali user.manage, backup.manage, settings.manage.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.company_id = 1 AND r.nama = 'Direktur'
  AND p.kode NOT IN ('user.manage','backup.manage','settings.manage');

-- Keuangan: tanpa transaction.cancel, user.manage, backup.manage, settings.manage.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.company_id = 1 AND r.nama = 'Keuangan'
  AND p.kode NOT IN ('transaction.cancel','user.manage','backup.manage','settings.manage');

-- Operator: hanya dashboard.view, customer.create, invoice.draft.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.company_id = 1 AND r.nama = 'Operator'
  AND p.kode IN ('dashboard.view','customer.create','invoice.draft');

-- Pengguna admin awal (ganti password_hash lewat aplikasi!).
INSERT INTO users (company_id, role_id, nama, username, password_hash)
SELECT 1, r.id, 'Administrator', 'admin', '$argon2id$PLACEHOLDER-GANTI-LEWAT-APLIKASI'
FROM roles r WHERE r.company_id = 1 AND r.nama = 'Administrator';

-- Satu rekening bank contoh.
INSERT INTO bank_accounts (company_id, nama_bank, nomor_rekening, atas_nama)
VALUES (1, 'Bank Contoh', '0000000000', 'CV. METHA');
