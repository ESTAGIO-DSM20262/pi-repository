'use client'

import { useState } from 'react'
import { downloadExport } from '@/libs/download-export'

interface ExportSpreadsheetButtonProps {
  url: string
  fallbackName: string
  label: string
  className: string
}

export function ExportSpreadsheetButton({
  url,
  fallbackName,
  label,
  className,
}: ExportSpreadsheetButtonProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleClick() {
    setLoading(true)
    setError('')
    try {
      await downloadExport(url, fallbackName)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível gerar a planilha.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" onClick={handleClick} disabled={loading} className={className}>
        <i
          className={`fi ${loading ? 'fi-rr-spinner animate-spin' : 'fi-rr-file-export'} flex text-sm`}
          aria-hidden="true"
        />
        {loading ? 'Gerando...' : label}
      </button>
      {error && (
        <p role="alert" className="text-xs text-primary">
          {error}
        </p>
      )}
    </div>
  )
}
