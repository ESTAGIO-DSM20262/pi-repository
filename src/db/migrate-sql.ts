import 'dotenv/config'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Client } from 'pg'
import { splitSqlStatements } from './sql-statements'

const MIGRATIONS_DIR = join(process.cwd(), 'src', 'db', 'migrations')
const TRACKING_TABLE = 'public.sql_migrations'

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) throw new Error('DATABASE_URL is not set')

  const client = new Client({ connectionString: databaseUrl })
  await client.connect()

  try {
    await client.query(
      `CREATE TABLE IF NOT EXISTS ${TRACKING_TABLE} (
        name text PRIMARY KEY,
        applied_at timestamp without time zone NOT NULL DEFAULT now()
      )`,
    )

    const { rows } = await client.query<{ name: string }>(`SELECT name FROM ${TRACKING_TABLE}`)
    const applied = new Set(rows.map((row) => row.name))

    const files = (await readdir(MIGRATIONS_DIR)).filter((file) => file.endsWith('.sql')).sort()
    const pending = files.filter((file) => !applied.has(file))

    if (pending.length === 0) {
      console.log('SQL migrations: nada pendente.')
      return
    }

    for (const file of pending) {
      const content = await readFile(join(MIGRATIONS_DIR, file), 'utf-8')
      const statements = splitSqlStatements(content)

      await client.query('BEGIN')
      try {
        for (const statement of statements) await client.query(statement)
        await client.query(
          `INSERT INTO ${TRACKING_TABLE} (name) VALUES ($1) ON CONFLICT DO NOTHING`,
          [file],
        )
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }

      console.log(`SQL migrations: aplicada ${file}`)
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error('Falha ao aplicar as SQL migrations:', error)
  process.exit(1)
})
