import { NOL, Rupiah, persen, rupiah, tambah } from "./money";

/**
 * Perhitungan total faktur (spesifikasi bagian 5).
 * Semua perhitungan dilakukan di sisi server (bagian 17: "Validasi
 * perhitungan di server — Wajib"). Modul ini adalah sumber kebenaran tunggal.
 */

export interface BarisFaktur {
  uraian: string;
  jumlah: number; // kuantitas
  satuan: string; // unit, paket, bulan, dll.
  hargaSatuan: Rupiah;
  /** Potongan harga per baris. */
  diskon?: Diskon;
}

export type Diskon =
  | { tipe: "PERSEN"; nilai: number } // mis. 10 => 10%
  | { tipe: "NOMINAL"; nilai: Rupiah };

export interface InputFaktur {
  baris: BarisFaktur[];
  /** Diskon atas subtotal (setelah diskon per-baris). */
  diskonGlobal?: Diskon;
  /** Persentase pajak atas dasar pengenaan pajak. Mis. 11 => PPN 11%. */
  pajakPersen?: number;
  /** Biaya tambahan nominal (mis. ongkos kirim). */
  biayaTambahan?: Rupiah;
}

export interface HasilFaktur {
  subtotal: Rupiah; // total seluruh baris setelah diskon per-baris
  diskon: Rupiah; // nilai diskon global
  dasarPajak: Rupiah; // subtotal - diskon global
  pajak: Rupiah;
  biayaTambahan: Rupiah;
  total: Rupiah;
}

function nilaiDiskon(dasar: Rupiah, diskon: Diskon | undefined): Rupiah {
  if (!diskon) return NOL;
  if (diskon.tipe === "PERSEN") return persen(dasar, diskon.nilai);
  return diskon.nilai;
}

/** Subtotal satu baris setelah diskon per-baris, tidak pernah negatif. */
export function subtotalBaris(baris: BarisFaktur): Rupiah {
  if (!Number.isInteger(baris.jumlah) && baris.jumlah < 0) {
    throw new Error("Kuantitas tidak valid");
  }
  const kotor = baris.hargaSatuan * rupiah(baris.jumlah);
  const diskon = nilaiDiskon(kotor, baris.diskon);
  const bersih = kotor - diskon;
  return bersih < NOL ? NOL : bersih;
}

export function hitungFaktur(input: InputFaktur): HasilFaktur {
  const subtotal = tambah(...input.baris.map(subtotalBaris));
  const diskon = nilaiDiskon(subtotal, input.diskonGlobal);
  const dasarPajak = subtotal - diskon < NOL ? NOL : subtotal - diskon;
  const pajak = input.pajakPersen ? persen(dasarPajak, input.pajakPersen) : NOL;
  const biayaTambahan = input.biayaTambahan ?? NOL;
  const total = dasarPajak + pajak + biayaTambahan;

  return { subtotal, diskon, dasarPajak, pajak, biayaTambahan, total };
}
