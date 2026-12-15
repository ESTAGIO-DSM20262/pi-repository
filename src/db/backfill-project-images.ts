import 'dotenv/config'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { eq, isNull, or } from 'drizzle-orm'
import { db, pool } from '@/db'
import { projectImages } from '@/db/schema'
import { projectImageVariantKey } from '@/domain/enterprise/entities/project-images'
import { LocalProjectImageStorage } from '@/infrastructure/storage/local-project-image-storage'
import { readProjectImageStorageConfig } from '@/infrastructure/storage/make-project-image-storage'
import { SharpProjectImageProcessor } from '@/infrastructure/storage/sharp-project-image-processor'

async function main() {
  const config = readProjectImageStorageConfig()
  if (!config) throw new Error('IMAGE_STORAGE_DIR e IMAGE_PUBLIC_URL precisam estar configurados.')

  const storage = new LocalProjectImageStorage(config)
  const processor = new SharpProjectImageProcessor()
  const rows = await db
    .select({
      id: projectImages.id,
      url: projectImages.url,
      thumbUrl: projectImages.thumbUrl,
      displayUrl: projectImages.displayUrl,
      width: projectImages.width,
      height: projectImages.height,
    })
    .from(projectImages)
    .where(
      or(
        isNull(projectImages.thumbUrl),
        isNull(projectImages.displayUrl),
        isNull(projectImages.width),
        isNull(projectImages.height),
      ),
    )

  let updated = 0
  let failed = 0

  for (const row of rows) {
    const key = storage.keyOf(row.url)
    if (!key) {
      failed += 1
      console.error(`[backfill] URL fora do armazenamento: ${row.url}`)
      continue
    }

    try {
      const bytes = new Uint8Array(await readFile(join(config.directory, key)))
      const processed = await processor.process(bytes)
      if (processed.isLeft()) {
        failed += 1
        console.error(`[backfill] falha ao processar ${row.url}: ${processed.value.message}`)
        continue
      }

      const values: {
        thumbUrl?: string
        displayUrl?: string
        width?: number
        height?: number
      } = {
        width: row.width ?? processed.value.width,
        height: row.height ?? processed.value.height,
      }

      for (const variant of processed.value.variants) {
        if (variant.name === 'thumb' && row.thumbUrl) continue
        if (variant.name === 'display' && row.displayUrl) continue
        const uploaded = await storage.upload({
          key: projectImageVariantKey(key, variant.name),
          body: variant.body,
          contentType: variant.contentType,
        })
        if (uploaded.isLeft()) {
          failed += 1
          console.error(`[backfill] falha ao gravar variação de ${row.url}`)
          continue
        }
        if (variant.name === 'thumb') values.thumbUrl = uploaded.value.url
        if (variant.name === 'display') values.displayUrl = uploaded.value.url
      }

      await db.update(projectImages).set(values).where(eq(projectImages.id, row.id))
      updated += 1
    } catch (error) {
      failed += 1
      console.error(`[backfill] falha em ${row.url}`, error)
    }
  }

  console.log(`[backfill] ${updated} imagens atualizadas; ${failed} falhas.`)
}

main()
  .catch((error) => {
    console.error('[backfill]', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
