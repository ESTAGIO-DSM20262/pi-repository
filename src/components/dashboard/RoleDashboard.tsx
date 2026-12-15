'use client'

import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import {
  EMPTY_DASHBOARD_FILTERS,
  filterDashboardProjects,
  listAdvisorOptions,
  listProjectOptions,
  listSemesterOptions,
} from '@/application/dashboard/dashboard-filters'
import {
  buildAdminDashboardMetrics,
  buildProfessorDashboardMetrics,
  buildStudentDashboardMetrics,
  type DashboardTask,
  type MonthlyRegistration,
} from '@/application/dashboard/dashboard-metrics'
import type { ListedProject } from '@/application/projects/list-projects'
import { AdminCoursesSection } from '@/components/admin/AdminCoursesSection'
import { AdminUsersSection } from '@/components/admin/AdminUsersSection'
import { ExportSpreadsheetButton } from '@/components/admin/ExportSpreadsheetButton'
import { FavoriteButton } from '@/components/projects/FavoriteButton'
import { Pagination } from '@/components/projects/Pagination'
import { ProjectCoverImage } from '@/components/projects/ProjectCoverImage'
import { SemesterAwardsSection } from '@/components/projects/SemesterAwardsSection'
import { SelectDropdown } from '@/components/ui/SelectDropdown'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import type { Role } from '@/domain/enterprise/entities/role'
import { formatPersonName } from '@/libs/initials'
import { usePageSize } from '@/libs/usePageSize'
import { useProjectFavorites } from '@/libs/useProjectFavorites'
import { ROLE_LABEL } from '@/presentation/auth/role-label'
import {
  RECENT_SEMESTER_HINT,
  RECENT_SEMESTER_LIMIT,
} from '@/presentation/projects/semester-dropdown'
import { AdminInsights } from './AdminInsights'
import { BulkTaskAssignmentSection } from './BulkTaskAssignmentSection'
import { DashboardBlock, DashboardSectionNav } from './DashboardBlock'
import { DashboardFiltersBar } from './DashboardFiltersBar'
import { formatMetric, StatCard } from './DashboardWidgets'
import { ProfessorOverview } from './ProfessorOverview'
import { StudentOverview } from './StudentOverview'

export interface AdminUserMetrics {
  total: number
  active: number
  inactive: number
  verifiedEmails: number
  newThisMonth: number
  students: number
  professors: number
  admins: number
}

export interface AdminDashboardData {
  tasks: DashboardTask[]
  activeStudentEmails: string[]
  activeProfessorEmails: string[]
  today: string
  nowIso: string
}

export interface ProfessorDashboardData {
  tasks: DashboardTask[]
  indicatedProjectIds: string[]
  today: string
  nowIso: string
}

export interface StudentDashboardData {
  tasks: DashboardTask[]
  today: string
  nowIso: string
}

interface RoleDashboardProps {
  currentUserId: string
  name: string
  email: string
  role: Role
  projects: ListedProject[]
  adminUserMetrics?: AdminUserMetrics
  adminData?: AdminDashboardData
  registrations?: MonthlyRegistration[]
  professorData?: ProfessorDashboardData
  studentData?: StudentDashboardData
}

function AdminOverviewCards({
  projects,
  userMetrics,
  ongoingWithTasks,
}: {
  projects: ListedProject[]
  userMetrics?: AdminUserMetrics
  ongoingWithTasks?: number
}) {
  const activeProjects = projects.filter((project) => project.active !== false)
  const deactivatedProjects = projects.length - activeProjects.length
  const totalProjects = activeProjects.length
  const verifiedProjects = activeProjects.filter((project) => project.verified).length
  const ongoingProjects = activeProjects.filter(
    (project) => project.status === 'em_andamento',
  ).length
  const completedProjects = activeProjects.filter(
    (project) => project.status === 'publicado',
  ).length
  const totalUsers = userMetrics?.total ?? 0

  const cards = [
    {
      title: 'Total de Projetos no Acervo',
      value: formatMetric(totalProjects),
      note: `${formatMetric(ongoingProjects)} em andamento · ${formatMetric(completedProjects)} concluídos${deactivatedProjects > 0 ? ` · ${formatMetric(deactivatedProjects)} desativados` : ''}`,
      icon: 'fi-rr-duplicate',
      tone: 'neutral',
      ratio: 100,
    },
    {
      title: 'Projetos Indicados',
      value: formatMetric(verifiedProjects),
      note: `${formatMetric(verifiedProjects)} de ${formatMetric(completedProjects)} projetos concluídos`,
      icon: 'fi-rr-badge-check',
      tone: 'indicated',
      ratio: completedProjects ? (verifiedProjects / completedProjects) * 100 : 0,
    },
    {
      title: 'Projetos em Andamento',
      value: formatMetric(ongoingProjects),
      note:
        typeof ongoingWithTasks === 'number'
          ? `${formatMetric(ongoingWithTasks)} com tarefas cadastradas`
          : 'Projetos ainda em desenvolvimento',
      icon: 'fi-rr-time-fast',
      tone: 'ongoing',
      ratio: totalProjects ? (ongoingProjects / totalProjects) * 100 : 0,
    },
    {
      title: 'Projetos Concluídos',
      value: formatMetric(completedProjects),
      note: 'Disponíveis no acervo público',
      icon: 'fi-rr-flag-checkered',
      tone: 'done',
      ratio: totalProjects ? (completedProjects / totalProjects) * 100 : 0,
    },
    {
      title: 'Usuários Cadastrados',
      value: formatMetric(userMetrics?.total),
      note: `${formatMetric(userMetrics?.newThisMonth)} novos cadastros neste mês`,
      icon: 'fi-rr-users',
      tone: 'info',
      ratio: 100,
    },
    {
      title: 'Usuários Ativos',
      value: formatMetric(userMetrics?.active),
      note: `${formatMetric(userMetrics?.students)} alunos · ${formatMetric(userMetrics?.professors)} professores`,
      icon: 'fi-rr-user-check',
      tone: 'professor',
      ratio: totalUsers ? ((userMetrics?.active ?? 0) / totalUsers) * 100 : 0,
    },
    {
      title: 'Contas Inativas',
      value: formatMetric(userMetrics?.inactive),
      note: 'Sem permissão para acessar o sistema',
      icon: 'fi-rr-user-lock',
      tone: 'warning',
      ratio: totalUsers ? ((userMetrics?.inactive ?? 0) / totalUsers) * 100 : 0,
    },
    {
      title: 'E-mails Verificados',
      value: formatMetric(userMetrics?.verifiedEmails),
      note: `${formatMetric(userMetrics?.admins)} contas administrativas`,
      icon: 'fi-rr-shield-check',
      tone: 'neutral',
      ratio: totalUsers ? ((userMetrics?.verifiedEmails ?? 0) / totalUsers) * 100 : 0,
    },
  ] as const

  return (
    <section aria-labelledby="admin-overview-title" className="space-y-4">
      <div className="rounded-xl border border-border bg-white p-4 shadow-sm sm:p-5">
        <h2
          id="admin-overview-title"
          className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
        >
          Visão geral do sistema
        </h2>
        <p className="mt-1 text-xs text-text-secondary sm:text-[0.8125rem]">
          Indicadores atualizados a partir dos projetos e das contas registradas no banco. Projetos
          desativados ficam fora das contagens do acervo.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        {cards.map((card) => (
          <StatCard
            key={card.title}
            title={card.title}
            value={card.value}
            note={card.note}
            icon={card.icon}
            tone={card.tone}
            ratio={card.ratio}
          />
        ))}
      </div>
      {!userMetrics && (
        <p
          role="status"
          className="rounded-xl border border-border bg-white px-4 py-3 text-xs text-amber-800 shadow-sm"
        >
          Os indicadores de usuários não puderam ser carregados. Atualize o painel ou verifique a
          conexão com o banco de dados.
        </p>
      )}
    </section>
  )
}

const GRID_CLASS = 'grid grid-cols-1 gap-3 xl:grid-cols-2'
const PROJECTS_PAGE_SIZE = { mobile: 4, desktop: 8 }

function SectionHeading({
  title,
  subtitle,
  icon,
  accent = 'green',
  action,
  className = 'mb-5',
}: {
  title: string
  subtitle: string
  icon: string
  accent?: 'green' | 'slate'
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={`${className} flex flex-wrap items-center justify-between gap-3`}>
      <div className="flex items-start gap-3">
        <span
          className={`mt-1 h-6 w-2 shrink-0 rounded-full ${
            accent === 'green' ? 'bg-secondary' : 'bg-primary'
          }`}
          aria-hidden="true"
        />
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-slate-900 sm:text-xl">
            <i className={`fi ${icon} flex text-base text-primary`} aria-hidden="true" />
            {title}
          </h2>
          <p className="mt-0.5 text-xs text-text-secondary sm:text-[0.8125rem]">{subtitle}</p>
        </div>
      </div>

      {action}
    </div>
  )
}

function DashboardThumbnail({ label, image }: { label: string; image?: ProjectImage }) {
  if (image) {
    return (
      <div className="relative h-[94px] w-[124px] shrink-0 overflow-hidden rounded-md border border-slate-300 bg-slate-100 sm:h-[104px] sm:w-[140px]">
        <ProjectCoverImage image={image} sizes="140px" />
      </div>
    )
  }

  return (
    <div
      className="h-[94px] w-[124px] shrink-0 overflow-hidden rounded-md border border-slate-300 bg-slate-300 p-1.5 sm:h-[104px] sm:w-[140px]"
      aria-label={`Prévia ilustrativa: ${label}`}
      role="img"
    >
      <div className="h-full overflow-hidden rounded-[3px] border border-slate-400 bg-white p-1.5 shadow-inner">
        <div className="mb-1.5 flex h-2.5 items-center gap-1 border-b border-slate-200 pb-1">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="h-1 w-8 rounded bg-slate-300" />
          <span className="ml-auto h-1 w-4 rounded bg-slate-200" />
        </div>
        <div className="grid h-[calc(100%_-_12px)] grid-cols-[0.7fr_1.3fr] gap-1">
          <div className="grid grid-cols-2 gap-1">
            <span className="rounded-[2px] bg-emerald-200" />
            <span className="rounded-[2px] bg-primary/25" />
            <span className="rounded-[2px] bg-slate-100" />
            <span className="rounded-[2px] bg-emerald-100" />
            <span className="rounded-[2px] bg-primary-light" />
            <span className="rounded-[2px] bg-slate-100" />
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-1 items-end gap-1 rounded-[2px] bg-slate-50 px-1 pt-1">
              <span className="h-[40%] flex-1 rounded-t-[1px] bg-emerald-300" />
              <span className="h-[75%] flex-1 rounded-t-[1px] bg-primary/70" />
              <span className="h-[55%] flex-1 rounded-t-[1px] bg-primary/45" />
              <span className="h-[90%] flex-1 rounded-t-[1px] bg-emerald-500/70" />
              <span className="h-[65%] flex-1 rounded-t-[1px] bg-slate-400" />
            </div>
            <div className="flex h-2 gap-1">
              <span className="flex-1 rounded-[1px] bg-slate-200" />
              <span className="flex-1 rounded-[1px] bg-primary-light" />
              <span className="flex-1 rounded-[1px] bg-emerald-100" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function DashboardProjectCard({
  project,
  favorite,
  onToggleFavorite,
}: {
  project: ListedProject
  favorite: boolean
  onToggleFavorite: (projectId: string) => Promise<boolean>
}) {
  const memberCount =
    project.teamMembers?.length ??
    project.publicDetails?.team?.length ??
    project.memberEmails.length
  const isPublished = project.status === 'publicado'
  const inactive = project.active === false

  return (
    <article
      className={`group flex min-w-0 gap-2.5 rounded-xl border p-2.5 shadow-sm transition-colors hover:bg-surface-secondary sm:gap-3 sm:p-3 ${
        inactive
          ? 'border-dashed border-slate-300 bg-slate-50 opacity-70 grayscale'
          : 'border-border bg-white'
      }`}
    >
      <DashboardThumbnail label={project.title} image={project.publicDetails?.images?.[0]} />
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 py-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[0.625rem] font-medium text-text-secondary sm:text-[0.6875rem]">
            DSM • {project.semester}º Sem
          </span>
          {inactive ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-700 px-2 py-0.5 text-[0.625rem] font-semibold text-white">
              <i className="fi fi-rr-eye-crossed flex" aria-hidden="true" /> Desativado
            </span>
          ) : (
            <span
              className={`shrink-0 rounded px-2 py-0.5 text-[0.625rem] font-semibold ${
                isPublished ? 'bg-primary text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {isPublished ? 'Concluído' : 'Em andamento'}
            </span>
          )}
        </div>
        <Link
          href={`/projetos/${project.id}`}
          className="line-clamp-1 text-xs font-bold leading-snug text-slate-900 transition-colors hover:text-primary sm:text-[0.8125rem]"
          title={project.title}
        >
          {project.title}
        </Link>
        <p className="line-clamp-1 text-[0.625rem] text-text-secondary sm:text-[0.6875rem]">
          Orientador: {project.advisor.name} <span aria-hidden="true">•</span> {memberCount}{' '}
          {memberCount === 1 ? 'estudante' : 'estudantes'}
        </p>
        <div className="flex items-center justify-between gap-2">
          {isPublished && (
            <FavoriteButton
              projectId={project.id}
              projectTitle={project.title}
              isFavorite={favorite}
              onToggleFavorite={onToggleFavorite}
              size="sm"
            />
          )}
          <Link
            href={`/projetos/${project.id}`}
            className="inline-flex items-center gap-1 text-[0.6875rem] font-semibold text-primary transition hover:text-primary-hover sm:text-xs"
          >
            Acessar Projeto <i className="fi fi-rr-arrow-right flex" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  )
}

type ProjectStatusFilter = 'all' | 'em_andamento' | 'publicado' | 'inactive'

function normalizeText(value: string) {
  return value.trim().toLocaleLowerCase('pt-BR')
}

function projectStudentNames(project: ListedProject): string {
  const members = project.teamMembers?.length
    ? project.teamMembers
    : (project.publicDetails?.team ?? [])
  return members.map((member) => member.name).join(' ')
}

const SEMESTER_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos os semestres' },
  ...[1, 2, 3, 4, 5, 6].map((semester) => ({
    value: String(semester),
    label: `${semester}º semestre`,
  })),
]

function ProjectFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  semester,
  onSemesterChange,
  cycle,
  onCycleChange,
  cycleOptions,
  includeInactive,
  onClear,
}: {
  query: string
  onQueryChange: (value: string) => void
  status: ProjectStatusFilter
  onStatusChange: (value: ProjectStatusFilter) => void
  semester: string
  onSemesterChange: (value: string) => void
  cycle: string
  onCycleChange: (value: string) => void
  cycleOptions: Array<{ value: string; label: string; count: number }>
  includeInactive: boolean
  onClear: () => void
}) {
  return (
    <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-end">
      <label className="relative min-w-0 flex-1 lg:max-w-[340px]">
        <span className="sr-only">Buscar projeto por título, orientador, tema ou aluno</span>
        <i
          className="fi fi-rr-search pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-text-secondary"
          aria-hidden="true"
        />
        <input
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Buscar por título, orientador, tema ou aluno..."
          className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-xs text-slate-800 outline-none transition focus:border-primary/40 focus:bg-white focus:ring-2 focus:ring-primary/10"
        />
      </label>
      <div className="lg:w-[180px]">
        <SelectDropdown
          value={status}
          ariaLabel="Filtrar projetos por situação"
          size="compact"
          tone="muted"
          width="full"
          options={[
            { value: 'all', label: 'Todas as situações' },
            { value: 'em_andamento', label: 'Em andamento' },
            { value: 'publicado', label: 'Concluído' },
            ...(includeInactive ? [{ value: 'inactive', label: 'Desativados' }] : []),
          ]}
          onChange={(value) => onStatusChange(value as ProjectStatusFilter)}
        />
      </div>
      <div className="lg:w-[190px]">
        <SelectDropdown
          value={semester}
          ariaLabel="Filtrar projetos por semestre"
          size="compact"
          tone="muted"
          width="full"
          options={SEMESTER_FILTER_OPTIONS}
          onChange={onSemesterChange}
        />
      </div>
      <div className="lg:w-[170px]">
        <SelectDropdown
          value={cycle}
          ariaLabel="Filtrar projetos por período letivo"
          size="compact"
          tone="muted"
          width="full"
          searchable
          searchPlaceholder="Pesquisar período letivo..."
          visibleLimit={RECENT_SEMESTER_LIMIT}
          pinnedCount={1}
          limitHint={RECENT_SEMESTER_HINT}
          options={[{ value: 'all', label: 'Todos os períodos letivos' }, ...cycleOptions]}
          onChange={onCycleChange}
        />
      </div>
      <button
        type="button"
        onClick={onClear}
        title="Limpar filtros dos projetos"
        aria-label="Limpar filtros dos projetos"
        className="cursor-pointer inline-flex h-10 w-10 shrink-0 items-center justify-center self-end rounded-lg bg-surface-secondary text-text-secondary transition hover:bg-primary-light hover:text-primary lg:self-auto"
      >
        <i className="fi fi-rr-settings-sliders flex" aria-hidden="true" />
      </button>
    </div>
  )
}

function ProjectsSection({
  title,
  subtitle,
  icon,
  projects,
  favoriteIds,
  onToggleFavorite,
  action,
  emptyText,
  filterable = false,
  includeInactiveFilter = false,
  ongoingFirst = false,
}: {
  title: string
  subtitle: string
  icon: string
  projects: ListedProject[]
  favoriteIds: string[]
  onToggleFavorite: (projectId: string) => Promise<boolean>
  action?: React.ReactNode
  emptyText: string
  filterable?: boolean
  includeInactiveFilter?: boolean
  ongoingFirst?: boolean
}) {
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<ProjectStatusFilter>('all')
  const [semesterFilter, setSemesterFilter] = useState('all')
  const [cycleFilter, setCycleFilter] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = usePageSize(PROJECTS_PAGE_SIZE)
  const sectionRef = useRef<HTMLElement>(null)

  const cycleOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const project of projects) counts.set(project.cycle, (counts.get(project.cycle) ?? 0) + 1)
    return [...counts.entries()]
      .map(([value, count]) => ({ value, label: value, count }))
      .sort((a, b) => b.value.localeCompare(a.value))
  }, [projects])

  const filteredProjects = useMemo(() => {
    const ordered = ongoingFirst
      ? [...projects].sort(
          (first, second) =>
            Number(second.status === 'em_andamento') - Number(first.status === 'em_andamento'),
        )
      : projects
    if (!filterable) return ordered
    const normalized = normalizeText(query)
    return ordered.filter((project) => {
      const matchesText =
        !normalized ||
        normalizeText(
          `${project.title} ${project.advisor.name} ${project.theme} ${project.summary} ${projectStudentNames(project)}`,
        ).includes(normalized)
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'inactive' ? project.active === false : project.status === statusFilter)
      const matchesSemester =
        semesterFilter === 'all' || String(project.semester) === semesterFilter
      const matchesCycle = cycleFilter === 'all' || project.cycle === cycleFilter
      return matchesText && matchesStatus && matchesSemester && matchesCycle
    })
  }, [projects, filterable, ongoingFirst, query, statusFilter, semesterFilter, cycleFilter])

  const hasActiveFilters =
    query.trim() !== '' ||
    statusFilter !== 'all' ||
    semesterFilter !== 'all' ||
    cycleFilter !== 'all'

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / pageSize))
  const currentPage = Math.min(page, totalPages)
  const pageProjects = filteredProjects.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  function clearFilters() {
    setQuery('')
    setStatusFilter('all')
    setSemesterFilter('all')
    setCycleFilter('all')
    setPage(1)
  }

  function goToPage(next: number) {
    setPage(next)
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section
      ref={sectionRef}
      className="scroll-mt-4 rounded-xl bg-white p-4 shadow-sm sm:p-6 lg:p-8"
    >
      <SectionHeading
        title={title}
        subtitle={subtitle}
        icon={icon}
        action={action}
        className="mb-5 border-0 bg-transparent p-0 shadow-none"
      />
      {filterable && projects.length > 0 && (
        <>
          <ProjectFilters
            query={query}
            onQueryChange={(value) => {
              setQuery(value)
              setPage(1)
            }}
            status={statusFilter}
            onStatusChange={(value) => {
              setStatusFilter(value)
              setPage(1)
            }}
            semester={semesterFilter}
            onSemesterChange={(value) => {
              setSemesterFilter(value)
              setPage(1)
            }}
            cycle={cycleFilter}
            onCycleChange={(value) => {
              setCycleFilter(value)
              setPage(1)
            }}
            cycleOptions={cycleOptions}
            includeInactive={includeInactiveFilter}
            onClear={clearFilters}
          />
          <p className="mb-3 text-[0.6875rem] text-text-secondary" role="status">
            Exibindo {filteredProjects.length} de {projects.length}{' '}
            {projects.length === 1 ? 'projeto' : 'projetos'}.
          </p>
        </>
      )}
      {filteredProjects.length > 0 ? (
        <>
          <div className={GRID_CLASS}>
            {pageProjects.map((project) => (
              <DashboardProjectCard
                key={project.id}
                project={project}
                favorite={favoriteIds.includes(project.id)}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>
          {filteredProjects.length > pageSize && (
            <div className="mt-5">
              <Pagination
                page={currentPage}
                pageSize={pageSize}
                total={filteredProjects.length}
                onChange={goToPage}
              />
            </div>
          )}
        </>
      ) : (
        <div className="rounded-lg border border-dashed border-border bg-surface-secondary/60 px-4 py-8 text-center">
          <i className="fi fi-rr-folder-open text-xl text-text-muted" aria-hidden="true" />
          <p className="mt-2 text-sm text-text-secondary">
            {projects.length > 0 && hasActiveFilters
              ? 'Nenhum projeto encontrado com esses filtros.'
              : emptyText}
          </p>
          {projects.length > 0 && hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="cursor-pointer mt-3 text-xs font-semibold text-primary hover:underline"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}
    </section>
  )
}

export function RoleDashboard({
  currentUserId,
  name,
  email,
  role,
  projects,
  adminUserMetrics,
  adminData,
  registrations,
  professorData,
  studentData,
}: RoleDashboardProps) {
  const publishedProjects = useMemo(
    () => projects.filter((project) => project.status === 'publicado'),
    [projects],
  )
  const relatedProjects = useMemo(() => projects.filter((project) => project.related), [projects])
  const displayedProjects = role === 'admin' ? projects : relatedProjects
  const [filters, setFilters] = useState(EMPTY_DASHBOARD_FILTERS)
  const filterBase = displayedProjects
  const filteredProjects = useMemo(
    () => filterDashboardProjects(filterBase, filters),
    [filterBase, filters],
  )
  const semesterOptions = useMemo(() => listSemesterOptions(filterBase), [filterBase])
  const projectOptions = useMemo(
    () => listProjectOptions(filterDashboardProjects(filterBase, filters, ['projectId'])),
    [filterBase, filters],
  )
  const advisorOptions = useMemo(
    () => (role === 'admin' ? listAdvisorOptions(filterBase) : undefined),
    [filterBase, role],
  )
  const adminMetrics = useMemo(() => {
    if (role !== 'admin' || !adminData) return undefined
    const metrics = buildAdminDashboardMetrics({
      projects: filteredProjects,
      tasks: adminData.tasks,
      activeStudentEmails: adminData.activeStudentEmails,
      activeProfessorEmails: adminData.activeProfessorEmails,
      today: adminData.today,
      now: new Date(adminData.nowIso),
    })
    const overall = buildAdminDashboardMetrics({
      projects,
      tasks: adminData.tasks,
      activeStudentEmails: adminData.activeStudentEmails,
      activeProfessorEmails: adminData.activeProfessorEmails,
      today: adminData.today,
      now: new Date(adminData.nowIso),
    })
    return { ...metrics, people: overall.people }
  }, [role, adminData, filteredProjects, projects])
  const professorMetrics = useMemo(() => {
    if (role !== 'professor' || !professorData) return undefined
    return buildProfessorDashboardMetrics({
      projects: filteredProjects,
      tasks: professorData.tasks,
      indicatedProjectIds: professorData.indicatedProjectIds,
      today: professorData.today,
      now: new Date(professorData.nowIso),
      advisorEmail: email,
    })
  }, [role, professorData, filteredProjects, email])
  const studentMetrics = useMemo(() => {
    if (role !== 'student' || !studentData) return undefined
    return buildStudentDashboardMetrics({
      projects: relatedProjects,
      tasks: studentData.tasks,
      email,
      today: studentData.today,
      now: new Date(studentData.nowIso),
    })
  }, [role, studentData, relatedProjects, email])
  const showFilters =
    (role === 'admin' && Boolean(adminData)) || (role === 'professor' && Boolean(professorData))
  const firstName =
    formatPersonName(name)
      .split(/\s+/)
      .find((part) => !/^(?:prof\.?|profa\.?|professor|professora|dr\.?|dra\.?)$/i.test(part)) ||
    formatPersonName(name)
  const welcomeName =
    role === 'admin'
      ? 'Administrador'
      : role === 'professor'
        ? `professor ${firstName}`
        : `aluno ${firstName}`
  const {
    favoriteIds,
    toggleFavorite,
    loading: favoritesLoading,
    loadError: favoritesLoadError,
  } = useProjectFavorites(true)
  const favoriteProjects = publishedProjects.filter((project) => favoriteIds.includes(project.id))

  const monitoringVisible =
    (role === 'professor' && Boolean(professorMetrics)) ||
    (role === 'student' && Boolean(studentMetrics))
  const showAwards =
    role === 'admin' ||
    (role === 'professor' &&
      projects.some(
        (project) => project.advisor.email.trim().toLowerCase() === email.trim().toLowerCase(),
      ))
  const showBulkTasks =
    role === 'admin' || (role === 'professor' && projects.some((project) => project.related))
  const blockLinks = [
    ...(showFilters || role === 'admin' || monitoringVisible
      ? [
          {
            id: 'acompanhamento',
            label: role === 'admin' ? 'Indicadores' : 'Acompanhamento',
            icon: 'fi-rr-chart-histogram',
          },
        ]
      : []),
    ...(role === 'admin' && adminMetrics
      ? [{ id: 'graficos', label: 'Gráficos e pendências', icon: 'fi-rr-chart-pie-alt' }]
      : []),
    ...(role === 'admin'
      ? [{ id: 'gestao', label: 'Usuários e cursos', icon: 'fi-rr-users' }]
      : []),
    ...(showAwards ? [{ id: 'melhor-pi', label: 'Melhor PI', icon: 'fi-rr-badge-check' }] : []),
    ...(showBulkTasks
      ? [{ id: 'tarefas-em-lote', label: 'Tarefas em lote', icon: 'fi-rr-list-check' }]
      : []),
    { id: 'projetos', label: 'Projetos e favoritos', icon: 'fi-rr-folder-open' },
  ]

  const newProjectAction =
    role !== 'student' ? (
      <div className="flex flex-wrap items-start gap-2">
        {role === 'admin' && (
          <ExportSpreadsheetButton
            url="/api/admin/projects/export"
            fallbackName="projetos-acervo.xlsx"
            label="Exportar planilha"
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-primary/30 bg-white px-3.5 text-xs font-semibold text-primary transition hover:bg-primary-light disabled:cursor-wait disabled:opacity-70 sm:h-10 sm:px-4"
          />
        )}
        <Link
          href="/projetos/importar"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-primary/30 bg-white px-3.5 text-xs font-semibold text-primary transition hover:bg-primary-light sm:h-10 sm:px-4"
        >
          <i className="fi fi-rr-file-import flex" aria-hidden="true" /> Cadastrar em massa
        </Link>
        <Link
          href="/projetos/novo"
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 text-xs font-semibold text-white transition hover:bg-primary-hover sm:h-10 sm:px-4"
        >
          <i className="fi fi-rr-plus flex" aria-hidden="true" /> Novo Projeto
        </Link>
      </div>
    ) : undefined

  return (
    <div className="bg-background">
      <section className="bg-background">
        <div className="mx-auto max-w-[1400px] px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
          <div className="flex items-center gap-4 rounded-2xl border border-border bg-white px-4 py-5 shadow-sm sm:px-6 sm:py-6">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/10 bg-white text-primary shadow-sm sm:h-12 sm:w-12">
              <i
                className={`fi ${role === 'admin' ? 'fi-rr-shield-check' : role === 'professor' ? 'fi-rr-chalkboard-user' : 'fi-rr-graduation-cap'} flex text-xl`}
                aria-hidden="true"
              />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-primary">Painel institucional</p>
                <span
                  className={`rounded-full px-2.5 py-1 text-[0.625rem] font-semibold ${role === 'admin' ? 'bg-slate-200 text-slate-800' : role === 'professor' ? 'bg-primary-light text-primary-hover' : 'bg-accent-light text-secondary-hover'}`}
                >
                  {ROLE_LABEL[role]}
                </span>
              </div>
              <h1 className="mt-1 break-words text-xl font-bold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
                Bem-vindo(a), {welcomeName}
              </h1>
              <p className="mt-1 truncate text-xs text-text-secondary sm:text-sm">{email}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1400px] space-y-8 px-4 py-6 sm:space-y-10 sm:px-6 sm:py-8 lg:px-8">
        <DashboardSectionNav links={blockLinks} />

        {(showFilters || role === 'admin' || monitoringVisible) && (
          <DashboardBlock
            id="acompanhamento"
            title={role === 'admin' ? 'Indicadores' : 'Acompanhamento'}
            description={
              role === 'admin'
                ? 'Números gerais do sistema e dos projetos'
                : role === 'professor'
                  ? 'Tarefas, prazos e andamento dos seus projetos'
                  : 'Tarefas, prazos e andamento do seu PI'
            }
            icon="fi-rr-chart-histogram"
          >
            {showFilters && (
              <DashboardFiltersBar
                filters={filters}
                onChange={setFilters}
                onClear={() => setFilters(EMPTY_DASHBOARD_FILTERS)}
                semesterOptions={semesterOptions}
                projectOptions={projectOptions}
                advisorOptions={advisorOptions}
                shown={filteredProjects.length}
                total={filterBase.length}
                scopeNote={
                  role === 'admin'
                    ? 'Vale para os indicadores de projetos e tarefas e para os gráficos. Dados de usuários e de pessoas sem projeto consideram todo o sistema.'
                    : 'Vale para os indicadores, prazos, gráficos e listas de acompanhamento abaixo.'
                }
              />
            )}
            {role === 'admin' && (
              <AdminOverviewCards
                projects={filteredProjects}
                userMetrics={adminUserMetrics}
                ongoingWithTasks={adminMetrics?.projects.ongoingWithTasks}
              />
            )}
            {role === 'professor' && professorMetrics && (
              <ProfessorOverview metrics={professorMetrics} />
            )}
            {role === 'student' && studentMetrics && <StudentOverview metrics={studentMetrics} />}
          </DashboardBlock>
        )}

        {role === 'admin' && adminMetrics && (
          <DashboardBlock
            id="graficos"
            title="Gráficos e pendências"
            description="Situação dos projetos, atenção necessária e pendências da administração"
            icon="fi-rr-chart-pie-alt"
          >
            <AdminInsights
              metrics={adminMetrics}
              registrations={registrations}
              userMetrics={adminUserMetrics}
            />
          </DashboardBlock>
        )}

        {role === 'admin' && (
          <DashboardBlock
            id="gestao"
            title="Usuários e cursos"
            description="Cadastro e manutenção das contas e dos cursos do sistema"
            icon="fi-rr-users"
          >
            <AdminUsersSection currentUserId={currentUserId} />
            <AdminCoursesSection />
          </DashboardBlock>
        )}

        {showAwards && (
          <DashboardBlock
            id="melhor-pi"
            title="Melhor PI do semestre"
            description="Escolha dos projetos de destaque de cada período letivo e semestre"
            icon="fi-rr-badge-check"
          >
            <SemesterAwardsSection />
          </DashboardBlock>
        )}

        {showBulkTasks && (
          <DashboardBlock
            id="tarefas-em-lote"
            title="Tarefas em lote"
            description={
              role === 'admin'
                ? 'Atribua a mesma tarefa a vários projetos de qualquer orientador'
                : 'Atribua a mesma tarefa a vários dos projetos que você acompanha'
            }
            icon="fi-rr-list-check"
          >
            <BulkTaskAssignmentSection
              role={role === 'admin' ? 'admin' : 'professor'}
              email={email}
              projects={projects}
            />
          </DashboardBlock>
        )}

        <DashboardBlock
          id="projetos"
          title="Projetos e favoritos"
          description={
            role === 'admin'
              ? 'Todos os projetos do acervo e os que você salvou'
              : 'Os projetos da sua conta e os que você salvou'
          }
          icon="fi-rr-folder-open"
        >
          <ProjectsSection
            title={role === 'admin' ? 'Projetos Cadastrados' : 'Seus Projetos'}
            subtitle={
              role === 'admin'
                ? 'Projetos registrados no sistema'
                : role === 'professor'
                  ? 'Projetos onde você é orientador ou colaborador'
                  : 'Projetos onde você é um colaborador'
            }
            icon="fi-rr-folder-open"
            projects={displayedProjects}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
            action={newProjectAction}
            filterable={role !== 'student'}
            includeInactiveFilter={role === 'admin'}
            ongoingFirst={role === 'professor'}
            emptyText={
              role === 'admin'
                ? 'Ainda não há projetos cadastrados no acervo.'
                : 'Nenhum projeto está vinculado a esta conta ainda.'
            }
          />

          <ProjectsSection
            title="Favoritos"
            subtitle="Projetos que você salvou na sua conta"
            icon="fi-rr-star"
            projects={favoriteProjects}
            favoriteIds={favoriteIds}
            onToggleFavorite={toggleFavorite}
            emptyText={
              favoritesLoading
                ? 'Carregando seus favoritos...'
                : favoritesLoadError
                  ? `Não foi possível carregar seus favoritos: ${favoritesLoadError}`
                  : 'Você ainda não marcou projetos como favoritos. Use a estrela nos cards para guardar referências.'
            }
          />
        </DashboardBlock>
      </div>
    </div>
  )
}
