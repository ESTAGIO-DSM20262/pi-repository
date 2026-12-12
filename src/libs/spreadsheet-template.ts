import { readFile } from 'node:fs/promises'
import path from 'node:path'

export const USER_TEMPLATE_FILE = 'modelo-cadastro-usuarios-acervo.xlsx'
export const PROJECT_TEMPLATE_FILE = 'modelo-cadastro-projetos-acervo.xlsx'

export async function readSpreadsheetTemplate(fileName: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(path.join(process.cwd(), 'public', fileName)))
}
