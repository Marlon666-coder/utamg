import { Database } from "../data/ports";
import { NumberingService } from "./numbering-service";
import { InputFaktur, HasilFaktur, hitungFaktur } from "../domain/invoice-calc";
import { Kewajiban } from "../domain/billing-types";

/**
 * Layanan faktur (spesifikasi bagian 5). Menangani siklus hidup faktur:
 * draf -> terbit (dapat nomor permanen) -> batal.
 *
 * Aturan yang dijaga:
 *  - Draf belum punya nomor.
 *  - Menerbitkan faktur mengambil nomor via transaksi (atomik, anti-ganda).
 *  - Membatalkan faktur TIDAK menghapus/mengembalikan nomor (bagian 5 & 17:
 *    faktur terbit tak boleh dihapus permanen; koreksi lewat pembatalan).
 */

export type StatusSiklus = "DRAF" | "DITERBITKAN" | "DIBATALKAN";

export interface Faktur {
  id: string;
  companyId: number;
  customerId: number;
  nomor: string | null; // null saat draf
  tanggal: Date;
  jatuhTempo: Date | null;
  perhitungan: HasilFaktur;
  siklus: StatusSiklus;
}

let urutId = 0;
function idBaru(): string {
  urutId += 1;
  return `FKT-${urutId}`;
}

export class InvoiceService {
  constructor(
    private db: Database,
    private numbering: NumberingService
  ) {}

  /** Membuat draf faktur. Belum bernomor, belum jadi piutang. */
  buatDraf(args: {
    companyId: number;
    customerId: number;
    tanggal: Date;
    jatuhTempo: Date | null;
    input: InputFaktur;
  }): Faktur {
    return {
      id: idBaru(),
      companyId: args.companyId,
      customerId: args.customerId,
      nomor: null,
      tanggal: args.tanggal,
      jatuhTempo: args.jatuhTempo,
      perhitungan: hitungFaktur(args.input),
      siklus: "DRAF",
    };
  }

  /**
   * Menerbitkan faktur: mengambil nomor permanen dalam transaksi DB.
   * Setelah ini faktur menjadi kewajiban (piutang) pelanggan.
   */
  async terbitkan(faktur: Faktur): Promise<Faktur> {
    if (faktur.siklus !== "DRAF") {
      throw new Error("Hanya draf yang dapat diterbitkan");
    }
    const nomor = await this.db.transaksi((uow) =>
      this.numbering.terbitkanNomor(uow, faktur.companyId, "FAKTUR", faktur.tanggal)
    );
    return { ...faktur, nomor, siklus: "DITERBITKAN" };
  }

  /**
   * Membatalkan faktur yang sudah terbit. Nomor TIDAK dikembalikan/dipakai
   * ulang. Faktur tetap ada untuk jejak audit.
   */
  batalkan(faktur: Faktur): Faktur {
    if (faktur.siklus !== "DITERBITKAN") {
      throw new Error("Hanya faktur terbit yang dapat dibatalkan");
    }
    return { ...faktur, siklus: "DIBATALKAN" };
  }

  /** Mengubah faktur menjadi bentuk Kewajiban untuk mesin piutang. */
  static sebagaiKewajiban(faktur: Faktur): Kewajiban {
    return {
      id: faktur.id,
      jenis: "FAKTUR",
      nomor: faktur.nomor ?? "(draf)",
      tanggal: faktur.tanggal,
      jatuhTempo: faktur.jatuhTempo,
      nilai: faktur.perhitungan.total,
      dibatalkan: faktur.siklus === "DIBATALKAN",
    };
  }
}
