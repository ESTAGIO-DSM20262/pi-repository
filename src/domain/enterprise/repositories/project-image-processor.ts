import type { Either } from '@/core/either'
import type { ProjectImageVariantName } from '@/domain/enterprise/entities/project-images'
import type { ImageProcessingError } from '@/domain/enterprise/errors/image-processing-error'

export interface ProjectImageVariantFile {
  name: ProjectImageVariantName
  width: number
  body: Uint8Array
  contentType: string
}

export interface ProcessedProjectImage {
  width: number
  height: number
  variants: ProjectImageVariantFile[]
}

export interface ProjectImageProcessor {
  process(bytes: Uint8Array): Promise<Either<ImageProcessingError, ProcessedProjectImage>>
}
