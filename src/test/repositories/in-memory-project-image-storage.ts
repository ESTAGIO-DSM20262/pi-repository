import { type Either, left, right } from '@/core/either'
import { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'
import type {
  ProjectImageStorage,
  ProjectImageUpload,
} from '@/domain/enterprise/repositories/project-image-storage'

export const IN_MEMORY_IMAGE_BASE_URL = 'https://imagens.test'

export class InMemoryProjectImageStorage implements ProjectImageStorage {
  uploads: ProjectImageUpload[] = []
  removed: string[] = []
  shouldFail = false

  constructor(readonly configured = true) {}

  async upload(file: ProjectImageUpload): Promise<Either<ImageStorageError, { url: string }>> {
    if (this.shouldFail) return left(new ImageStorageError())
    this.uploads.push(file)
    return right({ url: `${IN_MEMORY_IMAGE_BASE_URL}/${file.key}` })
  }

  async remove(urls: string[]) {
    this.removed.push(...urls)
  }

  isOwnUrl(url: string) {
    return url.startsWith(`${IN_MEMORY_IMAGE_BASE_URL}/`)
  }
}
