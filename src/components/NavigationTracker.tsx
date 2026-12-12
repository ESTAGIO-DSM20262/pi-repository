'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { markInAppNavigation } from '@/libs/in-app-navigation'

export function NavigationTracker() {
  const pathname = usePathname()
  const previous = useRef<string | null>(null)

  useEffect(() => {
    if (previous.current !== null && previous.current !== pathname) markInAppNavigation()
    previous.current = pathname
  }, [pathname])

  return null
}
