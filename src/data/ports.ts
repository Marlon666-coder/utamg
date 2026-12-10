import { JenisDokumen, PeriodeReset } from "../domain/document-number";

/**
 * Port (antarmuka) lapisan data. Service bergantung pada antarmuka ini,
 * bukan pada PostgreSQL langsung, sehingga logika bisa diuji dengan
 * implementasi in-memory dan diganti ke PostgreSQL tanpa mengubah service.
 */

/**
 * Pengambil nomor dokumen yang ATOMIK. Di PostgreSQL, implementasinya
 * memakai UPDATE ... RETURNING pada document_sequences dalam satu transaksi
 * sehingga tidak ada dua proses yang mendapat nomor sama (spesifikasi bagian 5:
 * "Nomor dokumen tidak boleh ganda").
 */
export interface SequencePort {
  /** Menaikkan counter untuk `kunci` dan mengembalikan nilai barunya. */
  ambilBerikutnya(companyId: number, kunci: string): Promise<number>;
}

/** Konteks transaksi database. Semua operasi di dalamnya atomik. */
export interface UnitOfWork {
  sequences: SequencePort;
}

/**
 * Menjalankan `fn` dalam satu transaksi database. Jika `fn` melempar error,
 * seluruh perubahan di-rollback (spesifikasi bagian 18: pencatatan pembayaran,
 * alokasi, dan perubahan status faktur harus memakai transaksi database).
 */
export interface Database {
  transaksi<T>(fn: (uow: UnitOfWork) => Promise<T>): Promise<T>;
}

export interface KonfigurasiNomor {
  kodePerusahaan: string;
  periode: PeriodeReset;
}

export type { JenisDokumen };
