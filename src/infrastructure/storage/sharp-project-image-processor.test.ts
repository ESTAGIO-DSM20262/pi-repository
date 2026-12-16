import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { SharpProjectImageProcessor } from './sharp-project-image-processor'

describe('SharpProjectImageProcessor', () => {
  it('gera as variações WebP e mantém as dimensões da imagem', async () => {
    const original = await sharp({
      create: { width: 1200, height: 675, channels: 3, background: '#b20000' },
    })
      .png()
      .toBuffer()
    const result = await new SharpProjectImageProcessor().process(new Uint8Array(original))

    expect(result.isRight()).toBe(true)
    if (result.isLeft()) return

    expect(result.value.width).toBe(1200)
    expect(result.value.height).toBe(675)
    expect(result.value.variants.map((variant) => variant.name)).toEqual(['thumb', 'display'])
    for (const variant of result.value.variants) {
      expect(variant.contentType).toBe('image/webp')
      const metadata = await sharp(variant.body).metadata()
      expect(metadata.format).toBe('webp')
      expect(metadata.width).toBe(variant.width)
    }
  })

  it('devolve erro para conteúdo que não é imagem', async () => {
    const result = await new SharpProjectImageProcessor().process(
      new TextEncoder().encode('não é imagem'),
    )
    expect(result.isLeft()).toBe(true)
  })
})
