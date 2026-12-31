# Project Undi — Dokumen Desain

- Tanggal: 31 Desember 2026
- Repo: `https://github.com/gakalsel/Project_Undi` (private, branch `main`)
- Deploy: Vercel (Next.js) + Supabase (Postgres)
- Status: disetujui 31 Desember 2026

## 1. Tujuan & Konteks

Web undian untuk event tahun baru. Panitia membuat **event**, peserta **absen** dengan scan QR (isi NRP + nama), lalu panitia menjalankan **gacha** dengan animasi **garapon** (drum undian ala festival Jepang) yang bisa mengeluarkan banyak pemenang sekaligus. Hadiah ditentukan panitia di tempat, jadi tidak dicatat di sistem.

## 2. Peran & Aturan yang Disepakati

| Peran | Login? | Yang bisa dilakukan |
|---|---|---|
| Admin / panitia | Ya — 1 akun (`ADMIN_USERNAME` + `ADMIN_PASSWORD` dari env) | Buat event, lihat QR & poster, buka/tutup absen, lihat & hapus peserta, jalankan gacha, batalkan gacha terakhir |
| Peserta | Tidak | Buka `/e/<slug>` dari QR → isi NRP + nama → absen; lihat daftar pemenang |

Aturan undian & absen yang disepakati:

- **1 NRP = 1 absen per event** (satu nama per NRP per event).
- **1 orang maksimal menang 1 kali** — pemenang keluar dari kolam.
- **Sekali gacha bisa keluar N pemenang** (panitia isi jumlahnya, mis. 10 atau lebih).
- Hadiah **tidak** ditempel/disimpan di sistem.
- **Hanya admin yang login**; peserta tidak perlu login.
- **Satu layar (Opsi A)**: proyektor tersambung ke laptop panitia; halaman undian di laptop itu yang tampil fullscreen, termasuk popup garapon. Tidak ada sinkronisasi layar kedua.

### Alur garapon (disepakati)

1. Di halaman undian, panitia isi **jumlah pemenang**, lalu tekan **"Mulai Undian"**.
2. Muncul **popup garapon**.
3. **Klik drum garapon** → drum berputar → bola keluar satu per satu dari corong sejumlah yang diminta.
4. Layar menampilkan **hitungan bola** (mis. `4 / 10 bola`); semua bola terlihat.
5. Bola **terbuka otomatis satu per satu dari paling kiri sampai habis** → menampilkan **NRP + nama** satu per satu (tidak perlu diklik).
6. Setelah semua terbuka → selesai, muncul tombol tutup; hasil sudah tersimpan dan tampil di riwayat gacha.

## 3. Goals, Non-Goals, Anti-Goals

**Goals**

- Panitia bisa membuat event (nama, tanggal, dll) dan langsung mendapat QR + poster A4.
- Peserta bisa absen dari HP tanpa login, cepat, dan tidak bisa absen dua kali.
- Gacha adil (acak di server, aman dari dobel menang / dobel klik) dan dramatis (animasi garapon + suara).
- Tersimpan andal di Supabase, jalan di Vercel.

**Non-Goals**

- Akun peserta, login peserta, atau akun Supabase Auth.
- Pencatatan hadiah / pemetaan hadiah ke pemenang.
- Sinkronisasi dua layar / layar panggung realtime.
- Edit detail event setelah dibuat, import CSV, tambah peserta manual, multi-admin.
- Pembatasan perangkat/IP untuk absen.

**Anti-Goals**

- Peserta bisa menang dua kali, atau jumlah pemenang melebihi jumlah bola yang keluar.
- Panitia salah klik lalu tidak bisa membatalkan gacha terakhir.
- Aplikasi butuh koneksi realtime agar animasi jalan.

## 4. Pendekatan yang Dipilih

| Keputusan | Dipilih | Alternatif yang ditolak | Alasan |
|---|---|---|---|
| Login admin | 1 akun admin dari env (`admin` / `12345Admin` untuk sementara), sesi cookie bertanda tangan | Supabase Auth (email+password per panitia) | Paling simpel, tanpa akun/email; event sekali pakai |
| Layar | Satu layar — popup garapon di halaman admin, diproyeksikan | Dua layar + Supabase Realtime | Paling andal di hari-H |
| Animasi garapon | Elemen DOM + SVG/CSS + state React, suara disintesis Web Audio API | Canvas / video / library animasi berat | Bola bisa berubah jadi kartu pemenang, ukuran ikut jumlah bola, tanpa aset video |
| Akses database | Hanya server (Next.js Server Components / Server Actions) memakai `service_role` key; RLS aktif tanpa policy | Anon key + policy RLS publik | Permukaan serangan kecil; logika undian di SQL function atomik |
| Stack | Next.js (App Router) + TypeScript + Tailwind CSS + `@supabase/supabase-js` + `qrcode` | — | Sesuai Vercel + Supabase, QR bisa dibuat server-side |

## 5. Desain Teknis

### 5.1 Skema Database (`supabase/migrations/0001_init.sql`)

```sql
create table events (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  event_date date not null,
  location text,
  description text,
  slug text not null unique,
  checkin_open boolean not null default true,
  created_at timestamptz not null default now()
);

create table participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  nrp text not null check (char_length(nrp) between 3 and 30),
  name text not null check (char_length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (event_id, nrp)
);

create table draws (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  draw_number int not null,
  winner_count int not null check (winner_count > 0),
  request_id uuid not null unique,   -- idempotensi: token dari client per percobaan gacha
  revealed_at timestamptz,           -- null = belum ditampilkan di garapon (belum tampil ke publik)
  created_at timestamptz not null default now(),
  unique (event_id, draw_number)
);

create table winners (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  draw_id uuid not null references draws(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete restrict,
  position int not null check (position > 0),
  created_at timestamptz not null default now(),
  unique (participant_id),          -- 1 orang maksimal menang 1 kali
  unique (draw_id, position)        -- urutan bola/pemenang dalam gacha
);

alter table events enable row level security;
alter table participants enable row level security;
alter table draws enable row level security;
alter table winners enable row level security;
-- Tidak ada policy: semua akses lewat service role dari server.
-- Cabut juga hak akses tabel dari anon/authenticated (defense in depth).
```

### 5.2 Fungsi SQL Atomik

`perform_draw(p_event_id uuid, p_count int, p_request_id uuid)` — `security definer`:

1. Validasi `p_count` (1..1000), kunci baris event (`for update`) → gacha untuk event yang sama antre, tidak bisa balapan.
2. **Idempotensi**: jika sudah ada draw dengan `request_id = p_request_id` → langsung return pemenang draw itu (retry setelah koneksi putus tidak membuat draw baru dan tidak menghabiskan kolam lagi).
3. Hitung sisa peserta yang belum pernah menang; jika `p_count > sisa` → `raise exception 'NOT_ENOUGH_PARTICIPANTS'` (tidak ada data yang ditulis).
4. `draw_number = max(draw_number) + 1` untuk event tsb; insert ke `draws` (`request_id` diisi, `revealed_at` = null).
5. Insert `p_count` peserta acak yang belum menang ke `winners`, `position` = 1..N sesuai urutan acak (`row_number() over (order by random())`).
6. Return tabel: `draw_id, draw_number, position, participant_id, nrp, name` urut `position`.

`mark_draw_revealed(draw_id)` — bukan fungsi SQL terpisah; server action admin meng-update `draws.revealed_at = now()` hanya jika masih null (draw yang sudah dihapus/undo → 0 baris ter-update, bukan error).

`undo_last_draw(p_event_id uuid)`:

1. Kunci baris event.
2. Ambil draw dengan `draw_number` terbesar; jika tidak ada → `'NO_DRAW_TO_UNDO'`.
3. Hapus draw tsb → `winners` ikut terhapus (cascade) → peserta kembali ke kolam. Return `draw_number` yang dihapus. Boleh dilakukan kapan saja, termasuk untuk draw yang belum `revealed_at`-nya terisi.

Hak eksekusi: `revoke execute ... from public, anon, authenticated; grant execute ... to service_role;`.

### 5.3 Auth Admin

- `POST` login (server action) → bandingkan `ADMIN_USERNAME` & `ADMIN_PASSWORD` (pakai `crypto.timingSafeEqual`) → set cookie `undian_admin_session` = `payload.exp.signature` (HMAC-SHA256 dengan `SESSION_SECRET`), `httpOnly`, `SameSite=Lax`, `Secure` di production, `maxAge` 12 jam.
- Verifikasi sesi di layout server untuk route `/admin/(protected)` dan di **setiap** server action admin. Tidak ada middleware Edge.
- Logout menghapus cookie.
- Jika belum login → redirect `/admin/login`.

Env yang dibutuhkan (`.env.example` + Vercel):

```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_USERNAME=admin
ADMIN_PASSWORD=12345Admin        # ganti sebelum hari-H
SESSION_SECRET=<acak 32+ byte>
NEXT_PUBLIC_APP_URL=https://<domain-vercel>
```

> Catatan keamanan: `12345Admin` lemah dan halaman undian bisa diakses publik. Ganti lewat env Vercel sebelum event; tidak perlu ubah kode.

### 5.4 Rute & Halaman

```
/                              → redirect ke /admin
/admin/login                   → form username + password
/admin                         → daftar event + form "Buat Event" (butuh sesi)
/admin/events/[id]             → dashboard event: QR, statistik, panel gacha,
                                 riwayat gacha, tabel peserta (butuh sesi)
/admin/events/[id]/poster      → poster A4 siap cetak (QR + nama event + petunjuk)
/e/[slug]                      → halaman peserta (publik): tab "Absen" | "Pemenang"
```

**Halaman publik `/e/[slug]`**

- Header: nama event, tanggal (format Indonesia, mis. "31 Desember 2026"), lokasi & deskripsi bila ada.
- Tab **Absen** (default): form NRP + Nama; tombol "Absen".
  - Sukses → panel "Absen berhasil!" menampilkan NRP + nama.
  - NRP sudah terdaftar → pesan "NRP <nrp> sudah absen di event ini."
  - Absen ditutup (`checkin_open = false`) → "Absen untuk event ini sudah ditutup."
  - NRP dinormalisasi: `trim` + huruf besar. Validasi: NRP 3–30 karakter alfanumerik/tanda hubung; Nama 1–100 karakter.
- Tab **Pemenang**: daftar per gacha ("Gacha #1 · 10 pemenang") berisi `#urutan · NRP · Nama`, **hanya draw dengan `revealed_at` terisi** (anti-spoiler: pemenang baru muncul setelah garapon selesai membuka semua bola). Kosong → "Belum ada pemenang."

**Dashboard event `/admin/events/[id]`**

- Tombol **Buka/Tutup Absen** (toggle `checkin_open`).
- **QR**: gambar QR ke `NEXT_PUBLIC_APP_URL + /e/<slug>` (fallback: origin request), URL yang bisa dicopy, link "Poster A4".
- **Statistik**: jumlah peserta, jumlah pemenang, sisa di kolam.
- **Panel gacha**: input angka "Jumlah pemenang" (min 1, max sisa), tombol **"Mulai Undian"** — nonaktif jika sisa 0 atau jumlah tidak valid, dengan pesan sisa peserta. Membuka `GaraponModal`.
- **Riwayat gacha**: kartu per gacha (nomor, waktu, jumlah, daftar pemenang berurutan). Gacha yang belum ditampilkan (`revealed_at` null, mis. tab ditutup di tengah animasi) diberi badge **"Belum ditampilkan"** + tombol **"Tandai sudah ditampilkan"**. Gacha terakhir punya tombol **"Batalkan gacha terakhir"** dengan dialog konfirmasi.
- **Tabel peserta**: NRP, Nama, waktu absen, status (Peserta / Pemenang Gacha #x). Tombol **Hapus** hanya untuk yang belum menang, dengan konfirmasi.

### 5.5 Garapon — State Machine (`GaraponModal`, client component)

Props: `eventId`, `count`, `onClose()`.

| Phase | Isi |
|---|---|
| `ready` | Overlay fullscreen; drum garapon SVG/CSS di tengah; tulisan "Klik garapon untuk memutar"; badge "N pemenang"; tombol mute |
| `spinning` | Klik drum → panggil server action `performDraw(eventId, count, requestId)`; drum berputar (CSS rotate, ±3,5 dtk) dengan suara ratchet |
| `ejecting` | Bola keluar dari corong satu per satu tiap ±300 ms (N ≤ 30) atau ±150 ms (N > 30) sambil memantul ke slot grid; hitungan `x / N bola` |
| `revealing` | Setelah semua bola keluar + jeda ±700 ms, bola terbuka otomatis berurutan **kiri → kanan, atas → bawah** (sesuai `position` 1..N); bola berubah jadi kartu `#urutan · NRP · Nama` |
| `done` | Semua terbuka; panggil `markDrawRevealed(drawId)` (publik baru bisa melihat); konfeti + fanfare; tombol **"Selesai"** → tutup popup + `router.refresh()` |
| `error` | Gagal dari server (mis. `NOT_ENOUGH_PARTICIPANTS`) → pesan bahasa Indonesia, tombol "Tutup", tanpa animasi |

Detail:

- **Grid bola**: `N` bola disusun grid `auto-fill` yang membungkus ke baris berikutnya; ukuran bola & font mengecil mengikuti `N`. Untuk N ≤ 30 muat satu layar proyektor tanpa scroll; untuk N > 30 kartu diperkecil dan area grid menggulir otomatis mengikuti bola yang sedang dibuka. Input jumlah pemenang dibatasi 1..sisa peserta (realistis event ini ≤ 90 karena total hadiah 90).
- **Kecepatan reveal**: N ≤ 12 → 1,2 dtk/bola; N 13–30 → 0,7 dtk/bola; N > 30 → 0,4 dtk/bola.
- **Hasil sudah tersimpan** saat `performDraw` sukses (tidak menunggu animasi selesai), tetapi **belum tampil ke publik** sampai `markDrawRevealed` dipanggil di fase `done` (atau panitia menekan "Tandai sudah ditampilkan" di riwayat). Kalau tab ditutup di tengah animasi, riwayat admin tetap benar dan draw berstatus "Belum ditampilkan".
- **Idempotensi & retry**: `requestId` (UUID dari `crypto.randomUUID()`) dibuat sekali saat drum diklik dan disimpan di state modal. Kalau panggilan gagal karena koneksi (bukan error validasi), modal masuk `error` dengan tombol **"Coba lagi"** yang memanggil ulang dengan `requestId` yang sama → server mengembalikan draw yang sudah ada, tidak membuat draw kedua.
- **Popup tidak bisa ditutup** (tanpa X, Esc, klik backdrop) selama `spinning`, `ejecting`, `revealing`; di `done` hanya bisa ditutup lewat tombol **"Selesai"**, di `error` hanya lewat tombol **"Tutup"**. Tab lain yang melakukan undo saat animasi berjalan: `markDrawRevealed` tidak error (0 baris), dan setelah modal ditutup halaman di-refresh.
- **Suara** (Web Audio API, tanpa file): ratchet saat berputar, "pop" tiap bola keluar, "ding" tiap bola terbuka, fanfare di akhir. AudioContext dibuat saat klik drum (kebijakan autoplay browser). Tombol mute disimpan di `localStorage` (`undian:muted`).
- **`prefers-reduced-motion`**: durasi spin & jeda dipersingkat.
- **Konkurensi**: dua tab admin tidak bisa menjalankan gacha bersamaan untuk event yang sama (kunci baris di `perform_draw`); permintaan kedua akan melihat sisa kolam terbaru.
- **Timer** dibersihkan saat unmount.

### 5.6 Aksi Server

| Aksi | Pemanggil | Catatan |
|---|---|---|
| `login` / `logout` | `/admin/login` | cek env, set/hapus cookie |
| `createEvent(name, eventDate, location?, description?)` | `/admin` | slug = `slugify(name) + '-' + 4 karakter acak`; redirect ke dashboard |
| `toggleCheckin(eventId, open)` | dashboard | |
| `checkIn(slug, nrp, name)` | `/e/[slug]` | publik; validasi + normalisasi; unique violation → pesan duplikat; tolak jika `checkin_open = false` |
| `performDraw(eventId, count, requestId)` | `GaraponModal` | wajib sesi admin; panggil RPC `perform_draw`; map error ke pesan Indonesia; idempoten per `requestId` |
| `markDrawRevealed(drawId)` | `GaraponModal` (fase `done`) / tombol di riwayat | wajib sesi admin; set `revealed_at = now()` bila masih null |
| `undoLastDraw(eventId)` | dashboard | wajib sesi admin; RPC `undo_last_draw`; refresh |
| `deleteParticipant(participantId)` | dashboard | wajib sesi admin; tolak jika peserta sudah menang |

Semua akses DB lewat `lib/supabase.ts` (`server-only`, service role key, `persistSession: false`).

### 5.7 Aturan Umum Popup (wajib untuk semua popup)

Berlaku untuk **semua** popup/modal: popup garapon, dialog konfirmasi (batalkan gacha, hapus peserta), dan popup lain yang ditambahkan nanti.

- Popup **tidak bisa ditutup dengan klik di luar area popup** (backdrop) dan **tidak bisa ditutup dengan tombol Esc**.
- Popup **hanya bisa ditutup lewat tombol silang (X) atau tombol tutup di dalam popup** (mis. "Batal", "Tutup", "Selesai").
- Pengecualian: selama animasi garapon berjalan (`spinning`, `ejecting`, `revealing`), tombol tutup/silang tidak ditampilkan sama sekali — tombol baru muncul di fase `done` ("Selesai") atau `error` ("Tutup"/"Coba lagi").
- Implementasi: satu komponen `Modal` bersama (`components/Modal.tsx`) yang mengabaikan klik backdrop dan Esc; fokus keyboard terkunci di dalam popup.

### 5.8 Struktur Proyek

```
app/
  layout.tsx, globals.css, page.tsx
  e/[slug]/page.tsx
  admin/login/page.tsx
  admin/(protected)/layout.tsx
  admin/(protected)/page.tsx
  admin/(protected)/events/[id]/page.tsx
  admin/(protected)/events/[id]/poster/page.tsx
  actions/*.ts
components/
  GaraponModal.tsx, CheckInForm.tsx, EventTabs.tsx,
  DrawPanel.tsx, ParticipantsTable.tsx, ToggleCheckin.tsx, ...
lib/
  supabase.ts, auth.ts, qr.ts, format.ts, types.ts, constants.ts
supabase/migrations/0001_init.sql
docs/superpowers/specs/2026-12-31-project-undian-design.md
```

### 5.9 Deployment & Setup

1. Buat project Supabase → jalankan `supabase/migrations/0001_init.sql` di SQL Editor.
2. Isi env lokal di `.env.local` (dari `.env.example`).
3. Import repo `gakalsel/Project_Undi` di Vercel → set env yang sama → deploy.
4. Ganti `ADMIN_PASSWORD` sebelum hari-H. README berisi langkah-langkah ini.

## 6. Keputusan yang Saya Ambil (bisa dikoreksi)

- Field event: **nama** (wajib), **tanggal** (wajib, date), **lokasi** (opsional), **deskripsi** (opsional). Event tidak bisa diedit setelah dibuat.
- Slug: `slugify(nama)-xxxx` (4 karakter acak).
- Sesi admin berlaku 12 jam.
- Hapus peserta hanya yang belum menang; batalkan hanya gacha terakhir.
- Suara disintesis Web Audio (tanpa aset audio), ada tombol mute.
- Waktu reveal bertingkat: N ≤ 12 → 1,2 dtk/bola; N 13–30 → 0,7 dtk/bola; N > 30 → 0,4 dtk/bola. Bola keluar ±300 ms (N ≤ 30) atau ±150 ms (N > 30); spin ±3,5 dtk.
- Urutan bola = `winners.position`; reveal kiri→kanan, atas→bawah.
- Bahasa UI: Indonesia.
- Halaman `/` redirect ke `/admin`.
- **Anti-spoiler**: draw tersimpan saat drum diklik tetapi publik baru melihat pemenangnya setelah garapon selesai (`revealed_at` diisi di fase `done`; panitia bisa menandai manual dari riwayat bila tab tertutup).
- **Idempotensi gacha**: setiap klik drum membawa `requestId` (UUID); retry dengan `requestId` sama mengembalikan draw yang sama, tidak membuat draw baru.
- **Aturan semua popup**: tidak bisa ditutup dengan klik di luar area popup maupun Esc — hanya lewat tombol silang (X) atau tombol tutup di dalam popup. Selama animasi garapon berjalan tombol tutup tidak ditampilkan (muncul di `done`/`error`). Undo dari tab lain saat animasi berjalan tidak membuat error; halaman refresh setelah modal ditutup.
- **Batas jumlah pemenang** di UI: 1..sisa peserta (maks 1000 di SQL function); tata letak & kecepatan menyesuaikan jumlah bola (lihat 5.5).

## 7. Kriteria Selesai (Acceptance)

- [ ] Login admin dengan kredensial env berhasil; kredensial salah ditolak; logout menghapus sesi; halaman admin redirect ke login bila belum masuk.
- [ ] Admin bisa membuat event; slug unik; QR mengarah ke `/e/<slug>`; poster A4 bisa dicetak.
- [ ] Peserta bisa absen tanpa login; NRP dinormalisasi; NRP sama di event yang sama ditolak; NRP sama di event berbeda boleh; absen ditolak saat ditutup.
- [ ] `perform_draw`: memilih N peserta berbeda yang belum menang secara acak, atomik, dan tidak mungkin membuat satu orang menang dua kali; N > sisa → error tanpa menulis data.
- [ ] Popup garapon: klik drum → berputar → N bola keluar satu per satu dengan hitungan → bola terbuka otomatis satu per satu kiri→kanan menampilkan NRP + nama → tombol Selesai → riwayat & statistik ter-update.
- [ ] Batalkan gacha terakhir mengembalikan pemenang ke kolam; gacha sebelumnya tidak bisa dibatalkan.
- [ ] Hapus peserta non-pemenang berfungsi; peserta yang sudah menang tidak bisa dihapus.
- [ ] Halaman publik menampilkan daftar pemenang per gacha, hanya dari draw yang sudah `revealed_at`; draw yang belum ditampilkan muncul sebagai "Belum ditampilkan" di riwayat admin dan bisa ditandai manual.
- [ ] Retry `performDraw` dengan `requestId` yang sama tidak membuat draw kedua; tombol "Coba lagi" muncul saat error koneksi.
- [ ] Semua popup (garapon, konfirmasi batalkan gacha, konfirmasi hapus peserta) tidak bisa ditutup dengan klik backdrop atau Esc — hanya lewat tombol silang/tombol tutup; selama animasi garapon tidak ada tombol tutup sama sekali.
- [ ] Popup garapon tetap terbaca untuk N besar (mis. 30–90 bola): grid menyesuaikan dan kecepatan reveal mengikuti tier di 5.5.
- [ ] Build & deploy Vercel sukses; README memuat langkah setup Supabase + env.
