import { describe, it, expect } from "vitest";
import { MemoryDatabase } from "../../data/memory";
import { NumberingService } from "../numbering-service";
import { InvoiceService } from "../invoice-service";

function buatLayanan() {
  const db = new MemoryDatabase();
  const numbering = new NumberingService({
    kodePerusahaan: "METHA",
    periode: "BULANAN",
  });
  return new InvoiceService(db, numbering);
}

const inputFaktur = {
  baris: [{ uraian: "Layanan Starlink", jumlah: 1, satuan: "bulan", hargaSatuan: 950_000n }],
};

describe("InvoiceService - siklus hidup faktur (bagian 5)", () => {
  it("draf belum punya nomor", () => {
    const svc = buatLayanan();
    const draf = svc.buatDraf({
      companyId: 1, customerId: 1,
      tanggal: new Date("2026-12-10"), jatuhTempo: new Date("2026-12-31"),
      input: inputFaktur,
    });
    expect(draf.nomor).toBeNull();
    expect(draf.siklus).toBe("DRAF");
    expect(draf.perhitungan.total).toBe(950_000n);
  });

  it("menerbitkan faktur memberi nomor berformat benar", async () => {
    const svc = buatLayanan();
    const draf = svc.buatDraf({
      companyId: 1, customerId: 1,
      tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur,
    });
    const terbit = await svc.terbitkan(draf);
    expect(terbit.nomor).toBe("INV/METHA/2026/12/00001");
    expect(terbit.siklus).toBe("DITERBITKAN");
  });

  it("nomor faktur tidak dipakai ulang meski faktur dibatalkan (bagian 5)", async () => {
    const svc = buatLayanan();
    const d1 = svc.buatDraf({ companyId: 1, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur });
    const f1 = await svc.terbitkan(d1);
    expect(f1.nomor).toBe("INV/METHA/2026/12/00001");

    // Batalkan f1 lalu terbitkan faktur baru -> harus 00002, BUKAN 00001.
    svc.batalkan(f1);
    const d2 = svc.buatDraf({ companyId: 1, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur });
    const f2 = await svc.terbitkan(d2);
    expect(f2.nomor).toBe("INV/METHA/2026/12/00002");
  });

  it("menolak menerbitkan non-draf dan membatalkan non-terbit", async () => {
    const svc = buatLayanan();
    const draf = svc.buatDraf({ companyId: 1, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur });
    expect(() => svc.batalkan(draf)).toThrow(); // draf belum terbit
    const terbit = await svc.terbitkan(draf);
    await expect(svc.terbitkan(terbit)).rejects.toThrow(); // sudah terbit
  });

  it("penerbitan bersamaan tidak menghasilkan nomor ganda (anti race condition)", async () => {
    const svc = buatLayanan();
    const drafs = Array.from({ length: 50 }, () =>
      svc.buatDraf({ companyId: 1, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur })
    );
    const hasil = await Promise.all(drafs.map((d) => svc.terbitkan(d)));
    const nomor = hasil.map((f) => f.nomor);
    const unik = new Set(nomor);
    expect(unik.size).toBe(50); // semua unik, tidak ada yang ganda
  });

  it("nomor terpisah per perusahaan", async () => {
    const svc = buatLayanan();
    const a = await svc.terbitkan(svc.buatDraf({ companyId: 1, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur }));
    const b = await svc.terbitkan(svc.buatDraf({ companyId: 2, customerId: 1, tanggal: new Date("2026-12-10"), jatuhTempo: null, input: inputFaktur }));
    expect(a.nomor).toBe("INV/METHA/2026/12/00001");
    expect(b.nomor).toBe("INV/METHA/2026/12/00001"); // perusahaan beda, counter terpisah
  });
});
