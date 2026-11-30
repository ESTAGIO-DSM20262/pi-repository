import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isProjectImageStorageConfigured,
  makeProjectImageStorage,
} from './make-project-image-storage'

const r2Env = {
  R2_ACCOUNT_ID: 'account',
  R2_ACCESS_KEY_ID: 'key',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'acervo-imagens',
  R2_PUBLIC_URL: 'https://pub-test.r2.dev',
}

function setEnv(values: Partial<typeof r2Env>) {
  for (const name of Object.keys(r2Env)) vi.stubEnv(name, values[name as keyof typeof r2Env] ?? '')
}

describe('makeProjectImageStorage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('fica desligado sem as variáveis e liga quando elas aparecem, sem reiniciar', () => {
    setEnv({})
    expect(isProjectImageStorageConfigured()).toBe(false)

    setEnv(r2Env)
    expect(isProjectImageStorageConfigured()).toBe(true)
    expect(
      makeProjectImageStorage().isOwnUrl('https://pub-test.r2.dev/projects/2026/11/a.png'),
    ).toBe(true)
  })

  it('reaproveita o cliente enquanto a configuração é a mesma e troca quando ela muda', () => {
    setEnv(r2Env)
    const first = makeProjectImageStorage()
    expect(makeProjectImageStorage()).toBe(first)

    setEnv({ ...r2Env, R2_PUBLIC_URL: 'https://imagens.exemplo.com' })
    const second = makeProjectImageStorage()
    expect(second).not.toBe(first)
    expect(second.isOwnUrl('https://imagens.exemplo.com/projects/2026/11/a.png')).toBe(true)
  })

  it('não liga com URL pública sem HTTPS', () => {
    setEnv({ ...r2Env, R2_PUBLIC_URL: 'http://pub-test.r2.dev' })
    expect(isProjectImageStorageConfigured()).toBe(false)
  })
})
