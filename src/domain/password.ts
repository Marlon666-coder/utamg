import * as argon2 from "argon2";

/**
 * Penyimpanan kata sandi dengan Argon2id (spesifikasi bagian 17: WAJIB).
 * Parameter mengikuti rekomendasi OWASP untuk Argon2id.
 */

const OPSI: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
};

/** Menghasilkan hash Argon2id dari kata sandi. Hash mencakup salt & parameter. */
export async function hashKataSandi(kataSandi: string): Promise<string> {
  if (kataSandi.length < 8) {
    throw new Error("Kata sandi minimal 8 karakter");
  }
  return argon2.hash(kataSandi, OPSI);
}

/** Memverifikasi kata sandi terhadap hash. Aman terhadap input tak valid. */
export async function verifikasiKataSandi(
  hash: string,
  kataSandi: string
): Promise<boolean> {
  try {
    return await argon2.verify(hash, kataSandi);
  } catch {
    return false;
  }
}
