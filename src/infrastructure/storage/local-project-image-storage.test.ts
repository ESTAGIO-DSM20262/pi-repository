import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LocalProjectImageStorage } from './local-project-image-storage'

const publicUrl = 'https://acervo.exemplo.com/uploads'

describe('LocalProjectImageStorage', () => {
  let directory: string
  let storage: LocalProjectImageStorage

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'acervo-uploads-'))
    storage = new LocalProjectImageStorage({ directory, publicUrl: `${publicUrl}/` })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('grava o arquivo no disco e devolve a URL pública', async () => {
    const body = new Uint8Array([1, 2, 3])
    const result = await storage.upload({
      key: 'projects/2026/12/a.png',
      body,
      contentType: 'image/png',
    })

    expect(result.isRight() && result.value.url).toBe(`${publicUrl}/projects/2026/12/a.png`)
    expect(new Uint8Array(await readFile(join(directory, 'projects/2026/12/a.png')))).toEqual(body)
  })

  it('recusa chaves que saem da pasta', async () => {
    const result = await storage.upload({
      key: 'projects/../../etc/passwd',
      body: new Uint8Array([1]),
      contentType: 'image/png',
    })
    expect(result.isLeft()).toBe(true)
  })

  it('apaga só arquivos próprios e ignora os que já não existem', async () => {
    await storage.upload({
      key: 'projects/2026/12/b.png',
      body: new Uint8Array([1]),
      contentType: 'image/png',
    })

    await storage.remove([
      `${publicUrl}/projects/2026/12/b.png`,
      `${publicUrl}/projects/2026/12/missing.png`,
      'https://outro.exemplo.com/projects/2026/12/b.png',
    ])

    await expect(stat(join(directory, 'projects/2026/12/b.png'))).rejects.toThrow()
  })

  it('reconhece apenas URLs do próprio armazenamento', () => {
    expect(storage.isOwnUrl(`${publicUrl}/projects/2026/12/a.png`)).toBe(true)
    expect(storage.isOwnUrl(`${publicUrl}/outros/a.png`)).toBe(false)
    expect(storage.isOwnUrl('https://pub-x.r2.dev/projects/2026/12/a.png')).toBe(false)
  })

  it('extrai a chave apenas de URLs próprias', () => {
    expect(storage.keyOf(`${publicUrl}/projects/2026/12/a.png`)).toBe('projects/2026/12/a.png')
    expect(storage.keyOf('https://outro.exemplo.com/projects/2026/12/a.png')).toBeNull()
  })
})
