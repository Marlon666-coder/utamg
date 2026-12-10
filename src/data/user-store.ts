import { Peran } from "../domain/rbac";

/**
 * Penyimpanan pengguna. Antarmuka ini dipenuhi oleh implementasi in-memory
 * (untuk pengujian) maupun PostgreSQL (produksi). Mengembalikan hash kata
 * sandi, bukan kata sandi mentah.
 */
export interface Pengguna {
  id: number;
  companyId: number;
  nama: string;
  username: string;
  peran: Peran;
  passwordHash: string;
  aktif: boolean;
}

export interface UserStore {
  cariByUsername(companyId: number, username: string): Promise<Pengguna | null>;
  cariById(id: number): Promise<Pengguna | null>;
}

/** Implementasi in-memory untuk pengujian & demo. */
export class MemoryUserStore implements UserStore {
  private byId = new Map<number, Pengguna>();

  tambah(p: Pengguna): void {
    this.byId.set(p.id, p);
  }

  async cariByUsername(companyId: number, username: string): Promise<Pengguna | null> {
    for (const p of this.byId.values()) {
      if (p.companyId === companyId && p.username === username) return p;
    }
    return null;
  }

  async cariById(id: number): Promise<Pengguna | null> {
    return this.byId.get(id) ?? null;
  }
}
