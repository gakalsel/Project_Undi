import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

const migrationsDir = path.join(process.cwd(), 'supabase', 'migrations')

function loadMigrations(): string {
  return readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort()
    .map((file) => readFileSync(path.join(migrationsDir, file), 'utf8'))
    .join('\n')
}

type DrawRow = {
  draw_id: string
  draw_number: number
  position: number
  participant_id: string
  nrp: string
  name: string
}

let db: PGlite

async function createEvent(slug = 'uji'): Promise<string> {
  const res = await db.query<{ id: string }>(
    `insert into events (name, event_date, slug) values ('Event Uji', '2026-12-31', $1) returning id`,
    [slug],
  )
  return res.rows[0].id
}

async function addParticipants(eventId: string, count: number, prefix = 'T'): Promise<string[]> {
  const ids: string[] = []
  for (let i = 1; i <= count; i++) {
    const nrp = `${prefix}-${String(i).padStart(2, '0')}`
    const res = await db.query<{ id: string }>(
      `insert into participants (event_id, nrp, name) values ($1, $2, $3) returning id`,
      [eventId, nrp, `Peserta ${i}`],
    )
    ids.push(res.rows[0].id)
  }
  return ids
}

async function draw(eventId: string, count: number, requestId: string): Promise<DrawRow[]> {
  const res = await db.query<DrawRow>(
    `select * from perform_draw($1, $2, $3)`,
    [eventId, count, requestId],
  )
  return res.rows
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const res = await db.query<{ n: number }>(sql, params)
  return Number(res.rows[0].n)
}

beforeEach(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
  `)
  await db.exec(loadMigrations())
})

afterEach(async () => {
  await db.close()
})

describe('skema', () => {
  it('menolak NRP yang sama di event yang sama tapi membolehkannya di event lain', async () => {
    const e1 = await createEvent('satu')
    const e2 = await createEvent('dua')
    await db.query(`insert into participants (event_id, nrp, name) values ($1, 'T-01', 'Budi')`, [e1])
    await expect(
      db.query(`insert into participants (event_id, nrp, name) values ($1, 'T-01', 'Budi Lain')`, [e1]),
    ).rejects.toThrow(/duplicate key/i)
    await expect(
      db.query(`insert into participants (event_id, nrp, name) values ($1, 'T-01', 'Budi')`, [e2]),
    ).resolves.toBeDefined()
  })

  it('menolak NRP lebih pendek dari 3 karakter', async () => {
    const e1 = await createEvent()
    await expect(
      db.query(`insert into participants (event_id, nrp, name) values ($1, 'ab', 'Budi')`, [e1]),
    ).rejects.toThrow(/check constraint/i)
  })
})

describe('perform_draw', () => {
  it('memilih N peserta berbeda yang belum menang dengan posisi 1..N dan draw_number 1', async () => {
    const eventId = await createEvent()
    const allIds = await addParticipants(eventId, 25)
    const rows = await draw(eventId, 10, randomUUID())
    expect(rows).toHaveLength(10)
    expect(new Set(rows.map((r) => r.draw_number))).toEqual(new Set([1]))
    expect(rows.map((r) => r.position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(new Set(rows.map((r) => r.participant_id)).size).toBe(10)
    for (const r of rows) expect(allIds).toContain(r.participant_id)
    expect(rows[0].nrp).toMatch(/^T-\d{2}$/)
    expect(rows[0].name).toMatch(/^Peserta \d+$/)
  })

  it('idempoten untuk request_id sama: tidak membuat draw baru dan tetap jalan walau kolam sudah habis', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 25)
    const req1 = randomUUID()
    const first = await draw(eventId, 10, req1)
    const again = await draw(eventId, 10, req1)
    expect(again.map((r) => r.draw_id)).toEqual(first.map((r) => r.draw_id))
    expect(again.map((r) => r.participant_id)).toEqual(first.map((r) => r.participant_id))
    expect(await count(`select count(*)::int as n from draws where event_id = $1`, [eventId])).toBe(1)
    // habiskan sisa kolam, lalu panggil ulang request lama
    await draw(eventId, 15, randomUUID())
    const retryAfterEmpty = await draw(eventId, 10, req1)
    expect(retryAfterEmpty.map((r) => r.participant_id)).toEqual(first.map((r) => r.participant_id))
    expect(await count(`select count(*)::int as n from draws where event_id = $1`, [eventId])).toBe(2)
  })

  it('menolak NOT_ENOUGH_PARTICIPANTS tanpa menulis draw saat sisa kolam kurang', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 25)
    await draw(eventId, 10, randomUUID())
    await expect(draw(eventId, 20, randomUUID())).rejects.toThrow(/NOT_ENOUGH_PARTICIPANTS/)
    expect(await count(`select count(*)::int as n from draws where event_id = $1`, [eventId])).toBe(1)
    expect(await count(`select count(*)::int as n from winners where event_id = $1`, [eventId])).toBe(10)
  })

  it('undian kedua tidak mengulang pemenang pertama dan daftar peserta tetap utuh', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 25)
    const first = await draw(eventId, 10, randomUUID())
    const second = await draw(eventId, 5, randomUUID())
    expect(second).toHaveLength(5)
    expect(new Set(second.map((r) => r.draw_number))).toEqual(new Set([2]))
    expect(second.map((r) => r.position)).toEqual([1, 2, 3, 4, 5])
    const firstIds = new Set(first.map((r) => r.participant_id))
    for (const r of second) expect(firstIds.has(r.participant_id)).toBe(false)
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(25)
  })

  it('menolak INVALID_COUNT dan EVENT_NOT_FOUND', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 5)
    await expect(draw(eventId, 0, randomUUID())).rejects.toThrow(/INVALID_COUNT/)
    await expect(draw(eventId, 1001, randomUUID())).rejects.toThrow(/INVALID_COUNT/)
    await expect(draw(randomUUID(), 1, randomUUID())).rejects.toThrow(/EVENT_NOT_FOUND/)
  })
})

describe('undo_last_draw', () => {
  it('menghapus draw terakhir, mengembalikan pemenang ke kolam, peserta tetap utuh', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 25)
    const first = await draw(eventId, 10, randomUUID())
    await draw(eventId, 5, randomUUID())
    const undone = await db.query<{ undo_last_draw: number }>(`select undo_last_draw($1)`, [eventId])
    expect(undone.rows[0].undo_last_draw).toBe(2)
    expect(await count(`select count(*)::int as n from draws where event_id = $1`, [eventId])).toBe(1)
    expect(await count(`select count(*)::int as n from winners where event_id = $1`, [eventId])).toBe(10)
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(25)
    const eligible = await count(
      `select count(*)::int as n from participants p where p.event_id = $1
         and not exists (select 1 from winners w where w.participant_id = p.id)`,
      [eventId],
    )
    expect(eligible).toBe(15)
    const next = await draw(eventId, 5, randomUUID())
    expect(new Set(next.map((r) => r.draw_number))).toEqual(new Set([2]))
    const firstIds = new Set(first.map((r) => r.participant_id))
    for (const r of next) expect(firstIds.has(r.participant_id)).toBe(false)
    // undian pengganti tadi juga bernomor 2, jadi undo berikutnya menghapusnya
    const undoneAgain = await db.query<{ undo_last_draw: number }>(`select undo_last_draw($1)`, [eventId])
    expect(undoneAgain.rows[0].undo_last_draw).toBe(2)
    expect(await count(`select count(*)::int as n from winners where event_id = $1`, [eventId])).toBe(10)
    const undoneThird = await db.query<{ undo_last_draw: number }>(`select undo_last_draw($1)`, [eventId])
    expect(undoneThird.rows[0].undo_last_draw).toBe(1)
    expect(await count(`select count(*)::int as n from winners where event_id = $1`, [eventId])).toBe(0)
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(25)
  })

  it('menolak NO_DRAW_TO_UNDO dan EVENT_NOT_FOUND', async () => {
    const eventId = await createEvent()
    await expect(db.query(`select undo_last_draw($1)`, [eventId])).rejects.toThrow(/NO_DRAW_TO_UNDO/)
    await expect(db.query(`select undo_last_draw($1)`, [randomUUID()])).rejects.toThrow(/EVENT_NOT_FOUND/)
  })
})

describe('check_in', () => {
  it('menyisipkan peserta dan mengembalikan ok, duplikat dikembalikan duplicate', async () => {
    const eventId = await createEvent('satu')
    const call = async (slug: string, nrp: string, name: string) => {
      const res = await db.query<{ check_in: string }>(`select check_in($1, $2, $3)`, [slug, nrp, name])
      return res.rows[0].check_in
    }
    expect(await call('satu', 'A12-B', 'Budi Santoso')).toBe('ok')
    expect(await call('satu', 'A12-B', 'Budi Lagi')).toBe('duplicate')
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(1)
    const row = await db.query<{ nrp: string; name: string }>(`select nrp, name from participants where event_id = $1`, [eventId])
    expect(row.rows[0]).toEqual({ nrp: 'A12-B', name: 'Budi Santoso' })
  })

  it('mengembalikan event_not_found untuk slug tak dikenal dan closed saat absen ditutup', async () => {
    const eventId = await createEvent('tutup')
    await db.query(`update events set checkin_open = false where id = $1`, [eventId])
    const call = async (slug: string) => {
      const res = await db.query<{ check_in: string }>(`select check_in($1, 'X-01', 'Budi')`, [slug])
      return res.rows[0].check_in
    }
    expect(await call('tutup')).toBe('closed')
    expect(await call('tidak-ada')).toBe('event_not_found')
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(0)
  })

  it('meneruskan error constraint untuk input tidak valid (validasi utama di aplikasi)', async () => {
    await createEvent('invalid')
    await expect(db.query(`select check_in('invalid', 'ab', 'Budi')`)).rejects.toThrow(/check constraint/i)
  })
})

describe('void pemenang (voided_at)', () => {
  it('pemenang yang dihanguskan tidak ikut terundi lagi, tapi tetap tercatat di riwayat', async () => {
    const eventId = await createEvent('void')
    await addParticipants(eventId, 8)
    const first = await draw(eventId, 3, randomUUID())
    const voidedId = first[0].participant_id
    await db.query(`update winners set voided_at = now() where participant_id = $1`, [voidedId])

    const active = await count(
      `select count(*)::int as n from winners where event_id = $1 and voided_at is null`,
      [eventId],
    )
    const total = await count(`select count(*)::int as n from winners where event_id = $1`, [eventId])
    expect(active).toBe(2)
    expect(total).toBe(3)

    const second = await draw(eventId, 2, randomUUID())
    for (const row of second) {
      expect(first.some((f) => f.participant_id === row.participant_id)).toBe(false)
    }
    expect(await count(`select count(*)::int as n from participants where event_id = $1`, [eventId])).toBe(8)
  })
})

describe('hak akses', () => {
  it('anon tidak bisa membaca tabel maupun memanggil perform_draw', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 3)
    await db.exec('set role anon')
    try {
      await expect(db.query(`select * from events`)).rejects.toThrow(/permission denied/i)
      await expect(db.query(`select * from perform_draw($1, 1, $2)`, [eventId, randomUUID()])).rejects.toThrow(
        /permission denied/i,
      )
    } finally {
      await db.exec('reset role')
    }
  })

  it('service_role bisa membaca tabel dan memanggil perform_draw', async () => {
    const eventId = await createEvent()
    await addParticipants(eventId, 3)
    await db.exec('set role service_role')
    try {
      expect(await count(`select count(*)::int as n from events`)).toBe(1)
      const res = await db.query(`select * from perform_draw($1, 2, $2)`, [eventId, randomUUID()])
      expect(res.rows).toHaveLength(2)
    } finally {
      await db.exec('reset role')
    }
  })
})
