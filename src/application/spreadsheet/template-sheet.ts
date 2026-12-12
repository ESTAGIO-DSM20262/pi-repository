import type { Cell, Workbook, Worksheet } from 'exceljs'

export function toBuffer(bytes: Uint8Array): Buffer {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
}

export function requireSheet(workbook: Workbook, name: string): Worksheet {
  const sheet = workbook.getWorksheet(name)
  if (!sheet) throw new Error(`A planilha modelo não tem a aba ${name}.`)
  return sheet
}

export function copyStyle(target: Cell, source: Cell) {
  target.style = JSON.parse(JSON.stringify(source.style))
}

export function appendInstructionRows(sheet: Worksheet, rows: string[][]) {
  const reference = sheet.getRow(2)
  for (const values of rows) {
    const row = sheet.addRow(values)
    values.forEach((_, index) => {
      copyStyle(row.getCell(index + 1), reference.getCell(index + 1))
    })
  }
}

export async function writeWorkbook(workbook: Workbook): Promise<Uint8Array> {
  return new Uint8Array(await workbook.xlsx.writeBuffer())
}
