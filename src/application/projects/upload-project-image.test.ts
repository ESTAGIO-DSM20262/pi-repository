import { describe, expect, it } from 'vitest'
import type { ProjectDirectoryAccount } from '@/domain/enterprise/repositories/project-user-directory'
import { InMemoryProjectImageProcessor } from '@/test/repositories/in-memory-project-image-processor'
import {
  IN_MEMORY_IMAGE_BASE_URL,
  InMemoryProjectImageStorage,
} from '@/test/repositories/in-memory-project-image-storage'
import { InMemoryProjectUserDirectory } from '@/test/repositories/in-memory-project-user-directory'
import {
  findForeignImageUrl,
  listRemovedImageUrls,
  UploadProjectImageUseCase,
} from './upload-project-image'

const accounts: ProjectDirectoryAccount[] = [
  { id: 'prof', email: 'prof@fatec.sp.gov.br', name: 'Prof.', role: 'professor' },
  { id: 'admin', email: 'admin@fatec.sp.gov.br', name: 'Admin', role: 'admin' },
  { id: 'aluno', email: 'aluno@fatec.sp.gov.br', name: 'Aluno', role: 'student' },
]

function png(width: number, height: number, size = 64) {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, height)
  return bytes
}

function setup(configured = true) {
  const storage = new InMemoryProjectImageStorage(configured)
  const processor = new InMemoryProjectImageProcessor()
  const useCase = new UploadProjectImageUseCase(
    new InMemoryProjectUserDirectory(accounts),
    storage,
    processor,
    () => new Date('2026-11-30T12:00:00Z'),
  )
  return { storage, processor, useCase }
}

const validFile = { name: 'tela.png', type: 'image/png', bytes: png(1280, 720) }

describe('UploadProjectImageUseCase', () => {
  it('envia a imagem do professor com variações responsivas', async () => {
    const { storage, useCase } = setup()
    const result = await useCase.execute({ sessionUserId: 'prof', file: validFile })

    expect(result.isRight()).toBe(true)
    expect(storage.uploads).toHaveLength(3)
    expect(storage.uploads[0].key).toMatch(/^projects\/2026\/11\/[0-9a-f-]{36}\.png$/)
    expect(storage.uploads[0].contentType).toBe('image/png')
    expect(storage.uploads[1].key).toMatch(/-thumb\.webp$/)
    expect(storage.uploads[2].key).toMatch(/-display\.webp$/)
    if (result.isRight()) {
      expect(result.value.url).toBe(`${IN_MEMORY_IMAGE_BASE_URL}/${storage.uploads[0].key}`)
      expect(result.value.sources).toEqual([
        { url: `${IN_MEMORY_IMAGE_BASE_URL}/${storage.uploads[1].key}`, width: 480 },
        { url: `${IN_MEMORY_IMAGE_BASE_URL}/${storage.uploads[2].key}`, width: 1200 },
      ])
      expect(result.value.width).toBe(1280)
      expect(result.value.height).toBe(720)
    }
  })

  it('aceita o administrador e recusa aluno e conta desconhecida', async () => {
    const { useCase } = setup()
    expect((await useCase.execute({ sessionUserId: 'admin', file: validFile })).isRight()).toBe(
      true,
    )
    const student = await useCase.execute({ sessionUserId: 'aluno', file: validFile })
    const unknown = await useCase.execute({ sessionUserId: 'x', file: validFile })
    expect(student.isLeft() && student.value.status).toBe(403)
    expect(unknown.isLeft() && unknown.value.status).toBe(403)
  })

  it('devolve 503 quando o armazenamento não está configurado', async () => {
    const { useCase } = setup(false)
    const result = await useCase.execute({ sessionUserId: 'prof', file: validFile })
    expect(result.isLeft() && result.value.status).toBe(503)
  })

  it('aceita imagem estreita e recusa a grande demais ou com conteúdo diferente do tipo', async () => {
    const { storage, useCase } = setup()
    const narrow = await useCase.execute({
      sessionUserId: 'prof',
      file: { ...validFile, bytes: png(200, 720) },
    })
    expect(narrow.isRight()).toBe(true)
    const tooLarge = await useCase.execute({
      sessionUserId: 'prof',
      file: { ...validFile, bytes: png(7000, 720) },
    })
    const heavy = await useCase.execute({
      sessionUserId: 'prof',
      file: { ...validFile, bytes: png(1280, 720, 5 * 1024 * 1024 + 1) },
    })
    const disguised = await useCase.execute({
      sessionUserId: 'prof',
      file: { name: 'foto.jpg', type: 'image/jpeg', bytes: png(1280, 720) },
    })
    const notImage = await useCase.execute({
      sessionUserId: 'prof',
      file: { ...validFile, bytes: new TextEncoder().encode('<script>alert(1)</script>') },
    })

    for (const result of [tooLarge, heavy, disguised, notImage]) {
      expect(result.isLeft() && result.value.status).toBe(400)
    }
    expect(storage.uploads).toHaveLength(3)
  })

  it('devolve 502 quando o envio ao armazenamento falha', async () => {
    const { storage, useCase } = setup()
    storage.shouldFail = true
    const result = await useCase.execute({ sessionUserId: 'prof', file: validFile })
    expect(result.isLeft() && result.value.status).toBe(502)
  })

  it('devolve 502 quando o processamento falha', async () => {
    const { storage, processor, useCase } = setup()
    processor.shouldFail = true
    const result = await useCase.execute({ sessionUserId: 'prof', file: validFile })
    expect(result.isLeft() && result.value.status).toBe(502)
    expect(storage.uploads).toHaveLength(0)
  })
})

describe('regras de URL de imagens', () => {
  const storage = new InMemoryProjectImageStorage()
  const own = `${IN_MEMORY_IMAGE_BASE_URL}/projects/2026/11/a.png`

  it('aponta URL fora do armazenamento, salvo se já estava no projeto', () => {
    expect(findForeignImageUrl([own], storage)).toBeNull()
    expect(findForeignImageUrl([own, 'https://outro.com/x.png'], storage)).toBe(
      'https://outro.com/x.png',
    )
    expect(
      findForeignImageUrl(['https://antigo.com/x.png'], storage, ['https://antigo.com/x.png']),
    ).toBeNull()
  })

  it('lista as imagens que saíram do projeto', () => {
    expect(listRemovedImageUrls(['a', 'b', 'c'], ['b'])).toEqual(['a', 'c'])
  })
})
