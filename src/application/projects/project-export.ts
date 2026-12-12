import { Workbook } from 'exceljs'
import {
  appendInstructionRows,
  copyStyle,
  requireSheet,
  toBuffer,
  writeWorkbook,
} from '@/application/spreadsheet/template-sheet'
import type { Project } from '@/domain/enterprise/entities/project'

const LINK_COLUMNS = ['Repositório', 'Site no ar', 'Protótipo', 'Vídeo de apresentação'] as const

function yesNo(value: boolean | undefined): string {
  return value ? 'Sim' : 'Não'
}

function normalizeLabel(value: string): string {
  return value.trim().toLocaleLowerCase('pt-BR')
}

function splitLinks(project: Project) {
  const links = (project.publicDetails?.externalLinks ?? []).filter((link) => link.url)
  const known = new Map<string, string>()
  const others: string[] = []

  for (const link of links) {
    const label = LINK_COLUMNS.find((title) => normalizeLabel(title) === normalizeLabel(link.label))
    if (label && !known.has(label)) known.set(label, link.url ?? '')
    else others.push(`${link.label}: ${link.url}`)
  }
  return { known, others }
}

const EXTRA_COLUMNS = [
  { header: 'Curso', width: 36, note: 'Curso do projeto.' },
  {
    header: 'Outros links',
    width: 50,
    note: 'Links que não são repositório, site, protótipo ou vídeo, um por linha (Título: endereço).',
  },
  { header: 'Ativo', width: 10, note: 'Sim ou Não. Projetos desativados aparecem com Não.' },
  { header: 'Indicado', width: 10, note: 'Sim quando todos os orientadores indicaram o projeto.' },
  {
    header: 'Melhor PI',
    width: 12,
    note: 'Sim quando o projeto foi escolhido o melhor PI do semestre.',
  },
] as const

const TEMPLATE_COLUMNS = 17
const TEMPLATE_LAST_ROW = 101

export function projectToExportRow(project: Project): string[] {
  const { known, others } = splitLinks(project)
  const leader = project.teamMembers?.find((member) => member.isLeader)

  return [
    project.title,
    project.summary,
    project.publicDetails?.overview ?? '',
    project.cycle,
    `${project.semester}º semestre`,
    project.theme,
    project.status === 'publicado' ? 'Concluído' : 'Em andamento',
    project.advisor.email,
    (project.coAdvisors ?? []).map((advisor) => advisor.email).join(', '),
    project.memberEmails.join(', '),
    leader?.studentEmail ?? '',
    project.languages.join(', '),
    project.stack.join(', '),
    known.get('Repositório') ?? '',
    known.get('Site no ar') ?? '',
    known.get('Protótipo') ?? '',
    known.get('Vídeo de apresentação') ?? '',
    project.course ?? '',
    others.join('\n'),
    yesNo(project.active !== false),
    yesNo(project.verified),
    yesNo(project.bestOfSemester),
  ]
}

export async function buildProjectWorkbook(
  projects: Project[],
  template: Uint8Array,
): Promise<Uint8Array> {
  const workbook = new Workbook()
  await workbook.xlsx.load(toBuffer(template) as unknown as ArrayBuffer)

  const sheet = requireSheet(workbook, 'Projetos')
  const instructionsSheet = requireSheet(workbook, 'Instruções')
  const totalColumns = TEMPLATE_COLUMNS + EXTRA_COLUMNS.length
  const lastRow = Math.max(TEMPLATE_LAST_ROW, projects.length + 1)

  EXTRA_COLUMNS.forEach((column, index) => {
    const columnNumber = TEMPLATE_COLUMNS + index + 1
    const header = sheet.getCell(1, columnNumber)
    header.value = column.header
    copyStyle(header, sheet.getCell(1, 3))
    header.note = column.note
    sheet.getColumn(columnNumber).width = column.width
  })

  for (let rowNumber = 2; rowNumber <= lastRow; rowNumber += 1) {
    const styleRow = Math.min(rowNumber, TEMPLATE_LAST_ROW)
    for (let columnNumber = 1; columnNumber <= totalColumns; columnNumber += 1) {
      const cell = sheet.getCell(rowNumber, columnNumber)
      if (columnNumber > TEMPLATE_COLUMNS) copyStyle(cell, sheet.getCell(styleRow, 3))
      else if (rowNumber > TEMPLATE_LAST_ROW) copyStyle(cell, sheet.getCell(styleRow, columnNumber))
    }
  }

  projects.forEach((project, index) => {
    projectToExportRow(project).forEach((value, columnIndex) => {
      sheet.getCell(index + 2, columnIndex + 1).value = value
    })
  })

  appendInstructionRows(instructionsSheet, [
    [
      'Exportação',
      'Não',
      'Esta planilha foi gerada pelo sistema e pode ser usada de novo no cadastro em massa.',
      '',
    ],
    [
      'Curso, Outros links, Ativo, Indicado e Melhor PI',
      'Não',
      'Colunas extras da exportação. Curso é lido no cadastro em massa; as demais são só informativas e ficam de fora.',
      '',
    ],
  ])
  return writeWorkbook(workbook)
}
