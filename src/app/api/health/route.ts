import { sql } from 'drizzle-orm'
import { connection, NextResponse } from 'next/server'
import { db } from '@/db'

const DATABASE_TIMEOUT_MS = 3000
const NO_STORE = { 'Cache-Control': 'no-store' }

async function checkDatabase() {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Database check timed out')), DATABASE_TIMEOUT_MS)
  })
  try {
    await Promise.race([db.execute(sql`select 1`), timeout])
    return true
  } catch (error) {
    console.error('[health] database check failed', error)
    return false
  } finally {
    clearTimeout(timer)
  }
}

export async function GET() {
  await connection()
  const databaseOk = await checkDatabase()
  return NextResponse.json(
    {
      status: databaseOk ? 'ok' : 'error',
      database: databaseOk ? 'ok' : 'error',
      version: process.env.TAG ?? null,
    },
    { status: databaseOk ? 200 : 503, headers: NO_STORE },
  )
}
