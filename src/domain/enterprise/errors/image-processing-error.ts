import { DomainError } from '@/core/errors/domain-error'

export class ImageProcessingError extends DomainError {
  constructor(message = 'Não foi possível processar a imagem.') {
    super(message)
  }
}
