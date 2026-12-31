# Project Undi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web undian event tahun baru: panitia membuat event, peserta absen lewat QR (NRP + nama), panitia menjalankan gacha dengan animasi garapon multi-pemenang, dideploy di Vercel dengan database Supabase.

**Architecture:** Next.js App Router (TypeScript) — Server Components untuk baca data, Server Actions untuk semua mutasi, Supabase Postgres diakses hanya dari server dengan `service_role` key (RLS aktif tanpa policy). Undian dijalankan dua SQL function atomik (`perform_draw`, `undo_last_draw`). Halaman admin dilindungi cookie sesi HMAC dari env; halaman peserta publik di `/e/[slug]`. Animasi garapon adalah client component (DOM + CSS + Web Audio).

**Tech Stack:** Next.js terbaru (create-next-app) + TypeScript + Tailwind CSS, `@supabase/supabase-js`, `qrcode`, Vitest + @testing-library/react + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-31-project-undian-design.md`

## Global Constraints

- Bahasa UI dan semua pesan ke pengguna: **Indonesia**. Nama file/fungsi/tipe: Inggris.
- Hanya admin yang login (1 akun dari env `ADMIN_USERNAME`/`ADMIN_PASSWORD`). Peserta tidak login. Tidak ada Supabase Auth.
- Semua akses DB lewat server (`SUPABASE_SERVICE_ROLE_KEY`), tidak pernah dari browser. RLS aktif tanpa policy; `anon`/`authenticated` tidak punya akses tabel maupun execute function.
- Next.js 15+/16: `params` adalah `Promise` (`const { id } = await params`); `cookies()`/`headers()` async; `import 'server-only'` untuk modul khusus server.
- Aturan undian: 1 NRP = 1 absen per event (NRP dinormalisasi trim + uppercase); 1 peserta maksimal menang 1 kali; pemenang **tidak** dihapus dari `participants`; jumlah pemenang per gacha 1..sisa; hadiah tidak dicatat di sistem.
- Semua popup: **tidak bisa** ditutup oleh klik backdrop atau Esc — hanya tombol silang/tombol tutup di dalam popup. Selama animasi garapon (`spinning`/`ejecting`/`revealing`) tidak ada tombol tutup sama sekali.
- Garapon: klik drum → berputar ±3500 ms → bola keluar satu per satu (300 ms untuk N ≤ 30, 150 ms untuk N > 30) → hitungan `x / N bola` → jeda 700 ms → bola terbuka otomatis satu per satu kiri→kanan, atas→bawah sesuai `winners.position` (interval 1200 ms untuk N ≤ 12, 700 ms untuk 13–30, 400 ms untuk N > 30) → `markDrawRevealed` → tombol "Selesai".
- Draw idempoten per `requestId` UUID dari client; retry memakai `requestId` yang sama.
- Halaman publik hanya menampilkan pemenang dari draw dengan `revealed_at` terisi.
- Env: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_URL`.
- Pesan error persis: login `'Username atau password salah.'`; absen duplikat `` `NRP ${nrp} sudah absen di event ini.` ``; absen ditutup `'Absen untuk event ini sudah ditutup.'`; event hilang `'Event tidak ditemukan.'`; generik `'Terjadi kesalahan. Coba lagi.'`.

## Review Focus

1. **Retry setelah koneksi putus / respons hilang** — `perform_draw` dipanggil lagi dengan `request_id` sama harus mengembalikan draw yang sama (bukan draw baru, bukan `NOT_ENOUGH_PARTICIPANTS` walau kolam sudah tipis) → test di Task 2 dan test retry di Task 10.
2. **Undo saat animasi / dari tab lain** — `markDrawRevealedAction` untuk draw yang sudah dihapus tetap `{ ok: true }` dan modal tetap selesai tanpa crash → test di Task 10.
3. **N besar (30–90 bola)** — helper timing mengikuti tier dan urutan reveal mengikuti `position` → test di Task 3 dan test N=14 di Task 10.
4. **Input aneh saat absen** — NRP `' a12-b '` → `'A12-B'`, NRP dengan spasi tengah/terlalu pendek/kepanjangan, nama kosong; NRP sama di event sama ditolak tapi di event lain boleh → test di Task 3 dan `db-selftest` (e) di Task 2.
5. **Popup tidak bisa ditutup sembarangan** — backdrop & Esc tidak memanggil `onClose`; garapon tanpa tombol tutup selama animasi → test di Task 8 dan Task 10.

---

### Task 1: Scaffold Next.js + Tailwind + Vitest

**Files:**
- Create: `package.json`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `vitest.config.ts`, `vitest.setup.ts`, `.env.example`, `.gitignore` (dari create-next-app, pastikan `.env.example` tidak ter-ignore)

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:db`; path alias `@/*` → root; `.env.example` berisi 6 variabel env (lihat Global Constraints).

- [ ] **Step 1: Scaffold di root repo (folder `docs/` dan `.git` sudah ada)**

Run: `npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes`
Expected: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `tsconfig.json`, `next.config.*`, `postcss.config.*` dibuat; `npm run build` sukses.

- [ ] **Step 2: Install dependency**

Run: `npm install @supabase/supabase-js qrcode`
Run: `npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @types/qrcode`

- [ ] **Step 3: Scripts `package.json`**

Tambahkan: `"typecheck": "tsc --noEmit"`, `"test": "vitest run"`, `"test:db": "node --env-file=.env.local scripts/db-selftest.mjs"`.

- [ ] **Step 4: Konfigurasi Vitest**

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['{lib,components,app}/**/*.test.{ts,tsx}'],
  },
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
})
```

`vitest.setup.ts`: `import '@testing-library/jest-dom/vitest'`. Test yang butuh DOM memakai docblock `// @vitest-environment jsdom` di baris pertama file test.

- [ ] **Step 5: `.env.example` & root layout**

`.env.example`:

```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ADMIN_USERNAME=admin
ADMIN_PASSWORD=12345Admin
SESSION_SECRET=ganti-dengan-string-acak-minimal-32-karakter
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

Pastikan `.gitignore` tidak mengabaikan `.env.example` (tambah `!.env.example` bila perlu).
`app/layout.tsx`: `<html lang="id">`, metadata title `"Project Undi"`.
`app/page.tsx`: `import { redirect } from 'next/navigation'; export default function Home() { redirect('/admin') }`.

- [ ] **Step 6: Verifikasi & commit**

Run: `npm run typecheck` lalu `npm run build` — keduanya sukses.
Run: `git add -A && git commit -m "chore: scaffold Next.js app with Tailwind, Supabase client, and Vitest"`.

---

### Task 2: Supabase migration + DB selftest

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `scripts/db-selftest.mjs`
- Test: `scripts/db-selftest.mjs` (integration, butuh env Supabase)

**Interfaces:**
- Produces tables `events(id, name, event_date date, location, description, slug unique, checkin_open bool default true, created_at)`, `participants(id, event_id, nrp, name, created_at, unique(event_id, nrp))`, `draws(id, event_id, draw_number, winner_count, request_id uuid unique, revealed_at timestamptz null, created_at, unique(event_id, draw_number))`, `winners(id, event_id, draw_id, participant_id, position, created_at, unique(participant_id), unique(draw_id, position))`. Check constraints seperti spec §5.1 (name 1..120 trim; nrp 3..30; participant name 1..100 trim; winner_count > 0; position > 0).
- Produces RPC:
  - `perform_draw(p_event_id uuid, p_count int, p_request_id uuid) returns table (draw_id uuid, draw_number int, position int, participant_id uuid, nrp text, name text)` — `security definer`, `set search_path = public`.
  - `undo_last_draw(p_event_id uuid) returns int` — `security definer`, `set search_path = public`.
- Kode error SQL persis: `INVALID_COUNT`, `EVENT_NOT_FOUND`, `NOT_ENOUGH_PARTICIPANTS`, `NO_DRAW_TO_UNDO` (raise exception dengan teks itu saja).

- [ ] **Step 1: Tulis `supabase/migrations/0001_init.sql`**

Isi: 4 tabel + constraint di atas; `alter table ... enable row level security` untuk keempat tabel (tanpa policy); lalu:

```sql
revoke all on table events, participants, draws, winners from anon, authenticated;
grant all on table events, participants, draws, winners to service_role;
revoke execute on function perform_draw(uuid, int, uuid) from public, anon, authenticated;
grant execute on function perform_draw(uuid, int, uuid) to service_role;
revoke execute on function undo_last_draw(uuid) from public, anon, authenticated;
grant execute on function undo_last_draw(uuid) to service_role;
```

`perform_draw` urutan logika:
1. `p_count is null or p_count < 1 or p_count > 1000` → `raise exception 'INVALID_COUNT'`.
2. `perform 1 from events where id = p_event_id for update; if not found then raise exception 'EVENT_NOT_FOUND'; end if;`
3. **Idempotensi dulu** (sebelum hitung sisa): `select id, draw_number into v_draw_id, v_draw_number from draws where event_id = p_event_id and request_id = p_request_id;` jika ada → `return query` pemenang draw itu (join `participants`, order `w.position`) dan `return`.
4. Hitung eligible = peserta event yang `not exists (select 1 from winners w where w.participant_id = p.id)`; jika `p_count > eligible` → `raise exception 'NOT_ENOUGH_PARTICIPANTS'`.
5. `v_draw_number = coalesce(max(draw_number),0)+1` untuk event; insert `draws(event_id, draw_number, winner_count, request_id)` returning id.
6. Insert `winners(event_id, draw_id, participant_id, position)`: subquery `select p.id, random() as r from participants p where p.event_id = p_event_id and not exists (select 1 from winners w where w.participant_id = p.id) order by r limit p_count`, lalu `row_number() over (order by q.r, q.id)` sebagai `position`.
7. `return query` kolom `v_draw_id, v_draw_number, w.position, p.id, p.nrp, p.name` join `participants` order `w.position`.

`undo_last_draw` urutan logika: kunci event (`for update`, tidak ada → `EVENT_NOT_FOUND`); ambil draw dengan `draw_number` terbesar untuk event (tidak ada → `raise exception 'NO_DRAW_TO_UNDO'`); `delete from draws where id = v_draw_id` (winners cascade); `return v_draw_number`.

- [ ] **Step 2: Tulis `scripts/db-selftest.mjs`**

Struktur: `createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })`; helper `check(name, cond)` mencetak `PASS: name` / `FAIL: name` dan menghitung `failed`. Buat `event` uji (slug unik `selftest-<random>`, `event_date '2026-12-31'`) + `event2`; 25 peserta di event uji (NRP unik `T-01`..`T-25`). Assertions:
- a. `perform_draw(event, 10, req1)` → 10 baris, `draw_number` 1, `position` = 1..10 unik, `participant_id` unik semua.
- b. panggil lagi `perform_draw(event, 10, req1)` → `draw_id` sama, himpunan `participant_id` sama; jumlah baris `draws` untuk event tetap 1.
- c. `perform_draw(event, 20, req2)` → `error.message` mengandung `NOT_ENOUGH_PARTICIPANTS`; jumlah `draws` tetap 1.
- d. `perform_draw(event, 5, req3)` → 5 baris, `draw_number` 2, tidak ada `participant_id` yang sama dengan 10 pemenang pertama.
- e. insert peserta NRP `T-01` lagi ke event uji → `error.code === '23505'`; insert NRP `T-01` ke `event2` → sukses.
- f. `undo_last_draw(event)` → `2`; draw 2 hilang, pemenangnya hilang, `participants` event tetap 25, eligible kembali 15.
- g. `undo_last_draw(event)` → `1`; `winners` kosong, `participants` tetap 25, eligible 25.
- h. `undo_last_draw(event)` → `error.message` mengandung `NO_DRAW_TO_UNDO`.
- i. cleanup: hapus `event` dan `event2` (cascade).
Di akhir: jika `failed > 0` → `process.exit(1)`.

- [ ] **Step 3: Jalankan migrasi & selftest**

Minta user membuat project Supabase (atau pakai yang ada), jalankan isi `supabase/migrations/0001_init.sql` di SQL Editor, isi `.env.local` dari `.env.example` (URL + `service_role` key).
Run: `npm run test:db`
Expected: semua baris `PASS`, exit code 0. (Jika kredensial belum tersedia, catat sebagai blocker dan lanjut task lain; ulangi sebelum task 12.)

- [ ] **Step 4: Commit**

`git add supabase scripts/db-selftest.mjs package.json && git commit -m "feat(db): add schema, atomic draw functions, and DB selftest"`

---

### Task 3: Pure helpers + unit tests (TDD)

**Files:**
- Create: `lib/validation.ts`, `lib/format.ts`, `lib/session.ts`, `lib/garapon.ts`, `lib/errors.ts`
- Test: `lib/validation.test.ts`, `lib/format.test.ts`, `lib/session.test.ts`, `lib/garapon.test.ts`, `lib/errors.test.ts`

**Interfaces:**
```ts
// lib/validation.ts
export function normalizeNrp(raw: string): string            // trim + toUpperCase
export function normalizeName(raw: string): string           // trim + rapikan spasi ganda dalam jadi satu
export type CheckInInput = { nrp: string; name: string }
export function validateCheckInInput(raw: { nrp: string; name: string }):
  | { ok: true; value: CheckInInput } | { ok: false; error: string }
  // error: 'NRP wajib diisi.' | 'NRP harus 3–30 karakter, hanya huruf, angka, atau tanda hubung.' | 'Nama wajib diisi.' | 'Nama maksimal 100 karakter.'
  // regex NRP setelah normalisasi: /^[A-Z0-9-]{3,30}$/
export function slugify(text: string): string                 // lowercase, non a-z0-9 → '-', collapse '-', trim '-', max 60, '' bila kosong
export function makeSlug(name: string, suffix: string): string // `${slugify(name) || 'event'}-${suffix.toLowerCase()}`

// lib/format.ts
export function formatEventDate(isoDate: string): string      // '2026-12-31' → '31 Desember 2026'
export function formatDrawTime(iso: string): string           // ISO UTC → '31 Des 2026, 20.05' (zona Asia/Jakarta, bulan singkat: Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des)

// lib/session.ts (node:crypto)
export const SESSION_COOKIE = 'undian_admin_session'
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000
export function createSessionToken(secret: string, nowMs?: number): string
  // `${base64url(String(now + TTL))}.${base64url(HMAC_SHA256(secret, payloadBase64Url))}`
export function verifySessionToken(token: string, secret: string, nowMs?: number): boolean

// lib/garapon.ts
export const SPIN_DURATION_MS = 3500
export const AFTER_EJECT_PAUSE_MS = 700
export function ejectIntervalMs(count: number): number   // count <= 30 ? 300 : 150
export function revealIntervalMs(count: number): number  // <=12 ? 1200 : <=30 ? 700 : 400

// lib/errors.ts
export type DrawErrorCode = 'NOT_ENOUGH_PARTICIPANTS' | 'INVALID_COUNT' | 'EVENT_NOT_FOUND' | 'UNAUTHORIZED' | 'UNKNOWN'
export function parseDrawErrorCode(message: string | undefined): DrawErrorCode  // substring match, fallback 'UNKNOWN'
export function drawErrorMessage(code: DrawErrorCode): string
  // NOT_ENOUGH_PARTICIPANTS: 'Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.'
  // INVALID_COUNT: 'Jumlah pemenang tidak valid.'
  // EVENT_NOT_FOUND: 'Event tidak ditemukan.'
  // UNAUTHORIZED: 'Sesi admin berakhir. Silakan masuk lagi.'
  // UNKNOWN: 'Terjadi kesalahan. Coba lagi.'
export function isUniqueViolation(error: { code?: string } | null | undefined): boolean  // error?.code === '23505'
```

- [ ] **Step 1: Tulis test yang gagal**

`lib/validation.test.ts` — assertions:
```ts
expect(normalizeNrp('  a12-b ')).toBe('A12-B')
expect(normalizeName('  Budi   Santoso ')).toBe('Budi Santoso')
expect(validateCheckInInput({ nrp: ' 5025221001 ', name: ' Budi ' })).toEqual({ ok: true, value: { nrp: '5025221001', name: 'Budi' } })
expect(validateCheckInInput({ nrp: '  ', name: 'Budi' })).toEqual({ ok: false, error: 'NRP wajib diisi.' })
expect(validateCheckInInput({ nrp: '12 34', name: 'Budi' })).toEqual({ ok: false, error: 'NRP harus 3–30 karakter, hanya huruf, angka, atau tanda hubung.' })
expect(validateCheckInInput({ nrp: 'ab', name: 'Budi' }).ok).toBe(false)
expect(validateCheckInInput({ nrp: 'A'.repeat(31), name: 'Budi' }).ok).toBe(false)
expect(validateCheckInInput({ nrp: '123', name: '   ' })).toEqual({ ok: false, error: 'Nama wajib diisi.' })
expect(validateCheckInInput({ nrp: '123', name: 'x'.repeat(101) }).ok).toBe(false)
expect(slugify('Lomba Tahun Baru 2027!')).toBe('lomba-tahun-baru-2027')
expect(slugify('***')).toBe('')
expect(makeSlug('Lomba Tahun Baru 2027!', 'AB12')).toBe('lomba-tahun-baru-2027-ab12')
expect(makeSlug('***', 'ab12')).toBe('event-ab12')
```
`lib/format.test.ts`: `formatEventDate('2026-12-31') === '31 Desember 2026'`; `formatEventDate('2027-01-01') === '1 Januari 2027'`; `formatDrawTime('2026-12-31T13:05:00Z') === '31 Des 2026, 20.05'`; `formatDrawTime('2027-01-01T17:00:00Z') === '1 Jan 2027, 00.00'`.
`lib/session.test.ts`: token dari `createSessionToken('rahasia', 1_000_000)` lolos `verifySessionToken(token, 'rahasia', 1_000_000 + 1000)`; ditolak dengan secret `'salah'`; ditolak pada `nowMs = 1_000_000 + SESSION_TTL_MS + 1`; token diubah satu karakter → ditolak; `'garbage'` → ditolak.
`lib/garapon.test.ts`: `ejectIntervalMs(30) === 300`, `ejectIntervalMs(31) === 150`, `revealIntervalMs(12) === 1200`, `revealIntervalMs(13) === 700`, `revealIntervalMs(30) === 700`, `revealIntervalMs(31) === 400`.
`lib/errors.test.ts`: `parseDrawErrorCode('P0001: NOT_ENOUGH_PARTICIPANTS') === 'NOT_ENOUGH_PARTICIPANTS'`, `parseDrawErrorCode('boom') === 'UNKNOWN'`, `parseDrawErrorCode(undefined) === 'UNKNOWN'`; `drawErrorMessage('UNAUTHORIZED') === 'Sesi admin berakhir. Silakan masuk lagi.'`; `isUniqueViolation({ code: '23505' }) === true`, `isUniqueViolation(null) === false`.

Run: `npm run test` — Expected: FAIL (modul belum ada).

- [ ] **Step 2: Implementasi `lib/validation.ts`, `lib/format.ts`, `lib/session.ts`, `lib/garapon.ts`, `lib/errors.ts` sesuai Interfaces.**

Catatan: `formatDrawTime` pakai `Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso))` lalu susun manual dengan array bulan singkat Indonesia; `session.ts` pakai `createHmac('sha256', secret)` + `timingSafeEqual` (cek panjang dulu).

- [ ] **Step 3: Jalankan test & commit**

Run: `npm run test` — Expected: semua PASS.
`git add lib && git commit -m "feat(lib): add validation, formatting, session, timing, and error helpers with tests"`

---

### Task 4: Supabase server client + admin auth

**Files:**
- Create: `lib/supabase.ts`, `lib/auth.ts`, `lib/url.ts`, `app/actions/auth.ts`, `app/admin/login/page.tsx`, `components/LoginForm.tsx`, `app/admin/(protected)/layout.tsx`, `app/admin/(protected)/page.tsx` (placeholder)

**Interfaces:**
```ts
// lib/supabase.ts ('server-only')
export function createServerSupabase(): SupabaseClient  // service role key, auth: { persistSession: false, autoRefreshToken: false }

// lib/auth.ts ('server-only')
export function verifyAdminCredentials(username: string, password: string): boolean  // timingSafeEqual vs env ADMIN_USERNAME/ADMIN_PASSWORD
export async function isAdminSessionValid(): Promise<boolean>  // baca cookie SESSION_COOKIE, verifySessionToken(token, SESSION_SECRET)
export async function requireAdmin(): Promise<void>            // tidak valid → redirect('/admin/login')
export async function setAdminSessionCookie(): Promise<void>   // httpOnly, sameSite 'lax', secure NODE_ENV==='production', path '/', maxAge SESSION_TTL_MS/1000
export async function clearAdminSessionCookie(): Promise<void>

// app/actions/auth.ts ('use server')
export type LoginState = { error?: string }
export async function loginAction(prev: LoginState, formData: FormData): Promise<LoginState>
  // FormData: username, password. Salah → { error: 'Username atau password salah.' }; benar → set cookie, redirect('/admin')
export async function logoutAction(): Promise<void>  // hapus cookie, redirect('/admin/login')

// lib/url.ts ('server-only')
export async function getAppUrl(): Promise<string>  // NEXT_PUBLIC_APP_URL tanpa trailing '/' ; fallback dari headers(): `${x-forwarded-proto ?? 'https'}://${x-forwarded-host ?? host}`
```

- [ ] **Step 1: Implementasi lib + actions di atas.**
- [ ] **Step 2: Halaman & komponen**

- `app/admin/login/page.tsx`: server component; jika `await isAdminSessionValid()` → `redirect('/admin')`; render `<LoginForm />`.
- `components/LoginForm.tsx` (client): `useActionState(loginAction, {})`; input username, password (type password), tombol "Masuk"; tampilkan `state.error`.
- `app/admin/(protected)/layout.tsx`: `await requireAdmin()`; header dengan judul "Project Undi — Admin" + `<form action={logoutAction}><button>Keluar</button></form>`; render `{children}`.
- `app/admin/(protected)/page.tsx`: sementara `<h1>Event</h1>` (diganti Task 5).

- [ ] **Step 3: Verifikasi**

Run: `npm run typecheck && npm run build` — sukses. Manual: `npm run dev` dengan `.env.local` berisi `ADMIN_USERNAME=admin`, `ADMIN_PASSWORD=12345Admin`, `SESSION_SECRET=<acak>`; buka `/admin` → redirect `/admin/login`; password salah → pesan error; benar → `/admin`; klik "Keluar" → kembali ke login.
- [ ] **Step 4: Commit** `feat(auth): add admin session auth with login and logout`

---

### Task 5: Admin events — list, create, dashboard shell (QR, stats, toggle absen)

**Files:**
- Create: `app/actions/events.ts`, `lib/queries.ts`, `lib/qr.ts`, `components/CopyLinkButton.tsx`, `components/EventForm.tsx`, `components/CreateEventForm.tsx` (boleh digabung ke `EventForm.tsx` sebagai `CreateEventForm`), `app/admin/(protected)/events/[id]/page.tsx`
- Modify: `app/admin/(protected)/page.tsx`

**Interfaces:**
```ts
// app/actions/events.ts ('use server')
export type CreateEventState = { error?: string }
export async function createEventAction(prev: CreateEventState, formData: FormData): Promise<CreateEventState>
  // FormData: name, eventDate (yyyy-mm-dd), location?, description?
  // error: 'Nama event wajib diisi.' | 'Nama event maksimal 120 karakter.' | 'Tanggal event wajib diisi.' | 'Tanggal event tidak valid.'
  // slug: makeSlug(name, suffix 4 char a-z0-9 dari crypto.randomBytes); unique collision (23505) → coba suffix baru, maks 3x
  // insert events; revalidatePath('/admin'); redirect(`/admin/events/${id}`)
export async function toggleCheckinAction(formData: FormData): Promise<void>
  // FormData: eventId, open ('true' | 'false'); requireAdmin; update; revalidatePath(`/admin/events/${eventId}`) + revalidatePath(`/e/${slug}`)

// lib/queries.ts ('server-only')
export type EventRow = { id: string; name: string; event_date: string; location: string | null; description: string | null; slug: string; checkin_open: boolean; created_at: string }
export async function listEvents(): Promise<(EventRow & { participantCount: number; winnerCount: number })[]>
export async function getEventById(id: string): Promise<EventRow | null>   // id tidak valid (bukan uuid) → null, bukan throw
export async function getEventBySlug(slug: string): Promise<EventRow | null>
export async function getEventStats(eventId: string): Promise<{ participants: number; winners: number; remaining: number; draws: number }>

// lib/qr.ts ('server-only')
export async function qrDataUrl(text: string): Promise<string>  // QRCode.toDataURL(text, { width: 600, margin: 1, errorCorrectionLevel: 'M' })
```

- [ ] **Step 1: Implementasi `lib/qr.ts`, `lib/queries.ts` (fungsi di atas), `app/actions/events.ts`.**
- [ ] **Step 2: `/admin` — daftar + form buat event**

`components/CreateEventForm.tsx` (client): `useActionState(createEventAction, {})`; field Nama event, Tanggal (input date), Lokasi (opsional), Deskripsi (opsional textarea), tombol "Buat Event"; tampilkan `state.error`.
`app/admin/(protected)/page.tsx`: `await listEvents()`; kartu per event: nama, `formatEventDate(event_date)`, jumlah peserta, jumlah pemenang, link `Kelola` → `/admin/events/${id}`.
- [ ] **Step 3: Dashboard event**

`app/admin/(protected)/events/[id]/page.tsx`: `const { id } = await params`; `getEventById(id)` → `notFound()` bila null; `getEventStats`, `getAppUrl()`; tampilkan: nama, tanggal (`formatEventDate`), lokasi/deskripsi; form toggle absen (`<form action={toggleCheckinAction}>` hidden `eventId` + `open` = kebalikan `checkin_open`; tombol "Tutup Absen" / "Buka Absen"); bagian QR: `<img src={await qrDataUrl(`${appUrl}/e/${event.slug}`)}>` + URL + `<CopyLinkButton text={url} />` + link `Poster A4` ke `/admin/events/${id}/poster`; statistik (Peserta, Pemenang, Sisa di kolam).
`components/CopyLinkButton.tsx` (client): tombol "Salin link" → `navigator.clipboard.writeText(text)` → label sementara "Tersalin!".
- [ ] **Step 4: Verifikasi**

Run: `npm run typecheck && npm run test && npm run build`. Manual (dev): buat event → redirect ke dashboard; slug muncul di URL QR; toggle absen mengubah tombol; event tampil di `/admin`.
- [ ] **Step 5: Commit** `feat(admin): add event list, create event, and event dashboard with QR and check-in toggle`

---

### Task 6: Poster A4

**Files:**
- Create: `app/admin/(protected)/events/[id]/poster/page.tsx`, `components/PrintButton.tsx`
- Modify: `app/globals.css`

- [ ] **Step 1: Implementasi**

`poster/page.tsx`: `const { id } = await params`; `getEventById` → `notFound()`; QR `await qrDataUrl(`${appUrl}/e/${event.slug}`)`; layout A4 portrait: nama event (besar), `formatEventDate`, lokasi (bila ada), QR besar di tengah (mis. 300–360px), teks "Scan QR untuk absen" + "Isi NRP dan nama", URL kecil di bawah; `<PrintButton />` with class `print:hidden`.
`components/PrintButton.tsx` (client): `<button onClick={() => window.print()}>Cetak</button>`.
`app/globals.css`: tambah `@page { size: A4; margin: 12mm; }` dan pastikan background tercetak (`print-color-adjust: exact`).
- [ ] **Step 2: Verifikasi**

Run: `npm run typecheck && npm run build`. Manual: buka poster → Ctrl+P → preview 1 halaman A4, tombol Cetak tidak ikut tercetak.
- [ ] **Step 3: Commit** `feat(admin): add printable A4 poster page with QR`

---

### Task 7: Halaman peserta publik + check-in + tab pemenang

**Files:**
- Create: `app/actions/checkin.ts`, `components/EventTabs.tsx`, `components/CheckInForm.tsx`, `app/e/[slug]/page.tsx`, `lib/types.ts`
- Modify: `lib/queries.ts` (tambah `getPublicWinners`)

**Interfaces:**
```ts
// lib/types.ts (tipe bersama untuk client & server — JANGAN import 'server-only' di sini)
export type DrawWinner = { position: number; nrp: string; name: string }
export type PublicDraw = { drawNumber: number; winners: DrawWinner[] }

// lib/queries.ts  (import type dari '@/lib/types'; komponen client mengimpor tipe dari '@/lib/types', bukan dari sini)
export async function getPublicWinners(eventId: string): Promise<PublicDraw[]>
  // draws where event_id = eventId and revealed_at is not null, order draw_number asc; winners join participants order position asc

// app/actions/checkin.ts ('use server')
export type CheckInResult = { ok: true; nrp: string; name: string } | { ok: false; error: string }
export async function checkInAction(slug: string, nrp: string, name: string): Promise<CheckInResult>
  // validateCheckInInput → { ok:false, error } ; event by slug null → 'Event tidak ditemukan.'
  // !event.checkin_open → 'Absen untuk event ini sudah ditutup.'
  // insert participants; isUniqueViolation → `NRP ${value.nrp} sudah absen di event ini.`; error lain → 'Terjadi kesalahan. Coba lagi.'
  // sukses → revalidatePath(`/e/${slug}`), return { ok: true, nrp, name }
```

- [ ] **Step 1: `getPublicWinners` + `checkInAction`.**
- [ ] **Step 2: Halaman `/e/[slug]`**

`app/e/[slug]/page.tsx`: `export const dynamic = 'force-dynamic'`; `const { slug } = await params`; `getEventBySlug` → `notFound()`; `getPublicWinners(event.id)`; render header (nama event, `formatEventDate`, lokasi & deskripsi bila ada) + `<EventTabs slug={event.slug} checkinOpen={event.checkin_open} winners={winners} />`.
`components/EventTabs.tsx` (client): dua tombol tab "Absen" (default) dan `` `Pemenang${total ? ` (${total})` : ''}` ``; panel Absen berisi `<CheckInForm slug={slug} closed={!checkinOpen} />`; panel Pemenang: bila kosong "Belum ada pemenang.", selain itu per draw: judul `Gacha #${drawNumber} · ${winners.length} pemenang` + baris `` `#${position} · ${nrp} · ${name}` ``.
`components/CheckInForm.tsx` (client): bila `closed` → teks "Absen untuk event ini sudah ditutup."; selain itu form NRP + Nama + tombol "Absen"; submit → `checkInAction(slug, nrp, name)`; `ok` → panel "Absen berhasil!" berisi NRP + nama; gagal → pesan error di bawah form; input disabled saat submit.
- [ ] **Step 3: Verifikasi**

Run: `npm run test && npm run typecheck && npm run build`. Manual (dev, env DB aktif): buat event → buka `/e/<slug>` → absen dengan ` 5025221001 ` / `Budi` → sukses, tampil NRP `5025221001`; submit NRP sama lagi → pesan duplikat; NRP `5025221001` di event lain → sukses; tutup absen → form tertutup pesan; tab Pemenang kosong.
- [ ] **Step 4: Commit** `feat(public): add public check-in page with tabs and winners list`

---

### Task 8: Modal bersama + aturan popup + tabel peserta & hapus peserta

**Files:**
- Create: `components/Modal.tsx`, `components/ConfirmDialog.tsx`, `components/DeleteParticipantButton.tsx`, `components/ParticipantsTable.tsx`, `components/Modal.test.tsx`, `app/actions/participants.ts`
- Modify: `lib/queries.ts` (tambah `listParticipants`), `app/admin/(protected)/events/[id]/page.tsx`

**Interfaces:**
```ts
// components/Modal.tsx (client)
export function Modal(props: { labelledBy?: string; className?: string; children: React.ReactNode }): React.ReactElement
// Overlay fixed inset-0 bg-black/70 (data-testid="modal-backdrop") + panel role="dialog" aria-modal="true" aria-labelledby={labelledBy}
// TIDAK ada onClick di backdrop, TIDAK ada handler Escape. Fokus awal ke elemen fokusable pertama di dalam panel saat mount; Tab dari elemen terakhir kembali ke pertama, Shift+Tab dari pertama ke terakhir.
// Penutupan HANYA lewat tombol di dalam children (mis. tombol silang aria-label="Tutup" onClick={onClose}).

// components/ConfirmDialog.tsx (client)
export function ConfirmDialog(props: { title: string; message: string; confirmLabel: string; cancelLabel?: string; onConfirm: () => void | Promise<void>; onCancel: () => void; busy?: boolean; error?: string | null }): React.ReactElement
// Render <Modal> berisi judul, pesan, opsional error, tombol cancelLabel (default 'Batal') dan confirmLabel (disabled saat busy). Tanpa tombol X.

// app/actions/participants.ts ('use server')
export async function deleteParticipantAction(participantId: string): Promise<{ ok: true } | { ok: false; error: string }>
// requireAdmin (tidak valid → { ok:false, error:'Sesi admin berakhir. Silakan masuk lagi.' })
// ambil participant + cek ada di winners → 'Peserta yang sudah menang tidak bisa dihapus.'
// delete; revalidatePath(`/admin/events/${event_id}`) + revalidatePath(`/e/${slug}`); return { ok: true }

// lib/queries.ts
export type ParticipantRow = { id: string; nrp: string; name: string; createdAt: string; wonDrawNumber: number | null }
export async function listParticipants(eventId: string): Promise<ParticipantRow[]>  // order created_at asc; wonDrawNumber dari winners→draws (null bila belum menang)

// components/DeleteParticipantButton.tsx (client)
// props { participantId: string; name: string } → tombol "Hapus" → ConfirmDialog title 'Hapus peserta?' message `Peserta ${name} akan dihapus dari daftar absen.` confirmLabel 'Hapus' → deleteParticipantAction → ok: tutup + router.refresh(); gagal: tampilkan error di dialog.
// components/ParticipantsTable.tsx (server component — tanpa state; merender DeleteParticipantButton yang client), props { participants: ParticipantRow[] }: kolom NRP, Nama, Waktu absen (formatDrawTime(createdAt)), Status ('Pemenang Gacha #n' / 'Peserta'), Aksi (tombol Hapus hanya bila wonDrawNumber === null).
```

- [ ] **Step 1: Tulis test `components/Modal.test.tsx` yang gagal** (`// @vitest-environment jsdom`):
  - `'klik backdrop tidak memanggil onClose'`: render `<Modal><button aria-label="Tutup" onClick={onClose}>x</button></Modal>`; `fireEvent.click(screen.getByTestId('modal-backdrop'))`; `expect(onClose).not.toHaveBeenCalled()`.
  - `'Esc tidak memanggil onClose'`: `await userEvent.keyboard('{Escape}')`; `expect(onClose).not.toHaveBeenCalled()`.
  - `'tombol tutup eksplisit memanggil onClose'`: klik `getByRole('button', { name: 'Tutup' })`; `expect(onClose).toHaveBeenCalledTimes(1)`.
  - `'fokus masuk ke dialog saat mount dan Tab berputar di dalam'`: dua tombol di dalam (Tutup, Lain); setelah mount `expect(screen.getByRole('button', { name: 'Tutup' })).toHaveFocus()`; `userEvent.tab()` sampai elemen terakhir lalu `userEvent.tab()` lagi → fokus kembali ke tombol pertama.

Run: `npm run test -- components/Modal.test.tsx` — Expected: FAIL.

- [ ] **Step 2: Implementasi `Modal`, `ConfirmDialog`; jalankan test → PASS.**
- [ ] **Step 3: Implementasi `listParticipants`, `deleteParticipantAction`, `DeleteParticipantButton`, `ParticipantsTable`; pasang tabel di dashboard event (bagian "Daftar Peserta"; bila kosong tampil "Belum ada peserta.").**
- [ ] **Step 4: Verifikasi**

Run: `npm run test && npm run typecheck && npm run build`. Manual: buka dashboard dengan beberapa peserta → status tampil benar; Hapus peserta non-pemenang → dialog → Batal tidak menghapus, Hapus menghapus & tabel refresh; klik di luar dialog / Esc tidak menutup dialog.
- [ ] **Step 5: Commit** `feat(admin): add shared Modal with no-backdrop-close rule and participant table with delete`

---

### Task 9: Aksi undian + riwayat gacha + undo + tandai ditampilkan

**Files:**
- Create: `app/actions/draws.ts`, `components/UndoDrawButton.tsx`, `components/MarkRevealedButton.tsx`
- Modify: `lib/queries.ts` (tambah `listDraws`), `app/admin/(protected)/events/[id]/page.tsx`

**Interfaces:**
```ts
// app/actions/draws.ts ('use server')  — import type { DrawWinner } from '@/lib/types'; DrawErrorCode, drawErrorMessage, parseDrawErrorCode dari '@/lib/errors'
export type PerformDrawResult =
  | { ok: true; drawId: string; drawNumber: number; winners: DrawWinner[] }
  | { ok: false; code: DrawErrorCode; message: string }
export async function performDrawAction(input: { eventId: string; count: number; requestId: string }): Promise<PerformDrawResult>
  // sesi admin tidak valid → { ok:false, code:'UNAUTHORIZED', message: drawErrorMessage('UNAUTHORIZED') }
  // !Number.isInteger(count) || count < 1 || count > 1000 → INVALID_COUNT ; requestId bukan uuid → INVALID_COUNT
  // rpc('perform_draw', { p_event_id: eventId, p_count: count, p_request_id: requestId })
  // error → code = parseDrawErrorCode(error.message), return { ok:false, code, message: drawErrorMessage(code) }
  // sukses → map rows urut position ke winners; revalidatePath admin + `/e/${slug}`; return { ok:true, drawId, drawNumber, winners }
export async function markDrawRevealedAction(drawId: string): Promise<{ ok: boolean }>
  // requireAdmin; ambil draw + event slug; draw tidak ada → { ok: true } (sudah di-undo, bukan error)
  // update draws set revealed_at = now() where id = drawId and revealed_at is null; revalidatePath admin + `/e/${slug}`; return { ok: true }
export async function undoLastDrawAction(eventId: string): Promise<{ ok: true; undoneDrawNumber: number } | { ok: false; error: string }>
  // requireAdmin; rpc('undo_last_draw', { p_event_id: eventId }); error NO_DRAW_TO_UNDO → { ok:false, error:'Tidak ada gacha yang bisa dibatalkan.' }; lain → 'Terjadi kesalahan. Coba lagi.'
  // sukses → revalidatePath admin + `/e/${slug}`; return { ok:true, undoneDrawNumber: data }

// lib/queries.ts
export type AdminDraw = { id: string; drawNumber: number; winnerCount: number; createdAt: string; revealedAt: string | null; winners: DrawWinner[] }
export async function listDraws(eventId: string): Promise<AdminDraw[]>  // order draw_number asc; winners per draw join participants order position asc
```

- [ ] **Step 1: Implementasi `draws.ts` + `listDraws` + `MarkRevealedButton` + `UndoDrawButton`.**

`UndoDrawButton` (client) props `{ eventId: string; drawNumber: number }`: tombol "Batalkan gacha terakhir" → `ConfirmDialog` title `` `Batalkan gacha #${drawNumber}?` ``, message `'Semua pemenang di gacha ini dikembalikan ke kolam dan bisa terundi lagi.'`, confirmLabel `'Ya, batalkan'` → `undoLastDrawAction(eventId)` → sukses: tutup + `router.refresh()`; gagal: tampilkan error di dialog.
`MarkRevealedButton` (client) props `{ drawId: string }`: tombol "Tandai sudah ditampilkan" → `markDrawRevealedAction(drawId)` → `router.refresh()`.

- [ ] **Step 2: Riwayat gacha di dashboard**

Bagian "Riwayat Gacha": `await listDraws(id)`; bila kosong "Belum ada gacha."; tiap draw kartu: `Gacha #${drawNumber}` + `formatDrawTime(createdAt)` + `${winnerCount} pemenang`; bila `revealedAt === null` → badge "Belum ditampilkan" + `<MarkRevealedButton drawId={draw.id} />`; daftar pemenang `` `#${position} · ${nrp} · ${name}` ``; untuk draw dengan `drawNumber` terbesar → `<UndoDrawButton eventId={id} drawNumber={draw.drawNumber} />`.
Panel gacha ("Mulai Undian") masih placeholder; diganti Task 10.

- [ ] **Step 3: Verifikasi**

Run: `npm run test && npm run typecheck && npm run build`. Manual dengan DB aktif (bisa lewat dashboard setelah sementara memanggil aksi dari DevTools? tidak perlu — verifikasi penuh di Task 10): pastikan halaman ter-render tanpa error saat belum ada gacha.
- [ ] **Step 4: Commit** `feat(draws): add draw server actions, draw history, undo, and mark-revealed`

---

### Task 10: GaraponModal (state machine) + DrawPanel + component tests

**Files:**
- Create: `components/GaraponModal.tsx`, `components/DrawPanel.tsx`, `components/GaraponModal.test.tsx`, `lib/sound.ts` (stub no-op dulu)
- Modify: `app/admin/(protected)/events/[id]/page.tsx` (pasang `DrawPanel`)

**Interfaces:**
```ts
// lib/sound.ts (stub di task ini; diisi suara asli di Task 11)
export type SoundPlayer = { ratchet(): void; stopRatchet(): void; pop(): void; ding(): void; fanfare(): void; setMuted(muted: boolean): void; dispose(): void }
export function createSoundPlayer(): SoundPlayer   // di task ini: semua method no-op
export function loadMuted(): boolean               // di task ini: return false (aman bila localStorage tidak ada)
export function saveMuted(muted: boolean): void    // di task ini: no-op

// lib/types.ts — pakai `import type { DrawWinner } from '@/lib/types'` untuk winners
// components/GaraponModal.tsx (client)
export type GaraponModalProps = { eventId: string; count: number; onClose: () => void }
export function GaraponModal(props: GaraponModalProps): React.ReactElement
// phase: 'ready' | 'spinning' | 'ejecting' | 'revealing' | 'done' | 'error'
// Elemen wajib (dipakai test):
//  - tombol drum aria-label="Putar garapon" (hanya di phase ready)
//  - teks badge `${count} pemenang` (semua phase sebelum done)
//  - counter data-testid="ball-counter" teks `${ejectedCount} / ${count} bola`
//  - tray data-testid="ball-tray"; tiap bola/kartu data-testid="ball-tile" dengan data-revealed="true"|"false", urutan DOM = position 1..N
//  - kartu terbuka memuat teks `#${position}`, nrp, name
//  - phase error: pesan `message`; tombol "Tutup"; bila retryable (exception jaringan / code 'UNKNOWN') juga tombol "Coba lagi"
//  - phase done: tombol "Selesai"
//  - TIDAK ada tombol Tutup/Selesai/silang di phase ready, spinning, ejecting, revealing
// Perilaku: klik drum → requestId = crypto.randomUUID() (sekali, disimpan di state/ref) → phase 'spinning' → performDrawAction({ eventId, count, requestId })
//  - ok: pastikan total waktu spinning ≥ SPIN_DURATION_MS; lalu eject bola satu per satu tiap ejectIntervalMs(count) (ejectedCount 0→count); setelah semua keluar tunggu AFTER_EJECT_PAUSE_MS; lalu reveal satu per satu tiap revealIntervalMs(count) (revealedCount 0→count); setelah terakhir: await markDrawRevealedAction(drawId) dibungkus try/catch (gagal tidak menghalangi), phase 'done'
//  - { ok:false }: phase 'error', simpan message; retryable = code === 'UNKNOWN'
//  - exception (performDrawAction throw): phase 'error', message 'Terjadi kesalahan koneksi. Periksa koneksi lalu coba lagi.', retryable = true; "Coba lagi" memanggil ulang dengan requestId SAMA
//  - onClose hanya dipanggil dari tombol "Selesai" dan "Tutup"
//  - semua timer dibersihkan saat unmount (flag cancelled / clearTimeout); tutup popup juga lewat <Modal> (backdrop & Esc tidak menutup)

// components/DrawPanel.tsx (client)
export function DrawPanel(props: { eventId: string; remaining: number }): React.ReactElement
// input number aria-label="Jumlah pemenang" (min 1, max remaining, default ''), tombol "Mulai Undian" disabled bila remaining === 0 atau nilai bukan integer 1..remaining
// remaining === 0 → teks 'Semua peserta sudah menang.'
// nilai > remaining → teks `Sisa peserta tinggal ${remaining}.`
// klik "Mulai Undian" → buka <GaraponModal eventId count onClose={() => { setOpen(false); router.refresh() }} />
```

- [ ] **Step 1: Tulis `components/GaraponModal.test.tsx` yang gagal** (`// @vitest-environment jsdom`, `vi.useFakeTimers()`, `vi.mock('@/app/actions/draws')`; `lib/sound.ts` stub no-op jadi tidak perlu di-mock; pakai `fireEvent.click` + `await act(async () => { await vi.advanceTimersByTimeAsync(ms) })`; helper `makeWinners(n)` → `Array.from({ length: n }, (_, i) => ({ position: i + 1, nrp: `NRP${i + 1}`, name: `Nama ${i + 1}` }))`; mock `crypto.randomUUID` → `'11111111-1111-4111-8111-111111111111'` bila perlu; `Element.prototype.scrollIntoView = vi.fn()`):
  1. `'menampilkan drum dan tanpa tombol tutup di phase ready'` — count 3 → ada `Putar garapon`, teks `3 pemenang`, `queryByRole('button', { name: /tutup|selesai/i })` null.
  2. `'klik drum memanggil performDrawAction dengan requestId lalu bola terbuka berurutan kiri ke kanan'` — count 3, mock resolve `{ ok: true, drawId: 'draw-1', drawNumber: 1, winners: makeWinners(3) }`; klik drum → dipanggil dengan `{ eventId: 'evt-1', count: 3, requestId: expect.any(String) }`; majukan `SPIN_DURATION_MS` + interval bola → counter `3 / 3 bola`, 3 tile `data-revealed="false"`; majukan `AFTER_EJECT_PAUSE_MS` + 1×`revealIntervalMs(3)` → hanya tile ke-0 `data-revealed="true"` memuat `#1`, `NRP1`, `Nama 1`; majukan sisanya → semua `true`, `markDrawRevealedAction` dipanggil dengan `'draw-1'`, tombol `Selesai` ada; klik `Selesai` → `onClose` dipanggil.
  3. `'tidak ada tombol tutup selama spinning, ejecting, revealing'` — cek di setiap fase setelah memajukan timer bertahap: tidak ada tombol bernama `/tutup|selesai/i`.
  4. `'error validasi menampilkan pesan dan hanya tombol Tutup'` — mock resolve `{ ok:false, code:'NOT_ENOUGH_PARTICIPANTS', message:'Peserta yang tersisa tidak cukup untuk jumlah pemenang yang diminta.' }` → pesan tampil, `Coba lagi` tidak ada, klik `Tutup` → `onClose`.
  5. `'retry memakai requestId yang sama setelah error koneksi'` — mock `mockRejectedValueOnce(new Error('network'))` lalu resolve sukses; klik drum → phase error dengan `Coba lagi`; klik `Coba lagi` → panggilan kedua `requestId` sama dengan panggilan pertama; selesaikan timer → `Selesai` ada.
  6. `'N=14: semua bola terbuka urut 1..14'` — count 14; selesaikan seluruh timer; 14 tile `data-revealed="true"` dengan urutan DOM position 1..14.
  7. `'tetap selesai walau markDrawRevealed gagal'` — `markDrawRevealedAction` reject → tetap `Selesai`, `onClose` saat diklik.

Run: `npm run test -- components/GaraponModal.test.tsx` — Expected: FAIL.

- [ ] **Step 2: Implementasi `GaraponModal` (logika state machine + render sederhana: tombol drum, counter, grid tile dengan teks) dan `DrawPanel`; pasang di dashboard:**

Bagian "Undian": `<DrawPanel eventId={event.id} remaining={stats.remaining} />`; tampilkan pesan "Semua peserta sudah menang." dari DrawPanel bila sisa 0.

Run: `npm run test -- components/GaraponModal.test.tsx` — Expected: PASS.

- [ ] **Step 3: Verifikasi**

Run: `npm run test && npm run typecheck && npm run build`. Manual (dev, DB aktif, beberapa peserta): klik Mulai Undian → popup → klik drum → putar → bola keluar → terbuka berurutan → Selesai → riwayat bertambah, statistik berubah, klik di luar popup tidak menutup.
- [ ] **Step 4: Commit** `feat(garapon): add garapon modal state machine with draw panel and tests`

---

### Task 11: Visual garapon, suara, reduced motion

**Files:**
- Create: `components/garapon/GaraponDrum.tsx`, `components/garapon/WinnerBall.tsx`
- Modify: `lib/sound.ts` (isi implementasi Web Audio), `components/GaraponModal.tsx`, `app/globals.css`

**Interfaces:**
```ts
// lib/sound.ts — signature tetap seperti Task 10
// createSoundPlayer(): AudioContext dibuat lazy saat method pertama dipanggil; guard `typeof window !== 'undefined'` dan ketersediaan AudioContext; semua method no-op bila tidak tersedia
// loadMuted(): localStorage 'undian:muted' === '1'; saveMuted(): set/remove item
// components/garapon/WinnerBall.tsx — import type { DrawWinner } from '@/lib/types'
```

- [ ] **Step 1: `lib/sound.ts`** — suara disintesis Web Audio: `ratchet()` = klik pendek berulang dengan interval (oscillator/noise pendek) selama spinning; `pop()` = blip pendek; `ding()` = dua nada pendek; `fanfare()` = arpeggio 3–4 nada. Semua lewat `AudioContext` + `GainNode` (volume sedang).
- [ ] **Step 2: Visual**

`GaraponDrum.tsx`: SVG drum silinder merah-emas dengan corong dan engkol, menghadap kanan; prop `{ spinning: boolean; onSpin: () => void }`; saat spinning: kelas CSS `animate-garapon-spin` (rotate + sedikit goyang) di `globals.css`.
`WinnerBall.tsx`: prop `{ position: number; winner?: DrawWinner; revealed: boolean }`; bila `revealed` false → bola emas bulat bernomor; bila true → kartu gelap berbingkai emas dengan badge `#position`, NRP (monospace), nama (bold); animasi flip/pop di `globals.css`.
`GaraponModal.tsx`: latar overlay gelap bernuansa pesta (navy/maroon + aksen emas); taruh drum di tengah atas, counter + grid bola di bawah; ukuran grid: kolom `Math.min(Math.max(Math.ceil(Math.sqrt(count * 1.6)), 3), 10)` (inline style `gridTemplateColumns`), ukuran teks/bola mengecil untuk count > 12 dan > 30; untuk count > 30 panggil `scrollIntoView({ block: 'nearest', behavior: 'smooth' })` pada tile yang baru terbuka (guard bila tidak ada); konfeti CSS (mis. 40 `<span>` berjatuhan) saat `done`; tombol mute aria-label `"Bisukan suara"` / `"Nyalakan suara"` (bukan tombol tutup) di pojok; hubungkan `ratchet` saat spinning (stop saat masuk ejecting), `pop` tiap bola keluar, `ding` tiap reveal, `fanfare` saat done; `prefers-reduced-motion: reduce` → skala durasi spin & interval 0.25× dan tanpa konfeti.
- [ ] **Step 3: Verifikasi**

Run: `npm run test && npm run typecheck && npm run build`. Manual (dev, DB aktif): cek visual count 3 dan count 14/20 di layar lebar; mute berfungsi dan tersimpan setelah reload; tidak ada error konsol.
- [ ] **Step 4: Commit** `feat(garapon): add drum visuals, animated balls, synthesized sound, and reduced-motion support`

---

### Task 12: README, verifikasi akhir, deploy

**Files:**
- Create: `README.md`
- Modify: `.env.example` (pastikan lengkap)

- [ ] **Step 1: Tulis `README.md`** — ringkasan fitur & aturan; stack; langkah setup Supabase (buat project → SQL Editor jalankan `supabase/migrations/0001_init.sql` → ambil Project URL + `service_role` key); tabel env; cara jalan lokal (`npm install`, `.env.local`, `npm run dev`); daftar script (`dev`, `build`, `lint`, `typecheck`, `test`, `test:db`); langkah deploy Vercel (import `gakalsel/Project_Undi`, set env, deploy, isi `NEXT_PUBLIC_APP_URL` dengan domain produksi); peringatan ganti `ADMIN_PASSWORD` sebelum event; panduan pemakaian panitia (buat event → cetak poster/QR → peserta scan & absen → Mulai Undian → Batalkan gacha terakhir / Tandai sudah ditampilkan).
- [ ] **Step 2: Verifikasi akhir**

Run: `npm run typecheck` — PASS. Run: `npm run lint` — PASS (perbaiki warning yang muncul). Run: `npm run test` — semua PASS. Run: `npm run build` — sukses. Run: `npm run test:db` (bila env tersedia) — semua PASS.
Smoke manual dengan DB aktif: login → buat event → buka `/e/<slug>` → absen 2 orang → duplikat ditolak → dashboard: gacha 2 pemenang (animasi lengkap: putar, bola keluar, terbuka kiri→kanan, Selesai) → publik tab Pemenang menampilkan 2 pemenang → gacha lagi 1 pemenang tidak mengulang pemenang lama → batalkan gacha terakhir (pemenang kembali ke kolam, daftar absen utuh) → hapus peserta non-pemenang → tutup absen → poster print 1 halaman A4 → logout.
Deploy Vercel dilakukan user lewat dashboard Vercel (import repo `gakalsel/Project_Undi`, set 6 env, deploy) atau `npx vercel`; setelah deploy, isi `NEXT_PUBLIC_APP_URL` dengan domain produksi lalu redeploy; cek `/admin` dan `/e/<slug>` di domain produksi. (Vercel CLI & project Supabase tidak tersedia di mesin ini — jangan asumsikan bisa deploy otomatis.)
- [ ] **Step 3: Commit & push**

`git add -A && git commit -m "docs: add README with setup, usage, and deployment guide"` lalu `git push`.
