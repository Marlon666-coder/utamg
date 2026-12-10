import { PgPool } from "./postgres";
import { Pengguna, UserStore } from "./user-store";
import { Peran } from "../domain/rbac";

/**
 * Implementasi UserStore berbasis PostgreSQL. Memetakan nama peran di tabel
 * roles ke tipe Peran di domain. Hanya membaca kolom yang diperlukan untuk
 * autentikasi (tidak pernah membaca kata sandi mentah — hanya hash).
 */
export class PgUserStore implements UserStore {
  constructor(private pool: PgPool) {}

  async cariByUsername(companyId: number, username: string): Promise<Pengguna | null> {
    const sql = `
      SELECT u.id, u.company_id, u.nama, u.username, u.password_hash, u.aktif, r.nama AS peran
      FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.company_id = $1 AND u.username = $2
      LIMIT 1`;
    const res = await this.pool.query(sql, [companyId, username]);
    return petakan(res.rows[0]);
  }

  async cariById(id: number): Promise<Pengguna | null> {
    const sql = `
      SELECT u.id, u.company_id, u.nama, u.username, u.password_hash, u.aktif, r.nama AS peran
      FROM users u JOIN roles r ON r.id = u.role_id
      WHERE u.id = $1 LIMIT 1`;
    const res = await this.pool.query(sql, [id]);
    return petakan(res.rows[0]);
  }
}

const PETA_PERAN: Record<string, Peran> = {
  Administrator: "ADMINISTRATOR",
  Direktur: "DIREKTUR",
  Keuangan: "KEUANGAN",
  Operator: "OPERATOR",
};

function petakan(row: any): Pengguna | null {
  if (!row) return null;
  const peran = PETA_PERAN[row.peran];
  if (!peran) throw new Error(`Peran tidak dikenal: ${row.peran}`);
  return {
    id: Number(row.id),
    companyId: Number(row.company_id),
    nama: row.nama,
    username: row.username,
    peran,
    passwordHash: row.password_hash,
    aktif: Boolean(row.aktif),
  };
}
