import { describe, it, expect } from "vitest";
import { Kewajiban, Pembayaran } from "../billing-types";
import {
  rincianPiutang,
  ringkasanPiutang,
  ringkasanFakturTerbaru,
  statusFaktur,
  kategoriUmur,
} from "../receivables";

/** Membuat faktur uji ringkas. */
function faktur(
  id: string,
  nomor: string,
  nilai: bigint,
  opsi: Partial<Kewajiban> = {}
): Kewajiban {
  return {
    id,
    jenis: "FAKTUR",
    nomor,
    tanggal: new Date("2026-12-01"),
    jatuhTempo: new Date("2026-12-31"),
    nilai,
    dibatalkan: false,
    ...opsi,
  };
}

function bayar(
  id: string,
  jumlah: bigint,
  alokasi: { kewajibanId: string; jumlah: bigint }[],
  tanggal = new Date("2026-12-03")
): Pembayaran {
  return { id, nomor: id, tanggal, jumlah, alokasi, dibatalkan: false };
}

describe("rincian piutang - tabel contoh spesifikasi bagian 7", () => {
  // INV/00001 10jt dibayar 5jt; INV/00002 20jt dibayar 10jt; INV/00003 15jt dibayar 0.
  const k = [
    faktur("1", "INV/00001", 10_000_000n),
    faktur("2", "INV/00002", 20_000_000n),
    faktur("3", "INV/00003", 15_000_000n),
  ];
  const p = [
    bayar("BYR1", 15_000_000n, [
      { kewajibanId: "1", jumlah: 5_000_000n },
      { kewajibanId: "2", jumlah: 10_000_000n },
    ]),
  ];

  it("sisa utang per faktur sesuai tabel", () => {
    const r = rincianPiutang(k, p);
    expect(r.find((x) => x.nomor === "INV/00001")!.sisa).toBe(5_000_000n);
    expect(r.find((x) => x.nomor === "INV/00002")!.sisa).toBe(10_000_000n);
    expect(r.find((x) => x.nomor === "INV/00003")!.sisa).toBe(15_000_000n);
  });

  it("baris TOTAL sesuai tabel: 45jt / 15jt / 30jt", () => {
    const s = ringkasanPiutang(k, p);
    expect(s.totalNilai).toBe(45_000_000n);
    expect(s.totalDibayar).toBe(15_000_000n);
    expect(s.totalSisaUtang).toBe(30_000_000n);
  });
});

describe("ringkasan utang pada faktur terbaru - spesifikasi bagian 7", () => {
  // Saldo sebelumnya 30jt (dari tiga faktur di atas), faktur baru 5jt,
  // pembayaran faktur baru 2jt. Harapan: total kewajiban 35jt, sisa baru 3jt,
  // TOTAL SISA UTANG PELANGGAN 33jt.
  it("mereplikasi angka ringkasan dokumen", () => {
    const lama = [
      faktur("1", "INV/00001", 10_000_000n),
      faktur("2", "INV/00002", 20_000_000n),
      faktur("3", "INV/00003", 15_000_000n),
    ];
    const baru = faktur("4", "INV/00004", 5_000_000n);
    const semua = [...lama, baru];
    const p = [
      bayar("BYR1", 15_000_000n, [
        { kewajibanId: "1", jumlah: 5_000_000n },
        { kewajibanId: "2", jumlah: 10_000_000n },
      ]),
      bayar("BYR2", 2_000_000n, [{ kewajibanId: "4", jumlah: 2_000_000n }]),
    ];

    const r = ringkasanFakturTerbaru(baru, semua, p);
    expect(r.saldoUtangSebelumnya).toBe(30_000_000n);
    expect(r.nilaiFakturBaru).toBe(5_000_000n);
    expect(r.totalKewajiban).toBe(35_000_000n);
    expect(r.pembayaranFakturBaru).toBe(2_000_000n);
    expect(r.sisaTagihanFakturBaru).toBe(3_000_000n);
    expect(r.totalSisaUtangPelanggan).toBe(33_000_000n);
  });
});

describe("status faktur dihitung otomatis - spesifikasi bagian 5", () => {
  const now = new Date("2026-12-10");

  it("DRAF saat belum diterbitkan", () => {
    const f = faktur("1", "INV/1", 1_000_000n);
    expect(statusFaktur(f, [], true, now)).toBe("DRAF");
  });

  it("BELUM_LUNAS tanpa pembayaran dan belum jatuh tempo", () => {
    const f = faktur("1", "INV/1", 1_000_000n, { jatuhTempo: new Date("2026-12-31") });
    expect(statusFaktur(f, [], false, now)).toBe("BELUM_LUNAS");
  });

  it("DIBAYAR_SEBAGIAN", () => {
    const f = faktur("1", "INV/1", 1_000_000n, { jatuhTempo: new Date("2026-12-31") });
    const p = [bayar("B", 400_000n, [{ kewajibanId: "1", jumlah: 400_000n }])];
    expect(statusFaktur(f, p, false, now)).toBe("DIBAYAR_SEBAGIAN");
  });

  it("LUNAS", () => {
    const f = faktur("1", "INV/1", 1_000_000n);
    const p = [bayar("B", 1_000_000n, [{ kewajibanId: "1", jumlah: 1_000_000n }])];
    expect(statusFaktur(f, p, false, now)).toBe("LUNAS");
  });

  it("LEWAT_JATUH_TEMPO", () => {
    const f = faktur("1", "INV/1", 1_000_000n, { jatuhTempo: new Date("2026-12-01") });
    expect(statusFaktur(f, [], false, now)).toBe("LEWAT_JATUH_TEMPO");
  });

  it("DIBATALKAN", () => {
    const f = faktur("1", "INV/1", 1_000_000n, { dibatalkan: true });
    expect(statusFaktur(f, [], false, now)).toBe("DIBATALKAN");
  });
});

describe("umur piutang - spesifikasi bagian 11", () => {
  const now = new Date("2026-12-31");
  it("mengkategorikan sesuai rentang hari", () => {
    expect(kategoriUmur(new Date("2027-01-10"), now)).toBe("BELUM_JATUH_TEMPO");
    expect(kategoriUmur(new Date("2026-12-20"), now)).toBe("1_30"); // 11 hari
    expect(kategoriUmur(new Date("2026-11-20"), now)).toBe("31_60"); // 41 hari
    expect(kategoriUmur(new Date("2026-10-20"), now)).toBe("61_90"); // 72 hari
    expect(kategoriUmur(new Date("2026-08-01"), now)).toBe("LEBIH_90");
  });
});
