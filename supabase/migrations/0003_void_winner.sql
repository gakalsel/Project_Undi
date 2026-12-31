-- Project Undi — menghanguskan pemenang yang tidak hadir tanpa membatalkan gacha.
-- voided_at terisi = kemenangan hangus (pemenang tetap tercatat di riwayat dan
-- tetap tidak bisa ikut undian lagi); null = pemenang aktif.
-- Jalankan file ini di Supabase SQL Editor (setelah 0001 dan 0002).

alter table winners add column if not exists voided_at timestamptz;
