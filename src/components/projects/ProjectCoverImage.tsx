import Image from 'next/image'
import type { ProjectImage } from '@/domain/enterprise/entities/project'

export function ProjectCoverImage({ image }: { image: ProjectImage }) {
  const alt = image.title || 'Imagem do projeto'

  return (
    <>
      {image.orientation === 'vertical' ? (
        <div className="absolute inset-0 flex items-center justify-center py-1.5">
          <div className="relative aspect-[9/16] h-full overflow-hidden rounded-lg border-[3px] border-slate-800 bg-surface-secondary shadow-md">
            <Image src={image.url} alt={alt} fill unoptimized className="object-cover" />
          </div>
        </div>
      ) : (
        <Image src={image.url} alt={alt} fill unoptimized className="object-cover object-top" />
      )}
      <span aria-hidden="true" className="overlay-image pointer-events-none absolute inset-0" />
    </>
  )
}
