import { Alokasi, Kewajiban, Pembayaran } from "./billing-types";
import { NOL, Rupiah, min, tambah } from "./money";
import { sisaTagihan } from "./receivables";

/**
 * Alokasi pembayaran ke kewajiban (spesifikasi bagian 9).
 * Mendukung: pembayaran penuh, sebagian, dan satu pembayaran untuk
 * beberapa faktur sekaligus.
 */

export class KesalahanAlokasi extends Error {}

/**
 * Memvalidasi sebuah pembayaran beserta alokasinya terhadap kondisi kewajiban
 * saat ini. Melempar KesalahanAlokasi bila tidak valid.
 *
 * Aturan:
 *  1. Setiap alokasi harus menunjuk kewajiban yang ada dan tidak dibatalkan.
 *  2. Jumlah tiap alokasi > 0.
 *  3. Alokasi ke sebuah kewajiban tidak boleh melebihi sisa tagihannya
 *     (mencegah over-payment yang tak tertelusur).
 *  4. Total alokasi tidak boleh melebihi jumlah uang yang diterima.
 *     (Selisih = uang muka / saldo kredit, ditangani terpisah.)
 */
export function validasiAlokasi(
  pembayaran: Pembayaran,
  kewajiban: Kewajiban[],
  pembayaranLain: Pembayaran[]
): void {
  const peta = new Map(kewajiban.map((k) => [k.id, k]));
  let totalAlokasi = NOL;

  for (const a of pembayaran.alokasi) {
    const k = peta.get(a.kewajibanId);
    if (!k) {
      throw new KesalahanAlokasi(
        `Kewajiban ${a.kewajibanId} tidak ditemukan`
      );
    }
    if (k.dibatalkan) {
      throw new KesalahanAlokasi(
        `Tidak bisa mengalokasikan ke kewajiban dibatalkan: ${k.nomor}`
      );
    }
    if (a.jumlah <= NOL) {
      throw new KesalahanAlokasi(
        `Jumlah alokasi harus lebih dari nol untuk ${k.nomor}`
      );
    }
    const sisa = sisaTagihan(k, pembayaranLain);
    if (a.jumlah > sisa) {
      throw new KesalahanAlokasi(
        `Alokasi ${a.jumlah} melebihi sisa tagihan ${sisa} untuk ${k.nomor}`
      );
    }
    totalAlokasi += a.jumlah;
  }

  if (totalAlokasi > pembayaran.jumlah) {
    throw new KesalahanAlokasi(
      `Total alokasi (${totalAlokasi}) melebihi jumlah pembayaran (${pembayaran.jumlah})`
    );
  }
}

/**
 * Mengalokasikan sejumlah uang ke daftar kewajiban secara otomatis dengan
 * strategi "tertua lebih dulu" (oldest-first): melunasi kewajiban dengan
 * jatuh tempo paling awal terlebih dahulu. Berguna untuk pembayaran cicilan
 * yang tidak menyebut faktur spesifik.
 *
 * Mengembalikan daftar alokasi dan sisa uang yang tidak teralokasi
 * (menjadi uang muka / saldo kredit pelanggan).
 */
export function alokasiOtomatis(
  jumlah: Rupiah,
  kewajiban: Kewajiban[],
  pembayaranLain: Pembayaran[]
): { alokasi: Alokasi[]; sisaKredit: Rupiah } {
  const aktif = kewajiban
    .filter((k) => !k.dibatalkan)
    .map((k) => ({ k, sisa: sisaTagihan(k, pembayaranLain) }))
    .filter((x) => x.sisa > NOL)
    .sort((a, b) => urutkanJatuhTempo(a.k, b.k));

  const alokasi: Alokasi[] = [];
  let tersisa = jumlah;

  for (const { k, sisa } of aktif) {
    if (tersisa <= NOL) break;
    const bayar = min(tersisa, sisa);
    alokasi.push({ kewajibanId: k.id, jumlah: bayar });
    tersisa -= bayar;
  }

  return { alokasi, sisaKredit: tersisa };
}

function urutkanJatuhTempo(a: Kewajiban, b: Kewajiban): number {
  const ta = a.jatuhTempo?.getTime() ?? a.tanggal.getTime();
  const tb = b.jatuhTempo?.getTime() ?? b.tanggal.getTime();
  return ta - tb;
}

/** Total seluruh uang diterima dari pembayaran yang tidak dibatalkan. */
export function totalPenerimaan(pembayaran: Pembayaran[]): Rupiah {
  return tambah(
    ...pembayaran.filter((p) => !p.dibatalkan).map((p) => p.jumlah)
  );
}
