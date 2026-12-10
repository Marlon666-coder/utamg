/**
 * Titik masuk server (produksi). Merangkai lapisan HTTP dengan PostgreSQL.
 *
 * Variabel lingkungan:
 *   DATABASE_URL   koneksi PostgreSQL
 *   SESSION_SECRET rahasia tanda tangan sesi (min. 16 karakter)
 *   COMPANY_ID     id perusahaan aktif (default 1)
 *   PORT           port HTTP (default 3000)
 *
 * Catatan: modul `pg` dimuat secara dinamis agar proyek tetap bisa
 * di-typecheck/diuji tanpa paket `pg` terpasang. Jalankan `npm i pg` sebelum
 * menjalankan server di produksi.
 */
import { buatApp } from "./http/app";
import { AuthService } from "./services/auth-service";
import { InvoiceService } from "./services/invoice-service";
import { NumberingService } from "./services/numbering-service";
import { PostgresDatabase, PgPool } from "./data/postgres";
import { PgUserStore } from "./data/pg-user-store";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL belum diatur");
  if (!process.env.SESSION_SECRET) {
    console.warn("[peringatan] SESSION_SECRET belum diatur; sesi tidak persisten.");
  }

  // Impor dinamis agar tidak wajib terpasang saat build/test.
  // @ts-ignore - `pg` adalah dependensi produksi opsional (npm i pg).
  const { Pool } = (await import("pg")) as any;
  const pool: PgPool = new Pool({ connectionString: databaseUrl });

  const companyId = Number(process.env.COMPANY_ID ?? 1);
  const auth = new AuthService(new PgUserStore(pool));
  const invoices = new InvoiceService(
    new PostgresDatabase(pool),
    new NumberingService({ kodePerusahaan: "METHA", periode: "BULANAN" })
  );

  const app = buatApp({ auth, invoices, companyId });
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => {
    console.log(`Server penagihan CV. METHA berjalan di port ${port}`);
  });
}

main().catch((e) => {
  console.error("Gagal memulai server:", e);
  process.exit(1);
});
