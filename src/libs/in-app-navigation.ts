let navigatedInApp = false

export function markInAppNavigation() {
  navigatedInApp = true
}

export function hasInAppHistory() {
  return navigatedInApp && window.history.length > 1
}

export function goBackOrReplace(
  router: { back: () => void; replace: (href: string) => void; refresh: () => void },
  fallbackHref: string,
) {
  if (!hasInAppHistory()) {
    router.replace(fallbackHref)
    return
  }
  router.back()
}

export function goBackAndRefresh(
  router: { back: () => void; replace: (href: string) => void; refresh: () => void },
  fallbackHref: string,
) {
  if (!hasInAppHistory()) {
    router.replace(fallbackHref)
    router.refresh()
    return
  }
  window.addEventListener('popstate', () => setTimeout(() => router.refresh(), 0), { once: true })
  router.back()
}
