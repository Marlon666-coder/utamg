import { describe, it, expect } from "vitest";
import { PenomorInMemory, formatNomor } from "../document-number";

describe("penomoran dokumen - spesifikasi bagian 5", () => {
  it("format sesuai contoh dokumen", () => {
    const n = formatNomor({
      jenis: "FAKTUR",
      kodePerusahaan: "METHA",
      tahun: 2026,
      bulan: 12,
      urut: 1,
    });
    expect(n).toBe("INV/METHA/2026/12/00001");
  });

  it("prefix berbeda per jenis dokumen", () => {
    const p = new PenomorInMemory("METHA", "BULANAN");
    const t = new Date("2026-12-01");
    expect(p.berikutnya("KWITANSI", t)).toBe("KWT/METHA/2026/12/00001");
    expect(p.berikutnya("PENAWARAN", t)).toBe("SPH/METHA/2026/12/00001");
    expect(p.berikutnya("SURAT_PENAGIHAN", t)).toBe("SP/METHA/2026/12/00001");
    expect(p.berikutnya("PEMBAYARAN", t)).toBe("BYR/METHA/2026/12/00001");
    expect(p.berikutnya("KONTRAK", t)).toBe("KTR/METHA/2026/12/00001");
  });

  it("nomor urut bertambah dan tidak pernah dipakai ulang", () => {
    const p = new PenomorInMemory("METHA", "BULANAN");
    const t = new Date("2026-12-01");
    const a = p.berikutnya("FAKTUR", t);
    const b = p.berikutnya("FAKTUR", t);
    const c = p.berikutnya("FAKTUR", t);
    expect(a).toBe("INV/METHA/2026/12/00001");
    expect(b).toBe("INV/METHA/2026/12/00002");
    expect(c).toBe("INV/METHA/2026/12/00003");
    // Tidak ada API untuk mengembalikan nomor — pembatalan tak memengaruhi urutan.
  });

  it("reset bulanan: nomor urut kembali ke 1 di bulan berbeda", () => {
    const p = new PenomorInMemory("METHA", "BULANAN");
    expect(p.berikutnya("FAKTUR", new Date("2026-12-20"))).toBe("INV/METHA/2026/12/00001");
    expect(p.berikutnya("FAKTUR", new Date("2027-01-05"))).toBe("INV/METHA/2027/01/00001");
  });

  it("reset tahunan: nomor urut berlanjut lintas bulan dalam tahun yang sama", () => {
    const p = new PenomorInMemory("METHA", "TAHUNAN");
    expect(p.berikutnya("FAKTUR", new Date("2026-11-01"))).toBe("INV/METHA/2026/11/00001");
    expect(p.berikutnya("FAKTUR", new Date("2026-12-01"))).toBe("INV/METHA/2026/12/00002");
  });
});
