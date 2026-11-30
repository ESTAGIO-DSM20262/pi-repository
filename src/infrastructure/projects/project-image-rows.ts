import type { ProjectImage, ProjectPublicDetails } from '@/domain/enterprise/entities/project'

export interface ProjectImageRow {
  id: string
  projectId: string
  url: string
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
    title: image.title,
    orientation: image.orientation,
    position,
  }))
}

export function groupProjectImages(
  rows: Pick<ProjectImageRow, 'projectId' | 'url' | 'title' | 'orientation' | 'position'>[],
): Map<string, ProjectImage[]> {
  const sorted = [...rows].sort((a, b) => a.position - b.position)
  const grouped = new Map<string, ProjectImage[]>()
  for (const row of sorted) {
    const list = grouped.get(row.projectId) ?? []
    list.push({ title: row.title, url: row.url, orientation: row.orientation })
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
