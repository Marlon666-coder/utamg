import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { buatApp } from "../app";
import { AuthService } from "../../services/auth-service";
import { InvoiceService } from "../../services/invoice-service";
import { NumberingService } from "../../services/numbering-service";
import { MemoryDatabase } from "../../data/memory";
import { MemoryUserStore } from "../../data/user-store";
import { hashKataSandi } from "../../domain/password";

const COMPANY = 1;

async function buatAppUji() {
  const users = new MemoryUserStore();
  const hash = await hashKataSandi("RahasiaMetha2026");
  users.tambah({
    id: 1, companyId: COMPANY, nama: "Administrator", username: "admin",
    peran: "ADMINISTRATOR", passwordHash: hash, aktif: true,
  });
  users.tambah({
    id: 2, companyId: COMPANY, nama: "Operator Satu", username: "operator",
    peran: "OPERATOR", passwordHash: hash, aktif: true,
  });
  const auth = new AuthService(users);
  const invoices = new InvoiceService(
    new MemoryDatabase(),
    new NumberingService({ kodePerusahaan: "METHA", periode: "BULANAN" })
  );
  return buatApp({ auth, invoices, companyId: COMPANY });
}

/** Login dan kembalikan agent (menyimpan cookie) + csrf token. */
async function masuk(app: any, username: string) {
  const agent = request.agent(app);
  const res = await agent
    .post("/api/auth/login")
    .send({ username, password: "RahasiaMetha2026" });
  return { agent, res };
}

describe("HTTP API - autentikasi & keamanan", () => {
  let app: any;
  beforeAll(async () => {
    app = await buatAppUji();
  });

  it("health check", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("login berhasil mengembalikan izin sesuai peran", async () => {
    const { res } = await masuk(app, "admin");
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).toBeTruthy();
    expect(res.body.pengguna.peran).toBe("ADMINISTRATOR");
    expect(res.body.pengguna.izin).toContain("user.manage");
  });

  it("login gagal dengan kata sandi salah", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ username: "admin", password: "salah" });
    expect(res.status).toBe(401);
  });

  it("menolak akses /api/me tanpa login", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(401);
  });

  it("header keamanan terpasang", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
  });
});

describe("HTTP API - CSRF & RBAC pada faktur", () => {
  let app: any;
  beforeAll(async () => {
    app = await buatAppUji();
  });

  const bodyFaktur = {
    customerId: 1,
    tanggal: "2026-12-10",
    baris: [{ uraian: "Starlink", jumlah: 1, satuan: "bulan", hargaSatuan: 950000 }],
  };

  it("menolak membuat draf tanpa token CSRF", async () => {
    const { agent } = await masuk(app, "admin");
    const res = await agent.post("/api/invoices/draft").send(bodyFaktur);
    expect(res.status).toBe(403);
    expect(res.body.pesan).toMatch(/CSRF/);
  });

  it("admin membuat draf dengan CSRF, total dihitung di server", async () => {
    const { agent, res: login } = await masuk(app, "admin");
    const res = await agent
      .post("/api/invoices/draft")
      .set("x-csrf-token", login.body.csrfToken)
      .send(bodyFaktur);
    expect(res.status).toBe(201);
    expect(res.body.siklus).toBe("DRAF");
    expect(res.body.nomor).toBeNull();
    expect(res.body.total).toBe("950000");
    expect(res.body.totalFormat).toBe("Rp950.000");
    expect(res.body.terbilang).toBe("sembilan ratus lima puluh ribu rupiah");
  });

  it("admin menerbitkan faktur -> dapat nomor", async () => {
    const { agent, res: login } = await masuk(app, "admin");
    const res = await agent
      .post("/api/invoices/issue")
      .set("x-csrf-token", login.body.csrfToken)
      .send(bodyFaktur);
    expect(res.status).toBe(201);
    expect(res.body.siklus).toBe("DITERBITKAN");
    expect(res.body.nomor).toMatch(/^INV\/METHA\/\d{4}\/\d{2}\/\d{5}$/);
  });

  it("operator boleh membuat draf tapi DILARANG menerbitkan (bagian 15)", async () => {
    const { agent, res: login } = await masuk(app, "operator");
    const draf = await agent
      .post("/api/invoices/draft")
      .set("x-csrf-token", login.body.csrfToken)
      .send(bodyFaktur);
    expect(draf.status).toBe(201); // boleh draf

    const terbit = await agent
      .post("/api/invoices/issue")
      .set("x-csrf-token", login.body.csrfToken)
      .send(bodyFaktur);
    expect(terbit.status).toBe(403); // dilarang menerbitkan
    expect(terbit.body.pesan).toMatch(/izin/i);
  });

  it("logout mengakhiri sesi", async () => {
    const { agent, res: login } = await masuk(app, "admin");
    await agent.post("/api/auth/logout").set("x-csrf-token", login.body.csrfToken);
    const res = await agent.get("/api/me");
    expect(res.status).toBe(401);
  });
});
