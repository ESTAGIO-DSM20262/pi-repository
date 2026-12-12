import { asc } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { buildUserWorkbook, type ExportedUser } from '@/application/users/user-export'
import { db } from '@/db'
import { users } from '@/db/schema'
import { isRole } from '@/domain/enterprise/entities/role'
import { auth } from '@/libs/auth'
import { spreadsheetResponse } from '@/libs/spreadsheet-response'
import { readSpreadsheetTemplate, USER_TEMPLATE_FILE } from '@/libs/spreadsheet-template'

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) return jsonError('É necessário entrar no sistema.', 401)
  if ((session.user as { role?: unknown }).role !== 'admin')
    return jsonError('Somente administradores podem exportar usuários.', 403)

  try {
    const records = await db
      .select({
        name: users.name,
        email: users.email,
        role: users.role,
        registrationNumber: users.registrationNumber,
        course: users.course,
        active: users.active,
      })
      .from(users)
      .orderBy(asc(users.name))

    const exported: ExportedUser[] = records.flatMap((record) =>
      isRole(record.role) ? [{ ...record, role: record.role }] : [],
    )
    return spreadsheetResponse(
      await buildUserWorkbook(exported, await readSpreadsheetTemplate(USER_TEMPLATE_FILE)),
      'usuarios-acervo',
    )
  } catch (error) {
    console.error('Falha ao exportar usuários:', error)
    return jsonError('Não foi possível gerar a planilha de usuários.', 500)
  }
}
