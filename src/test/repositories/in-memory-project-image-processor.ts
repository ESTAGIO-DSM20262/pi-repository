import { type Either, left, right } from '@/core/either'
import { PROJECT_IMAGE_VARIANTS } from '@/domain/enterprise/entities/project-images'
import { ImageProcessingError } from '@/domain/enterprise/errors/image-processing-error'
import type {
  ProcessedProjectImage,
  ProjectImageProcessor,
} from '@/domain/enterprise/repositories/project-image-processor'

export class InMemoryProjectImageProcessor implements ProjectImageProcessor {
  shouldFail = false

  async process(): Promise<Either<ImageProcessingError, ProcessedProjectImage>> {
    if (this.shouldFail) return left(new ImageProcessingError())
    return right({
      width: 1280,
      height: 720,
      variants: PROJECT_IMAGE_VARIANTS.map((variant) => ({
        name: variant.name,
        width: variant.width,
        body: new Uint8Array([variant.width]),
        contentType: 'image/webp',
      })),
    })
  }
}
