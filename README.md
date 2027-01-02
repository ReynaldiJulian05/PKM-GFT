# Nutri-Lokal v4.2

**Progressive Web App (PWA) Reformulasi Pangan Lokal Nusantara, Analisis Gizi TKPI 2020 Kemenkes RI, PPH/NBM 2022–2024, dan Studio Cetak Label Informasi Nilai Gizi PerBPOM No. 10 Tahun 2026.**

Dirancang dengan pendekatan *Dual-Mode UI* yang ramah untuk **orang tua, ibu rumah tangga, dan kader Posyandu (Mode Mudah)** sekaligus akurat untuk **pelaku UMKM pangan dan ahli gizi (Mode UMKM)**. Berjalan penuh secara *offline-first* menggunakan IndexedDB & Service Worker, serta siap di-deploy langsung ke **Cloudflare Pages**.

---

## Pembuat Aplikasi

| Keterangan | Detail |
| :--- | :--- |
| **Nama** | Reynaldi Julian |
| **NIM** | `20260801047` |
| **Repositori** | [https://github.com/ReynaldiJulian05/PKM-GFT](https://github.com/ReynaldiJulian05/PKM-GFT) |

---

## Fitur Utama

### 1. Dual-Mode UI & Aksesibilitas (WCAG 2.2 AA)
- **Mode Mudah (Orang Tua & Posyandu)**: Tampilan lega, tombol sentuh besar (`≥ 48px`), pengatur ukuran tulisan instan (*Normal / Besar / Sangat Besar*), takaran rumah tangga (*sendok/gelas*), pencarian suara, dan indikator Gula-Garam-Lemak (GGL) berbahasa sehari-hari.
- **Mode UMKM & Ahli Gizi**: Editor formulasi gram/porsi, pengaturan metode masak & faktor rendemen (*yield factor*), 27 komponen zat gizi, kalkulator BDD & HPP, *Batch Planner*, serta audit keamanan pangan.
- **Mode Memasak Ramah Dapur**: Panduan langkah demi langkah bertulisan besar, pembacaan suara (TTS), *Wake Lock* layar tetap menyala, checklist bahan, dan multi-timer dapur dengan bunyi bel selesai.

### 2. Studio Pratinjau Cetak Label ING (PerBPOM No. 10/2026 & No. 31/2018)
- **7 Format Cetak Siap Pakai**:
  - **Vertikal** (standar kemasan > 100 cm²) lengkap dengan *Energi dari Lemak*, 7 zat gizi wajib, dan mikronutrien (*Vitamin A, Vitamin C, Kalsium, Zat Besi, Zink, Kalium*).
  - **Horizontal / Tabular** untuk kemasan lebar.
  - **Linear** untuk kemasan kecil (**≤ 30 cm²**) lengkap dengan pengingat ketentuan PerBPOM No. 10/2026.
  - **Lembar Stiker A4 Multi-Up** (grid `2×2`, `2×3`, `2×4`) lengkap dengan garis potong (*crop marks*).
  - **Printer Thermal UMKM 58mm & 80mm**.
  - **Kartu Mudah** untuk edukasi keluarga dan Posyandu.
- **Editor Metadata Kemasan UMKM** (tersimpan per resep di IndexedDB & ikut dalam Backup/Restore JSON): nama produk komersial, jumlah sajian per kemasan, berat bersih otomatis/manual, nomor izin edar (`P-IRT`, `BPOM RI MD`, `BPOM RI ML`), nomor sertifikat Halal BPJPH, nama & alamat produsen, kode produksi (*batch*), tanggal *Baik Digunakan Sebelum*, serta opsi pratinjau edukasi *Nutri-Level*.
- **Ekspor Presisi Tinggi**: Cetak langsung / Simpan PDF, ekspor gambar **PNG 300 DPI** (offline via Canvas), ekspor vektor **SVG** siap serah terima percetakan, dan salin teks Linear.
- **Komposisi & 11 Alergen Wajib (PerBPOM No. 31/2018)**: Diurutkan dari berat terbesar ke terkecil dengan pembersihan penamaan bahan dapur menjadi standar label kemasan dan penebalan otomatis 11 alergen wajib.

### 3. Database Gizi TKPI 2020, NBM 2022–2024 & PPH 34 Provinsi
- **140+ Bahan Pangan Nusantara Terkurasi (Tier 1 TKPI 2020)** mendukung kode pangan 3 digit (PDF TKPI) dan 4 digit (`panganku.org`), konversi Vitamin A RAE resmi, pemisahan ketat nilai `0` vs `null` (`t.d.*`), dan faktor retensi masak.
- **12 Resep Reformulasi Pangan Lokal Nusantara** beserta pembanding *baseline* dan tombol **Buat Versi Lebih Sehat** berbasis prioritas pangan lokal.
- **Radar Keragaman Pangan B2SA & PPH 9 Kelompok** berdasarkan data Neraca Bahan Makanan (NBM) 2022–2024 dan skor PPH 34 Provinsi (Bapanas & BPS).
- **Bank Bahan Multi-Tier**: Impor massal CSV/JSON TKPI, foto label kemasan OCR & *Smart Paste* CekBPOM RI (Tier 2 dengan input Lemak Jenuh, Serat Pangan, kategori, dan deteksi otomatis 11 alergen), USDA FoodData Central (Tier 4), dan Open Food Facts Indonesia (Tier 5).

### 4. SAFETY_GUARD v1.2, BDD & HPP
- Perlindungan otomatis terhadap daftar hitam bahan berbahaya (*Red Blocklist*), validasi *proximate overflow*, pemisahan Retinol hewani vs Beta-Karoten nabati untuk batas atas (*UL*) Vitamin A, peringatan keamanan usia balita, audit Natrium CDRR, dan filter kepatuhan Halal.
- **Kalkulator BDD (Berat Dapat Dimakan)** untuk konversi berat bersih → berat kotor belanja pasar, **Batch Planner** multi-resep, dan kalkulator **HPP & Harga Jual UMKM**.

---

## Struktur Proyek

```text
.
├── functions/api/          # Cloudflare Pages Functions (ekstraksi resep, OCR, health)
├── public/                 # Manifest PWA, Service Worker (sw.js), ikon, _redirects
├── server/                 # Utilitas ekstraksi resep JSON-LD & validasi SSRF
├── server.ts               # Server Express dev lokal (middleware Vite + /api/*)
├── src/
│   ├── components/         # UI modular (AppShell, ResepView, BelanjaView, BahanView,
│   │                       # GiziView, BpomPrintPreviewModal, CookingModeModal, dll.)
│   ├── data/               # TKPI 2020, 12 resep Nusantara, AKG Permenkes 28/2019,
│   │                       # SAFETY_GUARD v1.2, NBM 2022–2024 & PPH 34 Provinsi
│   ├── db/                 # Wrapper IndexedDB + Backup/Restore JSON 1-Klik
│   ├── hooks/              # PWA install, status jaringan, SW update, suara, Wake Lock
│   ├── services/           # nutritionEngine, safetyEngine, bpomLabelGenerator,
│   │                       # unitParser, healthierReformulator, externalApis + unit test
│   └── types.ts            # Definisi tipe TypeScript utama
└── vite.config.ts          # Konfigurasi build Vite & Tailwind CSS v4
```

---

## Instalasi & Pengembangan Lokal

### Prasyarat
- Node.js `>= 20` (atau Bun)

### 1. Pasang Dependensi
```bash
npm install
```

### 2. Konfigurasi Variabel Lingkungan
Salin `.env.example` menjadi `.env` (opsional untuk fitur AI/OCR berbasis Gemini; seluruh fitur lokal & kalkulasi gizi tetap berjalan penuh tanpa kunci API):
```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="MASUKKAN_KUNCI_GEMINI_ANDA"
APP_URL="http://localhost:3000"
```

### 3. Jalankan Server Pengembangan
```bash
npm run dev
```
Aplikasi berjalan di `http://localhost:3000`.

### 4. Pemeriksaan Tipe, Unit Test & Build Produksi
```bash
# Cek TypeScript (strict)
npm run typecheck

# Jalankan unit test mesin gizi, keamanan, PPH & generator label BPOM
npx tsx --test src/services/nutritionAndSafety.test.ts

# Build produksi ke folder dist/
npm run build
```

---

## Deploy ke Cloudflare Pages

Proyek ini sudah dikonfigurasi untuk langsung di-deploy ke **Cloudflare Pages**:
1. Hubungkan repositori GitHub ke Cloudflare Pages.
2. Gunakan pengaturan build berikut:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. Tambahkan variabel rahasia `GEMINI_API_KEY` pada **Settings → Environment variables** di dashboard Cloudflare Pages jika ingin mengaktifkan fitur OCR foto kemasan dan ekstraksi resep AI melalui `functions/api/`.
4. File `public/_redirects` sudah menyediakan fallback SPA (`/* /index.html 200`) untuk navigasi & Web Share Target.

---

## Rujukan Resmi & Catatan

- **TKPI 2020 Kemenkes RI** (`panganku.org`) — Tabel Komposisi Pangan Indonesia.
- **Permenkes RI No. 28 Tahun 2019** — Angka Kecukupan Gizi (AKG) yang Dianjurkan untuk Masyarakat Indonesia.
- **PerBPOM No. 10 Tahun 2026** — Pencantuman Informasi Nilai Gizi pada Label Pangan Olahan.
- **PerBPOM No. 31 Tahun 2018** — Label Pangan Olahan (Komposisi & 11 Alergen Wajib).
- **Bapanas & BPS RI (2022–2024)** — Neraca Bahan Makanan (NBM) dan Pola Pangan Harapan (PPH) 34 Provinsi.

> **Catatan:** Perhitungan gizi dan pratinjau label pada aplikasi ini merupakan estimasi berbasis basis data TKPI 2020 untuk edukasi keluarga, Posyandu, dan persiapan formulasi UMKM. Untuk pendaftaran resmi izin edar BPOM RI MD/ML, verifikasi akhir tetap mengacu pada hasil uji laboratorium terakreditasi atau kalkulasi resmi BPOM RI.
