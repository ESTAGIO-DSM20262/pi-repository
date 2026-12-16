import { left } from '@/core/either'
import { ImageStorageError } from '@/domain/enterprise/errors/image-storage-error'
import type { ProjectImageStorage } from '@/domain/enterprise/repositories/project-image-storage'
import {
  type LocalImageStorageConfig,
  LocalProjectImageStorage,
} from './local-project-image-storage'

const unconfiguredStorage: ProjectImageStorage = {
  configured: false,
  async upload() {
    return left(new ImageStorageError('Image storage is not configured'))
  },
  async remove() {},
  isOwnUrl() {
    return false
  },
}

export function readProjectImageStorageConfig(): LocalImageStorageConfig | null {
  const config = {
    directory: process.env.IMAGE_STORAGE_DIR ?? '',
    publicUrl: process.env.IMAGE_PUBLIC_URL ?? '',
  }
  if (Object.values(config).some((value) => !value.trim())) return null
  try {
    if (new URL(config.publicUrl).protocol !== 'https:') return null
  } catch {
    return null
  }
  return config
}

let cached: { signature: string; storage: ProjectImageStorage } | null = null

export function makeProjectImageStorage(): ProjectImageStorage {
  const config = readProjectImageStorageConfig()
  if (!config) return unconfiguredStorage
  const signature = JSON.stringify(config)
  if (cached?.signature !== signature) {
    cached = { signature, storage: new LocalProjectImageStorage(config) }
  }
  return cached.storage
}

export function isProjectImageStorageConfigured() {
  return makeProjectImageStorage().configured
}
