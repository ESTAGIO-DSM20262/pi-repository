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
}
const second = { title: '', url: 'https://img.test/b.png', orientation: 'vertical' as const }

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

  it('gera uma linha por imagem com a posição da lista', () => {
    let counter = 0
    const rows = toProjectImageRows('p-1', [first, second], () => `id-${++counter}`)
    expect(rows).toEqual([
      { id: 'id-1', projectId: 'p-1', ...first, position: 0 },
      { id: 'id-2', projectId: 'p-1', ...second, position: 1 },
    ])
  })

  it('agrupa as linhas por projeto na ordem da posição', () => {
    const grouped = groupProjectImages([
      { projectId: 'p-1', ...second, position: 1 },
      { projectId: 'p-2', ...first, position: 0 },
      { projectId: 'p-1', ...first, position: 0 },
    ])
    expect(grouped.get('p-1')).toEqual([first, second])
    expect(grouped.get('p-2')).toEqual([first])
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
