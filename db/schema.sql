-- =============================================================================
-- CV. METHA - Sistem Manajemen Penagihan
-- Skema database (spesifikasi bagian 18) - target: PostgreSQL
--
-- ATURAN WAJIB dari spesifikasi:
--  * Nilai uang memakai NUMERIC(18,2), BUKAN FLOAT (bagian 18).
--  * Saldo piutang TIDAK disimpan sebagai angka bebas diedit; dihitung dari
--    transaksi (invoices, payments, payment_allocations, opening_balances).
--  * Nomor dokumen tidak boleh ganda; nomor faktur terbit tak dipakai ulang.
--  * Pencatatan pembayaran & alokasi memakai transaksi DB agar konsisten.
-- =============================================================================

-- ---- 1. companies : identitas perusahaan (bagian 16) ------------------------
CREATE TABLE companies (
  id              BIGSERIAL PRIMARY KEY,
  nama            VARCHAR(150) NOT NULL,
  kode            VARCHAR(20)  NOT NULL UNIQUE,  -- mis. METHA (dipakai di nomor dok)
  alamat          TEXT,
  npwp            VARCHAR(30),
  nib             VARCHAR(30),
  telepon         VARCHAR(30),
  email           VARCHAR(150),
  situs_web       VARCHAR(150),
  nama_direktur   VARCHAR(150),
  logo_path       TEXT,
  tanda_tangan_path TEXT,
  stempel_path    TEXT,
  zona_waktu      VARCHAR(40)  NOT NULL DEFAULT 'Asia/Makassar', -- WITA
  mata_uang       VARCHAR(10)  NOT NULL DEFAULT 'IDR',
  dibuat_pada     TIMESTAMPTZ  NOT NULL DEFAULT now(),
  diubah_pada     TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- ---- 3. roles & 4. permissions : hak akses (bagian 15) ----------------------
CREATE TABLE roles (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  nama        VARCHAR(50) NOT NULL,            -- Administrator, Direktur, Keuangan, Operator
  keterangan  TEXT,
  UNIQUE (company_id, nama)
);

CREATE TABLE permissions (
  id      BIGSERIAL PRIMARY KEY,
  kode    VARCHAR(80) NOT NULL UNIQUE,         -- mis. invoice.issue, payment.record
  label   VARCHAR(150) NOT NULL
);

CREATE TABLE role_permissions (
  role_id       BIGINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- ---- 2. users : pengguna (bagian 15, 17) ------------------------------------
CREATE TABLE users (
  id            BIGSERIAL PRIMARY KEY,
  company_id    BIGINT NOT NULL REFERENCES companies(id),
  role_id       BIGINT NOT NULL REFERENCES roles(id),
  nama          VARCHAR(150) NOT NULL,
  username      VARCHAR(80)  NOT NULL,
  email         VARCHAR(150),
  -- Hash kata sandi Argon2id / bcrypt (bagian 17). TIDAK pernah plaintext.
  password_hash TEXT NOT NULL,
  aktif         BOOLEAN NOT NULL DEFAULT TRUE,
  dua_faktor    BOOLEAN NOT NULL DEFAULT FALSE,
  terakhir_masuk TIMESTAMPTZ,
  dibuat_pada   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, username)
);

-- ---- 5. customers : pelanggan (bagian 3) ------------------------------------
CREATE TABLE customers (
  id                BIGSERIAL PRIMARY KEY,
  company_id        BIGINT NOT NULL REFERENCES companies(id),
  kode              VARCHAR(20) NOT NULL,       -- otomatis, mis. PLG-00001
  nama              VARCHAR(200) NOT NULL,
  jenis             VARCHAR(20) NOT NULL DEFAULT 'perorangan'
                      CHECK (jenis IN ('pemerintah','swasta','perorangan')),
  nama_instansi     VARCHAR(200),
  penanggung_jawab  VARCHAR(150),
  alamat            TEXT,
  kabupaten_kota    VARCHAR(100),
  telepon           VARCHAR(30),
  whatsapp          VARCHAR(30),
  email             VARCHAR(150),
  npwp              VARCHAR(30),
  nik               VARCHAR(30),
  batas_kredit      NUMERIC(18,2) NOT NULL DEFAULT 0,
  termin_hari       INTEGER NOT NULL DEFAULT 0,  -- 0 = tunai; 7/14/30 dst.
  status            VARCHAR(10) NOT NULL DEFAULT 'aktif'
                      CHECK (status IN ('aktif','nonaktif')),
  catatan           TEXT,
  dibuat_pada       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, kode)
);

-- ---- 6. categories & 7. products : barang/jasa (bagian 4) -------------------
CREATE TABLE categories (
  id         BIGSERIAL PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES companies(id),
  nama       VARCHAR(100) NOT NULL,
  jenis      VARCHAR(10) NOT NULL CHECK (jenis IN ('barang','jasa'))
);

CREATE TABLE products (
  id           BIGSERIAL PRIMARY KEY,
  company_id   BIGINT NOT NULL REFERENCES companies(id),
  category_id  BIGINT REFERENCES categories(id),
  kode         VARCHAR(40) NOT NULL,
  nama         VARCHAR(200) NOT NULL,
  jenis        VARCHAR(10) NOT NULL CHECK (jenis IN ('barang','jasa')),
  merek        VARCHAR(100),
  tipe_model   VARCHAR(100),
  satuan       VARCHAR(30) NOT NULL DEFAULT 'unit',
  harga_modal  NUMERIC(18,2) NOT NULL DEFAULT 0,  -- internal, hak akses terbatas
  harga_jual   NUMERIC(18,2) NOT NULL DEFAULT 0,
  pajak_persen NUMERIC(5,2)  NOT NULL DEFAULT 0,
  deskripsi    TEXT,
  status       VARCHAR(10) NOT NULL DEFAULT 'aktif'
                CHECK (status IN ('aktif','nonaktif')),
  UNIQUE (company_id, kode)
);

-- ---- 8. contracts & 9. contract_items : kontrak (bagian 5, 10) --------------
CREATE TABLE contracts (
  id            BIGSERIAL PRIMARY KEY,
  company_id    BIGINT NOT NULL REFERENCES companies(id),
  customer_id   BIGINT NOT NULL REFERENCES customers(id),
  nomor         VARCHAR(60) NOT NULL,            -- KTR/METHA/2026/12/00001
  tanggal_mulai DATE NOT NULL,
  tanggal_akhir DATE,
  periode       VARCHAR(20) CHECK (periode IN ('bulanan','triwulan','semester','tahunan')),
  tarif         NUMERIC(18,2) NOT NULL DEFAULT 0,
  status        VARCHAR(15) NOT NULL DEFAULT 'aktif',
  catatan       TEXT,
  UNIQUE (company_id, nomor)
);

CREATE TABLE contract_items (
  id          BIGSERIAL PRIMARY KEY,
  contract_id BIGINT NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  product_id  BIGINT REFERENCES products(id),
  uraian      VARCHAR(255) NOT NULL,
  jumlah      NUMERIC(14,2) NOT NULL DEFAULT 1,
  satuan      VARCHAR(30),
  harga       NUMERIC(18,2) NOT NULL DEFAULT 0
);

-- ---- 10. quotations & 11. quotation_items : penawaran (bagian 6) ------------
CREATE TABLE quotations (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  nomor       VARCHAR(60) NOT NULL,              -- SPH/METHA/2026/12/00001
  tanggal     DATE NOT NULL,
  berlaku_sampai DATE,
  subtotal    NUMERIC(18,2) NOT NULL DEFAULT 0,
  diskon      NUMERIC(18,2) NOT NULL DEFAULT 0,
  pajak       NUMERIC(18,2) NOT NULL DEFAULT 0,
  total       NUMERIC(18,2) NOT NULL DEFAULT 0,
  status      VARCHAR(15) NOT NULL DEFAULT 'draf',
  catatan     TEXT,
  UNIQUE (company_id, nomor)
);

CREATE TABLE quotation_items (
  id           BIGSERIAL PRIMARY KEY,
  quotation_id BIGINT NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  product_id   BIGINT REFERENCES products(id),
  uraian       VARCHAR(255) NOT NULL,
  jumlah       NUMERIC(14,2) NOT NULL DEFAULT 1,
  satuan       VARCHAR(30),
  harga_satuan NUMERIC(18,2) NOT NULL DEFAULT 0,
  diskon       NUMERIC(18,2) NOT NULL DEFAULT 0,
  subtotal     NUMERIC(18,2) NOT NULL DEFAULT 0
);

-- ---- 12. invoices & 13. invoice_items : faktur (bagian 5) -------------------
CREATE TABLE invoices (
  id              BIGSERIAL PRIMARY KEY,
  company_id      BIGINT NOT NULL REFERENCES companies(id),
  customer_id     BIGINT NOT NULL REFERENCES customers(id),
  contract_id     BIGINT REFERENCES contracts(id),
  nomor           VARCHAR(60),                   -- NULL saat masih draf
  tanggal         DATE NOT NULL,
  jatuh_tempo     DATE,
  nomor_kontrak_spk VARCHAR(80),
  nomor_pesanan   VARCHAR(80),
  nomor_bast      VARCHAR(80),
  periode_mulai   DATE,
  periode_akhir   DATE,
  subtotal        NUMERIC(18,2) NOT NULL DEFAULT 0,
  diskon          NUMERIC(18,2) NOT NULL DEFAULT 0,
  pajak           NUMERIC(18,2) NOT NULL DEFAULT 0,
  biaya_tambahan  NUMERIC(18,2) NOT NULL DEFAULT 0,
  total           NUMERIC(18,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  -- Status disimpan untuk indeks/laporan, TETAPI dihitung ulang dari transaksi.
  status          VARCHAR(20) NOT NULL DEFAULT 'draf'
                    CHECK (status IN ('draf','belum_lunas','dibayar_sebagian',
                                      'lunas','lewat_jatuh_tempo','dibatalkan')),
  catatan         TEXT,
  dibuat_oleh     BIGINT REFERENCES users(id),
  diterbitkan_pada TIMESTAMPTZ,
  dibatalkan_pada  TIMESTAMPTZ,
  dibuat_pada     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Nomor faktur unik per perusahaan; parsial agar draf (nomor NULL) tak bentrok.
  UNIQUE (company_id, nomor)
);

CREATE TABLE invoice_items (
  id            BIGSERIAL PRIMARY KEY,
  invoice_id    BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  product_id    BIGINT REFERENCES products(id),
  uraian        VARCHAR(255) NOT NULL,
  jumlah        NUMERIC(14,2) NOT NULL DEFAULT 1,
  satuan        VARCHAR(30),
  harga_satuan  NUMERIC(18,2) NOT NULL DEFAULT 0,
  diskon        NUMERIC(18,2) NOT NULL DEFAULT 0,
  pajak_persen  NUMERIC(5,2)  NOT NULL DEFAULT 0,
  subtotal      NUMERIC(18,2) NOT NULL DEFAULT 0
);

-- ---- 17. opening_balances : saldo awal piutang (bagian 8) -------------------
-- Kewajiban awal sebelum aplikasi dipakai. Ikut jadi piutang, bukan faktur.
CREATE TABLE opening_balances (
  id            BIGSERIAL PRIMARY KEY,
  company_id    BIGINT NOT NULL REFERENCES companies(id),
  customer_id   BIGINT NOT NULL REFERENCES customers(id),
  tanggal       DATE NOT NULL,
  nomor_faktur_lama VARCHAR(80),
  nominal       NUMERIC(18,2) NOT NULL CHECK (nominal >= 0),
  jatuh_tempo   DATE,
  keterangan    TEXT,
  dibatalkan    BOOLEAN NOT NULL DEFAULT FALSE
);

-- ---- 14. payments : pembayaran (bagian 9) -----------------------------------
CREATE TABLE payments (
  id             BIGSERIAL PRIMARY KEY,
  company_id     BIGINT NOT NULL REFERENCES companies(id),
  customer_id    BIGINT NOT NULL REFERENCES customers(id),
  nomor          VARCHAR(60) NOT NULL,           -- BYR/METHA/2026/12/00001
  tanggal        DATE NOT NULL,
  jumlah         NUMERIC(18,2) NOT NULL CHECK (jumlah > 0),
  metode         VARCHAR(20) NOT NULL DEFAULT 'transfer'
                   CHECK (metode IN ('tunai','transfer','qris','lainnya')),
  bank_account_id BIGINT,
  nomor_referensi VARCHAR(80),
  bukti_path     TEXT,
  petugas_id     BIGINT REFERENCES users(id),
  catatan        TEXT,
  dibatalkan     BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat_pada    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (company_id, nomor)
);

-- ---- 15. payment_allocations : alokasi pembayaran (bagian 9) ----------------
-- Menghubungkan satu pembayaran ke satu kewajiban (faktur ATAU saldo awal).
-- Tepat satu dari invoice_id / opening_balance_id harus terisi.
CREATE TABLE payment_allocations (
  id                 BIGSERIAL PRIMARY KEY,
  payment_id         BIGINT NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  invoice_id         BIGINT REFERENCES invoices(id),
  opening_balance_id BIGINT REFERENCES opening_balances(id),
  jumlah             NUMERIC(18,2) NOT NULL CHECK (jumlah > 0),
  CHECK ( (invoice_id IS NOT NULL)::int + (opening_balance_id IS NOT NULL)::int = 1 )
);

-- ---- 16. receipts : kwitansi (bagian 12) ------------------------------------
CREATE TABLE receipts (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  payment_id  BIGINT NOT NULL REFERENCES payments(id),
  nomor       VARCHAR(60) NOT NULL,              -- KWT/METHA/2026/12/00001
  tanggal     DATE NOT NULL,
  UNIQUE (company_id, nomor)
);

-- ---- 18. credit_notes : koreksi tagihan -------------------------------------
CREATE TABLE credit_notes (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  invoice_id  BIGINT REFERENCES invoices(id),
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  nomor       VARCHAR(60) NOT NULL,
  tanggal     DATE NOT NULL,
  nominal     NUMERIC(18,2) NOT NULL CHECK (nominal > 0),
  alasan      TEXT,
  UNIQUE (company_id, nomor)
);

-- ---- 19. refunds : pengembalian dana ----------------------------------------
CREATE TABLE refunds (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  customer_id BIGINT NOT NULL REFERENCES customers(id),
  payment_id  BIGINT REFERENCES payments(id),
  tanggal     DATE NOT NULL,
  nominal     NUMERIC(18,2) NOT NULL CHECK (nominal > 0),
  metode      VARCHAR(20),
  catatan     TEXT
);

-- ---- 20. bank_accounts : rekening perusahaan (bagian 16) --------------------
CREATE TABLE bank_accounts (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  nama_bank   VARCHAR(100) NOT NULL,
  nomor_rekening VARCHAR(50) NOT NULL,
  atas_nama   VARCHAR(150) NOT NULL,
  aktif       BOOLEAN NOT NULL DEFAULT TRUE
);
ALTER TABLE payments
  ADD CONSTRAINT fk_payments_bank
  FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(id);

-- ---- 21. expenses : pengeluaran (bagian 15 menu) ----------------------------
CREATE TABLE expenses (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  tanggal     DATE NOT NULL,
  kategori    VARCHAR(100),
  uraian      VARCHAR(255) NOT NULL,
  nominal     NUMERIC(18,2) NOT NULL CHECK (nominal >= 0),
  metode      VARCHAR(20),
  catatan     TEXT
);

-- ---- 22. recurring_invoices : jadwal penagihan berkala (bagian 10) ----------
CREATE TABLE recurring_invoices (
  id            BIGSERIAL PRIMARY KEY,
  company_id    BIGINT NOT NULL REFERENCES companies(id),
  contract_id   BIGINT REFERENCES contracts(id),
  customer_id   BIGINT NOT NULL REFERENCES customers(id),
  periode       VARCHAR(20) NOT NULL
                  CHECK (periode IN ('bulanan','triwulan','semester','tahunan')),
  tarif         NUMERIC(18,2) NOT NULL,
  tanggal_mulai DATE NOT NULL,
  tanggal_akhir DATE,
  tanggal_terbit_berikutnya DATE,
  termin_hari   INTEGER NOT NULL DEFAULT 0,
  aktif         BOOLEAN NOT NULL DEFAULT TRUE,
  -- Mencegah dua faktur untuk kontrak & periode sama (bagian 10).
  UNIQUE (contract_id, periode, tanggal_mulai)
);

-- Penanda periode yang sudah diterbitkan agar tak ganda (bagian 10).
CREATE TABLE recurring_runs (
  id                    BIGSERIAL PRIMARY KEY,
  recurring_invoice_id  BIGINT NOT NULL REFERENCES recurring_invoices(id),
  periode_label         VARCHAR(20) NOT NULL,   -- mis. 2026-12
  invoice_id            BIGINT REFERENCES invoices(id),
  UNIQUE (recurring_invoice_id, periode_label)
);

-- ---- 23. document_sequences : nomor urut dokumen (bagian 5) -----------------
-- Counter hanya bertambah. Pengambilan nomor dalam transaksi + row lock.
CREATE TABLE document_sequences (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  kunci       VARCHAR(60) NOT NULL,              -- mis. FAKTUR:2026-12
  nilai       BIGINT NOT NULL DEFAULT 0,
  UNIQUE (company_id, kunci)
);

-- ---- 24. notifications : notifikasi (bagian 14) -----------------------------
CREATE TABLE notifications (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  customer_id BIGINT REFERENCES customers(id),
  invoice_id  BIGINT REFERENCES invoices(id),
  jenis       VARCHAR(40) NOT NULL,              -- jatuh_tempo_h7, menunggak, dst.
  kanal       VARCHAR(20) NOT NULL DEFAULT 'aplikasi'
                CHECK (kanal IN ('aplikasi','email','whatsapp')),
  pesan       TEXT,
  terjadwal_pada TIMESTAMPTZ,
  terkirim_pada  TIMESTAMPTZ,
  status      VARCHAR(15) NOT NULL DEFAULT 'menunggu'
);

-- ---- 25. attachments : lampiran dokumen -------------------------------------
CREATE TABLE attachments (
  id            BIGSERIAL PRIMARY KEY,
  company_id    BIGINT NOT NULL REFERENCES companies(id),
  entitas_tipe  VARCHAR(30) NOT NULL,            -- invoice, payment, opening_balance
  entitas_id    BIGINT NOT NULL,
  nama_file     VARCHAR(255) NOT NULL,
  path          TEXT NOT NULL,
  mime          VARCHAR(100),
  diunggah_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- 26. audit_logs : riwayat aktivitas (bagian 17) -------------------------
CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  user_id     BIGINT REFERENCES users(id),
  aksi        VARCHAR(80) NOT NULL,              -- invoice.issue, payment.cancel, dst.
  entitas_tipe VARCHAR(40),
  entitas_id  BIGINT,
  data_lama   JSONB,
  data_baru   JSONB,
  ip          VARCHAR(45),
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---- 27. settings : pengaturan sistem (bagian 16) ---------------------------
CREATE TABLE settings (
  id          BIGSERIAL PRIMARY KEY,
  company_id  BIGINT NOT NULL REFERENCES companies(id),
  kunci       VARCHAR(80) NOT NULL,
  nilai       TEXT,
  UNIQUE (company_id, kunci)
);

-- ---- Indeks untuk query piutang & laporan -----------------------------------
CREATE INDEX idx_invoices_customer   ON invoices(company_id, customer_id);
CREATE INDEX idx_invoices_status     ON invoices(company_id, status);
CREATE INDEX idx_invoices_jatuhtempo ON invoices(jatuh_tempo) WHERE status <> 'lunas';
CREATE INDEX idx_payments_customer   ON payments(company_id, customer_id);
CREATE INDEX idx_alloc_invoice       ON payment_allocations(invoice_id);
CREATE INDEX idx_alloc_opening       ON payment_allocations(opening_balance_id);
CREATE INDEX idx_audit_entitas       ON audit_logs(entitas_tipe, entitas_id);
