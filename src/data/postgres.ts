import { Database, SequencePort, UnitOfWork } from "./ports";

/**
 * Implementasi PostgreSQL untuk Database/UnitOfWork.
 *
 * Catatan: modul ini sengaja TIDAK mengimpor paket `pg` secara langsung agar
 * proyek tetap bisa di-typecheck/diuji tanpa koneksi DB. Ia menerima sebuah
 * objek klien yang memenuhi antarmuka `PgClient` minimal (mudah dipenuhi oleh
 * `pg.Pool`/`pg.PoolClient`).
 *
 * Jaminan atomik penomoran (spesifikasi bagian 5):
 * nomor diambil lewat INSERT ... ON CONFLICT DO UPDATE ... RETURNING di dalam
 * transaksi, sehingga dua transaksi paralel tidak pernah memperoleh nilai sama.
 */

export interface PgQueryResult<R = any> {
  rows: R[];
}

export interface PgClient {
  query<R = any>(text: string, params?: unknown[]): Promise<PgQueryResult<R>>;
}

export interface PgPool extends PgClient {
  connect(): Promise<PgPoolClient>;
}

export interface PgPoolClient extends PgClient {
  release(): void;
}

class PgSequence implements SequencePort {
  constructor(private client: PgClient) {}

  async ambilBerikutnya(companyId: number, kunci: string): Promise<number> {
    const sql = `
      INSERT INTO document_sequences (company_id, kunci, nilai)
      VALUES ($1, $2, 1)
      ON CONFLICT (company_id, kunci)
      DO UPDATE SET nilai = document_sequences.nilai + 1
      RETURNING nilai
    `;
    const res = await this.client.query<{ nilai: string }>(sql, [companyId, kunci]);
    const nilai = res.rows[0]?.nilai;
    if (nilai === undefined) {
      throw new Error("Gagal mengambil nomor urut dokumen");
    }
    return Number(nilai);
  }
}

export class PostgresDatabase implements Database {
  constructor(private pool: PgPool) {}

  async transaksi<T>(fn: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const uow: UnitOfWork = { sequences: new PgSequence(client) };
      const hasil = await fn(uow);
      await client.query("COMMIT");
      return hasil;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
}
