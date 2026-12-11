import { describe, expect, it } from 'vitest'
import type { ListedProject } from '@/application/projects/list-projects'
import { applyFilters, EMPTY_FILTERS, getChips, getFacets, removeChip } from './project-filters'

function makeProject(id: string, overrides: Partial<ListedProject> = {}): ListedProject {
  return {
    id,
    title: `Projeto ${id}`,
    summary: 'Resumo',
    cycle: '2026/1',
    semester: 3,
    advisor: { email: 'ana@cps.sp.gov.br', name: 'Profa. Ana' },
    memberEmails: [],
    languages: [],
    stack: [],
    theme: 'Educação',
    status: 'publicado',
    verified: false,
    cover: { icon: 'fi-rr-code', label: 'Teste', tone: 'slate' },
    related: false,
    ...overrides,
  }
}

const projects = [
  makeProject('a', { cycle: '2026/2' }),
  makeProject('b', { cycle: '2026/1' }),
  makeProject('c', { cycle: '2025/2' }),
  makeProject('d', { cycle: '2026/2' }),
]

describe('filtro de período letivo', () => {
  it('mostra todos os projetos quando nenhum período letivo está selecionado', () => {
    expect(applyFilters(projects, EMPTY_FILTERS)).toHaveLength(4)
  })

  it('filtra por um único período letivo', () => {
    const result = applyFilters(projects, { ...EMPTY_FILTERS, cycle: '2026/2' })
    expect(result.map((project) => project.id)).toEqual(['a', 'd'])
  })

  it('lista as opções do dropdown do mais recente para o mais antigo, com contagem', () => {
    const { cycles } = getFacets(projects)
    expect(cycles).toEqual([
      { value: '2026/2', count: 2 },
      { value: '2026/1', count: 1 },
      { value: '2025/2', count: 1 },
    ])
  })

  it('gera um único chip e o remove limpando o período letivo', () => {
    const filters = { ...EMPTY_FILTERS, cycle: '2026/1' }
    const chips = getChips(filters, [])
    expect(chips).toEqual([{ id: 'cycle', label: '2026/1' }])
    expect(removeChip(filters, 'cycle').cycle).toBe('')
  })
})

describe('filtro de melhor PI do semestre', () => {
  const list = [
    makeProject('a', { bestOfSemester: true }),
    makeProject('b', { verified: true }),
    makeProject('c', { bestOfSemester: true, verified: true }),
    makeProject('d'),
  ]

  it('mostra só os melhores PIs do semestre quando o filtro está ligado', () => {
    const result = applyFilters(list, { ...EMPTY_FILTERS, bestOfSemester: true })
    expect(result.map((project) => project.id)).toEqual(['a', 'c'])
  })

  it('combina com o filtro de PIs indicados', () => {
    const result = applyFilters(list, { ...EMPTY_FILTERS, bestOfSemester: true, verified: true })
    expect(result.map((project) => project.id)).toEqual(['c'])
  })

  it('gera o chip e permite removê-lo', () => {
    const filters = { ...EMPTY_FILTERS, bestOfSemester: true }
    const chips = getChips(filters, [])

    expect(chips).toEqual([{ id: 'best', label: 'Melhor PI do semestre', bestOfSemester: true }])
    expect(removeChip(filters, 'best').bestOfSemester).toBe(false)
  })
})

describe('filtro de curso', () => {
  const byCourse = [
    makeProject('a', { course: 'Desenvolvimento de Software Multiplataforma' }),
    makeProject('b', { course: 'Análise e Desenvolvimento de Sistemas' }),
    makeProject('c', { course: 'Análise e Desenvolvimento de Sistemas' }),
    makeProject('d', { course: null }),
  ]

  it('filtra pelo curso escolhido', () => {
    const result = applyFilters(byCourse, {
      ...EMPTY_FILTERS,
      course: 'Análise e Desenvolvimento de Sistemas',
    })
    expect(result.map((project) => project.id)).toEqual(['b', 'c'])
  })

  it('conta os projetos de cada curso e ignora projetos sem curso', () => {
    expect(getFacets(byCourse).courses).toEqual([
      { value: 'Desenvolvimento de Software Multiplataforma', count: 1 },
      { value: 'Análise e Desenvolvimento de Sistemas', count: 2 },
    ])
  })

  it('mostra o rótulo do curso no chip e permite removê-lo', () => {
    const filters = { ...EMPTY_FILTERS, course: 'Análise e Desenvolvimento de Sistemas' }
    const chips = getChips(
      filters,
      [],
      [
        {
          value: 'Análise e Desenvolvimento de Sistemas',
          label: 'ADS - Análise e Desenvolvimento de Sistemas',
        },
      ],
    )
    expect(chips).toEqual([{ id: 'course', label: 'ADS - Análise e Desenvolvimento de Sistemas' }])
    expect(removeChip(filters, 'course').course).toBe('')
  })
})

describe('busca digitada', () => {
  it('não cria etiqueta de busca só com espaços', () => {
    expect(getChips({ ...EMPTY_FILTERS, query: '   ' }, [])).toEqual([])
  })

  it('mostra o termo sem os espaços das pontas', () => {
    const chips = getChips({ ...EMPTY_FILTERS, query: 'react ' }, [])
    expect(chips).toEqual([{ id: 'q', label: 'Busca: “react”' }])
  })
})
