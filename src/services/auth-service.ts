import { UserStore, Pengguna } from "../data/user-store";
import { verifikasiKataSandi } from "../domain/password";
import { Izin, MATRIKS_PERAN, boleh } from "../domain/rbac";

/**
 * Layanan autentikasi & otorisasi (spesifikasi bagian 15, 17).
 * Verifikasi kata sandi memakai Argon2id lewat domain/password.
 */
export class AuthService {
  constructor(private users: UserStore) {}

  /**
   * Memvalidasi kredensial. Mengembalikan pengguna bila cocok dan aktif,
   * null bila gagal. Pesan kegagalan sengaja seragam (tidak membocorkan
   * apakah username ada) untuk keamanan.
   */
  async masuk(
    companyId: number,
    username: string,
    kataSandi: string
  ): Promise<Pengguna | null> {
    const p = await this.users.cariByUsername(companyId, username);
    if (!p || !p.aktif) {
      // Tetap jalankan verifikasi pada hash dummy agar waktu respons seragam
      // (mengurangi kebocoran lewat timing). Hasil diabaikan.
      await verifikasiKataSandi("$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", kataSandi);
      return null;
    }
    const cocok = await verifikasiKataSandi(p.passwordHash, kataSandi);
    return cocok ? p : null;
  }

  /** Memuat ulang pengguna dari penyimpanan (untuk pemulihan sesi). */
  async muatPengguna(id: number): Promise<Pengguna | null> {
    return this.users.cariById(id);
  }

  /** Daftar izin milik seorang pengguna berdasarkan perannya. */
  izinPengguna(p: Pengguna): Izin[] {
    return MATRIKS_PERAN[p.peran];
  }

  punyaIzin(p: Pengguna, izin: Izin): boolean {
    return boleh(this.izinPengguna(p), izin);
  }
}
