import type { UseCase } from '@/core/application/use-case'
import { type Either, left, right } from '@/core/either'
import { UniqueEntityId } from '@/core/entities/unique-entity-id'
import { validateProjectImage } from '@/domain/enterprise/entities/project-images'
import type { ProjectImageStorage } from '@/domain/enterprise/repositories/project-image-storage'
import type { ProjectUserDirectory } from '@/domain/enterprise/repositories/project-user-directory'
import { readImageHeader } from './image-header'
import { ProjectOperationError } from './project-operation-error'

export interface UploadProjectImageRequest {
  sessionUserId: string
  file: {
    name: string
    type: string
    bytes: Uint8Array
  }
}

export class UploadProjectImageUseCase
  implements UseCase<UploadProjectImageRequest, Either<ProjectOperationError, { url: string }>>
{
  constructor(
    private readonly users: ProjectUserDirectory,
    private readonly storage: ProjectImageStorage,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute({
    sessionUserId,
    file,
  }: UploadProjectImageRequest): Promise<Either<ProjectOperationError, { url: string }>> {
    if (!sessionUserId) {
      return left(new ProjectOperationError('É necessário entrar no sistema.', 401))
    }
    const account = await this.users.findActiveAccountById(sessionUserId)
    if (!account || (account.role !== 'admin' && account.role !== 'professor')) {
      return left(
        new ProjectOperationError(
          'Somente professores e administradores podem enviar imagens de projetos.',
          403,
        ),
      )
    }
    if (!this.storage.configured) {
      return left(new ProjectOperationError('O envio de imagens ainda não está disponível.', 503))
    }

    const header = readImageHeader(file.bytes)
    const check = validateProjectImage({
      name: file.name,
      type: file.type,
      size: file.bytes.length,
      width: header?.width,
      height: header?.height,
    })
    if (check.isLeft()) return left(new ProjectOperationError(check.value.message, 400))
    if (!header || header.mimeType !== file.type) {
      return left(
        new ProjectOperationError(
          'O conteúdo do arquivo não é uma imagem PNG, JPG ou WEBP válida.',
          400,
        ),
      )
    }

    const date = this.now()
    const year = date.getUTCFullYear()
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    const key = `projects/${year}/${month}/${new UniqueEntityId().value}.${header.extension}`

    const uploaded = await this.storage.upload({
      key,
      body: file.bytes,
      contentType: header.mimeType,
    })
    if (uploaded.isLeft()) {
      return left(
        new ProjectOperationError('Não foi possível enviar a imagem. Tente novamente.', 502),
      )
    }
    return right({ url: uploaded.value.url })
  }
}

export function findForeignImageUrl(
  urls: string[],
  storage: Pick<ProjectImageStorage, 'isOwnUrl'>,
  alreadySaved: string[] = [],
) {
  const saved = new Set(alreadySaved)
  return urls.find((url) => !saved.has(url) && !storage.isOwnUrl(url)) ?? null
}

export function listRemovedImageUrls(previous: string[], next: string[]) {
  const kept = new Set(next)
  return previous.filter((url) => !kept.has(url))
}
