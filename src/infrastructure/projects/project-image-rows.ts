import type {
  ProjectImage,
  ProjectImageSource,
  ProjectPublicDetails,
} from '@/domain/enterprise/entities/project'
import { PROJECT_IMAGE_VARIANTS } from '@/domain/enterprise/entities/project-images'

export interface ProjectImageRow {
  id: string
  projectId: string
  url: string
  thumbUrl: string | null
  displayUrl: string | null
  width: number | null
  height: number | null
  title: string
  orientation: ProjectImage['orientation']
  position: number
}

export function splitProjectImages(details: ProjectPublicDetails | null | undefined): {
  details: ProjectPublicDetails
  images: ProjectImage[] | undefined
} {
  const { images, ...rest } = details ?? {}
  return { details: rest, images }
}

export function toProjectImageRows(
  projectId: string,
  images: ProjectImage[],
  newId: () => string = () => globalThis.crypto.randomUUID(),
): ProjectImageRow[] {
  return images.map((image, position) => ({
    id: newId(),
    projectId,
    url: image.url,
    thumbUrl:
      image.sources?.find((source) => source.width === PROJECT_IMAGE_VARIANTS[0].width)?.url ??
      null,
    displayUrl:
      image.sources?.find((source) => source.width === PROJECT_IMAGE_VARIANTS[1].width)?.url ??
      null,
    width: image.width ?? null,
    height: image.height ?? null,
    title: image.title,
    orientation: image.orientation,
    position,
  }))
}

export function groupProjectImages(
  rows: Pick<
    ProjectImageRow,
    | 'projectId'
    | 'url'
    | 'thumbUrl'
    | 'displayUrl'
    | 'width'
    | 'height'
    | 'title'
    | 'orientation'
    | 'position'
  >[],
): Map<string, ProjectImage[]> {
  const sorted = [...rows].sort((a, b) => a.position - b.position)
  const grouped = new Map<string, ProjectImage[]>()
  for (const row of sorted) {
    const sources: ProjectImageSource[] = []
    if (row.thumbUrl) sources.push({ url: row.thumbUrl, width: PROJECT_IMAGE_VARIANTS[0].width })
    if (row.displayUrl) {
      sources.push({ url: row.displayUrl, width: PROJECT_IMAGE_VARIANTS[1].width })
    }
    const image: ProjectImage = {
      title: row.title,
      url: row.url,
      orientation: row.orientation,
      sources: sources.length > 0 ? sources : undefined,
      width: row.width ?? undefined,
      height: row.height ?? undefined,
    }
    const list = grouped.get(row.projectId) ?? []
    list.push(image)
    grouped.set(row.projectId, list)
  }
  return grouped
}

export function attachProjectImages(
  details: ProjectPublicDetails | null | undefined,
  images: ProjectImage[] | undefined,
): ProjectPublicDetails | undefined {
  const { details: base } = splitProjectImages(details)
  if (images && images.length > 0) return { ...base, images }
  return details ? base : undefined
}
