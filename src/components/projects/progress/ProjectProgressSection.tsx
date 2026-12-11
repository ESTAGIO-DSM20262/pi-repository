'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildTaskProgressBar,
  describeTaskDeadline,
  getTaskDisplayStatus,
  TASK_STATUS_ACTIONS,
  type TaskDisplayStatus,
  todayInSaoPaulo,
} from '@/application/projects/task-status'
import { formatPersonName } from '@/libs/initials'
import {
  type ProgressMember,
  type ProgressRevision,
  type ProgressTask,
  ProgressTaskDialog,
} from './ProgressTaskDialog'

interface ProjectProgressSectionProps {
  projectId: string
  projectTitle: string
  projectStatus: 'publicado' | 'em_andamento'
  canManage: boolean
  members: ProgressMember[]
}

const STATUS: Record<TaskDisplayStatus, { label: string; badge: string; dot: string }> = {
  overdue: {
    label: 'Atrasada',
    badge: 'border-tone-alert/30 bg-tone-alert-soft text-tone-alert-ink',
    dot: 'bg-tone-alert ring-tone-alert-soft',
  },
  pending: {
    label: 'Pendente',
    badge: 'border-slate-200 bg-tone-pending-soft text-tone-pending-ink',
    dot: 'bg-slate-500 ring-slate-200',
  },
  in_progress: {
    label: 'Em andamento',
    badge: 'border-tone-ongoing/45 bg-white text-tone-ongoing-ink',
    dot: 'bg-tone-ongoing/60 ring-tone-ongoing-soft',
  },
  completed: {
    label: 'Concluída',
    badge: 'border-tone-done/30 bg-tone-done-soft text-tone-done-ink',
    dot: 'bg-tone-done ring-tone-done-soft',
  },
}

type TaskFilter = 'all' | 'open' | 'overdue' | 'completed'

const FILTERS: Array<{ id: TaskFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'open', label: 'Em aberto' },
  { id: 'overdue', label: 'Atrasadas' },
  { id: 'completed', label: 'Concluídas' },
]

function statusIcon(status: TaskDisplayStatus) {
  if (status === 'completed') return 'fi-rr-check'
  if (status === 'overdue') return 'fi-rr-exclamation'
  if (status === 'in_progress') return 'fi-rr-hourglass-start'
  return 'fi-rr-clock'
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatDateOnly(value: string | null | undefined) {
  if (!value) return 'Sem prazo definido'
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return 'Sem prazo definido'
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function versionLabel(task: Pick<ProgressTask, 'versionMajor' | 'versionMinor'>) {
  return `v${task.versionMajor}.${task.versionMinor}`
}

export function ProjectProgressSection({
  projectId,
  projectTitle,
  projectStatus,
  canManage: canManageFromPage,
  members,
}: ProjectProgressSectionProps) {
  const router = useRouter()
  const [tasks, setTasks] = useState<ProgressTask[]>([])
  const [revisions, setRevisions] = useState<ProgressRevision[]>([])
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [canManage, setCanManage] = useState(canManageFromPage)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<ProgressTask | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [statusUpdatingId, setStatusUpdatingId] = useState<string | null>(null)
  const [statusError, setStatusError] = useState('')

  const loadTasks = useCallback(
    async (preferredTaskId?: string, silent = false) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/progress`, {
          method: 'GET',
          cache: 'no-store',
        })
        const data = (await response.json().catch(() => null)) as {
          error?: string
          tasks?: ProgressTask[]
          revisions?: ProgressRevision[]
          canManage?: boolean
        } | null

        if (!response.ok || !data || !Array.isArray(data.tasks) || !Array.isArray(data.revisions)) {
          throw new Error(data?.error ?? 'Não foi possível carregar as tarefas do projeto.')
        }

        setTasks(data.tasks)
        setRevisions(data.revisions)
        setCanManage(canManageFromPage && data.canManage === true)
        setSelectedTaskId((current) => {
          if (preferredTaskId && data.tasks?.some((task) => task.id === preferredTaskId))
            return preferredTaskId
          if (current && data.tasks?.some((task) => task.id === current)) return current
          return data.tasks?.[0]?.id ?? null
        })
      } catch (caught) {
        setError(
          caught instanceof Error ? caught.message : 'Ocorreu um erro ao carregar o progresso.',
        )
      } finally {
        setLoading(false)
      }
    },
    [canManageFromPage, projectId],
  )

  useEffect(() => {
    void loadTasks()
  }, [loadTasks])

  useEffect(() => {
    setShowHistory(false)
  }, [])

  const today = todayInSaoPaulo()
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null
  const selectedDisplay: TaskDisplayStatus = selectedTask
    ? getTaskDisplayStatus(selectedTask, today)
    : 'pending'
  const selectedDeadline = selectedTask ? describeTaskDeadline(selectedTask, today) : null
  const overdueSuffix =
    selectedDisplay === 'overdue' && selectedDeadline ? ` · ${selectedDeadline}` : ''
  const taskRevisions = useMemo(
    () => (selectedTask ? revisions.filter((revision) => revision.taskId === selectedTask.id) : []),
    [revisions, selectedTask],
  )
  const nextVersionMajor = Math.max(0, ...tasks.map((task) => task.versionMajor)) + 1
  const memberNameByEmail = useMemo(
    () =>
      new Map(members.map((member) => [member.email.toLowerCase(), formatPersonName(member.name)])),
    [members],
  )

  const bar = useMemo(() => buildTaskProgressBar(tasks, today), [tasks, today])
  const canUpdateAnyStatus = tasks.some((task) => task.canChangeStatus)
  const visibleTasks = tasks.filter((task) => {
    const display = getTaskDisplayStatus(task, today)
    if (filter === 'open') return display !== 'completed'
    if (filter === 'overdue') return display === 'overdue'
    if (filter === 'completed') return display === 'completed'
    return true
  })

  async function changeStatus(task: ProgressTask, status: ProgressTask['status']) {
    setStatusUpdatingId(task.id)
    setStatusError('')
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/progress/${encodeURIComponent(task.id)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
      )
      const data = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        throw new Error(data?.error ?? 'Não foi possível atualizar o status da tarefa.')
      }
      router.refresh()
      await loadTasks(task.id, true)
    } catch (caught) {
      setStatusError(
        caught instanceof Error ? caught.message : 'Não foi possível atualizar o status da tarefa.',
      )
    } finally {
      setStatusUpdatingId(null)
    }
  }

  function openCreateDialog() {
    setEditingTask(null)
    setDialogOpen(true)
  }

  function openEditDialog(task: ProgressTask) {
    setEditingTask(task)
    setDialogOpen(true)
  }

  async function onSaved(taskId: string) {
    setDialogOpen(false)
    setEditingTask(null)
    router.refresh()
    await loadTasks(taskId)
  }

  return (
    <section
      id="progresso"
      className="mt-5 scroll-mt-6 rounded-xl border border-[#e9c9c5] bg-white p-4 shadow-sm sm:p-5 lg:p-6"
      aria-labelledby="project-progress-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="project-progress-title"
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 sm:text-xl"
          >
            <i className="fi fi-rr-time-fast flex text-base text-primary" aria-hidden="true" />
            Progresso do Projeto
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-[0.8125rem]">
            {projectStatus === 'publicado'
              ? 'Histórico das tarefas e orientações registradas durante o desenvolvimento deste projeto.'
              : canManage
                ? 'Organize entregas, atribua responsáveis e mantenha um histórico de cada revisão.'
                : canUpdateAnyStatus
                  ? 'Acompanhe as tarefas de toda a equipe e atualize o andamento das suas.'
                  : 'Acompanhe as orientações, os prazos e a evolução das entregas deste projeto.'}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {!canManage && (
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-[0.6875rem] font-semibold text-slate-600">
              <i
                className={`fi ${canUpdateAnyStatus && projectStatus !== 'publicado' ? 'fi-rr-edit' : 'fi-rr-lock'} flex`}
                aria-hidden="true"
              />
              {projectStatus === 'publicado'
                ? 'Projeto concluído · somente consulta'
                : canUpdateAnyStatus
                  ? 'Você atualiza o andamento das tarefas'
                  : 'Somente acompanhamento'}
            </span>
          )}
          {canManage && (
            <button
              type="button"
              onClick={openCreateDialog}
              className="cursor-pointer inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 sm:text-sm"
            >
              <i className="fi fi-rr-plus flex" aria-hidden="true" /> Nova tarefa
            </button>
          )}
        </div>
      </div>

      {!loading && !error && bar.total > 0 && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Andamento das tarefas
              </p>
              <p className="mt-0.5 text-[0.8125rem] text-slate-600">
                <strong className="text-slate-900">
                  {bar.completed} de {bar.total}
                </strong>{' '}
                {bar.total === 1 ? 'tarefa concluída' : 'tarefas concluídas'}
              </p>
            </div>
            <span className="text-xl font-semibold leading-none tabular-nums text-tone-done-ink">
              {bar.completionRate}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Tarefas concluídas"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={bar.completionRate}
            className="mt-3 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-tone-pending-soft"
          >
            {[
              { key: 'completed', count: bar.completed, color: 'bg-tone-done' },
              { key: 'overdue', count: bar.overdue, color: 'bg-tone-alert' },
              { key: 'in_progress', count: bar.inProgress, color: 'bg-tone-ongoing/60' },
              { key: 'pending', count: bar.pending, color: 'bg-tone-pending/55' },
            ]
              .filter((segment) => segment.count > 0)
              .map((segment) => (
                <span
                  key={segment.key}
                  className={`${segment.color} h-full rounded-full`}
                  style={{ width: `${(segment.count / bar.total) * 100}%` }}
                />
              ))}
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[
              { status: 'completed' as const, count: bar.completed, label: 'Concluídas' },
              { status: 'in_progress' as const, count: bar.inProgress, label: 'Em andamento' },
              { status: 'pending' as const, count: bar.pending, label: 'Pendentes' },
              { status: 'overdue' as const, count: bar.overdue, label: 'Atrasadas' },
            ].map((item) => (
              <li
                key={item.status}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold ${item.count > 0 || item.status !== 'overdue' ? STATUS[item.status].badge : 'border-slate-200 bg-white text-slate-500'}`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${STATUS[item.status].dot.split(' ')[0]}`}
                />
                {item.count} {item.label}
              </li>
            ))}
            {bar.dueSoon > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[0.6875rem] font-bold text-slate-700">
                <i className="fi fi-rr-calendar flex text-primary" aria-hidden="true" />
                {bar.dueSoon} {bar.dueSoon === 1 ? 'vence' : 'vencem'} em até 7 dias
              </li>
            )}
          </ul>
          {bar.allCompleted && canManage && projectStatus === 'em_andamento' && (
            <p className="mt-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-900">
              Todas as tarefas foram concluídas. Se o projeto está pronto, altere a situação para
              Concluído na{' '}
              <Link
                href={`/projetos/${encodeURIComponent(projectId)}/editar`}
                className="font-bold underline underline-offset-2"
              >
                edição do projeto
              </Link>
              .
            </p>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm leading-relaxed text-red-800">
            {error}
          </p>
          <button
            type="button"
            onClick={() => {
              void loadTasks()
            }}
            className="cursor-pointer min-h-9 shrink-0 rounded-md border border-red-200 bg-white px-3 text-xs font-bold text-red-800 transition hover:bg-red-100"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {loading ? (
        <div className="mt-4 grid min-h-60 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          <div className="animate-pulse rounded-lg border border-slate-200 bg-slate-50 p-5">
            <div className="h-4 w-1/2 rounded bg-slate-200" />
            <div className="mt-4 h-3 w-full rounded bg-slate-100" />
            <div className="mt-2 h-3 w-4/5 rounded bg-slate-100" />
          </div>
          <div className="animate-pulse space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-14 rounded-lg bg-slate-200" />
            ))}
          </div>
        </div>
      ) : !error && tasks.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-5 py-9 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-white text-primary shadow-sm">
            <i className="fi fi-rr-clipboard-list flex text-xl" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-sm font-bold text-slate-900">
            Ainda não há tarefas registradas
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-600">
            {projectStatus === 'publicado'
              ? 'Nenhuma tarefa foi registrada para este projeto durante o desenvolvimento.'
              : canManage
                ? 'Crie a primeira entrega para começar a acompanhar as versões e os prazos deste projeto.'
                : 'O orientador ainda não adicionou tarefas para este projeto.'}
          </p>
          {canManage && (
            <button
              type="button"
              onClick={openCreateDialog}
              className="cursor-pointer mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-white transition hover:bg-primary-hover"
            >
              <i className="fi fi-rr-plus flex" aria-hidden="true" /> Criar primeira tarefa
            </button>
          )}
        </div>
      ) : !error ? (
        <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]">
          <article className="flex min-w-0 flex-col rounded-lg border border-slate-300 bg-slate-50/70 p-4 sm:p-5">
            {selectedTask ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-primary px-2 py-1 text-[0.625rem] font-bold tracking-wide text-white">
                    {versionLabel(selectedTask)}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.625rem] font-semibold ${STATUS[selectedDisplay].badge}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${STATUS[selectedDisplay].dot.split(' ')[0]}`}
                    />
                    {STATUS[selectedDisplay].label}
                  </span>
                  {selectedDeadline && selectedDisplay !== 'overdue' && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-tone-warning/40 bg-white px-2.5 py-1 text-[0.625rem] font-semibold text-tone-warning-ink">
                      <i className="fi fi-rr-calendar flex" aria-hidden="true" />
                      {selectedDeadline}
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold leading-snug text-slate-900 sm:text-lg">
                  {selectedTask.title}
                </h3>
                <p className="mt-3 whitespace-pre-line break-words text-[0.8125rem] leading-relaxed text-text-secondary">
                  {selectedTask.description}
                </p>

                <dl className="mt-5 grid grid-cols-1 gap-2 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <dt className="flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-wide text-slate-500">
                      <i className="fi fi-rr-user flex text-primary" aria-hidden="true" />{' '}
                      Responsável
                    </dt>
                    <dd className="mt-1.5 font-semibold text-slate-800">
                      {selectedTask.targetStudentEmail
                        ? (memberNameByEmail.get(selectedTask.targetStudentEmail.toLowerCase()) ??
                          selectedTask.targetStudentEmail)
                        : 'Todo o grupo'}
                    </dd>
                  </div>
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <dt className="flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-wide text-slate-500">
                      <i className="fi fi-rr-calendar flex text-primary" aria-hidden="true" /> Prazo
                    </dt>
                    <dd
                      className={`mt-1.5 font-semibold ${selectedDisplay === 'overdue' ? 'text-tone-alert-ink' : 'text-slate-800'}`}
                    >
                      {formatDateOnly(selectedTask.dueDate)}
                      {overdueSuffix}
                    </dd>
                  </div>
                </dl>

                {selectedTask.canChangeStatus && (
                  <div className="mt-4 rounded-md border border-slate-200 bg-white p-3">
                    <p className="text-[0.625rem] font-bold uppercase tracking-wide text-slate-500">
                      Atualizar andamento
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {TASK_STATUS_ACTIONS[selectedTask.status].map((action) => (
                        <button
                          key={action.to}
                          type="button"
                          disabled={statusUpdatingId !== null}
                          onClick={() => {
                            void changeStatus(selectedTask, action.to)
                          }}
                          className={`cursor-pointer inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${action.primary ? 'border-primary bg-primary text-white hover:bg-primary-hover' : 'border-slate-300 bg-white text-slate-700 hover:border-primary hover:text-primary'}`}
                        >
                          {statusUpdatingId === selectedTask.id && action.primary && (
                            <i className="fi fi-rr-spinner flex animate-spin" aria-hidden="true" />
                          )}
                          {action.label}
                        </button>
                      ))}
                    </div>
                    {statusError && (
                      <p role="alert" className="mt-2 text-xs font-semibold text-rose-700">
                        {statusError}
                      </p>
                    )}
                  </div>
                )}

                <div className="mt-auto pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[0.625rem] text-slate-500">
                    <span>
                      Criada por{' '}
                      <strong className="text-slate-700">{selectedTask.createdByName}</strong>
                      {selectedTask.lastEditedByName && (
                        <>
                          {' '}
                          · Última edição por{' '}
                          <strong className="text-slate-700">
                            {selectedTask.lastEditedByName}
                          </strong>
                        </>
                      )}{' '}
                      · Atualizada em {formatDateTime(selectedTask.updatedAt)}
                    </span>
                    {canManage && selectedTask.canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditDialog(selectedTask)}
                        className="cursor-pointer inline-flex min-h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[0.6875rem] font-bold text-primary transition hover:border-primary hover:bg-primary-light/40"
                      >
                        <i className="fi fi-rr-edit flex" aria-hidden="true" /> Editar tarefa
                      </button>
                    )}
                  </div>

                  {taskRevisions.length > 0 && (
                    <div className="mt-4 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        aria-expanded={showHistory}
                        onClick={() => setShowHistory((value) => !value)}
                        className="cursor-pointer flex min-h-9 w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-700 hover:text-primary"
                      >
                        <span className="flex items-center gap-2">
                          <i className="fi fi-rr-time-past flex text-primary" aria-hidden="true" />{' '}
                          Histórico de versões ({taskRevisions.length})
                        </span>
                        <i
                          className={`fi ${showHistory ? 'fi-rr-angle-small-up' : 'fi-rr-angle-small-down'} flex text-base`}
                          aria-hidden="true"
                        />
                      </button>
                      {showHistory && (
                        <ol className="mt-2 space-y-2">
                          {taskRevisions.map((revision) => (
                            <li
                              key={revision.id}
                              className="rounded-md border border-slate-200 bg-white p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[0.6875rem] font-bold text-primary">
                                  v{revision.versionMajor}.{revision.versionMinor}
                                </span>
                                <span className="text-[0.625rem] text-slate-500">
                                  {formatDateTime(revision.changedAt)}
                                </span>
                              </div>
                              <p className="mt-1 text-[0.6875rem] font-bold text-slate-800">
                                {revision.title}
                              </p>
                              <p className="mt-1 line-clamp-3 break-words whitespace-pre-line text-[0.6875rem] leading-relaxed text-slate-600">
                                {revision.description}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[0.5625rem] font-semibold ${STATUS[revision.status].badge}`}
                                >
                                  {STATUS[revision.status].label}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[0.5625rem] font-semibold text-slate-600">
                                  {revision.targetStudentEmail
                                    ? (memberNameByEmail.get(
                                        revision.targetStudentEmail.toLowerCase(),
                                      ) ?? revision.targetStudentEmail)
                                    : 'Todo o grupo'}
                                </span>
                                {revision.dueDate && (
                                  <span className="text-[0.5625rem] text-slate-500">
                                    Prazo: {formatDateOnly(revision.dueDate)}
                                  </span>
                                )}
                              </div>
                              <p className="mt-2 border-t border-slate-100 pt-2 text-[0.625rem] leading-relaxed text-slate-500">
                                {revision.action === 'created'
                                  ? 'Tarefa criada'
                                  : 'Tarefa revisada'}{' '}
                                por <strong>{revision.changedByName}</strong> —{' '}
                                {revision.changeNote || 'Sem observação para esta versão.'}
                              </p>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                <i
                  className="fi fi-rr-clipboard-list flex text-3xl text-slate-300"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-semibold text-slate-700">Selecione uma entrega</p>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
                  Escolha uma tarefa na lista para consultar detalhes e histórico.
                </p>
              </div>
            )}
          </article>

          <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-3.5 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Entregas e versões
              </h3>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[0.625rem] font-bold text-slate-600">
                {tasks.length} {tasks.length === 1 ? 'tarefa' : 'tarefas'}
              </span>
            </div>
            <fieldset className="m-0 mb-3 flex min-w-0 flex-wrap gap-1.5 border-0 p-0">
              <legend className="sr-only">Filtrar tarefas</legend>
              {FILTERS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={filter === item.id}
                  onClick={() => setFilter(item.id)}
                  className={`cursor-pointer min-h-8 rounded-full border px-3 text-[0.6875rem] font-bold transition ${filter === item.id ? 'border-primary bg-primary text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-primary/40 hover:text-primary'}`}
                >
                  {item.label}
                </button>
              ))}
            </fieldset>
            {visibleTasks.length === 0 && (
              <p className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">
                Nenhuma tarefa neste filtro.
              </p>
            )}
            <ol className="max-h-[490px] space-y-2 overflow-y-auto pr-0.5">
              {visibleTasks.map((task) => {
                const selected = task.id === selectedTaskId
                const display = getTaskDisplayStatus(task, today)
                const deadline = describeTaskDeadline(task, today)
                return (
                  <li
                    key={task.id}
                    className={`relative flex min-w-0 items-stretch gap-2 rounded-lg border p-2 transition sm:gap-2.5 ${selected ? 'border-primary/35 bg-primary-light/30' : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'}`}
                  >
                    <span
                      className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-2 ${STATUS[display].dot}`}
                    >
                      <i
                        className={`fi ${statusIcon(display)} flex text-[0.6875rem] ${display === 'in_progress' ? 'text-[#06272e]' : 'text-white'}`}
                        aria-hidden="true"
                      />
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedTaskId(task.id)}
                      aria-pressed={selected}
                      className="cursor-pointer min-w-0 flex-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[0.625rem] font-bold ${selected ? 'bg-primary text-white' : 'bg-slate-200 text-slate-700'}`}
                        >
                          {versionLabel(task)}
                        </span>
                        <span
                          className={`text-[0.5625rem] font-semibold ${display === 'overdue' ? 'text-tone-alert-ink' : 'text-slate-500'}`}
                        >
                          {STATUS[display].label}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 break-words text-xs font-bold leading-snug text-slate-900 sm:text-[0.8125rem]">
                        {task.title}
                      </p>
                      {deadline && (
                        <p
                          className={`mt-1 flex items-center gap-1 text-[0.625rem] font-semibold ${display === 'overdue' ? 'text-tone-alert-ink' : 'text-tone-warning-ink'}`}
                        >
                          <i className="fi fi-rr-calendar flex" aria-hidden="true" /> {deadline}
                        </p>
                      )}
                      <p className="mt-1 flex items-center gap-1 text-[0.625rem] text-slate-500">
                        <i className="fi fi-rr-clock flex" aria-hidden="true" /> Atualizada em{' '}
                        {formatDateTime(task.updatedAt)}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[0.625rem] text-slate-500">
                        <i className="fi fi-rr-user flex" aria-hidden="true" /> Criada por{' '}
                        {task.createdByName}
                      </p>
                    </button>
                    {canManage && task.canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditDialog(task)}
                        aria-label={`Editar ${task.title}`}
                        title="Editar tarefa"
                        className="cursor-pointer flex h-8 w-8 shrink-0 items-center justify-center self-start rounded-md text-slate-500 transition hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                      >
                        <i className="fi fi-rr-edit flex" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
            <p className="mt-3 border-t border-slate-100 pt-3 text-[0.625rem] leading-relaxed text-slate-500">
              <i
                className="fi fi-rr-info inline-flex align-[-2px] text-primary"
                aria-hidden="true"
              />{' '}
              Cada nova tarefa recebe uma versão principal (1.0, 2.0…). Editar uma tarefa ou mudar o
              status gera uma revisão menor (1.1, 1.2…), mantendo o histórico.
            </p>
            <p className="mt-2 text-[0.625rem] leading-relaxed text-slate-500">
              <strong className="text-slate-700">Pendente:</strong> ainda não iniciada ·{' '}
              <strong className="text-slate-700">Em andamento:</strong> já iniciada ·{' '}
              <strong className="text-slate-700">Concluída:</strong> entregue ·{' '}
              <strong className="text-slate-700">Atrasada:</strong> o prazo venceu sem a conclusão
              (marcada automaticamente).
            </p>
          </div>
        </div>
      ) : null}

      <ProgressTaskDialog
        open={dialogOpen}
        projectId={projectId}
        task={editingTask}
        nextVersionMajor={nextVersionMajor}
        members={members}
        onClose={() => setDialogOpen(false)}
        onSaved={onSaved}
      />
      <p className="sr-only">Progresso para o projeto {projectTitle}</p>
    </section>
  )
}
