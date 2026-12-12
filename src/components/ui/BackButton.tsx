'use client'

import { useRouter } from 'next/navigation'
import { hasInAppHistory } from '@/libs/in-app-navigation'

interface BackButtonProps {
  href?: string
  label?: string
}

const BACK_BUTTON_CLASS =
  'cursor-pointer inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-white text-text-secondary shadow-sm transition hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30'

export function BackButton({ href = '/', label = 'Voltar' }: BackButtonProps) {
  const router = useRouter()

  function goBack() {
    if (hasInAppHistory()) router.back()
    else router.push(href)
  }

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label={label}
      title={label}
      className={BACK_BUTTON_CLASS}
    >
      <i className="fi fi-rr-arrow-left flex" aria-hidden="true" />
    </button>
  )
}
