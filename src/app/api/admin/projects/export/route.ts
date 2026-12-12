import { NextResponse } from 'next/server'
import { buildProjectWorkbook } from '@/application/projects/project-export'
import { CompositeProjectRepository } from '@/infrastructure/projects/composite-project-repository'
import { auth } from '@/libs/auth'
import { spreadsheetResponse } from '@/libs/spreadsheet-response'
import { PROJECT_TEMPLATE_FILE, readSpreadsheetTemplate } from '@/libs/spreadsheet-template'

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return jsonError('É necessário entrar no sistema.', 401)
  if ((session.user as { role?: unknown }).role !== 'admin')
    return jsonError('Somente administradores podem exportar projetos.', 403)

  try {
    const projects = await new CompositeProjectRepository().findAll()
    return spreadsheetResponse(
      await buildProjectWorkbook(projects, await readSpreadsheetTemplate(PROJECT_TEMPLATE_FILE)),
      'projetos-acervo',
    )
  } catch (error) {
    console.error('Falha ao exportar projetos:', error)
    return jsonError('Não foi possível gerar a planilha de projetos.', 500)
  }
}
