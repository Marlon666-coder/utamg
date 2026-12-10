/**
 * Penomoran dokumen otomatis (spesifikasi bagian 5).
 *
 * Format contoh: INV/METHA/2026/12/00001
 *   PREFIX / KODE_PERUSAHAAN / TAHUN / BULAN / URUT(5 digit)
 *
 * Aturan wajib dari spesifikasi:
 *  - "Nomor dokumen tidak boleh ganda."
 *  - "Nomor faktur yang sudah diterbitkan tidak boleh digunakan kembali
 *     meskipun faktur dibatalkan."
 *
 * Konsekuensi desain: nomor urut diambil dari sebuah counter yang hanya
 * BERTAMBAH (monotonic). Membatalkan dokumen TIDAK mengembalikan nomornya.
 * Di database, ini diwujudkan lewat tabel `document_sequences` dan
 * pengambilan nomor dilakukan dalam satu transaksi dengan penguncian baris.
 */

export type JenisDokumen =
  | "FAKTUR"
  | "KWITANSI"
  | "PENAWARAN"
  | "SURAT_PENAGIHAN"
  | "PEMBAYARAN"
  | "KONTRAK";

export const PREFIX: Record<JenisDokumen, string> = {
  FAKTUR: "INV",
  KWITANSI: "KWT",
  PENAWARAN: "SPH",
  SURAT_PENAGIHAN: "SP",
  PEMBAYARAN: "BYR",
  KONTRAK: "KTR",
};

/** Periode pengulangan nomor urut. Administrator dapat mengubahnya (bagian 5). */
export type PeriodeReset = "BULANAN" | "TAHUNAN" | "TIDAK_PERNAH";

export interface KonteksNomor {
  jenis: JenisDokumen;
  kodePerusahaan: string; // mis. "METHA"
  tahun: number;
  bulan: number; // 1-12
  urut: number; // nomor urut berjalan
}

/** Membentuk string nomor dokumen dari komponen-komponennya. */
export function formatNomor(ctx: KonteksNomor): string {
  const bulan = String(ctx.bulan).padStart(2, "0");
  const urut = String(ctx.urut).padStart(5, "0");
  return `${PREFIX[ctx.jenis]}/${ctx.kodePerusahaan}/${ctx.tahun}/${bulan}/${urut}`;
}

/**
 * Kunci periode untuk tabel document_sequences. Nomor urut direset
 * sesuai periode yang dikonfigurasi administrator.
 */
export function kunciPeriode(
  jenis: JenisDokumen,
  periode: PeriodeReset,
  tahun: number,
  bulan: number
): string {
  switch (periode) {
    case "BULANAN":
      return `${jenis}:${tahun}-${String(bulan).padStart(2, "0")}`;
    case "TAHUNAN":
      return `${jenis}:${tahun}`;
    case "TIDAK_PERNAH":
      return `${jenis}:global`;
  }
}

/**
 * Counter nomor urut in-memory untuk pengujian & simulasi.
 * Di produksi, logika ini digantikan oleh query ke tabel document_sequences
 * dengan transaksi DB + row lock (lihat repository PostgreSQL).
 *
 * Yang penting: counter HANYA bertambah. Tidak ada operasi untuk
 * mengembalikan/menggunakan ulang nomor.
 */
export class PenomorInMemory {
  private counter = new Map<string, number>();

  constructor(
    private kodePerusahaan: string,
    private periode: PeriodeReset = "BULANAN"
  ) {}

  /** Mengambil nomor berikutnya. Operasi ini tidak dapat dibatalkan. */
  berikutnya(jenis: JenisDokumen, tanggal: Date): string {
    const tahun = tanggal.getFullYear();
    const bulan = tanggal.getMonth() + 1;
    const kunci = kunciPeriode(jenis, this.periode, tahun, bulan);
    const urut = (this.counter.get(kunci) ?? 0) + 1;
    this.counter.set(kunci, urut);
    return formatNomor({
      jenis,
      kodePerusahaan: this.kodePerusahaan,
      tahun,
      bulan,
      urut,
    });
  }
}
