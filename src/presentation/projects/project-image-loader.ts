import type { ImageLoader } from 'next/image'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import { projectImageUrlForWidth } from '@/domain/enterprise/entities/project-images'

export function makeProjectImageLoader(image: ProjectImage): ImageLoader {
  return ({ width }) => projectImageUrlForWidth(image, width)
}
