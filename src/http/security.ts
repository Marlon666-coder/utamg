import { randomBytes, createHmac, timingSafeEqual } from "crypto";
import type { Request, Response, NextFunction } from "express";

/**
 * Utilitas keamanan HTTP (spesifikasi bagian 17: CSRF, XSS, HTTPS).
 * Implementasi ringan tanpa dependensi eksternal.
 */

/** Rahasia sesi. Di produksi WAJIB diisi dari variabel lingkungan. */
export function rahasiaSesi(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  // Fallback acak untuk dev/test. Sesi tidak bertahan antar-restart.
  return randomBytes(32).toString("hex");
}

/** Token acak untuk ID sesi dan CSRF. */
export function tokenAcak(): string {
  return randomBytes(32).toString("hex");
}

function tandaTangan(nilai: string, rahasia: string): string {
  return createHmac("sha256", rahasia).update(nilai).digest("hex");
}

/** Membungkus nilai dengan tanda tangan HMAC: "nilai.signature". */
export function tandaiCookie(nilai: string, rahasia: string): string {
  return `${nilai}.${tandaTangan(nilai, rahasia)}`;
}

/** Memverifikasi & membuka cookie bertanda tangan. null bila tak sah. */
export function bukaCookie(cookie: string, rahasia: string): string | null {
  const idx = cookie.lastIndexOf(".");
  if (idx < 0) return null;
  const nilai = cookie.slice(0, idx);
  const sig = cookie.slice(idx + 1);
  const harap = tandaTangan(nilai, rahasia);
  const a = Buffer.from(sig);
  const b = Buffer.from(harap);
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? nilai : null;
}

/** Menerapkan header keamanan dasar pada setiap respons (mitigasi XSS dll). */
export function headerKeamanan(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", "default-src 'self'");
  next();
}
