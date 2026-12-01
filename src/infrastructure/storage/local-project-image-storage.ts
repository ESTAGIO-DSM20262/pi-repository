import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { type Either, left, right } from '@/core/either'
import { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'
import type {
  ProjectImageStorage,
  ProjectImageUpload,
} from '@/domain/enterprise/repositories/project-image-storage'

export interface LocalImageStorageConfig {
  directory: string
  publicUrl: string
}

const KEY_PATTERN = /^projects\/[\w./-]+$/

function isSafeKey(key: string) {
  return KEY_PATTERN.test(key) && !key.includes('..') && !key.includes('//')
}

export class LocalProjectImageStorage implements ProjectImageStorage {
  readonly configured = true
  private readonly directory: string
  private readonly publicUrl: string

  constructor(config: LocalImageStorageConfig) {
    this.directory = config.directory
    this.publicUrl = config.publicUrl.replace(/\/+$/, '')
  }

  async upload(file: ProjectImageUpload): Promise<Either<ImageStorageError, { url: string }>> {
    if (!isSafeKey(file.key)) return left(new ImageStorageError('Invalid image key'))
    const target = join(this.directory, file.key)
    const temporary = `${target}.${randomUUID()}.tmp`
    try {
      await mkdir(dirname(target), { recursive: true })
      await writeFile(temporary, file.body, { mode: 0o644 })
      await rename(temporary, target)
      return right({ url: `${this.publicUrl}/${file.key}` })
    } catch (error) {
      console.error('[LocalProjectImageStorage.upload]', error)
      await rm(temporary, { force: true }).catch(() => {})
      return left(new ImageStorageError())
    }
  }

  async remove(urls: string[]) {
    for (const url of urls) {
      const key = this.keyOf(url)
      if (!key) continue
      try {
        await unlink(join(this.directory, key))
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.error('[LocalProjectImageStorage.remove]', error)
        }
      }
    }
  }

  isOwnUrl(url: string) {
    return this.keyOf(url) !== null
  }

  private keyOf(url: string) {
    const prefix = `${this.publicUrl}/`
    if (!url.startsWith(prefix)) return null
    const key = url.slice(prefix.length)
    return isSafeKey(key) ? key : null
  }
}
