import { left } from '@/core/either'
import { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'
import type { ProjectImageStorage } from '@/domain/enterprise/repositories/project-image-storage'
import { type R2Config, R2ProjectImageStorage } from './r2-project-image-storage'

const unconfiguredStorage: ProjectImageStorage = {
  configured: false,
  async upload() {
    return left(new ImageStorageError('R2 storage is not configured'))
  },
  async remove() {},
  isOwnUrl() {
    return false
  },
}

function readR2Config(): R2Config | null {
  const config = {
    accountId: process.env.R2_ACCOUNT_ID ?? '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
    bucket: process.env.R2_BUCKET ?? '',
    publicUrl: process.env.R2_PUBLIC_URL ?? '',
  }
  if (Object.values(config).some((value) => !value.trim())) return null
  try {
    if (new URL(config.publicUrl).protocol !== 'https:') return null
  } catch {
    return null
  }
  return config
}

let cached: ProjectImageStorage | null = null

export function makeProjectImageStorage(): ProjectImageStorage {
  if (cached) return cached
  const config = readR2Config()
  cached = config ? new R2ProjectImageStorage(config) : unconfiguredStorage
  return cached
}

export function isProjectImageStorageConfigured() {
  return makeProjectImageStorage().configured
}
