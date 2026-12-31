// Uji beban check-in terhadap RPC `check_in` di Supabase asli.
// Pemakaian: npm run loadtest -- [total=7000] [concurrency=100]
// Membuat event uji sementara, mengirim `total` check-in serentak (dengan `concurrency` pekerja),
// mencetak throughput & latensi, lalu menghapus event uji (cascade).
import { createClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local')
  process.exit(1)
}

const total = Math.max(1, Number(process.argv[2] ?? 7000))
const concurrency = Math.max(1, Number(process.argv[3] ?? 100))
const db = createClient(url, key, { auth: { persistSession: false } })
const suffix = Math.random().toString(36).slice(2, 8)

const { data: ev, error: evErr } = await db
  .from('events')
  .insert({ name: 'Loadtest', event_date: '2026-12-31', slug: `loadtest-${suffix}` })
  .select('id, slug')
  .single()
if (evErr) {
  console.error('Gagal membuat event uji:', evErr.message)
  process.exit(1)
}

console.log(`Event uji ${ev.slug} | total=${total} | concurrency=${concurrency}`)

const latencies = []
const statuses = {}
let next = 0
let failedRequests = 0
const startedAt = performance.now()

async function worker() {
  for (;;) {
    const index = next++
    if (index >= total) return
    const nrp = `LOAD-${String(index + 1).padStart(5, '0')}`
    const t0 = performance.now()
    try {
      const { data, error } = await db.rpc('check_in', {
        p_slug: ev.slug,
        p_nrp: nrp,
        p_name: `Peserta ${index + 1}`,
      })
      latencies.push(performance.now() - t0)
      if (error) {
        failedRequests++
        const key = `err:${String(error.message).slice(0, 60)}`
        statuses[key] = (statuses[key] ?? 0) + 1
      } else {
        statuses[String(data)] = (statuses[String(data)] ?? 0) + 1
      }
    } catch {
      failedRequests++
      latencies.push(performance.now() - t0)
      statuses.throw = (statuses.throw ?? 0) + 1
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()))
const elapsed = (performance.now() - startedAt) / 1000
latencies.sort((a, b) => a - b)
const pct = (p) => {
  const value = latencies[Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length))]
  return value === undefined ? '-' : value.toFixed(1)
}

const { count: inserted, error: countErr } = await db
  .from('participants')
  .select('*', { count: 'exact', head: true })
  .eq('event_id', ev.id)
if (countErr) console.error('Gagal menghitung peserta:', countErr.message)

console.log(`Selesai dalam ${elapsed.toFixed(2)} s (${(total / elapsed).toFixed(1)} check-in/detik)`)
console.log('Status:', JSON.stringify(statuses))
console.log(`Latensi (ms): p50=${pct(50)} p95=${pct(95)} p99=${pct(99)} max=${pct(100)}`)
console.log(`Peserta tersimpan: ${inserted}/${total} | request gagal: ${failedRequests}`)

const { error: delErr } = await db.from('events').delete().eq('id', ev.id)
console.log(delErr ? `Cleanup GAGAL: ${delErr.message}` : 'Cleanup event uji selesai')
process.exit(failedRequests === 0 && inserted === total && !countErr && !delErr ? 0 : 1)
