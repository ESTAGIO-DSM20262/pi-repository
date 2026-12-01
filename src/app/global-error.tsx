'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'
import './globals.css'

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen items-center justify-center bg-background px-4 py-10 font-sans text-foreground antialiased">
        <main
          aria-labelledby="global-error-title"
          className="w-full max-w-xl rounded-2xl border border-border bg-white p-6 text-center shadow-sm sm:p-10"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            Erro inesperado
          </p>
          <h1
            id="global-error-title"
            className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
          >
            Algo deu errado
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
            Não foi possível carregar esta página. O problema foi registrado. Tente novamente em
            instantes.
          </p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary-hover"
            >
              Tentar novamente
            </button>
            <a
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-primary/30 bg-white px-5 text-sm font-semibold text-primary transition hover:bg-primary-light"
            >
              Voltar ao acervo
            </a>
          </div>
        </main>
      </body>
    </html>
  )
}
