import { describe, expect, it } from 'vitest'
import {
  isProjectImageOrientation,
  PROJECT_IMAGE_LIMITS,
  projectImageUrlForWidth,
  projectImageVariantKey,
  suggestImageOrientation,
  swapImagePositions,
  validateProjectImage,
} from './project-images'

const ok = { name: 'tela.png', size: 1024 * 1024, type: 'image/png', width: 1280, height: 720 }

describe('validateProjectImage', () => {
  it('aceita PNG, JPG e WEBP dentro dos limites', () => {
    expect(validateProjectImage(ok).isRight()).toBe(true)
    expect(validateProjectImage({ ...ok, name: 'a.jpg', type: 'image/jpeg' }).isRight()).toBe(true)
    expect(validateProjectImage({ ...ok, name: 'a.webp', type: 'image/webp' }).isRight()).toBe(true)
  })

  it('rejeita formatos fora da lista e tipo e extensão divergentes', () => {
    expect(validateProjectImage({ ...ok, name: 'a.gif', type: 'image/gif' }).isLeft()).toBe(true)
    expect(validateProjectImage({ ...ok, name: 'a.svg', type: 'image/svg+xml' }).isLeft()).toBe(
      true,
    )
    expect(validateProjectImage({ ...ok, name: 'a.png', type: 'image/jpeg' }).isRight()).toBe(true)
    expect(validateProjectImage({ ...ok, name: 'a.exe', type: 'image/png' }).isLeft()).toBe(true)
  })

  it('rejeita arquivo vazio e acima do tamanho máximo', () => {
    expect(validateProjectImage({ ...ok, size: 0 }).isLeft()).toBe(true)
    const tooBig = validateProjectImage({ ...ok, size: PROJECT_IMAGE_LIMITS.maxBytes + 1 })
    expect(tooBig.isLeft()).toBe(true)
    expect(validateProjectImage({ ...ok, size: PROJECT_IMAGE_LIMITS.maxBytes }).isRight()).toBe(
      true,
    )
  })

  it('valida as dimensões quando elas são conhecidas', () => {
    expect(validateProjectImage({ ...ok, width: 200, height: 900 }).isRight()).toBe(true)
    expect(validateProjectImage({ ...ok, width: 7000, height: 800 }).isLeft()).toBe(true)
    expect(validateProjectImage({ name: 'a.png', size: 10, type: 'image/png' }).isRight()).toBe(
      true,
    )
  })

  it('rejeita quando o projeto já tem o número máximo de imagens', () => {
    expect(validateProjectImage(ok, PROJECT_IMAGE_LIMITS.maxFiles - 1).isRight()).toBe(true)
    expect(validateProjectImage(ok, PROJECT_IMAGE_LIMITS.maxFiles).isLeft()).toBe(true)
  })
})

describe('orientação da imagem', () => {
  it('sugere vertical para imagem mais alta que larga e horizontal nos demais casos', () => {
    expect(suggestImageOrientation(390, 844)).toBe('vertical')
    expect(suggestImageOrientation(1280, 720)).toBe('horizontal')
    expect(suggestImageOrientation(800, 800)).toBe('horizontal')
  })

  it('reconhece apenas as duas orientações', () => {
    expect(isProjectImageOrientation('vertical')).toBe(true)
    expect(isProjectImageOrientation('horizontal')).toBe(true)
    expect(isProjectImageOrientation('quadrada')).toBe(false)
  })
})

describe('swapImagePositions', () => {
  it('troca de lugar a imagem escolhida com a que ocupava a posição', () => {
    expect(swapImagePositions(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'b', 'a'])
    expect(swapImagePositions(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
  })

  it('mantém a ordem quando a posição não muda ou não existe', () => {
    const images = ['a', 'b']
    expect(swapImagePositions(images, 1, 1)).toBe(images)
    expect(swapImagePositions(images, 0, 2)).toBe(images)
    expect(swapImagePositions(images, -1, 0)).toBe(images)
  })
})

describe('variações responsivas', () => {
  it('monta a chave da variação em WebP', () => {
    expect(projectImageVariantKey('projects/2026/12/a.png', 'thumb')).toBe(
      'projects/2026/12/a-thumb.webp',
    )
    expect(projectImageVariantKey('projects/2026/12/a', 'display')).toBe(
      'projects/2026/12/a-display.webp',
    )
  })

  it('escolhe a menor variação que atende a largura e usa a original sem variações', () => {
    const image = {
      url: 'https://acervo.test/a.png',
      sources: [
        { url: 'https://acervo.test/a-display.webp', width: 1200 },
        { url: 'https://acervo.test/a-thumb.webp', width: 480 },
      ],
    }
    expect(projectImageUrlForWidth(image, 140)).toBe(image.sources[1].url)
    expect(projectImageUrlForWidth(image, 900)).toBe(image.sources[0].url)
    expect(projectImageUrlForWidth(image, 2400)).toBe(image.sources[0].url)
    expect(projectImageUrlForWidth({ url: image.url }, 480)).toBe(image.url)
  })
})
