import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import { AuthService } from "../services/auth-service";
import { InvoiceService } from "../services/invoice-service";
import { Pengguna } from "../data/user-store";
import { Izin } from "../domain/rbac";
import { formatRupiah } from "../domain/money";
import { terbilang } from "../domain/terbilang";
import {
  bukaCookie,
  headerKeamanan,
  rahasiaSesi,
  tandaiCookie,
  tokenAcak,
} from "./security";

/**
 * Lapisan HTTP/API (spesifikasi bagian 15, 17). Express + sesi cookie
 * bertanda tangan + CSRF double-submit. Semua perhitungan dilakukan di
 * server (bagian 17: "Validasi perhitungan di server — Wajib").
 */

interface Sesi {
  userId: number;
  csrf: string;
}

export interface Dependensi {
  auth: AuthService;
  invoices: InvoiceService;
  companyId: number;
}

// Memperluas Request untuk menyimpan pengguna & sesi saat ini.
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      sesi?: Sesi;
      pengguna?: Pengguna;
    }
  }
}

export function buatApp(deps: Dependensi) {
  const app = express();
  const rahasia = rahasiaSesi();
  const sesiStore = new Map<string, Sesi>();

  app.use(express.json());
  app.use(headerKeamanan);

  // Parser cookie sederhana + pemulihan sesi.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const raw = req.headers.cookie ?? "";
    const pasangan = Object.fromEntries(
      raw.split(";").map((c) => {
        const i = c.indexOf("=");
        return [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1))];
      })
    );
    const cookieSid = pasangan["sid"];
    if (cookieSid) {
      const sid = bukaCookie(cookieSid, rahasia);
      if (sid && sesiStore.has(sid)) {
        req.sesi = sesiStore.get(sid)!;
      }
    }
    next();
  });

  // --- Autentikasi ---------------------------------------------------------
  app.post("/api/auth/login", async (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({ pesan: "username dan password wajib diisi" });
    }
    const pengguna = await deps.auth.masuk(deps.companyId, username, password);
    if (!pengguna) {
      return res.status(401).json({ pesan: "Nama pengguna atau kata sandi salah" });
    }
    const sid = tokenAcak();
    const csrf = tokenAcak();
    sesiStore.set(sid, { userId: pengguna.id, csrf });
    res.setHeader("Set-Cookie", [
      `sid=${encodeURIComponent(tandaiCookie(sid, rahasia))}; HttpOnly; SameSite=Strict; Path=/`,
    ]);
    return res.json({
      pesan: "Berhasil masuk",
      csrfToken: csrf,
      pengguna: {
        nama: pengguna.nama,
        peran: pengguna.peran,
        izin: deps.auth.izinPengguna(pengguna),
      },
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    const raw = req.headers.cookie ?? "";
    // Hapus sesi dari store bila ada.
    const m = raw.match(/sid=([^;]+)/);
    if (m && m[1]) {
      const sid = bukaCookie(decodeURIComponent(m[1]), rahasia);
      if (sid) sesiStore.delete(sid);
    }
    res.setHeader("Set-Cookie", "sid=; HttpOnly; Path=/; Max-Age=0");
    return res.json({ pesan: "Berhasil keluar" });
  });

  // --- Middleware: wajib login + muat pengguna -----------------------------
  const wajibMasuk = async (req: Request, res: Response, next: NextFunction) => {
    if (!req.sesi) return res.status(401).json({ pesan: "Harus masuk terlebih dahulu" });
    const pengguna = await deps.auth.muatPengguna(req.sesi.userId);
    if (!pengguna || !pengguna.aktif) {
      return res.status(401).json({ pesan: "Sesi tidak valid" });
    }
    req.pengguna = pengguna;
    next();
  };

  // Middleware CSRF untuk metode yang mengubah data.
  const cekCsrf = (req: Request, res: Response, next: NextFunction) => {
    if (!req.sesi) return res.status(401).json({ pesan: "Harus masuk" });
    const token = req.headers["x-csrf-token"];
    if (token !== req.sesi.csrf) {
      return res.status(403).json({ pesan: "Token CSRF tidak valid" });
    }
    next();
  };

  // Guard izin berbasis peran (bagian 15).
  const butuhIzin = (izin: Izin) => (req: Request, res: Response, next: NextFunction) => {
    if (!req.pengguna || !deps.auth.punyaIzin(req.pengguna, izin)) {
      return res.status(403).json({ pesan: "Akses ditolak: izin tidak cukup" });
    }
    next();
  };

  // --- Profil pengguna saat ini --------------------------------------------
  app.get("/api/me", wajibMasuk, (req: Request, res: Response) => {
    const p = req.pengguna!;
    return res.json({
      nama: p.nama,
      peran: p.peran,
      izin: deps.auth.izinPengguna(p),
    });
  });

  // --- Faktur: membuat draf ------------------------------------------------
  app.post(
    "/api/invoices/draft",
    wajibMasuk,
    cekCsrf,
    butuhIzin("invoice.draft"),
    (req: Request, res: Response) => {
      try {
        const b = req.body ?? {};
        const baris = Array.isArray(b.baris) ? b.baris : [];
        const draf = deps.invoices.buatDraf({
          companyId: deps.companyId,
          customerId: Number(b.customerId),
          tanggal: b.tanggal ? new Date(b.tanggal) : new Date(),
          jatuhTempo: b.jatuhTempo ? new Date(b.jatuhTempo) : null,
          input: {
            baris: baris.map((r: any) => ({
              uraian: String(r.uraian ?? ""),
              jumlah: Number(r.jumlah ?? 0),
              satuan: String(r.satuan ?? "unit"),
              hargaSatuan: BigInt(Math.trunc(Number(r.hargaSatuan ?? 0))),
              diskon: r.diskon,
            })),
            diskonGlobal: b.diskonGlobal,
            pajakPersen: b.pajakPersen ? Number(b.pajakPersen) : undefined,
            biayaTambahan: b.biayaTambahan ? BigInt(Math.trunc(Number(b.biayaTambahan))) : undefined,
          },
        });
        return res.status(201).json(tampilkanFaktur(draf));
      } catch (e) {
        return res.status(400).json({ pesan: (e as Error).message });
      }
    }
  );

  // --- Faktur: menerbitkan (butuh izin invoice.issue) ----------------------
  // Catatan: implementasi lengkap menyimpan faktur ke DB; di sini kami
  // menerbitkan draf yang dikirim ulang agar alur & guard dapat diuji.
  app.post(
    "/api/invoices/issue",
    wajibMasuk,
    cekCsrf,
    butuhIzin("invoice.issue"),
    async (req: Request, res: Response) => {
      try {
        const b = req.body ?? {};
        const draf = deps.invoices.buatDraf({
          companyId: deps.companyId,
          customerId: Number(b.customerId),
          tanggal: b.tanggal ? new Date(b.tanggal) : new Date(),
          jatuhTempo: b.jatuhTempo ? new Date(b.jatuhTempo) : null,
          input: {
            baris: (Array.isArray(b.baris) ? b.baris : []).map((r: any) => ({
              uraian: String(r.uraian ?? ""),
              jumlah: Number(r.jumlah ?? 0),
              satuan: String(r.satuan ?? "unit"),
              hargaSatuan: BigInt(Math.trunc(Number(r.hargaSatuan ?? 0))),
            })),
            pajakPersen: b.pajakPersen ? Number(b.pajakPersen) : undefined,
          },
        });
        const terbit = await deps.invoices.terbitkan(draf);
        return res.status(201).json(tampilkanFaktur(terbit));
      } catch (e) {
        return res.status(400).json({ pesan: (e as Error).message });
      }
    }
  );

  app.get("/api/health", (_req: Request, res: Response) =>
    res.json({ status: "ok" })
  );

  return app;
}

/** Serialisasi faktur ke JSON: bigint -> string rupiah + terbilang. */
function tampilkanFaktur(f: import("../services/invoice-service").Faktur) {
  return {
    id: f.id,
    nomor: f.nomor,
    siklus: f.siklus,
    tanggal: f.tanggal.toISOString().slice(0, 10),
    jatuhTempo: f.jatuhTempo ? f.jatuhTempo.toISOString().slice(0, 10) : null,
    total: f.perhitungan.total.toString(),
    totalFormat: formatRupiah(f.perhitungan.total),
    terbilang: terbilang(f.perhitungan.total),
    rincian: {
      subtotal: f.perhitungan.subtotal.toString(),
      diskon: f.perhitungan.diskon.toString(),
      pajak: f.perhitungan.pajak.toString(),
      biayaTambahan: f.perhitungan.biayaTambahan.toString(),
    },
  };
}
