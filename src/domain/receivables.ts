import {
  Kewajiban,
  Pembayaran,
  StatusFaktur,
} from "./billing-types";
import { NOL, Rupiah, maks, tambah } from "./money";

/**
 * Mesin perhitungan piutang (spesifikasi bagian 7, 8, 9, 11).
 *
 * Prinsip utama (pesan penting di akhir spesifikasi):
 * "Jangan menyimpan saldo utang pelanggan sebagai angka yang bebas diedit.
 *  Saldo harus dihitung dari transaksi yang sah sehingga setiap rupiah
 *  dapat ditelusuri asalnya."
 *
 * Maka SELURUH angka di modul ini dihitung dari daftar kewajiban +
 * daftar alokasi pembayaran. Tidak ada field "saldo" yang disimpan.
 */

/** Rincian satu baris piutang untuk satu kewajiban. */
export interface BarisPiutang {
  kewajibanId: string;
  nomor: string;
  nilai: Rupiah;
  dibayar: Rupiah;
  sisa: Rupiah;
}

/** Total pembayaran yang dialokasikan ke sebuah kewajiban (abaikan pembayaran batal). */
export function totalDibayar(
  kewajibanId: string,
  pembayaran: Pembayaran[]
): Rupiah {
  let total = NOL;
  for (const p of pembayaran) {
    if (p.dibatalkan) continue;
    for (const a of p.alokasi) {
      if (a.kewajibanId === kewajibanId) total += a.jumlah;
    }
  }
  return total;
}

/** Sisa tagihan sebuah kewajiban. Tidak pernah negatif (dibatasi di maks 0). */
export function sisaTagihan(
  kewajiban: Kewajiban,
  pembayaran: Pembayaran[]
): Rupiah {
  if (kewajiban.dibatalkan) return NOL;
  return maks(NOL, kewajiban.nilai - totalDibayar(kewajiban.id, pembayaran));
}

/**
 * Rekening koran / rincian piutang pelanggan (simulasi tabel di bagian 7).
 * Hanya memperhitungkan kewajiban yang tidak dibatalkan.
 */
export function rincianPiutang(
  kewajiban: Kewajiban[],
  pembayaran: Pembayaran[]
): BarisPiutang[] {
  return kewajiban
    .filter((k) => !k.dibatalkan)
    .map((k) => {
      const dibayar = totalDibayar(k.id, pembayaran);
      return {
        kewajibanId: k.id,
        nomor: k.nomor,
        nilai: k.nilai,
        dibayar,
        sisa: maks(NOL, k.nilai - dibayar),
      };
    });
}

export interface RingkasanPiutang {
  totalNilai: Rupiah;
  totalDibayar: Rupiah;
  totalSisaUtang: Rupiah;
}

/** Total seluruh piutang pelanggan (baris TOTAL pada tabel bagian 7). */
export function ringkasanPiutang(
  kewajiban: Kewajiban[],
  pembayaran: Pembayaran[]
): RingkasanPiutang {
  const baris = rincianPiutang(kewajiban, pembayaran);
  return {
    totalNilai: tambah(...baris.map((b) => b.nilai)),
    totalDibayar: tambah(...baris.map((b) => b.dibayar)),
    totalSisaUtang: tambah(...baris.map((b) => b.sisa)),
  };
}

/**
 * Status sebuah faktur, dihitung otomatis (spesifikasi bagian 5:
 * "Status pembayaran dan keterlambatan dihitung otomatis oleh sistem").
 *
 * @param faktur kewajiban berjenis FAKTUR
 * @param pembayaran seluruh pembayaran pelanggan
 * @param adalahDraf apakah faktur masih berstatus draf (belum diterbitkan)
 * @param sekarang tanggal acuan untuk menentukan lewat jatuh tempo
 */
export function statusFaktur(
  faktur: Kewajiban,
  pembayaran: Pembayaran[],
  adalahDraf: boolean,
  sekarang: Date
): StatusFaktur {
  if (faktur.dibatalkan) return "DIBATALKAN";
  if (adalahDraf) return "DRAF";

  const dibayar = totalDibayar(faktur.id, pembayaran);
  const sisa = maks(NOL, faktur.nilai - dibayar);

  if (sisa === NOL && faktur.nilai > NOL) return "LUNAS";
  if (sisa === NOL) return "LUNAS"; // nilai 0 dianggap lunas

  // Masih ada sisa tagihan.
  const lewatTempo =
    faktur.jatuhTempo !== null && sekarang.getTime() > faktur.jatuhTempo.getTime();
  if (lewatTempo) return "LEWAT_JATUH_TEMPO";

  return dibayar > NOL ? "DIBAYAR_SEBAGIAN" : "BELUM_LUNAS";
}

/**
 * Ringkasan utang untuk ditampilkan pada faktur terbaru (spesifikasi bagian 7,
 * tabel "Ringkasan utang pada faktur terbaru").
 *
 * PENTING: saldo utang sebelumnya adalah total sisa seluruh kewajiban LAIN
 * (tidak termasuk faktur baru ini). Ini murni informasi ringkasan dan tidak
 * dicatat ulang sebagai transaksi, sehingga tidak terjadi penghitungan ganda.
 */
export interface RingkasanFakturTerbaru {
  saldoUtangSebelumnya: Rupiah;
  nilaiFakturBaru: Rupiah;
  totalKewajiban: Rupiah;
  pembayaranFakturBaru: Rupiah;
  sisaTagihanFakturBaru: Rupiah;
  totalSisaUtangPelanggan: Rupiah;
}

export function ringkasanFakturTerbaru(
  fakturBaru: Kewajiban,
  semuaKewajiban: Kewajiban[],
  pembayaran: Pembayaran[]
): RingkasanFakturTerbaru {
  const kewajibanLain = semuaKewajiban.filter(
    (k) => k.id !== fakturBaru.id && !k.dibatalkan
  );
  const saldoSebelumnya = tambah(
    ...kewajibanLain.map((k) => sisaTagihan(k, pembayaran))
  );
  const pembayaranBaru = totalDibayar(fakturBaru.id, pembayaran);
  const sisaBaru = maks(NOL, fakturBaru.nilai - pembayaranBaru);

  return {
    saldoUtangSebelumnya: saldoSebelumnya,
    nilaiFakturBaru: fakturBaru.nilai,
    totalKewajiban: saldoSebelumnya + fakturBaru.nilai,
    pembayaranFakturBaru: pembayaranBaru,
    sisaTagihanFakturBaru: sisaBaru,
    totalSisaUtangPelanggan: saldoSebelumnya + sisaBaru,
  };
}

/** Kategori umur piutang (spesifikasi bagian 11). */
export type KategoriUmur =
  | "BELUM_JATUH_TEMPO"
  | "1_30"
  | "31_60"
  | "61_90"
  | "LEBIH_90";

export const INDIKATOR_UMUR: Record<KategoriUmur, string> = {
  BELUM_JATUH_TEMPO: "Normal",
  "1_30": "Peringatan",
  "31_60": "Menunggak",
  "61_90": "Menunggak berat",
  LEBIH_90: "Prioritas penagihan",
};

/**
 * Umur piutang dihitung dari tanggal jatuh tempo faktur yang belum lunas
 * (spesifikasi bagian 11).
 */
export function kategoriUmur(jatuhTempo: Date | null, sekarang: Date): KategoriUmur {
  if (jatuhTempo === null) return "BELUM_JATUH_TEMPO";
  const selisihHari = Math.floor(
    (sekarang.getTime() - jatuhTempo.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (selisihHari <= 0) return "BELUM_JATUH_TEMPO";
  if (selisihHari <= 30) return "1_30";
  if (selisihHari <= 60) return "31_60";
  if (selisihHari <= 90) return "61_90";
  return "LEBIH_90";
}
