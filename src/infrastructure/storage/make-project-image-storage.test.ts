import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  isProjectImageStorageConfigured,
  makeProjectImageStorage,
} from './make-project-image-storage'

const storageEnv = {
  IMAGE_STORAGE_DIR: '/app/uploads',
  IMAGE_PUBLIC_URL: 'https://acervo.exemplo.com/uploads',
}

function setEnv(values: Partial<typeof storageEnv>) {
  for (const name of Object.keys(storageEnv))
    vi.stubEnv(name, values[name as keyof typeof storageEnv] ?? '')
}

describe('makeProjectImageStorage', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('fica desligado sem as variáveis e liga quando elas aparecem, sem reiniciar', () => {
    setEnv({})
    expect(isProjectImageStorageConfigured()).toBe(false)

    setEnv(storageEnv)
    expect(isProjectImageStorageConfigured()).toBe(true)
    expect(
      makeProjectImageStorage().isOwnUrl(
        'https://acervo.exemplo.com/uploads/projects/2026/11/a.png',
      ),
    ).toBe(true)
  })

  it('reaproveita o cliente enquanto a configuração é a mesma e troca quando ela muda', () => {
    setEnv(storageEnv)
    const first = makeProjectImageStorage()
    expect(makeProjectImageStorage()).toBe(first)

    setEnv({ ...storageEnv, IMAGE_PUBLIC_URL: 'https://imagens.exemplo.com' })
    const second = makeProjectImageStorage()
    expect(second).not.toBe(first)
    expect(second.isOwnUrl('https://imagens.exemplo.com/projects/2026/11/a.png')).toBe(true)
  })

  it('não liga com URL pública sem HTTPS', () => {
    setEnv({ ...storageEnv, IMAGE_PUBLIC_URL: 'http://acervo.exemplo.com/uploads' })
    expect(isProjectImageStorageConfigured()).toBe(false)
  })
})
