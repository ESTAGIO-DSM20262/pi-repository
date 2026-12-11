import Link from 'next/link'
import type { ListedProject } from '@/application/projects/list-projects'
import { getProjectAdvisors } from '@/domain/enterprise/entities/project-advisors'
import { FavoriteButton } from './FavoriteButton'
import { ProjectCoverImage } from './ProjectCoverImage'

const TONE = {
  blue: 'bg-blue-50',
  red: 'bg-rose-50',
  slate: 'bg-slate-100',
}

interface ProjectCardProps {
  project: ListedProject
  isAuthenticated?: boolean
  isFavorite?: boolean
  onToggleFavorite?: (projectId: string) => Promise<boolean>
}

export function ProjectCard({
  project: p,
  isAuthenticated = false,
  isFavorite = false,
  onToggleFavorite,
}: ProjectCardProps) {
  const advisors = getProjectAdvisors(p)
  const advisorLabel =
    advisors.length > 1
      ? 'Orientadores'
      : p.advisor.name.startsWith('Profa')
        ? 'Orientadora'
        : 'Orientador'
  const advisorText =
    advisors.length > 1 ? `${p.advisor.name} +${advisors.length - 1}` : p.advisor.name
  const inactive = p.active === false
  const coverImage = p.publicDetails?.images?.[0]
  const chips = [...new Set([...p.languages, ...p.stack])].slice(0, 4)
  const showFavorite = isAuthenticated && p.status === 'publicado' && Boolean(onToggleFavorite)

  return (
    <article
      className={`relative flex h-full flex-col overflow-hidden rounded-xl border shadow-sm transition hover:shadow-md ${
        inactive
          ? 'border-dashed border-slate-300 bg-slate-50'
          : `bg-surface ${p.related ? 'border-primary/30' : 'border-border'}`
      }`}
    >
      {inactive && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-28 items-center justify-center sm:h-[150px]">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-700 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
            <i className="fi fi-rr-eye-crossed flex" aria-hidden="true" /> Desativado
          </span>
        </div>
      )}
      <div
        className={`relative flex h-28 flex-col sm:h-[150px] items-center justify-center gap-2 ${TONE[p.cover.tone]} ${
          inactive ? 'opacity-50 grayscale' : ''
        }`}
      >
        {coverImage ? (
          <ProjectCoverImage image={coverImage} />
        ) : (
          <>
            <i className={`fi ${p.cover.icon} flex text-3xl text-slate-700`} aria-hidden="true" />
            <span className="px-3 text-center text-xs font-semibold text-slate-600">
              {p.cover.label}
            </span>
          </>
        )}

        {(p.bestOfSemester || p.verified) && (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {p.bestOfSemester && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-secondary px-2.5 py-1 text-[0.6875rem] font-bold text-white shadow-sm">
                <i className="fi fi-rr-trophy flex" aria-hidden="true" /> Melhor PI escolhido
              </span>
            )}
            {p.verified && (
              <span className="inline-flex items-center gap-1 rounded bg-accent-light px-2 py-0.5 text-[0.6875rem] font-semibold text-secondary-hover border border-accent">
                <i className="fi fi-rr-check-circle flex text-primary" aria-hidden="true" /> PI
                Indicado
              </span>
            )}
          </div>
        )}

        {inactive ? null : p.status === 'publicado' ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-primary px-2 py-0.5 text-[0.6875rem] font-semibold text-white">
            <i className="fi fi-rr-flag flex" aria-hidden="true" /> Concluído
          </span>
        ) : p.status === 'em_andamento' ? (
          <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-amber-900">
            <i className="fi fi-rr-clock flex" aria-hidden="true" /> Em andamento
          </span>
        ) : null}

        <span className="absolute bottom-2 left-2 rounded bg-slate-700/90 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white">
          DSM {p.semester}º Semestre
        </span>
      </div>

      <div className={`flex flex-1 flex-col p-4 ${inactive ? 'opacity-70 grayscale' : ''}`}>
        <div className="flex items-center justify-between gap-2 text-[0.6875rem] font-medium text-slate-600">
          <span>Período letivo {p.cycle}</span>
          <span className="text-right">
            {advisorLabel}: {advisorText}
          </span>
        </div>
        <h3 className="mt-2 line-clamp-3 break-words text-base font-semibold sm:text-lg leading-snug text-slate-900">
          {p.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-text-secondary">
          {p.summary}
        </p>
        <ul className="mt-auto flex flex-wrap gap-1.5 pt-3">
          {chips.map((c) => (
            <li
              key={c}
              className="rounded bg-surface-secondary px-1.5 py-0.5 text-[0.6875rem] font-medium text-slate-700"
            >
              {c}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center border-t border-border-light bg-surface-secondary/60">
        <Link
          href={`/projetos/${p.id}`}
          className="flex min-w-0 flex-1 items-center gap-1.5 px-4 py-3 text-sm font-semibold text-primary transition hover:bg-primary-light/60"
        >
          Ver projeto <i className="fi fi-rr-arrow-right flex" aria-hidden="true" />
        </Link>
        {showFavorite && onToggleFavorite && (
          <div className="border-l border-border-light px-2">
            <FavoriteButton
              projectId={p.id}
              projectTitle={p.title}
              isFavorite={isFavorite}
              onToggleFavorite={onToggleFavorite}
              size="sm"
            />
          </div>
        )}
      </div>
    </article>
  )
}
