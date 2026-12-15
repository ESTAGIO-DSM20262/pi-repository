import sharp from 'sharp'
import { left, right } from '@/core/either'
import { PROJECT_IMAGE_VARIANTS } from '@/domain/enterprise/entities/project-images'
import { ImageProcessingError } from '@/domain/enterprise/errors/image-processing-error'
import type {
  ProjectImageProcessor,
  ProjectImageVariantFile,
} from '@/domain/enterprise/repositories/project-image-processor'

export class SharpProjectImageProcessor implements ProjectImageProcessor {
  async process(bytes: Uint8Array): Promise<Awaited<ReturnType<ProjectImageProcessor['process']>>> {
    try {
      const metadata = await sharp(bytes).metadata()
      if (!metadata.width || !metadata.height) return left(new ImageProcessingError())

      const variants: ProjectImageVariantFile[] = []
      for (const variant of PROJECT_IMAGE_VARIANTS) {
        const body = await sharp(bytes)
          .resize({ width: variant.width, withoutEnlargement: true })
          .webp({ quality: 78 })
          .toBuffer()
        variants.push({
          name: variant.name,
          width: variant.width,
          body: new Uint8Array(body),
          contentType: 'image/webp',
        })
      }

      return right({ width: metadata.width, height: metadata.height, variants })
    } catch {
      return left(new ImageProcessingError())
    }
  }
}
