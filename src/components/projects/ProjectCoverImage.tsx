'use client'

import Image from 'next/image'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import { makeProjectImageLoader } from '@/presentation/projects/project-image-loader'

interface ProjectCoverImageProps {
  image: ProjectImage
  plain?: boolean
  eager?: boolean
  sizes?: string
}

const DEFAULT_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw'

export function ProjectCoverImage({
  image,
  plain = false,
  eager = false,
  sizes = DEFAULT_SIZES,
}: ProjectCoverImageProps) {
  const alt = image.title || 'Imagem do projeto'
  const loadingProps = eager ? { loading: 'eager' as const, fetchPriority: 'high' as const } : {}

  return (
    <>
      {image.orientation === 'vertical' ? (
        <div className="absolute inset-0 flex items-center justify-center py-1.5">
          <div className="relative aspect-[9/16] h-full overflow-hidden rounded-lg border-[3px] border-slate-800 bg-surface-secondary shadow-md">
            <Image
              src={image.url}
              alt={alt}
              fill
              loader={makeProjectImageLoader(image)}
              sizes={sizes}
              className="object-cover"
              {...loadingProps}
            />
          </div>
        </div>
      ) : (
        <Image
          src={image.url}
          alt={alt}
          fill
          loader={makeProjectImageLoader(image)}
          sizes={sizes}
          className="object-cover object-top"
          {...loadingProps}
        />
      )}
      {!plain && (
        <span aria-hidden="true" className="overlay-image pointer-events-none absolute inset-0" />
      )}
    </>
  )
}
