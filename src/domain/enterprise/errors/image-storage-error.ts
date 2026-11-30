import { DomainError } from '@/core/errors/domain-error'

export class ImageStorageError extends DomainError {
  constructor(message = 'Não foi possível armazenar a imagem.') {
    super(message)
  }
}
