'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useRouter } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useForm } from 'react-hook-form'
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog'
import {
  dialogBackdropClass,
  dialogBodyClass,
  dialogCancelButtonClass,
  dialogCloseClass,
  dialogConfirmButtonClass,
  dialogDescriptionClass,
  dialogEyebrowClass,
  dialogFooterClass,
  dialogHeaderClass,
  dialogIconChipClass,
  dialogLayerClass,
  dialogOverlayClass,
  dialogPanelClass,
  dialogTitleClass,
} from '@/components/ui/dialog-styles'
import {
  type ProjectVerificationSummary,
  VERIFICATION_CRITERIA,
  type VerificationCriterionId,
} from '@/domain/enterprise/entities/project-verification'
import { useRestoreFocus } from '@/libs/useRestoreFocus'
import {
  type ProjectVerificationValues,
  projectVerificationSchema,
} from '@/presentation/projects/validation'

interface ProjectVerificationPanelProps {
  projectId: string
  summary: ProjectVerificationSummary
  canVerify: boolean
  showProgress: boolean
  viewerVerification: { criteria: VerificationCriterionId[] } | null
  asSecretariat: boolean
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

function VerificationDialog({
  projectId,
  initialCriteria,
  alreadyVerified,
  asSecretariat,
  onClose,
  onSaved,
}: {
  projectId: string
  initialCriteria: VerificationCriterionId[]
  alreadyVerified: boolean
  asSecretariat: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const titleId = useId()
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting: saving },
  } = useForm<ProjectVerificationValues>({
    resolver: zodResolver(projectVerificationSchema),
    defaultValues: { criteria: initialCriteria },
  })
  const selected = watch('criteria')
  const error = errors.root?.server?.message ?? errors.criteria?.message ?? ''
  const savingRef = useRef(false)
  const onCloseRef = useRef(onClose)
  useRestoreFocus(true)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])
  useEffect(() => {
    savingRef.current = saving
  }, [saving])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !savingRef.current) onCloseRef.current()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const submit = handleSubmit(async ({ criteria }) => {
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({ criteria }),
      })
      const result = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        throw new Error(result?.error ?? 'Não foi possível registrar a indicação.')
      }
      onSaved()
    } catch (caught) {
      setError('root.server', {
        message: caught instanceof Error ? caught.message : 'Ocorreu um erro ao indicar o projeto.',
      })
    }
  })

  return createPortal(
    <div className={`${dialogOverlayClass} ${dialogLayerClass}`}>
      <button
        type="button"
        aria-label="Fechar modal"
        tabIndex={-1}
        className={dialogBackdropClass}
        onClick={() => {
          if (!saving) onClose()
        }}
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={dialogPanelClass('lg')}
      >
        <header className={dialogHeaderClass}>
          <span className={dialogIconChipClass('award')}>
            <i className="fi fi-rr-shield-check flex text-xl" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className={dialogEyebrowClass('award')}>Sistema de indicação</p>
            <h2 id={titleId} className={dialogTitleClass}>
              {asSecretariat
                ? alreadyVerified
                  ? 'Atualizar a indicação da secretaria'
                  : 'Indicar este projeto pela secretaria'
                : alreadyVerified
                  ? 'Atualizar minha indicação'
                  : 'Indicar este projeto'}
            </h2>
            <p className={dialogDescriptionClass}>
              {asSecretariat
                ? 'A indicação aparece no projeto como indicação da secretaria, sem o seu nome, e vale como indicação do projeto.'
                : 'Ao indicar, você declara estar ciente de que recomenda este projeto como base de informações para projetos de alunos futuros.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Fechar"
            className={dialogCloseClass}
          >
            <i className="fi fi-rr-cross-small flex text-xl" aria-hidden="true" />
          </button>
        </header>

        <div className={dialogBodyClass}>
          <fieldset>
            <legend className="mb-3 text-sm font-bold text-slate-900">
              Em quais pontos este projeto é uma boa referência?
            </legend>
            <ul className="space-y-2">
              {VERIFICATION_CRITERIA.map((criterion) => {
                const checked = selected.includes(criterion.id)
                return (
                  <li key={criterion.id}>
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition ${
                        checked
                          ? 'border-accent bg-accent-light'
                          : 'border-border bg-white hover:border-accent'
                      }`}
                    >
                      <input
                        type="checkbox"
                        value={criterion.id}
                        {...register('criteria')}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-slate-900">
                          {criterion.label}
                        </span>
                        <span className="block text-xs leading-relaxed text-slate-600">
                          {criterion.statement}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </fieldset>

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800"
            >
              {error}
            </p>
          )}
        </div>

        <footer className={dialogFooterClass}>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={dialogCancelButtonClass}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className={dialogConfirmButtonClass}
          >
            <i
              className={`fi ${saving ? 'fi-rr-spinner animate-spin' : 'fi-rr-shield-check'} flex`}
              aria-hidden="true"
            />
            {saving ? 'Registrando…' : alreadyVerified ? 'Atualizar indicação' : 'Indicar projeto'}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  )
}

function CriteriaTags({
  summary,
  variant,
  intro,
}: {
  summary: ProjectVerificationSummary
  variant: 'advisors' | 'secretariat'
  intro: string
}) {
  const cardId = useId()
  const [openId, setOpenId] = useState<VerificationCriterionId | null>(null)

  useEffect(() => {
    if (!openId) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpenId(null)
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [openId])

  const items =
    variant === 'secretariat'
      ? VERIFICATION_CRITERIA.filter((criterion) =>
          summary.secretariat.criteria.includes(criterion.id),
        ).map((criterion) => ({ id: criterion.id, label: criterion.label, unanimous: true }))
      : summary.criteria
  const openCriterion = items.find((criterion) => criterion.id === openId)
  const definition = VERIFICATION_CRITERIA.find((criterion) => criterion.id === openId)
  const endorsers =
    variant === 'secretariat'
      ? []
      : summary.advisors.filter((advisor) => (openId ? advisor.criteria.includes(openId) : false))

  return (
    <div>
      <p className="text-sm leading-relaxed text-slate-800">
        {intro}{' '}
        <span className="text-xs text-text-secondary">(toque em um item para ver os detalhes)</span>
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((criterion) => {
          const selected = criterion.id === openId
          return (
            <li key={criterion.id}>
              <button
                type="button"
                aria-expanded={selected}
                aria-controls={selected ? cardId : undefined}
                onClick={() => setOpenId(selected ? null : criterion.id)}
                className={`cursor-pointer inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 ${
                  selected
                    ? 'border-secondary bg-secondary text-white'
                    : 'border-accent/40 bg-accent-light text-secondary-hover hover:border-accent hover:bg-accent/20'
                }`}
              >
                <i
                  className={`fi fi-rr-check flex text-[0.6875rem] ${selected ? 'text-white' : 'text-primary'}`}
                  aria-hidden="true"
                />
                {criterion.label}
                {'endorsedBy' in criterion && !criterion.unanimous && (
                  <span className="font-medium opacity-80">
                    ({criterion.endorsedBy}/{summary.requiredCount})
                  </span>
                )}
                <i
                  className={`fi ${selected ? 'fi-rr-angle-small-up' : 'fi-rr-angle-small-down'} flex text-sm`}
                  aria-hidden="true"
                />
              </button>
            </li>
          )
        })}
      </ul>

      {openCriterion && definition && (
        <section
          id={cardId}
          aria-label={`Detalhes da indicação: ${definition.label}`}
          className="mt-3 max-w-xl rounded-lg border border-border bg-surface-secondary p-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-slate-900">{definition.label}</p>
            <button
              type="button"
              onClick={() => setOpenId(null)}
              aria-label="Fechar detalhes"
              className="cursor-pointer -mt-1 -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-200"
            >
              <i className="fi fi-rr-cross-small flex text-lg" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{definition.statement}</p>
          <p className="mt-2.5 text-[0.625rem] font-bold uppercase tracking-wider text-slate-500">
            {variant === 'secretariat'
              ? 'Indicado pela secretaria'
              : endorsers.length > 1
                ? 'Indicado pelos orientadores'
                : 'Indicado pelo orientador'}
          </p>
          <ul className="mt-1 space-y-0.5">
            {endorsers.map((advisor) => (
              <li key={advisor.email} className="text-xs font-semibold text-slate-900">
                {advisor.name}
              </li>
            ))}
          </ul>
          {'endorsedBy' in openCriterion && !openCriterion.unanimous && (
            <p className="mt-2 text-[0.6875rem] text-slate-600">
              {openCriterion.endorsedBy} de {summary.requiredCount} orientadores indicaram este
              critério.
            </p>
          )}
        </section>
      )}
    </div>
  )
}

export function ProjectVerificationButton({
  projectId,
  viewerVerification,
  asSecretariat,
}: Pick<
  ProjectVerificationPanelProps,
  'projectId' | 'summary' | 'viewerVerification' | 'asSecretariat'
>) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [confirmingRemoval, setConfirmingRemoval] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removalError, setRemovalError] = useState('')
  const alreadyVerified = viewerVerification !== null

  async function removeMine() {
    setRemoving(true)
    setRemovalError('')
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(projectId)}/verification`, {
        method: 'DELETE',
        cache: 'no-store',
        signal: AbortSignal.timeout(30_000),
      })
      const result = (await response.json().catch(() => null)) as { error?: string } | null
      if (!response.ok) {
        throw new Error(result?.error ?? 'Não foi possível remover a indicação.')
      }
      setConfirmingRemoval(false)
      router.refresh()
    } catch (caught) {
      setRemovalError(
        caught instanceof Error ? caught.message : 'Ocorreu um erro ao remover a indicação.',
      )
    } finally {
      setRemoving(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="cursor-pointer inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-accent/40 bg-accent-light px-4 text-sm font-bold text-secondary-hover shadow-sm transition hover:bg-accent/20"
      >
        <i className="fi fi-rr-shield-check flex text-primary" aria-hidden="true" />
        {asSecretariat
          ? alreadyVerified
            ? 'Atualizar indicação da secretaria'
            : 'Indicar pela secretaria'
          : alreadyVerified
            ? 'Atualizar indicação'
            : 'Indicar projeto'}
      </button>
      {alreadyVerified && (
        <button
          type="button"
          onClick={() => {
            setRemovalError('')
            setConfirmingRemoval(true)
          }}
          className="cursor-pointer inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 text-sm font-semibold text-primary shadow-sm transition hover:border-primary/40 hover:bg-primary-light"
        >
          <i className="fi fi-rr-cross-circle flex" aria-hidden="true" />
          {asSecretariat ? 'Remover indicação da secretaria' : 'Remover minha indicação'}
        </button>
      )}
      {open && (
        <VerificationDialog
          projectId={projectId}
          initialCriteria={viewerVerification?.criteria ?? []}
          alreadyVerified={alreadyVerified}
          asSecretariat={asSecretariat}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false)
            router.refresh()
          }}
        />
      )}
      <ConfirmationDialog
        open={confirmingRemoval}
        title={asSecretariat ? 'Remover a indicação da secretaria?' : 'Remover a sua indicação?'}
        description={
          removalError ||
          (asSecretariat
            ? 'A sua indicação e os critérios que você marcou serão apagados. Se nenhuma outra indicação da secretaria existir, o projeto só volta a ser indicado quando todos os orientadores indicarem. Você poderá indicar outra vez depois.'
            : 'A sua indicação e os critérios que você marcou serão apagados. Se o projeto estiver indicado, ele deixa de ser indicado até que todos os orientadores indiquem ou a secretaria o indique. Você poderá indicar outra vez depois.')
        }
        confirmLabel="Remover indicação"
        icon="fi-rr-cross-circle"
        tone="danger"
        pending={removing}
        onConfirm={removeMine}
        onCancel={() => setConfirmingRemoval(false)}
      />
    </>
  )
}

export function ProjectVerificationPanel({
  summary,
  showProgress,
}: Pick<ProjectVerificationPanelProps, 'summary' | 'showProgress'>) {
  const percent =
    summary.requiredCount > 0
      ? Math.round((summary.verifiedCount / summary.requiredCount) * 100)
      : 0
  const progressVisible = showProgress && !summary.secretariat.verified
  if (!summary.complete && !progressVisible) return null

  const hasAdvisorCriteria = summary.advisorsComplete && summary.criteria.length > 0
  const hasSecretariatCriteria =
    summary.secretariat.verified && summary.secretariat.criteria.length > 0
  const hasBody = hasAdvisorCriteria || hasSecretariatCriteria || progressVisible

  return (
    <section
      aria-label="Indicação do projeto"
      className="overflow-hidden rounded-xl border border-border bg-white shadow-sm"
    >
      <header
        className={`flex items-start gap-3 px-4 py-3.5 sm:px-5 ${hasBody ? 'border-b border-accent/30' : ''} bg-accent-light`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-accent/40 bg-white text-primary">
          <i
            className={`fi ${summary.complete ? 'fi-rr-badge-check' : 'fi-rr-shield-check'} flex text-lg`}
            aria-hidden="true"
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-secondary-hover">Sistema de indicação</p>
          <h2 className="mt-0.5 text-base font-bold leading-tight text-slate-900">
            {summary.complete ? 'Projeto indicado' : 'Indicação do projeto'}
          </h2>
          {!summary.complete && (
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              O projeto é indicado quando todos os professores orientadores indicam ou quando a
              secretaria o indica.
            </p>
          )}
        </div>
      </header>

      {hasBody && (
        <div className="space-y-5 px-4 py-4 sm:px-5">
          {hasAdvisorCriteria && (
            <CriteriaTags
              summary={summary}
              variant="advisors"
              intro={
                hasSecretariatCriteria
                  ? 'Indicado pelos orientadores em:'
                  : 'Este projeto é indicado em:'
              }
            />
          )}
          {hasSecretariatCriteria && (
            <CriteriaTags
              summary={summary}
              variant="secretariat"
              intro={
                hasAdvisorCriteria
                  ? 'Indicado pela secretaria em:'
                  : 'Este projeto é indicado pela secretaria em:'
              }
            />
          )}

          {progressVisible && (
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>
                  {summary.verifiedCount} de {summary.requiredCount} orientadores indicaram
                </span>
                <span>{percent}%</span>
              </div>
              <div
                role="progressbar"
                aria-label="Progresso da indicação"
                aria-valuemin={0}
                aria-valuemax={summary.requiredCount}
                aria-valuenow={summary.verifiedCount}
                className="mt-1.5 h-2.5 overflow-hidden rounded-sm bg-slate-200"
              >
                <div
                  className="h-full rounded-sm bg-secondary transition-all"
                  style={{ width: `${percent}%` }}
                />
              </div>

              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {summary.advisors.map((advisor) => (
                  <li
                    key={advisor.email}
                    className={`flex items-center gap-2.5 rounded-md border px-3 py-2 ${
                      advisor.verified
                        ? 'border-accent/40 bg-accent-light'
                        : 'border-border bg-white'
                    }`}
                  >
                    <i
                      className={`fi ${advisor.verified ? 'fi-rr-check-circle text-primary' : 'fi-rr-clock text-amber-600'} flex text-base`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {advisor.name}
                      </p>
                      <p className="text-[0.6875rem] text-text-secondary">
                        {advisor.verified && advisor.verifiedAt
                          ? `Indicou em ${formatDate(advisor.verifiedAt)}`
                          : 'Aguardando indicação'}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
