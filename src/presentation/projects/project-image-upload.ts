import type { ProjectImageSource } from '@/domain/enterprise/entities/project'

export interface UploadedProjectImage {
  url: string
  sources: ProjectImageSource[]
  width: number
  height: number
}

export async function uploadProjectImage(file: File): Promise<UploadedProjectImage> {
  const body = new FormData()
  body.append('file', file)

  let response: Response
  try {
    response = await fetch('/api/projects/images', { method: 'POST', body })
  } catch {
    throw new Error('Não foi possível enviar a imagem. Verifique sua conexão.')
  }

  const data = (await response.json().catch(() => null)) as {
    url?: unknown
    sources?: unknown
    width?: unknown
    height?: unknown
    error?: unknown
  } | null
  if (!response.ok || typeof data?.url !== 'string') {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Não foi possível enviar a imagem.',
    )
  }

  const sources = Array.isArray(data.sources)
    ? data.sources.flatMap((source) => {
        if (
          source &&
          typeof source === 'object' &&
          typeof source.url === 'string' &&
          typeof source.width === 'number'
        ) {
          return [{ url: source.url, width: source.width }]
        }
        return []
      })
    : []

  return {
    url: data.url,
    sources,
    width: typeof data.width === 'number' ? data.width : 0,
    height: typeof data.height === 'number' ? data.height : 0,
  }
}
