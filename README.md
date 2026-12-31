# Project Undi

Web undian untuk event tahun baru: panitia membuat event, peserta absen lewat scan QR (isi NRP + nama), lalu panitia menjalankan undian dengan animasi **garapon** yang bisa mengeluarkan banyak pemenang sekaligus.

## Fitur & Aturan

- **Admin/panitia** (login 1 akun dari env): buat event, lihat QR & poster A4, buka/tutup absen, lihat & hapus peserta, jalankan undian, batalkan undian terakhir.
- **Peserta** (tanpa login): scan QR → buka `/e/<slug>` → isi NRP + nama.
- **1 NRP = 1 absen per event** (NRP dirapikan: trim + huruf besar, unik per event).
- **1 orang maksimal menang 1 kali** — pemenang keluar dari kolam undian, tetapi **daftar absen tidak dihapus** (status peserta berubah jadi "Pemenang Undian #n").
- **Sekali undian bisa keluar N pemenang** (1..sisa peserta). Hadiah tidak dicatat di sistem — panitia tentukan di tempat.
- **Animasi garapon**: popup → klik drum → berputar → bola keluar satu per satu (hitungan `x / N bola`) → bola terbuka otomatis satu per satu kiri→kanan menampilkan NRP + nama → tombol "Selesai".
- **Hanguskan pemenang yang tidak hadir**: di Riwayat Undian, panitia bisa menekan **Hanguskan** pada pemenang yang tidak hadir/dipanggil — kemenangannya hangus (tercatat di riwayat, tidak tampil ke publik, peserta tidak bisa ikut undian lagi) tanpa membatalkan undian, lalu menjalankan undian lagi untuk mengisi slot yang kosong. Bisa juga **Batalkan hangus** bila salah klik.
- **Anti-spoiler**: pemenang baru tampil di halaman publik setelah garapon selesai membuka semua bola (`revealed_at`).
- **Aman dari dobel**: klik drum membawa `requestId`; retry setelah koneksi putus mengembalikan undian yang sama (idempoten), bukan membuat undian baru.
- **Aturan popup**: semua popup tidak bisa ditutup dengan klik di luar area popup maupun Esc — hanya lewat tombol tutup/silang. Selama animasi garapon tidak ada tombol tutup.
- Satu layar: popup garapon tampil di halaman admin yang diproyeksikan dari laptop panitia.

## Stack

- [Next.js](https://nextjs.org) (App Router, TypeScript, Tailwind CSS)
- [Supabase](https://supabase.com) (Postgres; akses hanya dari server dengan `service_role` key, RLS aktif tanpa policy)
- Deploy: [Vercel](https://vercel.com)

## Setup Supabase

1. Buat project di [supabase.com](https://supabase.com) (atau pakai yang sudah ada).
2. Buka **SQL Editor**, jalankan file migrasi di `supabase/migrations/` **berurutan**:
   - `0001_init.sql` (skema tabel + fungsi undian `perform_draw` / `undo_last_draw`)
   - `0002_scale_checkin.sql` (fungsi `check_in` untuk absen atomik satu round-trip)
   - `0003_void_winner.sql` (kolom `voided_at` di `winners` untuk menghanguskan pemenang yang tidak hadir)
3. Buka **Project Settings → API**, catat:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY` (jangan pernah dibagikan/diekspos ke browser)

## Environment Variables

Salin `.env.example` menjadi `.env.local` (untuk lokal) dan isi di Vercel:

| Variabel | Keterangan |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key Supabase (rahasia, hanya server) |
| `ADMIN_USERNAME` | Username login admin (contoh `admin`) |
| `ADMIN_PASSWORD` | Password login admin — **ganti sebelum event**, jangan pakai `12345Admin` di produksi |
| `SESSION_SECRET` | String acak minimal 32 karakter untuk menandatangani cookie sesi admin |
| `NEXT_PUBLIC_APP_URL` | URL publik aplikasi (mis. `https://project-undi.vercel.app`), dipakai untuk QR & poster |

## Menjalankan Lokal

```bash
npm install
cp .env.example .env.local   # lalu isi nilainya
npm run dev
```

Buka `http://localhost:3000/admin` untuk masuk sebagai admin.

### Script

| Script | Fungsi |
|---|---|
| `npm run dev` | Jalankan server pengembangan |
| `npm run build` | Build produksi |
| `npm run start` | Jalankan hasil build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Cek TypeScript (`tsc --noEmit`) |
| `npm run test` | Unit & component test (Vitest; termasuk uji SQL dengan PGlite, tanpa database eksternal) |
| `npm run test:db` | Selftest integrasi terhadap Supabase asli (butuh `.env.local` berisi URL + service_role key, setelah migrasi dijalankan) |
| `npm run loadtest -- 7000 100` | Uji beban check-in ke Supabase asli: 7000 check-in dengan 100 pekerja paralel, cetak throughput & latensi, lalu bersihkan event uji |

## Deploy ke Vercel

1. Di dashboard Vercel: **Add New → Project → Import Git Repository** `gakalsel/Project_Undi`.
2. Tambahkan 6 environment variable di atas (Production & Preview).
3. Deploy.
4. Isi `NEXT_PUBLIC_APP_URL` dengan domain produksi (mis. `https://project-undi.vercel.app`), lalu redeploy.
5. Cek `/admin` (login) dan `/e/<slug>` di domain produksi.

## Panduan Panitia

1. **Login** di `/admin` (username + password dari env).
2. **Buat event**: isi nama, tanggal, lokasi/deskripsi (opsional) → tombol "Buat Event".
3. **QR & poster**: di dashboard event ada QR absen; tombol **Poster A4** membuka poster siap cetak (Ctrl+P → 1 halaman A4). Pasang QR/poster di lokasi.
4. **Peserta scan QR** → buka `/e/<slug>` → isi NRP + nama → "Absen". NRP yang sama tidak bisa absen dua kali di event yang sama.
5. **Mulai undian**: isi "Jumlah pemenang" → "Mulai Undian" → popup garapon muncul → klik drum → bola keluar → bola terbuka otomatis kiri→kanan → "Selesai".
6. **Riwayat undian**: tiap undian tercatat beserta pemenangnya. Tombol **Batalkan undian terakhir** mengembalikan pemenang undian terakhir ke kolam (daftar absen tetap utuh).
   - **Pemenang tidak hadir?** Klik **Hanguskan** pada namanya → kemenangannya hangus (status peserta jadi "Hangus", tidak tampil di halaman publik, tidak bisa ikut undian lagi) dan slotnya bisa diundi ulang dengan mengisi jumlah pemenang di panel Undian lalu "Mulai Undian". Salah hanguskan? Klik **Batalkan hangus**.
7. **Tandai sudah ditampilkan**: undian yang belum selesai ditampilkan (mis. tab tertutup di tengah animasi) berstatus "Belum ditampilkan" dan bisa ditandai manual agar muncul di halaman publik.
8. **Tutup absen**: tombol "Tutup Absen" menolak absen baru; "Buka Absen" mengaktifkannya lagi.
9. Peserta bisa melihat daftar pemenang di tab **Pemenang** pada `/e/<slug>` (hanya undian yang sudah ditampilkan).

## Skalabilitas untuk Ribuan Peserta Serentak (mis. 7000)

- **Halaman publik `/e/[slug]` di-cache ISR 30 detik di CDN** — ribuan scan QR bersamaan dilayani HTML statis tanpa menyentuh server/database. Perubahan yang terlihat peserta (buka/tutup absen, pemenang ditampilkan, undo) langsung meng-invalidate cache lewat `revalidatePath('/e/<slug>')` dari aksi admin. Absen baru tidak meng-invalidate halaman (daftar pemenang tidak berubah).
- **Check-in = satu round-trip database** lewat RPC `check_in(slug, nrp, nama)` (migrasi `0002_scale_checkin.sql`): cek event ada, cek absen dibuka, insert peserta, dan deteksi NRP duplikat dijalankan atomik di Postgres (`for share` menahan toggle admin sesaat, tanpa saling memblokir antar check-in).
- **Form absen retry otomatis** (maks 3 percobaan, backoff 400 ms lalu 800 ms + jitter) untuk error jaringan/server sibuk; input & tombol terkunci selama memproses sehingga tidak ada kiriman ganda.
- **Dashboard admin hemat**: daftar peserta dipaginasi 50/halaman + pencarian NRP/nama (tidak menarik seluruh peserta; PostgREST membatasi 1000 baris per query), jumlah peserta/pemenang memakai `count: exact`, dan query awal dashboard berjalan paralel.
- **Saran operasional**: samakan region **Vercel Functions** (Project Settings → Functions → Region) dengan region project Supabase (Supabase → Project Settings → General → Region) untuk menekan latensi; buka halaman QR sekali sebelum acara agar cache ISR sudah hangat; uji beban dengan `npm run loadtest -- 7000 100`.

## Catatan Keamanan

- Hanya admin yang login; peserta tidak perlu login. Semua aksi admin memeriksa sesi di server.
- `SUPABASE_SERVICE_ROLE_KEY` hanya dipakai di server (tidak pernah dikirim ke browser). Tabel memakai RLS tanpa policy; `anon`/`authenticated` tidak punya akses tabel maupun fungsi undian.
- Ganti `ADMIN_PASSWORD` dan `SESSION_SECRET` sebelum event; keduanya bisa diganti lewat env Vercel tanpa mengubah kode.
