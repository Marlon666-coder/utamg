"""Validasi STRUKTUR skema (schema.sql) dengan menerjemahkan dialek
PostgreSQL ke SQLite lalu memuatnya ke database in-memory.
Produksi tetap memakai PostgreSQL; skrip ini hanya mengecek sintaks,
referensi foreign key, dan kelengkapan tabel."""
import sqlite3, re, sys, pathlib

sql = (pathlib.Path(__file__).parent / "schema.sql").read_text()

t = sql
t = re.sub(r'\bBIGSERIAL\b', 'INTEGER', t)
t = re.sub(r'\bBIGINT\b', 'INTEGER', t)
t = re.sub(r'\bTIMESTAMPTZ\b', 'TEXT', t)
t = re.sub(r'\bJSONB\b', 'TEXT', t)
t = re.sub(r'\bNUMERIC\(\d+,\s*\d+\)', 'NUMERIC', t)
t = re.sub(r'\bVARCHAR\(\d+\)', 'TEXT', t)
t = re.sub(r'now\(\)', "(datetime('now'))", t)
t = re.sub(r'ALTER TABLE payments\s+ADD CONSTRAINT.*?;', '', t, flags=re.S)
t = t.replace(
    '(invoice_id IS NOT NULL)::int + (opening_balance_id IS NOT NULL)::int = 1',
    '((invoice_id IS NOT NULL) + (opening_balance_id IS NOT NULL)) = 1')

con = sqlite3.connect(":memory:")
con.execute("PRAGMA foreign_keys=ON")
try:
    con.executescript(t)
except Exception as e:
    print("GAGAL (schema):", e); sys.exit(1)

tables = [r[0] for r in con.execute(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
print("Jumlah tabel:", len(tables))
for name in tables:
    print(" -", name)
print("OK: skema valid secara struktur")

# Validasi seed.sql juga (terjemahkan casting ::int dsb bila ada).
seed_path = pathlib.Path(__file__).parent / "seed.sql"
if seed_path.exists():
    seed = seed_path.read_text()
    try:
        con.executescript(seed)
    except Exception as e:
        print("GAGAL (seed):", e); sys.exit(1)
    jml_izin = con.execute("SELECT count(*) FROM permissions").fetchone()[0]
    jml_peran = con.execute("SELECT count(*) FROM roles").fetchone()[0]
    rp = con.execute("""SELECT r.nama, count(*) FROM role_permissions rp
                        JOIN roles r ON r.id = rp.role_id
                        GROUP BY r.nama ORDER BY r.nama""").fetchall()
    print(f"OK: seed valid. {jml_peran} peran, {jml_izin} izin.")
    for nama, n in rp:
        print(f"   {nama}: {n} izin")
