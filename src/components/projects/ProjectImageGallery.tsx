'use client'

import Image from 'next/image'
import { useEffect, useState } from 'react'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import { makeProjectImageLoader } from '@/presentation/projects/project-image-loader'
import { ProjectImageViewer } from './ProjectImageViewer'

const HISTORY_FLAG = 'acervoImageViewer'

function ZoomHint() {
  return (
    <span
      aria-hidden="true"
      className="overlay-image absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-primary shadow-md">
        <i className="fi fi-rr-expand flex" />
      </span>
    </span>
  )
}

export function ProjectImageGallery({ images }: { images: ProjectImage[] }) {
  const horizontal = images.filter((image) => image.orientation === 'horizontal')
  const vertical = images.filter((image) => image.orientation === 'vertical')
  const ordered = [...horizontal, ...vertical]
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const open = openIndex !== null

  useEffect(() => {
    if (!open) return
    const onPopState = () => setOpenIndex(null)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [open])

  function openViewer(image: ProjectImage) {
    window.history.pushState({ ...window.history.state, [HISTORY_FLAG]: true }, '')
    setOpenIndex(ordered.indexOf(image))
  }

  function closeViewer() {
    if (window.history.state?.[HISTORY_FLAG]) window.history.back()
    else setOpenIndex(null)
  }

  return (
    <div className="space-y-4">
      {horizontal.length > 0 && (
        <ul
          className={`grid gap-3 ${horizontal.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}
        >
          {horizontal.map((image) => (
            <li key={image.url}>
              <figure>
                <button
                  type="button"
                  onClick={() => openViewer(image)}
                  aria-label={`Ampliar imagem: ${image.title || 'imagem do projeto'}`}
                  className="viewer-trigger group relative block aspect-video w-full overflow-hidden rounded-xl border border-border bg-surface-secondary"
                >
                  <Image
                    src={image.url}
                    alt={image.title || 'Imagem do projeto'}
                    fill
                    loader={makeProjectImageLoader(image)}
                    sizes="(min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                  <ZoomHint />
                </button>
                {image.title && (
                  <figcaption className="mt-1.5 text-xs text-text-secondary">
                    {image.title}
                  </figcaption>
                )}
              </figure>
            </li>
          ))}
        </ul>
      )}

      {vertical.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-4 sm:justify-start">
          {vertical.map((image) => (
            <li key={image.url} className="w-36 sm:w-44">
              <figure>
                <button
                  type="button"
                  onClick={() => openViewer(image)}
                  aria-label={`Ampliar imagem: ${image.title || 'tela do aplicativo'}`}
                  className="viewer-trigger group relative block aspect-[9/16] w-full overflow-hidden rounded-2xl border-4 border-slate-800 bg-surface-secondary shadow-md"
                >
                  <Image
                    src={image.url}
                    alt={image.title || 'Tela do aplicativo'}
                    fill
                    loader={makeProjectImageLoader(image)}
                    sizes="176px"
                    className="object-cover"
                  />
                  <ZoomHint />
                </button>
                {image.title && (
                  <figcaption className="mt-1.5 text-center text-xs text-text-secondary">
                    {image.title}
                  </figcaption>
                )}
              </figure>
            </li>
          ))}
        </ul>
      )}

      {openIndex !== null && (
        <ProjectImageViewer
          images={ordered}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={closeViewer}
        />
      )}
    </div>
  )
}
