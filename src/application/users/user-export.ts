import { Workbook } from 'exceljs'
import {
  appendInstructionRows,
  copyStyle,
  requireSheet,
  toBuffer,
  writeWorkbook,
} from '@/application/spreadsheet/template-sheet'
import type { Role } from '@/domain/enterprise/entities/role'

export interface ExportedUser {
  name: string
  email: string
  role: Role
  registrationNumber: string | null
  course: string | null
  active: boolean
}

function statusLabel(active: boolean): string {
  return active ? 'Ativo' : 'Inativo'
}

export async function buildUserWorkbook(
  users: ExportedUser[],
  template: Uint8Array,
): Promise<Uint8Array> {
  const workbook = new Workbook()
  await workbook.xlsx.load(toBuffer(template) as unknown as ArrayBuffer)

  const studentsSheet = requireSheet(workbook, 'Alunos')
  const professorsSheet = requireSheet(workbook, 'Professores')
  const instructionsSheet = requireSheet(workbook, 'Instruções')
  const headerStyleSource = studentsSheet.getCell('A1')

  const students = users.filter((user) => user.role === 'student')
  const professors = users.filter((user) => user.role === 'professor')
  const admins = users.filter((user) => user.role === 'admin')

  function writeHeaders(sheet: typeof studentsSheet, headers: string[], widths: number[]) {
    headers.forEach((header, index) => {
      const cell = sheet.getCell(1, index + 1)
      cell.value = header
      copyStyle(cell, headerStyleSource)
      sheet.getColumn(index + 1).width = widths[index]
    })
  }

  writeHeaders(
    studentsSheet,
    ['Curso', 'RA', 'Nome Aluno', 'E-mail Institucional', 'Situação'],
    [44, 18, 34, 38, 12],
  )
  for (const user of students) {
    studentsSheet.addRow([
      user.course ?? '',
      user.registrationNumber ?? '',
      user.name,
      user.email,
      statusLabel(user.active),
    ])
  }

  writeHeaders(
    professorsSheet,
    ['Matrícula', 'Professores DSM', 'E-mail Institucional', 'Curso', 'Situação'],
    [18, 34, 38, 44, 12],
  )
  for (const user of professors) {
    professorsSheet.addRow([
      user.registrationNumber ?? '',
      user.name,
      user.email,
      user.course ?? '',
      statusLabel(user.active),
    ])
  }

  const extraNotes = [
    [
      'Exportação',
      'Esta planilha foi gerada pelo sistema e pode ser usada de novo no cadastro em massa.',
    ],
    ['Situação', 'Coluna extra (Ativo ou Inativo). Informativa: o cadastro em massa a ignora.'],
  ]

  if (admins.length > 0) {
    const adminsSheet = workbook.addWorksheet('Administradores', {
      views: [{ state: 'frozen', ySplit: 1 }],
    })
    ;(adminsSheet as unknown as { orderNo: number }).orderNo =
      (instructionsSheet as unknown as { orderNo: number }).orderNo - 0.5
    writeHeaders(
      adminsSheet,
      ['Nome', 'E-mail Institucional', 'Perfil', 'Situação'],
      [34, 38, 16, 12],
    )
    adminsSheet.getRow(1).height = studentsSheet.getRow(1).height
    for (const user of admins) {
      adminsSheet.addRow([user.name, user.email, 'Administrador', statusLabel(user.active)])
    }
    extraNotes.push([
      'Administradores',
      'Aba extra com os administradores. A coluna Perfil permite reimportá-los.',
    ])
  }

  appendInstructionRows(instructionsSheet, extraNotes)
  return writeWorkbook(workbook)
}
