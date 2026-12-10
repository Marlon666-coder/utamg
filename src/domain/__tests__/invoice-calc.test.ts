import { describe, it, expect } from "vitest";
import { hitungFaktur, subtotalBaris } from "../invoice-calc";

describe("perhitungan faktur - spesifikasi bagian 5", () => {
  it("subtotal baris dengan diskon persen", () => {
    const s = subtotalBaris({
      uraian: "Layanan Starlink",
      jumlah: 2,
      satuan: "bulan",
      hargaSatuan: 950_000n,
      diskon: { tipe: "PERSEN", nilai: 10 },
    });
    // 2 * 950.000 = 1.900.000, diskon 10% = 190.000 -> 1.710.000
    expect(s).toBe(1_710_000n);
  });

  it("total faktur lengkap: subtotal, diskon global, PPN 11%, biaya tambahan", () => {
    const r = hitungFaktur({
      baris: [
        { uraian: "Kamera CCTV", jumlah: 4, satuan: "unit", hargaSatuan: 1_500_000n },
        { uraian: "Instalasi", jumlah: 1, satuan: "paket", hargaSatuan: 2_000_000n },
      ],
      diskonGlobal: { tipe: "NOMINAL", nilai: 1_000_000n },
      pajakPersen: 11,
      biayaTambahan: 500_000n,
    });
    // subtotal = 6.000.000 + 2.000.000 = 8.000.000
    expect(r.subtotal).toBe(8_000_000n);
    expect(r.diskon).toBe(1_000_000n);
    expect(r.dasarPajak).toBe(7_000_000n);
    expect(r.pajak).toBe(770_000n); // 11% dari 7.000.000
    expect(r.biayaTambahan).toBe(500_000n);
    expect(r.total).toBe(8_270_000n); // 7.000.000 + 770.000 + 500.000
  });

  it("tanpa pajak dan tanpa diskon", () => {
    const r = hitungFaktur({
      baris: [{ uraian: "Sewa fotokopi", jumlah: 1, satuan: "triwulan", hargaSatuan: 45_000_000n }],
    });
    expect(r.total).toBe(45_000_000n);
    expect(r.pajak).toBe(0n);
  });
});
