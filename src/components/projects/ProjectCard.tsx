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

const TAG =
  'inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2 text-[0.6875rem] font-semibold'

const TAG_ICON = 'flex @max-[18.5rem]:hidden'

interface ProjectCardProps {
  project: ListedProject
  isAuthenticated?: boolean
  isFavorite?: boolean
  onToggleFavorite?: (projectId: string) => Promise<boolean>
  eager?: boolean
}

export function ProjectCard({
  project: p,
  isAuthenticated = false,
  isFavorite = false,
  onToggleFavorite,
  eager = false,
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
  const centerIndicated = p.bestOfSemester === true && p.verified
  const statusPlacement = centerIndicated ? 'justify-self-end' : 'ml-auto'
  const showFavorite = isAuthenticated && p.status === 'publicado' && Boolean(onToggleFavorite)

  return (
    <article
      className={`relative flex h-full flex-col overflow-hidden rounded-xl border shadow-sm transition hover:shadow-md ${
        inactive
          ? 'border-dashed border-slate-300 bg-slate-50'
          : `bg-surface ${p.related ? 'border-primary/30' : 'border-border'}`
      }`}
    >
      <div
        className={`relative flex aspect-video flex-col items-center justify-center gap-2 overflow-hidden ${TONE[p.cover.tone]} ${
          inactive ? 'opacity-50 grayscale' : ''
        }`}
      >
        {coverImage ? (
          <ProjectCoverImage image={coverImage} plain eager={eager} />
        ) : (
          <>
            <i className={`fi ${p.cover.icon} flex text-3xl text-slate-700`} aria-hidden="true" />
            <span className="px-3 text-center text-xs font-semibold text-slate-600">
              {p.cover.label}
            </span>
          </>
        )}
      </div>

      <div className="@container border-y border-border-light px-4 py-2 max-[359px]:px-3">
        <div
          className={`min-h-11 items-center gap-1.5 @max-[18.5rem]:gap-1 ${
            centerIndicated ? 'grid grid-cols-[auto_1fr_auto]' : 'flex flex-wrap justify-between'
          }`}
        >
          {p.bestOfSemester && (
            <span
              className={`inline-flex h-10 items-center gap-2.5 whitespace-nowrap rounded-md bg-secondary px-3 text-white @max-[18.5rem]:gap-2 @max-[18.5rem]:px-2 ${
                centerIndicated ? 'justify-self-start' : ''
              } ${inactive ? 'opacity-70 grayscale' : ''}`}
            >
              <i className="fi fi-rr-trophy flex text-base" aria-hidden="true" />
              <span className="flex flex-col leading-none">
                <span className="text-xs font-bold">Melhor PI</span>{' '}
                <span className="mt-[0.3125rem] text-[0.625rem] font-medium">
                  {p.semester}º sem - {p.cycle}
                </span>
              </span>
            </span>
          )}
          {p.verified && (
            <span
              className={`${TAG} border border-accent bg-accent-light text-secondary-hover ${
                centerIndicated ? 'justify-self-center' : ''
              } ${inactive ? 'opacity-70 grayscale' : ''}`}
            >
              <i className={`fi fi-rr-check-circle text-primary ${TAG_ICON}`} aria-hidden="true" />
              PI Indicado
            </span>
          )}
          {inactive ? (
            <span
              className={`${TAG} ${statusPlacement} border border-slate-300 bg-slate-100 text-slate-700`}
            >
              <i className={`fi fi-rr-eye-crossed ${TAG_ICON}`} aria-hidden="true" />
              Desativado
            </span>
          ) : p.status === 'publicado' ? (
            <span className={`${TAG} ${statusPlacement} bg-primary text-white`}>
              <i className={`fi fi-rr-flag ${TAG_ICON}`} aria-hidden="true" />
              Concluído
            </span>
          ) : p.status === 'em_andamento' ? (
            <span
              className={`${TAG} ${statusPlacement} border border-amber-200 bg-amber-100 text-amber-900`}
            >
              <i className={`fi fi-rr-clock ${TAG_ICON}`} aria-hidden="true" />
              Em andamento
            </span>
          ) : null}
        </div>
      </div>

      <div className={`flex flex-1 flex-col p-4 ${inactive ? 'opacity-70 grayscale' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[0.6875rem] font-medium text-slate-600">
          <span className={`${TAG} bg-surface-secondary text-slate-700`}>
            DSM {p.semester}º Semestre
          </span>
          <span>Período letivo {p.cycle}</span>
        </div>
        <h3 className="mt-3 line-clamp-3 break-words text-base font-semibold sm:text-lg leading-snug text-slate-900">
          {p.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-text-secondary">
          {p.summary}
        </p>
        <p className="mt-2 break-words text-xs text-slate-600">
          {advisorLabel}: {advisorText}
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
