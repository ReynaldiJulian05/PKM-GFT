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
| **Link Sementara** | [https://nutri-lokal.pages.dev/] |

---

## Apa Saja yang Bisa Dilakukan Nutri-Lokal?

### Untuk Orang Tua, Keluarga & Kader Posyandu (Mode Mudah)
1. **Memilih & Menyesuaikan Resep Pangan Lokal Nusantara**: 12 resep reformulasi terkurasi (Cilok Teri Kelor, Biskuit Sorgum, Mi Sagu, Nugget Ubi Ungu, Bubur Sorgum, Bakso Kembung, Stik Mocaf, Puding Labu Kuning, Sempol Lele Panggang, Bola Tahu Hati Ayam, Pepes Patin Tempe, Bolu Pisang Sorgum) lengkap dengan perbandingan gizi terhadap jajanan biasa.
2. **Menyesuaikan Porsi & Takaran Rumah Tangga**: Mengubah jumlah porsi (1 porsi, 4 keluarga, 30 Posyandu, hingga 100 UMKM) dan melihat takaran dalam **sendok/gelas (URT)** atau **gram/ml**.
3. **Membaca Status Gula, Garam & Lemak (GGL) Bahasa Sehari-hari**: Indikator lampu lalu lintas (Hijau/Kuning/Merah) disertai angka & penjelasan ramah sesuai 5 kelompok usia (**Balita 1–3 thn, Anak 4–6 thn, Anak 4–9 thn, Anak 7–9 thn, dan Umum/Dewasa**).
4. **Membuat Versi Lebih Sehat 1-Klik**: Rekomendasi substitusi otomatis berbasis pangan lokal Nusantara (mengurangi natrium, menaikkan protein hewani, umbi lokal, dan kacang-kacangan sesuai prioritas NBM 2024).
5. **Mode Memasak Ramah Dapur**: Panduan langkah besar, pembacaan suara (TTS), fitur jaga layar tetap menyala (*Wake Lock*), checklist bahan, dan **Multi-Timer Dapur** dengan bunyi bel saat waktu habis.
6. **Impor Resep 1-Klik (4 Jalur)**:
   - **Tempel Tautan Web** (dilengkapi pintasan langsung ke situs yang didukung: [Masak Apa Hari Ini](https://www.masakapahariini.com/), [Endeus TV](https://endeus.tv/), [Kompas Food](https://www.kompas.com/food), [Cookpad Indonesia](https://cookpad.com/id), [Sajian Sedap](https://sajiansedap.grid.id/), [Yummy App](https://www.yummy.co.id/), dan [ResepKoki](https://resepkoki.id/)).
   - **Cari Resep Online Otomatis (100% Gratis, Tanpa API Key)** — ketik atau ucapkan nama makanan Nusantara/internasional, bahan bertakaran langsung diambil otomatis siap hitung gizi TKPI.
   - **Foto Buku Resep / Screenshot (Vision OCR & OCR Lokal Gratis di Browser)**.
   - **Tempel Teks Resep (100% Offline)** dengan konversi satuan Indonesia otomatis (*sdm, sdt, siung, ikat, butir, gelas, ½*).
7. **Kenyamanan Mata & Aksesibilitas**: Pengatur ukuran tulisan instan (*Normal, Besar, Sangat Besar*), tombol sentuh ≥ 48px (WCAG 2.2 AA), pencarian suara, dan bisa dipasang ke Layar Utama HP (*PWA*) serta menerima tombol **Bagikan (Share)** dari browser.

### Untuk Pelaku UMKM Pangan & Ahli Gizi (Mode UMKM)
1. **Studio Pratinjau Cetak Label ING (PerBPOM No. 10/2026 & No. 31/2018)**:
   - **7 Format Cetak**: Vertikal (>100 cm²), Horizontal/Tabular, Linear kemasan kecil (**≤ 30 cm²** dengan pengingat regulasi), Lembar Stiker A4 Multi-Up (`2×2`, `2×3`, `2×4`) + garis potong (*crop marks*), Printer Thermal UMKM `58mm` & `80mm`, dan Kartu Mudah keluarga.
   - **Edit Langsung Data Kemasan UMKM** (tersimpan per resep di IndexedDB & ikut di Backup JSON): Nama produk komersial, jumlah sajian per kemasan, berat bersih otomatis/manual, nomor izin edar (`P-IRT`, `BPOM RI MD`, `BPOM RI ML`), nomor sertifikat Halal BPJPH, nama & alamat produsen, kode produksi (*batch*), tanggal *Baik Digunakan Sebelum*, serta opsi pratinjau edukasi *Nutri-Level*.
   - **Ekspor Presisi Tinggi**: Cetak/PDF terisolasi, unduh gambar **PNG 300 DPI** (offline), unduh vektor **SVG** untuk percetakan, dan salin teks Linear.
   - **Komposisi & 11 Alergen Wajib**: Diurutkan dari berat terbesar ke terkecil, pembersihan nama bahan dapur menjadi standar kemasan BPOM, dan penebalan otomatis 11 alergen wajib.
2. **Editor Formulasi & Kalkulasi 27 Zat Gizi (TKPI 2020)**: Ubah gram per porsi, tambah bahan dari 140+ Bank Bahan TKPI, ganti metode masak & rendemen (*yield factor*), pemisahan ketat nilai `0` vs `null` (`t.d.*`), rumus Vitamin A RAE resmi, dan konversi gizi matang per 100 g.
3. **Radar Keragaman Pangan B2SA & PPH 34 Provinsi (NBM 2022–2024)**: Menilai keragaman 9 kelompok pangan PPH terhadap skor PPH 34 provinsi Indonesia (Bapanas & BPS).
4. **Kalkulator Belanja BDD, Batch Planner & HPP UMKM**: Konversi berat bersih ke berat kotor belanja pasar menggunakan persentase BDD, gabungkan beberapa resep sekaligus dalam *Batch Planner*, ubah harga pasar lokal, hitung HPP per unit, estimasi harga jual, dan margin laba.
5. **Bank Bahan Multi-Tier & CekBPOM RI**:
   - **Tier 1**: 140+ bahan TKPI 2020 + impor massal CSV/JSON (mendukung kode 3-digit & 4-digit `panganku.org`).
   - **Tier 2**: Foto label kemasan (OCR) & *Smart Paste* CekBPOM RI lengkap dengan kategori bahan, input **Lemak Jenuh** & **Serat Pangan**, serta **deteksi otomatis 11 alergen BPOM**.
   - **Tier 4 & 5**: Pencarian bahan pelengkap USDA FoodData Central (*borrowed nutrients*) dan Open Food Facts Indonesia.
6. **SAFETY_GUARD v1.2 & Uji Mandiri Sistem**: Pemblokiran *Red Blocklist* bahan berbahaya, validasi *proximate overflow*, pemisahan Retinol hewani vs Beta-Karoten nabati untuk UL Vitamin A, audit Natrium CDRR, filter Halal, checklist CPPOB-IRT, Backup/Restore JSON 1-Klik, dan tombol **8 Uji Otomatis (Self-Test)**.

---

## Audit Perubahan & Riwayat Pembaruan (Changelog)

### v4.2 — Studio Pratinjau Cetak PerBPOM No. 10/2026, Perbaikan Bug Kritis & Pembenahan Kategori
- **Baru — Studio Pratinjau Cetak Label ING PerBPOM No. 10/2026 (`BpomPrintPreviewModal` & `bpomLabelGenerator`)**:
  - Mendukung 7 format cetak: **Vertikal**, **Horizontal**, **Linear (≤ 30 cm²)**, **Lembar Stiker A4 Multi-Up (`2×2` / `2×3` / `2×4` + crop marks)**, **Thermal 58mm**, **Thermal 80mm**, dan **Kartu Mudah**.
  - Menambahkan editor langsung metadata kemasan UMKM (sajian per kemasan, berat bersih, izin edar P-IRT/MD/ML, Halal BPJPH, produsen, alamat, kode batch, kedaluwarsa, opsi *Energi dari Lemak*, mikronutrien, komposisi, dan pratinjau edukasi *Nutri-Level*) yang tersimpan otomatis di IndexedDB & ikut dalam Backup/Restore JSON.
  - Menambahkan ekspor **PNG 300 DPI** (offline), **SVG vektor**, cetak/PDF terisolasi (`@media print` khusus per ukuran kertas/thermal), dan salin teks Linear.
- **Baru — Pintasan Situs Resep yang Didukung di Impor Resep 1-Klik**:
  - Menambahkan daftar tautan langsung di bawah kolom `https://` dan tombol **Ambil Resep** menuju Masak Apa Hari Ini, Endeus TV, Kompas Food, Cookpad Indonesia, Sajian Sedap, Yummy App, dan ResepKoki, serta memperbaiki kategori default resep impor agar cocok dengan filter kategori aktif.
- **Baru — Identitas Pembuat Aplikasi & Dokumentasi**:
  - Menambahkan atribusi pembuat (**Reynaldi Julian · 20260801047 · GitHub PKM-GFT**) di footer aplikasi, panel Pengaturan, metadata HTML, dan `README.md`.
- **Perbaikan Bug Kritis (12 Temuan Audit P0)**:
  1. **Label "Zat Besi" terpotong menjadi "Zat"** → diperbaiki menggunakan pemetaan nama lengkap mikronutrien (`Zat Besi`, `Vitamin A`, `Vitamin C`, `Kalsium`, `Zink`, `Kalium`).
  2. **Baris wajib "Energi dari Lemak" & jumlah sajian terkunci di `1`** → kini menampilkan *Energi dari Lemak* (`lemak × 9 kkal`, pembulatan BPOM) dan mendukung sajian per kemasan dinamis.
  3. **Kalimat komposisi masih bergaya dapur** (mis. `"Air Matang / Kaldu Hangat Plain"`) → dibersihkan otomatis sesuai standar label PerBPOM No. 31/2018 (mis. `"Air"`).
  4. **Pemindahan kategori bahan yang keliru**: *Susu Kental Manis* dipindah ke `Bumbu, Pemanis & Tambahan` (PPH `Gula`), *Tepung Ikan Teri* dipindah ke `Protein Hewani & Susu` (PPH `Pangan Hewani`), dan *Jagung Manis* dipindah ke `Serealia & Umbi` (PPH `Padi-padian`).
  5. **Pembenahan pemetaan PPH 9 kelompok**: Memperbaiki false-positive regex pada *Ikan Teri Nasi Kering*, *Ikan Teri Asin*, *Susu Kedelai*, *Alpukat*, *Tauge Kacang Hijau*, serta ID kategori `minyak_lemak`.
  6. **Pemindahan kategori & metode masak resep**: Menghapus kategori tidak jelas `'Menu Umum UMKM'`, memindahkan *Pepes Patin Tempe* ke `Lauk Padat Gizi & Bekal Anak` dan *Bolu Pisang Sorgum* ke `Kudapan PMT Anak & Sekolah`, memperbaiki metode masak *Sempol Panggang Ikan Lele* dari `goreng` ke `panggang`, serta mengkalibrasi garam resep pembuka *Cilok Teri Kelor* (`0,8 g` → `0,4 g/porsi`) agar tidak memunculkan peringatan merah di halaman awal.
  7. **Pemilih Target Usia & Wilayah hilang di Mode UMKM versi HP/Tablet** → menambahkan bar pemilih Target & Wilayah khusus mobile/tablet di Mode UMKM.
  8. **Tombol "Pengaturan" ganda di Mode UMKM desktop** → tombol header disembunyikan pada desktop UMKM karena sidebar sudah menyediakannya.
  9. **Formulir kemasan Tier 2 (OCR/CekBPOM) tidak lengkap** → menambahkan pilihan **Kategori Bahan**, input **Lemak Jenuh** & **Serat Pangan**, textarea komposisi, dan **deteksi otomatis 11 alergen wajib BPOM**.
  10. **Memilih kartu resep di HP tidak menggeser ke detail resep** → menambahkan *auto-scroll* halus ke bagian detail resep di layar HP (`< 1024px`).
  11. **Timer Mode Memasak tidak berbunyi saat TTS tidak aktif** → menambahkan bunyi bel dapur (*Web Audio API chime*) saat timer selesai.
  12. **File `public/_redirects` hilang** → dipulihkan (`/* /index.html 200`) agar fallback SPA & Web Share Target bekerja di Cloudflare Pages.
  - Memperbaiki teks penjelasan *Kartu Mudah* agar terbungkus rapi 2 baris tanpa terpotong di tengah kata.
- **Baru — AI, Pencarian Online & OCR 100% Gratis Tanpa API Key**:
  - **Pencarian Resep Online Otomatis (`/api/recipe-search`)**: Pengguna bisa langsung mencari makanan Nusantara maupun internasional (seperti *Sayur Asem, Sop Ikan, Soto Ayam, Perkedel Tempe, Rendang*) secara otomatis tanpa API key, lengkap dengan daftar bahan bertakaran siap hitung gizi TKPI.
  - **Cloudflare Workers AI Binding (`env.AI`)**: Mendukung binding native Workers AI di Cloudflare Pages (`@cf/meta/llama-3.1-8b-instruct` & `@cf/meta/llama-3.2-11b-vision-instruct`) gratis 10.000 neuron/hari tanpa API key eksternal, di samping dukungan multi-provider server-side (Gemini, OpenAI, Claude, OpenRouter, Groq, Custom OpenAI-compatible).
  - **OCR Foto Lokal Gratis & Offline di Browser (`Tesseract.js`)**: Foto buku resep/screenshot & foto label gizi kemasan otomatis terbaca langsung di perangkat pengguna (Bahasa Indonesia + Inggris) meskipun server AI tidak dikonfigurasi.
- **Pengujian**: Seluruh **17/17 unit test** (`node:test`) lulus 100%, TypeScript strict (`tsc --noEmit`) 0 error, build produksi Vite berhasil, dan tampilan desktop + mobile diverifikasi tanpa error konsol.

### v4.1 — Standarisasi TKPI `panganku.org`, NBM 2022–2024 & PPH 34 Provinsi, Optimasi Build Cloudflare Pages
- Isolasi konfigurasi `tsconfig.json` untuk build bersih di Cloudflare Pages (Node 22–24 / Bun & React 19).
- Pembersihan aset legacy 914 KB dan *code-splitting* (`React.lazy` + `Suspense`) untuk pemuatan cepat di perangkat HP.
- Standarisasi kode pangan TKPI 3-digit & 4-digit (`panganku.org`), rumus resmi Vitamin A RAE, konversi matang per 100 g (*Yield & Retention Factor*), dan deteksi typo `QR001`/`QR0001`.
- Penambahan data resmi **Neraca Bahan Makanan (NBM) 2022–2024** dan **PPH 34 Provinsi** (Bapanas & BPS) beserta lencana keragaman pangan B2SA pada setiap resep.
- Optimasi Service Worker (`network-first` untuk HTML, tanpa cache `/api/*`, `stale-while-revalidate` untuk aset statis) + banner pembaruan ramah pengguna.

### v4.0 — Bangun Ulang PWA Ramah Orang Tua & UMKM (Offline-First)
- Migrasi arsitektur dari single-file HTML ke PWA modular (**React 19 + TypeScript + Tailwind CSS v4 + Vite + IndexedDB + Service Worker**).
- Peluncuran Dual-Mode UI (**Mode Mudah** & **Mode UMKM**), 140+ bahan TKPI 2020, 12 resep reformulasi lokal, **SAFETY_GUARD v1.2**, kalkulator BDD & HPP, *Batch Planner*, Mode Memasak (TTS + Multi-Timer + Wake Lock), Impor Resep 1-Klik, Web Share Target, Backup/Restore JSON, dan Cloudflare Pages Functions (`functions/api/`).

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

### 2. Konfigurasi Variabel Lingkungan (Multi-Provider AI Server-Side)
Salin `.env.example` menjadi `.env`. Seluruh fitur lokal, 140+ bahan TKPI, 12 resep, BDD/HPP, dan cetak label BPOM tetap berjalan **100% gratis & offline** tanpa kunci AI. Untuk mengaktifkan OCR foto kemasan/resep dan pencarian resep pintar, isi **salah satu** kunci penyedia AI berikut di server (termasuk penyedia bertier **gratis** seperti Google AI Studio Gemini, Groq, atau OpenRouter):
```bash
cp .env.example .env
```

```env
# Pilih SALAH SATU penyedia AI (otomatis terdeteksi di server / Cloudflare Pages):
GEMINI_API_KEY="KUNCI_GOOGLE_AI_STUDIO_GRATIS"
# OPENAI_API_KEY="sk-..."
# ANTHROPIC_API_KEY="sk-ant-..."
# OPENROUTER_API_KEY="sk-or-..."
# GROQ_API_KEY="gsk_..."
# AI_API_KEY=""          # Penyedia OpenAI-compatible kustom (DeepSeek, Mistral, Qwen, dll.)
# AI_BASE_URL=""         # Wajib https:// (mis. https://api.deepseek.com/v1)
# AI_PROVIDER="auto"     # auto | gemini | openai | anthropic | openrouter | groq | custom
# AI_MODEL=""            # Opsional: override nama model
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

## Deploy ke Cloudflare Pages (Gratis)

Proyek ini sudah dikonfigurasi untuk langsung di-deploy secara **gratis** ke **Cloudflare Pages**:
1. Hubungkan repositori GitHub ke Cloudflare Pages.
2. Gunakan pengaturan build berikut:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
3. **Aktifkan AI & OCR 100% Gratis Tanpa API Key** (pilih salah satu atau gunakan keduanya):
   - **OCR Foto Lokal Offline (Otomatis Aktif — Tanpa Pengaturan)**: Foto buku resep/screenshot dan foto label gizi kemasan langsung bekerja 100% gratis di browser pengguna menggunakan `Tesseract.js` tanpa API key maupun konfigurasi server.
   - **Cloudflare Workers AI Binding (100% Gratis 10.000 Neuron/Hari — Tanpa API Key)**: Buka proyek di Cloudflare Pages → **Settings → Functions → Bindings → Add → Workers AI**, isi **Variable name** = `AI`, simpan, lalu **Redeploy**. Cloudflare otomatis menjalankan model AI teks & vision bawaan tanpa kartu kredit.
   - **Opsional — Kunci AI Server-Side Multi-Provider**: Pada **Settings → Environment variables** (Secret), Anda juga bisa menambahkan salah satu kunci (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, atau `AI_API_KEY` + `AI_BASE_URL`). Kunci disimpan aman di sisi server Cloudflare (bukan di browser pengguna).
4. File `public/_redirects` sudah menyediakan fallback SPA (`/* /index.html 200`) untuk navigasi & Web Share Target.

---

## Rujukan Resmi & Catatan

- **TKPI 2020 Kemenkes RI** (`panganku.org`) — Tabel Komposisi Pangan Indonesia.
- **Permenkes RI No. 28 Tahun 2019** — Angka Kecukupan Gizi (AKG) yang Dianjurkan untuk Masyarakat Indonesia.
- **PerBPOM No. 10 Tahun 2026** — Pencantuman Informasi Nilai Gizi pada Label Pangan Olahan.
- **PerBPOM No. 31 Tahun 2018** — Label Pangan Olahan (Komposisi & 11 Alergen Wajib).
- **Bapanas & BPS RI (2022–2024)** — Neraca Bahan Makanan (NBM) dan Pola Pangan Harapan (PPH) 34 Provinsi.

> **Catatan:** Perhitungan gizi dan pratinjau label pada aplikasi ini merupakan estimasi berbasis basis data TKPI 2020 untuk edukasi keluarga, Posyandu, dan persiapan formulasi UMKM. Untuk pendaftaran resmi izin edar BPOM RI MD/ML, verifikasi akhir tetap mengacu pada hasil uji laboratorium terakreditasi atau kalkulasi resmi BPOM RI.
