import type { Either } from '@/core/either'
import type { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'

export interface ProjectImageUpload {
  key: string
  body: Uint8Array
  contentType: string
}

export interface ProjectImageStorage {
  readonly configured: boolean
  upload(file: ProjectImageUpload): Promise<Either<ImageStorageError, { url: string }>>
  remove(urls: string[]): Promise<void>
  isOwnUrl(url: string): boolean
}
