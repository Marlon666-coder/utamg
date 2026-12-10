import { describe, it, expect } from "vitest";
import { MATRIKS_PERAN, boleh } from "../../domain/rbac";

describe("RBAC - matriks hak akses spesifikasi bagian 15", () => {
  it("Administrator punya semua izin penting", () => {
    const a = MATRIKS_PERAN.ADMINISTRATOR;
    expect(boleh(a, "user.manage")).toBe(true);
    expect(boleh(a, "backup.manage")).toBe(true);
    expect(boleh(a, "settings.manage")).toBe(true);
    expect(boleh(a, "transaction.cancel")).toBe(true);
  });

  it("Direktur bisa membatalkan transaksi, tapi tak mengatur pengguna", () => {
    const d = MATRIKS_PERAN.DIREKTUR;
    expect(boleh(d, "transaction.cancel")).toBe(true);
    expect(boleh(d, "user.manage")).toBe(false);
    expect(boleh(d, "settings.manage")).toBe(false);
  });

  it("Keuangan mencatat pembayaran tapi tak membatalkan transaksi", () => {
    const k = MATRIKS_PERAN.KEUANGAN;
    expect(boleh(k, "payment.record")).toBe(true);
    expect(boleh(k, "invoice.issue")).toBe(true);
    expect(boleh(k, "transaction.cancel")).toBe(false);
    expect(boleh(k, "user.manage")).toBe(false);
  });

  it("Operator hanya draf faktur, tak boleh menerbitkan/mencatat bayar/lihat modal", () => {
    const o = MATRIKS_PERAN.OPERATOR;
    expect(boleh(o, "invoice.draft")).toBe(true);
    expect(boleh(o, "dashboard.view")).toBe(true);
    expect(boleh(o, "customer.create")).toBe(true);
    expect(boleh(o, "invoice.issue")).toBe(false);
    expect(boleh(o, "payment.record")).toBe(false);
    expect(boleh(o, "cost.view")).toBe(false);
    expect(boleh(o, "report.financial.view")).toBe(false);
  });
});
