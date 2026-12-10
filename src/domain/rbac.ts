/**
 * Hak akses berbasis peran / RBAC (spesifikasi bagian 15).
 *
 * Empat peran bawaan: Administrator, Direktur, Keuangan, Operator.
 * Matriks di bawah menyalin tabel hak akses di spesifikasi. Spesifikasi
 * menyebut "Hak akses sebaiknya dapat dikonfigurasi" — maka matriks ini
 * hanyalah NILAI AWAL (seed); di produksi izin disimpan di tabel
 * role_permissions dan dapat diubah administrator.
 */

export type Peran = "ADMINISTRATOR" | "DIREKTUR" | "KEUANGAN" | "OPERATOR";

/** Kode izin. Dipakai sebagai kunci pada tabel permissions. */
export type Izin =
  | "dashboard.view"
  | "customer.create"
  | "invoice.draft"
  | "invoice.issue"
  | "payment.record"
  | "transaction.cancel"
  | "cost.view" // melihat harga modal
  | "report.financial.view"
  | "user.manage"
  | "backup.manage"
  | "settings.manage";

export const SEMUA_IZIN: { kode: Izin; label: string }[] = [
  { kode: "dashboard.view", label: "Melihat dasbor" },
  { kode: "customer.create", label: "Menambah pelanggan" },
  { kode: "invoice.draft", label: "Membuat draf faktur" },
  { kode: "invoice.issue", label: "Menerbitkan faktur" },
  { kode: "payment.record", label: "Mencatat pembayaran" },
  { kode: "transaction.cancel", label: "Membatalkan transaksi" },
  { kode: "cost.view", label: "Melihat harga modal" },
  { kode: "report.financial.view", label: "Melihat laporan keuangan" },
  { kode: "user.manage", label: "Mengatur pengguna" },
  { kode: "backup.manage", label: "Cadangan database" },
  { kode: "settings.manage", label: "Mengubah pengaturan" },
];

/** Matriks hak akses awal — persis mengikuti tabel spesifikasi bagian 15. */
export const MATRIKS_PERAN: Record<Peran, Izin[]> = {
  ADMINISTRATOR: [
    "dashboard.view", "customer.create", "invoice.draft", "invoice.issue",
    "payment.record", "transaction.cancel", "cost.view",
    "report.financial.view", "user.manage", "backup.manage", "settings.manage",
  ],
  DIREKTUR: [
    "dashboard.view", "customer.create", "invoice.draft", "invoice.issue",
    "payment.record", "transaction.cancel", "cost.view", "report.financial.view",
  ],
  KEUANGAN: [
    "dashboard.view", "customer.create", "invoice.draft", "invoice.issue",
    "payment.record", "cost.view", "report.financial.view",
  ],
  OPERATOR: ["dashboard.view", "customer.create", "invoice.draft"],
};

export function boleh(izinPeran: Izin[], izin: Izin): boolean {
  return izinPeran.includes(izin);
}
