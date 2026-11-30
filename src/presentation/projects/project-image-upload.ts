export interface UploadedProjectImage {
  url: string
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
    error?: unknown
  } | null
  if (!response.ok || typeof data?.url !== 'string') {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Não foi possível enviar a imagem.',
    )
  }
  return { url: data.url }
}
