import { describe, expect, it } from 'vitest'
import { buildPublicUrl } from '@/libs/public-url'

const internalRequest = 'https://0.0.0.0:3000/api/projects/recommended'

describe('buildPublicUrl', () => {
  it('usa o endereço configurado em vez do endereço interno da requisição', () => {
    expect(buildPublicUrl('/projetos/abc', internalRequest, 'https://acervo.example')).toBe(
      'https://acervo.example/projetos/abc',
    )
  })

  it('ignora barra final e espaços no endereço configurado', () => {
    expect(buildPublicUrl('/projetos/abc', internalRequest, ' https://acervo.example/ ')).toBe(
      'https://acervo.example/projetos/abc',
    )
  })

  it('usa a origem da requisição quando não há endereço configurado', () => {
    for (const configured of [undefined, '', '   ']) {
      expect(
        buildPublicUrl(
          '/projetos/abc',
          'http://localhost:3000/api/projects/recommended',
          configured,
        ),
      ).toBe('http://localhost:3000/projetos/abc')
    }
  })
})
