import { DeleteObjectsCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { type Either, left, right } from '@/core/either'
import { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'
import type {
  ProjectImageStorage,
  ProjectImageUpload,
} from '@/domain/enterprise/repositories/project-image-storage'

export interface R2Config {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
  publicUrl: string
}

const MAX_DELETE_BATCH = 1000

export class R2ProjectImageStorage implements ProjectImageStorage {
  readonly configured = true
  private readonly client: S3Client
  private readonly bucket: string
  private readonly publicUrl: string

  constructor(config: R2Config) {
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    })
    this.bucket = config.bucket
    this.publicUrl = config.publicUrl.replace(/\/+$/, '')
  }

  async upload(file: ProjectImageUpload): Promise<Either<ImageStorageError, { url: string }>> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: file.key,
          Body: file.body,
          ContentType: file.contentType,
          CacheControl: 'public, max-age=31536000, immutable',
        }),
      )
      return right({ url: `${this.publicUrl}/${file.key}` })
    } catch (error) {
      console.error('[R2ProjectImageStorage.upload]', error)
      return left(new ImageStorageError())
    }
  }

  async remove(urls: string[]) {
    const keys = urls.flatMap((url) => {
      const key = this.keyOf(url)
      return key ? [key] : []
    })
    for (let start = 0; start < keys.length; start += MAX_DELETE_BATCH) {
      const batch = keys.slice(start, start + MAX_DELETE_BATCH)
      try {
        await this.client.send(
          new DeleteObjectsCommand({
            Bucket: this.bucket,
            Delete: { Objects: batch.map((Key) => ({ Key })), Quiet: true },
          }),
        )
      } catch (error) {
        console.error('[R2ProjectImageStorage.remove]', error)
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
    return /^projects\/[\w./-]+$/.test(key) && !key.includes('..') ? key : null
  }
}
