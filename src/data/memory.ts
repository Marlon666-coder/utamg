import { Database, SequencePort, UnitOfWork } from "./ports";

/**
 * Implementasi in-memory dari Database/UnitOfWork untuk pengujian & simulasi.
 *
 * Model transaksi: operasi dalam `transaksi()` dijalankan secara serial
 * (satu per satu) meniru penguncian baris PostgreSQL pada document_sequences.
 * Ini memastikan pengujian penomoran mencerminkan jaminan atomik produksi.
 */
export class MemoryDatabase implements Database {
  private counters = new Map<string, number>();
  // Antrean untuk menserialkan transaksi (meniru row lock).
  private rantai: Promise<unknown> = Promise.resolve();

  private sequences: SequencePort = {
    ambilBerikutnya: async (companyId: number, kunci: string) => {
      const k = `${companyId}:${kunci}`;
      const next = (this.counters.get(k) ?? 0) + 1;
      this.counters.set(k, next);
      return next;
    },
  };

  async transaksi<T>(fn: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    // Serialkan: transaksi berikutnya menunggu yang sebelumnya selesai.
    const jalan = this.rantai.then(() => fn({ sequences: this.sequences }));
    // Rantai tetap berjalan walau ada error, agar transaksi lain tak macet.
    this.rantai = jalan.catch(() => undefined);
    return jalan;
  }
}
