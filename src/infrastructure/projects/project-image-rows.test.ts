import { describe, expect, it } from 'vitest'
import {
  attachProjectImages,
  groupProjectImages,
  splitProjectImages,
  toProjectImageRows,
} from './project-image-rows'

const first = {
  title: 'Tela inicial',
  url: 'https://img.test/a.png',
  orientation: 'horizontal' as const,
  sources: [{ url: 'https://img.test/a-thumb.webp', width: 480 }],
  width: 1280,
  height: 720,
}
const second = { title: '', url: 'https://img.test/b.png', orientation: 'vertical' as const }

const firstRow = {
  projectId: 'p-1',
  url: first.url,
  thumbUrl: 'https://img.test/a-thumb.webp',
  displayUrl: null,
  width: 1280,
  height: 720,
  title: first.title,
  orientation: first.orientation,
  position: 0,
}
const secondRow = {
  projectId: 'p-1',
  url: second.url,
  thumbUrl: null,
  displayUrl: null,
  width: null,
  height: null,
  title: second.title,
  orientation: second.orientation,
  position: 1,
}

describe('project image rows', () => {
  it('separa as imagens do restante dos detalhes públicos', () => {
    expect(splitProjectImages({ overview: 'x', images: [first] })).toEqual({
      details: { overview: 'x' },
      images: [first],
    })
    expect(splitProjectImages({ overview: 'x' })).toEqual({
      details: { overview: 'x' },
      images: undefined,
    })
    expect(splitProjectImages(null)).toEqual({ details: {}, images: undefined })
  })

  it('gera uma linha por imagem com as variações e a posição da lista', () => {
    let counter = 0
    const rows = toProjectImageRows('p-1', [first, second], () => `id-${++counter}`)
    expect(rows).toEqual([
      { id: 'id-1', ...firstRow },
      { id: 'id-2', ...secondRow },
    ])
  })

  it('agrupa as linhas por projeto na ordem da posição', () => {
    const grouped = groupProjectImages([
      { ...secondRow, projectId: 'p-2' },
      { ...secondRow },
      { ...firstRow },
    ])
    expect(grouped.get('p-1')).toEqual([first, second])
    expect(grouped.get('p-2')).toEqual([second])
  })

  it('anexa as imagens da tabela e ignora as que ficaram no jsonb', () => {
    expect(attachProjectImages({ overview: 'x', images: [second] }, [first])).toEqual({
      overview: 'x',
      images: [first],
    })
    expect(attachProjectImages({ overview: 'x', images: [second] }, undefined)).toEqual({
      overview: 'x',
    })
    expect(attachProjectImages(null, [first])).toEqual({ images: [first] })
    expect(attachProjectImages(null, undefined)).toBeUndefined()
  })
})
