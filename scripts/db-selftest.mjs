// Selftest integrasi untuk Supabase (jalankan setelah migrasi 0001_init.sql).
// Pemakaian: npm run test:db   (butuh NEXT_PUBLIC_SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY di .env.local)
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Set NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local')
  process.exit(1)
}

const db = createClient(url, key, { auth: { persistSession: false } })

let failed = 0
function check(name, cond) {
  if (cond) console.log(`PASS: ${name}`)
  else {
    failed++
    console.log(`FAIL: ${name}`)
  }
}

const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x))

async function countRows(table, eventId) {
  const { count, error } = await db.from(table).select('*', { count: 'exact', head: true }).eq('event_id', eventId)
  if (error) throw error
  return count ?? 0
}

async function eligibleCount(eventId) {
  const [{ data: parts, error: e1 }, { data: wins, error: e2 }] = await Promise.all([
    db.from('participants').select('id').eq('event_id', eventId),
    db.from('winners').select('participant_id').eq('event_id', eventId),
  ])
  if (e1) throw e1
  if (e2) throw e2
  const won = new Set(wins.map((w) => w.participant_id))
  return parts.filter((p) => !won.has(p.id)).length
}

const suffix = Math.random().toString(36).slice(2, 8)
const createdEventIds = []

try {
  const { data: ev, error: evErr } = await db
    .from('events')
    .insert({ name: 'Selftest', event_date: '2026-12-31', slug: `selftest-${suffix}` })
    .select('id')
    .single()
  if (evErr) throw evErr
  const eventId = ev.id
  createdEventIds.push(eventId)

  const { data: ev2, error: ev2Err } = await db
    .from('events')
    .insert({ name: 'Selftest 2', event_date: '2026-12-31', slug: `selftest2-${suffix}` })
    .select('id')
    .single()
  if (ev2Err) throw ev2Err
  const event2Id = ev2.id
  createdEventIds.push(event2Id)

  const participants = Array.from({ length: 25 }, (_, i) => ({
    event_id: eventId,
    nrp: `T-${String(i + 1).padStart(2, '0')}`,
    name: `Peserta ${i + 1}`,
  }))
  const { error: pErr } = await db.from('participants').insert(participants)
  if (pErr) throw pErr

  const req1 = randomUUID()
  const req2 = randomUUID()
  const req3 = randomUUID()

  // a
  const { data: a, error: aErr } = await db.rpc('perform_draw', {
    p_event_id: eventId,
    p_count: 10,
    p_request_id: req1,
  })
  if (aErr) throw aErr
  const aIds = new Set(a.map((r) => r.participant_id))
  check('a. draw 10: 10 baris, draw_number 1, posisi 1..10 unik, peserta unik', a.length === 10 &&
    a.every((r) => r.draw_number === 1) &&
    sameSet(new Set(a.map((r) => r.position)), new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])) &&
    aIds.size === 10)
  const drawId1 = a[0]?.draw_id

  // b
  const { data: b, error: bErr } = await db.rpc('perform_draw', {
    p_event_id: eventId,
    p_count: 10,
    p_request_id: req1,
  })
  check('b. request_id sama: draw_id sama, peserta sama, draws tetap 1', !bErr &&
    sameSet(new Set(b.map((r) => r.draw_id)), new Set([drawId1])) &&
    sameSet(new Set(b.map((r) => r.participant_id)), aIds) &&
    (await countRows('draws', eventId)) === 1)

  // c
  const { error: cErr } = await db.rpc('perform_draw', {
    p_event_id: eventId,
    p_count: 20,
    p_request_id: req2,
  })
  check('c. sisa kurang: NOT_ENOUGH_PARTICIPANTS, draws tetap 1', Boolean(cErr) &&
    cErr.message.includes('NOT_ENOUGH_PARTICIPANTS') &&
    (await countRows('draws', eventId)) === 1)

  // d
  const { data: d, error: dErr } = await db.rpc('perform_draw', {
    p_event_id: eventId,
    p_count: 5,
    p_request_id: req3,
  })
  check('d. undian kedua: 5 baris, draw_number 2, tanpa pemenang lama', !dErr &&
    d.length === 5 &&
    d.every((r) => r.draw_number === 2) &&
    d.every((r) => !aIds.has(r.participant_id)))

  // e
  const { error: dupErr } = await db
    .from('participants')
    .insert({ event_id: eventId, nrp: 'T-01', name: 'Duplikat' })
  const { error: otherErr } = await db
    .from('participants')
    .insert({ event_id: event2Id, nrp: 'T-01', name: 'Event Lain' })
  check('e. NRP sama ditolak di event sama, boleh di event lain', dupErr?.code === '23505' && !otherErr)

  // f
  const { data: f, error: fErr } = await db.rpc('undo_last_draw', { p_event_id: eventId })
  check('f. undo: draw 2 terhapus, pemenangnya hilang, peserta tetap 25, eligible 15', !fErr &&
    f === 2 &&
    (await countRows('draws', eventId)) === 1 &&
    (await countRows('winners', eventId)) === 10 &&
    (await countRows('participants', eventId)) === 25 &&
    (await eligibleCount(eventId)) === 15)

  // g
  const { data: g, error: gErr } = await db.rpc('undo_last_draw', { p_event_id: eventId })
  check('g. undo lagi: draw 1 terhapus, winners kosong, peserta tetap 25, eligible 25', !gErr &&
    g === 1 &&
    (await countRows('draws', eventId)) === 0 &&
    (await countRows('winners', eventId)) === 0 &&
    (await countRows('participants', eventId)) === 25 &&
    (await eligibleCount(eventId)) === 25)

  // h
  const { error: hErr } = await db.rpc('undo_last_draw', { p_event_id: eventId })
  check('h. undo tanpa draw: NO_DRAW_TO_UNDO', Boolean(hErr) && hErr.message.includes('NO_DRAW_TO_UNDO'))

  // j. check_in (RPC satu round-trip) — pakai event terpisah agar hitungan event utama tidak terganggu
  const { data: ev3, error: ev3Err } = await db
    .from('events')
    .insert({ name: 'Selftest Checkin', event_date: '2026-12-31', slug: `selftest3-${suffix}` })
    .select('id, slug')
    .single()
  if (ev3Err) throw ev3Err
  createdEventIds.push(ev3.id)

  const checkIn = async (slug, nrp, name) => {
    const { data, error } = await db.rpc('check_in', { p_slug: slug, p_nrp: nrp, p_name: name })
    return { data, error }
  }
  const ciOk = await checkIn(ev3.slug, 'C-01', 'Budi')
  const ciDup = await checkIn(ev3.slug, 'C-01', 'Budi Lain')
  await db.from('events').update({ checkin_open: false }).eq('id', ev3.id)
  const ciClosed = await checkIn(ev3.slug, 'C-02', 'Siti')
  const ciMissing = await checkIn('slug-tidak-ada-di-selftest', 'C-03', 'Andi')
  const { count: ciCount, error: ciCountErr } = await db
    .from('participants')
    .select('*', { count: 'exact', head: true })
    .eq('event_id', ev3.id)
  check('j. check_in: ok, duplicate, closed, event_not_found, hanya 1 peserta tersimpan', !ciCountErr &&
    !ciOk.error && ciOk.data === 'ok' &&
    !ciDup.error && ciDup.data === 'duplicate' &&
    !ciClosed.error && ciClosed.data === 'closed' &&
    !ciMissing.error && ciMissing.data === 'event_not_found' &&
    ciCount === 1)

  // k. void pemenang (voided_at): peserta yang dihanguskan tidak ikut terundi lagi
  const { data: ev4, error: ev4Err } = await db
    .from('events')
    .insert({ name: 'Selftest Void', event_date: '2026-12-31', slug: `selftest4-${suffix}` })
    .select('id')
    .single()
  if (ev4Err) throw ev4Err
  createdEventIds.push(ev4.id)
  await db.from('participants').insert([
    { event_id: ev4.id, nrp: 'V-01', name: 'Void 1' },
    { event_id: ev4.id, nrp: 'V-02', name: 'Void 2' },
    { event_id: ev4.id, nrp: 'V-03', name: 'Void 3' },
  ])
  const { data: vDraw, error: vDrawErr } = await db.rpc('perform_draw', {
    p_event_id: ev4.id,
    p_count: 1,
    p_request_id: randomUUID(),
  })
  if (vDrawErr) throw vDrawErr
  const voidedParticipantId = vDraw[0].participant_id
  const { error: voidErr } = await db
    .from('winners')
    .update({ voided_at: new Date().toISOString() })
    .eq('participant_id', voidedParticipantId)
  const { data: activeWinners, error: activeErr } = await db
    .from('winners')
    .select('participant_id')
    .eq('event_id', ev4.id)
    .is('voided_at', null)
  const { data: vReplacement, error: vReplErr } = await db.rpc('perform_draw', {
    p_event_id: ev4.id,
    p_count: 1,
    p_request_id: randomUUID(),
  })
  check('k. void: pemenang hangus tidak ikut terundi lagi, pengganti dari sisa kolam', !voidErr &&
    !activeErr && activeWinners.length === 0 &&
    !vReplErr && vReplacement.length === 1 &&
    vReplacement[0].participant_id !== voidedParticipantId &&
    vReplacement[0].draw_number === 2)

  // i (cleanup di finally di bawah)
} catch (err) {
  failed++
  console.error('FAIL: error tak terduga:', err?.message ?? err)
} finally {
  // i
  try {
    if (createdEventIds.length) {
      const { error: delErr } = await db.from('events').delete().in('id', createdEventIds)
      check('i. cleanup event uji (cascade)', !delErr)
    }
  } catch (err) {
    failed++
    console.error('FAIL: cleanup:', err?.message ?? err)
  }
  console.log(`\n${failed === 0 ? 'SEMUA LULUS' : `${failed} GAGAL`}`)
  process.exit(failed > 0 ? 1 : 0)
}
