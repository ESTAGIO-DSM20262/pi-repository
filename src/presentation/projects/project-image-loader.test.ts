import { describe, expect, it } from 'vitest'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import { makeProjectImageLoader } from './project-image-loader'

const image: ProjectImage = {
  title: '',
  url: 'https://acervo.test/a.png',
  orientation: 'horizontal',
  sources: [
    { url: 'https://acervo.test/a-thumb.webp', width: 480 },
    { url: 'https://acervo.test/a-display.webp', width: 1200 },
  ],
}

describe('makeProjectImageLoader', () => {
  it('escolhe a variação adequada para a largura pedida', () => {
    const loader = makeProjectImageLoader(image)
    expect(loader({ src: image.url, width: 140, quality: 75 })).toBe(
      'https://acervo.test/a-thumb.webp',
    )
    expect(loader({ src: image.url, width: 900, quality: 75 })).toBe(
      'https://acervo.test/a-display.webp',
    )
  })

  it('usa a URL original quando não há variações', () => {
    const loader = makeProjectImageLoader({ title: '', url: image.url, orientation: 'horizontal' })
    expect(loader({ src: image.url, width: 480, quality: 75 })).toBe(image.url)
  })
})
