import { describe, it, expect } from "vitest";
import { hashKataSandi, verifikasiKataSandi } from "../../domain/password";

describe("kata sandi Argon2id - spesifikasi bagian 17", () => {
  it("menghasilkan hash argon2id yang bukan plaintext", async () => {
    const hash = await hashKataSandi("RahasiaMetha2026");
    expect(hash).toMatch(/^\$argon2id\$/);
    expect(hash).not.toContain("RahasiaMetha2026");
  });

  it("memverifikasi kata sandi benar dan menolak yang salah", async () => {
    const hash = await hashKataSandi("RahasiaMetha2026");
    expect(await verifikasiKataSandi(hash, "RahasiaMetha2026")).toBe(true);
    expect(await verifikasiKataSandi(hash, "salah")).toBe(false);
  });

  it("menolak kata sandi terlalu pendek", async () => {
    await expect(hashKataSandi("123")).rejects.toThrow(/minimal 8/);
  });

  it("tidak melempar error untuk hash tak valid saat verifikasi", async () => {
    expect(await verifikasiKataSandi("bukan-hash", "apa saja")).toBe(false);
  });
});
