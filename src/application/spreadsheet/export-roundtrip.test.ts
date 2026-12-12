import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { buildProjectWorkbook } from '@/application/projects/project-export'
import { parseProjectWorkbook } from '@/application/projects/project-import'
import { buildUserWorkbook } from '@/application/users/user-export'
import { parseUserWorkbook } from '@/application/users/user-import'
import type { Project } from '@/domain/enterprise/entities/project'

const template = (name: string) => new Uint8Array(readFileSync(`public/${name}`))

const project: Project = {
  id: 'p1',
  title: 'Sistema de Estoque',
  summary: 'Controle de estoque',
  cycle: '2026/2',
  semester: 3,
  course: 'Desenvolvimento de Software Multiplataforma',
  advisor: { email: 'prof@fatec.sp.gov.br', name: 'Prof' },
  coAdvisors: [{ email: 'co@fatec.sp.gov.br', name: 'Co' }],
  memberEmails: ['a@fatec.sp.gov.br', 'b@fatec.sp.gov.br'],
  teamMembers: [{ studentEmail: 'b@fatec.sp.gov.br', name: 'B', isLeader: true }],
  languages: ['TypeScript'],
  stack: ['React', 'Node.js'],
  theme: 'Educação',
  status: 'publicado',
  verified: true,
  active: true,
  cover: { icon: 'x', label: 'x', tone: 'blue' },
  publicDetails: {
    overview: 'Detalhes',
    externalLinks: [
      { label: 'Repositório', url: 'https://github.com/x/y' },
      { label: 'Figma', url: 'https://figma.com/z' },
    ],
  },
}

describe('exportação em planilha', () => {
  it('projetos exportados voltam pela importação', async () => {
    const parsed = parseProjectWorkbook(
      await buildProjectWorkbook([project], template('modelo-cadastro-projetos-acervo.xlsx')),
    )
    expect(parsed.errors).toEqual([])
    const row = parsed.rows[0]
    expect(row).toMatchObject({
      title: project.title,
      cycle: '2026/2',
      semester: 3,
      status: 'publicado',
      advisorEmail: 'prof@fatec.sp.gov.br',
      coAdvisorEmails: ['co@fatec.sp.gov.br'],
      studentEmails: project.memberEmails,
      leaderEmail: 'b@fatec.sp.gov.br',
      languages: ['TypeScript'],
      stack: ['React', 'Node.js'],
    })
    expect(row.links.map((link) => link.title)).toEqual(['Repositório'])
  })

  it('usuários exportados voltam pela importação com o perfil certo', async () => {
    const bytes = await buildUserWorkbook(
      [
        {
          name: 'Ana Souza',
          email: 'ana@x.com',
          role: 'student',
          registrationNumber: '1234567890123',
          course: 'DSM',
          active: true,
        },
        {
          name: 'Carlos Lima',
          email: 'carlos@x.com',
          role: 'professor',
          registrationNumber: '12345',
          course: null,
          active: false,
        },
        {
          name: 'Admin Geral',
          email: 'admin@x.com',
          role: 'admin',
          registrationNumber: null,
          course: null,
          active: true,
        },
      ],
      template('modelo-cadastro-usuarios-acervo.xlsx'),
    )
    expect(XLSX.read(bytes, { type: 'array' }).SheetNames).toEqual([
      'Alunos',
      'Professores',
      'Administradores',
      'Instruções',
    ])
    const parsed = parseUserWorkbook(bytes)
    expect(parsed.errors).toEqual([])
    expect(parsed.rows.map((row) => [row.email, row.role, row.registrationNumber])).toEqual([
      ['ana@x.com', 'student', '1234567890123'],
      ['carlos@x.com', 'professor', '12345'],
      ['admin@x.com', 'admin', ''],
    ])
  })
})
