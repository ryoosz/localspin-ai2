# WEVO Biz ID (LocalSpin AI SaaS) — v1.21.1

Platform SaaS Generator Artikel SEO Lokal Indonesia berbasis **Multi-Layer AI Spintax**, penargetan hirarki **Wilayah (Provinsi) &rarr; Kota / Kabupaten &rarr; Kecamatan**, **Mini-Prompt Semantic & Related Entities (1B)**, ekspor **HTML / CSV / WordPress XML / Blogspot XML / DOCX / XLSX**, serta **Copyscape 4-Gram & 5-Gram Shingle Uniqueness Verifier**.

## Persyaratan Backend & Penyimpanan Persisten (Penting)
Mulai rilis **v1.21.1**, seluruh fungsi aplikasi privat (`/api/v1/*` selain `/api/v1/health`, `/api/v1/regions`, dan `/api/v1/auth/*`) **wajib menggunakan backend Node.js aktif dengan sesi autentikasi server-side (`HttpOnly` cookie)** serta penyimpanan persisten:
- **SQLite (`DB_PATH`)**: Menyimpan akun pengguna, keanggotaan workspace, kuota atomik, log audit, dan hash SHA-256 token sesi (berlaku 14 hari).
- **MongoDB Opsional (`MONGODB_URI` + `MONGODB_DB_NAME`)**: Penyimpanan dual-database opsional untuk dokumen bisnis (`projects`, `campaigns`, `email_campaigns`). Bahkan saat MongoDB aktif, file SQLite tetap wajib berada pada disk persisten (*durable disk*).

## Cara Menjalankan Server (Lokal / VPS / Render)
```bash
npm install
NODE_ENV=production PORT=3456 DB_PATH=./data/localspin.sqlite npm start
```
Buka `http://127.0.0.1:3456/login.html` untuk mendaftarkan akun Owner & Workspace pertama Anda.

## Catatan Keamanan & Deployment (VPS & Render)
1. Set **`NODE_ENV=production`** di produksi agar cookie sesi otomatis menggunakan atribut **`Secure`**, **`HttpOnly`**, dan **`SameSite=Lax`**.
2. Arahkan **`DB_PATH`** ke disk permanen (*persistent disk* pada VPS atau Render Persistent Disk — sistem file sementara/ephemeral Render tidak cocok untuk SQLite tanpa persistent disk).
3. Konfigurasikan **`MONGODB_URI`** dan **`MONGODB_DB_NAME`** bila menggunakan penyimpanan bisnis MongoDB Atlas.
4. **JANGAN mengaktifkan `WEVO_SEED_DEMO=1` di produksi.** Variabel ini hanya digunakan untuk fixture pengujian regresi otomatis.

## Pengujian Verifikasi & Regresi Keamanan (14/14 Tests)
```bash
npm test
```
