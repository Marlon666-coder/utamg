import { Rupiah } from "./money";

/**
 * Mengubah nilai uang menjadi kata-kata Bahasa Indonesia ("terbilang").
 * Dibutuhkan pada faktur (spesifikasi bagian 5 & 6) dan kwitansi (bagian 12).
 *
 * Contoh: 1250000n -> "satu juta dua ratus lima puluh ribu rupiah"
 */

const SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function tigaDigit(n: number): string {
  if (n < 12) return SATUAN[n] ?? "";
  if (n < 20) return `${tigaDigit(n - 10)} belas`;
  if (n < 100) {
    const puluh = Math.floor(n / 10);
    const sisa = n % 10;
    return `${tigaDigit(puluh)} puluh${sisa ? ` ${tigaDigit(sisa)}` : ""}`;
  }
  if (n < 200) return `seratus${n % 100 ? ` ${tigaDigit(n % 100)}` : ""}`;
  if (n < 1000) {
    const ratus = Math.floor(n / 100);
    const sisa = n % 100;
    return `${tigaDigit(ratus)} ratus${sisa ? ` ${tigaDigit(sisa)}` : ""}`;
  }
  return "";
}

const SKALA = ["", " ribu", " juta", " miliar", " triliun"];

export function terbilang(nilai: Rupiah): string {
  if (nilai < 0n) return `minus ${terbilang(-nilai)}`;
  if (nilai === 0n) return "nol rupiah";

  // Pecah menjadi kelompok tiga digit dari belakang.
  const kelompok: number[] = [];
  let sisa = nilai;
  while (sisa > 0n) {
    kelompok.push(Number(sisa % 1000n));
    sisa = sisa / 1000n;
  }

  const bagian: string[] = [];
  for (let i = kelompok.length - 1; i >= 0; i--) {
    const n = kelompok[i]!;
    if (n === 0) continue;
    // Kasus khusus "seribu" (bukan "satu ribu").
    if (i === 1 && n === 1) {
      bagian.push("seribu");
    } else {
      bagian.push(`${tigaDigit(n)}${SKALA[i] ?? ""}`);
    }
  }

  return `${bagian.join(" ").replace(/\s+/g, " ").trim()} rupiah`;
}
