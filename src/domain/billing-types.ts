import { Rupiah } from "./money";

/**
 * Status faktur (spesifikasi bagian 5). Warna hanya untuk tampilan UI.
 */
export type StatusFaktur =
  | "DRAF" // abu-abu
  | "BELUM_LUNAS" // kuning
  | "DIBAYAR_SEBAGIAN" // biru
  | "LUNAS" // hijau
  | "LEWAT_JATUH_TEMPO" // merah
  | "DIBATALKAN"; // abu-abu gelap

export const WARNA_STATUS: Record<StatusFaktur, string> = {
  DRAF: "abu-abu",
  BELUM_LUNAS: "kuning",
  DIBAYAR_SEBAGIAN: "biru",
  LUNAS: "hijau",
  LEWAT_JATUH_TEMPO: "merah",
  DIBATALKAN: "abu-abu gelap",
};

/**
 * Sebuah kewajiban (piutang) pelanggan. Bisa berasal dari faktur yang
 * diterbitkan ATAU dari saldo awal piutang (spesifikasi bagian 8).
 *
 * Catatan desain penting (spesifikasi bagian 7):
 * "saldo utang sebelumnya hanya ditampilkan sebagai informasi ringkasan,
 *  tidak dicatat ulang sebagai transaksi utang baru agar tidak terjadi
 *  penghitungan ganda."
 * Maka saldo awal piutang adalah kewajiban tersendiri, BUKAN disalin ke faktur.
 */
export interface Kewajiban {
  id: string;
  jenis: "FAKTUR" | "SALDO_AWAL";
  nomor: string; // nomor faktur, atau rujukan saldo awal
  tanggal: Date;
  jatuhTempo: Date | null;
  /** Nilai total kewajiban. Untuk faktur = total faktur. */
  nilai: Rupiah;
  dibatalkan: boolean;
}

/**
 * Alokasi satu pembayaran ke satu kewajiban (tabel payment_allocations).
 * Satu pembayaran dapat dialokasikan ke beberapa kewajiban sekaligus
 * (spesifikasi bagian 9: "satu pembayaran untuk beberapa faktur").
 */
export interface Alokasi {
  kewajibanId: string;
  jumlah: Rupiah;
}

export interface Pembayaran {
  id: string;
  nomor: string;
  tanggal: Date;
  /** Total uang yang diterima pada transaksi pembayaran ini. */
  jumlah: Rupiah;
  alokasi: Alokasi[];
  dibatalkan: boolean;
}
