/**
 * Tipe uang untuk aplikasi penagihan CV. METHA.
 *
 * ATURAN PENTING (dari spesifikasi bagian 18):
 * "Nilai uang sebaiknya menggunakan tipe data DECIMAL atau NUMERIC, bukan FLOAT."
 *
 * Di JavaScript, `number` adalah IEEE-754 float yang TIDAK aman untuk uang
 * (contoh: 0.1 + 0.2 = 0.30000000000000004). Maka seluruh nilai uang di
 * domain ini direpresentasikan sebagai `bigint` dalam satuan RUPIAH PENUH
 * (tanpa sen), sehingga penjumlahan/pengurangan selalu eksak.
 *
 * Di lapisan database, kolom uang WAJIB bertipe NUMERIC/DECIMAL(18,2).
 */

export type Rupiah = bigint;

/** Membuat nilai Rupiah dari angka bulat. Menolak nilai non-integer. */
export function rupiah(value: number | bigint): Rupiah {
  if (typeof value === "bigint") return value;
  if (!Number.isInteger(value)) {
    throw new Error(`Nilai rupiah harus bilangan bulat, diterima: ${value}`);
  }
  return BigInt(value);
}

export const NOL: Rupiah = 0n;

export function tambah(...nilai: Rupiah[]): Rupiah {
  return nilai.reduce((a, b) => a + b, NOL);
}

export function kurang(a: Rupiah, b: Rupiah): Rupiah {
  return a - b;
}

/** Nilai terbesar dari a dan b (berguna untuk mencegah sisa tagihan negatif). */
export function maks(a: Rupiah, b: Rupiah): Rupiah {
  return a > b ? a : b;
}

export function min(a: Rupiah, b: Rupiah): Rupiah {
  return a < b ? a : b;
}

/**
 * Menghitung persentase dari sebuah nilai, dibulatkan ke rupiah terdekat
 * (round half up). Dipakai untuk diskon/pajak berbentuk persentase.
 */
export function persen(nilai: Rupiah, persentase: number): Rupiah {
  if (persentase < 0) throw new Error("Persentase tidak boleh negatif");
  // Hitung dalam basis 10000 agar presisi 2 desimal persen tetap terjaga.
  const basis = BigInt(Math.round(persentase * 100)); // mis. 11.5% -> 1150
  const hasil = (nilai * basis + 5000n) / 10000n; // +5000 utk round half up
  return hasil;
}

/** Memformat Rupiah ke string Indonesia, contoh: 1500000n -> "Rp1.500.000". */
export function formatRupiah(nilai: Rupiah): string {
  const negatif = nilai < 0n;
  const absolut = negatif ? -nilai : nilai;
  const digit = absolut.toString();
  let hasil = "";
  for (let i = 0; i < digit.length; i++) {
    if (i > 0 && (digit.length - i) % 3 === 0) hasil += ".";
    hasil += digit[i];
  }
  return `${negatif ? "-" : ""}Rp${hasil}`;
}
