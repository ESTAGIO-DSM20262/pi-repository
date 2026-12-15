import type { UseCase } from '@/core/application/use-case'
import { type Either, left, right } from '@/core/either'
import { isProjectActive } from '@/domain/enterprise/entities/project-advisors'
import { listProjectImageUrls } from '@/domain/enterprise/entities/project-images'
import type { ProjectImageStorage } from '@/domain/enterprise/repositories/project-image-storage'
import type { ProjectReader } from '@/domain/enterprise/repositories/project-reader'
import type { ProjectRepository } from '@/domain/enterprise/repositories/project-repository'
import { ProjectOperationError } from './project-operation-error'
import { canDeleteProject, type ProjectViewer } from './project-permissions'

interface DeleteProjectRequest {
  viewer: Pick<ProjectViewer, 'role'>
  projectId: string
}

export class DeleteProjectUseCase
  implements UseCase<DeleteProjectRequest, Either<ProjectOperationError, { id: string }>>
{
  constructor(
    private readonly reader: ProjectReader,
    private readonly projects: ProjectRepository,
    private readonly imageStorage?: ProjectImageStorage,
  ) {}

  async execute({
    viewer,
    projectId,
  }: DeleteProjectRequest): Promise<Either<ProjectOperationError, { id: string }>> {
    if (!canDeleteProject(viewer)) {
      return left(new ProjectOperationError('Somente administradores podem excluir projetos.', 403))
    }
    const project = await this.reader.findById(projectId)
    if (!project) {
      return left(new ProjectOperationError('Projeto não encontrado.', 404))
    }
    if (isProjectActive(project)) {
      return left(
        new ProjectOperationError('Desative o projeto antes de excluí-lo definitivamente.', 409),
      )
    }
    await this.projects.delete(projectId)
    if (this.imageStorage) {
      const storage = this.imageStorage
      const urls = (project.publicDetails?.images ?? [])
        .flatMap(listProjectImageUrls)
        .filter((url) => storage.isOwnUrl(url))
      if (urls.length > 0) await storage.remove(urls)
    }
    return right({ id: projectId })
  }
}
