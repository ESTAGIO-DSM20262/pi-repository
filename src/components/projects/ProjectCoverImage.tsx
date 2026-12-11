import Image from 'next/image'
import type { ProjectImage } from '@/domain/enterprise/entities/project'

export function ProjectCoverImage({ image }: { image: ProjectImage }) {
  const alt = image.title || 'Imagem do projeto'

  if (image.orientation === 'vertical') {
    return (
      <div className="absolute inset-0 flex items-center justify-center py-1.5">
        <div className="relative aspect-[9/16] h-full overflow-hidden rounded-lg border-[3px] border-slate-800 bg-surface-secondary shadow-md">
          <Image src={image.url} alt={alt} fill unoptimized className="object-cover" />
        </div>
      </div>
    )
  }

  return <Image src={image.url} alt={alt} fill unoptimized className="object-cover object-top" />
}
