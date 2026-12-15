import { NextResponse } from 'next/server'
import { UploadProjectImageUseCase } from '@/application/projects/upload-project-image'
import { PROJECT_IMAGE_LIMITS } from '@/domain/enterprise/entities/project-images'
import { DbProjectUserDirectory } from '@/infrastructure/projects/db-project-user-directory'
import { makeProjectImageStorage } from '@/infrastructure/storage/make-project-image-storage'
import { SharpProjectImageProcessor } from '@/infrastructure/storage/sharp-project-image-processor'
import { auth } from '@/libs/auth'

const MAX_REQUEST_BYTES = PROJECT_IMAGE_LIMITS.maxBytes + 64 * 1024

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  try {
    const session = await auth.api.getSession({ headers: request.headers })
    const sessionUserId = session?.user?.id ? String(session.user.id) : ''
    if (!sessionUserId) return jsonError('É necessário entrar no sistema.', 401)

    const declaredLength = Number(request.headers.get('content-length') ?? 0)
    if (declaredLength > MAX_REQUEST_BYTES) {
      return jsonError('Cada imagem deve ter no máximo 5 MB.', 413)
    }

    let file: FormDataEntryValue | null
    try {
      file = (await request.formData()).get('file')
    } catch {
      return jsonError('Envie a imagem no campo "file".', 400)
    }
    if (!(file instanceof File)) return jsonError('Envie a imagem no campo "file".', 400)
    if (file.size > PROJECT_IMAGE_LIMITS.maxBytes) {
      return jsonError('Cada imagem deve ter no máximo 5 MB.', 413)
    }

    const useCase = new UploadProjectImageUseCase(
      new DbProjectUserDirectory(),
      makeProjectImageStorage(),
      new SharpProjectImageProcessor(),
    )
    const result = await useCase.execute({
      sessionUserId,
      file: { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) },
    })
    if (result.isLeft()) return jsonError(result.value.message, result.value.status)

    return NextResponse.json(result.value, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    console.error('[POST /api/projects/images]', error)
    return jsonError('Não foi possível enviar a imagem. Tente novamente.', 500)
  }
}
