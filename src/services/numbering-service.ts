import {
  JenisDokumen,
  formatNomor,
  kunciPeriode,
} from "../domain/document-number";
import { KonfigurasiNomor, UnitOfWork } from "../data/ports";

/**
 * Layanan penomoran dokumen (spesifikasi bagian 5). Mengambil nomor urut
 * secara atomik melalui UnitOfWork sehingga aman dari race condition dan
 * tidak pernah menghasilkan nomor ganda. Pembatalan dokumen tidak pernah
 * mengembalikan nomor (counter hanya naik).
 */
export class NumberingService {
  constructor(private konfig: KonfigurasiNomor) {}

  async terbitkanNomor(
    uow: UnitOfWork,
    companyId: number,
    jenis: JenisDokumen,
    tanggal: Date
  ): Promise<string> {
    const tahun = tanggal.getFullYear();
    const bulan = tanggal.getMonth() + 1;
    const kunci = kunciPeriode(jenis, this.konfig.periode, tahun, bulan);
    const urut = await uow.sequences.ambilBerikutnya(companyId, kunci);
    return formatNomor({
      jenis,
      kodePerusahaan: this.konfig.kodePerusahaan,
      tahun,
      bulan,
      urut,
    });
  }
}
