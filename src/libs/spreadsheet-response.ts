export function spreadsheetResponse(bytes: Uint8Array, baseName: string): Response {
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(
    new Date(),
  )
  return new Response(bytes as BodyInit, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${baseName}-${date}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  })
}
