import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ execute: vi.fn() }))
vi.mock('@/db', () => ({ db: { execute: mocks.execute } }))
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  connection: vi.fn(async () => {}),
}))

import { GET } from './route'

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubEnv('TAG', 'sha-abc1234')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('GET /api/health', () => {
  it('responde 200 quando o banco responde', async () => {
    mocks.execute.mockResolvedValue({ rows: [{ '?column?': 1 }] })
    const response = await GET()

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(await response.json()).toEqual({
      status: 'ok',
      database: 'ok',
      version: 'sha-abc1234',
    })
  })

  it('responde 503 quando o banco falha', async () => {
    mocks.execute.mockRejectedValue(new Error('connection refused'))
    const response = await GET()

    expect(response.status).toBe(503)
    expect(await response.json()).toMatchObject({ status: 'error', database: 'error' })
  })

  it('responde 503 quando o banco não responde a tempo', async () => {
    vi.useFakeTimers()
    mocks.execute.mockReturnValue(new Promise(() => {}))
    const pending = GET()
    await vi.advanceTimersByTimeAsync(3000)
    const response = await pending

    expect(response.status).toBe(503)
  })
})
