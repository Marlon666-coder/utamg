import { describe, it, expect } from "vitest";
import { Kewajiban, Pembayaran } from "../billing-types";
import {
  validasiAlokasi,
  alokasiOtomatis,
  KesalahanAlokasi,
  totalPenerimaan,
} from "../payment-allocation";
import { statusFaktur, sisaTagihan } from "../receivables";

function faktur(id: string, nilai: bigint, jatuhTempo: string): Kewajiban {
  return {
    id,
    jenis: "FAKTUR",
    nomor: `INV/${id}`,
    tanggal: new Date("2026-12-01"),
    jatuhTempo: new Date(jatuhTempo),
    nilai,
    dibatalkan: false,
  };
}

describe("skenario cicilan - spesifikasi bagian 9 (faktur Rp45.000.000)", () => {
  // Tabel dokumen: 01/12 sisa 45jt; 03/12 bayar 10jt -> 35jt;
  // 05/12 bayar 15jt -> 20jt; 09/12 bayar 20jt -> 0 -> LUNAS.
  const f = faktur("1", 45_000_000n, "2026-12-31");

  it("mengikuti progres sisa tagihan dan berakhir LUNAS", () => {
    const pembayaran: Pembayaran[] = [];

    // 01/12: belum ada pembayaran
    expect(sisaTagihan(f, pembayaran)).toBe(45_000_000n);

    // 03/12: bayar 10jt
    const p1: Pembayaran = {
      id: "B1", nomor: "BYR1", tanggal: new Date("2026-12-03"),
      jumlah: 10_000_000n, alokasi: [{ kewajibanId: "1", jumlah: 10_000_000n }],
      dibatalkan: false,
    };
    validasiAlokasi(p1, [f], pembayaran);
    pembayaran.push(p1);
    expect(sisaTagihan(f, pembayaran)).toBe(35_000_000n);

    // 05/12: bayar 15jt
    const p2: Pembayaran = {
      id: "B2", nomor: "BYR2", tanggal: new Date("2026-12-05"),
      jumlah: 15_000_000n, alokasi: [{ kewajibanId: "1", jumlah: 15_000_000n }],
      dibatalkan: false,
    };
    validasiAlokasi(p2, [f], pembayaran);
    pembayaran.push(p2);
    expect(sisaTagihan(f, pembayaran)).toBe(20_000_000n);

    // 09/12: bayar 20jt -> lunas
    const p3: Pembayaran = {
      id: "B3", nomor: "BYR3", tanggal: new Date("2026-12-09"),
      jumlah: 20_000_000n, alokasi: [{ kewajibanId: "1", jumlah: 20_000_000n }],
      dibatalkan: false,
    };
    validasiAlokasi(p3, [f], pembayaran);
    pembayaran.push(p3);
    expect(sisaTagihan(f, pembayaran)).toBe(0n);
    expect(statusFaktur(f, pembayaran, false, new Date("2026-12-09"))).toBe("LUNAS");
  });
});

describe("validasi alokasi", () => {
  const f1 = faktur("1", 10_000_000n, "2026-12-31");
  const f2 = faktur("2", 20_000_000n, "2026-12-31");

  it("menolak alokasi melebihi sisa tagihan", () => {
    const p: Pembayaran = {
      id: "B", nomor: "BYR", tanggal: new Date("2026-12-03"),
      jumlah: 15_000_000n, alokasi: [{ kewajibanId: "1", jumlah: 15_000_000n }],
      dibatalkan: false,
    };
    expect(() => validasiAlokasi(p, [f1, f2], [])).toThrow(KesalahanAlokasi);
  });

  it("menolak total alokasi melebihi uang yang diterima", () => {
    const p: Pembayaran = {
      id: "B", nomor: "BYR", tanggal: new Date("2026-12-03"),
      jumlah: 5_000_000n,
      alokasi: [
        { kewajibanId: "1", jumlah: 4_000_000n },
        { kewajibanId: "2", jumlah: 2_000_000n },
      ],
      dibatalkan: false,
    };
    expect(() => validasiAlokasi(p, [f1, f2], [])).toThrow(/melebihi jumlah pembayaran/);
  });

  it("menolak alokasi ke kewajiban dibatalkan", () => {
    const batal = { ...f1, dibatalkan: true };
    const p: Pembayaran = {
      id: "B", nomor: "BYR", tanggal: new Date("2026-12-03"),
      jumlah: 1_000_000n, alokasi: [{ kewajibanId: "1", jumlah: 1_000_000n }],
      dibatalkan: false,
    };
    expect(() => validasiAlokasi(p, [batal, f2], [])).toThrow(/dibatalkan/);
  });

  it("menerima satu pembayaran untuk beberapa faktur", () => {
    const p: Pembayaran = {
      id: "B", nomor: "BYR", tanggal: new Date("2026-12-03"),
      jumlah: 15_000_000n,
      alokasi: [
        { kewajibanId: "1", jumlah: 5_000_000n },
        { kewajibanId: "2", jumlah: 10_000_000n },
      ],
      dibatalkan: false,
    };
    expect(() => validasiAlokasi(p, [f1, f2], [])).not.toThrow();
  });
});

describe("alokasi otomatis tertua lebih dulu", () => {
  const f1 = faktur("1", 10_000_000n, "2026-11-30"); // tertua
  const f2 = faktur("2", 20_000_000n, "2026-12-31");

  it("melunasi faktur tertua lebih dulu, sisa jadi kredit", () => {
    const { alokasi, sisaKredit } = alokasiOtomatis(12_000_000n, [f1, f2], []);
    expect(alokasi).toEqual([
      { kewajibanId: "1", jumlah: 10_000_000n },
      { kewajibanId: "2", jumlah: 2_000_000n },
    ]);
    expect(sisaKredit).toBe(0n);
  });

  it("mencatat kelebihan sebagai saldo kredit (uang muka)", () => {
    const { alokasi, sisaKredit } = alokasiOtomatis(35_000_000n, [f1, f2], []);
    expect(alokasi).toEqual([
      { kewajibanId: "1", jumlah: 10_000_000n },
      { kewajibanId: "2", jumlah: 20_000_000n },
    ]);
    expect(sisaKredit).toBe(5_000_000n);
  });
});

describe("pembayaran dibatalkan", () => {
  it("tidak dihitung dalam penerimaan dan sisa tagihan", () => {
    const f = faktur("1", 10_000_000n, "2026-12-31");
    const p: Pembayaran[] = [
      { id: "B", nomor: "BYR", tanggal: new Date(), jumlah: 5_000_000n,
        alokasi: [{ kewajibanId: "1", jumlah: 5_000_000n }], dibatalkan: true },
    ];
    expect(totalPenerimaan(p)).toBe(0n);
    expect(sisaTagihan(f, p)).toBe(10_000_000n);
  });
});
