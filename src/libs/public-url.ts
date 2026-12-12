export function buildPublicUrl(path: string, requestUrl: string, configuredOrigin?: string) {
  return new URL(path, configuredOrigin?.trim() || requestUrl).toString()
}
