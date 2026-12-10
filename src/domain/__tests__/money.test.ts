import { describe, it, expect } from "vitest";
import { formatRupiah, persen, rupiah, tambah, kurang } from "../money";
import { terbilang } from "../terbilang";

describe("money", () => {
  it("penjumlahan eksak tanpa galat float", () => {
    // Kasus klasik float: 0.1 + 0.2. Dengan bigint rupiah ini selalu eksak.
    expect(tambah(rupiah(10_000_000), rupiah(20_000_000), rupiah(15_000_000))).toBe(
      45_000_000n
    );
  });

  it("pengurangan", () => {
    expect(kurang(rupiah(45_000_000), rupiah(15_000_000))).toBe(30_000_000n);
  });

  it("menolak nilai non-integer", () => {
    expect(() => rupiah(1000.5)).toThrow();
  });

  it("menghitung persen dengan pembulatan", () => {
    expect(persen(rupiah(1_000_000), 11)).toBe(110_000n); // PPN 11%
    expect(persen(rupiah(10_000_000), 2.5)).toBe(250_000n);
  });

  it("format rupiah gaya Indonesia", () => {
    expect(formatRupiah(850_000_000n)).toBe("Rp850.000.000");
    expect(formatRupiah(950_000n)).toBe("Rp950.000");
    expect(formatRupiah(0n)).toBe("Rp0");
  });
});

describe("terbilang", () => {
  it("nilai dasar", () => {
    expect(terbilang(0n)).toBe("nol rupiah");
    expect(terbilang(1n)).toBe("satu rupiah");
    expect(terbilang(1000n)).toBe("seribu rupiah");
    expect(terbilang(1500n)).toBe("seribu lima ratus rupiah");
  });

  it("nilai besar dari contoh spesifikasi", () => {
    expect(terbilang(850_000_000n)).toBe(
      "delapan ratus lima puluh juta rupiah"
    );
    expect(terbilang(950_000n)).toBe("sembilan ratus lima puluh ribu rupiah");
    expect(terbilang(15_000_000n)).toBe("lima belas juta rupiah");
  });
});
