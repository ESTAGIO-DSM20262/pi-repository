import { type Either, left, right } from '@/core/either'
import type { ProjectImage, ProjectImageOrientation } from './project'

export const PROJECT_IMAGE_LIMITS = {
  maxBytes: 5 * 1024 * 1024,
  maxFiles: 3,
  maxSidePx: 6000,
  maxTitleLength: 80,
  mimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
  extensions: ['png', 'jpg', 'jpeg', 'webp'],
} as const

export const PROJECT_IMAGE_ACCEPT = PROJECT_IMAGE_LIMITS.mimeTypes.join(',')

export const PROJECT_IMAGE_VARIANTS = [
  { name: 'thumb', width: 480 },
  { name: 'display', width: 1200 },
] as const

export type ProjectImageVariantName = (typeof PROJECT_IMAGE_VARIANTS)[number]['name']

export const PROJECT_IMAGE_ORIENTATIONS: {
  value: ProjectImageOrientation
  label: string
  hint: string
}[] = [
  { value: 'horizontal', label: 'Horizontal', hint: 'Sites e sistemas web (paisagem)' },
  { value: 'vertical', label: 'Vertical', hint: 'Aplicativos mobile (retrato)' },
]

export interface ProjectImageCandidate {
  name: string
  size: number
  type: string
  width?: number
  height?: number
}

export class ProjectImageRejection {
  constructor(readonly message: string) {}
}

function formatMegabytes(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`
}

export function validateProjectImage(
  file: ProjectImageCandidate,
  currentCount = 0,
): Either<ProjectImageRejection, void> {
  const limits = PROJECT_IMAGE_LIMITS
  if (currentCount >= limits.maxFiles) {
    return left(new ProjectImageRejection(`Envie no máximo ${limits.maxFiles} imagens.`))
  }
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const allowedType = (limits.mimeTypes as readonly string[]).includes(file.type)
  const allowedExtension = (limits.extensions as readonly string[]).includes(extension)
  if (!allowedType || !allowedExtension) {
    return left(new ProjectImageRejection('Use imagens nos formatos PNG, JPG ou WEBP.'))
  }
  if (file.size <= 0) return left(new ProjectImageRejection('O arquivo de imagem está vazio.'))
  if (file.size > limits.maxBytes) {
    return left(
      new ProjectImageRejection(
        `Cada imagem deve ter no máximo ${formatMegabytes(limits.maxBytes)}.`,
      ),
    )
  }
  if (file.width !== undefined && file.height !== undefined) {
    if (Math.max(file.width, file.height) > limits.maxSidePx) {
      return left(
        new ProjectImageRejection(
          `A maior lateral da imagem deve ter no máximo ${limits.maxSidePx} px.`,
        ),
      )
    }
  }
  return right(undefined)
}

export function suggestImageOrientation(width: number, height: number): ProjectImageOrientation {
  return height > width ? 'vertical' : 'horizontal'
}

export function isProjectImageOrientation(value: unknown): value is ProjectImageOrientation {
  return value === 'horizontal' || value === 'vertical'
}

export function swapImagePositions<T>(images: T[], from: number, to: number): T[] {
  const exists = (index: number) => index >= 0 && index < images.length
  if (from === to || !exists(from) || !exists(to)) return images
  const next = [...images]
  next[from] = images[to]
  next[to] = images[from]
  return next
}

export function projectImageVariantKey(key: string, name: ProjectImageVariantName) {
  const dot = key.lastIndexOf('.')
  const base = dot > 0 ? key.slice(0, dot) : key
  return `${base}-${name}.webp`
}

export function projectImageUrlForWidth(
  image: Pick<ProjectImage, 'url' | 'sources'>,
  width: number,
) {
  const sources = [...(image.sources ?? [])].sort((a, b) => a.width - b.width)
  if (sources.length === 0) return image.url
  return (sources.find((source) => source.width >= width) ?? sources[sources.length - 1]).url
}

export function listProjectImageUrls(image: Pick<ProjectImage, 'url' | 'sources'>) {
  return [image.url, ...(image.sources ?? []).map((source) => source.url)]
}
